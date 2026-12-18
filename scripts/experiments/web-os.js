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
import { makeEditor } from "./web-os-editor.js";
import { freshDesktop, handle, isoDay, dayName, systemPrompt, check, run, parse, toolsFor, chatTools } from "./web-os-tools.js";
import { MAX_STEPS, MAX_STUCK, print, worth, crop, chatActions, screenSystem, screenUser, checkAction, describe, matches, shoot, thumb, hand, focusedField } from "./web-os-screen.js";

const APPS = { files: "Files", notes: "Notes", calendar: "Calendar", video: "Video" };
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
  let noteDraft = null, eventDraft = null;

  const phone = matchMedia("(max-width: 760px)");
  const narrow = () => phone.matches;
  // The dock takes the bottom of the screen.
  const RESERVE = 76;
  // The smallest a window can be made.
  const MIN_W = 280, MIN_H = 200;
  // Where each window opens, as parts of the screen, so a wide and a narrow screen both work.
  // A cascade down and to the left: whichever window is in front, the
  // left end of every title bar, with the app's name, stays in view.
  const HOME = { files: [0.48, 0.03, 0.47, 0.6], notes: [0.31, 0.13, 0.47, 0.6], calendar: [0.135, 0.23, 0.53, 0.76], video: [0.2, 0.02, 0.66, 0.97] };
  function homeOf(app) {
    const W = screen.clientWidth, H = screen.clientHeight - RESERVE;
    const [x, y, w, h] = HOME[app];
    const ww = Math.min(Math.max(w * W, 300), W - 16), hh = Math.min(Math.max(h * H, 260), H - 16);
    return clamp({ x: x * W, y: y * H, w: ww, h: hh });
  }
  function clamp(p) {
    const W = screen.clientWidth, H = screen.clientHeight - RESERVE;
    p.w = Math.max(Math.min(p.w, W - 8), Math.min(MIN_W, W - 8)); p.h = Math.max(Math.min(p.h, H - 8), Math.min(MIN_H, H - 8));
    p.x = Math.max(4, Math.min(p.x, W - p.w - 4));
    p.y = Math.max(4, Math.min(p.y, H - p.h - 4));
    return p;
  }
  // A window is floating, maximised ("max") or snapped to half the desktop
  // ("left", "right"). Snapped and maximised windows keep the floating size
  // they had, for when they are dragged away or restored.
  function rect(app) {
    const p = place[app];
    const W = screen.clientWidth, H = screen.clientHeight - RESERVE;
    if (p.mode === "max") return { x: 0, y: 0, w: W, h: H };
    if (p.mode === "left") return { x: 0, y: 0, w: Math.round(W / 2), h: H };
    if (p.mode === "right") return { x: Math.round(W / 2), y: 0, w: W - Math.round(W / 2), h: H };
    return p;
  }
  function position(app, w) {
    if (narrow()) { w.style.cssText = w.style.zIndex ? `z-index: ${w.style.zIndex}` : ""; return; }
    place[app] ||= homeOf(app);
    const r = rect(app);
    w.style.left = r.x + "px"; w.style.top = r.y + "px"; w.style.width = r.w + "px"; w.style.height = r.h + "px";
    const mode = place[app].mode ?? "";
    w.dataset.mode = mode;
    const mb = w.querySelector(".wo-ctl-max");
    if (mb) {
      mb.innerHTML = mode === "max" ? CTL.restore : CTL.max;
      mb.setAttribute("aria-label", (mode === "max" ? "Restore " : "Maximise ") + APPS[app]);
    }
  }
  addEventListener("resize", () => { for (const k in place) clamp(place[k]); for (const [app, w] of wins) position(app, w); });

  function setMode(app, mode) {
    const p = place[app];
    p.mode = p.mode === mode ? null : mode;
    const w = wins.get(app);
    if (w && !reduce) { w.classList.add("is-settling"); setTimeout(() => w.classList.remove("is-settling"), 220); }
    if (w) position(app, w);
  }

  let restoring = null;
  function focus(app, bodies = true) {
    if (minimised.has(app)) restoring = app;
    minimised.delete(app);
    s.open = s.open.filter((a) => a !== app);
    s.open.push(app);
    draw({ bodies });
  }
  function close(app) { s.open = s.open.filter((a) => a !== app); minimised.delete(app); draw(); }
  // The window shrinks into its icon in the dock, and grows back out of it.
  function towardDock(app, w) {
    const a = w.getBoundingClientRect(), b = desk.querySelector(`[data-dock="${app}"]`).getBoundingClientRect();
    return `translate(${Math.round(b.left + b.width / 2 - (a.left + a.width / 2))}px, ${Math.round(b.top + b.height / 2 - (a.top + a.height / 2))}px) scale(.12)`;
  }
  function minimise(app) {
    const w = wins.get(app);
    if (!w || reduce || w.dataset.leaving) { minimised.add(app); draw(); return; }
    w.dataset.leaving = "1";
    const anim = w.animate([{ transform: "none", opacity: 1 }, { transform: towardDock(app, w), opacity: 0 }], { duration: 240, easing: "cubic-bezier(.4, 0, .8, .4)" });
    anim.finished.then(() => { delete w.dataset.leaving; minimised.add(app); draw(); });
  }

  const CTL = {
    min: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7"/></svg>',
    max: '<svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2.5" y="2.5" width="7" height="7" rx="1"/></svg>',
    restore: '<svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="4" width="6" height="6" rx="1"/><path d="M4.5 4V2.5a.5.5 0 0 1 .5-.5h4.5a.5.5 0 0 1 .5.5V7a.5.5 0 0 1-.5.5H8"/></svg>',
    close: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg>',
  };
  function control(kind, label, key, onClick) {
    const b = el("button", "wo-ctl wo-ctl-" + kind);
    b.type = "button";
    b.dataset.key = key;
    b.setAttribute("aria-label", label);
    b.innerHTML = CTL[kind];
    b.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
    return b;
  }

  // While a window moves or changes size, nothing on the page gets selected.
  function hold(on) { root.classList.toggle("is-moving", on); if (on) getSelection()?.removeAllRanges(); }
  root.addEventListener("selectstart", (e) => { if (root.classList.contains("is-moving") || (e.target.closest ? e.target : e.target.parentElement)?.closest(".wo-title")) e.preventDefault(); });
  const screenPoint = (e) => { const b = screen.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const preview = el("div", "wo-snap");
  preview.hidden = true;
  layer.appendChild(preview);
  function showPreview(mode) {
    if (!mode) { preview.hidden = true; return; }
    const W = screen.clientWidth, H = screen.clientHeight - RESERVE, half = Math.round(W / 2);
    const r = mode === "max" ? [0, 0, W, H] : mode === "left" ? [0, 0, half, H] : [half, 0, W - half, H];
    Object.assign(preview.style, { left: r[0] + "px", top: r[1] + "px", width: r[2] + "px", height: r[3] + "px" });
    preview.hidden = false;
  }

  function makeWindow(app) {
    const w = el("section", "wo-win");
    w.dataset.win = app;
    w.setAttribute("aria-label", APPS[app] + " window");
    const bar = el("header", "wo-title");
    const name = el("span", "wo-title-name");
    name.append(icon(app), el("b", null, APPS[app]));
    const ctl = el("span", "wo-ctls");
    ctl.append(
      control("min", "Minimise " + APPS[app], "min-" + app, () => minimise(app)),
      control("max", "Maximise " + APPS[app], "max-" + app, () => setMode(app, "max")),
      control("close", "Close " + APPS[app], "close-" + app, () => close(app)),
    );
    bar.dataset.key = "title-" + app;
    bar.append(name, ctl);
    const body = el("div", "wo-wbody");
    w.append(bar, body);
    // Raising a window keeps its contents as they are, so the click that
    // follows lands on the element under the pointer.
    w.addEventListener("pointerdown", () => { if (s.open[s.open.length - 1] !== app) focus(app, false); });

    // Dragging by the title bar, with the mouse or a finger. The window
    // follows the pointer by a transform, once a frame, and takes its new
    // place when it is let go. At the left or right edge it snaps to half
    // the desktop, at the top it fills it. Two taps on the bar maximise it.
    let lastTap = 0;
    bar.addEventListener("mousedown", (e) => { if (!e.target.closest("button")) e.preventDefault(); });
    bar.addEventListener("dblclick", () => getSelection()?.removeAllRanges());
    bar.addEventListener("pointerdown", (e) => {
      if (narrow() || e.button > 0 || e.target.closest("button")) return;
      e.preventDefault();
      const p = place[app];
      const start = screenPoint(e);
      let base = { ...rect(app) }, floating = !p.mode, moved = false, dx = 0, dy = 0, snap = null, raf = 0;
      bar.setPointerCapture(e.pointerId);
      const frame = () => { raf = 0; w.style.transform = dx || dy ? `translate3d(${dx}px, ${dy}px, 0)` : ""; showPreview(snap); };
      const move = (m) => {
        const at = screenPoint(m);
        if (!moved && Math.hypot(at.x - start.x, at.y - start.y) < 5) return;
        if (!moved) { moved = true; hold(true); w.classList.add("is-dragging"); }
        if (!floating) {
          // Out of a snapped or full window: back to its own size, with the
          // pointer at the same place along the title bar.
          const along = (start.x - base.x) / base.w;
          p.mode = null;
          p.x = start.x - along * p.w; p.y = base.y;
          clamp(p); position(app, w);
          base = { ...p }; floating = true;
        }
        const W = screen.clientWidth, H = screen.clientHeight - RESERVE;
        const nx = Math.max(4, Math.min(base.x + at.x - start.x, W - base.w - 4));
        const ny = Math.max(4, Math.min(base.y + at.y - start.y, H - base.h - 4));
        dx = nx - base.x; dy = ny - base.y;
        snap = at.y < 6 ? "max" : at.x < 8 ? "left" : at.x > W - 8 ? "right" : null;
        raf ||= requestAnimationFrame(frame);
      };
      const up = () => {
        bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", up); bar.removeEventListener("pointercancel", up);
        cancelAnimationFrame(raf);
        w.style.transform = "";
        preview.hidden = true;
        w.classList.remove("is-dragging");
        hold(false);
        if (!moved) {
          const now = performance.now();
          if (now - lastTap < 400) { lastTap = 0; setMode(app, "max"); } else lastTap = now;
          return;
        }
        p.x = base.x + dx; p.y = base.y + dy;
        if (snap) setMode(app, snap); else position(app, w);
      };
      bar.addEventListener("pointermove", move); bar.addEventListener("pointerup", up); bar.addEventListener("pointercancel", up);
    });

    // Resizing from every edge and corner, down to a smallest size, inside the desktop.
    for (const d of ["n", "e", "s", "w", "ne", "se", "sw", "nw"]) {
      const h = el("div", "wo-rz wo-rz-" + d);
      h.dataset.noshot = "";
      h.addEventListener("pointerdown", (e) => {
        if (narrow() || e.button > 0) return;
        e.preventDefault(); e.stopPropagation();
        if (s.open[s.open.length - 1] !== app) focus(app, false);
        const p = place[app];
        Object.assign(p, rect(app)); p.mode = null;
        const start = screenPoint(e), base = { ...p };
        let raf = 0;
        h.setPointerCapture(e.pointerId);
        hold(true); w.classList.add("is-resizing");
        const move = (m) => {
          const at = screenPoint(m), mx = at.x - start.x, my = at.y - start.y;
          const W = screen.clientWidth, H = screen.clientHeight - RESERVE;
          let { x, y, w: ww, h: hh } = base;
          if (d.includes("e")) ww = Math.max(MIN_W, Math.min(base.w + mx, W - 4 - base.x));
          if (d.includes("s")) hh = Math.max(MIN_H, Math.min(base.h + my, H - 4 - base.y));
          if (d.includes("w")) { x = Math.max(4, Math.min(base.x + mx, base.x + base.w - MIN_W)); ww = base.x + base.w - x; }
          if (d.includes("n")) { y = Math.max(4, Math.min(base.y + my, base.y + base.h - MIN_H)); hh = base.y + base.h - y; }
          Object.assign(p, { x, y, w: ww, h: hh });
          raf ||= requestAnimationFrame(() => { raf = 0; position(app, w); });
        };
        const up = () => {
          h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up);
          cancelAnimationFrame(raf); position(app, w);
          hold(false); w.classList.remove("is-resizing");
        };
        h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
      });
      w.appendChild(h);
    }
    return w;
  }

  function draw({ bodies = true } = {}) {
    // Redrawing replaces a window's contents. The field that had the focus gets it back.
    const act = document.activeElement;
    const fk = act && layer.contains(act) ? act.dataset.key : null;
    const sel = fk && "selectionStart" in act ? act.selectionStart : null;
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
      }
      w.style.zIndex = String(10 + i);
      position(app, w);
      w.hidden = minimised.has(app);
      if (app === restoring && !w.hidden && !reduce) w.animate([{ transform: towardDock(app, w), opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.2, .7, .3, 1)" });
      w.classList.toggle("is-top", app === top);
      if (bodies) w.querySelector(".wo-wbody").replaceChildren(...content(app));
    });
    if (fk && bodies) {
      const e = layer.querySelector(`[data-key="${CSS.escape(fk)}"]`);
      if (e) { e.focus({ preventScroll: true }); if (sel != null) e.setSelectionRange?.(sel, sel); }
    }
    restoring = null;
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
    video: '<rect x="3.5" y="5" width="17" height="12" rx="2"/><path d="M10.5 8.5v5l4-2.5z"/><path d="M5 20h14M8.5 18.5v3"/>',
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
    if (app === "video") return [editor.render(wins.get("video"))];
    if (app === "files") {
      const grid = el("ul", "wo-fgrid");
      for (const f of s.files) {
        const li = el("li");
        const b = el("button", f.name === s.viewing ? "is-sel" : "");
        b.type = "button";
        b.dataset.key = "file-" + f.name;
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
        const b = el("button", (n === noteSel && !noteDraft ? "is-sel" : "") + (n.fresh ? " is-new" : ""));
        b.type = "button";
        b.dataset.key = "note-" + n.title;
        b.append(el("b", null, n.title), el("span", null, n.text.split("\n")[0]));
        b.addEventListener("click", () => { noteSel = n; noteDraft = null; draw(); });
        const li = el("li"); li.appendChild(b); list.appendChild(li);
      }
      const tools = el("div", "wo-wtools");
      tools.appendChild(button("New note", "note-new", () => { noteDraft = { title: "", text: "" }; draw(); focusKey("note-title"); }));
      const page = el("article", "wo-npage");
      if (noteDraft) {
        const d = noteDraft;
        page.appendChild(form("note-form", [
          field("note-title", d.title, "Title", "", (v) => (d.title = v)),
          field("note-text", d.text, "Text", "", (v) => (d.text = v), true),
        ], "Save", "note-save", "note-cancel", d.error, () => {
          const call = { name: "create_note", arguments: { title: d.title.trim(), text: d.text.trim() } };
          const reason = check(call);
          if (reason) { d.error = reason; draw(); return; }
          run(s, call.name, call.arguments);
          noteDraft = null;
          draw();
        }, () => { noteDraft = null; draw(); }));
      } else if (noteSel) page.append(el("h4", null, noteSel.title), el("p", null, noteSel.text));
      const wrap = el("div", "wo-notes");
      wrap.append(list, page);
      return [tools, wrap];
    }
    // The calendar shows the month of the event just added, else this month.
    const fresh = s.events.find((e) => e.fresh);
    const [y, m] = (fresh ? fresh.date : s.today).split("-").map(Number);
    const head = el("div", "wo-cal-h");
    head.append(el("b", null, MONTHS[m - 1] + " " + y), button("Add event", "event-new", () => { eventDraft = { title: "", date: s.today, time: "" }; draw(); focusKey("event-title"); }));
    let formEl = null;
    if (eventDraft) {
      const d = eventDraft;
      formEl = form("event-form", [
        field("event-title", d.title, "Title", "", (v) => (d.title = v)),
        field("event-date", d.date, "Date", "YYYY-MM-DD", (v) => (d.date = v)),
        field("event-time", d.time, "Time", "HH:MM", (v) => (d.time = v)),
      ], "Add", "event-save", "event-cancel", d.error, () => {
        const args = { title: d.title.trim(), date: d.date.trim() };
        if (d.time.trim()) args.time = d.time.trim();
        const call = { name: "add_event", arguments: args };
        const reason = check(call);
        if (reason) { d.error = reason; draw(); return; }
        run(s, call.name, call.arguments);
        eventDraft = null;
        draw();
      }, () => { eventDraft = null; draw(); });
    }
    // What comes next, each with its day written out, under the month's name.
    const soon = s.events.filter((e) => e.date >= s.today).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""))).slice(0, 3);
    const agenda = el("ul", "wo-agenda");
    agenda.setAttribute("aria-label", "Coming up");
    for (const e of soon) {
      const [, mm, dd] = e.date.split("-").map(Number);
      agenda.appendChild(el("li", e.fresh ? "is-new" : null, `${dayName(e.date).slice(0, 3)} ${dd} ${MONTHS[mm - 1].slice(0, 3)}${e.time ? ", " + e.time : ""}, ${e.title}`));
    }
    if (!soon.length) agenda.appendChild(el("li", "is-none", "Nothing coming up"));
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
    return formEl ? [head, formEl, agenda, grid] : [head, agenda, grid];
  }

  // The parts the apps' own forms are made of. Every control a person or
  // the screen agent can use carries a data-key, so a recorded click can
  // find the same control again.
  function button(label, key, onClick, cls = "wo-btn") {
    const b = el("button", cls, label);
    b.type = "button";
    b.dataset.key = key;
    b.addEventListener("click", onClick);
    return b;
  }
  // A field carries its name as text beside it, so a person and the screen
  // reader both see what it is for. A click on the name puts the focus in it.
  function field(key, value, label, hint, onInput, multiline = false) {
    const f = el(multiline ? "textarea" : "input", "wo-in");
    if (!multiline) f.type = "text";
    f.dataset.key = key;
    f.value = value;
    f.placeholder = hint;
    f.autocomplete = "off";
    f.addEventListener("input", () => onInput(f.value));
    const l = el("label", "wo-lab");
    l.append(el("span", null, label), f);
    return l;
  }
  function form(key, fields, submitLabel, submitKey, cancelKey, error, onSubmit, onCancel) {
    const f = el("form", "wo-form");
    f.dataset.key = key;
    f.append(...fields);
    if (error) f.appendChild(el("p", "wo-form-err", error));
    const row = el("div", "wo-form-row");
    const ok = el("button", "wo-btn wo-btn-main", submitLabel);
    ok.type = "submit";
    ok.dataset.key = submitKey;
    row.append(ok, button("Cancel", cancelKey, onCancel));
    f.appendChild(row);
    f.addEventListener("submit", (e) => { e.preventDefault(); onSubmit(); });
    return f;
  }
  function focusKey(key) { layer.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true }); }

  // The video editor. A person's edits are tool calls, checked and run like
  // the model's, so both meet the same rules.
  const editor = makeEditor({
    state: () => s,
    redraw: () => draw(),
    focusKey,
    el, button, field, form,
    tool(name, args) {
      const call = { name, arguments: args };
      const reason = check(call);
      if (reason) return reason;
      const out = run(s, name, args);
      return out.ok ? null : out.error;
    },
  });

  // The dock opens an app with one click, and puts the window in front away.
  desk.querySelectorAll("[data-dock]").forEach((b) => b.addEventListener("click", () => {
    const app = b.dataset.dock;
    const top = s.open.filter((a) => !minimised.has(a)).at(-1);
    if (app === top) minimise(app);
    else focus(app);
  }));
  // A desktop icon is selected by one click and opened by two, or by one
  // tap of a finger, or by Enter.
  const icons = [...desk.querySelectorAll("[data-icon]")];
  function select(b) { for (const x of icons) x.classList.toggle("is-sel", x === b); }
  for (const b of icons) {
    let touch = false;
    b.addEventListener("pointerdown", (e) => { touch = e.pointerType === "touch"; });
    b.addEventListener("click", (e) => { if (touch || e.detail === 0) { select(null); focus(b.dataset.icon); } else select(b); touch = false; });
    b.addEventListener("dblclick", () => { select(null); focus(b.dataset.icon); });
  }
  screen.addEventListener("pointerdown", (e) => { if (!e.target.closest("[data-icon]")) select(null); });

  // Keyboard. While the desktop is in use (the last click or the focus is
  // in it), / or Ctrl+K puts the focus in the request bar, in place of the
  // site's search. Escape leaves the bar, and closes an open form.
  let inUse = false;
  addEventListener("pointerdown", (e) => { inUse = desk.contains(e.target); }, true);
  addEventListener("keydown", (e) => {
    const a = document.activeElement;
    const here = inUse || desk.contains(a);
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(a?.tagName ?? "");
    const slash = e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !typing;
    const combo = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
    if (here && (slash || combo)) {
      e.preventDefault(); e.stopImmediatePropagation();
      input.focus();
    } else if (e.key === "Escape" && here) {
      if (a === input) { input.value = ""; input.blur(); }
      else if (a && layer.contains(a)) a.closest("form")?.querySelector('[data-key$="-cancel"]')?.click();
      select(null);
    }
  }, true);
  addEventListener("focusin", (e) => { if (!desk.contains(e.target)) inUse = false; });

  // The clock in the top bar: the desktop's own date, and the time here.
  const clock = desk.querySelector("[data-clock]");
  function tick() {
    const now = new Date();
    const [y, m, d] = s.today.split("-").map(Number);
    clock.textContent = `${dayName(s.today).slice(0, 3)} ${d} ${MONTHS[m - 1].slice(0, 3)} ${y}  ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  }
  tick();
  setInterval(tick, 10000);
  function resetScreen() { editor.reset(); minimised.clear(); place = {}; noteSel = null; noteDraft = null; eventDraft = null; for (const w of wins.values()) w.remove(); wins.clear(); tick(); }

  // -------------------------------------------------------------------------
  // The log of tool calls
  // -------------------------------------------------------------------------

  function clearFresh() {
    s.notes.forEach((n) => delete n.fresh);
    s.events.forEach((e) => delete e.fresh);
    s.video.clips.forEach((c) => delete c.fresh);
    s.video.titles.forEach((x) => delete x.fresh);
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
    await handle(s, request, async (messages, i, tools) => {
      view = pendingTurn(block, i);
      return ask(messages, i, view, tools);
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
  // Screen mode: the agent sees a picture and uses the cursor
  // -------------------------------------------------------------------------

  const theHand = hand(screen, reduce);
  let agentMode = "tools";
  let eyes = null;
  let screenRec = null;

  function screenStep(block, i) {
    const t = el("div", "wo-turn wo-sturn is-writing");
    const head = el("p", "wo-turn-h", `Step ${i + 1}: taking a picture of the screen`);
    const shot = el("img", "wo-shot");
    shot.alt = "The picture of the screen the agent saw";
    shot.hidden = true;
    const seen = el("details", "wo-seen");
    seen.hidden = true;
    const raw = el("pre", "wo-raw");
    t.append(head, shot, seen, raw);
    block.appendChild(t);
    return { t, head, shot, seen, raw };
  }
  function showSeen(view, i, ocr, url, replay) {
    view.shot.src = url; view.shot.hidden = false;
    view.seen.hidden = false;
    const list = [...ocr.icons, ...ocr.items];
    const n = `${list.length} ${list.length === 1 ? "text" : "texts"}`;
    const sum = el("summary", null, ocr.again ? `The screen had not changed: the same ${n} as the last step` : `Florence-2 read ${n} in ${(ocr.ms / 1000).toFixed(1)} s${replay ? " when it was recorded" : ""}`);
    const ol = el("ul", "wo-seen-list");
    // Struck through: the short texts the model is not given.
    for (const [t, x, y, w, h] of list) ol.appendChild(el("li", worth(t) ? null : "is-left", `"${t}" at ${Math.round(x + w / 2)},${Math.round(y + h / 2)}`));
    view.seen.replaceChildren(sum, ol);
    view.head.textContent = `Step ${i + 1}: Qwen3 is choosing an action`;
  }
  function showStep(view, i, t, call, status, text, replay) {
    view.t.classList.remove("is-writing");
    view.head.textContent = `Step ${i + 1}, action written in ${(t.ms / 1000).toFixed(1)} s${replay ? " when it was recorded" : ""}`;
    view.raw.textContent = clean(t.raw);
    const ul = el("ul", "wo-calls");
    const li = el("li", "wo-call is-" + status);
    const top = el("p", "wo-call-h");
    top.append(el("span", "wo-st", status === "done" ? "ran" : status), el("code", null, call ? (call.name ?? "?") + " " + argText(call.arguments ?? {}) : "no action"));
    li.append(top, el("p", "wo-res", text));
    ul.appendChild(li);
    view.t.appendChild(ul);
  }

  // What the agent is told each action changed. It is read from the desktop
  // itself, the way a person sees a window come to the front or a form open.
  function snap() {
    const top = s.open.filter((a) => !minimised.has(a)).at(-1) ?? null;
    const f = layer.querySelector("form");
    return {
      top, viewing: s.viewing, notes: s.notes.length, events: s.events.length,
      icon: desk.querySelector("[data-icon].is-sel")?.dataset.icon ?? null,
      form: f ? [...f.querySelectorAll(".wo-lab > span")].map((x) => x.textContent).join(", ") : null,
      err: f?.querySelector(".wo-form-err")?.textContent ?? null,
      values: f ? [...f.querySelectorAll("input, textarea")].map((x) => x.value).join("|") : "",
    };
  }
  function outcome(a, b) {
    const out = [];
    if (b.notes > a.notes) out.push("saved the note");
    if (b.events > a.events) out.push("added the event");
    if (b.err && b.err !== a.err) out.push(`the form says: ${b.err}`);
    if (b.icon && b.icon !== a.icon) out.push(`selected the icon ${APPS[b.icon]}`);
    if (b.top !== a.top) out.push(b.top ? `the ${APPS[b.top]} window is at the front` : "no window is open");
    if (b.form && b.form !== a.form) out.push(`a form opened with the fields ${b.form}`);
    if (!b.form && a.form && b.notes === a.notes && b.events === a.events) out.push("the form closed");
    if (b.viewing !== a.viewing) out.push(b.viewing ? `${b.viewing} is open` : `${a.viewing} closed`);
    if (b.form && b.form === a.form && b.values !== a.values) out.push("filled the fields");
    return out.join(", ") || "nothing changed";
  }

  /** The centre of a text the agent read, in the screen's own pixels. */
  const centre = (it, W, H) => ({ x: ((it[1] + it[3] / 2) * screen.clientWidth) / W, y: ((it[2] + it[4] / 2) * screen.clientHeight) / H });
  /**
   * Where to click for a text. When the same text is on the screen twice,
   * such as an app's name on its icon and in its window's title, the one on
   * a control wins.
   */
  function spot(items, text, W, H) {
    const all = matches(items, text).map((i) => centre(items[i], W, H));
    const b = screen.getBoundingClientRect();
    const on = (p) => document.elementFromPoint(b.left + p.x, b.top + p.y)?.closest("button, label, input, textarea, [data-key]");
    return all.find((p) => { const c = on(p); return c && !c.dataset.key?.startsWith("title-"); }) ?? all[0];
  }

  /** The field a name on the screen stands for: the one in the same label. */
  function fieldAt(items, name, W, H) {
    const p = spot(items, name, W, H);
    if (!p) return null;
    const b = screen.getBoundingClientRect();
    const hit = document.elementFromPoint(b.left + p.x, b.top + p.y);
    return hit?.closest("input, textarea") ?? hit?.closest("label")?.control ?? null;
  }
  const sameText = (a, b) => a != null && String(a).trim().replace(/\.$/, "").toLowerCase() === String(b).trim().replace(/\.$/, "").toLowerCase();

  /**
   * One request in Screen mode. see(canvas, i) returns what the agent read:
   * {ms, items, W, H, shot}. decide(messages, i, view) returns its answer:
   * {raw, ms, keys}. Returns the steps, for the recording.
   */
  async function carryScreen(request, see, decide, replay, mine) {
    clearFresh();
    const block = requestBlock(request, replay);
    const history = [];
    const steps = [];
    let last = null, stuck = 0, seenBefore = null;
    // A step that changes nothing: no action, a refused one, or one that left the screen as it was.
    const still = () => {
      if (++stuck < MAX_STUCK) return false;
      block.appendChild(el("p", "wo-said", `The agent stopped: ${MAX_STUCK} steps in a row changed nothing.`));
      agent("Idle");
      return true;
    };
    for (let i = 0; i < MAX_STEPS; i++) {
      if (token !== mine) return steps;
      const view = screenStep(block, i);
      agent("Taking a picture");
      const canvas = await shoot(screen);
      agent("Reading the screen");
      // The same picture as last time is not read again.
      const fp = print(canvas);
      const seenNow = !replay && seenBefore?.fp === fp ? { ...seenBefore.seen, ms: 0, again: true } : await see(canvas, i);
      if (!seenNow) { block.appendChild(el("p", "wo-said", "The recording of this request ends here.")); agent("Idle"); return steps; }
      seenBefore = { fp, seen: seenNow };
      if (token !== mine) return steps;
      showSeen(view, i, seenNow, seenNow.shot, replay);
      const all = [...seenNow.icons, ...seenNow.items];
      agent("Choosing an action");
      const messages = [{ role: "system", content: screenSystem(s.today) }, { role: "user", content: screenUser(request, seenNow, history) }];
      const t = await decide(messages, i, view);
      if (token !== mine) return steps;
      const step = { shot: seenNow.shot, W: seenNow.W, H: seenNow.H, ocr: { ms: seenNow.ms, icons: seenNow.icons, items: seenNow.items, front: seenNow.front, others: seenNow.others, ...(seenNow.again ? { again: true } : {}) }, raw: clean(t.raw), ms: t.ms };
      steps.push(step);
      const { calls } = parse(t.raw);
      const call = calls[0]?.call ?? null;
      // A replay shows what each step did when it was recorded, and goes on
      // or stops as the recorded run did. The cursor and the windows still
      // move on this screen, which can differ a little from that one.
      const was = replay ? t.out ?? null : null;
      const showAction = (view, i, t, call, status, text, replay) => { const o = was ?? { status, text }; step.out = { status: o.status, text: o.text }; showStep(view, i, t, call, o.status, o.text, replay); };
      if (!calls.length) { showAction(view, i, t, null, "none", "No action in this answer.", replay); history.push("wrote no action"); last = null; if (still()) return steps; continue; }
      if (!call) { showAction(view, i, t, null, "refused", "The action is not valid JSON.", replay); history.push("refused: not valid JSON"); last = null; if (still()) return steps; continue; }
      let reason = checkAction(call, all);
      const same = JSON.stringify([call.name, call.arguments ?? {}]);
      if (!reason && last?.same === same && last.changed === "nothing changed") reason = "The same action changed nothing the last time.";
      if (!reason && call.name === "fill" && Object.entries(call.arguments.fields).every(([k, v]) => sameText(fieldAt(all, k, seenNow.W, seenNow.H)?.value, v))) reason = "The fields already hold this text. The form is sent by its button.";
      if (was) reason = was.status === "refused" ? was.text : null;
      if (reason) { showAction(view, i, t, call, "refused", reason, replay); history.push(`${describe(call)}: refused, ${reason}`); last = null; if (still()) return steps; continue; }
      const extra = calls.length > 1 ? " Only the first action ran." : "";
      if (call.name === "done") {
        showAction(view, i, t, call, "done", "The agent stopped." + extra, replay);
        if (call.arguments?.answer) block.appendChild(el("p", "wo-said", clean(call.arguments.answer)));
        agent("Idle");
        return steps;
      }
      const before = snap();
      const keys = t.keys ? [...t.keys] : null;
      step.keys = [];
      // A recorded click goes to what it landed on when it was recorded: the
      // same control, the same window or the bare desktop, wherever that is
      // on this screen. The screen of the recording had another size.
      const press = async (p, times = 1) => {
        const k = keys?.shift();
        let on = null;
        if (k === "desk") on = desk.querySelector("[data-windows]");
        else if (k?.startsWith("win:")) on = wins.get(k.slice(4))?.querySelector(".wo-title-name") ?? null;
        else if (k) on = screen.querySelector(`[data-key="${CSS.escape(k)}"]`);
        if (on && !on.getClientRects().length) on = null;
        if (on && k !== "desk") p = theHand.centreOf(on);
        const target = keys && k === null ? (await theHand.moveTo(Math.round(p.x), Math.round(p.y)), null) : await theHand.clickAt(Math.round(p.x), Math.round(p.y), times, on);
        const win = target?.closest("[data-win]")?.dataset.win;
        const field = target?.closest("input, textarea") ?? target?.closest("label")?.control;
        step.keys.push(field?.dataset.key ?? target?.closest("[data-key]")?.dataset.key ?? (win ? "win:" + win : target ? "desk" : null));
        return target;
      };
      let result = "";
      if (call.name === "click" || call.name === "double_click") {
        const p = spot(all, call.arguments.text, seenNow.W, seenNow.H);
        const target = await press(p, call.name === "double_click" ? 2 : 1);
        const what = target?.closest("label")?.textContent.trim() || target?.closest("button")?.getAttribute("aria-label") || target?.closest("button")?.textContent.trim();
        const verb = call.name === "double_click" ? "Double-clicked" : "Clicked";
        result = target ? (what ? `${verb} ${what}.` : `${verb}, on nothing that reacts.`) : `${verb} outside the desktop.`;
      } else if (call.name === "fill") {
        const done = [];
        for (const [name, value] of Object.entries(call.arguments.fields)) {
          const target = await press(spot(all, name, seenNow.W, seenNow.H));
          if (target && focusedField(screen)) { await theHand.type(value); done.push(name); }
        }
        result = done.length ? `Typed into ${done.join(", ")}.` : "No field took the text.";
      } else {
        const r = theHand.press(call.arguments.key);
        result = `Pressed ${call.arguments.key}: ${r}.`;
      }
      await sleep(reduce ? 0 : 300);
      const changed = was?.changed ?? outcome(before, snap());
      showAction(view, i, t, call, "done", `${result} ${changed[0].toUpperCase() + changed.slice(1)}.${extra}`, replay);
      step.out.changed = changed;
      history.push(`${describe(call)}: ${changed}`);
      last = { same, changed };
      if (changed !== "nothing changed") stuck = 0;
      else if (still()) return steps;
    }
    agent("Idle");
    const end = el("p", "wo-said", `The agent used all ${MAX_STEPS} steps it gets for one request.`);
    block.appendChild(end);
    return steps;
  }

  async function replayScreen() {
    const mine = ++token;
    mode = "replay";
    log.textContent = "";
    if (!screenRec) {
      onStatus?.("Loading the recorded Screen run.", false, "loading");
      try { screenRec = await (await fetch("/experiments/web-os/screen-replay.json")).json(); }
      catch { screenRec = { runs: [] }; }
      if (token !== mine) return;
    }
    if (!screenRec.runs?.length) {
      log.appendChild(el("li", "wo-log-empty", "There is no recorded Screen run to replay. Run the models live to see the agent work the screen."));
      onStatus?.("There is no recorded Screen run to replay.", "missing");
      return;
    }
    s = freshDesktop(screenRec.today);
    resetScreen();
    draw();
    for (let r = 0; r < screenRec.runs.length; r++) {
      const run = screenRec.runs[r];
      if (token !== mine) return;
      onStatus?.(`Request ${r + 1} of ${screenRec.runs.length}. The models are not running on your device.`);
      await typeInto(run.request, mine);
      await sleep(400);
      const wait = async (ms) => { const t0 = performance.now(), w = reduce ? 0 : Math.min(ms, REPLAY_WAIT); while (performance.now() - t0 < w && token === mine) await sleep(40); };
      await carryScreen(run.request, async (canvas, i) => {
        const st = run.steps[i];
        if (!st) return null;
        await wait(st.ocr.ms);
        return { ...st.ocr, W: st.W, H: st.H, shot: st.shot };
      }, async (messages, i, view) => {
        const st = run.steps[i];
        const t0 = performance.now(), w = reduce ? 0 : Math.min(st.ms, REPLAY_WAIT);
        while (performance.now() - t0 < w && token === mine) { view.raw.textContent = st.raw.slice(0, Math.round((st.raw.length * (performance.now() - t0)) / w)); await sleep(40); }
        return st;
      }, true, mine);
      if (token !== mine) return;
      await sleep(reduce ? 0 : 1600);
    }
    if (token === mine) onStatus?.("The run has ended.", true);
  }

  // The agent reads two parts of the picture, not all of it: the names on
  // the desktop, and the window at the front. The page knows where its
  // windows are, as a desktop does.
  const liveSee = (m) => async (canvas) => {
    const sb = screen.getBoundingClientRect();
    const rel = (e) => { const r = e.getBoundingClientRect(); return { x: Math.max(0, r.left - sb.left), y: Math.max(0, r.top - sb.top), w: Math.min(r.width, canvas.width), h: Math.min(r.height, canvas.height) }; };
    const meets = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const shown = s.open.filter((a) => !minimised.has(a));
    const top = shown.at(-1) ?? null;
    const iconsBox = rel(desk.querySelector(".wo-icons"));
    let ms = 0;
    const read = async (r, max) => {
      const o = await m.read(crop(canvas, r), max);
      ms += o.ms;
      return o.items.map(([t, x, y, w, h]) => [t, x + Math.round(r.x), y + Math.round(r.y), w, h]);
    };
    const covered = shown.some((a) => meets(iconsBox, rel(wins.get(a))));
    const icons = covered ? [] : await read(iconsBox, 64);
    // Florence-2 reads from the top: the cap keeps the title, the buttons and
    // the forms, and cuts the long run of a month's day numbers.
    const items = top ? await read(rel(wins.get(top)), 160) : [];
    return { ms, icons, items, front: top ? APPS[top] : null, others: shown.slice(0, -1).reverse().map((a) => APPS[a]), W: canvas.width, H: canvas.height, shot: thumb(canvas) };
  };
  // One action is short: a longer answer is cut, and is refused if it holds no whole action.
  const liveDecide = (m) => (messages, i, view) => m.ask(messages, (x) => { view.raw.textContent = clean(x); }, chatActions(), 72);

  // -------------------------------------------------------------------------
  // Live
  // -------------------------------------------------------------------------

  let model = null;
  let busy = false;
  async function live(m, e) {
    if (e) eyes = e;
    ++token;
    mode = "starting";
    s = freshDesktop(isoDay(new Date()));
    resetScreen();
    draw();
    agent("Reading the tools");
    if (agentMode === "screen") await m.warm?.(screenSystem(s.today), chatActions());
    else await m.warm?.(systemPrompt(s.today, false), chatTools(toolsFor(s)));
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
      if (agentMode === "screen") {
        if (!eyes) throw new Error("Screen mode needs the screen reading model.");
        agent("Reading the actions");
        await model.warm?.(screenSystem(s.today), chatActions());
        await carryScreen(request.trim(), liveSee(eyes), liveDecide(model), false, mine);
      } else {
        await model.warm?.(systemPrompt(s.today, s.open.includes("video")), chatTools(toolsFor(s)));
        await carry(request.trim(), (messages, i, view, tools) => model.ask(messages, (text) => { view.raw.textContent = clean(text); }, tools), false, mine);
      }
    } finally { busy = false; agent("Idle"); }
  }

  draw();
  if (recorded.runs?.length) replay();
  else {
    log.appendChild(el("li", "wo-log-empty", "There is no recorded run to replay. Run the model live to see its tool calls here."));
    onStatus?.("There is no recorded run to replay.", "missing");
  }

  return {
    live, ask,
    /** The picture the screen agent gets, as a data URL, for the tests. */
    snapshot: async () => (await shoot(screen)).toDataURL("image/png"),
    /** Stops a replay and leaves a fresh desktop for a person, for the tests. */
    stop() { ++token; mode = "idle"; s = freshDesktop(s.today); resetScreen(); draw(); log.textContent = ""; input.value = ""; },
    replay: () => (agentMode === "screen" ? replayScreen() : replay()),
    /** "tools" or "screen". Outside live mode, switching plays that mode's recorded run. */
    setMode(m) {
      agentMode = m;
      root.dataset.agentMode = m;
      if (mode !== "live" && mode !== "starting") (m === "screen" ? replayScreen() : replay());
    },
    get agentMode() { return agentMode; },
    setEyes(e) { eyes = e; },
    get hasEyes() { return !!eyes; },
    // For scripts/train/web-os-record.cjs: Screen mode, both models.
    async recordScreen(m, e, requests, today) {
      ++token;
      mode = "record";
      agentMode = "screen";
      s = freshDesktop(today);
      resetScreen();
      draw();
      await m.warm?.(screenSystem(today), chatActions());
      log.textContent = "";
      const runs = [];
      for (const request of requests) {
        const steps = await carryScreen(request, liveSee(e), liveDecide(m), false, token);
        runs.push({ request, steps });
      }
      return { today, runs };
    },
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
      await m.warm?.(systemPrompt(today, false), chatTools(toolsFor(s)));
      log.textContent = "";
      const runs = [];
      for (const request of requests) {
        const turns = [];
        await m.warm?.(systemPrompt(today, s.open.includes("video")), chatTools(toolsFor(s)));
        await carry(request, async (messages, i, view, tools) => { const t = await m.ask(messages, (x) => { view.raw.textContent = clean(x); }, tools); turns.push({ raw: clean(t.raw), ms: t.ms }); return t; }, false, token);
        runs.push({ request, turns });
      }
      return { today, runs };
    },
  };
}
