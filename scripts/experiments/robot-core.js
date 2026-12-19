// The robot for the Warehouse: two legs and two arms, each moved by a small
// neural network. Shared by the page and by the training scripts in Node, so
// the page runs exactly what was trained.
//
// Legs. The body is the Walker's: a torso on two legs, a hip, a knee and an
// ankle each, simulated by Rapier. The network is the Walker's too, given two
// more inputs: how far it still has to go, and whether it carries a box. It
// was trained from the Walker's network to walk to a point and stop there.
// The body walks in a plane: it cannot fall to the side, and it cannot turn.
// The page turns it, in plain code, at each belt.
//
// Arms. Each arm has three joints: the shoulder swings forward and out, and
// the elbow bends. A network reads where the hand is, where it should be and
// its joint angles, and answers how fast to turn each joint. The left arm is
// the right arm in a mirror, so one network moves both.

// ------------------------------------------------------------ networks

export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
export function gauss(rand) {
  const u = Math.max(rand(), 1e-9), v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** A network of one hidden layer, tanh throughout. */
export function net(inputs, hidden, outputs) {
  const size = (inputs + 1) * hidden + (hidden + 1) * outputs;
  const h = new Float32Array(hidden);
  function run(g, input, out, hid) {
    let k = 0;
    for (let j = 0; j < hidden; j++) {
      let s = g[k++];
      for (let i = 0; i < inputs; i++) s += g[k++] * input[i];
      h[j] = Math.tanh(s);
    }
    for (let o = 0; o < outputs; o++) {
      let s = g[k++];
      for (let j = 0; j < hidden; j++) s += g[k++] * h[j];
      out[o] = Math.tanh(s);
    }
    if (hid) hid.set(h);
    return out;
  }
  return { inputs, hidden, outputs, size, run };
}

// Evolution strategies with Adam, as for the Walker and the City.
export function esStart(theta) {
  return { theta: Float32Array.from(theta), m: new Float32Array(theta.length), v: new Float32Array(theta.length), t: 0 };
}
export function esPropose(state, rand, pairs, sigma) {
  const n = state.theta.length;
  const eps = Array.from({ length: pairs }, () => Float32Array.from({ length: n }, () => gauss(rand)));
  const genomes = [state.theta];
  for (const e of eps) {
    genomes.push(state.theta.map((x, i) => x + sigma * e[i]));
    genomes.push(state.theta.map((x, i) => x - sigma * e[i]));
  }
  return { genomes, eps };
}
export function esUpdate(state, eps, scores, { sigma, lr, decay = 0.002 }) {
  const n = state.theta.length, pairs = eps.length;
  const order = scores.slice(1).map((s, i) => [s, i]).sort((a, b) => a[0] - b[0]);
  const rank = new Float32Array(scores.length - 1);
  order.forEach(([, i], k) => { rank[i] = k / (order.length - 1) - 0.5; });
  const grad = new Float32Array(n);
  for (let p = 0; p < pairs; p++) { const d = rank[2 * p] - rank[2 * p + 1]; for (let i = 0; i < n; i++) grad[i] += d * eps[p][i]; }
  state.t++;
  const { m, v, theta } = state;
  for (let i = 0; i < n; i++) {
    const g = grad[i] / (pairs * sigma) - decay * theta[i];
    m[i] = 0.9 * m[i] + 0.1 * g; v[i] = 0.999 * v[i] + 0.001 * g * g;
    theta[i] += lr * (m[i] / (1 - 0.9 ** state.t)) / (Math.sqrt(v[i] / (1 - 0.999 ** state.t)) + 1e-8);
  }
}

// ------------------------------------------------------------ legs

export const HZ = 60, THINK = 2;
export const TORSO = { x: 0.12, y: 0.28, z: 0.18 };
export const UPPER = { x: 0.05, y: 0.22, z: 0.05 };
export const LOWER = { x: 0.045, y: 0.22, z: 0.045 };
export const FOOT = { x: 0.2, y: 0.03, z: 0.11 };
export const START_Y = 2 * FOOT.y + 2 * (UPPER.y + LOWER.y) + TORSO.y + 0.01;
const HIP = { min: -1.2, max: 0.9 }, KNEE = { min: -0.05, max: 1.8 }, ANKLE = { min: -0.6, max: 0.6 };
const LIMITS = [HIP, KNEE, ANKLE];
const STIFF = 1500, DAMP = 80, TORSO_DENSITY = 10, LIMB_DENSITY = 20;
const SIDES = [0.11, -0.11];
// The Walker's 18 inputs, then how far is left and whether it carries a box.
export const WALK = net(20, 16, 6);
const WALKER_INPUTS = 18;
// What a box weighs, as a share of the torso, held in front of it.
export const CARRY = { mass: 0.15, x: 0.3, y: 0.02 };

// How the body is built. holdUpright keeps the torso from tilting, as if
// on a harness: then the network moves the legs but does not balance.
export const BODY = { holdUpright: false };

const GROUND_GROUPS = (0x0001 << 16) | 0xfffe;
const BODY_GROUPS = (0x0002 << 16) | 0x0001;

/** The Walker's network with two more inputs, weighted zero, to start from. */
export function fromWalker(g) {
  const out = new Float32Array(WALK.size);
  let k = 0, o = 0;
  for (let j = 0; j < 16; j++) {
    out[o++] = g[k++];
    for (let i = 0; i < WALKER_INPUTS; i++) out[o++] = g[k++];
    out[o++] = 0; out[o++] = 0;
  }
  while (k < g.length) out[o++] = g[k++];
  return out;
}

const qmul = (a, b) => ({
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
});
const qinv = (q) => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z });
function rotate(q, v) { const p = qmul(qmul(q, { w: 0, ...v }), qinv(q)); return { x: p.x, y: p.y, z: p.z }; }
function hingeAngle(a, b) { const r = qmul(qinv(a.rotation()), b.rotation()); return 2 * Math.atan2(r.z, r.w); }

export function makeWorld(R) {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / HZ;
  world.createCollider(R.ColliderDesc.cuboid(2000, 0.1, 40).setTranslation(1000, -0.1, 0).setFriction(1.2).setCollisionGroups(GROUND_GROUPS));
  return world;
}

function part(R, world, size, pos, density, planar) {
  const desc = R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setLinearDamping(0.05).setAngularDamping(0.1);
  const body = world.createRigidBody(desc);
  if (planar) { body.setEnabledTranslations(true, true, false, true); body.setEnabledRotations(false, false, !BODY.holdUpright, true); }
  world.createCollider(R.ColliderDesc.cuboid(size.x, size.y, size.z).setDensity(density).setFriction(1.2).setCollisionGroups(BODY_GROUPS), body);
  return body;
}
function hinge(R, world, a, b, anchorA, anchorB, lim) {
  const data = R.JointData.revolute(anchorA, anchorB, { x: 0, y: 0, z: 1 });
  data.limitsEnabled = true;
  data.limits = [lim.min, lim.max];
  const j = world.createImpulseJoint(data, a, b, true);
  j.configureMotorPosition(0, STIFF, DAMP);
  return j;
}

/**
 * A body on two legs at x0, moved by the network g. step(goal, carry) runs one
 * physics step: goal is the x it should walk to, carry whether it holds a box.
 */
export function makeLegs(R, world, g, x0 = 0) {
  const torso = part(R, world, TORSO, { x: x0, y: START_Y, z: 0 }, TORSO_DENSITY, true);
  const parts = { torso, legs: [] }, joints = [], links = [];
  for (const z of SIDES) {
    const hipY = START_Y - TORSO.y;
    const upper = part(R, world, UPPER, { x: x0, y: hipY - UPPER.y, z }, LIMB_DENSITY);
    const lower = part(R, world, LOWER, { x: x0, y: hipY - 2 * UPPER.y - LOWER.y, z }, LIMB_DENSITY);
    const foot = part(R, world, FOOT, { x: x0 + 0.04, y: FOOT.y, z }, LIMB_DENSITY);
    joints.push(hinge(R, world, torso, upper, { x: 0, y: -TORSO.y, z }, { x: 0, y: UPPER.y, z: 0 }, HIP));
    joints.push(hinge(R, world, upper, lower, { x: 0, y: -UPPER.y, z: 0 }, { x: 0, y: LOWER.y, z: 0 }, KNEE));
    joints.push(hinge(R, world, lower, foot, { x: 0, y: -LOWER.y, z: 0 }, { x: -0.04, y: FOOT.y, z: 0 }, ANKLE));
    links.push([torso, upper], [upper, lower], [lower, foot]);
    parts.legs.push({ upper, lower, foot });
  }
  // The box it carries: a weight in front of the torso, touching nothing.
  const torsoMass = torso.mass();
  const weight = world.createCollider(R.ColliderDesc.cuboid(0.05, 0.05, 0.05).setTranslation(CARRY.x, CARRY.y, 0)
    .setDensity(0).setCollisionGroups(0), torso);
  const heavy = CARRY.mass * torsoMass / 0.001;
  const input = new Float32Array(WALK.inputs), out = new Float32Array(WALK.outputs);
  const probe = { input: new Float32Array(WALK.inputs), hidden: new Float32Array(WALK.hidden), out: new Float32Array(WALK.outputs) };
  let steps = 0, carrying = false, standing = false;
  const body = {
    parts, alive: true, probe,
    get x() { return torso.translation().x; },
    get speed() { return torso.linvel().x; },
    setCarry(on) { if (on !== carrying) { carrying = on; weight.setDensity(on ? heavy : 0); } },
    // Before world.step(): the network decides every THINK steps.
    think(goal) {
      if (!body.alive) return;
      // From standing, the step clock starts again at zero: the walk then
      // starts on the same step every time. Other starts make it fall.
      if (standing) { standing = false; steps = 0; torso.setEnabledTranslations(true, true, false, true); torso.setEnabledRotations(false, false, !BODY.holdUpright, true); }
      if (steps++ % THINK) return;
      const t = steps / HZ;
      const q = torso.rotation(), v = torso.linvel(), w = torso.angvel(), p = torso.translation();
      const up = rotate(qinv(q), { x: 0, y: 1, z: 0 });
      let i = 0;
      input[i++] = up.x; input[i++] = up.y; input[i++] = up.z;
      input[i++] = v.x / 2; input[i++] = v.y / 2; input[i++] = v.z / 2;
      input[i++] = w.x / 4; input[i++] = w.y / 4; input[i++] = w.z / 4;
      input[i++] = p.y - START_Y;
      for (const [a, b] of links) input[i++] = hingeAngle(a, b);
      input[i++] = Math.sin(t * Math.PI * 3); input[i++] = Math.cos(t * Math.PI * 3);
      input[i++] = Math.max(-1, Math.min(1, (goal - p.x) / 2));
      input[i++] = carrying ? 1 : 0;
      WALK.run(g, input, out, probe.hidden);
      probe.input.set(input); probe.out.set(out);
      joints.forEach((j, k) => { const lim = LIMITS[k % 3]; j.configureMotorPosition(lim.min + (out[k] + 1) / 2 * (lim.max - lim.min), STIFF, DAMP); });
    },
    // Standing is plain code, not the network: the torso is held upright and
    // in place, and both legs go straight. The network takes over again at the next think().
    stand() {
      if (!body.alive) return;
      steps++;
      if (!standing) {
        standing = true;
        torso.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        torso.setAngvel({ x: 0, y: 0, z: 0 }, true);
        torso.setEnabledRotations(false, false, false, true);
        torso.setLinvel({ x: 0, y: 0, z: 0 }, true);
        torso.setEnabledTranslations(false, true, false, true);
      }
      for (const j of joints) j.configureMotorPosition(0, STIFF, DAMP);
    },
    // After world.step().
    check() {
      if (!body.alive) return;
      const up = rotate(torso.rotation(), { x: 0, y: 1, z: 0 });
      // Held upright it cannot tip over: it has fallen when it sits down.
      if (up.y < 0.5 || torso.translation().y < START_Y * (BODY.holdUpright ? 0.38 : 0.5)) body.alive = false;
    },
    // How far the torso leans forward, in radians.
    get lean() { const up = rotate(torso.rotation(), { x: 0, y: 1, z: 0 }); return Math.atan2(up.x, up.y); },
    remove() {
      for (const b of [torso, ...parts.legs.flatMap((l) => [l.upper, l.lower, l.foot])]) world.removeRigidBody(b);
    },
  };
  return body;
}

/**
 * One training run of the legs: walk to a point, stand, carry or not, walk
 * to the next point, stand. Lower is better: how far from the point, over
 * time and at the end of each stand, and a fall costs the most.
 */
export const TRIP = { min: 1.4, max: 2.4, stand: 2.5, walk: 6, upright: 0.6, tall: 0, stop: 2 };
export function tripPlan(rand) {
  const legs = [];
  let x = 0, carry = rand() < 0.5;
  for (let k = 0; k < 2; k++) {
    x += TRIP.min + rand() * (TRIP.max - TRIP.min);
    legs.push({ goal: x, carry });
    carry = !carry;
  }
  return legs;
}
export function tripCost(R, genomes, plan) {
  const world = makeWorld(R);
  const bodies = genomes.map((g) => makeLegs(R, world, g));
  const cost = new Float64Array(genomes.length);
  const per = (TRIP.walk + TRIP.stand) * HZ;
  // Let them settle on their feet first, standing at the start.
  for (let s = 0; s < 30; s++) { for (const b of bodies) b.think(0); world.step(); }
  for (const leg of plan) {
    for (const b of bodies) b.setCarry(leg.carry);
    for (let s = 0; s < per; s++) {
      for (const b of bodies) b.think(leg.goal);
      world.step();
      bodies.forEach((b, n) => {
        if (!b.alive) return;
        b.check();
        if (!b.alive) { cost[n] += 40 + (per - s) / HZ * Math.abs(leg.goal - b.x) * 0.5; return; }
        const off = Math.abs(leg.goal - b.x);
        const low = Math.max(0, START_Y - 0.12 - b.parts.torso.translation().y);
        cost[n] += (off * 0.5 + Math.abs(b.lean) * TRIP.upright + low * TRIP.tall) / HZ;
        // In the last second of the stand: be there, and be still.
        if (s >= per - HZ) cost[n] += (off * TRIP.stop + Math.abs(b.speed)) / HZ;
      });
    }
  }
  world.free();
  return Array.from(cost);
}

// ------------------------------------------------------------ arms
//
// In the torso's frame: x forward, y up, z to the right. The right shoulder
// is at SHOULDER, the left one mirrored across z.

export const SHOULDER = { x: 0.0, y: TORSO.y - 0.04, z: 0.21 };
export const ARM = { upper: 0.3, fore: 0.3, hand: 0.05 };
// Swing forward, out to the side, and the elbow.
export const JOINT = [{ min: -0.6, max: 2.7 }, { min: -0.75, max: 1.3 }, { min: 0, max: 2.4 }];
export const REST = [0.1, 0.12, 0.35];
export const REACH = net(9, 16, 3);
export const TURN = 3.2;      // the fastest a joint turns, radians a second
export const REACH_HZ = 30;

/** Where the elbow and the hand of the right arm are, for joint angles q. */
export function armPoints(q, out = { e: [0, 0, 0], h: [0, 0, 0] }) {
  const [p, a, el] = q;
  // The arm hangs straight down at zero. Swinging forward turns it around
  // the z axis, going out turns it around the x axis, toward +z.
  const sp = Math.sin(p), cp = Math.cos(p), sa = Math.sin(a), ca = Math.cos(a);
  const rot = (x, y) => [x, y * ca, -y * sa];        // around x, by a, outward
  const u = rot(ARM.upper * sp, -ARM.upper * cp);
  const fa = p + el, f = ARM.fore + ARM.hand;
  const v = rot(f * Math.sin(fa), -f * Math.cos(fa));
  out.e[0] = SHOULDER.x + u[0]; out.e[1] = SHOULDER.y + u[1]; out.e[2] = SHOULDER.z + u[2];
  out.h[0] = out.e[0] + v[0]; out.h[1] = out.e[1] + v[1]; out.h[2] = out.e[2] + v[2];
  return out;
}

/** One step of the reach: the network turns the joints toward the target. */
const rin = new Float32Array(REACH.inputs), rout = new Float32Array(REACH.outputs), pts = { e: [0, 0, 0], h: [0, 0, 0] };
export function reachStep(g, q, target, dt, hid) {
  armPoints(q, pts);
  const h = pts.h;
  rin[0] = (target[0] - h[0]) * 4; rin[1] = (target[1] - h[1]) * 4; rin[2] = (target[2] - h[2]) * 4;
  for (let i = 0; i < 3; i++) rin[3 + i] = (q[i] - JOINT[i].min) / (JOINT[i].max - JOINT[i].min) * 2 - 1;
  rin[6] = (target[0] - SHOULDER.x) * 2; rin[7] = (target[1] - SHOULDER.y) * 2; rin[8] = (target[2] - SHOULDER.z) * 2;
  REACH.run(g, rin, rout, hid);
  for (let i = 0; i < 3; i++) q[i] = Math.max(JOINT[i].min, Math.min(JOINT[i].max, q[i] + rout[i] * TURN * dt));
  return q;
}
export const reachInput = rin, reachOutput = rout;

/** A target the arm can reach, in the space in front of the body where it works. */
export const WORK = { x: [0.16, 0.7], y: [-0.55, SHOULDER.y + 0.05], z: [-0.12, 0.4] };
export function reachableTarget(rand) {
  for (;;) {
    const q = JOINT.map((j) => j.min + rand() * (j.max - j.min));
    const { h } = armPoints(q);
    if (h[0] > WORK.x[0] && h[0] < WORK.x[1] && h[1] > WORK.y[0] && h[1] < WORK.y[1] && h[2] > WORK.z[0] && h[2] < WORK.z[1]) return h.slice();
  }
}

/** Training the reach: from a start pose to a target in 1.5 s. Lower is better. */
export function reachCost(g, tasks) {
  let cost = 0;
  const steps = Math.round(1.5 * REACH_HZ), dt = 1 / REACH_HZ;
  for (const { start, target } of tasks) {
    const q = start.slice();
    let prev = q.slice();
    for (let s = 0; s < steps; s++) {
      reachStep(g, q, target, dt);
      const { h } = armPoints(q, pts);
      const d = Math.hypot(target[0] - h[0], target[1] - h[1], target[2] - h[2]);
      cost += d * 0.3 / steps;
      if (s >= steps - 8) cost += d / 8;
      let move = 0; for (let i = 0; i < 3; i++) move += Math.abs(q[i] - prev[i]);
      cost += move * 0.01;
      prev = q.slice();
    }
  }
  return cost / tasks.length;
}
