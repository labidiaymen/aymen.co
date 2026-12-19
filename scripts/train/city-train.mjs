// Trains the City driver with evolution strategies, in stages, in parallel
// workers. It saves its state every 10 generations to city-run/, and picks
// up from there when started again, so a restart of the machine loses at
// most 10 generations.
//
//   node scripts/train/city-train.mjs          start, or go on where it stopped
//   node scripts/train/city-train.mjs --status print where it is
//
// Each stage starts from the best network of the one before.

import { Worker, isMainThread, parentPort } from "worker_threads";
import os from "os";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import * as C from "../experiments/city-core.js";

const STAGES = [
  // An empty road, a mild crash cost: learn the lane first.
  { name: "lane", gens: 150, pairs: 48, eps: 6, lr: 0.02, weights: { crash: 100, lane: 2, crossers: false, stopped: false, oncoming: false } },
  // People and cars.
  { name: "traffic", gens: 600, pairs: 48, eps: 6, lr: 0.02, weights: { crash: 250 } },
  // A higher cost for hitting anything, smaller steps, more drives per try.
  { name: "careful", gens: 400, pairs: 48, eps: 10, lr: 0.01, weights: { crash: 700 } },
];
const SEC = 30;

if (!isMainThread) {
  parentPort.on("message", ({ genomes, seeds, start, weights }) => {
    const scores = genomes.map((g) => seeds.reduce((a, s) => a + C.episode(g, s, SEC, { weights }), 0) / seeds.length);
    parentPort.postMessage({ scores, start });
  });
} else {
  const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "city-run");
  const STATE = path.join(DIR, "state.json"), LOG = path.join(DIR, "log.txt");
  fs.mkdirSync(DIR, { recursive: true });
  const load = () => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : null);
  if (process.argv.includes("--status")) {
    const s = load();
    console.log(s ? `stage ${s.stage + 1} of ${STAGES.length} (${STAGES[s.stage]?.name ?? "done"}), generation ${s.gen}, best test score so far in this stage ${(s.stageBest ?? s.best)?.score?.toFixed(0) ?? "none yet"}${s.done ? ", finished" : ""}` : "not started");
    process.exit(0);
  }
  const log = (t) => { console.log(t); fs.appendFileSync(LOG, t + "\n"); };
  let st = load();
  if (st?.done) { log("The plan is finished."); process.exit(0); }
  const pack = (a) => Array.from(a, (v) => +v.toFixed(6));
  const fresh = (theta) => ({ theta, m: new Float32Array(C.WEIGHTS), v: new Float32Array(C.WEIGHTS), t: 0 });
  let es;
  if (!st) {
    st = { stage: 0, gen: 0, best: null, stageBest: null };
    es = C.esStart(C.seededRandom(1));
  } else {
    es = { theta: Float32Array.from(st.es.theta), m: Float32Array.from(st.es.m), v: Float32Array.from(st.es.v), t: st.es.t };
    log(`Going on from stage ${st.stage + 1}, generation ${st.gen}.`);
  }
  const W = Math.max(1, os.cpus().length);
  const workers = Array.from({ length: W }, () => new Worker(new URL(import.meta.url)));
  const evalAll = (genomes, seeds, weights) => new Promise((res) => {
    const scores = new Array(genomes.length); let left = W; const per = Math.ceil(genomes.length / W);
    workers.forEach((w, i) => {
      const start = i * per, part = genomes.slice(start, start + per);
      w.once("message", (m) => { m.scores.forEach((s, k) => (scores[m.start + k] = s)); if (--left === 0) res(scores); });
      w.postMessage({ genomes: part, seeds, start, weights });
    });
  });
  const save = () => fs.writeFileSync(STATE, JSON.stringify({ ...st, es: { theta: pack(es.theta), m: pack(es.m), v: pack(es.v), t: es.t } }));

  while (st.stage < STAGES.length) {
    const S = STAGES[st.stage];
    C.ES.lr = S.lr;
    // Each generation draws its own drives, from the stage and generation, so a restart repeats nothing by chance.
    const rand = C.seededRandom(1000003 * (st.stage + 1) + st.gen * 7919 + 17);
    const t0 = Date.now();
    const seeds = Array.from({ length: S.eps }, () => Math.floor(rand() * 1e9));
    const { genomes, eps } = C.esPropose(es, rand, S.pairs);
    const scores = await evalAll(genomes, seeds, S.weights);
    C.esUpdate(es, eps, scores);
    st.gen++;
    if (st.gen % 10 === 0 || st.gen === S.gens) {
      // A fixed test on 40 drives of a minute that training never sees.
      const test = Array.from({ length: 40 }, (_, i) => C.episode(es.theta, 9000 + i, 60, { detail: true, weights: S.weights }));
      const m = (f) => test.reduce((a, x) => a + f(x), 0) / test.length;
      const crashes = {}; for (const x of test) if (x.crash) crashes[x.crash] = (crashes[x.crash] || 0) + 1;
      const sc = m((x) => x.score);
      log(`${new Date().toISOString().slice(0, 16)} ${S.name} gen ${st.gen} | test score ${sc.toFixed(0)} metres ${m((x) => x.progress).toFixed(0)} lane ${m((x) => x.lane / x.time).toFixed(2)} other lane ${m((x) => x.other).toFixed(1)}s fast ${m((x) => x.fast).toFixed(1)} idle ${m((x) => x.idle).toFixed(1)} crashes ${JSON.stringify(crashes)} | ${Date.now() - t0} ms a generation`);
      if (!st.stageBest || sc > st.stageBest.score) {
        st.stageBest = { score: sc, gen: st.gen, genome: pack(es.theta) };
        fs.writeFileSync(path.join(DIR, `best-${S.name}.json`), JSON.stringify({ stage: S.name, gen: st.gen, score: sc, genome: st.stageBest.genome }));
      }
      if (st.stage === STAGES.length - 1) st.best = st.stageBest;
      save();
    }
    if (st.gen >= S.gens) {
      log(`Stage ${S.name} done. Best at generation ${st.stageBest.gen}, test score ${st.stageBest.score.toFixed(0)}.`);
      es = fresh(Float32Array.from(st.stageBest.genome));
      st.stage++; st.gen = 0; st.stageBest = null;
      if (st.stage >= STAGES.length) st.done = true;
      save();
    }
  }
  log("The plan is finished.");
  workers.forEach((w) => w.terminate());
}
