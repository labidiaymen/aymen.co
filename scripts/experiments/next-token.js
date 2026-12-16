// Next token: a small language model writes in the browser, and every word
// keeps the odds it was drawn from. A tap on a word shows those odds. A tap
// on another choice rewrites the answer from that point.
//
// The model is SmolLM2-135M-Instruct (Apache 2.0), fetched from Hugging Face
// when the visitor asks for it and cached by the browser after that.

import {
  AutoTokenizer, AutoModelForCausalLM, LogitsProcessor, LogitsProcessorList,
  InterruptableStoppingCriteria, StoppingCriteriaList, Tensor, env,
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm";

const MODEL = "HuggingFaceTB/SmolLM2-135M-Instruct";
env.allowLocalModels = false;
// Without WebGPU the model runs in WebAssembly. Running it in a worker keeps
// the page free to draw each token as it arrives, instead of all at the end.
env.backends.onnx.wasm.proxy = true;

// Runs after every built-in processor, temperature included, so it sees the
// exact distribution the sampler draws from. It keeps the top k, and the
// whole distribution of the step before, to read the odds of the token that
// was actually drawn, which is not always in the top k.
class Recorder extends LogitsProcessor {
  constructor(k, onStep) { super(); this.k = k; this.onStep = onStep; this.last = null; }
  _call(inputIds, logits) {
    const V = logits.dims.at(-1), d = logits.data, off = d.length - V;
    let max = -Infinity;
    for (let i = 0; i < V; i++) if (d[off + i] > max) max = d[off + i];
    const probs = new Float32Array(V);
    let sum = 0;
    for (let i = 0; i < V; i++) { const e = Math.exp(d[off + i] - max); probs[i] = e; sum += e; }
    for (let i = 0; i < V; i++) probs[i] /= sum;
    const top = [];
    for (let i = 0; i < V; i++) {
      const p = probs[i];
      if (top.length < this.k || p > top[top.length - 1].p) {
        top.push({ id: i, p });
        top.sort((a, b) => b.p - a.p);
        if (top.length > this.k) top.pop();
      }
    }
    const ids = inputIds[0];
    const previous = Number(ids[ids.length - 1]);
    this.onStep({ previous, previousP: this.last ? this.last[previous] : null, top });
    this.last = probs;
    return logits;
  }
}

export async function probe() {
  const out = { webgpu: false, f16: false };
  if (navigator.gpu) {
    try {
      const a = await navigator.gpu.requestAdapter();
      if (a) { out.webgpu = true; out.f16 = a.features.has("shader-f16"); }
    } catch (e) { out.error = String(e); }
  }
  return out;
}

// q4f16 is the smallest file, but its shaders need 16-bit floats, which not
// every GPU offers. Without them WebGPU runs the q4 file instead.
export const sizeMB = (g, wasm) => (g.webgpu && !wasm ? (g.f16 ? 118 : 182) : 137);

export async function load(g, wasm, onProgress) {
  const device = g.webgpu && !wasm ? "webgpu" : "wasm";
  const dtype = device === "webgpu" ? (g.f16 ? "q4f16" : "q4") : "q8";
  const files = {};
  const progress_callback = (p) => {
    if (p.status === "progress" && p.total) files[p.file] = [p.loaded, p.total];
    let l = 0, t = 0;
    for (const k in files) { l += files[k][0]; t += files[k][1]; }
    onProgress(l, t);
  };
  const t0 = performance.now();
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL, { progress_callback });
  const model = await AutoModelForCausalLM.from_pretrained(MODEL, { device, dtype, progress_callback });
  const special = new Set(tokenizer.all_special_ids || []);
  return { tokenizer, model, special, device, dtype, seconds: (performance.now() - t0) / 1000 };
}

const ids2tensor = (ids) => new Tensor("int64", BigInt64Array.from(ids.map((x) => BigInt(x))), [1, ids.length]);

// Writes an answer to prompt, starting after prefix: the tokens already
// written, kept from an earlier answer. Calls onStep once per new token,
// with that token, its odds, and the top choices it was drawn from.
export function write(m, { prompt, prefix = [], temperature = 0.8, k = 6, max = 64 }, onStep) {
  const stop = new InterruptableStoppingCriteria();
  const promise = (async () => {
    const head = m.tokenizer.apply_chat_template([{ role: "user", content: prompt }], { add_generation_prompt: true, return_dict: true });
    const ids = [...head.input_ids.tolist()[0].map(Number), ...prefix];
    const decode = (id) => (m.special.has(id) ? "" : m.tokenizer.decode([id]));
    let pending = null, t0 = 0, n = 0;
    const emit = (id, p) => {
      if (!pending) return;
      const step = { ...pending, id, p, text: decode(id), end: m.special.has(id) };
      step.rank = step.top.findIndex((c) => c.id === id);
      pending = null;
      n++;
      onStep(step);
    };
    const rec = new Recorder(k, (s) => {
      if (!t0) t0 = performance.now();
      emit(s.previous, s.previousP);
      pending = { top: s.top.map((c) => ({ ...c, text: m.special.has(c.id) ? "" : m.tokenizer.decode([c.id]), end: m.special.has(c.id) })) };
    });
    const logits_processor = new LogitsProcessorList();
    logits_processor.push(rec);
    const stopping_criteria = new StoppingCriteriaList();
    stopping_criteria.push(stop);
    const out = await m.model.generate({
      input_ids: ids2tensor(ids), attention_mask: ids2tensor(ids.map(() => 1)),
      max_new_tokens: max, do_sample: true, temperature, top_k: 0,
      logits_processor, stopping_criteria,
    });
    const all = out.tolist()[0].map(Number);
    if (pending && all.length > ids.length) {
      const id = all[all.length - 1];
      emit(id, rec.last ? rec.last[id] : null);
    }
    const seconds = t0 ? (performance.now() - t0) / 1000 : 0;
    return { tokens: n, perSecond: n > 1 && seconds ? (n - 1) / seconds : 0, stopped: stop.interrupted };
  })();
  return { promise, stop: () => stop.interrupt() };
}
