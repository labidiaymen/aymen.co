// The language model for the Web OS: Qwen3 0.6B, in the browser. Loaded
// only when the visitor runs it live.
//
// Qwen3 was trained to call tools. Its thinking mode is off here: the
// template is asked for an answer straight away, which keeps each answer
// short. Its chat template puts the list of tools and their schemas in the
// system message, and the model answers with each call as JSON between
// <tool_call> and </tool_call>. The page reads those calls, checks them and
// runs them. See web-os-tools.js.
//
// It runs with transformers.js, on the graphics card through WebGPU when
// there is one, else on the processor through WebAssembly. The browser keeps
// the files after the first download.

import { AutoTokenizer, AutoModelForCausalLM, TextStreamer, DynamicCache, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm";
import { chatTools } from "./web-os-tools.js";

env.allowLocalModels = false;
env.backends.onnx.wasm.proxy = true;
// All the processor's cores, in place of the default of half of them.
env.backends.onnx.wasm.numThreads = Math.min(navigator.hardwareConcurrency || 4, 8);

export const MODEL = "onnx-community/Qwen3-0.6B-ONNX";
export const NAME = "Qwen3 0.6B";
// Sizes in MB of the file each version downloads, from the Hub listing.
const MB = { q4f16: 569, q4: 919, q8: 617 };

export async function probe() {
  const gpu = { webgpu: false, f16: false };
  if (navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) { gpu.webgpu = true; gpu.f16 = adapter.features.has("shader-f16"); }
    } catch {}
  }
  return gpu;
}
const dtypeFor = (gpu, wasm) => (gpu.webgpu && !wasm ? (gpu.f16 ? "q4f16" : "q4") : "q8");
export const sizeMB = (gpu) => MB[dtypeFor(gpu, false)];

/** progress(loaded, total) in bytes, over all the files. */
export async function load(gpu, progress, wasm = false) {
  const device = gpu.webgpu && !wasm ? "webgpu" : "wasm";
  const dtype = dtypeFor(gpu, wasm);
  const files = {};
  const progress_callback = (p) => {
    if (p.status !== "progress" || !p.total) return;
    files[p.file] = [p.loaded, p.total];
    const all = Object.values(files);
    progress?.(all.reduce((a, f) => a + f[0], 0), all.reduce((a, f) => a + f[1], 0));
  };
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL, { progress_callback });
  // See small-model.js: lazyRelease gives the graphics card's buffers back after each turn.
  const session_options = device === "webgpu" ? { executionProviders: [{ name: "webgpu", storageBufferCacheMode: "lazyRelease" }] } : undefined;
  const model = await AutoModelForCausalLM.from_pretrained(MODEL, { device, dtype, progress_callback, session_options });
  // Every conversation starts with the same system message: the
  // instructions, the date and the tools, several hundred tokens. On the
  // processor, reading them is most of the wait. So the model reads them
  // once, and each answer starts from what it kept of them, its key-value
  // cache. On the graphics card the reading is quick, and the runtime frees
  // cache buffers it replaces, so the cache is not shared there.
  // One kept cache for each system message: Tools mode and Screen mode each have their own.
  const prefixes = new Map();
  const ids = (t) => Array.from(t.data, Number);
  async function prefixFor(system, tools) {
    if (device !== "wasm") return null;
    const key = system + JSON.stringify(tools);
    if (prefixes.has(key)) return prefixes.get(key);
    const text = tokenizer.apply_chat_template([{ role: "system", content: system }], { tools, tokenize: false, enable_thinking: false });
    const inputs = tokenizer(text, { add_special_tokens: false });
    const out = await model.generate({ ...inputs, max_new_tokens: 1, do_sample: false, return_dict_in_generate: true });
    const pre = { ids: ids(inputs.input_ids), cache: out.past_key_values };
    prefixes.set(key, pre);
    return pre;
  }
  return {
    device,
    /** Reads the system message ahead of the first request. */
    warm: (system, tools = chatTools()) => prefixFor(system, tools),
    /**
     * Writes one answer to the conversation so far, with the tools in the
     * prompt. onText(textSoFar) is called as it writes. Always the most
     * likely token, so the same conversation gets the same answer.
     */
    async ask(messages, onText, tools = chatTools(), max = 160) {
      const t0 = performance.now();
      const inputs = tokenizer.apply_chat_template(messages, { tools, add_generation_prompt: true, return_dict: true, enable_thinking: false });
      const all = ids(inputs.input_ids);
      const pre = await prefixFor(messages[0].content, tools);
      const extra = {};
      // A copy of the cache object, holding the same tensors: generate()
      // adds to its copy and leaves the kept one as it was.
      if (pre && pre.ids.length < all.length && pre.ids.every((v, i) => v === all[i])) extra.past_key_values = new DynamicCache({ ...pre.cache });
      let text = "";
      const streamer = new TextStreamer(tokenizer, { skip_prompt: true, skip_special_tokens: true, callback_function: (t) => { text += t; onText?.(text); } });
      const out = await model.generate({ ...inputs, ...extra, max_new_tokens: max, do_sample: false, streamer });
      const n = all.length;
      const raw = tokenizer.decode(out.slice(null, [n, null]).tolist()[0].map(Number), { skip_special_tokens: true });
      return { raw, ms: Math.round(performance.now() - t0) };
    },
  };
}
