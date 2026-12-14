// One animated scene per slide of the explainer "How RAG works".
//   node scripts/diagrams/rag-scenes.mjs > scenes.html
//   node scripts/diagrams/rag-scenes.mjs --ar > scenes-ar.html   (Arabic labels)
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or
// "sd" (draw the stroke) with a --d delay, and play when the lesson script marks
// the scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261213;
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
// The Arabic page, when there is one, reuses the drawings with its own labels.
// The scenes are drawn left to right, so a label that mixes Arabic and Latin
// words goes in a right-to-left isolate (&#x2067; ... &#x2069;).
// The Arabic page reuses the drawings with its own labels. The scenes are laid
// out left to right (.ls-scene is direction: ltr), so a label that mixes Arabic
// and Latin is wrapped in a right-to-left isolate to keep its word order.
const AR = process.argv.includes("--ar") ? {"question": "السؤال", "your documents": "مستنداتك", "search": "بحث", "passages": "المقاطع", "model": "النموذج", "context": "السياق", "document": "مستند", "chunk": "مقطع", "embed": "نموذج", "vector index": "&#x2067;فهرس الـ vectors&#x2069;", "once, before any question": "مرة واحدة، قبل أي سؤال", "nearest chunks": "أقرب المقاطع", "instructions": "التعليمات", "answer": "الإجابة", "the passage": "المقطع", "error": "خطأ", "keywords": "كلمات مفتاحية", "meaning": "المعنى", "merge": "دمج", "rerank": "إعادة ترتيب", "top chunks": "أفضل المقاطع", "ACME, Q2 2023": "&#x2067;ACME، الربع الثاني 2023&#x2069;", "revenue grew 3%": "&#x2067;نمت الإيرادات 3%&#x2069;", "which company?": "أي شركة؟", "ACME revenue?": "&#x2067;إيرادات ACME؟&#x2069;", "agent": "الوكيل", "read file": "قراءة ملف", "paths, links": "مسارات، روابط", "only what it needs": "ما يحتاجه فقط", "paper": "ورقة بحثية", "docs": "توثيق"} : {};
// In Arabic the embedding model reads "نموذج" over "embedding", not "model" twice.
const EMB = AR.embed ? "embedding" : "model";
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
const DOTS = [[262, 70], [300, 58], [338, 82], [280, 112], [356, 120], [318, 150], [270, 176], [348, 186], [300, 200], [242, 136]];

const scenes = [];

// 0. The model does not know your documents: search finds passages, they go in the prompt.
scenes.push(
  at(0, node(14, 26, 96, 40, "question")) +
  at(0.2, page(14, 96, 44, 54) + page(36, 112, 44, 54) + page(58, 128, 44, 54) + tx(58, 206, "your documents", "dg-sub")) +
  at(0.7, arrow(104, 150, 146, 150) + node(150, 128, 76, 44, "search")) +
  at(1.2, arrow(230, 150, 262, 108, "dg-line dg-human") + arrow(114, 46, 262, 64)) +
  at(1.0, box(266, 30, 120, 100) + tx(326, 54, "prompt", "dg-sub") +
    box(278, 64, 96, 20) + tx(326, 78, "question", "dg-sub")) +
  at(1.5, box(278, 92, 96, 26, "dg-human") + tx(326, 109, "passages", HS)) +
  at(2.0, arrow(326, 134, 326, 166) + node(276, 170, 100, 40, "model"))
);

// 1. Small documents go in whole. A large collection does not fit.
{
  const ctx = (x, label) => `<path class="dg-line" d="M${x},30 L${x},200 L${x + 150},200 L${x + 150},30"/>` + tx(x + 75, 222, label, "dg-sub");
  let s = at(0, ctx(20, "context"));
  ["question", "document", "document", "document"].forEach((p, i) => {
    const y = 170 - i * 30;
    s += at(0.3 + i * 0.25, box(28, y, 134, 24) + tx(95, y + 16, p, "dg-sub"));
  });
  s += at(1.5, check(88, 56));
  s += at(0.2, ctx(230, "context"));
  for (let i = 0; i < 8; i++) {
    const y = 170 - i * 22;
    s += at(1.6 + i * 0.12, box(238 + (i % 2) * 4, y, 126, 18, i > 6 ? "dg-ghost" : "") + tx(303 + (i % 2) * 4, y + 13, i === 0 ? "question" : "document", "dg-sub"));
  }
  s += at(2.8, cross(200, 26, 7));
  scenes.push(s);
}

// 2. Build the index: cut into chunks, embed each one, store the vectors.
{
  let s = at(0, page(14, 70, 70, 100, 7) + tx(49, 190, "document", "dg-sub"));
  s += at(0.5, arrow(90, 120, 116, 120));
  [0, 1, 2].forEach((i) => { s += at(0.7 + i * 0.2, box(120, 70 + i * 36, 56, 28) + tx(148, 89 + i * 36, "chunk", "dg-sub")); });
  s += at(1.4, arrow(180, 120, 206, 120) + node(210, 96, 70, 48, "embed", EMB));
  s += at(1.9, arrow(284, 120, 306, 120));
  s += at(2.0, box(310, 50, 80, 140) + tx(350, 208, "vector index", "dg-sub"));
  [[330, 80], [362, 96], [340, 122], [370, 150], [328, 166]].forEach(([x, y], i) => { s += at(2.2 + i * 0.12, dot(x, y, i < 3 ? "dg-human" : "")); });
  s += at(2.9, tx(200, 230, "once, before any question", "dg-sub"));
  scenes.push(s);
}

// 3. Search at question time: the question becomes a point, the nearest chunks come back.
{
  let s = at(0, node(14, 30, 110, 40, "question"));
  s += at(0.4, arrow(69, 74, 69, 102) + node(24, 106, 90, 48, "embed", EMB));
  s += at(0, box(224, 36, 160, 184) + tx(304, 236, "vector index", "dg-sub"));
  DOTS.forEach(([x, y], i) => { s += at(0.2 + i * 0.05, dot(x, y, "")); });
  s += at(1.0, arrow(118, 130, 286, 130, "dg-line dg-human"));
  s += at(1.4, `<circle class="dg-box dg-human" cx="290" cy="130" r="5"/>`);
  s += at(1.8, `<circle class="dg-line dg-human sd" pathLength="1" cx="290" cy="130" r="40" style="stroke-dasharray:4 4"/>`);
  [[280, 112], [242, 136], [318, 150]].forEach(([x, y], i) => { s += at(2.2 + i * 0.15, dot(x, y, "dg-human")); });
  s += at(2.7, tx(170, 150, "nearest chunks", HS));
  scenes.push(s);
}

// 4. The chunks go into the prompt with the question. The model answers from them.
{
  let s = at(0, `<path class="dg-line" d="M20,22 L20,214 L180,214 L180,22"/>` + tx(100, 232, "prompt", "dg-sub"));
  const rows = [["question", ""], ["chunk", "dg-human"], ["chunk", "dg-human"], ["chunk", "dg-human"], ["instructions", ""]];
  rows.forEach(([p, c], i) => {
    const y = 180 - i * 34;
    s += at(0.3 + i * 0.25, box(30, y, 140, 26, c) + tx(100, y + 18, p, c ? HS : "dg-sub"));
  });
  s += at(1.7, arrow(186, 118, 226, 118) + node(230, 96, 70, 44, "model"));
  s += at(2.2, arrow(304, 118, 326, 118) + node(330, 96, 60, 44, "answer"));
  scenes.push(s);
}

// 5. Cite the source: the answer points to the passage it used.
{
  let s = at(0, box(14, 40, 170, 120) + tx(99, 178, "answer", "dg-sub"));
  s += at(0.3, line(26, 62, 160, 62, "dg-line dg-ghost") + line(26, 82, 120, 82, "dg-line dg-ghost") +
    line(26, 102, 150, 102, "dg-line dg-ghost") + line(26, 122, 100, 122, "dg-line dg-ghost"));
  s += at(0.9, box(126, 72, 26, 20, "dg-human") + tx(139, 87, "1", HS));
  s += at(0.4, page(240, 30, 140, 170, 0) + tx(310, 218, "document", "dg-sub"));
  s += at(0.6, [56, 76, 96, 136, 156, 176].map((y) => line(252, y, 362, y, "dg-line dg-ghost")).join(""));
  s += at(1.4, box(248, 106, 120, 22, "dg-human") + tx(308, 121, "the passage", HS));
  s += at(1.8, arrow(156, 84, 244, 116, "dg-line dg-human"));
  scenes.push(s);
}

// 6. Keywords and meaning, merged, then a reranker keeps the best.
{
  let s = at(0, node(10, 96, 92, 48, "error", "TS-999"));
  s += at(0.4, arrow(106, 110, 140, 70) + node(144, 46, 92, 44, "keywords", "BM25"));
  s += at(0.6, arrow(106, 130, 140, 170) + node(144, 150, 92, 44, "meaning", "embeddings"));
  s += at(1.2, arrow(240, 68, 258, 106) + arrow(240, 172, 258, 134));
  s += at(1.4, node(262, 98, 52, 44, "merge"));
  s += at(1.8, arrow(318, 120, 332, 120));
  s += at(1.9, node(336, 98, 58, 44, "rerank", "", "dg-human", H_));
  s += at(2.4, tx(365, 168, "top chunks", HS));
  scenes.push(s);
}

// 7. What goes wrong: a chunk loses its context, and search misses it.
{
  let s = at(0, box(14, 30, 160, 150) + tx(94, 198, "document", "dg-sub"));
  s += at(0.2, box(24, 40, 140, 30) + tx(94, 60, "ACME, Q2 2023", "dg-sub"));
  s += at(0.4, line(34, 90, 150, 90, "dg-line dg-ghost") + line(34, 104, 130, 104, "dg-line dg-ghost"));
  s += at(0.6, box(24, 124, 140, 30) + tx(94, 144, "revenue grew 3%", "dg-sub"));
  s += at(1.1, `<path class="dg-line dg-runtime sd" pathLength="1" d="M10,116 L180,116"/>`);
  s += at(1.4, arrow(178, 139, 222, 139) + box(226, 124, 150, 30) + tx(301, 144, "revenue grew 3%", "dg-sub"));
  s += at(1.8, tx(301, 172, "which company?", "dg-sub dg-fail-text"));
  s += at(2.2, node(226, 36, 150, 40, "ACME revenue?"));
  s += at(2.6, arrow(301, 80, 301, 116, "dg-line dg-fail") + cross(301, 98, 6));
  scenes.push(s);
}

// 8. Retrieval as a tool: the agent searches when it needs to, and reads what it finds.
{
  let s = at(0, node(14, 92, 90, 56, "agent"));
  s += at(0.5, arrow(108, 108, 176, 56) + node(180, 30, 92, 44, "search", "", "dg-human", H_));
  s += at(0.8, arrow(108, 132, 176, 182) + node(180, 164, 92, 44, "read file"));
  s += at(1.3, box(296, 24, 92, 196) + tx(342, 236, "paths, links", "dg-sub"));
  ["docs/", "api.md", "tests/", "faq", "wiki"].forEach((p, i) => { s += at(1.5 + i * 0.1, tx(342, 56 + i * 36, p, "dg-sub")); });
  s += at(2.0, arrow(276, 52, 292, 52) + arrow(276, 186, 292, 186));
  s += at(2.5, `<path class="dg-line dg-human sd" pathLength="1" d="M226,78 Q180,124 108,120"/>` + head(108, 120, -60, -2, "dg-line dg-human"));
  s += at(2.8, tx(214, 150, "only what it needs", HS));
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
    paper(14, "RAG", "paper", 0) +
    paper(110, "Contextual", "Retrieval", 0.2) +
    paper(206, "Citations", "docs", 0.4) +
    paper(302, "Context", "engineering", 0.6)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
