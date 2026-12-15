// One animated scene per slide of the explainer "How GraphRAG works".
//   node scripts/diagrams/graph-rag-scenes.mjs > scenes.html
//
// Same grammar as the other course scenes: parts carry class "sa" (fade in) or
// "sd" (draw the stroke) with a --d delay, and play when the lesson script marks
// the scene "is-on". Seeded, so re-running prints byte-identical output.
// The Arabic page reuses the drawings with its own labels. The scenes are laid
// out left to right, so a label that mixes Arabic and Latin is wrapped in a
// right-to-left isolate to keep its word order.
let seed = 20261215;
const AR = process.argv.includes("--ar") ? {"main themes?": "أهم الموضوعات؟", "vector RAG": "&#x2067;RAG بالمتجهات&#x2069;", "a few closest chunks": "أقرب بضعة مقاطع", "the answer": "الإجابة", "spread across all of them": "موزّعة عليها كلها", "NeoChip was": "استحوذت", "acquired by": "Quantum Systems", "chunk": "مقطع", "model": "النموذج", "acquired": "استحواذ", "entities and relationships, each described": "كيانات وعلاقات، ولكل منها وصف", "one node": "عقدة واحدة", "reported often": "تتكرّر كثيرًا", "community": "مجتمع", "split again": "تقسيم من جديد", "the whole collection": "المجموعة كلها", "one small cluster each, written first": "كلٌّ عن مجموعة عُقد صغيرة، ويُكتب أولًا", "answer": "إجابة", "score 80": "&#x2067;الدرجة 80&#x2069;", "score 45": "&#x2067;الدرجة 45&#x2069;", "score 0": "&#x2067;الدرجة 0&#x2069;", "score 60": "&#x2067;الدرجة 60&#x2069;", "final answer": "الإجابة النهائية", "entities": "الكيانات", "relations": "العلاقات", "reports": "التقارير", "chunks": "المقاطع", "one call per chunk": "استدعاء واحد لكل مقطع", "reports read per question": "ما يُقرأ لكل سؤال", "top": "الأعلى", "bottom": "الأسفل", "a few passages": "بضعة مقاطع", "model only at question time": "النموذج وقت السؤال فقط", "paper": "ورقة بحثية", "docs": "توثيق"} : {};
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
const cross = (x, y, s, cls = "dg-line dg-fail") =>
  `<path class="${cls} sd" pathLength="1" d="M${x - s},${y - s} L${x + s},${y + s}"/><path class="${cls} sd" pathLength="1" d="M${x + s},${y - s} L${x - s},${y + s}"/>`;
const check = (x, y, cls = "dg-line dg-human") => `<path class="${cls} sd" pathLength="1" d="M${x},${y} l4,4 l8,-9"/>`;
// A box with a label, and an optional second line under it.
const node = (x, y, w, h, s, sub = "", cls = "", tcls = "dg-label") =>
  box(x, y, w, h, cls) +
  (sub ? tx(x + w / 2, y + h / 2 - 2, s, tcls) + tx(x + w / 2, y + h / 2 + 13, sub, "dg-sub") : tx(x + w / 2, y + h / 2 + 5, s, tcls));
const H_ = "dg-label dg-human-text";
const HS = "dg-sub dg-human-text";
// A page: a box with a folded corner and a few ghost lines of text.
const page = (x, y, w, h, n = 3, cls = "") =>
  box(x, y, w, h, cls) + `<path class="dg-line ${cls}" d="M${x + w - 12},${y} L${x + w},${y + 12}"/>` +
  Array.from({ length: n }, (_, i) => line(x + 8, y + 16 + i * 10, x + w - 10 - ((i * 7) % 3) * 6, y + 16 + i * 10, "dg-line dg-ghost")).join("");
// A dot in the vector space.
const dot = (x, y, cls = "dg-ghost") => `<circle class="dg-box ${cls}" cx="${x}" cy="${y}" r="3.5"/>`;
// An entity in the graph.
const ent = (x, y, r = 5, cls = "") => `<circle class="dg-box ${cls}" cx="${x}" cy="${y}" r="${r}"/>`;
// An edge, drawn by hand. A heavier edge carries a thicker stroke.
const edge = (x1, y1, x2, y2, cls = "dg-line", w = 0) =>
  `<path class="${cls} sd" pathLength="1"${w ? ` style="stroke-width:${w}"` : ""} d="M${x1},${y1} Q${r1((x1 + x2) / 2 + j(2))},${r1((y1 + y2) / 2 + j(2))} ${x2},${y2}"/>`;
// A dashed loop around a group of entities. Not drawn stroke by stroke, so the dashes stay.
const loop = (cx, cy, rx, ry, cls = "dg-line dg-human") =>
  `<ellipse class="${cls}" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" style="fill:none;stroke-dasharray:5 4"/>`;
// A small report: a page with two ghost lines.
const report = (x, y, w, h, cls = "") => page(x, y, w, h, 2, cls);

const scenes = [];

// 0. A question about the whole collection. Search returns a few chunks, the answer is in all of them.
{
  const grid = (x0, y0, hi, cls) => {
    let s = "";
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const k = r * 4 + c;
      s += box(x0 + c * 38, y0 + r * 32, 30, 22, hi.includes(k) ? "dg-human" : cls);
    }
    return s;
  };
  scenes.push(
    at(0, node(140, 12, 120, 36, "main themes?")) +
    at(0.4, arrow(150, 52, 100, 74) + arrow(250, 52, 300, 74)) +
    at(0.6, grid(24, 82, [], "") + tx(98, 200, "vector RAG", "dg-label")) +
    at(1.0, grid(24, 82, [2, 9], "")) +
    at(1.2, tx(98, 218, "a few closest chunks", "dg-sub")) +
    at(0.8, grid(226, 82, [], "")) +
    at(1.6, `<rect class="dg-line dg-runtime" x="216" y="74" width="170" height="104" rx="10" style="fill:none"/>` +
      tx(300, 200, "the answer", "dg-label") + tx(300, 218, "spread across all of them", "dg-sub"))
  );
}

// 1. A model reads a chunk and lists the entities and the relationship between them.
scenes.push(
  at(0, box(14, 64, 122, 92) + `<path class="dg-line" d="M124,64 L136,76"/>` +
    tx(24, 92, "NeoChip was", "dg-sub", "start") + tx(24, 112, "acquired by", "dg-sub", "start") +
    tx(24, 132, AR.chunk ? "&#x2067;على NeoChip&#x2069;" : "Quantum Systems", "dg-sub", "start") + tx(75, 178, "chunk", "dg-sub")) +
  at(0.5, arrow(140, 110, 166, 110) + node(170, 88, 70, 44, "model")) +
  at(1.0, arrow(244, 110, 266, 110)) +
  at(1.3, ent(300, 64, 7, "dg-human") + tx(300, 46, "NeoChip", "dg-sub dg-human-text")) +
  at(1.5, ent(340, 166, 7, "dg-human") + tx(340, 192, "Quantum Systems", "dg-sub dg-human-text")) +
  at(1.8, edge(304, 72, 336, 158) + tx(330, 118, "acquired", "dg-sub", "start")) +
  at(2.3, tx(200, 228, "entities and relationships, each described", "dg-sub"))
);

// 2. The same entity in three chunks becomes one node. Edges reported often get heavier.
{
  let s = "";
  [30, 160, 290].forEach((x, i) => {
    s += at(i * 0.15, page(x, 14, 80, 46, 2) + ent(x + 58, 46, 4, "dg-human"));
  });
  s += at(0.6, arrow(88, 64, 188, 130) + arrow(200, 64, 200, 128) + arrow(318, 64, 212, 130));
  const nb = [[80, 150], [110, 212], [300, 150], [320, 210], [240, 222], [150, 180]];
  s += at(1.1, nb.map(([x, y]) => ent(x, y, 5)).join(""));
  s += at(1.3, edge(190, 144, 86, 150, "dg-line", 4) + edge(194, 154, 114, 207) + edge(210, 144, 294, 150, "dg-line", 2.5) +
    edge(208, 154, 316, 205) + edge(204, 158, 238, 216) + edge(192, 152, 156, 178) + edge(84, 156, 108, 206));
  s += at(1.0, ent(200, 146, 11, "dg-human"));
  s += at(1.8, tx(250, 132, "one node", "dg-sub dg-human-text", "start"));
  s += at(2.1, tx(100, 138, "reported often", "dg-sub"));
  scenes.push(s);
}

// 3. Communities: dense groups, found by Leiden, then split again.
{
  const A = [[50, 90], [80, 70], [104, 100], [70, 122], [40, 130], [96, 140]];
  const B = [[190, 50], [222, 40], [246, 66], [212, 84], [180, 92]];
  const C = [[290, 150], [322, 130], [352, 154], [334, 186], [300, 196], [362, 200], [276, 182]];
  const links = (P, pairs) => pairs.map(([a, b]) => edge(P[a][0], P[a][1], P[b][0], P[b][1])).join("");
  let s = "";
  s += at(0, [...A, ...B, ...C].map(([x, y]) => ent(x, y, 4.5)).join(""));
  s += at(0.3, links(A, [[0, 1], [1, 2], [0, 3], [3, 2], [0, 4], [4, 3], [3, 5], [2, 5]]) +
    links(B, [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 0]]) +
    links(C, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [3, 5], [2, 5], [4, 6], [6, 0]]));
  s += at(0.6, edge(104, 100, 180, 92) + edge(246, 66, 322, 130) + edge(96, 140, 276, 182));
  s += at(1.2, loop(72, 106, 50, 48) + loop(214, 66, 50, 38) + loop(320, 170, 62, 48));
  s += at(1.8, loop(296, 172, 30, 34, "dg-line") + loop(348, 176, 24, 34, "dg-line"));
  s += at(1.4, tx(72, 178, "community", "dg-sub dg-human-text"));
  s += at(2.1, tx(320, AR.chunk ? 230 : 236, "split again", "dg-sub"));
  scenes.push(s);
}

// 4. A report for every community, written from the bottom up.
{
  let s = "";
  const bot = [14, 79, 144, 209, 274, 339];
  bot.forEach((x, i) => { s += at(i * 0.1, report(x, 170, 48, 34, "dg-human")); });
  const mid = [46, 176, 306];
  mid.forEach((x, i) => {
    s += at(0.9 + i * 0.1, arrow(bot[i * 2] + 24, 166, x + 20, 132) + arrow(bot[i * 2 + 1] + 24, 166, x + 30, 132));
    s += at(1.2 + i * 0.1, report(x, 92, 50, 36));
  });
  s += at(1.8, arrow(71, 88, 186, 54) + arrow(201, 88, 201, 54) + arrow(331, 88, 216, 54));
  s += at(2.1, report(171, 14, 60, 36));
  s += at(2.4, tx(246, 30, "the whole collection", "dg-sub", "start") + tx(200, 226, "one small cluster each, written first", "dg-sub"));
  scenes.push(s);
}

// 5. Global search: map over batches of reports, drop the zeros, reduce to one answer.
{
  let s = "";
  const xs = [14, 112, 210, 308], score = ["score 80", "score 45", "score 0", "score 60"];
  xs.forEach((x, i) => {
    s += at(i * 0.1, report(x, 12, 30, 34) + report(x + 22, 18, 30, 34) + report(x + 44, 24, 30, 34));
    s += at(0.6 + i * 0.1, arrow(x + 39, 62, x + 39, 88));
    s += at(0.9 + i * 0.15, node(x, 92, 78, 42, "answer", score[i], i === 2 ? "dg-ghost" : ""));
  });
  s += at(1.6, cross(249, 113, 14));
  s += at(1.9, arrow(53, 138, 170, 178) + arrow(151, 138, 190, 176) + arrow(347, 138, 230, 178));
  s += at(2.3, node(135, 180, 130, 44, "final answer", "", "dg-human", H_));
  scenes.push(s);
}

// 6. Local search: from the entities closest to the question, out to their neighbours.
{
  const far = [[30, 40], [70, 30], [190, 36], [220, 80], [30, 200], [200, 210], [230, 160], [40, 110]];
  const near = [[90, 80], [170, 90], [80, 160], [150, 180]];
  const c = [126, 126];
  let s = "";
  s += at(0, far.map(([x, y]) => ent(x, y, 4.5, "dg-ghost")).join("") +
    edge(30, 40, 70, 30, "dg-line dg-ghost") + edge(190, 36, 220, 80, "dg-line dg-ghost") + edge(30, 200, 80, 160, "dg-line dg-ghost") +
    edge(200, 210, 230, 160, "dg-line dg-ghost") + edge(40, 110, 90, 80, "dg-line dg-ghost") + edge(170, 90, 220, 80, "dg-line dg-ghost") +
    edge(70, 30, 90, 80, "dg-line dg-ghost") + edge(150, 180, 200, 210, "dg-line dg-ghost"));
  s += at(0.5, ent(c[0], c[1], 9, "dg-human") + tx(112, 130, "Scrooge", "dg-sub dg-human-text", "end"));
  s += at(1.0, near.map(([x, y]) => edge(c[0], c[1], x, y) + ent(x, y, 5)).join(""));
  s += at(1.6, box(286, 24, 104, 192) + tx(338, 46, "prompt", "dg-sub") +
    node(296, 60, 84, 30, "entities", "", "", "dg-sub") + node(296, 100, 84, 30, "relations", "", "", "dg-sub") +
    node(296, 140, 84, 30, "reports", "", "", "dg-sub") + node(296, 180, 84, 30, "chunks", "", "", "dg-sub"));
  s += at(2.1, arrow(184, 126, 280, 126, "dg-line dg-human"));
  scenes.push(s);
}

// 7. What it costs: a model call per chunk to build the index, and more reports at the lower levels.
{
  let s = "";
  [24, 66, 108, 150].forEach((y, i) => {
    s += at(i * 0.15, page(14, y, 60, 32, 1));
    s += at(0.3 + i * 0.15, arrow(78, y + 16, 100, y + 16) + node(104, y + 2, 64, 28, "model", "", "", "dg-sub"));
  });
  s += at(1.0, tx(91, 214, "one call per chunk", "dg-sub"));
  s += at(1.3, tx(306, 30, "reports read per question", "dg-sub"));
  [["top", 30], ["", 60], ["", 92], ["bottom", 124]].forEach(([n, w], i) => {
    const y = 52 + i * 38;
    s += at(1.5 + i * 0.2, (n ? tx(242, y + 16, n, "dg-sub", "end") : "") + box(252, y, w, 22, i === 0 ? "dg-human" : ""));
  });
  scenes.push(s);
}

// 8. When to use which.
{
  let s = "";
  s += at(0, tx(100, 24, "a few passages", "dg-sub"));
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    const k = r * 4 + c;
    s += at(0.1, box(30 + c * 36, 42 + r * 32, 28, 22, k === 1 || k === 6 ? "dg-human" : ""));
  }
  s += at(0.6, tx(100, 128, "vector RAG", "dg-label"));
  s += at(0.8, tx(300, 24, "the whole collection", "dg-sub"));
  s += at(1.0, report(276, 38, 48, 28) + [226, 276, 326].map((x) => report(x, 84, 48, 28)).join(""));
  s += at(1.2, line(300, 70, 250, 82) + line(300, 70, 300, 82) + line(300, 70, 350, 82));
  s += at(1.4, tx(300, 128, "GraphRAG", "dg-label"));
  s += at(2.0, box(80, 158, 240, 56, "dg-runtime") + tx(200, 182, "LazyGraphRAG", "dg-label") + tx(200, 200, "model only at question time", "dg-sub"));
  scenes.push(s);
}

// 9. Read further.
{
  const paper = (x, name, sub, d) => at(d,
    box(x, 50, 80, 118) + `<path class="dg-line" d="M${x + 64},50 L${x + 80},66"/>` +
    line(x + 10, 118, x + 68, 118, "dg-line dg-ghost") + line(x + 10, 134, x + 56, 134, "dg-line dg-ghost") +
    line(x + 10, 150, x + 62, 150, "dg-line dg-ghost") +
    tx(x + 40, 86, name, "dg-sub") + tx(x + 40, 104, sub, "dg-sub"));
  scenes.push(
    paper(14, "GraphRAG", "paper", 0) +
    paper(110, "GraphRAG", "docs", 0.2) +
    paper(206, "Lazy", "GraphRAG", 0.4) +
    paper(302, "Leiden", "paper", 0.6)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
