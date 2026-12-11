// The lesson drawing for "How a coding agent ships a change".
//   node scripts/diagrams/lesson-ship-a-change.mjs wide   two rows, for a desktop
//   node scripts/diagrams/lesson-ship-a-change.mjs tall   one column, for a phone
//
// The same graph as the workflow post. Every node and edge sits in a group with
// data-node, which the lesson script lights up one step at a time; both drawings
// carry the same ids, so one script drives whichever is on screen. Seeded, so
// re-running prints byte-identical output.
const mode = process.argv[2] === "tall" ? "tall" : "wide";
let seed = mode === "tall" ? 20261211 : 20261212;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const j = (n = 2) => (rnd() - 0.5) * n * 2;
const r1 = (n) => Math.round(n * 10) / 10;

function box(x, y, w, h) {
  const o = () => j(2.2);
  return [
    `M${r1(x + o())},${r1(y + o())}`,
    `C${r1(x + w * 0.4 + o())},${r1(y + o())} ${r1(x + w * 0.7 + o())},${r1(y + o())} ${r1(x + w + o())},${r1(y + o())}`,
    `C${r1(x + w + o())},${r1(y + h * 0.45 + o())} ${r1(x + w + o())},${r1(y + h * 0.7 + o())} ${r1(x + w + o())},${r1(y + h + o())}`,
    `C${r1(x + w * 0.6 + o())},${r1(y + h + o())} ${r1(x + w * 0.3 + o())},${r1(y + h + o())} ${r1(x + o())},${r1(y + h + o())}`,
    `C${r1(x + o())},${r1(y + h * 0.6 + o())} ${r1(x + o())},${r1(y + h * 0.3 + o())} ${r1(x + o())},${r1(y - 1.5 + o())}`,
  ].join(" ");
}
const sk = (x, y, w, h, cls = "") =>
  `<path class="dg-box ${cls}" d="${box(x, y, w, h)}"/><path class="dg-box dg-box2 ${cls}" d="${box(x, y, w, h)}"/>`;
const tx = (x, y, s, cls = "dg-label", a = "middle") => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${a}">${s}</text>`;
// An arrowhead at (x, y) pointing in direction (dx, dy).
function head(x, y, dx, dy, cls = "dg-line") {
  const len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, s = 7, w = 5;
  const bx = x - ux * s, by = y - uy * s;
  return `<path class="${cls}" d="M${r1(bx - uy * w)},${r1(by + ux * w)} L${x},${y} L${r1(bx + uy * w)},${r1(by - ux * w)}"/>`;
}

const NODES = [
  { id: "work", label: "work item" },
  { id: "intake", label: "intake" },
  { id: "plan", label: "plan" },
  { id: "build", label: "build", sub: "own container" },
  { id: "verdict", label: "verdict", sub: "no model in it" },
  { id: "review", label: "review" },
  { id: "draft", label: "draft MR" },
  { id: "you", label: "you", sub: "merge or not", human: true },
];

let W, H, place;
if (mode === "wide") {
  // Two rows that snake: left to right on top, then right to left underneath,
  // so verdict sits straight under build and the retry arrow stays short.
  const cols = [16, 186, 356, 526], bw = 124, bh = 54, rowY = [24, 178];
  W = 760; H = rowY[1] + bh + 24;
  place = (i) => i < 4 ? { x: cols[i], y: rowY[0], w: bw, h: bh } : { x: cols[7 - i], y: rowY[1], w: bw, h: bh };
} else {
  const X = 120, bw = 180, step = 76, top = 16;
  W = 440; H = top + 7 * step + 54 + 16;
  place = (i) => ({ x: X, y: top + i * step, w: bw, h: NODES[i].sub ? 54 : 46 });
}
const N = NODES.map((n, i) => ({ ...n, ...place(i) }));
const by = Object.fromEntries(N.map((n) => [n.id, n]));
const cx = (n) => n.x + n.w / 2, cy = (n) => n.y + n.h / 2;

let out = "";
const edge = (id, d, hd, extra = "", cls = "dg-line ls-draw") =>
  `<g class="ls-edge" data-node="${id}"><path class="${cls}" pathLength="1" d="${d}"/>${hd}${extra}</g>`;

if (mode === "wide") {
  // Top row, left to right.
  for (let i = 1; i < 4; i++) {
    const a = N[i - 1], b = N[i], y = cy(a), x1 = a.x + a.w + 3, x2 = b.x - 3;
    out += edge(b.id, `M${x1},${y} Q${r1((x1 + x2) / 2)},${r1(y + j(1.5))} ${x2},${y}`, head(x2, y, 1, 0));
  }
  // Down from build to verdict, on the left half of the column.
  {
    const x = by.build.x + 40, y1 = by.build.y + by.build.h + 3, y2 = by.verdict.y - 3;
    out += edge("verdict", `M${x},${y1} Q${r1(x + j(1.5))},${r1((y1 + y2) / 2)} ${x},${y2}`, head(x, y2, 0, 1));
  }
  // Bottom row, right to left.
  for (let i = 5; i < 8; i++) {
    const a = N[i - 1], b = N[i], y = cy(a), x1 = a.x - 3, x2 = b.x + b.w + 3;
    out += edge(b.id, `M${x1},${y} Q${r1((x1 + x2) / 2)},${r1(y + j(1.5))} ${x2},${y}`, head(x2, y, -1, 0));
  }
  // Red goes back up to the build, a limited number of times.
  {
    const x = by.build.x + by.build.w - 24, y1 = by.verdict.y - 3, y2 = by.build.y + by.build.h + 3;
    out += edge("retry", `M${x},${y1} C${x + 10},${r1(y1 - 30)} ${x + 10},${r1(y2 + 30)} ${x},${y2}`,
      head(x, y2, 0, -1, "dg-line dg-back"),
      tx(by.build.x + by.build.w + 14, r1((y1 + y2) / 2 - 3), "red: back", "dg-edge dg-edge-back", "start") +
      tx(by.build.x + by.build.w + 14, r1((y1 + y2) / 2 + 11), "with a limit", "dg-edge dg-edge-back", "start"),
      "dg-line dg-back ls-march");
  }
  // A ticket with no project to fit drops from intake to the person.
  {
    const a = by.intake, b = by.you, x1 = a.x + 24, y1 = a.y + a.h + 3, x2 = cx(b) + 10, y2 = b.y - 3;
    out += edge("needsinfo", `M${x1},${y1} C${x1},${r1(y1 + 46)} ${x2},${r1(y2 - 46)} ${x2},${y2}`, head(x2, y2, 0, 1),
      tx(x1 + 9, r1(y1 + 30), "needs info", "dg-edge", "start"));
  }
} else {
  const x = cx(N[0]);
  for (let i = 1; i < N.length; i++) {
    const a = N[i - 1], b = N[i], y1 = a.y + a.h + 2, y2 = b.y - 3;
    out += edge(b.id, `M${x},${r1(y1)} Q${r1(x + j(1.5))},${r1((y1 + y2) / 2)} ${x},${r1(y2)}`, head(x, r1(y2), 0, 1));
  }
  {
    const yv = cy(by.verdict), yb = cy(by.build), xr = by.build.x + by.build.w + 2;
    out += edge("retry", `M${xr},${yv} C${xr + 40},${yv} ${xr + 40},${yb} ${xr + 4},${yb}`,
      head(xr + 3, yb, -1, 0, "dg-line dg-back"),
      tx(xr + 40, r1((yv + yb) / 2 - 4), "red: back", "dg-edge dg-edge-back", "start") +
      tx(xr + 40, r1((yv + yb) / 2 + 10), "with a limit", "dg-edge dg-edge-back", "start"),
      "dg-line dg-back ls-march");
  }
  {
    const yi = cy(by.intake), yy = cy(by.you), xl = by.intake.x - 2;
    out += edge("needsinfo", `M${xl},${yi} C${xl - 50},${yi} ${xl - 50},${yy} ${xl - 5},${yy}`, head(xl - 4, yy, 1, 0),
      tx(72, r1((yi + yy) / 2 - 4), "needs", "dg-edge", "end") + tx(72, r1((yi + yy) / 2 + 10), "info", "dg-edge", "end"));
  }
}

for (const n of N) {
  out += `<g class="ls-node" data-node="${n.id}">` + sk(n.x, n.y, n.w, n.h, n.human ? "dg-human" : "");
  if (n.sub) {
    out += tx(cx(n), n.y + n.h / 2 - 4, n.label, n.human ? "dg-label dg-human-text" : "dg-label") + tx(cx(n), n.y + n.h / 2 + 13, n.sub, "dg-sub");
  } else {
    out += tx(cx(n), n.y + n.h / 2 + 5, n.label, "dg-label");
  }
  out += `</g>`;
}

const p = mode === "wide" ? "lsw" : "lst";
console.log(
  `<svg class="ls-svg ls-svg-${mode}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${p}-title ${p}-desc" preserveAspectRatio="xMidYMid meet">` +
  `<title id="${p}-title">From ticket to merge request</title>` +
  `<desc id="${p}-desc">A work item goes to intake, then plan, then a build step where an agent works in its own container. A verdict step with no model in it reads the pipeline. Red goes back to the build, a limited number of times. Green goes to review, then a draft merge request, then a person who merges or not. From intake, an edge marked needs info goes straight to the person.</desc>` +
  out + `</svg>`
);
