// The Worker in front of the static site. Only /api/* reaches this code.
// Every other request is served from the files in _site as before.
//
// GET  /api/coupe/best  the world best drift score
// POST /api/coupe/best  {score, seconds}: kept if it beats the best
//
// The score is counted in the browser, so a determined person can fake one.
// The checks below only stop the obvious cases.

import { DurableObject } from "cloudflare:workers";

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

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/coupe/best") return env.ASSETS.fetch(request);
    try {
      const best = env.COUPE_BEST.get(env.COUPE_BEST.idFromName("world"));
      if (request.method === "GET") return json(await best.read());
      if (request.method !== "POST") return json({ error: "method" }, 405);
      const origin = request.headers.get("origin") || "";
      if (!ORIGINS.includes(origin) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return json({ error: "origin" }, 403);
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
