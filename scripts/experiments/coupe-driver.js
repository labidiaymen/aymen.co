// The Coupe's model driver.
//
// A model is too slow to drive a car frame by frame, so the job is split.
// About once a second the model reads where the car is, as text, and picks
// one of four actions. Between its picks this code holds the controls for
// that action, on every frame.
//
// A random driver picks the same four actions at random, so the model's
// drift score can be judged against chance.

import { scoreWords, pickWord } from "./small-model.js";
export { MODELS, probe, dtypeFor, loadModel } from "./small-model.js";

export const ACTIONS = ["left", "right", "straight", "brake"];
export const ANSWER_START = "I pick";

const metres = (n) => n + (n === 1 ? " metre" : " metres");

/** What the model reads: the car, the ground around it, and the wall. */
export function describe(s) {
  const lines = [
    "You drive a car on a round parking lot with a tyre wall all around it. You score points by sliding the car sideways without hitting the wall.",
    "Speed: " + s.kmh + " km/h.",
    s.sliding ? "The car is sliding sideways at " + s.slideDeg + " degrees." : "The car is not sliding.",
    "Wall: " + metres(s.wallAhead) + " ahead, " + metres(s.wallLeft) + " to the front left, " + metres(s.wallRight) + " to the front right.",
    s.edge < 6 ? "You are near the edge of the lot." : s.fromCentre < 6 ? "You are near the middle of the lot." : "You are " + metres(s.edge) + " from the edge of the lot.",
  ];
  if (s.conesAhead) lines.push(s.conesAhead + (s.conesAhead === 1 ? " cone" : " cones") + " ahead, the nearest " + metres(s.nearestCone) + " away.");
  if (s.onClip) lines.push("You are on a red and white clipping zone.");
  lines.push("Pick one: left, right, straight or brake.");
  return lines.join("\n");
}

export const scoreActions = (loaded, prompt) => scoreWords(loaded, prompt, ACTIONS, ANSWER_START);
export { pickWord };

/**
 * Holds the controls for an action. Called on every tick between picks.
 * left and right: power on and full lock that way, with a short pull of the
 * handbrake at the start when the car is fast and not yet sliding, which is
 * what starts a drift. straight: power on, wheel straight. brake: brakes on.
 */
export function hold(press, action, s, sinceStart) {
  const turn = action === "left" || action === "right";
  press("left", action === "left");
  press("right", action === "right");
  press("gas", action !== "brake");
  press("brake", action === "brake");
  press("hand", turn && sinceStart < 0.25 && s.kmh > 30 && !s.sliding);
}

export function release(press) {
  for (const k of ["left", "right", "gas", "brake", "hand"]) press(k, false);
}
