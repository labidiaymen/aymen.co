// One animated scene per slide of the lesson "How interpreters and compilers work".
//   node scripts/diagrams/compilers-scenes.mjs > scenes.html
//   node scripts/diagrams/compilers-scenes.mjs --ar > scenes-ar.html   (Arabic labels)
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or "sd"
// (draw the stroke) with a --d delay, and play when the lesson script marks the
// scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261212;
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
const AR = process.argv.includes("--ar") ? {"text": "نص", "machine code": "كود الآلة", "chip": "رقاقة", "tokens": "tokens", "tree": "الشجرة", "type check": "فحص الأنواع", "interpreter": "المفسّر", "on every run": "في كل تشغيل", "compiler": "المترجم", "once, when you build": "مرة واحدة، عند البناء", "runs alone": "يعمل وحده", "virtual": "آلة", "machine": "افتراضية", "a program that": "برنامج", "plays the chip": "يؤدّي دور الرقاقة", "each instruction simulated on every run": "كل تعليمة تُحاكى في كل تشغيل", "tsc checks and erases the types": "&#x2067;&#x2066;tsc&#x2069; يفحص الأنواع ويمحوها&#x2069;", "the output is another language": "الناتج لغة أخرى", "hot code": "كود كثير التشغيل", "runs often": "يعمل كثيرًا", "fast compilers": "مترجمان سريعان", "hottest code": "الأكثر تشغيلًا", "optimizing compiler": "مترجم مُحسِّن", "what runs with your code": "ما يعمل مع كودك", "your code": "كودك", "garbage collector": "جامع القمامة", "the runtime runs beside your code": "بيئة التشغيل تعمل بجانب كودك", "ahead of time": "مسبقًا", "just in time": "أثناء التشغيل", "engine compiles on the user's machine": "المحرّك يترجم على جهاز المستخدم", "handbook": "الدليل", "spec": "المواصفة", "agent": "الوكيل", "the new code": "الكود الجديد", "output": "ناتج"} : {};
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
// A page of code: a box with a folded corner and a few lines of text.
const page = (x, y, w, h, name, lines = [], d = 0, cls = "") => at(d,
  box(x, y, w, h, cls) + `<path class="dg-line" d="M${x + w - 18},${y} L${x + w},${y + 18}"/>` +
  tx(x + 10, y + 22, name, "dg-sub", "start") +
  lines.map((s, i) => tx(x + 10, y + 46 + i * 18, s, "dg-sub", "start")).join(""));
const chip = (x, y, s, d, cls = "") => at(d, box(x, y, 92, 64, cls) +
  [0, 1, 2, 3].map((i) => tick(x + 18 + i * 19, y - 7, 5) + tick(x + 18 + i * 19, y + 71, 5)).join("") +
  tx(x + 46, y + 38, s, cls ? "dg-label dg-human-text" : "dg-label"));

// 1. Code is text, and a chip runs machine code.
scenes.push(
  page(20, 58, 130, 108, "main.ts", ["let x = 2 + 3;", "console.log(x);"], 0) +
  at(0.6, arrow(158, 112, 238, 112)) +
  at(0.9, tx(198, 98, "?", "dg-label dg-human-text")) +
  chip(258, 80, "chip", 1.2) +
  at(1.7, tx(85, 194, "text", "dg-sub") + tx(304, 194, "machine code", "dg-sub"))
);


// 2. Reading the code: text, then tokens, then a tree.
{
  const toks = ["let", "x", "=", "2", "+", "3"];
  let row = "";
  toks.forEach((s, i) => row += box(24 + i * 44, 64, 38, 28) + tx(43 + i * 44, 83, s, "dg-label"));
  const n = (x, y, s, cls = "") => box(x - 18, y - 14, 36, 28, cls) + tx(x, y + 5, s, "dg-label");
  scenes.push(
    at(0, tx(24, 46, "tokens", "dg-sub", "start")) +
    at(0.3, row) +
    at(1.1, tx(292, 125, "tree", "dg-sub", "end")) +
    at(1.3, n(318, 120, "=") ) +
    at(1.6, line(308, 134, 290, 158) + line(328, 134, 346, 158)) +
    at(1.8, n(284, 172, "x") + n(352, 172, "+")) +
    at(2.1, line(344, 186, 330, 200) + line(360, 186, 374, 200)) +
    at(2.3, n(324, 214, "2") + n(380, 214, "3")) +
    at(2.8, box(24, 150, 200, 44, "dg-human") + tx(124, 177, "type check", "dg-label dg-human-text"))
  );
}


// 3. The interpreter runs the code as it reads it, every time.
scenes.push(
  page(20, 50, 120, 96, "main.ts", ["let x = 2 + 3;", "console.log(x);"], 0) +
  at(0.5, arrow(146, 98, 188, 98)) +
  at(0.8, box(194, 70, 120, 56, "dg-human") + tx(254, 103, "interpreter", "dg-label dg-human-text")) +
  at(1.3, arrow(318, 98, 356, 98) + tx(372, 104, "5", "dg-label")) +
  at(1.8, `<path class="dg-line dg-runtime sd" pathLength="1" d="M254,132 Q254,176 200,176 Q140,176 140,150"/>` + head(140, 150, 0, -1, "dg-line dg-runtime")) +
  at(2.2, tx(254, 204, "on every run", "dg-sub"))
);


// 4. The compiler translates once, and the chip runs the result.
scenes.push(
  page(8, 50, 124, 96, "main.c", ["int x = 2 + 3;"], 0) +
  at(0.5, arrow(136, 98, 156, 98)) +
  at(0.8, box(160, 74, 96, 48, "dg-human") + tx(208, 103, "compiler", "dg-label dg-human-text")) +
  at(1.3, arrow(260, 98, 286, 98)) +
  page(290, 62, 96, 72, "main", [], 1.5) +
  at(1.8, tx(338, 112, "0101", "dg-label")) +
  at(2.2, tx(208, 162, "once, when you build", "dg-sub")) +
  at(2.5, tx(338, 162, "runs alone", "dg-sub"))
);


// 5. Bytecode and a virtual machine: a program plays the chip.
scenes.push(
  page(4, 50, 122, 96, "main.ts", ["let x = 2 + 3;"], 0) +
  at(0.4, arrow(130, 98, 144, 98)) +
  at(0.6, box(148, 74, 96, 48) + tx(196, 103, "bytecode", "dg-label")) +
  at(1.0, arrow(248, 98, 268, 98)) +
  at(1.3, box(272, 58, 120, 80, "dg-human") + tx(332, 92, "virtual", "dg-label dg-human-text") + tx(332, 112, "machine", "dg-label dg-human-text")) +
  at(1.8, tx(332, 162, "a program that", "dg-sub") + tx(332, 178, "plays the chip", "dg-sub")) +
  at(2.2, tx(196, 214, "each instruction simulated on every run", "dg-sub"))
);

// 6. Compiling to another language: TypeScript out as JavaScript.
scenes.push(
  page(8, 50, 120, 112, "main.ts", ["let x: number", "&#160;&#160;= 2 + 3;"], 0) +
  at(0.5, arrow(132, 106, 152, 106)) +
  at(0.8, box(156, 82, 90, 48, "dg-human") + tx(201, 111, "tsc", "dg-label dg-human-text")) +
  at(1.2, arrow(250, 106, 270, 106)) +
  page(274, 50, 118, 112, "main.js", ["let x", "&#160;&#160;= 2 + 3;"], 1.4) +
  at(2.0, tx(201, 196, "tsc checks and erases the types", "dg-sub")) +
  at(2.4, tx(201, 220, "the output is another language", "dg-sub"))
);

// 7. JavaScript in V8: interpreted first. Code that runs often goes to the fast
// compilers, Sparkplug and Maglev. The hottest code goes to TurboFan. All three
// write machine code.
scenes.push(
  at(0, box(8, 20, 86, 36) + tx(51, 43, "bytecode", "dg-label")) +
  at(0.3, arrow(98, 38, 120, 38)) +
  at(0.5, box(124, 20, 96, 36) + tx(172, 43, "Ignition", "dg-label")) +
  at(0.6, tx(232, 43, "interpreter", "dg-sub", "start")) +
  at(1.0, arrow(172, 60, 196, 92)) +
  at(1.1, tx(196, 78, "runs often", "dg-sub", "start")) +
  at(1.3, box(122, 96, 150, 36) + tx(197, 119, "Sparkplug, Maglev", "dg-label")) +
  at(1.4, tx(280, 119, "fast compilers", "dg-sub", "start")) +
  at(1.9, arrow(236, 136, 286, 166, "dg-line dg-human")) +
  at(2.0, tx(226, 162, "hottest code", "dg-sub dg-human-text", "end")) +
  at(2.2, box(250, 170, 130, 36, "dg-human") + tx(315, 193, "TurboFan", "dg-label dg-human-text")) +
  at(2.3, tx(315, 226, "optimizing compiler", "dg-sub")) +
  at(2.7, arrow(246, 188, 176, 188) + tx(100, 192, "machine code", "dg-sub")) +
  // Sparkplug and Maglev write machine code too. A straight arrow, so the seeded
  // jitter of the scenes after this one stays the same.
  at(2.8, `<path class="dg-line sd" pathLength="1" d="M140,136 L108,178"/>` + head(108, 178, -32, 42))
);


// 8. The runtime runs with the program. The collector is part of V8, and V8 is part of Node.js.
scenes.push(
  at(0, box(20, 30, 360, 170, "dg-runtime") + tx(200, 52, "what runs with your code", "dg-sub")) +
  at(0.5, box(36, 104, 100, 40, "dg-human") + tx(86, 129, "your code", "dg-label dg-human-text")) +
  at(0.9, box(152, 66, 212, 122) + tx(258, 86, "Node.js", "dg-label")) +
  at(1.2, box(166, 98, 184, 78) + tx(258, 118, "V8", "dg-label")) +
  at(1.5, box(180, 130, 156, 34) + tx(258, 152, "garbage collector", "dg-label")) +
  at(2.0, tx(200, 226, "the runtime runs beside your code", "dg-sub"))
);


// 9. The trade-off: machine code fits one chip, a JIT compiles on the user's machine.
scenes.push(
  at(0, tx(20, 40, "ahead of time", "dg-sub", "start")) +
  page(20, 52, 84, 60, "main", [], 0.2) +
  at(0.6, arrow(108, 72, 150, 72) + box(154, 52, 92, 40) + tx(200, 77, "x86", "dg-label")) +
  at(0.9, arrow(108, 92, 150, 120) + box(154, 104, 92, 40, "dg-ghost") + tx(200, 129, "ARM", "dg-sub")) +
  at(1.3, cross(266, 124, 9)) +
  at(1.8, tx(20, 176, "just in time", "dg-sub", "start")) +
  at(2.0, box(20, 188, 360, 40, "dg-human") + tx(200, 213, "engine compiles on the user's machine", "dg-label dg-human-text"))
);

// 10. The spec is the new code: the code itself becomes an output.
{
  const step = (x, w, s, cls, d) => at(d, box(x, 82, w, 40, cls) + tx(x + w / 2, 107, s, cls ? "dg-label dg-human-text" : "dg-label"));
  scenes.push(
    step(6, 56, "spec", "dg-human", 0) +
    at(0.3, arrow(64, 102, 74, 102)) +
    step(76, 64, "agent", "", 0.5) +
    at(0.8, arrow(142, 102, 152, 102)) +
    step(154, 70, "main.ts", "", 1.0) +
    at(1.3, arrow(226, 102, 236, 102)) +
    step(238, 84, "compiler", "", 1.5) +
    at(1.8, arrow(324, 102, 334, 102)) +
    step(336, 56, "main", "", 2.0) +
    at(2.4, tx(50, 150, "the new code", "dg-sub dg-human-text") + tx(189, 150, "output", "dg-sub"))
  );
}

// 11. Read further.
{
  const paper = (x, y, name, sub, d) => at(d,
    box(x, y, 104, 128) + `<path class="dg-line" d="M${x + 80},${y} L${x + 104},${y + 24}"/>` +
    line(x + 14, y + 72, x + 90, y + 72, "dg-line dg-ghost") + line(x + 14, y + 88, x + 80, y + 88, "dg-line dg-ghost") +
    line(x + 14, y + 104, x + 86, y + 104, "dg-line dg-ghost") +
    tx(x + 52, y + 36, name) + tx(x + 52, y + 54, sub, "dg-sub"));
  scenes.push(
    paper(20, 46, "Crafting", "Interpreters", 0) +
    paper(148, 46, "V8", "Ignition", 0.3) +
    paper(276, 46, "TypeScript", "handbook", 0.6)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
