// One animated scene per slide of the lesson "What is an embedding".
//   node scripts/diagrams/embedding-scenes.mjs > scenes.html
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or "sd"
// (draw the stroke) with a --d delay, and play when the lesson script marks the
// scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261216;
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
const tx = (x, y, s, cls = "dg-label", a = "middle") => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${a}">${s}</text>`;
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

// A labelled point.
const pt = (x, y, s, cls = "", a = "start", dx = 8) =>
  `<circle class="ls-dot ${cls}" cx="${x}" cy="${y}" r="4"/>` + tx(x + (a === "end" ? -dx : dx), y + 4, s, cls ? "dg-sub dg-human-text" : "dg-sub", a);
// Two axes from (x0, y0).
const axes = (x0, y0, w, h) =>
  line(x0, y0, x0 + w, y0, "dg-line dg-ghost") + line(x0, y0, x0, y0 - h, "dg-line dg-ghost");

// 0. Text in, a list of numbers out.
{
  const hs = [18, 30, 10, 26, 34, 14, 22, 28];
  let vec = "";
  hs.forEach((h, i) => { vec += at(1.6 + i * 0.1, box(270 + i * 14, 140 - h, 10, h, "dg-human")); });
  scenes.push(
    at(0, box(14, 92, 92, 52) + tx(60, 123, "some text")) +
    at(0.4, arrow(112, 118, 140, 118)) +
    at(0.6, box(146, 86, 100, 64) + tx(196, 114, "embedding") + tx(196, 132, "model", "dg-sub")) +
    at(1.2, arrow(252, 118, 264, 118)) +
    at(1.4, line(266, 141, 384, 141, "dg-line dg-ghost")) + vec +
    at(2.6, tx(326, 168, "a list of numbers", "dg-sub")) +
    at(3.0, tx(200, 214, "a vector"))
  );
}

// 1. Each vector is a point; similar meanings land close together.
scenes.push(
  at(0, axes(30, 210, 340, 190)) +
  at(0.5, pt(96, 70, "cat") + pt(122, 92, "kitten") + pt(78, 104, "dog")) +
  at(1.2, pt(286, 146, "car") + pt(318, 170, "truck") + pt(262, 182, "bus")) +
  at(1.9, pt(300, 46, "invoice")) +
  at(2.4, `<ellipse class="dg-line dg-human sd" pathLength="1" cx="112" cy="88" rx="78" ry="38"/>` +
    `<ellipse class="dg-line dg-human sd" pathLength="1" cx="300" cy="164" rx="80" ry="38"/>`) +
  at(3.0, tx(200, 232, "close meaning, close point", "dg-sub"))
);

// 2. Close means similar: compare the angle between two vectors.
scenes.push(
  at(0, axes(40, 200, 330, 180)) +
  at(0.4, arrow(40, 200, 300, 70, "dg-line dg-human") + tx(308, 66, "question", "dg-sub dg-human-text", "start")) +
  at(0.9, arrow(40, 200, 290, 112) + tx(298, 116, "close", "dg-sub", "start")) +
  at(1.4, arrow(40, 200, 120, 40, "dg-line dg-ghost") + tx(126, 38, "far", "dg-sub", "start")) +
  at(2.0, `<path class="dg-line dg-human sd" pathLength="1" d="M150,145 Q157,153 156,161"/>` + tx(166, 186, "small angle", "dg-sub", "start")) +
  at(2.6, tx(200, 230, "a small angle means a close meaning", "dg-sub"))
);

// 3. Learned from use: words used in the same places end up close.
scenes.push(
  at(0, box(14, 34, 188, 34) + tx(108, 56, "the cat sat down", "dg-sub")) +
  at(0.4, box(14, 92, 188, 34) + tx(108, 114, "the dog sat down", "dg-sub")) +
  at(0.8, box(14, 150, 188, 34) + tx(108, 172, "the bus was late", "dg-sub")) +
  at(1.3, axes(236, 214, 150, 190)) +
  at(1.6, arrow(206, 51, 276, 84) + arrow(206, 109, 276, 100)) +
  at(2.2, pt(284, 86, "cat", "dg-human") + pt(284, 104, "dog", "dg-human")) +
  at(2.6, arrow(206, 167, 314, 176, "dg-line dg-ghost") + pt(322, 178, "bus")) +
  at(3.2, tx(108, 222, "used the same way, placed close", "dg-sub"))
);

// 4. Directions carry meaning: man to king points like woman to queen.
scenes.push(
  at(0, axes(30, 210, 340, 190)) +
  at(0.4, pt(90, 168, "man", "", "end") + pt(90, 82, "woman", "", "end")) +
  at(1.0, pt(260, 150, "king") + pt(260, 64, "queen", "dg-human")) +
  at(1.6, arrow(96, 166, 252, 151, "dg-line dg-human")) +
  at(2.2, arrow(96, 80, 252, 65, "dg-line dg-human")) +
  at(2.8, tx(200, 232, "king - man + woman lands near queen", "dg-sub"))
);

// 5. Search by meaning: embed documents once, embed the question, take the nearest.
{
  let docs = "";
  [[250, 60], [276, 92], [340, 70], [300, 150], [356, 172], [262, 188], [330, 120]].forEach(([x, y], i) => {
    docs += at(0.8 + i * 0.1, `<circle class="ls-dot" cx="${x}" cy="${y}" r="4"/>`);
  });
  scenes.push(
    at(0, box(14, 40, 70, 44) + box(20, 48, 70, 44) + box(26, 56, 70, 44) + tx(61, 120, "documents", "dg-sub")) +
    at(0.4, arrow(104, 78, 220, 100) + tx(158, 64, "embedded once", "dg-sub")) +
    at(0.6, box(226, 34, 160, 176, "dg-runtime")) + docs +
    at(1.8, box(14, 160, 100, 34, "dg-human") + tx(64, 182, "question", "dg-label dg-human-text")) +
    at(2.2, arrow(120, 177, 312, 136, "dg-line dg-human")) +
    at(2.5, `<circle class="ls-dot" cx="318" cy="134" r="4.5" style="fill:var(--accent)"/>`) +
    at(2.9, `<ellipse class="dg-line dg-human sd" pathLength="1" cx="318" cy="132" rx="30" ry="28"/>`) +
    at(3.3, tx(306, 228, "the nearest come back", "dg-sub"))
  );
}

// 6. Retrieval for agents: search, add the passages to the prompt, answer.
scenes.push(
  at(0, box(14, 30, 92, 40) + tx(60, 55, "question")) +
  at(0.4, arrow(110, 50, 146, 50)) +
  at(0.6, box(150, 30, 92, 40) + tx(196, 55, "search")) +
  at(1.0, arrow(246, 50, 282, 50)) +
  at(1.2, box(286, 22, 100, 56, "dg-human") + tx(336, 46, "passages", "dg-label dg-human-text") + tx(336, 64, "closest ones", "dg-sub")) +
  at(1.7, arrow(336, 84, 280, 132)) +
  at(1.9, box(130, 112, 144, 70) + tx(202, 134, "prompt", "dg-sub") + line(146, 150, 220, 150, "dg-line dg-human") + line(146, 166, 254, 166, "dg-line dg-ghost")) +
  at(2.5, arrow(126, 148, 98, 148)) +
  at(2.7, box(14, 124, 80, 48) + tx(54, 153, "model")) +
  at(3.2, tx(200, 222, "the answer starts from what was found", "dg-sub"))
);

// 7. Limits: two models, two spaces that cannot be compared.
scenes.push(
  at(0, box(14, 30, 160, 150) + tx(94, 200, "model A", "dg-sub") + pt(60, 80, "cat")) +
  at(0.6, box(226, 30, 160, 150) + tx(306, 200, "model B", "dg-sub") + pt(330, 150, "cat", "", "end")) +
  at(1.2, `<path class="dg-line dg-fail sd" pathLength="1" d="M60,74 Q190,0 324,146"/>`) +
  at(1.8, tx(200, 22, "not comparable", "dg-label dg-fail-text")) +
  at(2.6, tx(200, 230, "similar is not the same as true", "dg-label"))
);

// 8. Read further: the papers behind the slides.
{
  const paper = (x, name, sub, d) => at(d,
    box(x, 50, 86, 118) + `<path class="dg-line" d="M${x + 66},50 L${x + 86},70"/>` +
    line(x + 12, 118, x + 74, 118, "dg-line dg-ghost") + line(x + 12, 134, x + 64, 134, "dg-line dg-ghost") +
    line(x + 12, 150, x + 70, 150, "dg-line dg-ghost") +
    tx(x + 43, 86, name) + tx(x + 43, 104, sub, "dg-sub"));
  scenes.push(
    paper(12, "word2vec", "words", 0) +
    paper(108, "Analogies", "directions", 0.25) +
    paper(204, "SBERT", "sentences", 0.5) +
    paper(300, "RAG", "retrieval", 0.75) +
    at(1.3, tx(200, 214, "the details, at the source"))
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
