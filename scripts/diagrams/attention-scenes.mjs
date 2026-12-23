// One animated scene per slide of the lesson "What is attention".
//   node scripts/diagrams/attention-scenes.mjs > scenes.html
//   node scripts/diagrams/attention-scenes.mjs --ar > scenes-ar.html   (Arabic labels)
// Or paste both pages and both cards at once:
//   python3 scripts/diagrams/paste-scenes.py attention-scenes.mjs site/explain/attention.njk site/ar/explain/attention.njk attention.svg ar/attention.svg
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or "sd"
// (draw the stroke) with a --d delay, and play when the lesson script marks the
// scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261219;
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
// The Arabic page reuses the drawings with its own labels. The scenes are laid out
// left to right, so a label that mixes Arabic and a Latin word sits in a
// right-to-left isolate (U+2067 ... U+2069) to read in the right order. The
// example words (The, cat, sat, because, it), q, kv and the paper names stay English.
const AR = process.argv.includes("--ar") ? {"which earlier word matters?": "أي كلمة سابقة تهمّ؟", "most relevant": "الأكثر صلة", "query": "الاستعلام", "from it": "⁧من it⁩", "keys": "المفاتيح", "values": "القيم", "weights": "الأوزان", "new meaning of it": "⁧معنى جديد لـ it⁩", "head 1": "⁧الرأس 1⁩", "head 2": "⁧الرأس 2⁩", "head 3": "⁧الرأس 3⁩", "each head looks for something else": "كل رأس يبحث عن شيء مختلف", "stored for every token so far": "⁧محفوظة لكل token حتى الآن⁩", "new": "جديد", "in every layer, and it keeps growing": "في كل طبقة، ويظل يكبر", "each row is one token": "⁧كل صف هو token واحد⁩", "a new token": "⁧token جديد⁩", "compares with": "يقارن نفسه", "every earlier one": "بكل ما سبقه", "own keys per head": "لكل رأس مفاتيحه", "heads share keys": "الرؤوس تتشارك المفاتيح", "bigger cache": "⁧KV cache أكبر⁩", "smaller cache": "⁧KV cache أصغر⁩", "in a window layer": "في طبقة نافذة", "out of view": "خارج النافذة", "the window": "النافذة", "kept in memory": "يبقى في الذاكرة", "latent": "المتجه الكامن", "attention": "الانتباه", "compressed": "مضغوط", "reads the latent": "يقرأ المتجه الكامن", "the other layers keep a fixed-size state": "الطبقات الأخرى تحفظ حالة بحجم ثابت", "Original": "الأصلي", "the idea": "الفكرة", "groups": "المجموعات", "window": "النافذة", "state": "الحالة"} : {};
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

// A curved arrow that rises above a row of tokens and comes back down.
function arc(x1, y1, x2, y2, h, cls = "dg-line") {
  const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - h;
  return `<path class="${cls} sd" pathLength="1" d="M${x1},${y1} Q${r1(mx + j(1))},${r1(my)} ${x2},${y2}"/>` +
    head(x2, y2, x2 - mx, y2 - my, cls);
}

const scenes = [];
const WORDS = ["The", "cat", "sat", "because", "it"];

// 1. Each token looks back at every earlier token, and one of them matters most.
{
  const X = (i) => 14 + i * 78, y = 160;
  let out = "";
  WORDS.forEach((w, i) => { out += at(i * 0.12, tok(X(i), y, 66, w, i === 4 ? "dg-human" : "", i === 4 ? "dg-label dg-human-text" : "dg-label")); });
  for (let i = 0; i < 4; i++) {
    const cls = i === 1 ? "dg-line dg-human" : "dg-line dg-ghost";
    out += at(0.8 + (3 - i) * 0.2, arc(X(4) + 33, y - 4, X(i) + 33, y - 4, 40 + (4 - i) * 26, cls));
  }
  scenes.push(
    out +
    at(0.2, tx(200, 34, "which earlier word matters?", "dg-sub")) +
    at(2.0, tx(X(1) + 33, 214, "most relevant", "dg-sub dg-human-text"))
  );
}

// 2. Query, keys and values: the query is compared with every key, each comparison gives a weight, and the values are mixed by those weights.
{
  const rows = WORDS.map((w, k) => [w, 36 + k * 37]);
  // Illustrative weights, drawn as bar lengths only: cat matters most, as on slide 1.
  const weight = [0.1, 0.55, 0.1, 0.1, 0.15];
  let out = at(0, box(8, 97, 76, 30, "dg-human") + tx(46, 117, "query", "dg-label dg-human-text") + tx(46, 146, "from it", "dg-sub"));
  out += at(0.2, tx(156, 14, "keys", "dg-sub") + tx(228, 14, "weights", "dg-sub") + tx(298, 14, "values", "dg-sub"));
  rows.forEach(([w, y], k) => {
    const on = k === 1, cls = on ? "dg-line dg-human" : "dg-line dg-ghost";
    out += at(0.4 + k * 0.12, box(120, y - 13, 72, 26, on ? "dg-human" : "") + tx(156, y + 5, w, on ? "dg-label dg-human-text" : "dg-label"));
    out += at(1.0 + k * 0.1, arrow(88, 112, 116, y, cls));
    const len = Math.round(8 + weight[k] * 64);
    out += at(1.6 + k * 0.1, `<path class="${on ? "dg-line dg-human" : "dg-line"}" d="M204,${y} L${204 + len},${y}" style="stroke-width:7;stroke-linecap:round"/>`);
    out += at(2.0 + k * 0.1, box(264, y - 13, 68, 26, on ? "dg-human" : "") + tx(298, y + 5, w, on ? "dg-label dg-human-text" : "dg-label"));
    out += at(2.4 + k * 0.1, arrow(336, y, 360, 112 + (y - 112) * 0.15, cls));
  });
  scenes.push(
    out +
    at(2.9, `<circle class="dg-line dg-human" cx="372" cy="112" r="10" fill="none"/>` + tx(372, 117, "+", "dg-sub dg-human-text")) +
    at(3.1, arrow(372, 124, 372, 206, "dg-line dg-human") + tx(366, 226, "new meaning of it", "dg-sub dg-human-text", "end"))
  );
}

// 3. Several heads run side by side, and each one looks for something different.
{
  const HY = [40, 105, 170], WY = [24, 78, 132, 186];
  const pick = [1, 2, 3];
  let out = at(0, tok(14, 105, 50, "it", "dg-human", "dg-label dg-human-text"));
  HY.forEach((y, k) => { out += at(0.4 + k * 0.15, box(110, y, 84, 30) + tx(152, y + 20, `head ${k + 1}`)); out += at(0.3 + k * 0.1, arrow(68, 120, 105, y + 15)); });
  WORDS.slice(0, 4).forEach((w, i) => { out += at(0.9, tok(300, WY[i], 70, w)); });
  HY.forEach((y, k) => { out += at(1.5 + k * 0.3, arrow(198, y + 15, 295, WY[pick[k]] + 15, k === 0 ? "dg-line dg-human" : "dg-line")); });
  scenes.push(out + at(2.6, tx(200, 230, "each head looks for something else", "dg-sub")));
}

// 4. The KV cache: a key and a value for every token so far, and it keeps growing.
{
  let out = at(0, tx(200, 40, "stored for every token so far", "dg-sub") + tx(14, 95, "keys", "dg-sub", "start") + tx(14, 155, "values", "dg-sub", "start"));
  for (let i = 0; i < 7; i++) out += at(0.3 + i * 0.18, box(72 + i * 40, 76, 32, 30) + box(72 + i * 40, 136, 32, 30));
  out += at(1.7, box(352, 76, 32, 30, "dg-runtime") + box(352, 136, 32, 30, "dg-runtime") + tx(368, 190, "new", "dg-sub dg-human-text"));
  scenes.push(out + at(2.2, tx(200, 222, "in every layer, and it keeps growing", "dg-sub")));
}

// 5. The cost: each new token compares with all the earlier ones, so the work grows faster than the text.
{
  let out = at(0, tx(40, 26, "each row is one token", "dg-sub", "start"));
  for (let k = 0; k < 8; k++) {
    let row = "";
    for (let i = 0; i <= k; i++) {
      row += k === 7
        ? `<circle class="dg-line dg-human" cx="${46 + i * 22}" cy="${48 + k * 22}" r="4" fill="none"/>`
        : `<circle class="ls-dot" cx="${46 + i * 22}" cy="${48 + k * 22}" r="3"/>`;
    }
    out += at(0.2 + k * 0.18, row);
  }
  scenes.push(
    out +
    at(1.9, tx(308, 150, "a new token", "dg-sub dg-human-text") + tx(308, 168, "compares with", "dg-sub dg-human-text") + tx(308, 186, "every earlier one", "dg-sub dg-human-text"))
  );
}

// 6. Grouped query attention: every head with its own keys, against heads that share them.
{
  let out = at(0, tx(100, 30, "own keys per head", "dg-sub") + tx(300, 30, "heads share keys", "dg-sub"));
  for (let i = 0; i < 4; i++) {
    const lx = 14 + i * 44, rx = 214 + i * 44;
    out += at(0.3 + i * 0.08, box(lx, 50, 36, 26) + tx(lx + 18, 68, "q") + box(rx, 50, 36, 26) + tx(rx + 18, 68, "q"));
    out += at(0.9 + i * 0.08, line(lx + 18, 80, lx + 18, 146) + box(lx, 150, 36, 26) + tx(lx + 18, 168, "kv"));
    const kx = i < 2 ? 254 : 342;
    out += at(1.6 + i * 0.08, line(rx + 18, 80, kx, 146, "dg-line dg-human"));
  }
  out += at(1.5, box(236, 150, 36, 26, "dg-human") + tx(254, 168, "kv", "dg-label dg-human-text") + box(324, 150, 36, 26, "dg-human") + tx(342, 168, "kv", "dg-label dg-human-text"));
  scenes.push(out + at(2.2, tx(100, 210, "bigger cache", "dg-sub") + tx(300, 210, "smaller cache", "dg-sub dg-human-text")));
}

// 7. Sliding window: in a window layer, a token sees only the tokens closest to it.
{
  const X = (i) => 12 + i * 42, y = 150;
  let out = at(0, tx(200, 40, "in a window layer", "dg-sub"));
  for (let i = 0; i < 9; i++) out += at(0.2 + i * 0.06, box(X(i), y, 34, 30, i === 8 ? "dg-human" : i < 6 ? "dg-ghost" : ""));
  out += at(1.0, box(259, 140, 130, 50, "dg-runtime"));
  out += at(1.4, arc(X(8) + 17, y - 4, X(7) + 17, y - 4, 22, "dg-line dg-human") + arc(X(8) + 17, y - 4, X(6) + 17, y - 4, 40, "dg-line dg-human"));
  scenes.push(out + at(2.0, tx(320, 214, "the window", "dg-sub dg-human-text") + tx(128, 214, "out of view", "dg-sub")));
}

// 8. Multi-head latent attention: keys and values are compressed into a small latent, which stays in memory and which attention reads directly.
{
  const kv = (x) => box(x, 80, 96, 80) + tx(x + 48, 116, "keys") + tx(x + 48, 136, "values");
  scenes.push(
    at(0, kv(14)) +
    at(0.6, arrow(116, 120, 156, 120, "dg-line dg-human")) +
    at(0.9, box(150, 78, 100, 86, "dg-runtime") + tx(200, 66, "kept in memory", "dg-sub")) +
    at(1.1, box(162, 103, 76, 34, "dg-human") + tx(200, 125, "latent", "dg-label dg-human-text")) +
    at(1.7, arrow(256, 120, 286, 120, "dg-line dg-human")) +
    at(1.9, box(290, 100, 96, 40) + tx(338, 125, "attention")) +
    at(2.4, tx(133, 196, "compressed", "dg-sub") + tx(338, 196, "reads the latent", "dg-sub"))
  );
}

// 9. Hybrid models: one attention layer in eight, as in Jamba, and the others keep a fixed-size state.
{
  let out = "";
  for (let i = 0; i < 8; i++) {
    const x = 14 + i * 48, on = i === 4;
    out += at(0.2 + i * 0.12, box(x, 60, 40, 110, on ? "dg-human" : "") + (on ? "" : box(x + 10, 136, 20, 20, "dg-ghost")));
  }
  scenes.push(
    out +
    at(1.4, tx(226, 48, "attention", "dg-sub dg-human-text")) +
    at(2.0, tx(200, 200, "the other layers keep a fixed-size state", "dg-sub"))
  );
}

// 10. Read further: the papers behind the slides.
{
  const paper = (x, name, sub, d) => at(d,
    box(x, 50, 74, 118) + `<path class="dg-line" d="M${x + 58},50 L${x + 74},66"/>` +
    line(x + 10, 128, x + 64, 128, "dg-line dg-ghost") + line(x + 10, 142, x + 56, 142, "dg-line dg-ghost") +
    line(x + 10, 156, x + 60, 156, "dg-line dg-ghost") +
    `<text class="dg-label" x="${x + 37}" y="92" text-anchor="middle" style="font-size:12px">${AR[name] ?? name}</text>` + tx(x + 37, 110, sub, "dg-sub"));
  scenes.push(
    paper(8, "Original", "the idea", 0) +
    paper(86, "GQA", "groups", 0.2) +
    paper(164, "Mistral", "window", 0.4) +
    paper(242, "DeepSeek", "latent", 0.6) +
    paper(320, "Mamba-2", "state", 0.8)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
