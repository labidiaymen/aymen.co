// One animated scene per slide of the lesson "How a coding agent ships a change".
//   node scripts/diagrams/lesson-scenes.mjs > scenes.html
//
// Each scene is a small hand-drawn SVG. Parts of it carry class "sa" (fade in)
// or "sd" (draw the stroke) with a --d delay, and play when the lesson script
// marks the scene "is-on". The last slide shows the full graph from
// lesson-ship-a-change.mjs instead, so it has no scene here. Seeded, so
// re-running prints byte-identical output.
let seed = 20261213;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const j = (n = 2) => (rnd() - 0.5) * n * 2;
const r1 = (n) => Math.round(n * 10) / 10;
const W = 400, H = 240;

function boxPath(x, y, w, h) {
  const o = () => j(1.8);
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
// A straight-ish arrow from (x1, y1) to (x2, y2) that draws itself.
const arrow = (x1, y1, x2, y2, cls = "dg-line") =>
  `<path class="${cls} sd" pathLength="1" d="M${x1},${y1} Q${r1((x1 + x2) / 2 + j(1.5))},${r1((y1 + y2) / 2 + j(1.5))} ${x2},${y2}"/>` +
  head(x2, y2, x2 - x1, y2 - y1, cls);
// A hand-drawn line that draws itself.
const line = (x1, y1, x2, y2, cls = "dg-line") =>
  `<path class="${cls} sd" pathLength="1" d="M${x1},${y1} Q${r1((x1 + x2) / 2 + j(1))},${r1((y1 + y2) / 2 + j(1))} ${x2},${y2}"/>`;
const at = (d, inner, cls = "sa") => `<g class="${cls}" style="--d:${d}s">${inner}</g>`;
const check = (x, y, cls = "dg-line dg-human") => `<path class="${cls} sd" pathLength="1" d="M${x},${y} l4,4 l8,-9"/>`;
const cross = (x, y, s, cls = "dg-line dg-fail") =>
  `<path class="${cls} sd" pathLength="1" d="M${x - s},${y - s} L${x + s},${y + s}"/><path class="${cls} sd" pathLength="1" d="M${x + s},${y - s} L${x - s},${y + s}"/>`;

const scenes = [];

// 0. The first ticket: a green pipeline, and changes nobody asked for.
scenes.push(
  at(0, box(16, 40, 164, 120) + tx(98, 66, "merge request") + line(32, 78, 164, 78, "dg-line dg-ghost")) +
  at(0.4, tx(32, 104, "pipeline", "dg-sub", "start") + tx(152, 104, "green", "dg-label dg-human-text", "end")) +
  at(0.6, check(156, 99)) +
  at(0.8, tx(32, 132, "agent fixed tests", "dg-sub", "start")) +
  at(1.2, arrow(188, 100, 222, 100)) +
  at(1.4, box(230, 24, 154, 160) + tx(307, 46, "the screen", "dg-sub")) +
  at(1.6, box(250, 60, 114, 26, "dg-human") + tx(307, 78, "asked for", "dg-label dg-human-text")) +
  at(2.2, box(250, 100, 114, 26, "dg-fail") + tx(307, 118, "also changed", "dg-label dg-fail-text")) +
  at(2.6, box(250, 140, 114, 26, "dg-fail") + tx(307, 158, "also changed", "dg-label dg-fail-text")) +
  at(3.2, tx(200, 214, "green, but wrong"))
);

// 1. Intake reads the ticket, plan writes down what will change.
scenes.push(
  at(0, box(14, 86, 96, 70) + tx(62, 112, "ticket") + line(30, 128, 94, 128, "dg-line dg-ghost") + line(30, 140, 80, 140, "dg-line dg-ghost")) +
  at(0.4, arrow(116, 121, 144, 121)) +
  at(0.6, box(150, 94, 100, 54) + tx(200, 118, "intake") + tx(200, 135, "reads it", "dg-sub")) +
  at(1.1, arrow(256, 121, 284, 121)) +
  at(1.3, box(290, 60, 96, 122) + tx(338, 84, "plan")) +
  at(1.6, line(304, 106, 372, 106)) +
  at(1.9, line(304, 124, 360, 124)) +
  at(2.2, line(304, 142, 368, 142)) +
  at(2.5, line(304, 160, 344, 160)) +
  at(2.8, tx(338, 210, "what will change", "dg-sub"))
);

// 2. Build: an agent in its own container, a branch, a push, a pipeline.
scenes.push(
  at(0, box(14, 22, 214, 190, "dg-runtime") + tx(121, 44, "own container", "dg-sub")) +
  at(0.4, box(34, 58, 174, 40) + tx(121, 83, "copy of the code")) +
  at(0.8, box(34, 120, 76, 40) + tx(72, 145, "agent")) +
  at(1.2, line(116, 140, 208, 140)) +
  at(1.4, `<circle class="ls-dot" cx="140" cy="140" r="4"/>`) +
  at(1.7, `<circle class="ls-dot" cx="166" cy="140" r="4"/>`) +
  at(2.0, `<circle class="ls-dot" cx="192" cy="140" r="4"/>` + tx(166, 166, "branch", "dg-sub")) +
  at(2.4, arrow(232, 117, 264, 117) + tx(248, 104, "push", "dg-sub")) +
  at(2.7, box(270, 88, 114, 58) + tx(327, 112, "pipeline")) +
  at(3.0,
    `<circle class="ls-dot ls-wait" cx="311" cy="130" r="3.5"/>` +
    `<circle class="ls-dot ls-wait" cx="327" cy="130" r="3.5" style="animation-delay:.2s"/>` +
    `<circle class="ls-dot ls-wait" cx="343" cy="130" r="3.5" style="animation-delay:.4s"/>` +
    tx(327, 168, "waiting", "dg-sub"))
);

// 3. Verdict: the agent's report is ignored, the pipeline is read again.
scenes.push(
  at(0, box(14, 30, 86, 44) + tx(57, 57, "agent")) +
  at(0.4, box(118, 22, 160, 44) + tx(198, 48, "pipeline is green", "dg-sub") +
    `<path class="dg-line sd" pathLength="1" d="M118,52 L104,58"/>`) +
  at(1.3, line(126, 44, 270, 44, "dg-line dg-fail") + tx(298, 48, "ignored", "dg-label dg-fail-text", "start")) +
  at(1.8, box(100, 140, 140, 60) + tx(170, 165, "verdict") + tx(170, 183, "no model in it", "dg-sub")) +
  at(2.2, box(290, 146, 96, 48) + tx(338, 175, "pipeline")) +
  at(2.6, arrow(246, 170, 284, 170) + tx(265, 222, "checks again", "dg-sub"))
);

// 4. Retry: red goes back to build, but only a limited number of times.
scenes.push(
  at(0, box(24, 30, 116, 50) + tx(82, 60, "build")) +
  at(0.3, arrow(82, 86, 82, 152)) +
  at(0.6, box(24, 158, 116, 50) + tx(82, 188, "verdict")) +
  at(1.0, `<path class="dg-line dg-back ls-loop" d="M146,183 C204,183 204,55 146,55"/>` + head(146, 55, -1, 0, "dg-line dg-back") +
    tx(200, 124, "red: again", "dg-edge dg-edge-back", "start")) +
  at(1.2, tx(308, 44, "tries", "dg-sub")) +
  at(1.3, box(254, 62, 30, 30)) +
  at(1.5, box(292, 62, 30, 30)) +
  at(1.7, box(330, 62, 30, 30)) +
  at(1.9, cross(269, 77, 7)) +
  at(2.5, cross(307, 77, 7)) +
  at(3.1, cross(345, 77, 7)) +
  at(3.5, `<path class="dg-line dg-stop sd" pathLength="1" d="M372,52 L372,104"/>` + tx(372, 128, "limit"))
);

// 5. A review step reads the changes, then a draft merge request opens.
{
  const rows = [["+", 140], ["+", 104], ["-", 120], ["+", 80], ["-", 128], ["+", 96]];
  let diff = "";
  rows.forEach(([s, w], i) => {
    const y = 74 + i * 20;
    diff += at(0.3 + i * 0.15,
      tx(32, y + 4, s, s === "+" ? "dg-label dg-human-text" : "dg-label dg-fail-text") +
      line(46, y, 46 + w, y, "dg-line dg-ghost"));
  });
  scenes.push(
    at(0, box(14, 26, 196, 186) + tx(112, 48, "the changes", "dg-sub")) + diff +
    at(1.3, `<path class="dg-line dg-human ls-scan" d="M24,64 L200,64"/>`) +
    at(1.0, box(236, 34, 150, 54) + tx(311, 58, "review") + tx(311, 75, "reads the changes", "dg-sub")) +
    at(2.0, arrow(311, 94, 311, 132)) +
    at(2.3, box(236, 138, 150, 62) + tx(311, 164, "draft MR") + tx(311, 182, "for me to review", "dg-sub"))
  );
}

// 6. You: the draft, the pipeline result and the review arrive, you decide.
scenes.push(
  at(0, box(14, 22, 126, 40) + tx(77, 47, "draft MR")) +
  at(0.3, box(14, 98, 126, 40) + tx(77, 123, "pipeline")) +
  at(0.6, box(14, 174, 126, 40) + tx(77, 199, "review")) +
  at(1.0, arrow(146, 46, 186, 102) + arrow(146, 118, 186, 118) + arrow(146, 192, 186, 136)) +
  at(1.6, box(192, 86, 92, 66, "dg-human") + tx(238, 124, "you", "dg-label dg-human-text")) +
  at(2.2, arrow(290, 108, 312, 80) + box(316, 58, 70, 34) + tx(351, 80, "merge")) +
  at(2.5, arrow(290, 132, 312, 160) + box(316, 146, 70, 34) + tx(351, 168, "not"))
);

// 7. Needs info: no project fits, the ticket goes to a person, nothing fails.
scenes.push(
  at(0, box(14, 34, 92, 50) + tx(60, 64, "ticket")) +
  at(0.3, arrow(112, 59, 140, 59)) +
  at(0.5, box(146, 34, 104, 50) + tx(198, 64, "intake")) +
  at(1.0, tx(198, 108, "no project fits", "dg-sub")) +
  at(1.4, arrow(198, 116, 198, 150, "dg-line dg-back")) +
  at(1.6, box(140, 156, 116, 46, "dg-back") + tx(198, 184, "needs info", "dg-label dg-human-text")) +
  at(2.1, arrow(262, 179, 288, 179)) +
  at(2.3, box(294, 156, 92, 46, "dg-human") + tx(340, 184, "a person", "dg-label dg-human-text")) +
  at(2.9, tx(263, 228, "the run does not fail", "dg-sub"))
);

const out = scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`).join("\n");
process.stdout.write(out + "\n");
