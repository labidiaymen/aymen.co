// A learner for the maze: Q-learning, the textbook kind of reinforcement
// learning.
//
// For every square it keeps a score for each of the four moves, all zero at
// first. Each step costs one point. After every step it nudges the score of
// the move it made toward what that move led to: the point it paid plus the
// best score of the square it reached. Moves that lead to the exit quickly
// end up with the best scores. Most of the time it takes the best-scored
// move. Sometimes it tries another, so it keeps finding better routes.
//
// It learns one maze by trying it again and again. It has no language and
// no picture of the maze: only the square it stands on and the open ways.

import { NAMES, MOVES, openWays, walker, step, MAX_MOVES } from "./maze-core.js";

export const ALPHA = 0.8;   // how far each score moves toward the new estimate
export const GAMMA = 0.95;  // how much the next square's score counts
export const EXPLORE_START = 0.2, EXPLORE_END = 0, EXPLORE_DECAY = 0.9;

export function makeLearner(maze, rand) {
  const q = new Map();
  const scores = (key) => { if (!q.has(key)) q.set(key, [0, 0, 0, 0]); return q.get(key); };
  let explore = EXPLORE_START;
  const history = [];

  function choose(pos) {
    const ways = openWays(maze, pos);
    if (rand() < explore) return ways[Math.floor(rand() * ways.length)];
    const s = scores(pos.join(","));
    let best = -Infinity, picks = [];
    for (const w of ways) {
      const v = s[NAMES.indexOf(w)];
      if (v > best + 1e-9) { best = v; picks = [w]; } else if (Math.abs(v - best) <= 1e-9) picks.push(w);
    }
    return picks[Math.floor(rand() * picks.length)];
  }

  /** Starts one try. Returns {w, next()}: next() makes one move and learns from it. */
  function start() {
    const w = walker(maze);
    return {
      w,
      next() {
        if (w.done || w.moves >= MAX_MOVES) return false;
        const from = w.pos.join(","), move = choose(w.pos);
        step(maze, w, move);
        const s = scores(from), a = NAMES.indexOf(move);
        const target = w.done ? 0 : Math.max(...openWays(maze, w.pos).map((k) => scores(w.pos.join(","))[NAMES.indexOf(k)]));
        s[a] += ALPHA * (-1 + GAMMA * target - s[a]);
        if (w.done || w.moves >= MAX_MOVES) {
          history.push(w.done ? w.moves : null);
          explore = Math.max(EXPLORE_END, explore * EXPLORE_DECAY);
          return false;
        }
        return true;
      },
    };
  }

  /** The best move from a square as learned so far, or null if never visited. */
  function bestMove(x, y) {
    const key = x + "," + y;
    if (!q.has(key)) return null;
    const s = q.get(key), ways = openWays(maze, [x, y]);
    return ways.reduce((b, k) => (s[NAMES.indexOf(k)] > s[NAMES.indexOf(b)] ? k : b), ways[0]);
  }

  return { start, history, bestMove, get explore() { return explore; } };
}

/** The fewest moves out, found by searching the whole maze. For reference only. */
export function shortest(maze) {
  const seen = new Set([maze.start.join(",")]);
  let frontier = [maze.start], d = 0;
  while (frontier.length) {
    const next = [];
    for (const p of frontier) {
      if (p[0] === maze.exit[0] && p[1] === maze.exit[1]) return d;
      for (const k of openWays(maze, p)) {
        const n = [p[0] + MOVES[k][0], p[1] + MOVES[k][1]], key = n.join(",");
        if (!seen.has(key)) { seen.add(key); next.push(n); }
      }
    }
    frontier = next; d++;
  }
  return null;
}
