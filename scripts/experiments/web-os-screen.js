// Web OS: Screen mode
// ===================
//
// The second way for the agent to work. It gets no tools for the apps. It
// sees a picture of the screen and answers with one action at a time: click
// or double-click a piece of text it read, fill the fields of a form, press
// a key, or stop.
//
// 1. shoot() draws the desktop into a canvas. It walks the page's own
//    elements and paints their boxes, borders, icons and words where the
//    browser placed them. A copy of the page made this way is exact about
//    positions, needs no library and cannot be blocked by the browser's
//    rules on reading pixels. It leaves out the wallpaper's gradients and
//    the shadows, which carry no text.
// 2. Florence-2 reads the picture (web-os-eyes.js): every piece of text and
//    its box. The language model never sees the pixels, only that list.
// 3. Qwen3 gets the request, the list and what it did so far, and answers
//    with one action, as a tool call.
// 4. Plain code checks the action, moves a cursor to the text and sends the
//    pointer events a mouse would send there, or clicks each field by the
//    name beside it and types into it.

import { check, dayName, addDays } from "./web-os-tools.js";

/** At most this many actions for one request. */
export const MAX_STEPS = 8;

export const ACTIONS = [
  { name: "click", description: "Click a text on the screen. Give the text as it is in the list.", parameters: { type: "object", properties: { text: { type: "string", description: "The text to click." } }, required: ["text"] } },
  { name: "double_click", description: "Double-click a text on the screen, such as an icon on the desktop.", parameters: { type: "object", properties: { text: { type: "string", description: "The text to double-click." } }, required: ["text"] } },
  { name: "fill", description: "Type into fields of a form. Each field is named by the text beside it on the screen.", parameters: { type: "object", properties: { fields: { type: "object", description: "The name of each field and the text to put in it." } }, required: ["fields"] } },
  { name: "press_key", description: "Press a key.", parameters: { type: "object", properties: { key: { type: "string", enum: ["Enter", "Tab", "Escape", "Backspace"], description: "The key." } }, required: ["key"] } },
  { name: "done", description: "Stop: the request is carried out, or it cannot be. For a question, give the answer read from the screen.", parameters: { type: "object", properties: { answer: { type: "string", description: "The answer to a question, if the request asked one." } }, required: [] } },
];
export const chatActions = () => ACTIONS.map((t) => ({ type: "function", function: t }));

const ex = (q, did, screen, name, args) => [
  "Screen:", ...screen, `Done so far: ${did}`, `Request: ${q}`,
  `<tool_call>\n${JSON.stringify({ name, arguments: args })}\n</tool_call>`, "",
];

/** The system message for Screen mode. It is the same for every step, so the model reads it once. */
export function screenSystem(today) {
  return [
    "You use a computer only by looking at its screen. The screen shows a desktop with the apps Files, Notes and Calendar.",
    `Today is ${dayName(today)} ${today}. Tomorrow is ${dayName(addDays(today, 1))} ${addDays(today, 1)}.`,
    "Each turn you get the texts read from a picture of the screen, each with the point at its centre, the actions you took so far and what each one changed, and the request.",
    "How the apps work:",
    "- Double-click the name of an app on the desktop to open its window. The window shows the name at its top.",
    "- Files shows the files. Click the name of a file to read it.",
    "- Notes has the button New note. It opens a form with the fields Title and Text, and the button Save. Fill the form once, then click Save.",
    "- Calendar shows the month with its events. It has the button Add event. It opens a form with the fields Title, Date as YYYY-MM-DD and Time as HH:MM, and the button Add. Fill the form once, then click Add.",
    "Answer with exactly one action. Never repeat an action that changed nothing. Call done when the request is carried out, or when the screen offers no way to do it.",
    "",
    "Examples of turns follow. They only show the form. None of them has happened.",
    ...ex("Bring up Files.", "nothing", ['"Files" at 60,95', '"Notes" at 60,180', '"Calendar" at 60,270'], "double_click", { text: "Files" }),
    ...ex("Bring up Files.", '1. double-click "Files": the Files window is at the front', ['"Files" at 330,40', '"ideas.txt" at 420,120', '"Files" at 60,95', '"Notes" at 60,180'], "done", {}),
    ...ex("Jot down Plants: water them on Sunday.", '1. double-click "Notes": the Notes window is at the front', ['"Notes" at 380,40', '"New note" at 330,80', '"Welcome" at 330,120', '"Files" at 60,95'], "click", { text: "New note" }),
    ...ex("Jot down Plants: water them on Sunday.", '1. double-click "Notes": the Notes window is at the front 2. click "New note": a form opened with the fields Title, Text', ['"Notes" at 380,40', '"Title" at 360,120', '"Text" at 360,170', '"Save" at 360,300', '"Cancel" at 430,300'], "fill", { fields: { Title: "Plants", Text: "Water them on Sunday." } }),
    ...ex("Jot down Plants: water them on Sunday.", '1. double-click "Notes": the Notes window is at the front 2. click "New note": a form opened with the fields Title, Text 3. fill Title "Plants", Text "Water them on Sunday.": filled the fields', ['"Notes" at 380,40', '"Title" at 360,120', '"Plants" at 450,120', '"Text" at 360,170', '"Water them on Sunday." at 470,170', '"Save" at 360,300'], "click", { text: "Save" }),
    ...ex("How many files are there?", '1. double-click "Files": the Files window is at the front', ['"Files" at 330,40', '"a.txt" at 420,120', '"b.txt" at 520,120', '"Files" at 60,95'], "done", { answer: "There are two files, a.txt and b.txt." }),
  ].join("\n");
}

/** The user message for one step. */
export function screenUser(request, items, history) {
  return [
    "Screen:",
    ...items.map(([t, x, y, w, h]) => `"${t}" at ${Math.round(x + w / 2)},${Math.round(y + h / 2)}`),
    `Done so far: ${history.length ? history.map((h, i) => `${i + 1}. ${h}`).join(" ") : "nothing"}`,
    `Request: ${request}`,
  ].join("\n");
}

const plain = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, "");

/**
 * The texts on the screen that a click on this text can mean, best first:
 * the same text, then a text that holds it or is held by it.
 */
export function matches(items, text) {
  const want = plain(text);
  if (!want) return [];
  const same = [], near = [];
  items.forEach((it, i) => {
    const got = plain(it[0]);
    if (got === want) same.push(i);
    else if (got && (got.includes(want) || want.includes(got)) && Math.min(got.length, want.length) >= 3) near.push(i);
  });
  return [...same, ...near];
}

/**
 * Checks one action against the schema and the screen it was chosen on.
 * Returns the reason it is refused, or null.
 */
export function checkAction(call, items) {
  const reason = check(call, ACTIONS);
  if (reason) return reason;
  const a = call.arguments ?? {};
  if ((call.name === "click" || call.name === "double_click") && !matches(items, a.text).length) return `There is no text "${a.text}" on the screen.`;
  if (call.name === "fill") {
    const names = Object.keys(a.fields);
    if (!names.length) return "There is no field to fill.";
    for (const n of names) {
      if (typeof a.fields[n] !== "string") return `The text for the field ${n} must be a string.`;
      if (!matches(items, n).length) return `There is no field "${n}" on the screen.`;
    }
  }
  return null;
}

/** How an action reads in the list of what the agent did. */
export function describe(call) {
  const a = call.arguments ?? {};
  if (call.name === "click") return `click "${a.text}"`;
  if (call.name === "double_click") return `double-click "${a.text}"`;
  if (call.name === "fill") return "fill " + Object.entries(a.fields).map(([k, v]) => `${k} "${v}"`).join(", ");
  if (call.name === "press_key") return `press ${a.key}`;
  if (call.name === "done" && a.answer) return `done, answer "${a.answer}"`;
  return call.name;
}

// ---------------------------------------------------------------------------
// The picture of the screen
// ---------------------------------------------------------------------------

const hidden = (cs) => cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0;
const clear = (c) => !c || c === "transparent" || /rgba\(.*,\s*0\)$/.test(c) || /\/\s*0\)$/.test(c);

/**
 * Draws the screen element into a new canvas, one canvas pixel to one CSS
 * pixel. Elements marked data-noshot (the cursor) are left out.
 */
export async function shoot(screen) {
  const box = screen.getBoundingClientRect();
  const W = Math.round(box.width), H = Math.round(box.height);
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  const root = getComputedStyle(document.documentElement);
  ctx.fillStyle = root.getPropertyValue("--bg").trim() || "#fbfaf8";
  ctx.fillRect(0, 0, W, H);
  // Icons are drawn from their own markup, in the colour the page gave them.
  // They load first, so each one is painted in its place in the stack.
  const icons = new Map();
  await Promise.all([...screen.querySelectorAll("svg:not([data-noshot])")].map((el) => new Promise((done) => {
    const r = el.getBoundingClientRect();
    if (!r.width) return done();
    const copy = el.cloneNode(true);
    const cs = getComputedStyle(el);
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", r.width); copy.setAttribute("height", r.height);
    copy.setAttribute("fill", "none"); copy.setAttribute("stroke", cs.color);
    copy.setAttribute("stroke-width", cs.strokeWidth || "1.6");
    copy.setAttribute("stroke-linecap", "round"); copy.setAttribute("stroke-linejoin", "round");
    const img = new Image();
    img.onload = () => { icons.set(el, img); done(); };
    img.onerror = done;
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy));
  })));

  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); };
  function paintBox(el, cs, r) {
    const rad = parseFloat(cs.borderTopLeftRadius) || 0;
    if (!clear(cs.backgroundColor)) { ctx.fillStyle = cs.backgroundColor; rr(r.x, r.y, r.width, r.height, rad); ctx.fill(); }
    const side = (k) => { const w = parseFloat(cs[`border${k}Width`]) || 0; return w && cs[`border${k}Style`] !== "none" && !clear(cs[`border${k}Color`]) ? { w, c: cs[`border${k}Color`] } : null; };
    const [t, rt, bt, l] = ["Top", "Right", "Bottom", "Left"].map(side);
    if (t && rt && bt && l) { ctx.strokeStyle = t.c; ctx.lineWidth = t.w; rr(r.x + t.w / 2, r.y + t.w / 2, r.width - t.w, r.height - t.w, rad); ctx.stroke(); return; }
    // A border on some sides only, such as the line between two rows.
    const line = (b, x1, y1, x2, y2) => { if (!b) return; ctx.strokeStyle = b.c; ctx.lineWidth = b.w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    line(t, r.x, r.y + 0.5, r.x + r.width, r.y + 0.5);
    line(bt, r.x, r.y + r.height - 0.5, r.x + r.width, r.y + r.height - 0.5);
    line(l, r.x + 0.5, r.y, r.x + 0.5, r.y + r.height);
    line(rt, r.x + r.width - 0.5, r.y, r.x + r.width - 0.5, r.y + r.height);
  }
  function paintText(node, cs) {
    ctx.fillStyle = cs.color;
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.textBaseline = "middle";
    const range = document.createRange();
    for (const m of node.data.matchAll(/\S+/g)) {
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
      const r = range.getBoundingClientRect();
      if (!r.width) continue;
      ctx.fillText(m[0], r.left - box.left, r.top - box.top + r.height / 2);
    }
  }
  function paintField(el, cs, r) {
    const text = el.value || el.placeholder || "";
    if (!text) return;
    ctx.fillStyle = el.value ? cs.color : root.getPropertyValue("--text-muted").trim();
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.textBaseline = "middle";
    const pl = parseFloat(cs.paddingLeft) || 0, pt = parseFloat(cs.paddingTop) || 0, fs = parseFloat(cs.fontSize);
    const y = el.tagName === "TEXTAREA" ? r.y + pt + fs * 0.7 : r.y + r.height / 2;
    ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.width, r.height); ctx.clip();
    ctx.fillText(text.split("\n")[0], r.x + pl, y);
    ctx.restore();
  }
  function walk(el) {
    if (el.dataset?.noshot != null) return;
    const cs = getComputedStyle(el);
    if (hidden(cs) || el.hidden) return;
    const b = el.getBoundingClientRect();
    const r = { x: b.left - box.left, y: b.top - box.top, width: b.width, height: b.height };
    if (r.x > W || r.y > H || r.x + r.width < 0 || r.y + r.height < 0) return;
    if (el instanceof SVGElement) {
      const img = icons.get(el);
      if (img) ctx.drawImage(img, r.x, r.y, r.width, r.height);
      return;
    }
    if (el !== screen) paintBox(el, cs, r);
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") { paintField(el, cs, r); return; }
    const clip = cs.overflow !== "visible" && el !== screen;
    if (clip) { ctx.save(); rr(r.x, r.y, r.width, r.height, parseFloat(cs.borderTopLeftRadius) || 0); ctx.clip(); }
    let kids = [...el.childNodes];
    // Windows paint in the order they are stacked, not the order they were made.
    if (kids.some((k) => k.nodeType === 1 && k.style?.zIndex)) kids = kids.sort((a, c) => (+(a.style?.zIndex || 0)) - (+(c.style?.zIndex || 0)));
    for (const k of kids) {
      if (k.nodeType === 3 && k.data.trim()) paintText(k, cs);
      else if (k.nodeType === 1) walk(k);
    }
    if (clip) ctx.restore();
  }
  walk(screen);
  return canvas;
}

/** A small copy of a canvas, as a JPEG data URL, for the activity column and the recording. */
export function thumb(canvas, width = 320) {
  const t = document.createElement("canvas");
  t.width = width; t.height = Math.round((canvas.height * width) / canvas.width);
  t.getContext("2d").drawImage(canvas, 0, 0, t.width, t.height);
  return t.toDataURL("image/jpeg", 0.6);
}

// ---------------------------------------------------------------------------
// The hand: a cursor, clicks and keys
// ---------------------------------------------------------------------------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The field in the screen that has the focus, or null. */
export function focusedField(screen) {
  const a = document.activeElement;
  return a && screen.contains(a) && (a.tagName === "INPUT" || a.tagName === "TEXTAREA") ? a : null;
}

export function hand(screen, reduce) {
  const cursor = screen.querySelector("[data-cursor]");
  let at = { x: 40, y: 40 };
  function place(x, y) { at = { x, y }; cursor.style.transform = `translate(${x}px, ${y}px)`; }
  async function moveTo(x, y) {
    cursor.hidden = false;
    const d = Math.hypot(x - at.x, y - at.y);
    cursor.style.transitionDuration = reduce ? "0ms" : Math.round(Math.min(700, 250 + d)) + "ms";
    place(x, y);
    if (!reduce) await sleep(Math.min(700, 250 + d) + 60);
  }
  function fire(target, type, x, y, Ctor = PointerEvent, detail = 1) {
    const b = screen.getBoundingClientRect();
    target.dispatchEvent(new Ctor(type, { bubbles: true, cancelable: true, composed: true, view: window, detail, clientX: b.left + x, clientY: b.top + y, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: type.endsWith("down") ? 1 : 0 }));
  }
  /**
   * Clicks at a point of the screen, once or twice. Returns the element it
   * landed on. The events are the ones a mouse sends, in the same order, so
   * a button, a label or a desktop icon does what it does for a person.
   */
  async function clickAt(x, y, times = 1) {
    await moveTo(x, y);
    const b = screen.getBoundingClientRect();
    cursor.hidden = true;
    const target = document.elementFromPoint(b.left + x, b.top + y);
    cursor.hidden = false;
    if (!target || !screen.contains(target)) return null;
    for (let n = 1; n <= times; n++) {
      cursor.classList.remove("is-clicking"); void cursor.offsetWidth; cursor.classList.add("is-clicking");
      fire(target, "pointerdown", x, y, PointerEvent, n);
      fire(target, "mousedown", x, y, MouseEvent, n);
      const field = target.closest("input, textarea") ?? target.closest("label")?.control;
      if (field) field.focus({ preventScroll: true });
      else if (document.activeElement && screen.contains(document.activeElement)) document.activeElement.blur();
      fire(target, "pointerup", x, y, PointerEvent, n);
      fire(target, "mouseup", x, y, MouseEvent, n);
      if (target.isConnected) fire(target, "click", x, y, MouseEvent, n);
      if (n === 2 && target.isConnected) fire(target, "dblclick", x, y, MouseEvent, 2);
      if (n < times) await sleep(reduce ? 0 : 120);
    }
    await sleep(reduce ? 0 : 250);
    return target;
  }
  /** Types into the field that has the focus, in place of what it held. */
  async function type(text) {
    const f = focusedField(screen);
    if (!f) return false;
    f.value = "";
    f.dispatchEvent(new Event("input", { bubbles: true }));
    for (const ch of text) {
      f.value += ch;
      f.dispatchEvent(new Event("input", { bubbles: true }));
      if (!reduce) await sleep(45);
    }
    return true;
  }
  function press(key) {
    const a = document.activeElement && screen.contains(document.activeElement) ? document.activeElement : null;
    a?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    const form = a?.closest("form");
    if (key === "Enter") { if (form) form.requestSubmit(); else if (a?.tagName === "BUTTON") a.click(); else return "Nothing to send."; return "sent"; }
    if (key === "Tab") {
      const all = [...(form ?? screen).querySelectorAll("input, textarea, button")].filter((e) => e.offsetParent);
      const next = all[(all.indexOf(a) + 1) % all.length];
      next?.focus({ preventScroll: true });
      return next ? "moved the focus" : "nowhere to move";
    }
    if (key === "Escape") { const c = form?.querySelector('[data-key$="-cancel"]'); if (c) { c.click(); return "closed the form"; } return "nothing to close"; }
    if (key === "Backspace") { const f = focusedField(screen); if (!f) return "no field"; f.value = f.value.slice(0, -1); f.dispatchEvent(new Event("input", { bubbles: true })); return "deleted a letter"; }
    return "";
  }
  function centreOf(el) {
    const b = screen.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: Math.round(r.left - b.left + r.width / 2), y: Math.round(r.top - b.top + r.height / 2) };
  }
  return { moveTo, clickAt, type, press, centreOf, hide: () => { cursor.hidden = true; } };
}
