// One animated scene per slide of the lesson "What happens when you call a model".
//   node scripts/diagrams/inference-scenes.mjs > scenes.html
//   node scripts/diagrams/inference-scenes.mjs --ar > scenes-ar.html   (Arabic labels)
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or "sd"
// (draw the stroke) with a --d delay, and play when the lesson script marks the
// scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261214;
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
// The Arabic page reuses the drawings with its own labels. The example words
// stay in English. A label that mixes Arabic and Latin is wrapped in an RTL
// isolate (&#x2067; ... &#x2069;), because the scenes are laid out left to right.
const AR = process.argv.includes("--ar") ? {"one token": "&#x2067;token واحد&#x2069;", "two tokens": "&#x2067;اثنان من الـ tokens&#x2069;", "reads all": "يقرأ الكل", "model": "النموذج", "next token": "&#x2067;الـ token التالي&#x2069;", "all at once": "دفعة واحدة", "reads": "يقرأ", "you wait": "تنتظر", "first token": "&#x2067;أول token&#x2069;", "GPU memory": "&#x2067;ذاكرة الـ GPU&#x2069;", "keeps": "يحفظ", "one GPU": "&#x2067;GPU واحد&#x2069;", "done": "انتهى", "new": "جديد", "each call to the model": "كل استدعاء للنموذج", "reused": "يُستعاد", "the model": "النموذج", "the cache": "KV cache", "batching": ["المعالجة", "على دفعات"]} : {};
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
const dots = (cx, cy, gap = 16) =>
  `<circle class="ls-dot ls-wait" cx="${cx - gap}" cy="${cy}" r="3.5"/>` +
  `<circle class="ls-dot ls-wait" cx="${cx}" cy="${cy}" r="3.5" style="animation-delay:.2s"/>` +
  `<circle class="ls-dot ls-wait" cx="${cx + gap}" cy="${cy}" r="3.5" style="animation-delay:.4s"/>`;
// A token: a small box with its text.
const tok = (x, y, w, s, cls = "", tcls = "dg-label") => box(x, y, w, 30, cls) + tx(x + w / 2, y + 20, s, tcls);

const scenes = [];

// 1. Tokens: a common word is one token, a rare word is split.
scenes.push(
  at(0, tx(80, 50, "agent")) +
  at(0.3, arrow(80, 62, 80, 92)) +
  at(0.6, tok(46, 100, 68, "agent", "dg-human", "dg-label dg-human-text")) +
  at(1.0, tx(80, 158, "one token", "dg-sub")) +
  at(1.5, tx(278, 50, "tokenization")) +
  at(1.8, arrow(250, 62, 228, 92) + arrow(306, 62, 328, 92)) +
  at(2.1, tok(190, 100, 70, "token", "dg-human", "dg-label dg-human-text")) +
  at(2.4, tok(268, 100, 96, "ization", "dg-human", "dg-label dg-human-text")) +
  at(2.8, tx(278, 158, "two tokens", "dg-sub"))
);

// 2. One token at a time: read everything, predict the next, add it, again.
scenes.push(
  at(0, tok(30, 34, 50, "The") + tok(88, 34, 50, "cat") + tok(146, 34, 50, "sat")) +
  at(0.5, arrow(113, 72, 160, 128) + tx(110, 112, "reads all", "dg-sub", "end")) +
  at(0.8, box(160, 132, 100, 56) + tx(210, 165, "model")) +
  at(1.4, `<path class="dg-line dg-human sd" pathLength="1" d="M266,158 C312,158 238,104 230,72"/>` + head(230, 72, -2, -8, "dg-line dg-human")) +
  at(1.6, tx(296, 132, "next token", "dg-sub", "start")) +
  at(2.0, tok(204, 34, 50, "on", "dg-human", "dg-label dg-human-text")) +
  at(2.6, box(262, 34, 50, 30, "dg-ghost") + tx(287, 54, "...", "dg-sub"))
);

// 3. Prefill: the whole prompt is read in one pass, then the first token.
{
  let toks = "", arrows = "";
  for (let i = 0; i < 6; i++) {
    const y = 30 + i * 30;
    toks += at(i * 0.08, box(18, y, 76, 22) + line(28, y + 11, 84 - (i % 3) * 10, y + 11, "dg-line dg-ghost"));
    arrows += line(98, y + 11, 168, 90 + i * 12, "dg-line");
  }
  scenes.push(
    toks +
    at(0.7, arrows) +
    at(0.7, tx(133, 222, "all at once", "dg-sub")) +
    at(0.9, box(172, 70, 92, 100) + tx(218, 115, "model") + tx(218, 134, "reads", "dg-sub")) +
    at(1.5, dots(330, 150)) +
    at(1.5, tx(330, 176, "you wait", "dg-sub")) +
    at(2.7, arrow(270, 102, 284, 102, "dg-line dg-human") + box(288, 84, 104, 36, "dg-human") + tx(340, 107, "first token", "dg-label dg-human-text"))
  );
}

// 4. Decode: one token per step, each step waits for the one before.
{
  let out = "";
  [0, 1, 2, 3, 4].forEach((i) => {
    const x = 140 + i * 50, d = 0.7 + i * 0.55;
    out += at(d, (i ? arrow(x - 12, 120, x - 2, 120) : arrow(118, 120, x - 2, 120)) +
      box(x, 104, 36, 32, "dg-human") + line(x + 8, 120, x + 28, 120, "dg-line dg-human"));
  });
  scenes.push(
    at(0, box(18, 88, 94, 64) + tx(65, 125, "model")) + out
  );
}

// 5. The KV cache: kept results for every earlier token, in GPU memory.
{
  let blocks = "";
  for (let i = 0; i < 7; i++) {
    blocks += at(1.2 + i * 0.3, box(188 + i * 26, 82, 18, 40, "dg-human"));
  }
  scenes.push(
    at(0, box(12, 22, 376, 196, "dg-runtime") + tx(200, 42, "GPU memory", "dg-sub")) +
    at(0.3, box(26, 70, 80, 64) + tx(66, 107, "model")) +
    at(0.7, box(178, 66, 196, 72) + tx(276, 156, "KV cache", "dg-label")) +
    at(0.9, arrow(114, 90, 170, 90) + tx(142, 80, "keeps", "dg-sub")) +
    at(1.0, `<path class="dg-line dg-ghost sd" pathLength="1" d="M170,116 L120,116"/>` + head(114, 116, -1, 0, "dg-line dg-ghost") +
      tx(142, 134, "reads", "dg-sub")) +
    blocks
  );
}

// 6. Batching: many requests share each step; one leaves, a new one joins.
{
  const rows = [62, 98, 134, 170];
  let reqs = "";
  rows.forEach((y, i) => {
    if (i === 1) return;
    reqs += at(0.3 + i * 0.1, line(158, y, 252, y, "dg-line dg-ghost") +
      `<circle class="ls-dot" cx="${180 + i * 12}" cy="${y}" r="3.5"/>`);
  });
  scenes.push(
    at(0, box(146, 32, 118, 172) + tx(205, 224, "one GPU", "dg-sub")) +
    reqs +
    at(0.4, line(158, 98, 252, 98, "dg-line dg-ghost") + `<circle class="ls-dot" cx="238" cy="98" r="3.5"/>`) +
    at(1.3, arrow(270, 98, 300, 98) + box(306, 82, 80, 32) + tx(346, 103, "done")) +
    at(2.1, box(14, 82, 96, 32, "dg-human") + tx(62, 103, "new", "dg-label dg-human-text")) +
    at(2.5, arrow(116, 98, 150, 98, "dg-line dg-human")) +
    at(2.8, `<circle class="ls-dot" cx="170" cy="98" r="3.5" style="fill:var(--accent)"/>`)
  );
}

// 7. The agent loop: every call sends the whole conversation again.
{
  const base = 196, hs = [34, 64, 94, 124], xs = [34, 104, 174, 244];
  let bars = "";
  hs.forEach((h, i) => {
    const prev = i ? hs[i - 1] : 0, x = xs[i], d = 0.3 + i * 0.6;
    bars += at(d,
      (prev ? box(x, base - prev, 50, prev, "dg-human") : "") +
      box(x, base - h, 50, h - prev));
  });
  scenes.push(
    at(0, line(20, base + 4, 310, base + 4, "dg-line dg-ghost") + tx(165, 222, "each call to the model", "dg-sub")) +
    bars +
    at(3.2, box(318, 74, 18, 18, "dg-human") + tx(342, 88, "reused", "dg-sub", "start")) +
    at(3.4, box(318, 104, 18, 18) + tx(342, 118, "new", "dg-sub", "start"))
  );
}

// 8. Read further: the papers behind the slides, and the prompt caching docs.
{
  // A sub-label the Arabic map splits over two lines comes as an array.
  const paper = (x, y, name, sub, d) => {
    const s = AR[sub] ?? sub;
    return at(d,
      box(x, y, 90, 128) + `<path class="dg-line" d="M${x + 66},${y} L${x + 90},${y + 24}"/>` +
      line(x + 12, y + 84, x + 78, y + 84, "dg-line dg-ghost") + line(x + 12, y + 100, x + 68, y + 100, "dg-line dg-ghost") +
      line(x + 12, y + 116, x + 74, y + 116, "dg-line dg-ghost") +
      tx(x + 45, y + 36, name) +
      (Array.isArray(s) ? s.map((t, i) => tx(x + 45, y + 54 + i * 16, t, "dg-sub")).join("") : tx(x + 45, y + 54, s, "dg-sub")));
  };
  scenes.push(
    paper(8, 46, "Attention", "the model", 0) +
    paper(106, 46, "Orca", "batching", 0.2) +
    paper(204, 46, "vLLM", "the cache", 0.4) +
    paper(302, 46, "Prompt", "caching", 0.6)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
