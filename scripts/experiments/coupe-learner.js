// The Coupe's learned driver: a small neural network trained by evolution.
//
// It reads nine numbers about the car on every frame: its speed forward and
// sideways, how fast it turns, the steering, and the distance to the tyre
// wall in five directions. It answers with the keys to press. Its 172
// weights were found by evolution: 48 drivers at a time drove 90 seconds
// each, the ones with the most drift points and the fewest wall hits were
// kept and copied with small changes, for 150 generations. The training
// ran on the same physics as the page, copied from coupe.js.

import learned from "./coupe-learned.json";

const { rays: RAYS, hidden: HID, weights: G } = learned;
const IN = 4 + RAYS.length, OUT = 4;
const WALL_R = 34 - 2.6;

function toWall(S, a) {
  const dx = Math.sin(a), dz = Math.cos(a), pd = S.x * dx + S.z * dz;
  return -pd + Math.sqrt(Math.max(0, pd * pd - (S.x * S.x + S.z * S.z) + WALL_R * WALL_R));
}

const h = new Float32Array(HID), x = new Float32Array(IN), o = new Float32Array(OUT);

/** Sets the keys for this frame from the car's state. */
export function learnedDriver(S, input) {
  const vLong = S.vx * Math.sin(S.h) + S.vz * Math.cos(S.h), vLat = S.vx * Math.cos(S.h) - S.vz * Math.sin(S.h);
  x[0] = vLong / 20; x[1] = vLat / 10; x[2] = S.w / 2; x[3] = S.steer / 0.55;
  RAYS.forEach((r, i) => { x[4 + i] = toWall(S, S.h + r) / 30 - 0.5; });
  let k = 0;
  for (let j = 0; j < HID; j++) { let s = G[k++]; for (let i = 0; i < IN; i++) s += G[k++] * x[i]; h[j] = Math.tanh(s); }
  for (let j = 0; j < OUT; j++) { let s = G[k++]; for (let i = 0; i < HID; i++) s += G[k++] * h[i]; o[j] = Math.tanh(s); }
  input.left = o[0] > 0.33 ? 1 : 0;
  input.right = o[0] < -0.33 ? 1 : 0;
  input.gas = o[1] > 0 ? 1 : 0;
  input.brake = o[2] > 0.6 ? 1 : 0;
  input.hand = o[3] > 0.6 ? 1 : 0;
  return o;
}

export const WEIGHT_COUNT = G.length;
