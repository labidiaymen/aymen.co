// The Coupe's model driver.
//
// A model is too slow to drive a car frame by frame, so the job is split.
// About once a second the model reads where the car is, as text, and picks
// one of five actions. Between its picks this code holds the controls for
// that action, on every frame.
//
// A random driver picks the same five actions at random, so the model's
// drift score can be judged against chance.

import { scoreWords, pickWord } from "./small-model.js";
export { MODELS, probe, dtypeFor, loadModel } from "./small-model.js";

export const ACTIONS = ["left", "right", "straight", "brake", "reverse"];
export const ANSWER_START = "I pick";

const metres = (n) => n + (n === 1 ? " metre" : " metres");

// The lot seen from above, one character for every 4.5 metres. Plain rows,
// with no table pipes: the table form cost three times the tokens, and the
// longer prompt crashed phones.
// Seen from above with the car facing up, its left is on the left: so the
// columns run along -x, left to right, and the rows along -z, top to bottom.
const CELL = 4.5, HALF = 7;
const DIRS = ["up", "up and left", "left", "down and left", "down", "down and right", "right", "up and right"];

function map(s) {
  const cell = (v) => Math.max(-HALF, Math.min(HALF, Math.round(v / CELL)));
  const grid = [];
  for (let row = -HALF; row <= HALF; row++) {
    const line = [];
    for (let col = -HALF; col <= HALF; col++) {
      const x = -col * CELL, z = -row * CELL, r = Math.hypot(x, z);
      let c = r > s.radius + CELL * 0.6 ? " " : r > s.radius - CELL * 0.5 ? "#" : ".";
      const a = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2);
      if (c === "." && Math.abs(r - 9) < CELL * 0.6 && s.clips.some((k) => a > k - 0.1 && a < k + 0.6)) c = "=";
      line.push(c);
    }
    grid.push(line);
  }
  for (const [x, z] of s.cones) { const row = -cell(z) + HALF, col = -cell(x) + HALF; if (grid[row][col] === "." || grid[row][col] === "=") grid[row][col] = "c"; }
  grid[-cell(s.z) + HALF][-cell(s.x) + HALF] = "A";
  return grid.map((l) => l.join("").trimEnd()).join("\n");
}

const side = (v, plus, minus) => metres(Math.abs(Math.round(v))) + " " + (v >= 0 ? plus : minus);

/** What the model reads: a map of the lot, then the car, the ground and the wall. */
export function describe(s) {
  // Facing on the map: heading 0 points along +z, up on the map. A left turn raises the heading.
  const facing = DIRS[Math.round(((s.heading % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI / 4)) % 8];
  const stuck = s.kmh < 8 && s.wallAhead < 4;
  const lines = [
    "You drive a car on a round parking lot. Score points by sliding the car sideways. Do not hit the tyre wall.",
    "Map of the lot from above: # is the tyre wall, . is open ground, c is a cone, = is a red and white clipping zone, A is your car.",
    map(s),
    "Your car is " + side(-s.x, "right", "left") + " and " + side(s.z, "up", "down") + " from the middle of the map, facing " + facing + ".",
    "Speed: " + s.kmh + " km/h. " + (s.sliding ? "The car is sliding sideways at " + s.slideDeg + " degrees." : "The car is not sliding."),
    "Wall: " + metres(s.wallAhead) + " ahead, " + metres(s.wallLeft) + " to the front left, " + metres(s.wallRight) + " to the front right.",
  ];
  if (stuck) lines.push("The car is stopped against the wall. Reverse to get away from it.");
  if (s.conesAhead) lines.push(s.conesAhead + (s.conesAhead === 1 ? " cone" : " cones") + " ahead, the nearest " + metres(s.nearestCone) + " away.");
  if (s.onClip) lines.push("You are on a clipping zone.");
  lines.push("Pick one: left, right, straight, brake or reverse.");
  return lines.join("\n");
}

export const scoreActions = (loaded, prompt) => scoreWords(loaded, prompt, ACTIONS, ANSWER_START);
export { pickWord };

/**
 * Holds the controls for an action. Called on every tick between picks.
 * left and right: power on and full lock that way, with a short pull of the
 * handbrake at the start when the car is fast and not yet sliding, which is
 * what starts a drift. straight: power on, wheel straight. brake: brakes on.
 * reverse: the brake held, which backs the car up once it has stopped.
 */
export function hold(press, action, s, sinceStart) {
  const turn = action === "left" || action === "right";
  press("left", action === "left");
  press("right", action === "right");
  // The brake held at a standstill puts the car in reverse.
  press("gas", action !== "brake" && action !== "reverse");
  press("brake", action === "brake" || action === "reverse");
  press("hand", turn && sinceStart < 0.25 && s.kmh > 30 && !s.sliding);
}

export function release(press) {
  for (const k of ["left", "right", "gas", "brake", "hand"]) press(k, false);
}
