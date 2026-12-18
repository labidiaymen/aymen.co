// Web OS
// ======
//
// A small desktop in the page with three apps: Files, Notes and Calendar.
// The visitor types a request. A small language model on the device reads
// it with the list of tools in web-os-tools.js and answers with tool calls.
// Plain code checks each call against its schema and runs it, and the page
// shows every call with its arguments and its result. A call that fails the
// check is shown as refused and never runs.
//
// The page starts on a replay: a run recorded with the model on. Only the
// model's raw answers and how long each took are stored. The replay sends
// them through the same checks and the same desktop as a live run, so what
// it shows is what that code does with those answers.

import recorded from "./web-os-replay.json";
import { freshDesktop, handle, isoDay, addDays, dayName, systemPrompt } from "./web-os-tools.js";

const APPS = { files: "Files", notes: "Notes", calendar: "Calendar" };
// How long the replay waits for each answer, at most. The time it really took is shown.
const REPLAY_WAIT = 2000;
// The model sometimes ends a sentence with an emoji. The site uses none, so
// the page drops them from what it shows and from the recording.
export const clean = (t) => t.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/ +$/gm, "");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export function start(root, { onStatus } = {}) {
  const desk = root.querySelector("[data-desk]");
  const log = root.querySelector("[data-log]");
  const input = root.querySelector("[data-request]");
  let s = freshDesktop(recorded.today);
  let mode = "replay";
  let token = 0;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // -------------------------------------------------------------------------
  // Drawing the desktop
  // -------------------------------------------------------------------------

  function draw() {
    desk.querySelectorAll("[data-app]").forEach((b) => b.setAttribute("aria-pressed", String(s.open.includes(b.dataset.app))));
    const area = desk.querySelector("[data-windows]");
    area.textContent = "";
    if (!s.open.length) { area.appendChild(el("p", "wo-empty", "No app is open.")); return; }
    const top = s.open[s.open.length - 1];
    for (const app of s.open) {
      const w = el("section", "wo-win" + (app === top ? " is-top" : ""));
      w.setAttribute("aria-label", APPS[app]);
      const bar = el("header", "wo-bar");
      bar.append(el("span", "wo-glyph wo-g-" + app), el("b", null, APPS[app]));
      const close = el("button", "wo-close", "Close");
      close.type = "button";
      close.setAttribute("aria-label", "Close " + APPS[app]);
      close.addEventListener("click", () => { s.open = s.open.filter((a) => a !== app); draw(); });
      bar.appendChild(close);
      w.append(bar, body(app));
      area.appendChild(w);
    }
  }

  function body(app) {
    const b = el("div", "wo-body");
    if (app === "files") {
      const ul = el("ul", "wo-files");
      for (const f of s.files) {
        const li = el("li", f.name === s.viewing ? "is-open" : "");
        const btn = el("button", null, f.name);
        btn.type = "button";
        btn.addEventListener("click", () => { s.viewing = s.viewing === f.name ? null : f.name; draw(); });
        li.appendChild(btn);
        ul.appendChild(li);
      }
      b.appendChild(ul);
      const f = s.files.find((x) => x.name === s.viewing);
      if (f) b.appendChild(el("pre", "wo-file", f.text));
    } else if (app === "notes") {
      const ul = el("ul", "wo-notes");
      for (const n of [...s.notes].reverse()) {
        const li = el("li", n.fresh ? "is-new" : "");
        li.append(el("b", null, n.title), el("span", null, n.text));
        ul.appendChild(li);
      }
      b.appendChild(ul);
    } else {
      const ol = el("ol", "wo-days");
      for (let i = 0; i < 7; i++) {
        const day = addDays(s.today, i);
        const li = el("li", i === 0 ? "is-today" : "");
        const head = el("span", "wo-day");
        head.append(el("b", null, i === 0 ? "Today" : i === 1 ? "Tomorrow" : dayName(day)), el("i", null, day.slice(5).replace("-", "/")));
        li.appendChild(head);
        const evs = s.events.filter((e) => e.date === day).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
        const box = el("span", "wo-evs");
        for (const e of evs) box.appendChild(el("span", "wo-ev" + (e.fresh ? " is-new" : ""), (e.time ? e.time + " " : "") + e.title));
        li.appendChild(box);
        ol.appendChild(li);
      }
      const later = s.events.filter((e) => e.date < s.today || e.date > addDays(s.today, 6));
      b.appendChild(ol);
      if (later.length) {
        const p = el("ul", "wo-later");
        for (const e of later) p.appendChild(el("li", e.fresh ? "is-new" : "", `${e.date}${e.time ? " " + e.time : ""} ${e.title}`));
        b.append(el("p", "wo-sub", "Other days"), p);
      }
    }
    return b;
  }

  desk.querySelectorAll("[data-app]").forEach((b) => b.addEventListener("click", () => {
    const app = b.dataset.app;
    if (s.open.includes(app) && s.open[s.open.length - 1] === app) s.open = s.open.filter((a) => a !== app);
    else { s.open = s.open.filter((a) => a !== app); s.open.push(app); }
    draw();
  }));

  // -------------------------------------------------------------------------
  // The log of tool calls
  // -------------------------------------------------------------------------

  function clearFresh() {
    s.notes.forEach((n) => delete n.fresh);
    s.events.forEach((e) => delete e.fresh);
  }

  const argText = (a) => (typeof a === "string" ? a : JSON.stringify(a));
  const resultText = (r) => (Array.isArray(r) ? (r.length ? r.join(", ") : "nothing") : String(r));

  function requestBlock(request, replay) {
    log.querySelector(".wo-log-empty")?.remove();
    const block = el("li", "wo-req");
    const q = el("p", "wo-q");
    q.append(el("span", "wo-tag", replay ? "Recorded request" : "Request"), document.createTextNode(request));
    block.appendChild(q);
    log.prepend(block);
    return block;
  }

  function pendingTurn(block, i) {
    const t = el("div", "wo-turn is-writing");
    const head = el("p", "wo-turn-h", i === 0 ? "The model is writing its answer" : "The model is writing again, with the results");
    const raw = el("pre", "wo-raw");
    t.append(head, raw);
    block.appendChild(t);
    return { t, head, raw };
  }

  function showTurn(view, turn, i, replay) {
    view.t.classList.remove("is-writing");
    const secs = (turn.ms / 1000).toFixed(1) + " s";
    view.head.textContent = (i === 0 ? "Answer" : "Answer " + (i + 1)) + ", written in " + secs + (replay ? " when it was recorded" : "");
    view.raw.textContent = clean(turn.raw);
    const ul = el("ul", "wo-calls");
    for (const st of turn.steps) {
      const li = el("li", "wo-call is-" + st.status);
      const top = el("p", "wo-call-h");
      top.append(el("span", "wo-st", st.status === "done" ? "ran" : st.status), el("code", null, (st.name ?? "?") + " " + argText(st.args)));
      li.appendChild(top);
      li.appendChild(el("p", "wo-res", st.status === "done" ? resultText(st.result) : st.reason));
      ul.appendChild(li);
    }
    if (!turn.steps.length) ul.appendChild(el("li", "wo-call is-none", "No tool call in this answer."));
    view.t.appendChild(ul);
    if (turn.text && turn.steps.length) view.t.appendChild(el("p", "wo-said", "It also wrote: " + clean(turn.text)));
  }

  // -------------------------------------------------------------------------
  // One request
  // -------------------------------------------------------------------------

  async function carry(request, ask, replay, mine) {
    clearFresh();
    const block = requestBlock(request, replay);
    let view = null;
    await handle(s, request, async (messages, i) => {
      view = pendingTurn(block, i);
      return ask(messages, i, view);
    }, (turn, i) => {
      if (token !== mine) return;
      showTurn(view, turn, i, replay);
      draw();
    });
  }

  async function typeInto(text, mine) {
    input.value = "";
    if (reduce) { input.value = text; return; }
    for (const ch of text) {
      if (token !== mine) return;
      input.value += ch;
      await sleep(28);
    }
  }

  // -------------------------------------------------------------------------
  // The replay
  // -------------------------------------------------------------------------

  async function replay() {
    const mine = ++token;
    mode = "replay";
    s = freshDesktop(recorded.today);
    log.textContent = "";
    draw();
    for (let r = 0; r < recorded.runs.length; r++) {
      const run = recorded.runs[r];
      if (token !== mine) return;
      onStatus?.(`Request ${r + 1} of ${recorded.runs.length}. The model is not running on your device.`);
      await typeInto(run.request, mine);
      await sleep(400);
      if (token !== mine) return;
      await carry(run.request, async (messages, i, view) => {
        const t = run.turns[i];
        if (!t) throw new Error("The recording has no answer " + (i + 1) + " for this request.");
        // The recorded text appears over the wait, as it did while the model wrote it.
        const wait = reduce ? 0 : Math.min(t.ms, REPLAY_WAIT);
        const t0 = performance.now();
        while (performance.now() - t0 < wait) {
          if (token !== mine) break;
          view.raw.textContent = t.raw.slice(0, Math.round((t.raw.length * (performance.now() - t0)) / wait));
          await sleep(40);
        }
        return t;
      }, true, mine);
      if (token !== mine) return;
      await sleep(reduce ? 0 : 1600);
    }
    if (token === mine) onStatus?.("The run has ended.", true);
  }

  // -------------------------------------------------------------------------
  // Live
  // -------------------------------------------------------------------------

  let model = null;
  let busy = false;
  async function live(m) {
    ++token;
    mode = "starting";
    s = freshDesktop(isoDay(new Date()));
    await m.warm?.(systemPrompt(s.today));
    model = m;
    mode = "live";
    log.textContent = "";
    log.appendChild(el("li", "wo-log-empty", "Each tool call the model makes appears here."));
    input.value = "";
    draw();
  }
  async function ask(request) {
    if (!model || busy || !request.trim()) return;
    busy = true;
    const mine = token;
    try {
      await carry(request.trim(), (messages, i, view) => model.ask(messages, (text) => { view.raw.textContent = clean(text); }), false, mine);
    } finally { busy = false; }
  }

  draw();
  if (recorded.runs?.length) replay();
  else {
    log.appendChild(el("li", "wo-log-empty", "There is no recorded run to replay. Run the model live to see its tool calls here."));
    onStatus?.("There is no recorded run to replay.", "missing");
  }

  return {
    replay, live, ask,
    get mode() { return mode; },
    get busy() { return busy; },
    get state() { return s; },
    // For scripts/train/web-os-record.cjs: runs each request on a fresh
    // desktop dated today, and returns the model's raw answers and times.
    async record(m, requests, today) {
      ++token;
      mode = "record";
      s = freshDesktop(today);
      await m.warm?.(systemPrompt(today));
      log.textContent = "";
      const runs = [];
      for (const request of requests) {
        const turns = [];
        await carry(request, async (messages, i, view) => { const t = await m.ask(messages, (x) => { view.raw.textContent = clean(x); }); turns.push({ raw: clean(t.raw), ms: t.ms }); return t; }, false, token);
        runs.push({ request, turns });
      }
      return { today, runs };
    },
  };
}
