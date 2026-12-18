// Web OS: the video editor's window
// =================================
//
// The preview, the buttons and the timeline, for a person with a mouse or a
// finger. Every change a person makes goes through the same checked edits
// as the model's tools (web-os-video.js): a clip dropped on another one
// goes back where it was, and the editor says why.

import { SCENES, SCENE_NAMES, MIN_LEN, cutEnd, findClip, setEdges, setTitle, frameAt, drawScene, drawCut } from "./web-os-video.js";

const r1 = (x) => Math.round(x * 10) / 10;
const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

/**
 * h: the page's helpers. state() gives the desktop's state, redraw() draws
 * the desktop again, tool(name, args) checks and runs a tool call the way a
 * person's form does and returns the reason it was refused or failed, or
 * null. el, button, field and form build the controls.
 */
export function makeEditor(h) {
  const { el, button, field, form } = h;
  let t = 0; // the playhead, in seconds
  let playing = false, raf = 0, last = 0, playN = 0;
  let sel = null; // the selected clip's name
  let picking = false, draft = null, err = null;
  let root = null; // the editor's element in the window, once drawn

  const v = () => h.state().video;
  const say = (why) => { err = why; h.redraw(); };
  function act(fn) { const why = fn(); err = why || null; h.redraw(); return !why; }

  // ---- playing -----------------------------------------------------------
  function paint() {
    if (!root?.isConnected) return;
    const c = root.querySelector(".wo-ed-prev");
    drawCut(c.getContext("2d"), v(), t, c.width, c.height);
    const end = cutEnd(v());
    root.querySelector(".wo-ed-time").textContent = `${clock(t)} / ${clock(end)}`;
    const head = root.querySelector(".wo-tl-head");
    if (head) head.style.transform = `translateX(${t * pps()}px)`;
  }
  function start(from) {
    const end = cutEnd(v());
    if (from != null) t = from;
    if (t >= end - 0.05) t = 0;
    playing = true; last = performance.now();
    cancelAnimationFrame(raf);
    const frame = (now) => {
      t = Math.min(end, t + (now - last) / 1000); last = now;
      paint();
      if (t >= end) { playing = false; setPlayButton(); return; }
      if (playing) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    setPlayButton();
  }
  function stop() { playing = false; cancelAnimationFrame(raf); setPlayButton(); }
  function setPlayButton() {
    const b = root?.querySelector('[data-key="video-play"]');
    if (!b) return;
    b.querySelector("span").textContent = playing ? "Pause" : "Play";
    b.querySelector("svg").innerHTML = playing ? '<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>' : '<path d="M7 5l12 7-12 7z"/>';
    b.setAttribute("aria-pressed", String(playing));
  }

  // ---- the timeline's scale ----------------------------------------------
  let width = 560;
  const span = () => Math.max(20, Math.ceil(cutEnd(v()) + 6));
  const pps = () => Math.max(12, (width - 24) / span());

  /** Where a dragged edge lands: a tenth of a second, or the edge of another clip, 0, or the playhead when it is close. */
  function snap(x, self) {
    const near = 6 / pps();
    const marks = [0, t, ...v().clips.filter((c) => c.name !== self).flatMap((c) => [c.at, c.at + c.len])];
    for (const m of marks) if (Math.abs(x - m) < near) return r1(m);
    return r1(x);
  }

  /** A drag on the timeline. onMove(dx in seconds), onDone(dx) when let go, onTap when it did not move. */
  function dragging(e, onMove, onDone, onTap) {
    if (e.button > 0) return;
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX, target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    let moved = false, frame = 0, dx = 0;
    const move = (m) => {
      dx = (m.clientX - x0) / pps();
      if (!moved && Math.abs(m.clientX - x0) < 4) return;
      moved = true;
      frame ||= requestAnimationFrame(() => { frame = 0; onMove(dx); });
    };
    const up = () => {
      target.removeEventListener("pointermove", move); target.removeEventListener("pointerup", up); target.removeEventListener("pointercancel", up);
      cancelAnimationFrame(frame);
      if (moved) onDone(dx); else onTap?.();
    };
    target.addEventListener("pointermove", move); target.addEventListener("pointerup", up); target.addEventListener("pointercancel", up);
  }

  function thumb(scene, at, w = 48, hh = 27) {
    const c = el("canvas", "wo-clip-th");
    c.width = w * 2; c.height = hh * 2;
    drawScene(c.getContext("2d"), scene, at, c.width, c.height);
    return c;
  }

  /** The clip's frames side by side, across its block: what it shows from its start to its end. */
  function strip(c, px) {
    const cv = el("canvas", "wo-clip-strip");
    const hh = 46, fw = 82;
    cv.width = Math.max(2, Math.round(px * 2)); cv.height = hh * 2;
    const ctx = cv.getContext("2d");
    const n = Math.max(1, Math.ceil(cv.width / fw));
    for (let i = 0; i < n; i++) {
      ctx.save(); ctx.translate(i * fw, 0);
      ctx.beginPath(); ctx.rect(0, 0, fw - 2, cv.height); ctx.clip();
      drawScene(ctx, c.scene, c.from + (c.len * (i + 0.5)) / n, fw - 2, cv.height);
      ctx.restore();
    }
    return cv;
  }

  // ---- drawing the window ------------------------------------------------
  function render(win) {
    width = win?.clientWidth || width;
    const V = v();
    const end = cutEnd(V);
    if (t > end) t = end;
    // A play asked for by the model starts once the window is drawn.
    const asked = V.play && V.play.n !== playN ? V.play : null;
    if (V.play) playN = V.play.n;

    root = el("div", "wo-ed");
    const view = el("div", "wo-ed-view");
    const prev = el("canvas", "wo-ed-prev");
    prev.width = 640; prev.height = 360;
    prev.dataset.key = "video-preview";
    prev.setAttribute("aria-label", "Preview of the video");
    drawCut(prev.getContext("2d"), V, t, prev.width, prev.height);
    view.appendChild(prev);

    const bar = el("div", "wo-ed-bar");
    const pb = el("button", "wo-btn wo-ed-play");
    pb.type = "button"; pb.dataset.key = "video-play";
    pb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"></svg><span></span>';
    pb.addEventListener("click", () => (playing ? stop() : start()));
    const time = el("span", "wo-ed-time", `${clock(t)} / ${clock(end)}`);
    const tools = el("span", "wo-ed-tools");
    tools.append(
      button("Split", "video-split", splitHere),
      button("Add clip", "video-add", () => { picking = !picking; draft = null; err = null; h.redraw(); }, "wo-btn" + (picking ? " is-on" : "")),
      button("Add title", "video-title", () => { draft = draft ? null : { text: "", start: String(r1(t)), end: String(r1(Math.min(t + 3, 60))) }; picking = false; err = null; h.redraw(); h.focusKey("video-title-text"); }, "wo-btn" + (draft ? " is-on" : "")),
    );
    bar.append(pb, time, tools);
    root.append(view, bar);

    if (picking) {
      const pick = el("div", "wo-ed-pick");
      for (const name of SCENE_NAMES) {
        const b = el("button", "wo-ed-scene");
        b.type = "button"; b.dataset.key = "video-add-" + name;
        b.append(thumb(name, 1.5, 56, 32), el("span", null, name), el("small", null, `${SCENES[name].len} s`));
        b.addEventListener("click", () => { picking = false; act(() => h.tool("add_clip", { clip: name })); });
        pick.appendChild(b);
      }
      root.appendChild(pick);
    }
    if (draft) {
      const d = draft;
      root.appendChild(form("video-title-form", [
        field("video-title-text", d.text, "Text", "", (x) => (d.text = x)),
        field("video-title-start", d.start, "Start", "seconds", (x) => (d.start = x)),
        field("video-title-end", d.end, "End", "seconds", (x) => (d.end = x)),
      ], "Add", "video-title-save", "video-title-cancel", null, () => {
        const why = h.tool("add_title", { text: d.text.trim(), start: Number(d.start), end: Number(d.end) });
        if (why) return say(why);
        draft = null; err = null; h.redraw();
      }, () => { draft = null; err = null; h.redraw(); }));
    }
    if (err) root.appendChild(el("p", "wo-form-err wo-ed-err", err));

    root.appendChild(timeline(V));
    if (asked) setTimeout(() => start(asked.from), 0);
    else if (playing) setTimeout(() => { setPlayButton(); paint(); }, 0);
    setPlayButton();
    return root;
  }

  function timeline(V) {
    const k = pps(), total = span();
    const box = el("div", "wo-tl");
    const inner = el("div", "wo-tl-in");
    inner.style.width = total * k + "px";
    const ruler = el("div", "wo-tl-ruler");
    const every = k < 18 ? 5 : 2;
    for (let s = 0; s <= total; s++) {
      const tick = el("i", s % every === 0 ? "is-major" : null);
      tick.style.left = s * k + "px";
      ruler.appendChild(tick);
      if (s % every === 0) { const lab = el("span", "wo-tl-lab", s + " s"); lab.style.left = s * k + "px"; ruler.appendChild(lab); }
    }
    // Clicking or dragging on the ruler moves the playhead.
    ruler.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      const r = inner.getBoundingClientRect();
      const seek = (x) => { if (playing) stop(); t = r1(Math.max(0, Math.min(cutEnd(v()), (x - r.left) / k))); paint(); };
      seek(e.clientX);
      ruler.setPointerCapture(e.pointerId);
      const mv = (m) => seek(m.clientX);
      const up = () => { ruler.removeEventListener("pointermove", mv); ruler.removeEventListener("pointerup", up); ruler.removeEventListener("pointercancel", up); };
      ruler.addEventListener("pointermove", mv); ruler.addEventListener("pointerup", up); ruler.addEventListener("pointercancel", up);
    });

    const vt = el("div", "wo-tl-track is-video");
    vt.setAttribute("aria-label", "Clips");
    for (const c of V.clips) vt.appendChild(clipBlock(c, k));
    const tt = el("div", "wo-tl-track is-titles");
    tt.setAttribute("aria-label", "Titles");
    if (!V.titles.length) tt.appendChild(el("span", "wo-tl-empty", "Titles appear here"));
    for (const x of V.titles) tt.appendChild(titleBlock(x, k));
    const head = el("div", "wo-tl-head");
    head.style.transform = `translateX(${t * k}px)`;
    inner.append(ruler, vt, tt, head);
    box.appendChild(inner);
    return box;
  }

  function clipBlock(c, k) {
    const b = el("div", "wo-clip" + (c.name === sel ? " is-sel" : "") + (c.fresh ? " is-new" : "") + (c.len * k < 90 ? " is-narrow" : ""));
    b.dataset.key = "clip-" + c.name;
    b.tabIndex = 0;
    b.setAttribute("role", "button");
    b.setAttribute("aria-label", `${c.name}, ${r1(c.at)} to ${r1(c.at + c.len)} seconds`);
    b.style.left = c.at * k + "px"; b.style.width = c.len * k + "px";
    b.append(strip(c, c.len * k), el("b", null, c.name), el("small", null, `${r1(c.len)} s`));
    const hl = el("span", "wo-clip-h is-l"), hr = el("span", "wo-clip-h is-r");
    hl.setAttribute("aria-hidden", "true"); hr.setAttribute("aria-hidden", "true");
    b.append(hl, hr);
    const cap = SCENES[c.scene].len;
    b.addEventListener("pointerdown", (e) => dragging(e,
      (dx) => { b.classList.add("is-moving"); b.style.transform = `translateX(${(snap(c.at + dx, c.name) - c.at) * k}px)`; },
      (dx) => { b.style.transform = ""; act(() => h.tool("move_clip", { name: c.name, at: snap(c.at + dx, c.name) })); },
      () => { sel = c.name; h.redraw(); }));
    // Trimming: the left handle moves the start, the right one the end, out to what the scene holds.
    // An edge stops where the scene ends, and at the shortest a clip can be.
    const edges = (left, dx) => left
      ? [Math.max(c.at - c.from, Math.min(snap(c.at + dx, c.name), c.at + c.len - MIN_LEN)), c.at + c.len]
      : [c.at, Math.min(c.at - c.from + cap, Math.max(snap(c.at + c.len + dx, c.name), c.at + MIN_LEN))];
    const edge = (left) => (e) => dragging(e,
      (dx) => { const [s0, e0] = edges(left, dx); b.style.left = s0 * k + "px"; b.style.width = (e0 - s0) * k + "px"; },
      (dx) => { const [s0, e0] = edges(left, dx); act(() => { const out = setEdges(v(), c.name, s0, e0); return out.ok ? null : out.error; }); });
    hl.addEventListener("pointerdown", edge(true));
    hr.addEventListener("pointerdown", edge(false));
    b.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); sel = c.name; act(() => h.tool("move_clip", { name: c.name, at: r1(Math.max(0, c.at + (e.key === "ArrowLeft" ? -0.5 : 0.5))) })); h.focusKey("clip-" + c.name); }
    });
    return b;
  }

  function titleBlock(x, k) {
    const b = el("div", "wo-tblock" + (x.fresh ? " is-new" : ""));
    b.dataset.key = "title-block-" + x.text;
    b.style.left = x.start * k + "px"; b.style.width = (x.end - x.start) * k + "px";
    b.append(el("span", null, x.text));
    const hl = el("span", "wo-clip-h is-l"), hr = el("span", "wo-clip-h is-r");
    b.append(hl, hr);
    const commit = (s0, e0) => act(() => { const out = setTitle(v(), x, s0, e0); return out.ok ? null : out.error; });
    b.addEventListener("pointerdown", (e) => dragging(e,
      (dx) => { b.style.transform = `translateX(${(r1(Math.max(0, x.start + dx)) - x.start) * k}px)`; },
      (dx) => { b.style.transform = ""; const d = r1(Math.max(-x.start, dx)); commit(x.start + d, x.end + d); }));
    hl.addEventListener("pointerdown", (e) => dragging(e,
      (dx) => { const s0 = Math.min(x.end - MIN_LEN, Math.max(0, x.start + dx)); b.style.left = s0 * k + "px"; b.style.width = (x.end - s0) * k + "px"; },
      (dx) => commit(Math.min(x.end - MIN_LEN, Math.max(0, x.start + dx)), x.end)));
    hr.addEventListener("pointerdown", (e) => dragging(e,
      (dx) => { const e0 = Math.max(x.start + MIN_LEN, x.end + dx); b.style.width = (e0 - x.start) * k + "px"; },
      (dx) => commit(x.start, Math.max(x.start + MIN_LEN, x.end + dx))));
    return b;
  }

  /** Splits the selected clip at the playhead, or the clip under the playhead. */
  function splitHere() {
    const V = v();
    let c = sel && findClip(V, sel);
    if (!c || t <= c.at || t >= c.at + c.len) c = frameAt(V, t)?.clip;
    if (!c) return say("Put the playhead over a clip to split it.");
    act(() => h.tool("split_clip", { name: c.name, at: r1(t) }));
  }

  return {
    render,
    reset() { stop(); t = 0; sel = null; picking = false; draft = null; err = null; playN = 0; },
    /** For the tests. */
    get time() { return t; },
    get playing() { return playing; },
  };
}
