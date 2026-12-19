// One animated scene per slide of the lesson "What is a neural network".
//   node scripts/diagrams/neural-networks-scenes.mjs > scenes.html
// Or paste the page and its card at once:
//   python3 scripts/diagrams/paste-scenes.py neural-networks-scenes.mjs site/explain/neural-networks.njk - neural-networks.svg -
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or "sd"
// (draw the stroke) with a --d delay, and play when the lesson script marks the
// scene "is-on". Seeded, so re-running prints byte-identical output.
// The numbers in these drawings are made up to show the idea, not measured.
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
// paper names stay English.
const AR = process.argv.includes("--ar") ? {
  "numbers in": "أرقام تدخل",
  "numbers out": "أرقام تخرج",
  "network": "الشبكة",
  "bias 0.1": "⁧الانحياز 0.1⁩",
  "sum 0.2": "⁧المجموع 0.2⁩",
  "squash": "الضغط",
  "input": "المُدخل",
  "hidden": "مخفية",
  "output": "المُخرَج",
  "no squash: a straight line": "بلا ضغط: خط مستقيم",
  "with squash: a curve": "مع الضغط: منحنى",
  "the weights: all it has learned": "الأوزان: كل ما تعلّمته",
  "its answer": "جوابها",
  "the right answer": "الجواب الصحيح",
  "cost 0.09": "⁧التكلفة 0.09⁩",
  "layer 1": "⁧الطبقة 1⁩",
  "layer 2": "⁧الطبقة 2⁩",
  "layer 3": "⁧الطبقة 3⁩",
  "cost": "التكلفة",
  "forward: the answer": "إلى الأمام: الجواب",
  "backward: which way to move each weight": "إلى الخلف: اتجاه تحريك كل وزن",
  "a weight": "وزن",
  "the steps go down the cost": "الخطوات تنزل على منحنى التكلفة",
  "a lower cost": "تكلفة أدنى",
  "the weights": "الأوزان",
  "worse": "أسوأ",
  "better": "أفضل",
  "a small step toward the better copies": "خطوة صغيرة نحو النسخ الأفضل",
  "backpropagation": "الانتشار العكسي",
  "evolution strategies": "استراتيجيات التطور",
  "needs": "المطلوب",
  "gives": "الناتج",
  "a differentiable": "مسار قابل للاشتقاق",
  "path to the cost": "حتى التكلفة",
  "a direction for": "اتجاه",
  "every weight": "لكل وزن",
  "only a score": "درجة فقط",
  "a step from": "خطوة من",
  "many tries": "تجارب كثيرة",
  "names given at random": "أسماء عشوائية",
  "dog": "كلب",
  "car": "سيارة",
  "cat": "قطة",
  "ship": "سفينة",
  "learned by heart": "حفظتها عن ظهر قلب",
  "a new picture": "صورة جديدة",
  "right by chance only": "تصيب بالصدفة فقط",
} : {};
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

// A neuron: a small circle.
const node = (x, y, r = 9, cls = "dg-line") => `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}" fill="none"/>`;
// Every node of one column wired to every node of the next.
const wires = (a, b, cls = "dg-line dg-ghost") => a.flatMap(([x1, y1]) => b.map(([x2, y2]) => line(x1 + 9, y1, x2 - 9, y2, cls))).join("");
const column = (x, n, top, gap) => Array.from({ length: n }, (_, i) => [x, top + i * gap]);

const scenes = [];

// 1. Numbers in, numbers out.
{
  const ins = ["0.5", "−1", "0.2"], outs = ["0.9", "0.1"];
  let out = at(0, tx(60, 30, "numbers in", "dg-sub") + tx(340, 30, "numbers out", "dg-sub"));
  ins.forEach((s, i) => out += at(0.2 + i * 0.12, tok(30, 60 + i * 50, 60, s)));
  out += at(0.7, arrow(96, 125, 140, 125) + box(144, 95, 112, 60, "dg-human") + tx(200, 130, "network", "dg-label dg-human-text"));
  out += at(1.1, arrow(260, 125, 304, 125));
  outs.forEach((s, i) => out += at(1.3 + i * 0.12, tok(310, 80 + i * 60, 60, s)));
  scenes.push(out);
}

// 2. One neuron: multiply, add with the bias, squash.
{
  scenes.push(
    at(0, tok(14, 52, 50, "0.5") + tok(14, 152, 50, "−1")) +
    at(0.3, line(68, 67, 170, 112) + tx(112, 76, "× 0.8", "dg-sub")) +
    at(0.5, line(68, 167, 170, 128) + tx(112, 168, "× 0.3", "dg-sub")) +
    at(0.8, node(186, 120, 18, "dg-line dg-human") + tx(186, 125, "+", "dg-label dg-human-text") + tx(186, 162, "bias 0.1", "dg-sub")) +
    at(1.2, arrow(206, 120, 236, 120) + box(240, 104, 64, 32) + tx(272, 125, "tanh")) +
    at(1.6, arrow(308, 120, 330, 120) + tok(334, 105, 54, "0.197", "dg-human", "dg-label dg-human-text")) +
    at(1.9, tx(186, 62, "sum 0.2", "dg-sub dg-human-text") + tx(272, 92, "squash", "dg-sub"))
  );
}

// 3. Layers: input, hidden, output. The hidden layer is the one nobody gives an answer to.
{
  const a = column(70, 3, 70, 50), b = column(200, 4, 45, 50), c = column(330, 2, 95, 50);
  let out = at(0, a.map(([x, y]) => node(x, y)).join("") + tx(70, 222, "input", "dg-sub"));
  out += at(0.4, wires(a, b)) + at(0.8, b.map(([x, y]) => node(x, y, 9, "dg-line dg-human")).join("") + tx(200, 222, "hidden", "dg-sub dg-human-text"));
  out += at(1.2, wires(b, c)) + at(1.6, c.map(([x, y]) => node(x, y)).join("") + tx(330, 222, "output", "dg-sub"));
  scenes.push(out);
}

// 4. Why the squash: without it the layers add up to a straight line, with it a curve.
{
  const panel = (x, label, curve, cls, tcls, d) => at(d,
    line(x, 190, x + 160, 190, "dg-line dg-ghost") + line(x, 190, x, 50, "dg-line dg-ghost") +
    `<path class="${cls} sd" pathLength="1" d="${curve}"/>` + tx(x + 80, 222, label, tcls));
  scenes.push(
    panel(20, "no squash: a straight line", "M24,180 L176,70", "dg-line", "dg-sub", 0) +
    panel(220, "with squash: a curve", "M224,178 C262,178 270,70 300,72 C330,74 338,150 376,120", "dg-line dg-human", "dg-sub dg-human-text", 0.8)
  );
}

// 5. The weights are what it learned: a list of numbers, random at the start.
{
  const a = column(90, 3, 40, 34), b = column(190, 3, 40, 34), c = column(290, 2, 57, 34);
  let out = at(0, a.map(([x, y]) => node(x, y, 7)).join("") + wires(a, b) + b.map(([x, y]) => node(x, y, 7)).join("") + wires(b, c) + c.map(([x, y]) => node(x, y, 7)).join(""));
  const w = ["0.8", "−1.2", "0.3", "2.1", "−0.4", "0.9", "..."];
  w.forEach((s, i) => out += at(0.6 + i * 0.08, tok(30 + i * 50, 156, 44, s, i === 6 ? "dg-ghost" : "dg-human", "dg-label dg-human-text")));
  scenes.push(out + at(1.4, tx(200, 214, "the weights: all it has learned", "dg-sub dg-human-text")));
}

// 6. A cost: one number for how wrong the answer is.
{
  scenes.push(
    at(0, box(20, 70, 100, 50) + tx(70, 100, "network")) +
    at(0.3, arrow(124, 95, 168, 95) + tok(172, 80, 70, "0.7") + tx(207, 66, "its answer", "dg-sub")) +
    at(0.6, tok(172, 150, 70, "1.0") + tx(207, 206, "the right answer", "dg-sub")) +
    at(1.0, line(250, 95, 280, 125) + line(250, 165, 280, 135)) +
    at(1.3, box(284, 108, 104, 44, "dg-human") + tx(336, 135, "cost 0.09", "dg-label dg-human-text")) +
    at(1.6, tx(336, 180, "(1.0 − 0.7)²", "dg-sub dg-human-text"))
  );
}

// 7. Backpropagation: the answer goes forward, the blame comes back, layer by layer.
{
  const xs = [60, 160, 260, 360];
  let out = "";
  xs.forEach((x, i) => out += at(i * 0.15, box(x - 30, 90, 60, 60) + tx(x, 125, i === 3 ? "cost" : `layer ${i + 1}`, "dg-sub")));
  out += at(0.7, arrow(40, 70, 380, 70) + tx(210, 52, "forward: the answer", "dg-sub"));
  out += at(1.3, arrow(380, 172, 40, 172, "dg-line dg-human") + tx(210, 200, "backward: which way to move each weight", "dg-sub dg-human-text"));
  scenes.push(out);
}

// 8. Gradient descent: small steps down the cost, into the nearest valley.
// A lower valley is there, and the steps never reach it.
{
  const P = [[30, 50], [80, 55], [110, 150], [150, 150]];
  const bez = (t) => [0, 1].map((k) => r1((1 - t) ** 3 * P[0][k] + 3 * (1 - t) ** 2 * t * P[1][k] + 3 * (1 - t) * t ** 2 * P[2][k] + t ** 3 * P[3][k]));
  let out = at(0, line(30, 212, 385, 212, "dg-line dg-ghost") + line(30, 212, 30, 30, "dg-line dg-ghost") +
    tx(385, 232, "a weight", "dg-sub", "end") + tx(40, 26, "cost", "dg-sub", "start") +
    `<path class="dg-line sd" pathLength="1" d="M30,50 C80,55 110,150 150,150 C190,150 200,95 240,95 C285,95 290,200 330,200 C360,200 372,120 385,90"/>`);
  [0.15, 0.35, 0.55, 0.72, 0.86, 1].forEach((t, i) => { const [x, y] = bez(t); out += at(0.8 + i * 0.22, `<circle class="ls-dot" cx="${x}" cy="${y}" r="5"/>`); });
  out += at(2.2, tx(130, 232, "the steps go down the cost", "dg-sub dg-human-text"));
  out += at(2.6, tx(330, 60, "a lower cost", "dg-sub") + arrow(330, 70, 330, 188, "dg-line dg-ghost"));
  scenes.push(out);
}

// 9. Evolution strategies: copies with small random changes, move toward the better ones.
{
  const c = [200, 130];
  const copies = [[130, 70, "worse"], [270, 70, "better"], [120, 190, "worse"], [285, 185, "better"]];
  let out = at(0, `<circle class="ls-dot" cx="${c[0]}" cy="${c[1]}" r="7"/>` + tx(188, 134, "the weights", "dg-sub", "end"));
  copies.forEach(([x, y, s], i) => out += at(0.4 + i * 0.2, line(c[0], c[1], x, y, "dg-line dg-ghost") + node(x, y, 6, s === "better" ? "dg-line dg-human" : "dg-line") +
    tx(x, y < 130 ? y - 14 : y + 24, s, s === "better" ? "dg-sub dg-human-text" : "dg-sub")));
  out += at(1.6, arrow(208, 130, 250, 130, "dg-line dg-human") + tx(200, 30, "a small step toward the better copies", "dg-sub dg-human-text"));
  scenes.push(out);
}

// 10. Side by side: what each needs, and what it gives.
{
  const two = (x, y, [a, b]) => tx(x, y, a, "dg-sub") + (b ? tx(x, y + 16, b, "dg-sub") : "");
  const col = (x, title, need, give, d, cls = "") => at(d,
    box(x, 30, 182, 40, cls) + tx(x + 91, 55, title, cls ? "dg-label dg-human-text" : "dg-label") +
    tx(x + 91, 100, "needs", "dg-label") + two(x + 91, 122, need) +
    tx(x + 91, 170, "gives", "dg-label") + two(x + 91, 192, give));
  scenes.push(
    col(12, "backpropagation", ["a differentiable", "path to the cost"], ["a direction for", "every weight"], 0, "dg-human") +
    col(206, "evolution strategies", ["only a score"], ["a step from", "many tries"], 0.8)
  );
}

// 11. The cost is the only teacher: random labels, learned by heart, chance on new pictures.
{
  const labels = ["dog", "car", "cat", "ship"];
  let out = at(0, tx(110, 26, "names given at random", "dg-sub"));
  labels.forEach((s, i) => out += at(0.2 + i * 0.12, box(30 + (i % 2) * 90, 40 + Math.floor(i / 2) * 76, 70, 50) + tx(65 + (i % 2) * 90, 106 + Math.floor(i / 2) * 76, s, "dg-sub")));
  out += at(1.0, tx(110, 222, "learned by heart", "dg-sub dg-human-text"));
  out += at(1.4, box(270, 80, 90, 70, "dg-ghost") + tx(315, 122, "?", "dg-label"));
  out += at(1.8, tx(315, 26, "a new picture", "dg-sub") + tx(315, 182, "right by chance only", "dg-sub dg-human-text"));
  scenes.push(out);
}

// 12. Read further: the sources.
{
  const paper = (x, name, sub, d) => at(d,
    box(x, 50, 84, 118) + `<path class="dg-line" d="M${x + 68},50 L${x + 84},66"/>` +
    line(x + 10, 128, x + 72, 128, "dg-line dg-ghost") + line(x + 10, 142, x + 64, 142, "dg-line dg-ghost") +
    line(x + 10, 156, x + 68, 156, "dg-line dg-ghost") +
    `<text class="dg-label" x="${x + 42}" y="92" text-anchor="middle" style="font-size:11px">${name}</text>` + tx(x + 42, 110, sub, "dg-sub"));
  scenes.push(
    paper(12, "Backprop", "1986", 0) +
    paper(110, "Deep", "Learning", 0.2) +
    paper(208, "Random", "labels", 0.4) +
    paper(306, "Evolution", "strategies", 0.6)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
