// City
// ====
//
// The city, the car and the people, without any drawing, so the same code
// trains the driving network in Node and runs the page in the browser.
//
// The city is a grid of square blocks. Cars drive on the right. The car
// follows a lane through crossings, and at each crossing something else
// decides which way it goes next: a language model, a coin, or the shortest
// route. The network only drives: steering, speed, and stopping for people.
//
// Plan coordinates: x to the east, y to the south, in metres. The page puts
// y on the three.js z axis.

export const N = 4;          // blocks across, so N + 1 roads each way
export const L = 50;         // from one crossing to the next
export const RW = 5;         // half the road
export const LANE = 2.4;     // lane centre, right of the road centre
export const WALK = 3;       // sidewalk width, inside the block edge
export const HZ = 30;
export const MAX_V = 14;     // m/s, about 50 km/h
export const SLOW_V = 7;     // the speed to keep when the camera sees a person
export const CAR = { len: 4.4, wid: 1.9, wb: 2.6 };

// Headings: 0 east, 1 south, 2 west, 3 north. Right of d is d + 1.
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const rightOf = (d) => (d + 1) % 4;
export const leftOf = (d) => (d + 3) % 4;
export const nodePos = (n) => [n[0] * L, n[1] * L];
const inGrid = (i, j) => i >= 0 && j >= 0 && i <= N && j <= N;

export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}
const gauss = (rand) => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());

// ---------------------------------------------------------------- blocks
//
// Each block is a rectangle the car must not enter: its edge is the curb.
// Outside the grid is solid too.

export const BLOCKS = [];
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) BLOCKS.push({ x0: i * L + RW, y0: j * L + RW, x1: (i + 1) * L - RW, y1: (j + 1) * L - RW, i, j });
const LO = -RW, HI = N * L + RW;

const insideBlock = (x, y) => {
  if (x < LO || y < LO || x > HI || y > HI) return true;
  const i = Math.floor((x + RW) / L), j = Math.floor((y + RW) / L);
  if (i < 0 || j < 0 || i >= N || j >= N) return false;
  const b = BLOCKS[i * N + j];
  return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
};

// Distance along a ray to a rectangle, or Infinity.
function rayRect(ox, oy, dx, dy, b) {
  let t0 = 0, t1 = Infinity;
  for (const [o, d, lo, hi] of [[ox, dx, b.x0, b.x1], [oy, dy, b.y0, b.y1]]) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return Infinity; continue; }
    let a = (lo - o) / d, c = (hi - o) / d;
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, c);
    if (t0 > t1) return Infinity;
  }
  return t0;
}
// Distance along a ray to the edge of the city, from inside it.
function rayBorder(ox, oy, dx, dy) {
  let t = Infinity;
  if (dx > 0) t = Math.min(t, (HI - ox) / dx); else if (dx < 0) t = Math.min(t, (LO - ox) / dx);
  if (dy > 0) t = Math.min(t, (HI - oy) / dy); else if (dy < 0) t = Math.min(t, (LO - oy) / dy);
  return t;
}
function rayCircle(ox, oy, dx, dy, cx, cy, r) {
  const fx = ox - cx, fy = oy - cy, b = fx * dx + fy * dy, c = fx * fx + fy * fy - r * r;
  const h = b * b - c;
  if (h < 0) return Infinity;
  const t = -b - Math.sqrt(h);
  return t >= 0 ? t : Infinity;
}

// ---------------------------------------------------------------- lidar

// The lidar sweeps 31 rays across the front, one every 6 degrees. The
// network reads 11 of them directly, and one number worked out from all of
// them: how far the road ahead is clear. A return counts for that when the
// map says it is on the road, not on a curb, and it is near the lane ahead.
export const SCAN = Array.from({ length: 31 }, (_, k) => ((-90 + k * 6) * Math.PI) / 180);
const NET_RAYS = [1, 6, 9, 12, 14, 15, 16, 18, 21, 24, 29]; // -84, -54, -36, -18, -6, 0, 6, 18, 36, 54, 84 degrees
export const RAYS = NET_RAYS.map((k) => SCAN[k]);
export const RANGE = 35;
export const PERSON_R = 0.35;

// The box a car takes on the plan. Cars only stand or drive along a road, so
// the box lines up with the axes.
export const OTHER = { len: 4.4, wid: 1.85 };
export function carBox(c) {
  const along = Math.abs(Math.cos(c.h)) > 0.5;
  const hx = (along ? OTHER.len : OTHER.wid) / 2, hy = (along ? OTHER.wid : OTHER.len) / 2;
  return { x0: c.x - hx, x1: c.x + hx, y0: c.y - hy, y1: c.y + hy };
}

/** Distances along each of the 31 rays from the front of the car. Writes into out. */
export function lidar(car, people, out, cars = []) {
  const fx = car.x + Math.cos(car.h) * CAR.len / 2, fy = car.y + Math.sin(car.h) * CAR.len / 2;
  // Only blocks near the car can be hit.
  const near = BLOCKS.filter((b) => b.x1 > fx - RANGE && b.x0 < fx + RANGE && b.y1 > fy - RANGE && b.y0 < fy + RANGE);
  const close = people.filter((p) => Math.abs(p.x - fx) < RANGE && Math.abs(p.y - fy) < RANGE);
  const boxes = cars.filter((c) => Math.abs(c.x - fx) < RANGE + 3 && Math.abs(c.y - fy) < RANGE + 3).map(carBox);
  SCAN.forEach((a, k) => {
    const dx = Math.cos(car.h + a), dy = Math.sin(car.h + a);
    let t = Math.min(RANGE, rayBorder(fx, fy, dx, dy));
    for (const b of near) t = Math.min(t, rayRect(fx, fy, dx, dy, b));
    for (const p of close) t = Math.min(t, rayCircle(fx, fy, dx, dy, p.x, p.y, PERSON_R));
    for (const b of boxes) t = Math.min(t, rayRect(fx, fy, dx, dy, b));
    out[k] = t;
  });
  return out;
}

/**
 * How far along the lane the road is clear, in this lane and in the other
 * one, from the lidar returns that the map says are on the road. Returns
 * [own, other] in metres.
 */
export function clearAhead(car, r, k, scan, out = [0, 0]) {
  const fx = car.x + Math.cos(car.h) * CAR.len / 2, fy = car.y + Math.sin(car.h) * CAR.len / 2;
  out[0] = out[1] = RANGE;
  SCAN.forEach((a, n) => {
    const t = scan[n];
    if (t >= RANGE) return;
    const dx = Math.cos(car.h + a), dy = Math.sin(car.h + a);
    const x = fx + dx * t, y = fy + dy * t;
    // A step past the return: inside a block means it was the curb.
    if (insideBlock(x + dx * 0.05, y + dy * 0.05)) return;
    let best = -1, bd = Infinity;
    for (let j = k; j < Math.min(r.pts.length - 1, k + 50); j++) {
      const d = (r.pts[j][0] - x) ** 2 + (r.pts[j][1] - y) ** 2;
      if (d < bd) { bd = d; best = j; }
    }
    if (best < 0 || bd > 64) return;
    // Which side of the lane centre the return is on: right is positive.
    const p = r.pts[best], q = r.pts[best + 1], th = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const side = -(x - p[0]) * Math.sin(th) + (y - p[1]) * Math.cos(th);
    const along = Math.max(0, r.s[best] - r.s[k] - CAR.len / 2);
    // The two overlap: someone walking across shows in this lane before they reach it.
    if (side > -3.4 && side < CLEAR_RIGHT) out[0] = Math.min(out[0], along);
    if (side < -1.0 && side > -2 * LANE - 2.8) out[1] = Math.min(out[1], along);
  });
  return out;
}
const CLEAR_RIGHT = RW - LANE - 0.3;

// ---------------------------------------------------------------- routes
//
// The lane the car follows is a line of points one metre apart. It is built
// one crossing at a time: when the car gets near the end, the next turn is
// asked for and the line grows.

/** The ways out of a crossing for a car arriving heading d: no U-turns, no leaving the city. */
export function options(node, d) {
  const out = [];
  for (const [name, nd] of [["left", leftOf(d)], ["straight", d], ["right", rightOf(d)]]) {
    const [dx, dy] = DIRS[nd];
    if (inGrid(node[0] + dx, node[1] + dy)) out.push(name);
  }
  return out;
}
export const turnTo = (d, name) => (name === "left" ? leftOf(d) : name === "right" ? rightOf(d) : d);

const E = RW + 2; // where the lane stops before a crossing, from its centre
const lanePoint = (c, d, along) => [c[0] + DIRS[d][0] * along + DIRS[rightOf(d)][0] * LANE, c[1] + DIRS[d][1] * along + DIRS[rightOf(d)][1] * LANE];

export function makeRoute(node, d) {
  // Start in the lane just past a crossing, heading d.
  const r = { pts: [], s: [], nodes: [node], dirs: [d], node, d, turns: [] };
  const c = nodePos(node);
  push(r, lanePoint(c, d, E));
  extendStraight(r);
  return r;
}
function push(r, p) {
  const n = r.pts.length;
  if (n) {
    const q = r.pts[n - 1], dist = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (dist < 0.05) return;
    r.s.push(r.s[n - 1] + dist);
  } else r.s.push(0);
  r.pts.push(p);
}
// The lane from the last point up to the stop line of the next crossing.
function extendStraight(r) {
  const next = [r.node[0] + DIRS[r.d][0], r.node[1] + DIRS[r.d][1]];
  const c = nodePos(next), end = lanePoint(c, r.d, -E), start = r.pts[r.pts.length - 1];
  const len = Math.hypot(end[0] - start[0], end[1] - start[1]);
  for (let k = 1; k <= Math.ceil(len); k++) push(r, [start[0] + (end[0] - start[0]) * k / Math.ceil(len), start[1] + (end[1] - start[1]) * k / Math.ceil(len)]);
  r.node = next;
  r.nodes.push(next);
}
/** The next crossing the lane leads to, and the heading the car arrives with. */
export const pendingCrossing = (r) => ({ node: r.node, d: r.d });
/** Adds a turn at the crossing ahead, then the lane to the crossing after it. */
export function addTurn(r, name) {
  const c = nodePos(r.node), d = r.d, d2 = turnTo(d, name);
  const a = r.pts[r.pts.length - 1], b = lanePoint(c, d2, E);
  // A curve from the stop line into the new lane, bent toward the corner the two lanes share.
  const ctl = d === d2 ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : [c[0] + (DIRS[rightOf(d)][0] + DIRS[rightOf(d2)][0]) * LANE, c[1] + (DIRS[rightOf(d)][1] + DIRS[rightOf(d2)][1]) * LANE];
  const steps = d === d2 ? 14 : name === "left" ? 16 : 9;
  for (let k = 1; k <= steps; k++) {
    const t = k / steps, u = 1 - t;
    push(r, [u * u * a[0] + 2 * u * t * ctl[0] + t * t * b[0], u * u * a[1] + 2 * u * t * ctl[1] + t * t * b[1]]);
  }
  r.turns.push(name);
  r.d = d2;
  r.dirs.push(d2);
  extendStraight(r);
}

/** The closest point of the lane to the car, searched forward from the last one. */
export function track(r, car) {
  let best = car.idx ?? 0, bd = Infinity;
  const from = Math.max(0, best - 3), to = Math.min(r.pts.length - 1, best + 30);
  for (let k = from; k <= to; k++) {
    const d = (r.pts[k][0] - car.x) ** 2 + (r.pts[k][1] - car.y) ** 2;
    if (d < bd) { bd = d; best = k; }
  }
  car.idx = best;
  return best;
}

// A point of the lane some metres ahead of index k, in the car's frame:
// [ahead, right]. shift moves it that many metres to the left, into the
// other lane.
export function lanePointAt(r, k, metres, shift = 0) {
  const target = r.s[k] + metres;
  let j = k;
  while (j < r.pts.length - 2 && r.s[j] < target) j++;
  const p = r.pts[j], q = r.pts[j + 1], th = Math.atan2(q[1] - p[1], q[0] - p[0]);
  return [p[0] + Math.sin(th) * shift, p[1] - Math.cos(th) * shift];
}
function ahead(r, k, metres, car) {
  const p = lanePointAt(r, k, metres, car.shift ? 2 * LANE : 0);
  const dx = p[0] - car.x, dy = p[1] - car.y, c = Math.cos(car.h), s = Math.sin(car.h);
  return [dx * c + dy * s, -dx * s + dy * c];
}
// True when the lane runs straight from index k for `metres`: the only
// place the car may move to the other lane.
function straightFor(r, k, metres) {
  let j = k;
  while (j < r.pts.length - 2 && r.s[j] - r.s[k] < metres) j++;
  if (r.s[j] - r.s[k] < metres) return false;
  const a = Math.atan2(r.pts[k + 1][1] - r.pts[k][1], r.pts[k + 1][0] - r.pts[k][0]);
  const b = Math.atan2(r.pts[j + 1][1] - r.pts[j][1], r.pts[j + 1][0] - r.pts[j][0]);
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.02;
}

// ---------------------------------------------------------------- the network
//
// 22 inputs: 11 lidar rays, the speed, where the lane it is aiming for is
// 4, 8, 14 and 20 metres ahead (to the side, in the car's frame), the angle
// to the lane, how far the road is clear in this lane and in the other one,
// the vision model's two answers (a person in view, a car in view), and
// whether it is in the other lane. 16 hidden units. 3 outputs: steering,
// speed (above zero speeds up, below brakes), and the lane (above zero, the
// other lane, to pass).

export const INPUTS = 22, HIDDEN = 16, OUTPUTS = 3;
export const WEIGHTS = HIDDEN * (INPUTS + 1) + OUTPUTS * (HIDDEN + 1);
export const IN_LABELS = [...RAYS.map((a) => `lidar ${Math.round((a * 180) / Math.PI)}°`), "speed", "lane at 4 m", "lane at 8 m", "lane at 14 m", "lane at 20 m", "lane angle", "lane clear", "other lane clear", "person seen", "car seen", "in other lane"];
export const OUT_LABELS = ["steer", "speed", "pass"];
export const PREVIEW = [4, 8, 14, 20];

export function think(g, input, out, hid) {
  const h = hid || new Float32Array(HIDDEN);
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
  return out;
}

const clear2 = [0, 0];
export function sense(car, r, people, seen, input, scan, cars = []) {
  lidar(car, people, scan, cars);
  const k = track(r, car);
  car.canShift = straightFor(r, k, 18);
  if (!car.canShift) car.shift = 0;
  let i = 0;
  for (const n of NET_RAYS) input[i++] = 1 - scan[n] / RANGE;
  input[i++] = car.v / MAX_V;
  for (const m of PREVIEW) input[i++] = Math.max(-1.5, Math.min(1.5, ahead(r, k, m, car)[1] / 6));
  const n = Math.min(k + 2, r.pts.length - 1), m0 = Math.max(0, n - 3);
  const lane = Math.atan2(r.pts[n][1] - r.pts[m0][1], r.pts[n][0] - r.pts[m0][0]);
  let e = lane - car.h;
  while (e > Math.PI) e -= 2 * Math.PI;
  while (e < -Math.PI) e += 2 * Math.PI;
  input[i++] = e;
  clearAhead(car, r, k, scan, clear2);
  input[i++] = 1 - clear2[0] / RANGE;
  input[i++] = 1 - clear2[1] / RANGE;
  input[i++] = seen.person ? 1 : 0;
  input[i++] = seen.car ? 1 : 0;
  input[i++] = car.shift ? 1 : 0;
  return k;
}

// ---------------------------------------------------------------- the car

export function makeCar(r) {
  const [x, y] = r.pts[0], [x2, y2] = r.pts[2];
  return { x, y, h: Math.atan2(y2 - y, x2 - x), v: 6, steer: 0, idx: 0, shift: 0, canShift: false, crashed: null };
}

/** One step of the car, given the network's outputs. */
export function drive(car, out, dt = 1 / HZ) {
  // The lane: a clear yes or no, so it does not flicker between the two.
  if (car.canShift) { if (out[2] > 0.3) car.shift = 1; else if (out[2] < -0.3) car.shift = 0; }
  const target = out[0] * 0.55;
  car.steer += Math.max(-2 * dt, Math.min(2 * dt, target - car.steer));
  const a = out[1] > 0 ? out[1] * 3.5 : out[1] * 8;
  car.v = Math.max(0, Math.min(MAX_V, car.v + a * dt - 0.02 * car.v * dt));
  car.h += (car.v / CAR.wb) * Math.tan(car.steer) * dt;
  car.x += Math.cos(car.h) * car.v * dt;
  car.y += Math.sin(car.h) * car.v * dt;
}

/** What the car hit, if anything: "curb", "person" or "car". */
export function hit(car, people, cars = []) {
  const c = Math.cos(car.h), s = Math.sin(car.h);
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0]]) {
    const px = car.x + c * a * CAR.len / 2 - s * b * CAR.wid / 2, py = car.y + s * a * CAR.len / 2 + c * b * CAR.wid / 2;
    if (insideBlock(px, py)) return "curb";
  }
  for (const p of people) {
    const dx = p.x - car.x, dy = p.y - car.y;
    const along = dx * c + dy * s, side = -dx * s + dy * c;
    if (Math.abs(along) < CAR.len / 2 + PERSON_R && Math.abs(side) < CAR.wid / 2 + PERSON_R) return "person";
  }
  for (const o of cars) {
    if (Math.abs(o.x - car.x) > 6 || Math.abs(o.y - car.y) > 6) continue;
    const b = carBox(o);
    for (const [a, w] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [0, 1], [0, -1]]) {
      const px = car.x + c * a * CAR.len / 2 - s * w * CAR.wid / 2, py = car.y + s * a * CAR.len / 2 + c * w * CAR.wid / 2;
      if (px > b.x0 && px < b.x1 && py > b.y0 && py < b.y1) return "car";
    }
  }
  return null;
}

// ---------------------------------------------------------------- people
//
// People walk around the blocks on the sidewalk. Now and then one crosses
// the road. A crossing person does not wait for cars.

/** A person in the camera's view, close enough to matter. What the vision model is asked about. */
export function personInView(car, people, range = 16, half = 0.5) {
  for (const p of people) {
    const dx = p.x - car.x, dy = p.y - car.y, d = Math.hypot(dx, dy);
    if (d > range || d < 1) continue;
    let a = Math.atan2(dy, dx) - car.h;
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    if (Math.abs(a) < half) return true;
  }
  return false;
}

// A walk around one block, on its sidewalk, as a loop of corners.
function blockLoop(b) {
  const o = 1.5;
  return [[b.x0 + o, b.y0 + o], [b.x1 - o, b.y0 + o], [b.x1 - o, b.y1 - o], [b.x0 + o, b.y1 - o]];
}

export function makeWalker(rand, b = BLOCKS[Math.floor(rand() * BLOCKS.length)]) {
  const loop = blockLoop(b), k = Math.floor(rand() * 4), t = rand();
  const a = loop[k], c = loop[(k + 1) % 4];
  return { x: a[0] + (c[0] - a[0]) * t, y: a[1] + (c[1] - a[1]) * t, loop, k: (k + 1) % 4, speed: 1.1 + rand() * 0.5, mode: "walk", phase: rand() * 6, h: 0 };
}

/** Someone who steps into the road from the sidewalk at (x, y) and walks across, heading h. */
export function makeCrosser(x, y, h, speed, width) {
  return { x, y, h, speed, mode: "cross", left: width, phase: 0 };
}

// True when (x, y) is within `pad` metres of the car's body.
function nearCar(car, x, y, pad) {
  const c = Math.cos(car.h), s = Math.sin(car.h), dx = x - car.x, dy = y - car.y;
  return Math.abs(dx * c + dy * s) < CAR.len / 2 + pad && Math.abs(-dx * s + dy * c) < CAR.wid / 2 + pad;
}

/** Moves everyone. A crossing person does not wait for cars, but stops short of walking into one. */
export function movePeople(people, dt, rand, car) {
  for (let n = people.length - 1; n >= 0; n--) {
    const p = people[n];
    p.phase += p.speed * dt * 3.2;
    if (p.mode === "walk") {
      const t = p.loop[p.k], dx = t[0] - p.x, dy = t[1] - p.y, d = Math.hypot(dx, dy);
      p.h = Math.atan2(dy, dx);
      if (d < p.speed * dt) { p.x = t[0]; p.y = t[1]; p.k = (p.k + 1) % 4; }
      else { p.x += (dx / d) * p.speed * dt; p.y += (dy / d) * p.speed * dt; }
    } else if (p.mode === "cross") {
      p.paused = car && nearCar(car, p.x + Math.cos(p.h) * 1.2, p.y + Math.sin(p.h) * 1.2, 0.4);
      if (p.paused) continue;
      p.x += Math.cos(p.h) * p.speed * dt;
      p.y += Math.sin(p.h) * p.speed * dt;
      p.left -= p.speed * dt;
      if (p.left <= 0) people.splice(n, 1);
    }
  }
}

/**
 * Sends someone across the road ahead of the car, between `near` and `far`
 * metres along the lane, if the lane there is straight. Returns them, or null.
 */
export function crossAhead(r, car, people, rand, near = 35, far = 55) {
  const k = car.idx, want = r.s[k] + near + rand() * (far - near);
  let j = k;
  while (j < r.pts.length - 1 && r.s[j] < want) j++;
  if (j >= r.pts.length - 3) return null;
  const p = r.pts[j], q = r.pts[j + 2];
  const lh = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const lp = r.pts[Math.max(0, j - 3)];
  if (Math.abs(Math.atan2(p[1] - lp[1], p[0] - lp[0]) - lh) > 0.05) return null; // in a turn
  // Start on the right-hand sidewalk or the left one, and walk across both lanes.
  const side = rand() < 0.5 ? 1 : -1;
  const rx = -Math.sin(lh), ry = Math.cos(lh); // right of the lane
  const from = side > 0 ? RW - LANE + 0.8 : -(RW + LANE) - 0.8;
  const sx = p[0] + rx * from, sy = p[1] + ry * from;
  const h = Math.atan2(-ry * side, -rx * side);
  const c = makeCrosser(sx, sy, h, 1.1 + rand() * 0.6, 2 * RW + 1.6);
  people.push(c);
  return c;
}

// ---------------------------------------------------------------- other cars
//
// Two kinds. A stopped car stands in the lane ahead, and stays: the way on
// is to pass it in the other lane. An oncoming car drives the other lane
// toward this one, and brakes only when this car is right in front of it.

/** A car in the camera's view, close enough to matter. The vision model's second question. */
export function carInView(car, cars, range = 30, half = 0.5) {
  for (const o of cars) {
    const dx = o.x - car.x, dy = o.y - car.y, d = Math.hypot(dx, dy);
    if (d > range || d < 2) continue;
    const a = Math.atan2(Math.sin(Math.atan2(dy, dx) - car.h), Math.cos(Math.atan2(dy, dx) - car.h));
    if (Math.abs(a) < half) return true;
  }
  return false;
}

const headingAt = (r, j) => Math.atan2(r.pts[j + 1][1] - r.pts[j][1], r.pts[j + 1][0] - r.pts[j][0]);

/** Stops a car in the lane ahead, between near and far metres, where the lane is straight around it. */
export function parkAhead(r, car, cars, rand, near = 45, far = 70) {
  const k = car.idx, want = r.s[k] + near + rand() * (far - near);
  let j = k;
  while (j < r.pts.length - 2 && r.s[j] < want) j++;
  if (j < 14 || j >= r.pts.length - 2 || !straightFor(r, j - 14, 30)) return null;
  const c = { x: r.pts[j][0], y: r.pts[j][1], h: headingAt(r, j), v: 0, mode: "stopped" };
  cars.push(c);
  return c;
}

/** Sends a car toward this one in the other lane, from the far end of the straight it is on. */
export function oncomingAhead(r, car, cars, rand) {
  const k = car.idx, h0 = headingAt(r, Math.min(k, r.pts.length - 2));
  let j = k;
  while (j < r.pts.length - 2 && Math.abs(Math.sin(headingAt(r, j) - h0)) < 0.02) j++;
  const dist = r.s[j] - r.s[k];
  if (dist < 40) return null;
  const p = lanePointAt(r, j - 1, 0, 2 * LANE);
  const c = { x: p[0], y: p[1], h: h0 + Math.PI, v: 8 + rand() * 3, mode: "oncoming", left: dist + 30 };
  cars.push(c);
  return c;
}

/** Moves the oncoming cars, and drops the cars this one has left behind. */
export function moveCars(cars, dt, car) {
  for (let n = cars.length - 1; n >= 0; n--) {
    const o = cars[n];
    if (o.mode === "oncoming") {
      // Brakes when this car is in front of it, in its lane.
      const dx = car.x - o.x, dy = car.y - o.y, c = Math.cos(o.h), sn = Math.sin(o.h);
      const along = dx * c + dy * sn, side = -dx * sn + dy * c;
      const target = along > 0 && along < 16 && Math.abs(side) < 2 ? 0 : o.cruise ?? (o.cruise = o.v);
      o.v += Math.max(-8 * dt, Math.min(3 * dt, target - o.v));
      o.x += c * o.v * dt;
      o.y += sn * o.v * dt;
      o.left -= o.v * dt;
      if (o.left <= 0) cars.splice(n, 1);
    } else {
      const behind = (o.x - car.x) * Math.cos(car.h) + (o.y - car.y) * Math.sin(car.h);
      if (behind < -40) cars.splice(n, 1);
    }
  }
}

// ---------------------------------------------------------------- deciders

/** The goal, from the car's view at a crossing: blocks ahead, and blocks to the left. */
export function relative(node, d, goal) {
  const dx = goal[0] - node[0], dy = goal[1] - node[1];
  const [fx, fy] = DIRS[d], [lx, ly] = DIRS[leftOf(d)];
  return { ahead: dx * fx + dy * fy, left: dx * lx + dy * ly };
}

/** The first turn of a shortest way to the goal, with no U-turns. */
export function shortestTurn(node, d, goal) {
  const key = (n, h) => `${n[0]},${n[1]},${h}`;
  const seen = new Set();
  let frontier = options(node, d).map((o) => {
    const h = turnTo(d, o), n = [node[0] + DIRS[h][0], node[1] + DIRS[h][1]];
    return { n, h, first: o };
  });
  while (frontier.length) {
    const next = [];
    for (const f of frontier) {
      if (f.n[0] === goal[0] && f.n[1] === goal[1]) return f.first;
      const k = key(f.n, f.h);
      if (seen.has(k)) continue;
      seen.add(k);
      for (const o of options(f.n, f.h)) {
        const h = turnTo(f.h, o);
        next.push({ n: [f.n[0] + DIRS[h][0], f.n[1] + DIRS[h][1]], h, first: f.first });
      }
    }
    frontier = next;
  }
  return options(node, d)[0];
}

/** How many crossings the shortest way takes, from a crossing reached heading d. */
export function shortestLength(node, d, goal) {
  let n = node, h = d, steps = 0;
  while (!(n[0] === goal[0] && n[1] === goal[1]) && steps < 50) {
    const o = shortestTurn(n, h, goal);
    h = turnTo(h, o);
    n = [n[0] + DIRS[h][0], n[1] + DIRS[h][1]];
    steps++;
  }
  return steps;
}

const blocks = (n) => (n === 1 ? "1 block" : n + " blocks");
const SAY = { left: "turn left", straight: "go straight", right: "turn right" };

/** What the language model reads at a crossing. */
export function describeTurn(rel, opts) {
  const p = [];
  if (rel.ahead > 0) p.push(blocks(rel.ahead) + " ahead");
  if (rel.ahead < 0) p.push(blocks(-rel.ahead) + " behind you");
  if (rel.left > 0) p.push(blocks(rel.left) + " to your left");
  if (rel.left < 0) p.push(blocks(-rel.left) + " to your right");
  return `You drive a car through a city of square blocks. The place you are going is ${p.join(" and ")}. You are at a crossing. You can ${opts.map((o) => SAY[o]).join(", or ")}. Answer with one word: ${opts.join(" or ")}.`;
}
export const TURN_ANSWER = "I pick";

/** A turn that brings the car closer to the goal, by the plan. */
export const closer = (rel, o) => (o === "straight" ? rel.ahead > 0 : o === "left" ? rel.left > 0 : rel.left < 0);

// ---------------------------------------------------------------- one drive, for training

/**
 * Drives one network for a while on a random route with people and cars,
 * and scores it: metres along the lane, less for drifting off the lane it
 * aims for, less for time in the other lane, less for going fast while a
 * person is in view, less for standing still with nothing to wait for, and
 * a large loss for hitting anything, which also ends the drive.
 */
export const LOST = 3;          // metres off the lane centre that count as lost
// The weights of the score. Training starts with a mild crash cost and an
// empty road, so it first learns to follow the lane, then goes on with
// people and cars.
export const WEIGHTS_SCORE = { lane: 4, fast: 10, idle: 20, other: 1, crash: 400, crossers: true, stopped: true, oncoming: true };

/** The things on the road that come and go, on the same timing in training and on the page. */
export function makeTraffic(rand, w = WEIGHTS_SCORE) {
  return { w, nextCross: 2 + rand() * 4, nextStop: 4 + rand() * 8, nextOn: 3 + rand() * 6 };
}
export function spawnTraffic(tr, t, r, car, people, cars, rand) {
  if (tr.w.crossers && t > tr.nextCross) tr.nextCross = crossAhead(r, car, people, rand) ? t + 6 + rand() * 8 : t + 0.5;
  if (tr.w.stopped && t > tr.nextStop) tr.nextStop = parkAhead(r, car, cars, rand) ? t + 10 + rand() * 10 : t + 0.5;
  if (tr.w.oncoming && t > tr.nextOn) tr.nextOn = oncomingAhead(r, car, cars, rand) ? t + 5 + rand() * 8 : t + 0.5;
}

// A stopped car in this lane, close in front: waiting behind it gets nowhere.
function stuckBehind(car, cars) {
  const c = Math.cos(car.h), s = Math.sin(car.h);
  return cars.some((o) => {
    if (o.mode !== "stopped") return false;
    const dx = o.x - car.x, dy = o.y - car.y, along = dx * c + dy * s, side = -dx * s + dy * c;
    return along > 0 && along < 14 && Math.abs(side) < 1.5;
  });
}

export function episode(g, seed, seconds = 30, opts = {}) {
  const w = { ...WEIGHTS_SCORE, ...opts.weights };
  const rand = seededRandom(seed);
  const node = [Math.floor(rand() * (N + 1)), Math.floor(rand() * (N + 1))];
  let d = Math.floor(rand() * 4);
  for (let k = 0; k < 4 && !inGrid(node[0] + DIRS[d][0], node[1] + DIRS[d][1]); k++) d = (d + 1) % 4;
  const r = makeRoute(node, d);
  const car = makeCar(r);
  car.v = rand() * 10;
  const people = [], cars = [];
  for (let k = 0; k < 24; k++) people.push(makeWalker(rand));
  const tr = makeTraffic(rand, w);
  const input = new Float32Array(INPUTS), out = new Float32Array(OUTPUTS), rays = new Float32Array(SCAN.length);
  const seen = { person: false, car: false };
  let lane = 0, fast = 0, idle = 0, other = 0, steps = seconds * HZ, crash = null, t = 0;
  for (let n = 0; n < steps; n++) {
    t = n / HZ;
    if (r.s[r.s.length - 1] - r.s[car.idx] < 40) { const o = options(r.node, r.d); addTurn(r, o[Math.floor(rand() * o.length)]); }
    // The vision model's answers come once a second, and are sometimes wrong.
    // In my tests DETR found most people but only about half the cars, so
    // the car answer misses often here too.
    if (n % HZ === 0) {
      seen.person = personInView(car, people) ? rand() > 0.1 : rand() < 0.03;
      seen.car = carInView(car, cars) ? rand() > 0.45 : rand() < 0.03;
    }
    spawnTraffic(tr, t, r, car, people, cars, rand);
    const k = sense(car, r, people, seen, input, rays, cars);
    think(g, input, out);
    drive(car, out);
    movePeople(people, 1 / HZ, rand, car);
    moveCars(cars, 1 / HZ, car);
    // The lane it is asked to follow costs it the distance. Lost means far
    // from both lanes: the moment it starts to pass, it is still in the other.
    const p = lanePointAt(r, k, 0, car.shift ? 2 * LANE : 0), dist = Math.hypot(p[0] - car.x, p[1] - car.y);
    const q = lanePointAt(r, k, 0, car.shift ? 0 : 2 * LANE), near = Math.min(dist, Math.hypot(q[0] - car.x, q[1] - car.y));
    lane += dist / HZ;
    other += car.shift / HZ;
    if (seen.person && car.v > SLOW_V) fast += (car.v - SLOW_V) / HZ;
    // Stopped with the lane clear, or stopped behind a car that will not move.
    if (car.v < 2 && (input[17] < 0.5 || stuckBehind(car, cars))) idle += 1 / HZ;
    crash = hit(car, people, cars) || (near > LOST ? "lost" : null);
    if (crash) break;
  }
  const progress = r.s[car.idx];
  const score = progress - w.lane * lane - w.fast * fast - w.idle * idle - w.other * other - (crash ? w.crash : 0);
  return opts.detail ? { score, progress, lane, fast, idle, other, crash, time: t } : score;
}

// ------------------------------------------------- evolution strategies
// The same method as the walker: one network, many small random changes in
// pairs, ranked, and Adam to set each step.

export const ES = { sigma: 0.05, lr: 0.02, decay: 0.005 };

export function esStart(rand) {
  const theta = Float32Array.from({ length: WEIGHTS }, () => gauss(rand) * 0.1);
  return { theta, m: new Float32Array(WEIGHTS), v: new Float32Array(WEIGHTS), t: 0 };
}
export function esPropose(state, rand, pairs) {
  const eps = Array.from({ length: pairs }, () => Float32Array.from({ length: WEIGHTS }, () => gauss(rand)));
  const genomes = [state.theta];
  for (const e of eps) {
    genomes.push(state.theta.map((x, i) => x + ES.sigma * e[i]));
    genomes.push(state.theta.map((x, i) => x - ES.sigma * e[i]));
  }
  return { genomes, eps };
}
export function esUpdate(state, eps, scores) {
  const pairs = eps.length;
  const order = scores.slice(1).map((s, i) => [s, i]).sort((a, b) => a[0] - b[0]);
  const rank = new Float32Array(scores.length - 1);
  order.forEach(([, i], k) => { rank[i] = k / (order.length - 1) - 0.5; });
  const grad = new Float32Array(WEIGHTS);
  for (let p = 0; p < pairs; p++) { const d = rank[2 * p] - rank[2 * p + 1]; for (let i = 0; i < WEIGHTS; i++) grad[i] += d * eps[p][i]; }
  state.t++;
  const { m, v, theta } = state;
  for (let i = 0; i < WEIGHTS; i++) {
    const gr = grad[i] / (pairs * ES.sigma) - ES.decay * theta[i];
    m[i] = 0.9 * m[i] + 0.1 * gr; v[i] = 0.999 * v[i] + 0.001 * gr * gr;
    theta[i] += ES.lr * (m[i] / (1 - 0.9 ** state.t)) / (Math.sqrt(v[i] / (1 - 0.999 ** state.t)) + 1e-8);
  }
}
