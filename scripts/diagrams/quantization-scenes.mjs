// One animated scene per slide of the lesson "How quantization works".
//   node scripts/diagrams/quantization-scenes.mjs > scenes.html
//   node scripts/diagrams/quantization-scenes.mjs --ar > scenes-ar.html   (Arabic labels)
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or "sd"
// (draw the stroke) with a --d delay, and play when the lesson script marks the
// scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261215;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const j = (n = 2) => (rnd() - 0.5) * n * 2;
const r1 = (n) => Math.round(n * 10) / 10;
const W = 400, H = 240;

function boxPath(x, y, w, h) {
  const o = () => j(1.6);
  return [
    `M${r1(x + o())},${r1(y + o())}`,
    `C${r1(x + w * 0.4 + o())},${r1(y + o())} ${r1(x + w * 0.7 + o())},${r1(y + o())} ${r1(x + w + o())},${r1(y + o())}`,
    `C${r1(x + w + o())},${r1(y + h * 0.45 + o())} ${r1(x + w + o())},${r1(y + h * 0.7 + o())} ${r1(x + w + o())},${r1(y + h + o())}`,
    `C${r1(x + w * 0.6 + o())},${r1(y + h + o())} ${r1(x + w * 0.3 + o())},${r1(y + h + o())} ${r1(x + o())},${r1(y + h + o())}`,
    `C${r1(x + o())},${r1(y + h * 0.6 + o())} ${r1(x + o())},${r1(y + h * 0.3 + o())} ${r1(x + o())},${r1(y - 1.5 + o())}`,
  ].join(" ");
}
const box = (x, y, w, h, cls = "") =>
  `<path class="dg-box ${cls}" d="${boxPath(x, y, w, h)}"/><path class="dg-box dg-box2 ${cls}" d="${boxPath(x, y, w, h)}"/>`;
// The Arabic page, if one is written, reuses the drawings with its own labels.
// Numbers and format names stay as they are. A label that mixes Arabic and
// Latin is wrapped in an RTL isolate, because the scenes are laid out left to right.
const AR = process.argv.includes("--ar") ? {"weights, 16 bits each": "&#x2067;الأوزان، &#x2066;16 bit&#x2069; لكل واحد&#x2069;", "GPU memory": "&#x2067;ذاكرة GPU&#x2069;", "weights, 16 bits": "&#x2067;الأوزان، &#x2066;16 bit&#x2069;&#x2069;", "KV cache": "KV cache", "does not fit": "لا تتّسع", "memory": "الذاكرة", "weights in one block": "أوزان كتلة واحدة", "16 values": "&#x2067;16 قيمة&#x2069;", "one step is the scale": "خطوة واحدة = معامل القياس", "error": "الخطأ", "outlier": "قيمة شاذة", "outliers": "القيم الشاذة", "the rest, 8 bits": "&#x2067;الباقي، &#x2066;8 bit&#x2069;&#x2069;", "weight-only": "الأوزان فقط", "weights and activations": "الأوزان والتنشيطات", "weights": "الأوزان", "activations": "التنشيطات", "file format": "صيغة ملف", "method": "طريقة", "same text": "النص نفسه", "original": "الأصلي", "quantized": "المُكمَّم", "compare": "مقارنة", "KL divergence": "KL divergence", "perplexity": "perplexity", "16 bits": "16 bit", "8 bits": "8 bit", "4 bits": "4 bit"} : {};
const tx = (x, y, s, cls = "dg-label", a = "middle") => (s = AR[s] ?? s, `<text class="${cls}" x="${x}" y="${y}" text-anchor="${a}">${s}</text>`);
function head(x, y, dx, dy, cls = "dg-line") {
  const len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, s = 7, w = 5;
  const bx = x - ux * s, by = y - uy * s;
  return `<path class="${cls}" d="M${r1(bx - uy * w)},${r1(by + ux * w)} L${x},${y} L${r1(bx + uy * w)},${r1(by - ux * w)}"/>`;
}
const arrow = (x1, y1, x2, y2, cls = "dg-line") =>
  `<path class="${cls} sd" pathLength="1" d="M${x1},${y1} Q${r1((x1 + x2) / 2 + j(1.5))},${r1((y1 + y2) / 2 + j(1.5))} ${x2},${y2}"/>` +
  head(x2, y2, x2 - x1, y2 - y1, cls);
const line = (x1, y1, x2, y2, cls = "dg-line") =>
  `<path class="${cls} sd" pathLength="1" d="M${x1},${y1} Q${r1((x1 + x2) / 2 + j(1))},${r1((y1 + y2) / 2 + j(1))} ${x2},${y2}"/>`;
const at = (d, inner, cls = "sa") => `<g class="${cls}" style="--d:${d}s">${inner}</g>`;
const dot = (cx, cy, accent = false) => `<circle class="ls-dot" cx="${cx}" cy="${cy}" r="4"${accent ? ' style="fill:var(--accent)"' : ""}/>`;
const tick = (x, y, h = 6, cls = "dg-line") => `<path class="${cls}" d="M${r1(x)},${y - h} L${r1(x)},${y + h}"/>`;
const cross = (x, y, s, cls = "dg-line dg-fail") =>
  `<path class="${cls} sd" pathLength="1" d="M${x - s},${y - s} L${x + s},${y + s}"/><path class="${cls} sd" pathLength="1" d="M${x + s},${y - s} L${x - s},${y + s}"/>`;
// A small box with its text, the way the course draws a single value.
const tok = (x, y, w, s, cls = "", tcls = "dg-label") => box(x, y, w, 30, cls) + tx(x + w / 2, y + 20, s, tcls);

const scenes = [];

// 1. A model is a large set of numbers: a grid of weights.
{
  const vals = ["0.21", "-1.37", "0.04", "0.88", "-0.12", "-0.56", "0.33", "1.02", "-0.07", "0.49",
    "0.15", "-0.91", "0.62", "-0.28", "0.07", "0.74", "-0.40", "0.09", "-1.15", "0.26"];
  let rows = "";
  for (let r = 0; r < 4; r++) {
    let cells = "";
    for (let c = 0; c < 5; c++) cells += tok(40 + c * 66, 44 + r * 38, 58, vals[r * 5 + c]);
    rows += at(0.3 + r * 0.3, cells);
  }
  scenes.push(
    at(0, box(24, 30, 356, 166)) +
    rows +
    at(1.8, tx(200, 222, "weights, 16 bits each", "dg-sub"))
  );
}

// 2. Memory decides where it runs: the weights do not fit beside the cache.
scenes.push(
  at(0, box(30, 34, 220, 176, "dg-runtime") + tx(140, 56, "GPU memory", "dg-sub")) +
  at(0.5, box(46, 76, 318, 44) + tx(150, 103, "weights, 16 bits")) +
  at(0.9, box(46, 150, 96, 34) + tx(94, 172, "KV cache", "dg-sub")) +
  at(1.6, cross(308, 158, 9)) +
  at(1.9, tx(308, 192, "does not fit", "dg-sub"))
);

// 3. Fewer bits per weight: the same weights, half and a quarter the size.
{
  const rows = [["16 bits", 260, ""], ["8 bits", 130, ""], ["4 bits", 66, "dg-human"]];
  let out = "";
  rows.forEach(([s, w, cls], i) => {
    const y = 52 + i * 60;
    out += at(0.3 + i * 0.5, tx(96, y + 22, s, "dg-sub", "end") + box(108, y, w, 34, cls));
  });
  scenes.push(
    at(0, `<path class="dg-line dg-runtime" d="M270,36 L270,212"/>` + tx(270, 28, "memory", "dg-sub")) +
    out
  );
}

// 4. Scale and rounding: each weight in a block snaps to one of 16 values.
{
  const x0 = 40, x1 = 360, n = 16, step = (x1 - x0) / (n - 1), y = 160;
  let ticks = "";
  for (let i = 0; i < n; i++) ticks += tick(x0 + i * step, y);
  const ws = [63, 118, 171, 207, 262, 333];
  let snaps = "";
  ws.forEach((x, i) => {
    const q = r1(x0 + Math.round((x - x0) / step) * step);
    snaps += at(1.2 + i * 0.2, arrow(x, 92, q, y - 10, "dg-line dg-human"));
  });
  scenes.push(
    at(0, tx(200, 46, "weights in one block", "dg-sub")) +
    at(0.3, ws.map((x) => dot(x, 80)).join("")) +
    at(0.7, line(x0 - 6, y, x1 + 6, y) + ticks) +
    at(0.9, tx(200, 192, "16 values", "dg-sub")) +
    snaps +
    at(2.6, tx(200, 214, "one step is the scale", "dg-sub"))
  );
}

// 5. What is lost: the same weight lands further away with fewer bits.
// Both lines cover the same range: 256 values at 8 bits, 16 at 4 bits, as on slide 4.
{
  const x0 = 40, x1 = 360;
  const drawLine = (y, n, h, sw) => {
    const step = (x1 - x0) / (n - 1);
    let d = "";
    for (let i = 0; i < n; i++) d += `M${r1(x0 + i * step)},${y - h} L${r1(x0 + i * step)},${y + h} `;
    return line(34, y, 366, y) + `<path class="dg-line" style="stroke-width:${sw}" d="${d.trim()}"/>`;
  };
  const w = 220, snap = (n) => r1(x0 + Math.round((w - x0) / ((x1 - x0) / (n - 1))) * ((x1 - x0) / (n - 1)));
  const q8 = snap(256), q4 = snap(16);
  scenes.push(
    at(0, tx(40, 52, "8 bits", "dg-sub", "start") + drawLine(80, 256, 5, 0.5)) +
    at(0.4, tx(40, 150, "4 bits", "dg-sub", "start") + drawLine(178, 16, 5, 1.4)) +
    at(0.8, dot(w, 62) + dot(w, 160)) +
    at(1.4, dot(q8, 80, true)) +
    at(1.8, dot(q4, 178, true)) +
    at(2.4, `<path class="dg-line dg-human" d="M${q4},196 L${q4},202 L${w},202 L${w},196"/>` + tx(r1((q4 + w) / 2), 220, "error", "dg-sub"))
  );
}

// 6. Outliers: one value far larger than the rest is kept apart.
{
  const hs = [18, 26, 12, 30, 22, 16, 150, 24, 14, 28];
  let bars = "";
  hs.forEach((h, i) => {
    const x = 26 + i * 24, cls = i === 6 ? "dg-human" : "";
    bars += at(0.2 + i * 0.08, box(x, 196 - h, 14, h, cls));
  });
  scenes.push(
    bars +
    at(1.2, tx(175, 34, "outlier", "dg-label dg-human-text")) +
    at(1.6, arrow(196, 60, 286, 60, "dg-line dg-human") + box(292, 42, 96, 36, "dg-human") + tx(340, 65, "16 bits", "dg-label dg-human-text")) +
    at(2.2, tx(140, 222, "the rest, 8 bits", "dg-sub"))
  );
}

// 7. Weights only, or weights and activations.
{
  const pair = (y, wb, ab, wcls, acls, d) => at(d,
    box(20, y, 170, 54, wcls) + tx(105, y + 24, "weights", wcls ? "dg-label dg-human-text" : "dg-label") + tx(105, y + 43, wb, "dg-sub") +
    box(210, y, 170, 54, acls) + tx(295, y + 24, "activations", acls ? "dg-label dg-human-text" : "dg-label") + tx(295, y + 43, ab, "dg-sub"));
  scenes.push(
    at(0, tx(20, 36, "weight-only", "dg-sub", "start")) +
    pair(46, "4 bits", "16 bits", "dg-human", "", 0.3) +
    at(1.2, tx(20, 138, "weights and activations", "dg-sub", "start")) +
    pair(148, "8 bits", "8 bits", "", "dg-human", 1.5)
  );
}

// 8. The formats you meet: one file format, two methods.
{
  const paper = (x, y, name, sub, d) => at(d,
    box(x, y, 104, 128) + `<path class="dg-line" d="M${x + 80},${y} L${x + 104},${y + 24}"/>` +
    line(x + 14, y + 72, x + 90, y + 72, "dg-line dg-ghost") + line(x + 14, y + 88, x + 80, y + 88, "dg-line dg-ghost") +
    line(x + 14, y + 104, x + 86, y + 104, "dg-line dg-ghost") +
    tx(x + 52, y + 36, name) + tx(x + 52, y + 54, sub, "dg-sub"));
  scenes.push(
    paper(20, 46, "GGUF", "file format", 0) +
    paper(148, 46, "GPTQ", "method", 0.3) +
    paper(276, 46, "AWQ", "method", 0.6)
  );
}

// 9. Check the quality: the same text through both models, then compare.
scenes.push(
  at(0, box(14, 98, 96, 44) + tx(62, 125, "same text", "dg-sub")) +
  at(0.4, arrow(114, 112, 150, 66) + arrow(114, 128, 150, 172)) +
  at(0.7, box(154, 44, 104, 40) + tx(206, 69, "original")) +
  at(0.9, box(154, 152, 104, 40) + tx(206, 177, "quantized")) +
  at(1.4, arrow(262, 64, 292, 106) + arrow(262, 172, 292, 134)) +
  at(1.8, box(296, 98, 92, 44, "dg-human") + tx(342, 125, "compare", "dg-label dg-human-text")) +
  at(2.3, tx(342, 166, "perplexity", "dg-sub") + tx(342, 184, "KL divergence", "dg-sub"))
);

// 10. Read further: the papers behind the slides.
{
  const paper = (x, y, name, sub, d) => at(d,
    box(x, y, 104, 128) + `<path class="dg-line" d="M${x + 80},${y} L${x + 104},${y + 24}"/>` +
    line(x + 14, y + 72, x + 90, y + 72, "dg-line dg-ghost") + line(x + 14, y + 88, x + 80, y + 88, "dg-line dg-ghost") +
    line(x + 14, y + 104, x + 86, y + 104, "dg-line dg-ghost") +
    tx(x + 52, y + 36, name) + tx(x + 52, y + 54, sub, "dg-sub"));
  scenes.push(
    paper(20, 46, "LLM.int8", "outliers", 0) +
    paper(148, 46, "GPTQ", "4 bits", 0.3) +
    paper(276, 46, "AWQ", "weights", 0.6)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
