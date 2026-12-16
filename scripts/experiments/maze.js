// Maze
// ====
//
// A small language model drives an agent through a maze, one move at a time,
// in the visitor's browser. Each turn the page writes what the agent can see
// as text, the model reads it, and the page reads the chance the model gives
// to each of the four moves. A random walker runs the same maze beside it,
// so the model can be judged against chance.
//
// The model never sees the map. It only gets the open ways from where the
// agent stands, and with memory on, how often it has been down each one.
// It can only pick an open way: walls are not offered.
//
// The models come from the Hugging Face Hub and run with transformers.js,
// on the graphics card through WebGPU when there is one, else on the
// processor through WebAssembly. The browser keeps the files after the first
// download.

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

import { MOVES, NAMES } from "./maze-core.js";
export * from "./maze-core.js";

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
  const model = await AutoModelForCausalLM.from_pretrained(id, { device, dtype, progress_callback });
  // The first token of every spelling of every move, so "Right" and " right" both count.
  const ids = {};
  for (const m of NAMES) {
    ids[m] = new Set();
    for (const v of [m, m[0].toUpperCase() + m.slice(1), " " + m, " " + m[0].toUpperCase() + m.slice(1)]) ids[m].add(tokenizer.encode(v, { add_special_tokens: false })[0]);
  }
  return { key, tokenizer, model, ids, device, dtype };
}

// The answer is started for the model, so the next word it writes is a move.
export const ANSWER_START = "I move";

/**
 * Reads the model's chances for the four moves, after the prompt.
 * Returns {up, down, left, right}: each the share of all the model's
 * probability that went to that move.
 */
export async function scoreMoves(loaded, prompt) {
  const { tokenizer, model, ids } = loaded;
  const text = tokenizer.apply_chat_template([{ role: "user", content: prompt }], { add_generation_prompt: true, tokenize: false }) + ANSWER_START;
  const inputs = tokenizer(text, { add_special_tokens: false });
  const { logits } = await model(inputs);
  const [, len, vocab] = logits.dims;
  const last = logits.data.subarray((len - 1) * vocab, len * vocab);
  let max = -Infinity;
  for (let i = 0; i < vocab; i++) if (last[i] > max) max = last[i];
  let sum = 0;
  for (let i = 0; i < vocab; i++) sum += Math.exp(last[i] - max);
  const p = {};
  for (const m of NAMES) { p[m] = 0; for (const i of ids[m]) p[m] += Math.exp(last[i] - max) / sum; }
  return p;
}

// ---------------------------------------------------------------- drawing

export function draw(canvas, maze, agent, ghost) {
  const dpr = Math.min(devicePixelRatio, 2);
  // Capped, so the drawing can never push its own box wider.
  const size = Math.min(canvas.clientWidth, 1200);
  if (!size) return;
  if (canvas.width !== Math.round(size * dpr)) { canvas.width = Math.round(size * dpr); canvas.height = Math.round(size * dpr); }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const c = size / maze.W;
  // The trail: cells the agent has walked, darker the more it went back.
  for (const [key, n] of agent.visits) {
    const [x, y] = key.split(",").map(Number);
    ctx.fillStyle = `rgba(255, 90, 31, ${Math.min(0.5, 0.1 + n * 0.08)})`;
    ctx.fillRect(x * c + 1, y * c + 1, c - 2, c - 2);
  }
  // The exit.
  ctx.strokeStyle = "#ff5a1f";
  ctx.lineWidth = 2;
  ctx.strokeRect(maze.exit[0] * c + 3, maze.exit[1] * c + 3, c - 6, c - 6);
  // Walls as raised white blocks with a soft shadow.
  ctx.save();
  ctx.shadowColor = "rgba(60, 50, 40, 0.22)";
  ctx.shadowBlur = c * 0.25;
  ctx.shadowOffsetY = c * 0.12;
  ctx.fillStyle = "#f6f3ee";
  for (let y = 0; y < maze.W; y++) for (let x = 0; x < maze.W; x++) if (maze.g[y][x] === "#") ctx.fillRect(x * c + 0.5, y * c + 0.5, c - 1, c - 1);
  ctx.restore();
  // The random walker, then the agent on top.
  const dot = (p, fill, r) => { ctx.beginPath(); ctx.arc((p[0] + 0.5) * c, (p[1] + 0.5) * c, c * r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
  if (ghost) dot(ghost.pos, "rgba(95, 90, 82, 0.55)", 0.26);
  dot(agent.pos, "#ff5a1f", 0.32);
}
