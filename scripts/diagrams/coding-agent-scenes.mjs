// One animated scene per slide of the explainer "How a coding agent works".
//   node scripts/diagrams/coding-agent-scenes.mjs > scenes.html
//   node scripts/diagrams/coding-agent-scenes.mjs --ar > scenes-ar.html   (Arabic labels)
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or
// "sd" (draw the stroke) with a --d delay, and play when the lesson script marks
// the scene "is-on". Seeded, so re-running prints byte-identical output.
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
// The Arabic page reuses the drawings with its own labels.
const AR = process.argv.includes("--ar") ? {"task": "المهمة", "model": "النموذج", "tools": "الأدوات", "calls": "يستدعي", "result": "النتيجة", "done": "انتهى", "tool call": "استدعاء أداة", "run": "تشغيل", "the output": "المخرجات", "read": "قراءة", "files": "الملفات", "edit": "تعديل", "search": "بحث", "the code": "الكود", "commands": "الأوامر", "old text": "النص القديم", "new text": "النص الجديد", "found once": "وُجد مرة واحدة", "not found": "غير موجود", "found twice": "وُجد مرتين", "tests": "الاختبارات", "failed": "فشلت", "passed": "نجحت", "format": "تنسيق", "command": "أمر", "check": "فحص", "blocked": "مُنع", "the script waits": "السكربت ينتظر", "build": "البناء", "runs in the background": "يعمل في الخلفية", "script": "سكربت", "polls the status": "يستعلم عن الحالة", "time": "الوقت", "timer": "مؤقّت", "between turns": "بين الأدوار", "agent": "الوكيل", "main context": "السياق الرئيسي", "subagent": "وكيل فرعي", "its own context": "سياقه الخاص", "summary": "ملخص", "session": "جلسة", "its conversation": "محادثتها", "message": "رسالة", "plain text": "نص عادي", "read a file": "قراءة ملف", "edit a file": "تعديل ملف", "run a command": "تشغيل أمر", "a denied command": "أمر ممنوع", "allowed": "مسموح", "asks you": "يسألك", "limit": "الحد", "instructions": "التعليمات", "file": "ملف", "output": "مخرجات", "summary prompt": "&#x2067;prompt التلخيص&#x2069;", "paper": "ورقة بحثية", "Agents": "الوكلاء", "subagents": "وكلاء فرعيون"} : {};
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
const doc = (x, y, w, h, s) =>
  box(x, y, w, h) + `<path class="dg-line" d="M${x + w - 16},${y} L${x + w},${y + 16}"/>` + tx(x + w / 2, y + 26, s, "dg-sub") +
  line(x + 12, y + 40, x + w - 14, y + 40, "dg-line dg-ghost") + line(x + 12, y + 52, x + w - 24, y + 52, "dg-line dg-ghost");
const H_ = "dg-label dg-human-text";

// 0. The loop: the model calls a tool, reads the result, and goes again until done.
scenes.push(
  at(0, node(14, 98, 72, 40, "task")) +
  at(0.3, arrow(90, 112, 146, 78)) +
  at(0.5, node(150, 40, 100, 50, "model")) +
  at(0.9, node(150, 160, 100, 50, "tools")) +
  at(1.2, arrow(184, 94, 184, 154, "dg-line dg-human") + tx(176, 130, "calls", "dg-sub", "end")) +
  at(1.7, arrow(216, 156, 216, 96, "dg-line dg-human") + tx(224, 130, "result", "dg-sub", "start")) +
  at(2.4, arrow(254, 65, 304, 65) + node(308, 45, 78, 40, "done"))
);

// 1. Tool calls: the model answers with a call, the harness runs it and sends the result back.
scenes.push(
  at(0, node(14, 40, 90, 46, "model")) +
  at(0.4, arrow(108, 63, 136, 63)) +
  at(0.6, node(140, 34, 120, 58, "run", "npm test", "dg-human", H_)) +
  at(0.6, tx(200, 24, "tool call", "dg-sub")) +
  at(1.1, arrow(264, 63, 292, 63)) +
  at(1.3, node(296, 40, 90, 46, "harness", "", "dg-runtime")) +
  at(1.8, arrow(330, 92, 266, 156, "dg-line dg-human")) +
  at(2.0, node(140, 146, 120, 50, "result", "the output", "dg-human", H_)) +
  at(2.4, arrow(140, 160, 80, 92, "dg-line dg-human"))
);

// 2. The tools: read, edit, search, run.
scenes.push(
  at(0, node(150, 95, 100, 50, "model")) +
  at(0.5, line(150, 108, 108, 72) + node(14, 30, 92, 46, "read", "files")) +
  at(0.8, line(250, 108, 292, 72) + node(294, 30, 92, 46, "edit", "files")) +
  at(1.1, line(150, 132, 108, 168) + node(14, 164, 92, 46, "search", "the code")) +
  at(1.4, line(250, 132, 292, 168) + node(294, 164, 92, 46, "run", "commands"))
);

// 3. Reading first: the instruction file, then a search, then the files it found.
scenes.push(
  at(0, doc(14, 24, 100, 66, "CLAUDE.md")) +
  at(0.3, arrow(118, 58, 286, 104)) +
  at(0.9, node(14, 150, 100, 40, "search")) +
  at(1.3, arrow(118, 170, 146, 170)) +
  at(1.5, box(156, 140, 80, 34) + box(152, 146, 80, 34) + box(148, 152, 80, 34) + tx(188, 204, "files", "dg-sub")) +
  at(1.9, arrow(232, 160, 286, 132)) +
  at(0.1, node(290, 96, 96, 50, "model"))
);

// 4. An edit: the exact old text is replaced, only when it appears once.
scenes.push(
  at(0, box(14, 30, 220, 176) + tx(30, 52, "src/app.ts", "dg-sub", "start")) +
  at(0.2, line(30, 74, 200, 74, "dg-line dg-ghost") + line(30, 92, 170, 92, "dg-line dg-ghost")) +
  at(0.5, box(26, 104, 196, 30) + tx(124, 124, "old text", "dg-sub")) +
  at(1.0, line(80, 119, 168, 119, "dg-line")) +
  at(1.4, box(26, 142, 196, 30, "dg-human") + tx(124, 162, "new text", "dg-sub dg-human-text")) +
  at(0.2, line(30, 188, 190, 188, "dg-line dg-ghost")) +
  at(2.0, tx(262, 100, "found once", "dg-label", "start") + check(362, 94)) +
  at(2.5, tx(262, 150, "not found", "dg-label", "start") + cross(370, 145, 6)) +
  at(2.8, tx(262, 176, "found twice", "dg-label", "start") + cross(370, 171, 6))
);

// 5. Checking: the tests fail, the agent edits, the tests pass.
scenes.push(
  at(0, node(14, 40, 90, 44, "tests")) +
  at(0.4, arrow(108, 62, 146, 62)) +
  at(0.6, node(150, 40, 100, 44, "failed", "", "dg-fail", "dg-label dg-fail-text")) +
  at(1.1, arrow(254, 62, 292, 62)) +
  at(1.3, node(296, 40, 90, 44, "edit")) +
  at(1.8, arrow(341, 88, 341, 146)) +
  at(2.0, node(296, 150, 90, 44, "tests")) +
  at(2.4, arrow(292, 172, 254, 172, "dg-line dg-human")) +
  at(2.6, node(150, 150, 100, 44, "passed", "", "dg-human", H_)) +
  at(3.0, check(194, 206))
);

// 6. Hooks: code the harness runs at fixed points, every time.
scenes.push(
  at(0, node(14, 30, 90, 40, "model")) +
  at(0.3, arrow(108, 50, 146, 50) + node(150, 30, 90, 40, "edit")) +
  at(0.8, arrow(244, 50, 282, 50) + node(286, 30, 100, 48, "hook", "format", "dg-human", H_)) +
  at(1.4, node(14, 140, 90, 40, "model")) +
  at(1.7, arrow(108, 160, 146, 160) + node(150, 140, 90, 40, "command")) +
  at(2.2, arrow(244, 160, 282, 160) + node(286, 136, 100, 48, "hook", "check", "dg-human", H_)) +
  at(2.7, cross(336, 204, 6) + tx(336, 228, "blocked", "dg-sub dg-fail-text"))
);

// 7. Background work: a script watches the build, the model only runs at the ends.
scenes.push(
  at(0, tx(14, 48, "model", "dg-label", "start")) +
  at(0.2, box(80, 34, 40, 22, "dg-human") + box(330, 34, 40, 22, "dg-human")) +
  at(0.5, line(124, 45, 326, 45, "dg-line dg-ghost") + tx(225, 30, "the script waits", "dg-sub")) +
  at(0.8, tx(14, 112, "build", "dg-label", "start")) +
  at(1.0, box(100, 96, 250, 28) + tx(225, 115, "runs in the background", "dg-sub")) +
  at(1.5, tx(14, 172, "script", "dg-label", "start")) +
  at(1.7, [130, 170, 210, 250, 290].map((x) => `<circle class="ls-dot" cx="${x}" cy="168" r="3.5"/>`).join("") + tx(210, 196, "polls the status", "dg-sub")) +
  at(2.3, `<path class="dg-line dg-human sd" pathLength="1" d="M300,168 C380,160 384,90 354,62"/>` + head(354, 62, -12, -14, "dg-line dg-human")) +
  at(2.6, arrow(14, 222, 386, 222) + tx(386, 214, "time", "dg-sub", "end"))
);

// 8. Timers: a scheduled prompt wakes the agent between turns.
scenes.push(
  at(0, `<circle class="dg-line" cx="56" cy="80" r="34" fill="none"/>` + line(56, 80, 56, 58) + line(56, 80, 72, 88)) +
  at(0.3, tx(56, 140, "timer", "dg-sub")) +
  at(0.6, arrow(14, 196, 386, 196) + tx(386, 214, "time", "dg-sub", "end")) +
  at(1.0, node(120, 120, 70, 36, "check", "", "dg-human", "dg-sub dg-human-text") + line(155, 160, 155, 192, "dg-line dg-ghost")) +
  at(1.5, node(220, 120, 70, 36, "check", "", "dg-human", "dg-sub dg-human-text") + line(255, 160, 255, 192, "dg-line dg-ghost")) +
  at(2.0, node(320, 120, 66, 36, "check", "", "dg-human", "dg-sub dg-human-text") + line(353, 160, 353, 192, "dg-line dg-ghost")) +
  at(2.4, tx(220, 230, "between turns", "dg-sub"))
);

// 9. Subagents: a side task in its own context, only a summary comes back.
scenes.push(
  at(0, node(14, 90, 110, 56, "agent", "main context")) +
  at(0.5, arrow(128, 104, 222, 50) + tx(176, 64, "task", "dg-sub", "end")) +
  at(0.7, node(226, 26, 160, 50, "subagent", "its own context", "dg-runtime")) +
  at(1.0, arrow(128, 132, 222, 178) + node(226, 160, 160, 50, "subagent", "its own context", "dg-runtime")) +
  at(1.8, arrow(222, 64, 132, 116, "dg-line dg-human") + arrow(222, 172, 132, 126, "dg-line dg-human")) +
  at(2.1, tx(306, 122, "summary", "dg-sub dg-human-text", "middle"))
);

// 10. Other sessions: one session sends a short text message to another.
scenes.push(
  at(0, box(14, 40, 130, 150) + tx(79, 62, "session", "dg-label")) +
  at(0.2, line(30, 90, 128, 90, "dg-line dg-ghost") + line(30, 108, 110, 108, "dg-line dg-ghost") + line(30, 126, 120, 126, "dg-line dg-ghost") + tx(79, 172, "its conversation", "dg-sub")) +
  at(0.4, box(256, 40, 130, 150) + tx(321, 62, "session", "dg-label")) +
  at(0.6, line(272, 90, 370, 90, "dg-line dg-ghost") + line(272, 108, 352, 108, "dg-line dg-ghost") + tx(321, 172, "its conversation", "dg-sub")) +
  at(1.2, node(160, 84, 80, 34, "message", "", "dg-human", "dg-sub dg-human-text")) +
  at(1.5, arrow(148, 101, 156, 101, "dg-line dg-human") + arrow(244, 101, 252, 101, "dg-line dg-human")) +
  at(2.0, tx(200, 150, "plain text", "dg-sub"))
);

// 11. Permissions: some actions run, some ask a person first, some are blocked.
{
  const rows = [
    ["read a file", "allowed", "dg-label"],
    ["edit a file", "asks you", H_],
    ["run a command", "asks you", H_],
    ["a denied command", "blocked", "dg-label dg-fail-text"],
  ];
  let out = "";
  rows.forEach(([a, b, c], i) => {
    const y = 26 + i * 52;
    out += at(0.2 + i * 0.5, node(14, y, 170, 38, a, "", i === 3 ? "dg-fail" : "", "dg-sub") + arrow(190, y + 19, 236, y + 19, i === 1 || i === 2 ? "dg-line dg-human" : "dg-line") + tx(248, y + 24, b, c, "start"));
  });
  scenes.push(out);
}

// 12. The context fills up: every step adds to it, until it is compacted into a summary.
{
  const parts = ["instructions", "task", "file", "output", "file", "output", "file"];
  let out = at(0, `<path class="dg-line" d="M40,30 L40,214 L170,214 L170,30"/>`) +
    at(0.2, `<path class="dg-line dg-runtime sd" pathLength="1" d="M30,36 L180,36"/>` + tx(188, 40, "limit", "dg-sub", "start"));
  parts.forEach((p, i) => {
    const y = 186 - i * 25;
    out += at(0.4 + i * 0.3, box(46, y, 118, 22, i > 1 ? "" : "dg-ghost") + tx(105, y + 15, p, "dg-sub"));
  });
  out += at(2.8, arrow(178, 110, 236, 92)) + at(3.0, node(240, 62, 146, 50, "model", "summary prompt")) +
    at(3.4, arrow(313, 116, 313, 146, "dg-line dg-human")) + at(3.6, node(258, 150, 110, 44, "summary", "", "dg-human", H_));
  scenes.push(out);
}

// 13. Read further.
{
  const paper = (x, name, sub, d) => at(d,
    box(x, 50, 74, 118) + `<path class="dg-line" d="M${x + 58},50 L${x + 74},66"/>` +
    line(x + 10, 118, x + 62, 118, "dg-line dg-ghost") + line(x + 10, 134, x + 52, 134, "dg-line dg-ghost") +
    line(x + 10, 150, x + 58, 150, "dg-line dg-ghost") +
    tx(x + 37, 86, name, "dg-sub") + tx(x + 37, 104, sub, "dg-sub"))
  scenes.push(
    paper(4, "Agents", "Anthropic", 0) +
    paper(83, "Claude", "Code", 0.2) +
    paper(162, "Hooks", "subagents", 0.4) +
    paper(241, "ReAct", "paper", 0.6) +
    paper(320, "SWE-agent", "paper", 0.8)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
