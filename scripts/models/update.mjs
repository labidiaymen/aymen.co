// Refreshes site/_data/models.json, the data behind /models/.
//
//   npm run models
//
// Two sources, both published for reuse:
//   models.dev  (MIT)       names, prices, context, tool calling, release dates
//   Epoch AI    (CC BY 4.0) benchmark scores that Epoch ran itself, each with
//                           a link to the log of the run
// OpenRouter is not used: its terms forbid copying data from its site.
//
// Only the labs' own listings are read from models.dev, so every price is the
// lab's list price, not a reseller's. Deprecated models are skipped.
// The snapshot is committed. The build reads it and never fetches.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const OUT = path.join(import.meta.dirname, "..", "..", "site", "_data", "models.json");
// What changed between two refreshes: models added or removed, list prices
// moved, scores first published. Only ever appended to: each model page shows
// its own entries as its history.
const NEWS = path.join(import.meta.dirname, "..", "..", "site", "_data", "modelNews.json");

// Labs also resell each other's models (Alibaba lists Kimi, Mistral lists
// GLM). A model is kept only under the lab that made it: canonical_model_id
// names the maker, and without one the id must not name another lab.
const OWN = { zai: "zhipuai" };
const OTHER = /deepseek|kimi|glm|zhipu|minimax|macaron|mindlab|\//i;
const LABS = ["anthropic", "openai", "google", "xai", "deepseek", "mistral", "alibaba",
  "moonshotai", "zai", "minimax", "meta", "cohere", "xiaomi"];

// Epoch's own runs only (the files without _external). Score column per
// benchmark_metadata.csv. SWE-bench Verified has no row there; its file uses
// the same column.
const BENCH = [
  { key: "swe", file: "swe_bench_verified.csv", name: "SWE-bench Verified", what: "Fixes real GitHub issues in Python repositories." },
  { key: "gpqa", file: "gpqa_diamond.csv", name: "GPQA Diamond", what: "Graduate-level science questions written to resist search." },
  { key: "fm", file: "frontiermath_tiers_1_3_v2.csv", name: "FrontierMath 1-3", what: "Unpublished research-level maths problems." },
  { key: "sqa", file: "simpleqa_verified.csv", name: "SimpleQA Verified", what: "Short factual questions answered from memory." },
  { key: "aime", file: "otis_mock_aime_2024_2025.csv", name: "OTIS Mock AIME", what: "Competition maths problems with one numeric answer." },
];

function csv(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

// "claude-opus-5_max" and "gpt-5.4-2026-03-05_high" name a model plus a
// setting. The base is the part before "_", without a trailing date.
// Epoch writes some ids differently from models.dev. Mistral Large 4 is its
// final release (the -oss row), the same row its ECI comes from.
const EPOCH_ALIAS = { "mistral-5-0-flash": "mistral-5-flash", "mistral-5-0-nano": "mistral-5-nano", "mistral-large-4-0-oss": "mistral-large-4" };
const base = (v) => { const b = v.toLowerCase().split("_")[0].replace(/-fallback$/, "").replace(/-\d{4}-\d{2}-\d{2}$/, ""); return EPOCH_ALIAS[b] || b; };
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "models-"));
const md = await (await get("https://models.dev/api.json")).json();
fs.writeFileSync(path.join(tmp, "epoch.zip"), Buffer.from(await (await get("https://epoch.ai/data/benchmark_data.zip")).arrayBuffer()));
execFileSync("unzip", ["-q", "-o", path.join(tmp, "epoch.zip"), "-d", path.join(tmp, "epoch")]);
const epoch = (f) => csv(fs.readFileSync(path.join(tmp, "epoch", f), "utf8"));

const models = [];
for (const lab of LABS) {
  const p = md[lab];
  if (!p) { console.warn(`models.dev has no provider ${lab}`); continue; }
  for (const m of Object.values(p.models)) {
    if (m.status === "deprecated") continue;
    if (!m.cost || m.cost.input == null || m.cost.output == null) continue;
    if (!(m.modalities?.output || []).includes("text")) continue;
    if (m.type && m.type !== "chat") continue;
    if (/-latest$/.test(m.id)) continue;
    const maker = m.canonical_model_id?.split("/")[0];
    if (maker ? maker !== (OWN[lab] || lab) : OTHER.test(m.id) && !m.id.toLowerCase().includes(lab.slice(0, 4))) continue;
    models.push({
      id: `${lab}/${m.id}`,
      key: base(m.id),
      name: m.name,
      url: `/experiments/models/${lab}/${m.id.toLowerCase()}/`,
      description: m.description || null,
      lab: p.name,
      labId: lab,
      doc: p.doc,
      released: m.release_date || null,
      knowledge: m.knowledge || null,
      context: m.limit?.context || null,
      output: m.limit?.output || null,
      input: m.cost.input,
      out: m.cost.output,
      cache: m.cost.cache_read ?? null,
      tools: !!m.tool_call,
      reasoning: !!m.reasoning,
      structured: !!m.structured_output,
      open: !!m.open_weights,
      beta: m.status === "beta",
      modalities: m.modalities?.input || ["text"],
      scores: {},
    });
  }
}

// Match by base id first, then by normalised name.
const byKey = new Map(), byName = new Map();
for (const m of models) {
  if (!byKey.has(m.key)) byKey.set(m.key, m);
  byName.set(norm(m.name), m);
}
const unmatched = new Set();
const recent = (d) => (d || "") >= "2026-01-01";

for (const b of BENCH) {
  const rows = epoch(b.file);
  for (const r of rows) {
    const m = byKey.get(base(r["Model version"]));
    if (!m) { if (recent(r["Release date"])) unmatched.add(r["Model version"]); continue; }
    const v = parseFloat(r["Best score (across scorers)"] || r.mean_score);
    if (Number.isNaN(v)) continue;
    const prev = m.scores[b.key];
    if (prev && prev.v >= v) continue;
    const setting = r["Model version"].includes("_") ? r["Model version"].split("_").pop() : null;
    m.scores[b.key] = { v: Math.round(v * 1000) / 1000, setting, log: r["Log viewer"] || null };
  }
}

// The ECI file names models by display name. processed_data_for_eci.csv
// links each display name to the model versions behind it.
const versions = new Map();
for (const r of epoch("epoch_capabilities_index/processed_data_for_eci.csv")) {
  if (!versions.has(r.Model)) versions.set(r.Model, new Set());
  if (r.model_version) versions.get(r.Model).add(base(r.model_version));
}
for (const r of epoch("epoch_capabilities_index/eci_scores.csv")) {
  let m = byName.get(norm(r["Display name"])) || byName.get(norm(r.Model));
  for (const v of versions.get(r.Model) || []) m ||= byKey.get(v);
  if (!m) { if (recent(r.date)) unmatched.add(`ECI: ${r["Display name"]}`); continue; }
  m.eci = { v: +r.eci, lo: +r.eci_ci_low, hi: +r.eci_ci_high };
}

models.sort((a, b) => (b.released || "").localeCompare(a.released || "") || a.name.localeCompare(b.name));
for (const m of models) delete m.key;

// Rank on each score, 1 = best, out of the models that have it.
for (const k of ["eci", ...BENCH.map((b) => b.key)]) {
  const get = (m) => (k === "eci" ? m.eci?.v : m.scores[k]?.v);
  const have = models.filter((m) => get(m) != null).sort((a, b) => get(b) - get(a));
  have.forEach((m) => {
    const rank = { rank: have.findIndex((x) => get(x) === get(m)) + 1, of: have.length };
    if (k === "eci") Object.assign(m.eci, rank); else Object.assign(m.scores[k], rank);
  });
}

// Similar: the closest on the Epoch index, or the lab's newest without one.
for (const m of models) {
  const pool = models.filter((x) => x !== m);
  const near = m.eci
    ? pool.filter((x) => x.eci).sort((a, b) => Math.abs(a.eci.v - m.eci.v) - Math.abs(b.eci.v - m.eci.v))
    : pool.filter((x) => x.labId === m.labId);
  m.similar = near.slice(0, 4).map((x) => x.id);
}

const urls = new Set(models.map((m) => m.url));
if (urls.size !== models.length) throw new Error("two models share a page address");

// Diff against the last snapshot.
const pulled = new Date().toISOString().slice(0, 10);
const news = fs.existsSync(NEWS) ? JSON.parse(fs.readFileSync(NEWS, "utf8")) : [];
if (fs.existsSync(OUT)) {
  const old = new Map(JSON.parse(fs.readFileSync(OUT, "utf8")).models.map((m) => [m.id, m]));
  const now = new Map(models.map((m) => [m.id, m]));
  const entry = (type, m, extra) => news.push({ date: pulled, type, id: m.id, name: m.name, lab: m.lab, ...extra });
  for (const m of models) {
    const o = old.get(m.id);
    if (!o) { entry("added", m, {}); continue; }
    for (const k of ["input", "out"]) if (o[k] !== m[k]) entry("price", m, { which: k === "input" ? "input" : "output", from: o[k], to: m[k] });
    if (m.eci && !o.eci) entry("score", m, { bench: "Epoch Capabilities Index", value: m.eci.v });
    for (const b of BENCH) if (m.scores[b.key] && !o.scores?.[b.key]) entry("score", m, { bench: b.name, value: m.scores[b.key].v });
  }
  for (const [id, o] of old) if (!now.has(id)) entry("removed", o, {});
}
fs.writeFileSync(NEWS, JSON.stringify(news, null, 1) + "\n");

const out = {
  pulled,
  sources: {
    modelsdev: { name: "models.dev", url: "https://models.dev", licence: "MIT", licenceUrl: "https://github.com/sst/models.dev/blob/dev/LICENSE" },
    epoch: { name: "Epoch AI, Capabilities & benchmarking", url: "https://epoch.ai/benchmarks", licence: "CC BY 4.0", licenceUrl: "https://creativecommons.org/licenses/by/4.0/" },
  },
  benchmarks: BENCH.map(({ key, name, what }) => ({ key, name, what })),
  models,
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
fs.rmSync(tmp, { recursive: true, force: true });

const scored = models.filter((m) => Object.keys(m.scores).length || m.eci).length;
console.log(`${models.length} models, ${scored} with an Epoch score, ${unmatched.size} Epoch rows unmatched`);
if (process.argv.includes("--unmatched")) console.log([...unmatched].sort().join("\n"));
