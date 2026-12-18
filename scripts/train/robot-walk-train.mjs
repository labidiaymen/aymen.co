// Trains the robot's legs: from the Walker's network, to walk to a point
// and stop there, with a box or without, upright.
//   node scripts/train/robot-walk-train.mjs <generations> <seed> <out.json> [start.json]
import R from "../../node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs";
import * as C from "../experiments/robot-core.js";
import fs from "fs";
await R.init();
const [gens = 1000, seed = 1, out = "robot-walk.json", from] = process.argv.slice(2);
const rand = C.seededRandom(+seed);
// Settings from the environment, kept with the result so the page builds the same body.
const cfg = { body: { holdUpright: process.env.HOLD === "1" }, trip: { upright: +(process.env.UPRIGHT || 0.6), tall: +(process.env.TALL || 0), stop: +(process.env.STOP || 2) } };
Object.assign(C.BODY, cfg.body);
Object.assign(C.TRIP, cfg.trip);
console.log("settings", JSON.stringify(cfg));
const walker = JSON.parse(fs.readFileSync(new URL("../experiments/walker-trained.json", import.meta.url)));
let theta = from === "random" ? Float32Array.from({ length: C.WALK.size }, () => C.gauss(rand) * 0.1)
  : from ? Float32Array.from(JSON.parse(fs.readFileSync(from)).genome) : C.fromWalker(Float32Array.from(walker.genome));
const state = C.esStart(theta);
const HP = { sigma: 0.04, lr: 0.01, decay: 0.001 };
const PAIRS = 24;
// The same trips every time we check, so the checks compare.
const vrand = C.seededRandom(999);
const checks = Array.from({ length: 6 }, () => C.tripPlan(vrand));
function check(g) {
  let c = 0;
  for (const plan of checks) c += C.tripCost(R, [g], plan)[0];
  return c / checks.length;
}
let best = check(state.theta), bestGen = 0;
console.log("start", best.toFixed(2));
const t0 = Date.now();
for (let gen = 1; gen <= +gens; gen++) {
  const { genomes, eps } = C.esPropose(state, rand, PAIRS, HP.sigma);
  const plan = C.tripPlan(rand);
  const costs = C.tripCost(R, genomes, plan);
  C.esUpdate(state, eps, costs.map((c) => -c), HP);
  if (gen % 20 === 0) {
    const c = check(state.theta);
    if (c < best) { best = c; bestGen = gen; fs.writeFileSync(out, JSON.stringify({ gen, cost: +c.toFixed(3), ...cfg, genome: Array.from(state.theta, (v) => +v.toFixed(5)) })); }
    console.log("gen", gen, "check", c.toFixed(2), "best", best.toFixed(2), "at", bestGen, Math.round((Date.now() - t0) / gen), "ms/gen");
  }
}
