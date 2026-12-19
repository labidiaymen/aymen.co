// Test run for the next-token experiment: can a small model run in this
// browser, how big is the download, how fast does it generate, and can we
// read the probabilities it samples from at every step?
//
// The model is SmolLM2-135M-Instruct (Apache 2.0), fetched from Hugging Face
// when the visitor asks for it, and cached by the browser after that.

import { AutoTokenizer, AutoModelForCausalLM, LogitsProcessor, LogitsProcessorList, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm";

const MODEL = "HuggingFaceTB/SmolLM2-135M-Instruct";
env.allowLocalModels = false;

// Sees the logits after temperature and top-k, exactly what the sampler
// draws from, and keeps the top choices with their probabilities.
class Recorder extends LogitsProcessor {
  constructor(k, onStep) { super(); this.k = k; this.onStep = onStep; }
  _call(inputIds, logits) {
    const V = logits.dims.at(-1), d = logits.data, off = d.length - V;
    let max = -Infinity;
    for (let i = 0; i < V; i++) if (d[off + i] > max) max = d[off + i];
    let sum = 0;
    for (let i = 0; i < V; i++) sum += Math.exp(d[off + i] - max);
    const top = [];
    for (let i = 0; i < V; i++) {
      const v = d[off + i];
      if (top.length < this.k || v > top[top.length - 1].l) {
        top.push({ id: i, l: v });
        top.sort((a, b) => b.l - a.l);
        if (top.length > this.k) top.pop();
      }
    }
    const ids = inputIds[0];
    this.onStep({ previous: Number(ids[ids.length - 1]), top: top.map((t) => ({ id: t.id, p: Math.exp(t.l - max) / sum })) });
    return logits;
  }
}

export async function probe() {
  const out = { webgpu: false, f16: false, adapter: null };
  if (navigator.gpu) {
    try {
      const a = await navigator.gpu.requestAdapter();
      if (a) { out.webgpu = true; out.f16 = a.features.has("shader-f16"); out.adapter = (a.info && [...new Set([a.info.vendor, a.info.architecture].filter(Boolean))].join(" ")) || "yes"; }
    } catch (e) { out.error = String(e); }
  }
  return out;
}

// q4f16 is the smallest file, but its shaders need 16-bit floats, which not
// every GPU offers. Without them WebGPU runs the q4 file instead.
export async function load(device, f16, onProgress) {
  const dtype = device === "webgpu" ? (f16 ? "q4f16" : "q4") : "q8";
  const files = {};
  const progress_callback = (p) => {
    if (p.status === "progress" && p.total) { files[p.file] = [p.loaded, p.total]; }
    let l = 0, t = 0;
    for (const k in files) { l += files[k][0]; t += files[k][1]; }
    onProgress(l, t, p);
  };
  const t0 = performance.now();
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL, { progress_callback });
  const model = await AutoModelForCausalLM.from_pretrained(MODEL, { device, dtype, progress_callback });
  return { tokenizer, model, dtype, seconds: (performance.now() - t0) / 1000 };
}

export async function generate({ tokenizer, model }, prompt, opts, onToken) {
  const inputs = tokenizer.apply_chat_template([{ role: "user", content: prompt }], { add_generation_prompt: true, return_dict: true });
  const steps = [];
  let t0 = 0;
  const rec = new Recorder(opts.k || 8, (s) => {
    if (!t0) t0 = performance.now();
    if (steps.length) {
      steps[steps.length - 1].chosen = s.previous;
      onToken(steps[steps.length - 1], steps.length - 1);
    }
    const special = new Set(tokenizer.all_special_ids || []);
    steps.push({ top: s.top.map((c) => ({ ...c, end: special.has(c.id), text: special.has(c.id) ? "end" : tokenizer.decode([c.id]) })), chosen: null, at: performance.now() });
  });
  const list = new LogitsProcessorList();
  list.push(rec);
  const output = await model.generate({ ...inputs, max_new_tokens: opts.max || 48, do_sample: true, temperature: opts.temperature || 0.8, top_k: 0, logits_processor: list });
  const all = output.tolist ? output.tolist()[0] : Array.from(output.data);
  const last = steps[steps.length - 1];
  if (last && last.chosen === null) { last.chosen = Number(all[all.length - 1]); onToken(last, steps.length - 1); }
  const seconds = (performance.now() - t0) / 1000;
  return { steps, tokensPerSecond: steps.length > 1 ? (steps.length - 1) / seconds : 0, text: tokenizer.decode(all.slice(inputs.input_ids.dims.at(-1)).map(Number), { skip_special_tokens: true }) };
}
