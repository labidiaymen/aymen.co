// The maze and its rules, shared by the page and by the site's Worker.
// The Worker rebuilds the maze from its seed to check that a saved run
// only takes open ways and ends at the exit.

export const MOVES = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const NAMES = Object.keys(MOVES);
export const SIZE = 5;
export const MAX_MOVES = 150;
// Version 1 had one path only. Version 2 has loops. A saved run keeps its version.
export const MAZE_VERSION = 2;
export const MODEL_KEYS = ["smollm2-135m", "smollm2-360m", "qwen2.5-0.5b"];

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// The share of the walls left between rooms that are knocked out.
const LOOPS = 0.2;

/** A maze of n by n rooms, carved by a random depth-first walk, with loops. */
export function makeMaze(n, seed, version = MAZE_VERSION) {
  const r = seededRandom(seed), W = n * 2 + 1;
  const g = Array.from({ length: W }, () => Array(W).fill("#"));
  const stack = [[0, 0]], seen = new Set(["0,0"]);
  g[1][1] = ".";
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !seen.has(a + "," + b));
    if (!next.length) { stack.pop(); continue; }
    const [a, b, dx, dy] = next[Math.floor(r() * next.length)];
    seen.add(a + "," + b);
    g[y * 2 + 1 + dy][x * 2 + 1 + dx] = ".";
    g[b * 2 + 1][a * 2 + 1] = ".";
    stack.push([a, b]);
  }
  // Knock out some of the walls left between rooms, so there is more than one
  // way to the exit and the maze has loops.
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    const between = (x % 2 === 0 && y % 2 === 1) || (x % 2 === 1 && y % 2 === 0);
    if (version >= 2 && between && g[y][x] === "#" && r() < LOOPS) g[y][x] = ".";
  }
  return { g, W, start: [1, 1], exit: [W - 2, W - 2] };
}

export const openWays = (maze, [x, y]) => NAMES.filter((k) => maze.g[y + MOVES[k][1]][x + MOVES[k][0]] !== "#");

/** One walker: where it is, and how often it has stood on each cell. */
export function walker(maze) {
  const visits = new Map([[maze.start.join(","), 1]]);
  return { pos: [...maze.start], visits, moves: 0, done: false, trail: [maze.start.join(",")] };
}

export function step(maze, w, move) {
  w.pos = [w.pos[0] + MOVES[move][0], w.pos[1] + MOVES[move][1]];
  const key = w.pos.join(",");
  w.visits.set(key, (w.visits.get(key) || 0) + 1);
  w.trail.push(key);
  w.moves++;
  if (w.pos[0] === maze.exit[0] && w.pos[1] === maze.exit[1]) w.done = true;
}

/** What the model reads each turn. */
export function describe(maze, w, memory) {
  const [x, y] = w.pos;
  const ex = maze.exit[0] - x, ey = maze.exit[1] - y;
  const dir = [ey < 0 ? "up" : ey > 0 ? "down" : "", ex < 0 ? "left" : ex > 0 ? "right" : ""].filter(Boolean).join(" and ");
  let t = "You are in a maze. The exit is " + dir + ".\nOpen ways:\n";
  for (const k of openWays(maze, w.pos)) {
    const n = w.visits.get((x + MOVES[k][0]) + "," + (y + MOVES[k][1])) || 0;
    t += "- " + k + (memory ? ": " + (n === 0 ? "never visited" : "visited " + n + (n === 1 ? " time" : " times")) : "") + "\n";
  }
  t += memory ? "Go the way you visited the fewest times. Which way do you move?" : "Which way do you move?";
  return t;
}

/** Draws one of the open ways, in proportion to the chances. */
export function pick(chances, ways, temperature, rand) {
  const w = ways.map((k) => Math.pow(chances[k] + 1e-12, 1 / temperature));
  const total = w.reduce((a, b) => a + b, 0);
  let u = rand() * total;
  for (let i = 0; i < ways.length; i++) if ((u -= w[i]) <= 0) return ways[i];
  return ways[ways.length - 1];
}


/**
 * Checks a saved run: every move takes an open way, and the run reaches the
 * exit on its last move and not before. Returns true when it holds.
 */
export function verifyRun(seed, moves, version = MAZE_VERSION) {
  if (!Array.isArray(moves) || moves.length < 1 || moves.length > MAX_MOVES) return false;
  const maze = makeMaze(SIZE, seed, version);
  const w = walker(maze);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (!MOVES[m] || !openWays(maze, w.pos).includes(m) || w.done) return false;
    step(maze, w, m);
  }
  return w.done;
}
