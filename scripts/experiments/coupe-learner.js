// The Coupe's learned driver: a small neural network trained by evolution.
//
// On every frame it reads the car: its speed forward and sideways, how fast
// it turns, the steering, the distance to the tyre wall in five directions,
// how far it is from the ring of cones, where the nearest standing cone is,
// and where the two centres of a figure eight are. It answers with the keys
// to press. What it reads and how it thinks are in coupe-brain.js, shared
// with the training.
//
// Training: 48 drivers at a time, each from several random places on the
// lot, some against the tyre wall. Points for drift, for swinging the slide
// from one side to the other, and for driving round the figure eight. Points
// lost for wall hits, knocked cones and time stood still. The best were kept
// and copied with small changes. The physics is copied from coupe.js.

import * as B from "./coupe-brain.js";
import learned from "./coupe-learned.json";

const G = Float32Array.from(learned.weights);
const x = new Float32Array(B.INPUTS);

export const WEIGHT_COUNT = G.length;

/** Sets the keys for this frame. cones: [[x, z], ...] still standing. */
export function learnedDriver(S, input, cones) {
  B.press(B.think(G, B.features(S, cones, x)), input);
}
