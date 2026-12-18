// Trains the robot's arm: turn three joints until the hand is at the target.
//   node scripts/train/robot-reach-train.mjs <generations> <seed> <out.json>
import * as C from "../experiments/robot-core.js";
import fs from "fs";
const [gens = 3000, seed = 1, out = "robot-reach.json"] = process.argv.slice(2);
const rand = C.seededRandom(+seed);
const theta = Float32Array.from({ length: C.REACH.size }, () => C.gauss(rand) * 0.1);
const state = C.esStart(theta);
const HP = { sigma: 0.03, lr: 0.01, decay: 0.0005 };
const PAIRS = 32;
const task = (r) => ({ start: r() < 0.3 ? C.REST.slice() : C.JOINT.map((j) => j.min + r() * (j.max - j.min)), target: C.reachableTarget(r) });
const vrand = C.seededRandom(777);
const checks = Array.from({ length: 200 }, () => task(vrand));
// How far from the target the hand ends, in cm, over the checks.
function miss(g) {
  const d = checks.map(({ start, target }) => {
    const q = start.slice();
    for (let s = 0; s < 1.5 * C.REACH_HZ; s++) C.reachStep(g, q, target, 1 / C.REACH_HZ);
    const { h } = C.armPoints(q);
    return Math.hypot(target[0] - h[0], target[1] - h[1], target[2] - h[2]) * 100;
  }).sort((a, b) => a - b);
  return { median: d[100], p90: d[180], cost: C.reachCost(g, checks) };
}
let best = Infinity;
const t0 = Date.now();
for (let gen = 1; gen <= +gens; gen++) {
  const { genomes, eps } = C.esPropose(state, rand, PAIRS, HP.sigma);
  const tasks = Array.from({ length: 24 }, () => task(rand));
  C.esUpdate(state, eps, genomes.map((g) => -C.reachCost(g, tasks)), HP);
  if (gen % 100 === 0) {
    const m = miss(state.theta);
    if (m.cost < best) { best = m.cost; fs.writeFileSync(out, JSON.stringify({ gen, medianCm: +m.median.toFixed(2), p90Cm: +m.p90.toFixed(2), genome: Array.from(state.theta, (v) => +v.toFixed(5)) })); }
    console.log("gen", gen, "median", m.median.toFixed(1), "cm  p90", m.p90.toFixed(1), "cm  cost", m.cost.toFixed(3), Math.round((Date.now() - t0) / gen), "ms/gen");
  }
}
