// A small language model in the browser, used to pick one word from a short list.
// Shared by the maze and the Coupe driver.
//
// The models come from the Hugging Face Hub and run with transformers.js,
// on the graphics card through WebGPU when there is one, else on the
// processor through WebAssembly. The browser keeps the files after the first
// download.
//
// The model is not asked to write. The page starts its answer for it
// ("I move", "I pick"), and reads the chance the model gives to each word of
// the list as the next word. Every spelling counts: "left", "Left", " left".

import {
  AutoTokenizer,
  AutoModelForCausalLM,
  env,
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm";

env.allowLocalModels = false;
env.backends.onnx.wasm.proxy = true;

// Sizes in MB of the file each version downloads, from the Hub listings.
export const MODELS = {
  "smollm2-135m": { id: "HuggingFaceTB/SmolLM2-135M-Instruct", name: "SmolLM2 135M", mb: { q4f16: 118, q4: 182, q8: 137 } },
  "smollm2-360m": { id: "HuggingFaceTB/SmolLM2-360M-Instruct", name: "SmolLM2 360M", mb: { q4f16: 273, q4: 388, q8: 365 } },
  "qwen2.5-0.5b": { id: "onnx-community/Qwen2.5-0.5B-Instruct", name: "Qwen2.5 0.5B", mb: { q4f16: 483, q4: 786, q8: 512 } },
};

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

export const dtypeFor = (gpu, forceWasm) => (gpu.webgpu && !forceWasm ? (gpu.f16 ? "q4f16" : "q4") : "q8");

export async function loadModel(key, gpu, forceWasm, onProgress) {
  const { id } = MODELS[key];
  const device = gpu.webgpu && !forceWasm ? "webgpu" : "wasm";
  const dtype = dtypeFor(gpu, forceWasm);
  const files = {};
  const progress_callback = (e) => {
    if (e.status === "progress" && e.total) files[e.file] = [e.loaded, e.total];
    let a = 0, b = 0;
    for (const f in files) { a += files[f][0]; b += files[f][1]; }
    onProgress?.(a, b);
  };
  const tokenizer = await AutoTokenizer.from_pretrained(id, { progress_callback });
  // On the graphics card the runtime keeps every buffer it made for reuse.
  // The prompt changes length each turn, so it keeps making new ones, and a
  // phone runs out of memory. lazyRelease gives them back after each turn.
  const session_options = device === "webgpu" ? { executionProviders: [{ name: "webgpu", storageBufferCacheMode: "lazyRelease" }] } : undefined;
  const model = await AutoModelForCausalLM.from_pretrained(id, { device, dtype, progress_callback, session_options });
  return { key, tokenizer, model, device, dtype, ids: new Map() };
}

// The first token of every spelling of a word, kept once worked out.
function firstTokens(loaded, word) {
  if (!loaded.ids.has(word)) {
    const set = new Set();
    const cap = word[0].toUpperCase() + word.slice(1);
    for (const v of [word, cap, " " + word, " " + cap]) set.add(loaded.tokenizer.encode(v, { add_special_tokens: false })[0]);
    loaded.ids.set(word, set);
  }
  return loaded.ids.get(word);
}

/**
 * Reads the model's chances for each word of a list, as the next word after
 * the prompt and the start of the answer. Returns {word: share}, where each
 * share is the part of all the model's probability that went to that word.
 */
export async function scoreWords(loaded, prompt, words, answerStart) {
  const { tokenizer, model } = loaded;
  const text = tokenizer.apply_chat_template([{ role: "user", content: prompt }], { add_generation_prompt: true, tokenize: false }) + answerStart;
  const inputs = tokenizer(text, { add_special_tokens: false });
  const out = await model(inputs);
  const { logits } = out;
  const [, len, vocab] = logits.dims;
  // Copy the one row needed, then free everything the model returned. On a
  // phone, results left for the garbage collector pile up over a few turns
  // until the browser closes the tab.
  const last = logits.data.slice((len - 1) * vocab, len * vocab);
  for (const k in out) {
    const v = out[k];
    if (v && typeof v.dispose === "function") v.dispose();
    else if (v && typeof v === "object") for (const t of Object.values(v)) t?.dispose?.();
  }
  for (const t of Object.values(inputs)) t?.dispose?.();
  let max = -Infinity;
  for (let i = 0; i < vocab; i++) if (last[i] > max) max = last[i];
  let sum = 0;
  for (let i = 0; i < vocab; i++) sum += Math.exp(last[i] - max);
  const p = {};
  for (const w of words) { p[w] = 0; for (const i of firstTokens(loaded, w)) p[w] += Math.exp(last[i] - max) / sum; }
  return p;
}

/** Draws one word in proportion to the chances, sharpened by the temperature. */
export function pickWord(chances, words, temperature, rand = Math.random) {
  const w = words.map((k) => Math.pow(chances[k] + 1e-12, 1 / temperature));
  const total = w.reduce((a, b) => a + b, 0);
  let u = rand() * total;
  for (let i = 0; i < words.length; i++) if ((u -= w[i]) <= 0) return words[i];
  return words[words.length - 1];
}
