// The Coupe's learned driver: what it reads, how it thinks, which keys it
// presses. Shared by the page and by the training script, so the driver
// that was trained is exactly the driver that runs.

export const RAYS = [0, 0.6, -0.6, 1.3, -1.3];
export const HIDDEN = 14;
// The figure eight it is trained to drive: two circles side by side, the
// left one anticlockwise seen from above, the right one clockwise.
export const PIVOTS = [[-6.5, -3], [6.5, -3]], LOOP_R = 6;
export const INPUTS = 4 + RAYS.length + 3 + 4;
export const OUTPUTS = 4;
export const WEIGHTS = (INPUTS + 1) * HIDDEN + (HIDDEN + 1) * OUTPUTS;
export const WALL_R = 34 - 2.6, CONE_RING = 15.5;

function toWall(S, a) {
  const dx = Math.sin(a), dz = Math.cos(a), pd = S.x * dx + S.z * dz;
  return -pd + Math.sqrt(Math.max(0, pd * pd - (S.x * S.x + S.z * S.z) + WALL_R * WALL_R));
}

/**
 * What the driver reads: its speed forward and sideways, how fast it turns,
 * the steering, the distance to the tyre wall in five directions, how far it
 * is from the ring of cones, and where the nearest standing cone is, ahead
 * or behind and left or right, and where the centres of its figure eight
 * are. cones: [[x, z], ...] still standing.
 */
export function features(S, cones, x = new Float32Array(INPUTS)) {
  const fx = Math.sin(S.h), fz = Math.cos(S.h);
  const vLong = S.vx * fx + S.vz * fz, vLat = S.vx * Math.cos(S.h) - S.vz * Math.sin(S.h);
  let i = 0;
  x[i++] = vLong / 20; x[i++] = vLat / 10; x[i++] = S.w / 2; x[i++] = S.steer / 0.55;
  for (const r of RAYS) x[i++] = toWall(S, S.h + r) / 30 - 0.5;
  x[i++] = (Math.hypot(S.x, S.z) - CONE_RING) / 15;
  let best = Infinity, cf = 1, cl = 0;
  for (const [cx, cz] of cones) {
    const dx = cx - S.x, dz = cz - S.z, d = dx * dx + dz * dz;
    if (d < best) { best = d; cf = dx * fx + dz * fz; cl = dx * Math.cos(S.h) - dz * Math.sin(S.h); }
  }
  x[i++] = Math.max(-1, Math.min(1, cf / 15)); x[i++] = Math.max(-1, Math.min(1, cl / 15));
  // Where the two circle centres are, ahead or behind and left or right.
  for (const [px, pz] of PIVOTS) {
    const dx = px - S.x, dz = pz - S.z;
    x[i++] = Math.max(-1, Math.min(1, (dx * fx + dz * fz) / 20));
    x[i++] = Math.max(-1, Math.min(1, (dx * Math.cos(S.h) - dz * Math.sin(S.h)) / 20));
  }
  return x;
}

const h = new Float32Array(HIDDEN), o = new Float32Array(OUTPUTS);
export function think(g, x) {
  let k = 0;
  for (let j = 0; j < HIDDEN; j++) { let s = g[k++]; for (let i = 0; i < INPUTS; i++) s += g[k++] * x[i]; h[j] = Math.tanh(s); }
  for (let j = 0; j < OUTPUTS; j++) { let s = g[k++]; for (let i = 0; i < HIDDEN; i++) s += g[k++] * h[i]; o[j] = Math.tanh(s); }
  return o;
}

export function press(o, input) {
  input.left = o[0] > 0.33 ? 1 : 0;
  input.right = o[0] < -0.33 ? 1 : 0;
  input.gas = o[1] > 0 ? 1 : 0;
  input.brake = o[2] > 0.6 ? 1 : 0;
  input.hand = o[3] > 0.6 ? 1 : 0;
}

/** The cones as the page lays them out: a ring of 18 and a group of 6. */
export function coneLayout() {
  const c = [];
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; c.push([Math.cos(a) * 15.5, Math.sin(a) * 15.5]); }
  for (let i = 0; i < 6; i++) c.push([-1.6 + (i % 2) * 3.2, 8 + Math.floor(i / 2) * 3]);
  return c;
}
