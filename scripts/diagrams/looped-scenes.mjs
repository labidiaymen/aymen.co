// One animated scene per slide of the lesson "What is a looped transformer".
//   node scripts/diagrams/looped-scenes.mjs > scenes.html
//   node scripts/diagrams/looped-scenes.mjs --ar > scenes-ar.html   (Arabic labels)
// Or paste both pages and both cards at once:
//   python3 scripts/diagrams/paste-scenes.py looped-scenes.mjs site/explain/looped-transformer.njk site/ar/explain/looped-transformer.njk looped.svg ar/looped-transformer.svg
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or "sd"
// (draw the stroke) with a --d delay, and play when the lesson script marks the
// scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261220;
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
// paper names stay English.
const AR = process.argv.includes("--ar") ? {"a standard model": "نموذج عادي", "a looped model": "نموذج حلقي", "block": "الكتلة", "each layer once": "كل طبقة مرة واحدة", "the same weights again": "الأوزان نفسها مرة أخرى", "input": "الإدخال", "runs once": "مرة واحدة", "recurrent": "المتكررة", "every loop": "في كل حلقة", "output": "الإخراج", "fed in again": "تُدخل من جديد", "a reasoning model writes it out": "نموذج الاستدلال يكتب تفكيره", "answer": "الإجابة", "a looped model thinks inside": "النموذج الحلقي يفكر في داخله", "nearly": "تكاد", "matches": "تضاهي", "few weights, many passes": "أوزان قليلة، تمريرات كثيرة", "many weights, one pass": "أوزان كثيرة، تمريرة واحدة", "you choose the loops": "تختار عدد الحلقات", "quick": "سريع", "hard": "صعب", "one loop": "حلقة واحدة", "more loops": "حلقات أكثر", "work for one token": "⁧العمل لـ token واحد⁩", "four loops": "أربع حلقات", "a cache for every loop": "⁧KV cache لكل حلقة⁩", "last loop only": "الحلقة الأخيرة فقط", "grows with the loops": "يكبر مع الحلقات", "same size as no loops": "بحجم نموذج بلا حلقات", "standard": "عادي", "looped": "حلقي", "storing facts": "حفظ الحقائق", "combining facts": "الجمع بين الحقائق", "the idea": "الفكرة", "thoughts": "الأفكار", "depth": "العمق", "exit gate": "بوابة الخروج", "loop count": "عدد الحلقات", "layer 1": "⁧الطبقة 1⁩", "layer 2": "⁧الطبقة 2⁩", "layer 3": "⁧الطبقة 3⁩", "layer 4": "⁧الطبقة 4⁩"} : {};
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

// A loop drawn above a block: an arc from its right end back to its left end.
const loop = (x, y, w, h = 26, cls = "dg-line dg-human") => arc(x + w - 14, y - 3, x + 14, y - 3, h, cls);

const scenes = [];

// 1. One block, many passes: a stack of different layers run once, against one block run again.
{
  let out = at(0, tx(85, 26, "a standard model", "dg-sub") + tx(305, 26, "a looped model", "dg-sub"));
  for (let i = 0; i < 4; i++) out += at(0.2 + i * 0.15, box(30, 40 + i * 38, 110, 28) + tx(85, 59 + i * 38, `layer ${i + 1}`));
  for (let i = 0; i < 3; i++) out += at(0.3 + i * 0.15, arrow(85, 70 + i * 38, 85, 76 + i * 38));
  out += at(1.0, box(250, 104, 110, 40, "dg-human") + tx(305, 129, "block", "dg-label dg-human-text"));
  out += at(1.4, loop(250, 104, 110, 46));
  scenes.push(out + at(2.0, tx(85, 212, "each layer once", "dg-sub") + tx(305, 212, "the same weights again", "dg-sub dg-human-text")));
}

// 2. Three parts: the input block runs once, the recurrent block once per loop, the output block once.
// Before every loop, the output of the input block is fed in again.
{
  scenes.push(
    at(0, box(14, 110, 90, 40) + tx(59, 135, "input") + tx(59, 98, "runs once", "dg-sub")) +
    at(0.3, arrow(108, 130, 146, 130)) +
    at(0.5, box(150, 110, 100, 40, "dg-human") + tx(200, 135, "recurrent", "dg-label dg-human-text")) +
    at(0.9, loop(150, 110, 100, 52) + tx(200, 40, "every loop", "dg-sub dg-human-text")) +
    at(1.3, arrow(254, 130, 292, 130)) +
    at(1.5, box(296, 110, 90, 40) + tx(341, 135, "output") + tx(341, 98, "runs once", "dg-sub")) +
    at(2.0, `<path class="dg-line dg-runtime sd" pathLength="1" d="M59,154 Q120,214 186,156"/>` + head(186, 156, 186 - 120, 156 - 214, "dg-line dg-runtime")) +
    at(2.3, tx(122, 222, "fed in again", "dg-sub dg-human-text"))
  );
}

// 3. Thinking without words: a reasoning model writes its thinking out, a looped model loops inside.
{
  let out = at(0, tx(14, 30, "a reasoning model writes it out", "dg-sub", "start"));
  for (let i = 0; i < 8; i++) out += at(0.2 + i * 0.1, box(14 + i * 34, 44, 26, 22, "dg-ghost"));
  out += at(1.1, box(300, 40, 86, 30, "dg-human") + tx(343, 60, "answer", "dg-label dg-human-text"));
  out += at(1.4, tx(14, 136, "a looped model thinks inside", "dg-sub", "start"));
  out += at(1.6, box(14, 166, 60, 30) + tx(44, 186, "token"));
  out += at(1.8, arrow(78, 181, 116, 181) + box(120, 162, 100, 38, "dg-human") + tx(170, 186, "block", "dg-label dg-human-text"));
  out += at(2.1, loop(120, 162, 100, 22));
  out += at(2.4, arrow(224, 181, 296, 181) + box(300, 166, 86, 30, "dg-human") + tx(343, 186, "answer", "dg-label dg-human-text"));
  scenes.push(out);
}

// 4. Small but deep: a short block looped many times nearly matches a model as deep as all its loops.
{
  let out = at(0, box(40, 96, 110, 50, "dg-human") + tx(95, 126, "block", "dg-label dg-human-text"));
  out += at(0.4, loop(40, 96, 110, 40));
  out += at(0.9, tx(200, 112, "nearly", "dg-sub") + tx(200, 134, "matches", "dg-sub"));
  for (let i = 0; i < 6; i++) out += at(1.1 + i * 0.1, box(250, 30 + i * 28, 110, 22));
  scenes.push(out + at(2.0, tx(95, 214, "few weights, many passes", "dg-sub dg-human-text") + tx(305, 214, "many weights, one pass", "dg-sub")));
}

// 5. Choose the depth: the same model, one loop for a quick request, more for a hard one.
{
  scenes.push(
    at(0, tx(200, 28, "you choose the loops", "dg-sub") + tok(14, 62, 80, "quick") + arrow(98, 77, 146, 77)) +
    at(0.3, box(150, 58, 100, 38) + tx(200, 82, "block") + loop(150, 58, 100, 20, "dg-line dg-ghost")) +
    at(0.6, tx(268, 82, "one loop", "dg-sub", "start")) +
    at(1.0, tok(14, 168, 80, "hard") + arrow(98, 183, 146, 183)) +
    at(1.3, box(150, 164, 100, 38, "dg-human") + tx(200, 188, "block", "dg-label dg-human-text")) +
    at(1.6, loop(150, 164, 100, 18) + loop(150, 164, 100, 32) + loop(150, 164, 100, 46)) +
    at(2.1, tx(268, 188, "more loops", "dg-sub dg-human-text", "start"))
  );
}

// 6. Each loop costs: the work for one token with one loop, and with four.
{
  const row = (y, n, d, label, cls) => {
    let s = tx(14, y + 20, label, cls === "dg-human" ? "dg-sub dg-human-text" : "dg-sub", "start") + box(110, y, 30, 30);
    for (let i = 0; i < n; i++) s += box(144 + i * 54, y, 50, 30, cls);
    s += box(144 + n * 54, y, 30, 30);
    return at(d, s);
  };
  scenes.push(
    at(0, tx(200, 36, "work for one token", "dg-sub")) +
    row(60, 1, 0.3, "one loop", "") +
    row(130, 4, 1.0, "four loops", "dg-human")
  );
}

// 7. The cache: a KV cache for every loop grows with the loops. Dory keeps the last loop only.
{
  let out = at(0, tx(100, 36, "a cache for every loop", "dg-sub") + tx(300, 36, "last loop only", "dg-sub dg-human-text"));
  for (let r = 0; r < 4; r++) {
    let cells = "";
    for (let i = 0; i < 5; i++) cells += box(28 + i * 30, 58 + r * 32, 24, 22);
    out += at(0.3 + r * 0.25, cells);
  }
  let last = "";
  for (let i = 0; i < 5; i++) last += box(228 + i * 30, 106, 24, 22, "dg-human");
  out += at(1.5, last);
  scenes.push(out + at(2.0, tx(100, 208, "grows with the loops", "dg-sub") + tx(300, 208, "same size as no loops", "dg-sub dg-human-text")));
}

// 8. Knowledge needs weights: looping stores no more facts, it helps combine them.
{
  const base = 176;
  const bar = (x, h, d, cls = "") => at(d, box(x, base - h, 34, h, cls));
  scenes.push(
    at(0, line(24, base, 176, base, "dg-line dg-ghost") + line(214, base, 376, base, "dg-line dg-ghost")) +
    bar(40, 80, 0.3) + bar(110, 80, 0.5) +
    bar(230, 60, 1.1) + bar(300, 112, 1.3, "dg-human") +
    at(0.7, tx(57, 194, "standard", "dg-sub") + tx(127, 194, "looped", "dg-sub") + tx(100, 222, "storing facts", "dg-label")) +
    at(1.5, tx(247, 194, "standard", "dg-sub") + tx(317, 194, "looped", "dg-sub dg-human-text") + tx(290, 222, "combining facts", "dg-label"))
  );
}

// 9. Read further: the papers behind the slides, oldest first.
{
  const paper = (x, name, sub, d) => at(d,
    box(x, 50, 68, 118) + `<path class="dg-line" d="M${x + 52},50 L${x + 68},66"/>` +
    line(x + 9, 128, x + 59, 128, "dg-line dg-ghost") + line(x + 9, 142, x + 52, 142, "dg-line dg-ghost") +
    line(x + 9, 156, x + 56, 156, "dg-line dg-ghost") +
    `<text class="dg-label" x="${x + 34}" y="92" text-anchor="middle" style="font-size:11px">${AR[name] ?? name}</text>` + tx(x + 34, 110, sub, "dg-sub"));
  scenes.push(
    paper(11, "Universal", "the idea", 0) +
    paper(89, "Recurrent", "depth", 0.2) +
    paper(167, "Latent", "thoughts", 0.4) +
    paper(245, "Ouro", "exit gate", 0.6) +
    paper(323, "Dory", "loop count", 0.8)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
