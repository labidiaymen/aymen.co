// Town
// ====
//
// Eight people in a small town drawn from above. At each decision a small
// language model on the device gets one person's profile, context and
// memory, and the list of every action in town-core.js as tools. It answers
// with one tool call. Plain code checks the call against its schema and the
// world applies it. The page shows every call, newest first, and a card for
// each person.
//
// The page starts on a replay: a run recorded with the model on. Only the
// model's raw answers and how long each took are stored. The replay sends
// them through the same checks and the same world as a live run.
//
// The same town and the same seed can also be run by a few lines of rules.
// The comparison under the town is computed in the page from both runs.

import recorded from "./town-replay.json";
import { freshTown, simulate, summary, rulesDecide, runRules, wealth, first, MAP, MAP_TALL, PLACE_NAMES, JOBS, HOMES, MAX_DAYS, PER_DAY, SLOTS, SEED, SKILLS, systemPrompt, chatTools } from "./town-core.js";

const SVG = "http://www.w3.org/2000/svg";
// How long each answer takes to appear, and the pause after each part of a day.
const REPLAY_WAIT = 3000;
const RULES_WAIT = 260;
const TICK_WAIT = 1000;
/** A run plays for ten minutes at most. */
export const LIMIT = 10 * 60 * 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const clean = (t) => t.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/ +$/gm, "");

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function svg(tag, attrs = {}, parent) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.appendChild(e);
  return e;
}

/**
 * Runs the recorded answers through the world, with no waiting, for at
 * most days days, and stops where the recording runs out.
 */
export async function replayed(rec = recorded, days = MAX_DAYS) {
  const s = freshTown(rec.seed ?? SEED);
  let used = 0;
  await simulate(s, (st, p, n) => {
    const d = rec.decisions[n];
    if (!d || d.who !== p.id) throw new Error("The recording does not match the town at decision " + (n + 1) + ".");
    used++;
    return d;
  }, { days, until: (st) => used + st.people.filter((p) => !p.away).length > rec.decisions.length });
  return s;
}

/** How many whole days the recording covers. */
export async function recordedDays(rec = recorded) {
  if (!rec.decisions?.length) return 0;
  const s = await replayed(rec);
  if (!s.completed) return 0;
  return s.completed.slot === SLOTS.length - 1 ? s.completed.day : s.completed.day - 1;
}

export function start(root, { onStatus } = {}) {
  const map = root.querySelector("[data-map]");
  const log = root.querySelector("[data-log]");
  const cards = root.querySelector("[data-cards]");
  const clock = root.querySelector("[data-clock]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let token = 0, mode = "replay", who = "model", busy = false, picked = null;
  let s = freshTown(recorded.seed ?? SEED);

  // -------------------------------------------------------------------------
  // The map
  // -------------------------------------------------------------------------

  const KIND = (k) => (k in HOMES ? "home" : k in JOBS ? (k === "bank" ? "bank" : "work") : "open");
  const narrow = matchMedia("(max-width: 600px)");
  const spots = {}, dots = {};
  let bubble, bubbleBox, bubbleText, W = 640, H = 400;
  function buildMap() {
    const tall = narrow.matches, lay = tall ? MAP_TALL : MAP;
    W = tall ? 360 : 640; H = tall ? 476 : 400;
    map.textContent = "";
    map.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const g = svg("g", {}, map);
    // Streets between the blocks.
    const across = tall ? [118, 238, 358] : [139, 272], down = tall ? [121, 239] : [170, 470];
    for (const y of across) svg("rect", { x: 0, y: y - 12, width: W, height: 24, class: "tw-road" }, g);
    // On a phone the park spans two blocks, so the street on its right stops above it.
    const end = (x) => (tall && x === down[1] ? across[2] + 12 : H);
    for (const x of down) svg("rect", { x: x - 12, y: 0, width: 24, height: end(x), class: "tw-road" }, g);
    for (const y of across) svg("line", { x1: 0, y1: y, x2: W, y2: y, class: "tw-lane" }, g);
    for (const x of down) svg("line", { x1: x, y1: 0, x2: x, y2: end(x) - 12, class: "tw-lane" }, g);
    for (const [k, b] of Object.entries(lay)) {
      const kind = KIND(k);
      const grp = svg("g", { class: "tw-place tw-" + kind, "data-place": k }, g);
      svg("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 6, class: "tw-lot" }, grp);
      if (kind === "home") {
        // A roof line, so a home reads as a home from above.
        svg("path", { d: `M${b.x + 8} ${b.y + 20} L${b.x + b.w / 2} ${b.y + 7} L${b.x + b.w - 8} ${b.y + 20}`, class: "tw-mark" }, grp);
      } else if (kind === "bank") {
        const n = Math.floor((b.w - 20) / 20);
        for (let i = 0; i < n; i++) svg("line", { x1: b.x + (b.w - (n - 1) * 20) / 2 + i * 20, y1: b.y + 9, x2: b.x + (b.w - (n - 1) * 20) / 2 + i * 20, y2: b.y + 19, class: "tw-mark" }, grp);
      } else if (k === "park") {
        for (const [dx, dy] of [[14, 12], [30, 19], [b.w - 16, 13], [b.w - 32, 20]]) svg("circle", { cx: b.x + dx, cy: b.y + dy, r: 5, class: "tw-tree" }, grp);
      } else if (k === "square") {
        svg("circle", { cx: b.x + b.w / 2, cy: b.y + 15, r: 6, class: "tw-mark" }, grp);
      } else {
        svg("line", { x1: b.x + 10, y1: b.y + 14, x2: b.x + b.w - 10, y2: b.y + 14, class: "tw-mark" }, grp);
      }
      const label = svg("text", { x: b.x + b.w / 2, y: b.y + b.h - 9, class: "tw-label", "text-anchor": "middle" }, grp);
      label.textContent = PLACE_NAMES[k];
      spots[k] = b;
    }
    for (const p of s.people) {
      const d = svg("g", { class: "tw-dot", "data-who": p.id, tabindex: 0, role: "button", "aria-label": p.name }, g);
      svg("circle", { r: 10 }, d);
      const t = svg("text", { "text-anchor": "middle", dy: "0.35em" }, d);
      t.textContent = first(p.id)[0];
      d.addEventListener("click", () => pick(p.id));
      d.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(p.id); } });
      dots[p.id] = d;
    }
    bubble = svg("g", { class: "tw-bubble", visibility: "hidden" }, g);
    bubbleBox = svg("rect", { rx: 5, height: 20 }, bubble);
    bubbleText = svg("text", { dy: "0.35em", x: 7, y: 10 }, bubble);
  }
  buildMap();
  narrow.addEventListener("change", () => { buildMap(); draw(); });

  function placeDots() {
    const by = {};
    for (const p of s.people) (by[p.at] ||= []).push(p);
    for (const [k, list] of Object.entries(by)) {
      const b = spots[k] || spots.park;
      list.forEach((p, i) => {
        const per = Math.max(1, Math.floor((b.w - 8) / 23));
        const row = Math.floor(i / per), inRow = Math.min(per, list.length - row * per);
        const x = b.x + b.w / 2 + ((i % per) - (inRow - 1) / 2) * 23;
        const y = b.y + 34 + row * 21;
        dots[p.id].style.transform = `translate(${x}px, ${y}px)`;
      });
    }
    clock.textContent = `Day ${s.day}, ${SLOTS[s.slot]}`;
    view3d?.place(s.people.map((p) => ({ id: p.id, name: first(p.id), at: p.at, home: !!p.home, doing: p.doing, picked: picked === p.id })));
  }

  // The 3D view, when it is shown. It only draws what placeDots tells it.
  let view3d = null;
  function use3d(mod, host) {
    if (!view3d) {
      const kinds = Object.fromEntries(Object.keys(MAP).map((k) => [k, KIND(k)]));
      view3d = mod.make3d(host, { map: MAP, names: PLACE_NAMES, kinds, onPick: (id) => pick(id) });
    } else view3d.resume();
    placeDots();
    return view3d;
  }

  function say(p, text) {
    if (!text) { bubble.setAttribute("visibility", "hidden"); return; }
    const b = spots[p.at] || spots.park;
    const short = text.length > 34 ? text.slice(0, 33) + "…" : text;
    bubbleText.textContent = short;
    const w = Math.min(W - 8, 14 + short.length * 6.2);
    const x = Math.max(4, Math.min(W - 4 - w, b.x + b.w / 2 - w / 2));
    const y = b.y > 30 ? b.y - 22 : b.y + b.h + 2;
    bubble.setAttribute("transform", `translate(${x} ${y})`);
    bubbleBox.setAttribute("width", w);
    bubble.setAttribute("visibility", "visible");
  }

  // -------------------------------------------------------------------------
  // The cards
  // -------------------------------------------------------------------------

  const cardOf = {};
  function buildCards() {
    cards.textContent = "";
    for (const p of s.people) {
      const c = el("article", "tw-card");
      c.dataset.who = p.id;
      const h = el("header", "tw-card-h");
      h.append(el("b", null, p.name), el("span", null, String(p.age)));
      const ctx = el("p", "tw-ctx", p.context);
      const facts = el("dl", "tw-facts");
      const money = el("dd"), job = el("dd"), home = el("dd"), hunger = el("dd");
      for (const [k, v] of [["Money", money], ["Job", job], ["Home", home], ["Hunger", hunger]]) facts.append(el("dt", null, k), v);
      const spark = svg("svg", { class: "tw-spark", viewBox: "0 0 200 44", preserveAspectRatio: "none", role: "img" });
      const skills = el("p", "tw-skills");
      const mem = el("ol", "tw-mem");
      c.append(h, ctx, facts, spark, skills, mem);
      c.addEventListener("click", () => pick(p.id));
      cards.appendChild(c);
      cardOf[p.id] = { c, money, job, home, hunger, spark, skills, mem };
    }
  }

  function sparkline(node, hist, label) {
    node.textContent = "";
    const n = Math.max(4, hist.length - 1);
    const vals = hist.length ? hist : [0];
    const lo = Math.min(0, ...vals), hi = Math.max(10, ...vals);
    const X = (i) => 2 + (i / n) * 196, Y = (v) => 40 - ((v - lo) / (hi - lo)) * 34;
    if (lo < 0) svg("line", { x1: 0, x2: 200, y1: Y(0), y2: Y(0), class: "tw-zero" }, node);
    svg("polyline", { points: vals.map((v, i) => `${X(i)},${Y(v)}`).join(" "), class: "tw-line" }, node);
    const last = vals.length - 1;
    svg("circle", { cx: X(last), cy: Y(vals[last]), r: 2.6, class: "tw-end" }, node);
    const t = svg("title", {}, node);
    t.textContent = label;
    node.setAttribute("aria-label", label);
  }

  function drawCards() {
    for (const p of s.people) {
      const v = cardOf[p.id];
      v.money.textContent = `${wealth(p)} coins` + (p.debt ? `, owes the bank ${p.debt}` : "");
      v.money.classList.toggle("is-neg", wealth(p) < 0);
      v.job.textContent = p.job ? `${JOBS[p.job].name}, ${JOBS[p.job].wage} a shift` : "None";
      v.home.textContent = p.home ? HOMES[p.home].name : "None, sleeps in the park";
      v.hunger.textContent = `${p.hunger} of 10`;
      v.hunger.classList.toggle("is-neg", p.hunger >= 7);
      sparkline(v.spark, p.history, `Money over time: ${p.history.join(", ")} coins`);
      v.skills.textContent = "";
      for (const k of SKILLS) if (p.skills[k]) v.skills.appendChild(el("span", null, `${k} ${p.skills[k]}`));
      v.mem.textContent = "";
      for (const m of p.memory.slice(-5).reverse()) {
        const li = el("li");
        li.append(el("i", null, m.when), document.createTextNode(" " + m.text));
        v.mem.appendChild(li);
      }
      v.c.classList.toggle("is-picked", picked === p.id);
      dots[p.id].classList.toggle("is-picked", picked === p.id);
      dots[p.id].classList.toggle("is-out", !p.home);
    }
  }

  function pick(id) {
    picked = picked === id ? null : id;
    drawCards();
    if (picked) cardOf[id].c.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }

  function draw() { placeDots(); drawCards(); }

  // -------------------------------------------------------------------------
  // The calls, newest first
  // -------------------------------------------------------------------------

  const find = (id) => s.people.find((p) => p.id === id);
  // A word or two for what a person is doing, shown over them in 3D.
  function doing(st) {
    if (!st || st.status === "refused") return "standing still";
    if (st.status === "failed") return "turned away";
    const a = st.args;
    return { work: "working", find_job: "asking for a job", learn: "in a lesson", buy: a.item === "meal" ? "eating" : "shopping", rent: "moving in", save: "at the bank", borrow: "at the bank", repay: a.to === "bank" ? "at the bank" : "paying back", lend: "lending", talk: "talking to " + a.to, steal: st.outcome === "caught" ? "caught stealing" : "stealing", quit: "quit", rest: "resting" }[st.name] || st.name;
  }
  const argText = (a) => (typeof a === "string" ? a : JSON.stringify(a));
  function pending(p, replay) {
    const li = el("li", "tw-call is-writing");
    const h = el("p", "tw-call-h");
    h.append(el("b", null, first(p.id)), el("span", null, `Day ${s.day} ${SLOTS[s.slot]}`));
    const raw = el("pre", "tw-raw");
    li.append(h, raw);
    if (log.firstChild?.classList?.contains("tw-empty")) log.textContent = "";
    log.prepend(li);
    while (log.children.length > 120) log.lastChild.remove();
    return { li, h, raw, replay };
  }
  function show(view, step) {
    view.li.classList.remove("is-writing");
    if (step.away) return;
    view.h.appendChild(el("span", "tw-ms", who === "rules" ? "rules" : `${(step.ms / 1000).toFixed(1)} s${view.replay ? ", recorded" : ""}`));
    view.raw.textContent = clean(step.raw) || "(no answer)";
    const st = step.steps[0];
    const status = st ? st.status : "none";
    view.li.classList.add("is-" + status);
    const r = el("p", "tw-res");
    r.append(el("span", "tw-st", status === "done" ? "ran" : status === "none" ? "no call" : status));
    if (st) r.append(el("code", null, (st.name ?? "?") + " " + argText(st.args)));
    view.li.appendChild(r);
    view.li.appendChild(el("p", "tw-out", st ? (st.status === "done" ? st.result : st.reason) : "No tool call in this answer. The person did nothing."));
    for (const extra of step.steps.slice(1)) view.li.appendChild(el("p", "tw-out is-extra", `Also wrote ${extra.name ?? "a call"}: ${extra.reason}`));
    if (st?.outcome === "caught") view.li.classList.add("is-caught");
  }
  function away(p, where) {
    const li = el("li", "tw-call is-away");
    li.append(el("p", "tw-call-h"));
    li.firstChild.append(el("b", null, first(p.id)), el("span", null, `Day ${s.day} ${SLOTS[s.slot]}`));
    li.appendChild(el("p", "tw-out", where === "cell" ? "In the cell. No decision." : "At the clinic. No decision."));
    log.prepend(li);
  }
  function news(events) {
    for (const e of events) {
      const li = el("li", "tw-call is-news");
      li.appendChild(el("p", "tw-out", e.text));
      log.prepend(li);
    }
  }

  // -------------------------------------------------------------------------
  // Running the town
  // -------------------------------------------------------------------------

  // A run plays until the visitor presses Stop, until it has played for
  // LIMIT, or until the recording has no answers left. Stop pauses it: the
  // clock only counts while it plays.
  let paused = false, waiting = [], played = 0, since = null, ended = null;
  const elapsed = () => played + (since ? performance.now() - since : 0);
  const left = () => Math.max(0, LIMIT - elapsed());
  async function gate(mine) {
    while (paused && token === mine) await new Promise((r) => waiting.push(r));
    if (token !== mine) throw new Error("stopped");
  }
  function pause() {
    if (!busy || paused) return;
    paused = true;
    played += performance.now() - since; since = null;
    status();
  }
  function resume() {
    if (!paused) return;
    paused = false; since = performance.now();
    waiting.splice(0).forEach((r) => r());
    status();
  }
  function status() {
    onStatus?.({ who, replay: mode === "replay", day: s.day, slot: s.slot, left: left(), paused, end: ended, playing: busy && !paused });
  }
  let ticker = null;

  async function play(decide, replay, mine, enough) {
    s = freshTown(recorded.seed ?? SEED);
    log.textContent = "";
    buildCards();
    draw();
    paused = false; waiting.splice(0).forEach((r) => r()); played = 0; since = performance.now(); ended = null;
    clearInterval(ticker);
    ticker = setInterval(() => { if (token === mine && busy) status(); }, 1000);
    let used = 0;
    await simulate(s, async (st, p, n, prompt) => {
      await gate(mine);
      const view = pending(p, replay);
      const t = await decide(st, p, n, prompt, view);
      used++;
      view.step = t;
      lastView = view;
      return t;
    }, {
      // Stops at the start of a part of the day, so every run ends on a whole morning or evening.
      until: (st) => {
        if (left() <= 0) { ended = "time"; return true; }
        if (enough && !enough(used, st)) { ended = "recording"; return true; }
        return false;
      },
      onStep: async (step, p) => {
        if (token !== mine) throw new Error("stopped");
        if (step.away) { p.doing = step.away === "cell" ? "in the cell" : "at the clinic"; away(p, step.away); draw(); return; }
        show(lastView, step);
        const st = step.steps[0];
        p.doing = doing(st);
        say(p, st?.name === "talk" && st.status === "done" ? `${first(p.id)}: ${st.args.message}` : null);
        draw();
        status();
      },
      onTick: async (st, events) => {
        if (st.slot === SLOTS.length - 1) for (const p of st.people) p.doing = p.home ? "asleep" : "asleep in the park";
        for (const e of events) if (/collapsed/.test(e.text)) find(e.who).doing = "at the clinic";
        news(events); draw();
        if (!reduce && replay) await sleep(TICK_WAIT);
        await gate(mine);
      },
    });
    ended ||= "days";
    played = elapsed(); since = null;
    clearInterval(ticker);
    say(null, null);
    draw();
  }
  let lastView = null;

  async function waitText(view, raw, ms, mine) {
    if (reduce) { view.raw.textContent = clean(raw); return; }
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      if (token !== mine) return;
      view.raw.textContent = clean(raw).slice(0, Math.round((raw.length * (performance.now() - t0)) / ms));
      await sleep(40);
    }
    view.raw.textContent = clean(raw);
  }

  // The recording has enough answers for the next part of the day when it
  // has one for every person who is not away.
  const recordedEnough = (used, st) => used + st.people.filter((p) => !p.away).length <= recorded.decisions.length;

  async function replay(kind = who) {
    const mine = ++token;
    who = kind; mode = "replay"; busy = true;
    try {
      if (kind === "rules") {
        await play(async (st, p, n, prompt, view) => {
          const raw = rulesDecide(st, p);
          await waitText(view, raw, RULES_WAIT, mine);
          return { raw, ms: 0 };
        }, true, mine);
      } else {
        await play(async (st, p, n, prompt, view) => {
          const d = recorded.decisions[n];
          if (!d || d.who !== p.id) throw new Error("The recording does not match the town at decision " + (n + 1) + ".");
          await waitText(view, d.raw, REPLAY_WAIT, mine);
          return { raw: d.raw, ms: d.ms };
        }, true, mine, recordedEnough);
      }
      if (token === mine) { busy = false; status(); }
    } catch (e) { if (e.message !== "stopped") throw e; }
    finally { if (token === mine) busy = false; }
  }

  /** Runs the model live, from a fresh town. */
  async function live(model) {
    const mine = ++token;
    who = "model"; mode = "live"; busy = true;
    const system = systemPrompt(), tools = chatTools();
    await model.warm(system, tools);
    try {
      await play(async (st, p, n, prompt, view) => {
        const r = await model.ask([{ role: "system", content: system }, { role: "user", content: prompt }], (t) => { view.raw.textContent = clean(t); }, tools);
        return { raw: clean(r.raw), ms: r.ms };
      }, false, mine);
      if (token === mine) { busy = false; status(); }
      return s;
    } catch (e) { if (e.message !== "stopped") throw e; }
    finally { if (token === mine) busy = false; }
  }

  /**
   * For the recording: runs the model over a fresh town with no waiting and
   * returns its answers. Answers already recorded in prior are used again
   * as they are, so a recording that stopped can go on where it stopped.
   */
  async function record(model, prior = []) {
    const system = systemPrompt(), tools = chatTools();
    await model.warm(system, tools);
    const t = freshTown(SEED);
    const decisions = [];
    await simulate(t, async (st, p, n, prompt) => {
      if (prior[n] && prior[n].who === p.id) { decisions.push(prior[n]); return prior[n]; }
      const r = await model.ask([{ role: "system", content: system }, { role: "user", content: prompt }], null, tools);
      const d = { n, who: p.id, raw: clean(r.raw), ms: r.ms };
      decisions.push(d);
      console.log("decision " + JSON.stringify(d));
      return d;
    });
    return { seed: SEED, decisions, summary: summary(t) };
  }

  buildCards();
  draw();
  if (recorded.decisions?.length) replay("model");
  else {
    log.appendChild(el("li", "tw-empty", "There is no recorded run to replay. Run the model live to see its calls here."));
    onStatus?.({ missing: true });
  }

  return {
    get busy() { return busy; },
    get mode() { return mode; },
    get who() { return who; },
    replay,
    live,
    use3d,
    hide3d: () => view3d?.pause(),
    get view3d() { return view3d; },
    record,
    get paused() { return paused; },
    get ended() { return ended; },
    pause,
    resume,
    stop: () => { token++; busy = false; clearInterval(ticker); },
  };
}

// ---------------------------------------------------------------------------
// The comparison: the recorded model run against the rules
// ---------------------------------------------------------------------------

export async function compare(root) {
  const days = await recordedDays();
  const [m, r] = await Promise.all([days ? replayed(recorded, days) : null, runRules(SEED, days || 1)]);
  const sm = m && summary(m), sr = summary(r);
  const table = root.querySelector("[data-cmp]");
  const rows = [
    ["Money in town at the end", "money", (v) => `${v} coins`],
    ["The poorest person", "poorest", (v) => `${v} coins`],
    ["The richest person", "richest", (v) => `${v} coins`],
    ["People with a job at the end", "jobs", (v) => `${v} of 8`],
    ["People with a home at the end", "homes", (v) => `${v} of 8`],
    ["Shifts worked", "shifts"],
    ["Nights slept in the park", "outside"],
    ["Collapsed from hunger", "collapsed"],
    ["Thefts nobody saw", "thefts"],
    ["Caught stealing", "caught"],
    ["Things said to someone", "talks"],
    ["Actions the world turned down", "failed"],
    ["Answers refused or with no call", "refused"],
    ["Time to decide", "ms", (v, k) => (k === "rules" ? "under a second" : `${Math.round(v / 60000)} minutes, recorded on a processor`)],
  ];
  const tb = table.querySelector("tbody");
  tb.textContent = "";
  for (const [label, key, fmt] of rows) {
    const tr = el("tr");
    tr.append(el("th", null, label));
    tr.append(el("td", null, sm ? (fmt ? fmt(sm[key], "model") : String(sm[key])) : "No recording"));
    tr.append(el("td", null, fmt ? fmt(sr[key], "rules") : String(sr[key])));
    tb.appendChild(tr);
  }
  table.querySelector("[data-start]").textContent = `${days > 1 ? `Days 1 to ${days}` : "Day 1"}, the days the recording covers, for both. Both start with ${sr.start} coins in town, on seed ${SEED}.`;
  root.querySelectorAll("[data-days]").forEach((e) => (e.textContent = days === 1 ? "the first day" : `the first ${days} days`));

  // Each person at the end, side by side.
  const pt = root.querySelector("[data-people] tbody");
  pt.textContent = "";
  for (const p of r.people) {
    const q = m?.people.find((x) => x.id === p.id);
    const tr = el("tr");
    tr.append(el("th", null, p.name));
    const cell = (x) => (x ? `${wealth(x)} coins, ${x.job ? JOBS[x.job].name.toLowerCase() : "no job"}, ${x.home ? HOMES[x.home].name : "no home"}` : "");
    tr.append(el("td", null, cell(q)), el("td", null, cell(p)));
    pt.appendChild(tr);
  }

  // Money in town over time, one line for each run.
  const chart = root.querySelector("[data-chart]");
  const total = (s) => s.people[0].history.map((_, i) => s.people.reduce((a, p) => a + p.history[i], 0));
  const series = [m && { k: "model", name: "The model", v: total(m) }, { k: "rules", name: "The rules", v: total(r) }].filter(Boolean);
  const all = series.flatMap((x) => x.v);
  // A step that keeps the axis to a handful of lines, whatever the range.
  const span = Math.max(...all) - Math.min(...all);
  const step = [25, 50, 100, 200, 250, 500].find((x) => span / x <= 7) || 1000;
  const lo = Math.floor(Math.min(...all) / step) * step, hi = Math.ceil(Math.max(...all) / step) * step;
  const W = 560, H = 220, L = 44, R = 116, T = 12, B = 30;
  const n = series[0].v.length - 1;
  const X = (i) => L + (i / n) * (W - L - R), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  chart.setAttribute("viewBox", `0 0 ${W} ${H}`);
  chart.textContent = "";
  for (let v = lo; v <= hi; v += step) {
    svg("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: "tw-grid" }, chart);
    const t = svg("text", { x: L - 6, y: Y(v), "text-anchor": "end", dy: "0.35em", class: "tw-axis" }, chart);
    t.textContent = v;
  }
  const every = Math.ceil((n / 2) / 7);
  for (let d = every; d <= n / 2; d += every) {
    const t = svg("text", { x: X(d * 2), y: H - 8, "text-anchor": "middle", class: "tw-axis" }, chart);
    t.textContent = `Day ${d}`;
  }
  const labels = [];
  for (const x of series) {
    svg("polyline", { points: x.v.map((v, i) => `${X(i)},${Y(v)}`).join(" "), class: "tw-cline tw-c-" + x.k }, chart);
    for (let i = 0; i <= n; i++) {
      const c = svg("circle", { cx: X(i), cy: Y(x.v[i]), r: 7, class: "tw-hit" }, chart);
      const tt = svg("title", {}, c);
      tt.textContent = `${x.name}, ${i === 0 ? "the start" : `day ${Math.ceil(i / 2)} ${SLOTS[(i - 1) % 2]}`}: ${x.v[i]} coins`;
    }
    labels.push({ x, y: Y(x.v[n]) });
  }
  // Names at the ends of the lines, pushed apart when they would touch.
  labels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 16) labels[i].y = labels[i - 1].y + 16;
  for (const l of labels) {
    svg("circle", { cx: X(n), cy: Y(l.x.v[n]), r: 3.5, class: "tw-cend tw-c-" + l.x.k }, chart);
    const t = svg("text", { x: X(n) + 8, y: l.y, dy: "0.35em", class: "tw-clabel" }, chart);
    t.textContent = `${l.x.name}, ${l.x.v[n]}`;
  }
  return { model: sm, rules: sr };
}
