// Web OS: the video editor
// ========================
//
// The fourth app. A cut is a row of clips on a timeline, with titles over
// stretches of it. The clips are drawn by code, from a seed, so there is no
// footage to download: each one is a short scene with its own shapes,
// colours and motion, and a name a person and the model can use.
//
// The edits below are plain data changes with their own checks. The tools
// (web-os-tools.js) and a person's drags in the editor both go through them,
// so a clip can never overlap another or run past what its scene holds,
// whoever asked.
//
// Times are in seconds from the start of the cut, to a tenth of a second.

/** The scenes, with how many seconds of each there are. */
export const SCENES = {
  sunrise: { len: 6 },
  waves: { len: 8 },
  "city lights": { len: 7 },
  forest: { len: 6 },
  rain: { len: 5 },
  stars: { len: 8 },
};
export const SCENE_NAMES = Object.keys(SCENES);
/** The longest a cut can be. */
export const MAX_CUT = 60;
/** The shortest a clip or a title can be. */
export const MIN_LEN = 0.5;
const TITLE_MAX = 60;

const r1 = (x) => Math.round(x * 10) / 10;
const fmt = (x) => `${r1(x)} s`;

/** The cut a fresh desktop starts with. */
export function freshVideo() {
  return {
    clips: [
      { name: "sunrise", scene: "sunrise", at: 0, from: 0, len: 6 },
      { name: "waves", scene: "waves", at: 6, from: 0, len: 8 },
    ],
    titles: [],
    play: null,
  };
}

/** How long the cut is: where its last clip or title ends. */
export const cutEnd = (v) => r1(Math.max(0, ...v.clips.map((c) => c.at + c.len), ...v.titles.map((t) => t.end)));

export const findClip = (v, name) => v.clips.find((c) => c.name.toLowerCase() === String(name).trim().toLowerCase());
export const findTitle = (v, text) => v.titles.find((t) => t.text.toLowerCase() === String(text).trim().toLowerCase());

function freeName(v, scene) {
  if (!v.clips.some((c) => c.name === scene)) return scene;
  for (let n = 2; ; n++) if (!v.clips.some((c) => c.name === `${scene} ${n}`)) return `${scene} ${n}`;
}

/** The clip a stretch would overlap, other than the one being changed. */
function clash(v, start, end, self) {
  return v.clips.find((c) => c !== self && start < c.at + c.len - 1e-6 && c.at < end - 1e-6);
}

function place(v, start, end, self) {
  if (start < 0) return "A clip cannot start before 0 s.";
  if (end > MAX_CUT) return `The cut can be at most ${MAX_CUT} s long.`;
  const other = clash(v, start, end, self);
  if (other) return `It would overlap ${other.name}, from ${fmt(other.at)} to ${fmt(other.at + other.len)}.`;
  return null;
}

const ok = (result) => ({ ok: true, result });
const no = (error) => ({ ok: false, error });
const clipText = (c) => `${c.name}, from ${fmt(c.at)} to ${fmt(c.at + c.len)}`;

/** Puts a scene on the timeline at a time, or after the last clip. */
export function addClip(v, scene, at) {
  const s = SCENES[scene];
  if (!s) return no(`There is no clip named ${scene}.`);
  const start = r1(at ?? Math.max(0, ...v.clips.map((c) => c.at + c.len)));
  const why = place(v, start, start + s.len, null);
  if (why) return no(why);
  const c = { name: freeName(v, scene), scene, at: start, from: 0, len: s.len, fresh: true };
  v.clips.push(c);
  return ok(`Added ${clipText(c)}.`);
}

/** Moves a clip so it starts at a time. */
export function moveClip(v, name, at) {
  const c = findClip(v, name);
  if (!c) return no(`There is no clip named ${name} on the timeline.`);
  const start = r1(at);
  const why = place(v, start, start + c.len, c);
  if (why) return no(why);
  c.at = start; c.fresh = true;
  return ok(`Moved ${clipText(c)}.`);
}

/**
 * Sets where a clip starts and ends on the timeline, keeping what is shown
 * at each moment: its edges move over the scene, they never slide it. An
 * edge can go out as far as the scene has seconds.
 */
export function setEdges(v, name, start, end) {
  const c = findClip(v, name);
  if (!c) return no(`There is no clip named ${name} on the timeline.`);
  start = r1(start); end = r1(end);
  const sceneStart = c.at - c.from, sceneEnd = sceneStart + SCENES[c.scene].len;
  if (end - start < MIN_LEN) return no(`A clip must be at least ${MIN_LEN} s long.`);
  if (start < sceneStart - 1e-6) return no(`${c.name} has nothing before ${fmt(sceneStart)}.`);
  if (end > sceneEnd + 1e-6) return no(`${c.name} has nothing after ${fmt(sceneEnd)}.`);
  const why = place(v, start, end, c);
  if (why) return no(why);
  c.from = r1(c.from + (start - c.at)); c.at = start; c.len = r1(end - start); c.fresh = true;
  return ok(`Trimmed ${clipText(c)}.`);
}

/** Cuts seconds off the start and the end of a clip. */
export function trimClip(v, name, cutStart = 0, cutEnd = 0) {
  const c = findClip(v, name);
  if (!c) return no(`There is no clip named ${name} on the timeline.`);
  if (!cutStart && !cutEnd) return no("Say how many seconds to cut from the start or the end.");
  return setEdges(v, name, c.at + cutStart, c.at + c.len - cutEnd);
}

/** Splits a clip in two at a time on the timeline. The second part gets a name of its own. */
export function splitClip(v, name, at) {
  const c = findClip(v, name);
  if (!c) return no(`There is no clip named ${name} on the timeline.`);
  at = r1(at);
  if (at < c.at + MIN_LEN - 1e-6 || at > c.at + c.len - MIN_LEN + 1e-6) return no(`${c.name} runs from ${fmt(c.at)} to ${fmt(c.at + c.len)}: a split must be at least ${MIN_LEN} s inside it.`);
  const b = { name: freeName(v, c.scene), scene: c.scene, at, from: r1(c.from + (at - c.at)), len: r1(c.at + c.len - at), fresh: true };
  c.len = r1(at - c.at); c.fresh = true;
  v.clips.push(b);
  return ok(`Split ${c.name} at ${fmt(at)}: ${clipText(c)}, and ${clipText(b)}.`);
}

function titleSpan(start, end) {
  if (start < 0) return "A title cannot start before 0 s.";
  if (end > MAX_CUT) return `The cut can be at most ${MAX_CUT} s long.`;
  if (end - start < MIN_LEN) return `A title must show for at least ${MIN_LEN} s, so its end must come after its start.`;
  return null;
}

/** Shows a text over the cut from one time to another. */
export function addTitle(v, text, start, end) {
  text = String(text).trim();
  if (!text) return no("The title has no text.");
  if (text.length > TITLE_MAX) return no(`A title can be at most ${TITLE_MAX} characters.`);
  start = r1(start); end = r1(end);
  const why = titleSpan(start, end);
  if (why) return no(why);
  const t = { text, start, end, fresh: true };
  v.titles.push(t);
  return ok(`Added the title "${text}", from ${fmt(start)} to ${fmt(end)}.`);
}

/** Moves a title's start and end, for a person's drags. */
export function setTitle(v, t, start, end) {
  start = r1(start); end = r1(end);
  const why = titleSpan(start, end);
  if (why) return no(why);
  t.start = start; t.end = end; t.fresh = true;
  return ok(`The title "${t.text}" shows from ${fmt(start)} to ${fmt(end)}.`);
}

/** Asks the editor to play the cut from a time. */
export function play(v, from = 0) {
  const end = cutEnd(v);
  from = r1(from);
  if (!v.clips.length) return no("The timeline has no clips to play.");
  if (from < 0 || from >= end) return no(`The cut runs from 0 s to ${fmt(end)}.`);
  v.play = { from, n: (v.play?.n ?? 0) + 1 };
  return ok(`Playing the cut from ${fmt(from)}. It is ${fmt(end)} long.`);
}

/** What is on the timeline, in order. */
export function listTimeline(v) {
  const clips = [...v.clips].sort((a, b) => a.at - b.at).map(clipText);
  const titles = [...v.titles].sort((a, b) => a.start - b.start).map((t) => `title "${t.text}", from ${fmt(t.start)} to ${fmt(t.end)}`);
  return [...clips, ...titles];
}

/** The clip showing at a time, and how far into its scene that is. */
export function frameAt(v, t) {
  const c = v.clips.find((x) => t >= x.at && t < x.at + x.len);
  return c ? { clip: c, local: c.from + (t - c.at) } : null;
}

// ---------------------------------------------------------------------------
// Drawing the scenes
// ---------------------------------------------------------------------------

/** A small seeded random generator, so a scene looks the same every time. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const cache = new Map();
function points(key, n, seed) {
  if (!cache.has(key)) { const r = seeded(seed); cache.set(key, Array.from({ length: n }, () => [r(), r(), r()])); }
  return cache.get(key);
}

/** Draws a scene at a moment t (seconds into it) on a canvas of w by h. */
export function drawScene(ctx, scene, t, w, h) {
  ctx.save();
  const g = (stops, x0 = 0, y0 = 0, x1 = 0, y1 = h) => { const gr = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
  if (scene === "sunrise") {
    const k = Math.min(1, t / SCENES.sunrise.len);
    ctx.fillStyle = g([[0, `hsl(${215 - 25 * k} 45% ${18 + 30 * k}%)`], [0.7, `hsl(${25 + 10 * k} 75% ${45 + 15 * k}%)`], [1, `hsl(40 80% ${55 + 10 * k}%)`]]);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "hsl(45 95% 70%)";
    ctx.beginPath(); ctx.arc(w * 0.62, h * (0.95 - 0.45 * k), h * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "hsl(220 30% 14%)";
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 12) ctx.lineTo(x, h * (0.78 + 0.06 * Math.sin(x / w * 7 + 1.3)));
    ctx.lineTo(w, h); ctx.fill();
  } else if (scene === "waves") {
    ctx.fillStyle = g([[0, "hsl(195 55% 70%)"], [0.45, "hsl(195 50% 85%)"], [0.46, "hsl(200 60% 42%)"], [1, "hsl(210 65% 22%)"]]);
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const y0 = h * (0.5 + i * 0.09);
      ctx.strokeStyle = `hsl(190 70% ${80 - i * 6}% / ${0.75 - i * 0.08})`;
      ctx.lineWidth = Math.max(1, h * 0.012);
      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) ctx.lineTo(x, y0 + Math.sin(x / w * (8 + i * 2) - t * (1.4 + i * 0.3)) * h * 0.02 * (1 + i * 0.4));
      ctx.stroke();
    }
  } else if (scene === "city lights") {
    ctx.fillStyle = g([[0, "hsl(250 40% 10%)"], [1, "hsl(265 35% 22%)"]]);
    ctx.fillRect(0, 0, w, h);
    const blocks = points("city", 14, 7);
    blocks.forEach(([a, b], i) => {
      const bw = w / 14, x = i * bw, bh = h * (0.3 + 0.5 * a);
      ctx.fillStyle = `hsl(250 25% ${8 + 6 * b}%)`;
      ctx.fillRect(x, h - bh, bw - 2, bh);
      for (let row = 0; row < bh / (h * 0.06) - 1; row++) for (let col = 0; col < 3; col++) {
        const on = Math.sin(i * 12.9 + row * 7.3 + col * 3.1 + Math.floor(t * 2 + a * 5) * 1.7) > 0.25;
        if (!on) continue;
        ctx.fillStyle = `hsl(${40 + 20 * b} 90% ${60 + 15 * a}%)`;
        ctx.fillRect(x + bw * (0.15 + col * 0.27), h - bh + h * 0.03 + row * h * 0.06, bw * 0.16, h * 0.025);
      }
    });
  } else if (scene === "forest") {
    ctx.fillStyle = g([[0, "hsl(150 30% 80%)"], [1, "hsl(140 30% 60%)"]]);
    ctx.fillRect(0, 0, w, h);
    const trees = points("forest", 22, 11);
    [...trees].sort((p, q) => p[2] - q[2]).forEach(([a, b, d]) => {
      const x = a * w, base = h * (0.7 + 0.3 * d), th = h * (0.25 + 0.35 * d), sway = Math.sin(t * 1.2 + a * 9) * w * 0.006 * (1 + d);
      ctx.fillStyle = `hsl(${135 + 20 * b} ${30 + 20 * d}% ${42 - 26 * d}%)`;
      ctx.beginPath(); ctx.moveTo(x - th * 0.28, base); ctx.lineTo(x + sway, base - th); ctx.lineTo(x + th * 0.28, base); ctx.fill();
    });
  } else if (scene === "rain") {
    ctx.fillStyle = g([[0, "hsl(215 15% 40%)"], [1, "hsl(215 15% 22%)"]]);
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "hsl(205 40% 80% / .55)";
    ctx.lineWidth = Math.max(1, h * 0.004);
    points("rain", 90, 23).forEach(([a, b, c]) => {
      const y = ((b + t * (0.7 + c * 0.6)) % 1) * h * 1.1 - h * 0.05, x = (a * w + y * 0.15) % w;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - h * 0.012, y + h * (0.04 + 0.03 * c)); ctx.stroke();
    });
    ctx.fillStyle = "hsl(215 15% 16%)";
    ctx.fillRect(0, h * 0.88, w, h * 0.12);
  } else {
    ctx.fillStyle = g([[0, "hsl(235 45% 7%)"], [1, "hsl(225 40% 17%)"]]);
    ctx.fillRect(0, 0, w, h);
    points("stars", 120, 31).forEach(([a, b, c]) => {
      const x = ((a + t * 0.012) % 1) * w, y = b * h * 0.9;
      ctx.fillStyle = `hsl(220 60% 92% / ${0.35 + 0.65 * Math.abs(Math.sin(t * (0.8 + c * 2) + a * 20))})`;
      ctx.beginPath(); ctx.arc(x, y, Math.max(0.6, h * 0.004 * (0.6 + c)), 0, Math.PI * 2); ctx.fill();
    });
  }
  ctx.restore();
}

/** Draws the cut at a moment: the clip under it, or black, and the titles over it. */
export function drawCut(ctx, v, t, w, h) {
  const f = frameAt(v, t);
  if (f) drawScene(ctx, f.clip.scene, f.local, w, h);
  else { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h); }
  const shown = v.titles.filter((x) => t >= x.start && t < x.end);
  shown.forEach((x, i) => {
    const size = Math.round(h * 0.075);
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const y = h * 0.82 - i * size * 1.5;
    const tw = ctx.measureText(x.text).width;
    ctx.fillStyle = "rgb(0 0 0 / .45)";
    ctx.fillRect(w / 2 - tw / 2 - size * 0.5, y - size * 0.75, tw + size, size * 1.5);
    ctx.fillStyle = "#fff";
    ctx.fillText(x.text, w / 2, y);
  });
}
