// The Worker in front of the static site. Only /api/* reaches this code.
// Every other request is served from the files in _site as before.
//
// GET  /api/coupe/best      the world best drift score
// POST /api/coupe/best      {score, seconds}: kept if it beats the best
// GET  /api/maze/runs       the latest runs that got out of the maze
// GET  /api/maze/runs/<id>  one run, with every move and its chances
// POST /api/maze/runs       a run that got out, to keep for replays
// /api/poker/*              planning poker rooms, see poker.js
//
// Scores and runs come from the browser, so a determined person can fake
// one. The checks below only stop the obvious cases. A maze run is replayed
// here from its seed, so a saved run always takes open ways and gets out.

import { DurableObject } from "cloudflare:workers";
import { poker } from "./poker.js";
export { PokerRoom } from "./poker.js";
import { verifyRun, SIZE, MODEL_KEYS, MAZE_VERSION } from "../scripts/experiments/maze-core.js";

// A drift scores at most about 650 points a second (90 degrees at full speed),
// so a run that claims more than this rate did not come from the game.
const MAX_RATE = 700;
const MAX_SECONDS = 300;
const ORIGINS = ["https://aymen.co", "https://www.aymen.co"];

export class CoupeBest extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS best (id INTEGER PRIMARY KEY CHECK (id = 1), score INTEGER NOT NULL, at TEXT NOT NULL)");
  }
  read() {
    const row = this.ctx.storage.sql.exec("SELECT score, at FROM best WHERE id = 1").toArray()[0];
    return row ? { score: row.score, at: row.at } : { score: 0, at: null };
  }
  submit(score) {
    const current = this.read();
    if (score <= current.score) return { ...current, record: false };
    const at = new Date().toISOString();
    this.ctx.storage.sql.exec("INSERT OR REPLACE INTO best (id, score, at) VALUES (1, ?, ?)", score, at);
    return { score, at, record: true };
  }
}

// The runs that got out of the maze, newest first. The oldest go past 1,000.
const KEEP_RUNS = 1000;
export class MazeRuns extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS runs (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, model TEXT NOT NULL, memory INTEGER NOT NULL, seed INTEGER NOT NULL, moves INTEGER NOT NULL, device TEXT NOT NULL, ms INTEGER NOT NULL, data TEXT NOT NULL)");
  }
  list() {
    return this.ctx.storage.sql.exec("SELECT id, at, model, memory, seed, moves, device, ms, COALESCE(json_extract(data, '$.version'), 1) AS version FROM runs ORDER BY id DESC LIMIT 30").toArray();
  }
  get(id) {
    const row = this.ctx.storage.sql.exec("SELECT id, at, model, memory, seed, moves, device, ms, data FROM runs WHERE id = ?", id).toArray()[0];
    if (!row) return null;
    const { data, ...rest } = row;
    // Runs saved before versions were on the first maze, the one with no loops.
    return { version: 1, ...rest, ...JSON.parse(data) };
  }
  add(run) {
    const at = new Date().toISOString();
    this.ctx.storage.sql.exec("INSERT INTO runs (at, model, memory, seed, moves, device, ms, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", at, run.model, run.memory ? 1 : 0, run.seed, run.moves.length, run.device, run.ms, JSON.stringify({ version: run.version, moves: run.moves, odds: run.odds }));
    const id = this.ctx.storage.sql.exec("SELECT last_insert_rowid() AS id").one().id;
    this.ctx.storage.sql.exec("DELETE FROM runs WHERE id <= ?", id - KEEP_RUNS);
    return { id, at };
  }
}

const fromSite = (request) => {
  const origin = request.headers.get("origin") || "";
  return ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
};

/** A run as the page sends it, checked field by field. Null if anything is off. */
function cleanRun(body) {
  const seed = Number(body?.seed), ms = Math.round(Number(body?.ms));
  const { model, memory, moves, odds, device } = body || {};
  if (body?.size !== SIZE || !Number.isInteger(seed) || seed < 1 || seed > 1e6) return null;
  if (!MODEL_KEYS.includes(model) || typeof memory !== "boolean" || !["webgpu", "wasm"].includes(device)) return null;
  if (!Number.isFinite(ms) || ms < 0 || ms > 120000) return null;
  if (body?.version !== MAZE_VERSION || !verifyRun(seed, moves, MAZE_VERSION)) return null;
  if (!Array.isArray(odds) || odds.length !== moves.length) return null;
  for (const o of odds) if (!Array.isArray(o) || o.length !== 4 || o.some((p) => typeof p !== "number" || !(p >= 0 && p <= 1))) return null;
  return { version: MAZE_VERSION, model, memory, seed, moves, odds: odds.map((o) => o.map((p) => Math.round(p * 1e4) / 1e4)), device, ms };
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/maze/runs")) return maze(request, url, env);
    if (url.pathname.startsWith("/api/poker/")) {
      // A room page on aymen.co only: the WebSocket checks where it was opened from.
      if (url.pathname.endsWith("/ws") && !fromSite(request)) return json({ error: "origin" }, 403);
      return poker(request, url, env);
    }
    if (url.pathname !== "/api/coupe/best") return env.ASSETS.fetch(request);
    try {
      const best = env.COUPE_BEST.get(env.COUPE_BEST.idFromName("world"));
      if (request.method === "GET") return json(await best.read());
      if (request.method !== "POST") return json({ error: "method" }, 405);
      if (!fromSite(request)) return json({ error: "origin" }, 403);
      let body;
      try { body = await request.json(); } catch { return json({ error: "body" }, 400); }
      const score = Math.round(Number(body?.score)), seconds = Number(body?.seconds);
      if (!Number.isFinite(score) || !Number.isFinite(seconds) || score < 1 || seconds <= 0 || seconds > MAX_SECONDS || score > seconds * MAX_RATE) return json({ error: "score" }, 400);
      return json(await best.submit(score));
    } catch {
      return json({ error: "store" }, 503);
    }
  },
};

async function maze(request, url, env) {
  try {
    const runs = env.MAZE_RUNS.get(env.MAZE_RUNS.idFromName("runs"));
    const one = url.pathname.match(/^\/api\/maze\/runs\/(\d+)$/);
    if (request.method === "GET" && one) {
      const run = await runs.get(Number(one[1]));
      return run ? json(run) : json({ error: "not found" }, 404);
    }
    if (url.pathname !== "/api/maze/runs") return json({ error: "not found" }, 404);
    if (request.method === "GET") return json({ runs: await runs.list() });
    if (request.method !== "POST") return json({ error: "method" }, 405);
    if (!fromSite(request)) return json({ error: "origin" }, 403);
    if (Number(request.headers.get("content-length") || 0) > 64000) return json({ error: "size" }, 413);
    let body;
    try { body = await request.json(); } catch { return json({ error: "body" }, 400); }
    const run = cleanRun(body);
    if (!run) return json({ error: "run" }, 400);
    return json(await runs.add(run));
  } catch {
    return json({ error: "store" }, 503);
  }
}
