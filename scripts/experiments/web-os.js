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
import { freshDesktop, handle, isoDay, dayName, systemPrompt } from "./web-os-tools.js";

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
  //
  // The tools' state says which apps are open and in what order: the last
  // one is in front. The page adds what only the screen needs: where each
  // window sits, and which ones are minimised.

  const screen = desk.querySelector("[data-screen]");
  const layer = desk.querySelector("[data-windows]");
  const focusName = desk.querySelector("[data-focus]");
  const wins = new Map();
  const minimised = new Set();
  let place = {};
  let noteSel = null;
  let lastDrawnOpen = [];

  const phone = matchMedia("(max-width: 760px)");
  const narrow = () => phone.matches;
  // The dock takes the bottom of the screen.
  const RESERVE = 76;
  // Where each window opens, as parts of the screen, so a wide and a narrow screen both work.
  // A cascade down and to the left: whichever window is in front, the
  // left end of every title bar, with the app's name, stays in view.
  const HOME = { files: [0.48, 0.03, 0.47, 0.6], notes: [0.31, 0.13, 0.47, 0.6], calendar: [0.135, 0.23, 0.53, 0.76] };
  function homeOf(app) {
    const W = screen.clientWidth, H = screen.clientHeight - RESERVE;
    const [x, y, w, h] = HOME[app];
    const ww = Math.min(Math.max(w * W, 300), W - 16), hh = Math.min(Math.max(h * H, 260), H - 16);
    return clamp({ x: x * W, y: y * H, w: ww, h: hh });
  }
  function clamp(p) {
    const W = screen.clientWidth, H = screen.clientHeight - RESERVE;
    p.w = Math.min(p.w, W - 8); p.h = Math.min(p.h, H - 8);
    p.x = Math.max(4, Math.min(p.x, W - p.w - 4));
    p.y = Math.max(4, Math.min(p.y, H - p.h - 4));
    return p;
  }
  function position(app, w) {
    if (narrow()) { w.style.cssText = ""; return; }
    const p = (place[app] ||= homeOf(app));
    w.style.left = p.x + "px"; w.style.top = p.y + "px"; w.style.width = p.w + "px"; w.style.height = p.h + "px";
  }
  addEventListener("resize", () => { for (const k in place) clamp(place[k]); for (const [app, w] of wins) position(app, w); });

  function focus(app) {
    minimised.delete(app);
    s.open = s.open.filter((a) => a !== app);
    s.open.push(app);
    draw();
  }
  function close(app) { s.open = s.open.filter((a) => a !== app); minimised.delete(app); draw(); }
  function minimise(app) { minimised.add(app); draw(); }

  function control(kind, label, onClick) {
    const b = el("button", "wo-ctl wo-ctl-" + kind);
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.innerHTML = kind === "min" ? '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7"/></svg>' : '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg>';
    b.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
    return b;
  }

  function makeWindow(app) {
    const w = el("section", "wo-win");
    w.dataset.win = app;
    w.setAttribute("aria-label", APPS[app] + " window");
    const bar = el("header", "wo-title");
    const name = el("span", "wo-title-name");
    name.append(icon(app), el("b", null, APPS[app]));
    const ctl = el("span", "wo-ctls");
    ctl.append(control("min", "Minimise " + APPS[app], () => minimise(app)), control("close", "Close " + APPS[app], () => close(app)));
    bar.append(name, ctl);
    const body = el("div", "wo-wbody");
    w.append(bar, body);
    w.addEventListener("pointerdown", () => { if (s.open[s.open.length - 1] !== app) focus(app); });
    // Dragging by the title bar, with the mouse or a finger, kept inside the screen.
    bar.addEventListener("pointerdown", (e) => {
      if (narrow() || e.target.closest("button")) return;
      const p = place[app], sx = e.clientX, sy = e.clientY, ox = p.x, oy = p.y;
      bar.setPointerCapture(e.pointerId);
      w.classList.add("is-dragging");
      const move = (m) => { p.x = ox + m.clientX - sx; p.y = oy + m.clientY - sy; clamp(p); w.style.left = p.x + "px"; w.style.top = p.y + "px"; };
      const up = () => { w.classList.remove("is-dragging"); bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", up); bar.removeEventListener("pointercancel", up); };
      bar.addEventListener("pointermove", move); bar.addEventListener("pointerup", up); bar.addEventListener("pointercancel", up);
    });
    return w;
  }

  function draw() {
    const shown = s.open.filter((a) => !minimised.has(a));
    const top = shown[shown.length - 1] ?? null;
    for (const [app, w] of wins) if (!s.open.includes(app)) { w.remove(); wins.delete(app); }
    s.open.forEach((app, i) => {
      let w = wins.get(app);
      if (!w) {
        w = makeWindow(app);
        wins.set(app, w);
        layer.appendChild(w);
        if (!reduce) { w.classList.add("is-opening"); w.addEventListener("animationend", () => w.classList.remove("is-opening"), { once: true }); }
      } else if (app === top && lastDrawnOpen[lastDrawnOpen.length - 1] !== app && !reduce) {
        w.classList.remove("is-raised"); void w.offsetWidth; w.classList.add("is-raised");
      }
      position(app, w);
      w.style.zIndex = String(10 + i);
      w.hidden = minimised.has(app);
      w.classList.toggle("is-top", app === top);
      const body = w.querySelector(".wo-wbody");
      body.replaceChildren(...content(app));
    });
    lastDrawnOpen = shown;
    focusName.textContent = top ? APPS[top] : "Desktop";
    desk.querySelectorAll("[data-dock]").forEach((b) => {
      const app = b.dataset.dock;
      b.classList.toggle("is-open", s.open.includes(app));
      b.classList.toggle("is-top", app === top);
      b.setAttribute("aria-label", APPS[app] + (s.open.includes(app) ? (minimised.has(app) ? ", minimised" : ", open") : ""));
    });
  }

  // Original line icons, drawn here so they need no image files.
  const ICONS = {
    files: '<path d="M4 7.5a1.5 1.5 0 0 1 1.5-1.5h4.2l1.8 2h7a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><path d="M4 11h16"/>',
    notes: '<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><circle cx="12" cy="14.5" r="1.3"/>',
    doc: '<path d="M7 3.5h6.5L18 8v12.5H7z"/><path d="M13.5 3.5V8H18M9.5 12h6M9.5 15h6M9.5 18h4"/>',
  };
  function icon(kind, cls = "wo-ico") {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("class", cls + " wo-ico-" + kind);
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = ICONS[kind];
    return s;
  }

  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function content(app) {
    if (app === "files") {
      const grid = el("ul", "wo-fgrid");
      for (const f of s.files) {
        const li = el("li");
        const b = el("button", f.name === s.viewing ? "is-sel" : "");
        b.type = "button";
        b.append(icon("doc", "wo-fico"), el("span", null, f.name));
        b.addEventListener("click", () => { s.viewing = s.viewing === f.name ? null : f.name; draw(); });
        li.appendChild(b);
        grid.appendChild(li);
      }
      const f = s.files.find((x) => x.name === s.viewing);
      return f ? [grid, el("pre", "wo-fview", f.text)] : [grid];
    }
    if (app === "notes") {
      const fresh = s.notes.find((n) => n.fresh);
      if (fresh) noteSel = fresh;
      if (!s.notes.includes(noteSel)) noteSel = s.notes[s.notes.length - 1];
      const list = el("ul", "wo-nlist");
      for (const n of [...s.notes].reverse()) {
        const b = el("button", (n === noteSel ? "is-sel" : "") + (n.fresh ? " is-new" : ""));
        b.type = "button";
        b.append(el("b", null, n.title), el("span", null, n.text.split("\n")[0]));
        b.addEventListener("click", () => { noteSel = n; draw(); });
        const li = el("li"); li.appendChild(b); list.appendChild(li);
      }
      const page = el("article", "wo-npage");
      if (noteSel) page.append(el("h4", null, noteSel.title), el("p", null, noteSel.text));
      const wrap = el("div", "wo-notes");
      wrap.append(list, page);
      return [wrap];
    }
    // The calendar shows the month of the event just added, else this month.
    const fresh = s.events.find((e) => e.fresh);
    const [y, m] = (fresh ? fresh.date : s.today).split("-").map(Number);
    const head = el("p", "wo-cal-h");
    head.append(el("b", null, MONTHS[m - 1] + " " + y));
    const grid = el("div", "wo-cal");
    for (const d of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) grid.appendChild(el("span", "wo-cal-dow", d));
    const first = new Date(y, m - 1, 1);
    const lead = (first.getDay() + 6) % 7;
    const days = new Date(y, m, 0).getDate();
    for (let i = 0; i < lead; i++) grid.appendChild(el("span", "wo-cal-pad"));
    for (let d = 1; d <= days; d++) {
      const iso = isoDay(new Date(y, m - 1, d));
      const cell = el("div", "wo-cal-day" + (iso === s.today ? " is-today" : ""));
      cell.appendChild(el("i", null, String(d)));
      for (const e of s.events.filter((x) => x.date === iso).sort((a, b) => (a.time || "").localeCompare(b.time || ""))) {
        const chip = el("span", "wo-chip-ev" + (e.fresh ? " is-new" : ""), (e.time ? e.time + " " : "") + e.title);
        chip.title = chip.textContent;
        cell.appendChild(chip);
      }
      grid.appendChild(cell);
    }
    return [head, grid];
  }

  desk.querySelectorAll("[data-dock], [data-icon]").forEach((b) => b.addEventListener("click", () => {
    const app = b.dataset.dock || b.dataset.icon;
    const top = s.open.filter((a) => !minimised.has(a)).at(-1);
    if (b.dataset.dock && app === top) minimise(app);
    else focus(app);
  }));

  // The clock in the top bar: the desktop's own date, and the time here.
  const clock = desk.querySelector("[data-clock]");
  function tick() {
    const now = new Date();
    const [y, m, d] = s.today.split("-").map(Number);
    clock.textContent = `${dayName(s.today).slice(0, 3)} ${d} ${MONTHS[m - 1].slice(0, 3)} ${y}  ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  }
  tick();
  setInterval(tick, 10000);
  function resetScreen() { minimised.clear(); place = {}; noteSel = null; for (const w of wins.values()) w.remove(); wins.clear(); tick(); }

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

  // The agent's state, in the top bar.
  const agentEl = root.querySelector("[data-agent]");
  function agent(t) { if (agentEl) agentEl.textContent = t; root.classList.toggle("is-working", t !== "Idle"); }

  function pendingTurn(block, i) {
    agent(i === 0 ? "Writing tool calls" : "Reading the results");
    const t = el("div", "wo-turn is-writing");
    const head = el("p", "wo-turn-h", i === 0 ? "The model is writing its answer" : "The model is writing again, with the results");
    const raw = el("pre", "wo-raw");
    t.append(head, raw);
    block.appendChild(t);
    return { t, head, raw };
  }

  function showTurn(view, turn, i, replay) {
    agent("Idle");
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
    resetScreen();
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
    resetScreen();
    draw();
    agent("Reading the tools");
    await m.warm?.(systemPrompt(s.today));
    agent("Idle");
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
    // The request is in the activity column now: the field is ready for the next one.
    input.value = "";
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
      resetScreen();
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
