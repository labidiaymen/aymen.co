// The walker's network, drawn as it runs: its labels and sizes, for net-view.js.

import * as W from "./walk-core.js";
import { makeNetView as view } from "./net-view.js";

// The inputs, in the order walk-core.js writes them. The near leg is the one
// on the camera's side.
const IN_LABELS = [
  "tilt x", "tilt y", "tilt z",
  "speed forward", "speed up", "speed side",
  "spin x", "spin y", "spin z",
  "height",
  "near hip", "near knee", "near ankle",
  "far hip", "far knee", "far ankle",
  "clock", "clock",
];
const OUT_LABELS = ["near hip", "near knee", "near ankle", "far hip", "far knee", "far ankle"];
const WALKER = { INPUTS: W.INPUTS, HIDDEN: W.HIDDEN, OUTPUTS: W.OUTPUTS, IN_LABELS, OUT_LABELS, verb: "moves" };
export const makeNetView = (canvas) => view(canvas, WALKER);
