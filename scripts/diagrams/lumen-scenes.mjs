// One animated scene per slide of the lesson "How Lumen compiles TypeScript".
//   node scripts/diagrams/lumen-scenes.mjs > scenes.html
//   node scripts/diagrams/lumen-scenes.mjs --ar > scenes-ar.html   (Arabic labels)
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or "sd"
// (draw the stroke) with a --d delay, and play when the lesson script marks the
// scene "is-on". Seeded, so re-running prints byte-identical output.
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
// The Arabic page, if one is written, reuses the drawings with its own labels.
// Numbers and format names stay as they are. A label that mixes Arabic and
// Latin is wrapped in an RTL isolate, because the scenes are laid out left to right.
const AR = process.argv.includes("--ar") ? {"a binary, no engine": "ملف تنفيذي، بلا محرّك", "main, native": "&#x2067;main، أصلي&#x2069;", "prototypes": "prototypes", "left out": "مستبعدة", "dynamic shapes": "أشكال ديناميكية", "division": "قسمة", "regex": "تعبير نمطي", "the token before the slash decides": "&#x2067;الـ token الذي يسبق الشرطة يقرّر&#x2069;", "the AST": "الشجرة", "max for int": "&#x2067;&#x2066;max&#x2069; لـ &#x2066;int&#x2069;&#x2069;", "max for string": "&#x2067;&#x2066;max&#x2069; لـ &#x2066;string&#x2069;&#x2069;", "one specialized copy for each type": "نسخة مخصّصة لكل نوع", "s = &quot;&quot;, then only s = s + x": "&#x2067;&#x2066;s = &quot;&quot;&#x2069;، ثم &#x2066;s = s + x&#x2069; فقط&#x2069;", "a new string each time": "سلسلة جديدة كل مرة", "one buffer": "مخزن مؤقت واحد", "reused and extended": "يُعاد استخدامه ويُمدّ", "same result, fewer allocations": "النتيجة نفسها، وتخصيص أقل للذاكرة", "front end": "الواجهة الأمامية", "Zig and LLVM": "&#x2067;Zig وLLVM&#x2069;", "function": "الدالة", "stays: on the stack": "يبقى: على المكدّس", "heap": "الكومة", "collector": "جامع القمامة", "escapes: on the heap": "يخرج: على الكومة", "--static: no system libc": "&#x2067;&#x2066;--static&#x2069;: بلا libc من النظام&#x2069;", "--wasm: one file": "&#x2067;&#x2066;--wasm&#x2069;: ملف واحد&#x2069;", "millions of short-lived objects": "ملايين الكائنات قصيرة العمر", "V8: generational collector": "&#x2067;V8: جامع قمامة بالأجيال&#x2069;", "Lumen: conservative collector": "&#x2067;Lumen: جامع قمامة محافظ&#x2069;", "V8 wins this case today": "&#x2067;V8 يتفوّق في هذه الحالة اليوم&#x2069;", "the site": "الموقع", "the code": "الكود", "Compilers": "المترجمات", "explainer": "شرح"} : {};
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
const page = (x, y, w, h, name, lines = [], d = 0, cls = "") => at(d,
  box(x, y, w, h, cls) + `<path class="dg-line" d="M${x + w - 18},${y} L${x + w},${y + 18}"/>` +
  tx(x + 10, y + 22, name, "dg-sub", "start") +
  lines.map((s, i) => tx(x + 10, y + 46 + i * 18, s, "dg-sub", "start")).join(""));
const step = (x, y, w, s, cls, d) => at(d, box(x, y, w, 40, cls) + tx(x + w / 2, y + 25, s, cls ? "dg-label dg-human-text" : "dg-label"));
const strike = (x1, x2, y, d) => at(d, line(x1, y, x2, y, "dg-line dg-stop"));

// 1. TypeScript syntax without the engine under it.
scenes.push(
  page(14, 70, 120, 90, "main.ts", ["let x = 2 + 3;"], 0) +
  at(0.5, arrow(140, 100, 196, 64) + arrow(140, 130, 196, 170)) +
  at(0.8, box(202, 40, 180, 44, "dg-ghost") + tx(292, 67, "Node.js + V8", "dg-sub")) +
  strike(212, 372, 62, 1.2) +
  step(202, 150, 180, "main, native", "dg-human", 1.6) +
  at(2.1, tx(292, 222, "a binary, no engine", "dg-sub"))
);

// 2. A static subset of TypeScript.
{
  const gone = ["prototypes", "eval", "dynamic shapes"];
  let g = "";
  gone.forEach((s, i) => {
    const y = 62 + i * 50;
    g += at(1.0 + i * 0.3, box(236, y, 140, 34, "dg-ghost") + tx(306, y + 22, s, "dg-sub")) +
      at(1.5 + i * 0.3, cross(220, y + 17, 7));
  });
  scenes.push(
    page(20, 50, 170, 140, "main.ts", ["interface Point {", "&#160;&#160;x: int;", "&#160;&#160;y: int;", "}"], 0, "dg-human") +
    g + at(2.6, tx(306, 226, "left out", "dg-sub"))
  );
}

// 3. The lexer: one slash, two meanings.
{
  const t = (x, y, w, s, cls = "") => box(x, y, w, 30, cls) + tx(x + w / 2, y + 20, s, cls ? "dg-label dg-human-text" : "dg-label");
  scenes.push(
    at(0, tx(20, 44, "x = a / b", "dg-label", "start")) +
    at(0.4, arrow(118, 40, 150, 40)) +
    at(0.7, t(158, 24, 34, "a") + t(198, 24, 34, "/", "dg-human") + t(238, 24, 34, "b")) +
    at(1.0, tx(330, 44, "division", "dg-sub")) +
    at(1.5, tx(20, 134, "x = /ab+/", "dg-label", "start")) +
    at(1.9, arrow(118, 130, 150, 130)) +
    at(2.2, t(158, 114, 114, "/ab+/", "dg-human")) +
    at(2.5, tx(330, 134, "regex", "dg-sub")) +
    at(2.9, tx(200, 206, "the token before the slash decides", "dg-sub"))
  );
}

// 4. The parser: tokens into a tree.
{
  const toks = ["let", "x", "=", "2", "+", "3"];
  let row = "";
  toks.forEach((s, i) => row += box(24 + i * 44, 50, 38, 28) + tx(43 + i * 44, 69, s, "dg-label"));
  const n = (x, y, s) => box(x - 18, y - 14, 36, 28) + tx(x, y + 5, s, "dg-label");
  scenes.push(
    at(0, row) +
    at(0.6, arrow(150, 86, 196, 112)) +
    at(0.9, n(230, 126, "=")) +
    at(1.2, line(220, 140, 196, 164) + line(240, 140, 264, 164)) +
    at(1.4, n(190, 178, "x") + n(270, 178, "+")) +
    at(1.7, line(262, 192, 244, 206) + line(278, 192, 296, 206)) +
    at(1.9, n(240, 218, "2") + n(300, 218, "3")) +
    at(2.4, tx(340, 126, "the AST", "dg-sub", "start"))
  );
}

// 5. The checker: one generic function, one copy per type.
scenes.push(
  at(0, box(20, 92, 120, 44, "dg-human") + tx(80, 119, "max&lt;T&gt;", "dg-label dg-human-text")) +
  at(0.5, arrow(144, 104, 214, 64) + arrow(144, 124, 214, 166)) +
  step(220, 44, 160, "max for int", "", 0.9) +
  step(220, 148, 160, "max for string", "", 1.2) +
  at(1.8, tx(200, 222, "one specialized copy for each type", "dg-sub"))
);

// 6. The optimizer: allocate less.
{
  let bits = "";
  for (let i = 0; i < 5; i++) bits += box(24 + i * 30, 70, 22, 22, "dg-ghost");
  scenes.push(
    at(0, tx(20, 44, "s = &quot;&quot;, then only s = s + x", "dg-label", "start")) +
    at(0.5, bits + tx(92, 120, "a new string each time", "dg-sub")) +
    strike(20, 168, 81, 1.0) +
    at(1.4, arrow(186, 81, 220, 81)) +
    at(1.7, box(228, 62, 150, 38, "dg-human") + tx(303, 86, "one buffer", "dg-label dg-human-text")) +
    at(2.0, tx(303, 120, "reused and extended", "dg-sub")) +
    at(2.5, tx(200, 196, "same result, fewer allocations", "dg-sub"))
  );
}

// 7. The emitter writes Zig, and Zig builds the binary.
{
  const s = (x, w, t, cls, d) => step(x, 82, w, t, cls, d);
  scenes.push(
    s(6, 72, "main.ts", "", 0) +
    at(0.3, arrow(80, 102, 90, 102)) +
    s(92, 62, "Lumen", "dg-human", 0.5) +
    at(0.8, arrow(156, 102, 166, 102)) +
    s(168, 80, "main.zig", "", 1.0) +
    at(1.3, arrow(250, 102, 260, 102)) +
    s(262, 50, "Zig", "", 1.5) +
    at(1.8, arrow(314, 102, 324, 102)) +
    s(326, 60, "main", "dg-human", 2.0) +
    at(2.4, tx(123, 150, "front end", "dg-sub") + tx(287, 150, "Zig and LLVM", "dg-sub"))
  );
}

// 8. Memory: the stack when the object stays, the collector when it escapes.
scenes.push(
  at(0, box(20, 40, 170, 150) + tx(105, 62, "function", "dg-sub")) +
  at(0.4, box(40, 84, 130, 40, "dg-human") + tx(105, 109, "new Point", "dg-label dg-human-text")) +
  at(0.8, tx(105, 150, "stays: on the stack", "dg-sub")) +
  at(1.4, arrow(176, 120, 236, 120)) +
  at(1.6, box(242, 76, 140, 88) + tx(312, 108, "heap", "dg-label")) +
  at(1.9, tx(312, 134, "collector", "dg-sub")) +
  at(2.3, tx(312, 190, "escapes: on the heap", "dg-sub"))
);

// 9. What you get: one file, native or wasm.
scenes.push(
  page(14, 80, 110, 76, "main.ts", [], 0) +
  at(0.5, arrow(130, 104, 186, 64) + arrow(130, 132, 186, 170)) +
  step(192, 44, 190, "main", "dg-human", 0.9) +
  step(192, 150, 190, "main.wasm", "", 1.2) +
  at(1.7, tx(287, 106, "--static: no system libc", "dg-sub")) +
  at(2.0, tx(287, 212, "--wasm: one file", "dg-sub"))
);

// 10. The limit: where V8 still wins.
scenes.push(
  at(0, tx(20, 44, "millions of short-lived objects", "dg-sub", "start")) +
  at(0.4, box(20, 62, 360, 40) + tx(200, 87, "V8: generational collector", "dg-label")) +
  at(0.9, box(20, 122, 360, 40, "dg-human") + tx(200, 147, "Lumen: conservative collector", "dg-label dg-human-text")) +
  at(1.5, tx(200, 196, "V8 wins this case today", "dg-sub"))
);

// 11. Read further.
{
  const paper = (x, y, name, sub, d) => at(d,
    box(x, y, 104, 128) + `<path class="dg-line" d="M${x + 80},${y} L${x + 104},${y + 24}"/>` +
    line(x + 14, y + 72, x + 90, y + 72, "dg-line dg-ghost") + line(x + 14, y + 88, x + 80, y + 88, "dg-line dg-ghost") +
    line(x + 14, y + 104, x + 86, y + 104, "dg-line dg-ghost") +
    tx(x + 52, y + 36, name) + tx(x + 52, y + 54, sub, "dg-sub"));
  scenes.push(
    paper(20, 46, "Lumen", "the site", 0) +
    paper(148, 46, "Lumen", "the code", 0.3) +
    paper(276, 46, "Compilers", "explainer", 0.6)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
