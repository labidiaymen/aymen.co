// One animated scene per slide of the explainer "How output filters for coding agents work".
//   node scripts/diagrams/output-filters-scenes.mjs > scenes.html
//   node scripts/diagrams/output-filters-scenes.mjs --ar > scenes-ar.html   (Arabic labels)
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or
// "sd" (draw the stroke) with a --d delay, and play when the lesson script marks
// the scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261211;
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
// The Arabic page reuses the drawings with its own labels. Command names stay in
// English. The scenes are drawn left to right, so a label that mixes Arabic and
// Latin words is wrapped in a right-to-left isolate (&#x2067; ... &#x2069;) to keep
// its word order. "a request" is two lines in English, one word in Arabic.
const AR = process.argv.includes("--ar") ? {"output": "المخرجات", "context": "السياق", "instructions": "التعليمات", "task": "المهمة", "agent": "الوكيل", "rewrites": "يعيد كتابته", "runs as usual": "يعمل كالمعتاد", "summary": "ملخص", "failures and a count": "الفاشلة والعدد", "one line": "سطر واحد", "grouped by file": "مجمّعة حسب الملف", "grouped by rule": "مجمّعة حسب القاعدة", "filter fails": "فشل الفلتر", "raw output": "مخرجات خام", "exit code kept": "رمز الخروج نفسه", "never longer": "لا تطول أبدًا", "full output": "مخرجات كاملة", "still counted": "ما زالت تُحتسب", "input tokens": "&#x2067;tokens المدخلات&#x2069;", "the bill": "الفاتورة", "command output": "مخرجات الأوامر", "filtered": "بعد الفلترة", "or plugin": "&#x2067;أو plugin&#x2069;", "every time": "في كل مرة", "rules file": "ملف القواعد", "model": "النموذج", "reads it": "يقرؤه", "a": "طلب", "request": "", "index": "الفهرس", "the part": "الجزء", "it asked for": "الذي طلبه", "script": "سكربت", "the data": "البيانات", "printout": "ما يطبعه", "a YAML filter": "&#x2067;فلتر YAML&#x2069;"} : {};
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

const cross = (x, y, s, cls = "dg-line dg-fail") =>
  `<path class="${cls} sd" pathLength="1" d="M${x - s},${y - s} L${x + s},${y + s}"/><path class="${cls} sd" pathLength="1" d="M${x + s},${y - s} L${x - s},${y + s}"/>`;
const check = (x, y, cls = "dg-line dg-human") => `<path class="${cls} sd" pathLength="1" d="M${x},${y} l4,4 l8,-9"/>`;
// A box with a label, and an optional second line under it.
const node = (x, y, w, h, s, sub = "", cls = "", tcls = "dg-label") =>
  box(x, y, w, h, cls) +
  (sub ? tx(x + w / 2, y + h / 2 - 2, s, tcls) + tx(x + w / 2, y + h / 2 + 13, sub, "dg-sub") : tx(x + w / 2, y + h / 2 + 5, s, tcls));
const H_ = "dg-label dg-human-text";
const ghosts = (x, y, w, n, step = 12) => {
  let s = "";
  for (let i = 0; i < n; i++) s += line(x, y + i * step, x + w - ((i * 37) % 5) * 8, y + i * step, "dg-line dg-ghost");
  return s;
};

// 0. Output fills the context: every line a command prints goes in.
{
  let out = at(0, node(14, 30, 96, 40, "go test")) +
    at(0.3, box(14, 84, 96, 136) + tx(62, 236, "output", "dg-sub")) +
    at(0.5, ghosts(24, 98, 76, 10));
  out += at(1.0, arrow(116, 150, 196, 150));
  out += at(0.1, `<path class="dg-line" d="M220,22 L220,214 L370,214 L370,22"/>` + tx(295, 236, "context", "dg-sub"));
  ["instructions", "task", "output", "output", "output", "output"].forEach((p, i) => {
    const y = 184 - i * 30;
    out += at(1.2 + i * 0.3, box(228, y, 134, 24, i > 1 ? "" : "dg-ghost") + tx(295, y + 16, p, "dg-sub"));
  });
  scenes.push(out);
}

// 1. A hook rewrites the command before it runs, RTK returns a summary to the agent.
scenes.push(
  at(0, node(14, 30, 86, 44, "agent")) +
  at(0.3, arrow(104, 52, 140, 52) + node(144, 30, 110, 44, "git status", "", "", "dg-sub")) +
  at(0.8, arrow(258, 52, 290, 52) + node(294, 26, 92, 52, "hook", "rewrites", "dg-human", H_)) +
  at(1.3, arrow(340, 82, 340, 140) + node(270, 144, 116, 44, "rtk git status", "", "", "dg-sub")) +
  at(1.8, arrow(266, 166, 230, 166) + node(124, 144, 102, 44, "git", "runs as usual")) +
  at(2.4, arrow(296, 140, 84, 80, "dg-line dg-human") + tx(200, 136, "summary", "dg-sub dg-human-text"))
);

// 2. One filter per command.
{
  const rows = [
    ["npm test", "failures and a count"],
    ["git push", "one line"],
    ["grep", "grouped by file"],
    ["eslint", "grouped by rule"],
  ];
  let out = "";
  rows.forEach(([a, b], i) => {
    const y = 26 + i * 52;
    out += at(0.2 + i * 0.5, node(14, y, 130, 38, a, "", "", "dg-sub") + arrow(150, y + 19, 196, y + 19) + node(202, y, 184, 38, b, "", "dg-human", "dg-sub dg-human-text"));
  });
  scenes.push(out);
}

// 3. Three promises: the raw output on failure, never longer, nothing hidden.
scenes.push(
  at(0, node(14, 30, 112, 44, "filter fails", "", "dg-fail", "dg-sub dg-fail-text")) +
  at(0.4, arrow(70, 78, 70, 126) + node(14, 130, 112, 60, "raw output", "exit code kept")) +
  at(0.9, node(144, 30, 112, 44, "output")) +
  at(1.2, box(150, 100, 100, 18) + box(150, 126, 60, 18, "dg-human") + tx(200, 170, "never longer", "dg-sub")) +
  at(1.7, node(274, 30, 112, 44, "rtk bypass", "", "", "dg-sub")) +
  at(2.0, arrow(330, 78, 330, 126) + node(274, 130, 112, 60, "full output", "still counted"))
);

// 4. What it saves: command output is part of the input, which is part of the bill.
scenes.push(
  at(0, box(14, 30, 372, 40) + tx(26, 55, "the bill", "dg-label", "start")) +
  at(0.6, box(14, 92, 280, 40) + tx(26, 117, "input tokens", "dg-label", "start")) +
  at(1.2, box(14, 154, 150, 40) + tx(26, 179, "command output", "dg-sub", "start")) +
  at(2.0, arrow(170, 174, 206, 174, "dg-line dg-human") + box(212, 154, 40, 40, "dg-human") + tx(262, 179, "filtered", "dg-sub dg-human-text", "start"))
);

// 5. Hook or plugin against a rules file.
scenes.push(
  at(0, node(14, 30, 120, 50, "hook", "or plugin", "dg-human", H_)) +
  at(0.4, arrow(138, 55, 186, 55) + node(190, 33, 110, 44, "rewrites", "", "", "dg-sub")) +
  at(0.8, check(330, 52) + tx(316, 96, "every time", "dg-sub")) +
  at(1.3, node(14, 140, 120, 50, "rules file", "", "dg-runtime")) +
  at(1.7, arrow(138, 165, 186, 165) + node(190, 143, 110, 44, "model", "reads it")) +
  at(2.1, tx(316, 170, "a", "dg-sub", "start") + tx(316, 186, "request", "dg-sub", "start"))
);

// 6. context-mode: the hook stops the dump, the sandbox keeps the full output.
scenes.push(
  at(0, node(14, 30, 86, 44, "agent")) +
  at(0.3, arrow(104, 52, 150, 52) + node(154, 30, 100, 44, "cat big.log", "", "", "dg-sub")) +
  at(0.8, cross(290, 52, 8) + tx(306, 57, "hook", "dg-sub", "start")) +
  at(1.3, arrow(57, 78, 57, 140) + node(14, 144, 120, 50, "sandbox", "", "dg-runtime")) +
  at(1.7, arrow(138, 169, 196, 169) + node(200, 144, 110, 50, "index", "full output")) +
  at(2.3, arrow(214, 140, 104, 78, "dg-line dg-human") + tx(196, 104, "the part", "dg-sub dg-human-text", "start") + tx(196, 120, "it asked for", "dg-sub dg-human-text", "start"))
);

// 7. Code Mode: the agent sends a script that reads the data, only its printout reaches the context.
scenes.push(
  at(0, node(14, 90, 86, 50, "agent")) +
  at(0.4, arrow(104, 104, 150, 80) + node(154, 56, 90, 40, "script", "", "dg-human", H_)) +
  at(0.8, box(140, 24, 246, 200, "dg-runtime") + tx(376, 214, "sandbox", "dg-sub", "end")) +
  at(1.2, box(266, 44, 106, 130) + ghosts(276, 60, 86, 9) + tx(319, 194, "the data", "dg-sub")) +
  at(1.7, arrow(248, 76, 262, 76)) +
  at(2.2, node(154, 140, 90, 40, "printout", "", "dg-human", "dg-sub dg-human-text") + arrow(150, 160, 104, 128, "dg-line dg-human"))
);

// 8. snip: filters are YAML files, read by one engine.
scenes.push(
  at(0, box(14, 24, 150, 170) + `<path class="dg-line" d="M148,24 L164,40"/>` + tx(26, 48, "a YAML filter", "dg-sub", "start")) +
  at(0.3, tx(30, 82, "match", "dg-sub", "start") + tx(30, 110, "inject -json", "dg-sub", "start") + tx(30, 138, "pipeline", "dg-sub", "start") + tx(30, 166, "on error: raw", "dg-sub", "start")) +
  at(0.8, arrow(168, 110, 210, 110) + node(214, 88, 80, 44, "snip")) +
  at(1.3, node(306, 24, 80, 40, "go test", "", "", "dg-sub") + arrow(330, 68, 290, 86)) +
  at(1.9, arrow(254, 136, 254, 168, "dg-line dg-human") + node(170, 172, 216, 40, "1125 passed, 0 failed", "", "dg-human", "dg-sub dg-human-text"))
);

// 9. Read further.
{
  const paper = (x, name, sub, d) => at(d,
    box(x, 50, 80, 118) + `<path class="dg-line" d="M${x + 64},50 L${x + 80},66"/>` +
    line(x + 10, 118, x + 68, 118, "dg-line dg-ghost") + line(x + 10, 134, x + 56, 134, "dg-line dg-ghost") +
    line(x + 10, 150, x + 62, 150, "dg-line dg-ghost") +
    tx(x + 40, 86, name, "dg-sub") + tx(x + 40, 104, sub, "dg-sub"))
  scenes.push(
    paper(14, "RTK", "README", 0) +
    paper(110, "context-", "mode", 0.2) +
    paper(206, "snip", "README", 0.4) +
    paper(302, "Hooks", "guide", 0.6)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
