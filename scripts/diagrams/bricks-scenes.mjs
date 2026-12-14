// One animated scene per slide of the lesson "The bricks of an agent platform".
//   node scripts/diagrams/bricks-scenes.mjs > scenes.html
//   node scripts/diagrams/bricks-scenes.mjs --ar > scenes-ar.html   (Arabic labels)
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or
// "sd" (draw the stroke) with a --d delay, and play when the lesson script marks
// the scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261217;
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
// The Arabic page reuses the drawings with its own labels. A label that mixes
// Arabic and Latin is wrapped in an RTL isolate (&#x2067; ... &#x2069;), because
// the scenes are laid out left to right.
const AR = process.argv.includes("--ar") ? {"ticket": "تذكرة", "plan": "خطة", "build": "تنفيذ", "agent": "وكيل", "check": "فحص", "no model": "بلا نموذج", "human": "إنسان", "back, with a limit": "عودة، مع حدّ", "project skills": "&#x2067;skills المشروع&#x2069;", "commit message": "&#x2067;رسالة commit&#x2069;", "answer a review": "الرد على مراجعة", "conversation": "المحادثة", "written": "تُكتب", "files": "الملفات", "notes": "ملاحظات", "results": "نتائج", "goal": "هدف", "own container": "&#x2067;container خاص به&#x2069;", "copy of the code": "نسخة من الكود", "done?": "انتهى؟", "read an issue": "&#x2067;قراءة issue&#x2069;", "post a comment": "نشر تعليق", "the service": "الخدمة", "a step": "خطوة", "that only reads": "تقرأ فقط", "strong model": "نموذج قوي", "code": "الكود", "model A": "نموذج أ", "review": "مراجعة", "model B": "نموذج ب", "routine job": "مهمة روتينية", "cheaper model": "نموذج أرخص", "the work": "العمل", "plain code": "كود عادي", "yes": "نعم", "no": "لا", "limit": "الحد", "where errors go": "مكان الأخطاء", "step": "خطوة", "decides": "يقرّر", "approve": "موافقة", "reject": "رفض", "platform": "المنصة", "a human": "إنسان", "interface": "الواجهة", "coding agent": "وكيل البرمجة", "model": "النموذج", "what it may do": "ما يُسمح لها به", "MCP client": "&#x2067;عميل MCP&#x2069;", "MCP server": "&#x2067;خادم MCP&#x2069;", "tools": "الأدوات", "what it writes": "ما تكتبه", "the panel": "اللوحة", "its skills": "&#x2067;skills خاصة به&#x2069;", "its workflow": "&#x2067;workflow خاص به&#x2069;", "its checks": "فحوصاته", "project one": "المشروع الأول", "project two": "المشروع الثاني"} : {};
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

const busy = (cx, cy, gap = 12) => dots(cx, cy, gap);
const cross = (x, y, s, cls = "dg-line dg-fail") =>
  `<path class="${cls} sd" pathLength="1" d="M${x - s},${y - s} L${x + s},${y + s}"/><path class="${cls} sd" pathLength="1" d="M${x + s},${y - s} L${x - s},${y + s}"/>`;
const check = (x, y, cls = "dg-line dg-human") => `<path class="${cls} sd" pathLength="1" d="M${x},${y} l4,4 l8,-9"/>`;

// 0. The workflow: a ticket goes in, a human gets the result, the check can send it back.
{
  const names = [["ticket", ""], ["plan", ""], ["build", "agent"], ["check", "no model"], ["human", ""]];
  let row = "";
  names.forEach(([n, s], i) => {
    const x = 15 + i * 76, cls = i === 2 ? "dg-runtime" : "";
    row += at(i * 0.25, box(x, 82, 66, 52, cls) + (s ? tx(x + 33, 104, n, i === 2 ? "dg-label dg-human-text" : "dg-label") + tx(x + 33, 122, s, "dg-sub") : tx(x + 33, 113, n)));
    if (i) row += at(i * 0.25 - 0.1, arrow(x - 9, 108, x - 2, 108));
  });
  scenes.push(
    row +
    at(1.5, `<path class="dg-line dg-back sd" pathLength="1" d="M268,140 C252,182 210,182 196,140"/>` + head(196, 140, -1, -3, "dg-line dg-back") +
      tx(228, 198, "back, with a limit", "dg-edge dg-edge-back")) +
    at(2.2, `<circle class="ls-dot" cx="48" cy="66" r="5" style="fill:var(--accent)"/>`) +
    ""
  );
}

// 1. The skill: short files in a project folder, read only when the job needs one.
scenes.push(
  at(0, box(14, 30, 190, 170) + tx(109, 52, "project skills", "dg-sub")) +
  at(0.4, box(30, 66, 158, 32) + tx(109, 87, "commit message", "dg-sub")) +
  at(0.6, box(30, 108, 158, 32, "dg-human") + tx(109, 129, "answer a review", "dg-sub dg-human-text")) +
  at(0.8, box(30, 150, 158, 32, "dg-ghost") + tx(109, 171, "...", "dg-sub")) +
  at(1.4, box(280, 96, 100, 52) + tx(330, 127, "agent")) +
  at(2.0, arrow(194, 124, 272, 122, "dg-line dg-human"))
);

// 2. The file system: the conversation forgets, the files keep the context.
{
  let conv = "";
  [70, 58, 76, 62, 70, 54].forEach((w, i) => {
    conv += at(0.2 + i * 0.12, line(28, 62 + i * 20, 28 + w, 62 + i * 20, i < 2 ? "dg-line dg-ghost" : "dg-line"));
  });
  scenes.push(
    at(0, box(14, 34, 116, 150) + tx(72, 52, "conversation", "dg-sub")) + conv +
    at(1.5, arrow(136, 110, 196, 110) + tx(166, 98, "written", "dg-sub")) +
    at(1.8, box(202, 34, 184, 150, "dg-human") + tx(294, 52, "files", "dg-sub dg-human-text")) +
    at(2.1, box(218, 64, 74, 28) + tx(255, 83, "ticket", "dg-sub") + box(298, 64, 74, 28) + tx(335, 83, "plan", "dg-sub")) +
    at(2.4, box(218, 104, 74, 28) + tx(255, 123, "notes", "dg-sub") + box(298, 104, 74, 28) + tx(335, 123, "results", "dg-sub")) +
    ""
  );
}

// 3. The agent node: a goal, a place to work, a check that says when it is done.
scenes.push(
  at(0, box(10, 92, 74, 44) + tx(47, 119, "goal")) +
  at(0.4, arrow(90, 114, 112, 114)) +
  at(0.6, box(118, 40, 170, 148, "dg-runtime") + tx(203, 60, "own container", "dg-sub")) +
  at(0.9, box(134, 74, 138, 34) + tx(203, 96, "copy of the code", "dg-sub")) +
  at(1.2, box(134, 124, 70, 40, "dg-human") + tx(169, 149, "agent", "dg-label dg-human-text")) +
  at(1.5, busy(240, 144, 10)) +
  at(2.0, arrow(294, 114, 316, 114)) +
  at(2.2, box(320, 92, 70, 44) + tx(355, 113, "check") + tx(355, 128, "done?", "dg-sub"))
);

// 4. The tools: a step gets only the operations it lists.
{
  const ops = ["read an issue", "post a comment", "...", "..."];
  let list = "";
  ops.forEach((o, i) => {
    const on = i === 0;
    list += at(0.3 + i * 0.15, box(212, 50 + i * 40, 170, 30, on ? "dg-human" : "dg-ghost") +
      tx(297, 70 + i * 40, o, on ? "dg-sub dg-human-text" : "dg-sub"));
  });
  scenes.push(
    at(0, box(196, 24, 202, 196) + tx(297, 40, "the service", "dg-sub")) + list +
    at(1.2, box(14, 46, 120, 48) + tx(74, 67, "a step") + tx(74, 84, "that only reads", "dg-sub")) +
    at(1.6, arrow(140, 68, 206, 66, "dg-line dg-human"))
  );
}

// 5. The model: every step picks its own, and the reviewer is not the coder.
scenes.push(
  at(0, box(14, 70, 104, 56) + tx(66, 94, "plan") + tx(66, 112, "strong model", "dg-sub")) +
  at(0.5, arrow(124, 98, 146, 98)) +
  at(0.7, box(152, 70, 104, 56) + tx(204, 94, "code") + tx(204, 112, "model A", "dg-sub")) +
  at(1.2, arrow(262, 98, 284, 98)) +
  at(1.4, box(290, 70, 100, 56, "dg-human") + tx(340, 94, "review", "dg-label dg-human-text") + tx(340, 112, "model B", "dg-sub")) +
  at(2.0, box(152, 158, 104, 40, "dg-ghost") + tx(204, 183, "routine job", "dg-sub")) +
  at(2.0, tx(320, 178, "cheaper model", "dg-sub"))
);

// 6. The check: one question, yes or no, plain code.
scenes.push(
  at(0, box(14, 92, 90, 48) + tx(59, 121, "the work")) +
  at(0.4, arrow(110, 116, 140, 116)) +
  at(0.6, box(146, 82, 112, 68) + tx(202, 108, "check") + tx(202, 126, "plain code", "dg-sub") + tx(202, 140, "no model", "dg-sub")) +
  at(1.2, arrow(264, 104, 300, 70) + box(304, 50, 80, 36, "dg-human") + tx(344, 73, "yes", "dg-label dg-human-text")) +
  at(1.6, arrow(264, 128, 300, 162) + box(304, 146, 80, 36, "dg-fail") + tx(344, 169, "no", "dg-label dg-fail-text"))
);

// 7. The limits: a loop that stops, and a place where errors go.
scenes.push(
  at(0, box(14, 30, 96, 44) + tx(62, 57, "build")) +
  at(0.3, arrow(62, 80, 62, 112)) +
  at(0.5, box(14, 118, 96, 44) + tx(62, 145, "check")) +
  at(0.8, `<path class="dg-line dg-back ls-loop" d="M116,140 C160,140 160,52 116,52"/>` + head(116, 52, -1, 0, "dg-line dg-back")) +
  at(1.1, box(190, 36, 26, 26) + box(224, 36, 26, 26) + box(258, 36, 26, 26)) +
  at(1.4, cross(203, 49, 6)) + at(1.8, cross(237, 49, 6)) + at(2.2, cross(271, 49, 6)) +
  at(2.5, `<path class="dg-line dg-stop sd" pathLength="1" d="M300,28 L300,72"/>` + tx(330, 54, "limit", "dg-label", "start")) +
  at(3.0, arrow(116, 160, 190, 178, "dg-line dg-fail") + box(196, 158, 132, 40) + tx(262, 183, "where errors go", "dg-sub"))
);

// 8. The human: the run pauses at a human step, who approves or rejects.
scenes.push(
  at(0, box(14, 92, 70, 44) + tx(49, 119, "step")) +
  at(0.3, arrow(90, 114, 118, 114)) +
  at(0.5, box(124, 84, 104, 60, "dg-human") + tx(176, 112, "human", "dg-label dg-human-text") + tx(176, 130, "decides", "dg-sub")) +
  at(0.9, busy(176, 166)) +
  at(1.8, arrow(234, 102, 270, 72) + box(276, 52, 104, 36) + tx(328, 75, "approve")) +
  at(2.2, arrow(234, 126, 270, 156) + box(276, 140, 104, 36) + tx(328, 163, "reject"))
);

// 9. The entry points: the interface for a human, an MCP server for any client.
scenes.push(
  at(0, box(140, 80, 120, 70) + tx(200, 120, "platform")) +
  at(0.5, box(10, 40, 100, 40, "dg-human") + tx(60, 65, "a human", "dg-label dg-human-text")) +
  at(0.8, arrow(110, 60, 140, 92, "dg-line dg-human") + tx(60, 100, "interface", "dg-sub")) +
  at(1.4, box(290, 40, 100, 40) + tx(340, 65, "MCP client")) +
  at(1.7, arrow(290, 60, 260, 92) + tx(340, 100, "MCP server", "dg-sub")) +
  at(2.3, box(262, 150, 130, 44, "dg-runtime") + tx(327, 177, "coding agent")) +
  at(2.7, arrow(270, 150, 262, 144))
);

// 10. The whole graph: one graph, and a panel for the selected step.
{
  const ns = [[20, 40], [20, 100], [20, 160], [96, 100]];
  let g = "";
  ns.forEach(([x, y], i) => { g += at(i * 0.15, box(x, y, 56, 30, i === 3 ? "dg-human" : "")); });
  g += at(0.6, arrow(78, 55, 92, 108) + arrow(78, 115, 92, 115) + arrow(78, 175, 92, 122));
  const rows = ["model", "container", "what it may do", "tools", "what it writes"];
  let panel = "";
  rows.forEach((r, i) => { panel += at(1.6 + i * 0.2, line(232, 70 + i * 28, 250, 70 + i * 28, "dg-line dg-human") + tx(258, 74 + i * 28, r, "dg-sub", "start")); });
  scenes.push(
    g +
    at(0.9, tx(100, 150, "coding agent", "dg-sub dg-human-text", "start")) +
    at(1.2, box(216, 30, 172, 178) + tx(302, 50, "the panel", "dg-sub")) +
    at(1.3, line(156, 115, 214, 115, "dg-line dg-human")) +
    panel
  );
}

// 11. One set of bricks: two projects, their own skills, workflow and checks.
{
  let bricks = "";
  for (let i = 0; i < 6; i++) bricks += at(1.4 + i * 0.1, box(26 + i * 60, 176, 50, 26));
  const proj = (x, name, d) => at(d,
    box(x, 22, 166, 120) + tx(x + 83, 42, name, "dg-sub") +
    box(x + 14, 54, 138, 22, "dg-human") + tx(x + 83, 70, "its skills", "dg-sub dg-human-text") +
    box(x + 14, 82, 138, 22, "dg-human") + tx(x + 83, 98, "its workflow", "dg-sub dg-human-text") +
    box(x + 14, 110, 138, 22, "dg-human") + tx(x + 83, 126, "its checks", "dg-sub dg-human-text"));
  scenes.push(
    proj(20, "project one", 0) + proj(214, "project two", 0.5) +
    at(1.2, line(103, 146, 103, 170, "dg-line dg-ghost") + line(297, 146, 297, 170, "dg-line dg-ghost")) +
    bricks
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
