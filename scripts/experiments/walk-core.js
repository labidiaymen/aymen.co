// Learning to walk: the physics, the network and the evolution.
//
// Shared by the page and by a test in Node, so the page shows exactly what
// was tested. Pass in the Rapier module once it is initialised.
//
// A creature is a body on two legs. Each leg has a hip, a knee and an ankle,
// so six joints in all. A small network reads the body 30 times a second and
// sets a target angle for every joint. Motors pull each joint toward its
// target. Nothing tells it how to walk: the network starts random, and the
// walkers that get furthest are kept and copied with small changes.

export const POP = 24;          // creatures per generation
export const ELITE = 4;         // kept unchanged
export const PARENTS = 8;       // the best this many have children
export const SECONDS = 8;       // time each generation gets
export const HZ = 60;           // physics steps per second
export const THINK = 2;         // the network decides every 2 steps
export const HIDDEN = 16;

const TORSO = { x: 0.12, y: 0.28, z: 0.18 };
const UPPER = { x: 0.05, y: 0.22, z: 0.05 };
const LOWER = { x: 0.045, y: 0.22, z: 0.045 };
const FOOT = { x: 0.15, y: 0.03, z: 0.09 };
const START_Y = 2 * FOOT.y + 2 * (UPPER.y + LOWER.y) + TORSO.y + 0.01;
const HIP = { min: -1.2, max: 0.9 };
const KNEE = { min: -0.05, max: 1.8 };
const ANKLE = { min: -0.6, max: 0.6 };
const LIMITS = [HIP, KNEE, ANKLE];
// Motor strength, kept in one place so it can be tuned.
export const TUNE = { stiff: 1500, damp: 80, standBonus: 0.3, torsoDensity: 10, footX: 0.2, footZ: 0.11, seconds: 8 };
const SIDES = [0.11, -0.11];
export const LEGS = SIDES.length;
export const JOINTS = LEGS * 3;
export const INPUTS = 3 + 3 + 3 + 1 + JOINTS + 2;
export const OUTPUTS = JOINTS;
export const WEIGHTS = (INPUTS + 1) * HIDDEN + (HIDDEN + 1) * OUTPUTS;

// Ground in group 1. Creatures in group 2 touch only the ground, so they
// pass through each other and their own parts.
const GROUND_GROUPS = (0x0001 << 16) | 0xfffe;
const BODY_GROUPS = (0x0002 << 16) | 0x0001;

export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function gauss(rand) {
  const u = Math.max(rand(), 1e-9), v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function randomGenome(rand) {
  const g = new Float32Array(WEIGHTS);
  for (let i = 0; i < WEIGHTS; i++) g[i] = gauss(rand) * 0.5;
  return g;
}

/** The network: inputs to 16 hidden units to 6 outputs, tanh throughout.
 * hid, if given, receives the hidden units, for drawing. */
export function think(g, input, out, hid) {
  const h = new Float32Array(HIDDEN);
  let k = 0;
  for (let j = 0; j < HIDDEN; j++) {
    let s = g[k++];
    for (let i = 0; i < INPUTS; i++) s += g[k++] * input[i];
    h[j] = Math.tanh(s);
  }
  for (let o = 0; o < OUTPUTS; o++) {
    let s = g[k++];
    for (let j = 0; j < HIDDEN; j++) s += g[k++] * h[j];
    out[o] = Math.tanh(s);
  }
  if (hid) hid.set(h);
  return out;
}

// Quaternion helpers.
const qmul = (a, b) => ({
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
});
const qinv = (q) => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z });
function rotate(q, v) {
  const p = qmul(qmul(q, { w: 0, ...v }), qinv(q));
  return { x: p.x, y: p.y, z: p.z };
}
// Angle of b relative to a around the z axis they share.
function hingeAngle(a, b) {
  const r = qmul(qinv(a.rotation()), b.rotation());
  return 2 * Math.atan2(r.z, r.w);
}

function box(R, world, size, pos, density) {
  const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setLinearDamping(0.05).setAngularDamping(0.1));
  world.createCollider(R.ColliderDesc.cuboid(size.x, size.y, size.z).setDensity(density).setFriction(1.2).setCollisionGroups(BODY_GROUPS), body);
  return body;
}

function hinge(R, world, a, b, anchorA, anchorB, limits) {
  const data = R.JointData.revolute(anchorA, anchorB, { x: 0, y: 0, z: 1 });
  data.limitsEnabled = true;
  data.limits = [limits.min, limits.max];
  const j = world.createImpulseJoint(data, a, b, true);
  j.configureMotorPosition(0, TUNE.stiff, TUNE.damp);
  return j;
}

function makeCreature(R, world) {
  const torso = box(R, world, TORSO, { x: 0, y: START_Y, z: 0 }, TUNE.torsoDensity);
  const parts = [torso], joints = [], links = [];
  for (const z of SIDES) {
    const hipY = START_Y - TORSO.y;
    const upper = box(R, world, UPPER, { x: 0, y: hipY - UPPER.y, z }, 20);
    const lower = box(R, world, LOWER, { x: 0, y: hipY - 2 * UPPER.y - LOWER.y, z }, 20);
    const foot = box(R, world, { x: TUNE.footX, y: FOOT.y, z: TUNE.footZ }, { x: 0.04, y: FOOT.y, z }, 20);
    joints.push(hinge(R, world, torso, upper, { x: 0, y: -TORSO.y, z }, { x: 0, y: UPPER.y, z: 0 }, HIP));
    joints.push(hinge(R, world, upper, lower, { x: 0, y: -UPPER.y, z: 0 }, { x: 0, y: LOWER.y, z: 0 }, KNEE));
    joints.push(hinge(R, world, lower, foot, { x: 0, y: -LOWER.y, z: 0 }, { x: -0.04, y: FOOT.y, z: 0 }, ANKLE));
    links.push([torso, upper], [upper, lower], [lower, foot]);
    parts.push(upper, lower, foot);
  }
  return { torso, parts, joints, links, alive: true, x: 0, best: 0, standing: 0 };
}

export const SIZES = { TORSO, UPPER, LOWER, FOOT };

/**
 * One generation in one physics world. step() advances it by one physics
 * step, done is true once the time is up. Each creature's score is how far
 * forward its body got, stopping when it flips over.
 */
export function makeGeneration(R, genomes) {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / HZ;
  world.createCollider(R.ColliderDesc.cuboid(400, 0.1, 40).setTranslation(150, -0.1, 0).setFriction(1.2).setCollisionGroups(GROUND_GROUPS));
  const creatures = genomes.map(() => makeCreature(R, world));
  const input = new Float32Array(INPUTS), out = new Float32Array(OUTPUTS);
  let steps = 0;
  // What the first creature's network read, thought and answered last, for drawing.
  const probe = { input: new Float32Array(INPUTS), hidden: new Float32Array(HIDDEN), out: new Float32Array(OUTPUTS) };
  const total = TUNE.seconds * HZ;

  function step() {
    if (steps % THINK === 0) {
      const t = steps / HZ;
      creatures.forEach((c, n) => {
        if (!c.alive) return;
        const q = c.torso.rotation(), v = c.torso.linvel(), w = c.torso.angvel(), p = c.torso.translation();
        const up = rotate(qinv(q), { x: 0, y: 1, z: 0 });
        let i = 0;
        input[i++] = up.x; input[i++] = up.y; input[i++] = up.z;
        input[i++] = v.x / 2; input[i++] = v.y / 2; input[i++] = v.z / 2;
        input[i++] = w.x / 4; input[i++] = w.y / 4; input[i++] = w.z / 4;
        input[i++] = p.y - START_Y;
        for (const [a, b] of c.links) input[i++] = hingeAngle(a, b);
        input[i++] = Math.sin(t * Math.PI * 3); input[i++] = Math.cos(t * Math.PI * 3);
        think(genomes[n], input, out, n === 0 ? probe.hidden : undefined);
        if (n === 0) { probe.input.set(input); probe.out.set(out); }
        c.joints.forEach((j, k) => {
          const lim = LIMITS[k % 3];
          j.configureMotorPosition(lim.min + (out[k] + 1) / 2 * (lim.max - lim.min), TUNE.stiff, TUNE.damp);
        });
      });
    }
    world.step();
    steps++;
    for (const c of creatures) {
      if (!c.alive) continue;
      const p = c.torso.translation();
      c.x = p.x;
      c.best = Math.max(c.best, p.x);
      const up = rotate(c.torso.rotation(), { x: 0, y: 1, z: 0 });
      // Fallen: the body tips past about 60 degrees or drops low.
      if (up.y < 0.5 || p.y < START_Y * 0.5) c.alive = false;
      else c.standing = steps / HZ;
    }
  }

  return {
    world, creatures, step, probe,
    get done() { return steps >= total; },
    get time() { return steps / HZ; },
    // Distance forward, plus a little for every second still standing, so
    // that early on the ones that keep their balance are kept too.
    scores: () => creatures.map((c) => c.x + TUNE.standBonus * c.standing),
    free: () => world.free(),
  };
}

/** The next generation: the best kept, the rest copies of the best with small changes. */
export function evolve(genomes, scores, rand, sigma = 0.1) {
  const order = scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  const next = order.slice(0, ELITE).map((i) => genomes[i]);
  while (next.length < genomes.length) {
    const parent = genomes[order[Math.floor(rand() * PARENTS)]];
    const child = new Float32Array(WEIGHTS);
    for (let i = 0; i < WEIGHTS; i++) child[i] = parent[i] + gauss(rand) * sigma;
    next.push(child);
  }
  return { next, best: order[0] };
}

// ------------------------------------------------- evolution strategies
//
// After Salimans et al. 2017, "Evolution Strategies as a Scalable
// Alternative to Reinforcement Learning". One network. Each generation
// tries it with many small random changes, in pairs (+change, -change),
// ranks the results, and moves the network toward the changes that did
// better. Adam sets the size of each step.

export const ES = { sigma: 0.05, lr: 0.02, decay: 0.005 };

/** A walker's score: how far it got, a little for time standing, less if it fell. */
export const esScore = (c, fallPenalty = 0) => c.x + TUNE.standBonus * c.standing - (c.alive ? 0 : fallPenalty);

export function esStart(rand) {
  const theta = randomGenome(rand).map((v) => v * 0.2);
  return { theta, m: new Float32Array(WEIGHTS), v: new Float32Array(WEIGHTS), t: 0 };
}

/** The genomes to try this generation: the network first, then the pairs. */
export function esPropose(state, rand, pairs) {
  const eps = Array.from({ length: pairs }, () => Float32Array.from({ length: WEIGHTS }, () => gauss(rand)));
  const genomes = [state.theta];
  for (const e of eps) {
    genomes.push(state.theta.map((x, i) => x + ES.sigma * e[i]));
    genomes.push(state.theta.map((x, i) => x - ES.sigma * e[i]));
  }
  return { genomes, eps };
}

/** Moves the network, given each genome's score in the same order. */
export function esUpdate(state, eps, scores) {
  const pairs = eps.length;
  // Rank shaping: the order of the results counts, not their size.
  const order = scores.slice(1).map((s, i) => [s, i]).sort((a, b) => a[0] - b[0]);
  const rank = new Float32Array(scores.length - 1);
  order.forEach(([, i], k) => { rank[i] = k / (order.length - 1) - 0.5; });
  const grad = new Float32Array(WEIGHTS);
  for (let p = 0; p < pairs; p++) { const d = rank[2 * p] - rank[2 * p + 1]; for (let i = 0; i < WEIGHTS; i++) grad[i] += d * eps[p][i]; }
  state.t++;
  const { m, v, theta } = state;
  for (let i = 0; i < WEIGHTS; i++) {
    const g = grad[i] / (pairs * ES.sigma) - ES.decay * theta[i];
    m[i] = 0.9 * m[i] + 0.1 * g; v[i] = 0.999 * v[i] + 0.001 * g * g;
    theta[i] += ES.lr * (m[i] / (1 - 0.9 ** state.t)) / (Math.sqrt(v[i] / (1 - 0.999 ** state.t)) + 1e-8);
  }
}
