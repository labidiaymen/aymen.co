// One animated scene per slide of the explainer "How a coding agent works".
//   node scripts/diagrams/coding-agent-scenes.mjs > scenes.html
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
  at(0.6, node(140, 34, 120, 58, "read", "src/app.ts", "dg-human", H_)) +
  at(0.6, tx(200, 24, "tool call", "dg-sub")) +
  at(1.1, arrow(264, 63, 292, 63)) +
  at(1.3, node(296, 40, 90, 46, "harness", "", "dg-runtime")) +
  at(1.8, arrow(330, 92, 266, 156, "dg-line dg-human")) +
  at(2.0, node(140, 146, 120, 50, "result", "the file", "dg-human", H_)) +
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

// 6. Permissions: some actions run, some ask a person first, some are blocked.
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

// 7. The context fills up: every step adds to it, until it is compacted into a summary.
{
  const parts = ["instructions", "task", "file", "output", "file", "output", "file"];
  let out = at(0, `<path class="dg-line" d="M40,30 L40,214 L170,214 L170,30"/>`) +
    at(0.2, `<path class="dg-line dg-runtime sd" pathLength="1" d="M30,36 L180,36"/>` + tx(188, 40, "limit", "dg-sub", "start"));
  parts.forEach((p, i) => {
    const y = 186 - i * 25;
    out += at(0.4 + i * 0.3, box(46, y, 118, 22, i > 1 ? "" : "dg-ghost") + tx(105, y + 15, p, "dg-sub"));
  });
  out += at(2.8, arrow(178, 120, 266, 150, "dg-line dg-human")) + at(3.1, node(270, 140, 110, 44, "summary", "", "dg-human", H_));
  scenes.push(out);
}

// 8. Read further.
{
  const paper = (x, name, sub, d) => at(d,
    box(x, 50, 90, 118) + `<path class="dg-line" d="M${x + 70},50 L${x + 90},70"/>` +
    line(x + 12, 118, x + 74, 118, "dg-line dg-ghost") + line(x + 12, 134, x + 64, 134, "dg-line dg-ghost") +
    line(x + 12, 150, x + 70, 150, "dg-line dg-ghost") +
    tx(x + 45, 86, name) + tx(x + 45, 104, sub, "dg-sub"));
  scenes.push(
    paper(6, "Agents", "Anthropic", 0) +
    paper(104, "Claude", "Code docs", 0.25) +
    paper(202, "ReAct", "reason, act", 0.5) +
    paper(300, "SWE-agent", "interface", 0.75)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
