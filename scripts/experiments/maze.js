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
// The model code is in small-model.js, shared with the Coupe driver.

import { NAMES } from "./maze-core.js";
import { scoreWords } from "./small-model.js";
export * from "./maze-core.js";
export { MODELS, probe, dtypeFor, loadModel } from "./small-model.js";
export { makeLearner, shortest } from "./maze-learner.js";

// The answer is started for the model, so the next word it writes is a move.
export const ANSWER_START = "I move";

/** The model's chances for the four moves: {up, down, left, right}. */
export const scoreMoves = (loaded, prompt) => scoreWords(loaded, prompt, NAMES, ANSWER_START);

// ---------------------------------------------------------------- drawing

// extra: more walkers to draw as dots, each {pos, color}.
export function draw(canvas, maze, agent, ghost, extra = []) {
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
  for (const e of extra) dot(e.pos, e.color, 0.28);
  dot(agent.pos, "#ff5a1f", 0.32);
}
