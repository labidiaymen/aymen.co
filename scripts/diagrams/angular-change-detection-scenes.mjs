// One animated scene per slide of the explainer "How Angular checks a component
// tree". The Angular render experiment is its worked example, from slide 2 on.
//   node scripts/diagrams/angular-change-detection-scenes.mjs > scenes.html
//
// Same grammar as the other course scenes: parts carry class "sa" (fade in) or
// "sd" (draw the stroke) with a --d delay, and play when the lesson script marks
// the scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261218;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const j = (n = 2) => (rnd() - 0.5) * n * 2;
const r1 = (n) => Math.round(n * 10) / 10;
const W = 400, H = 240;

function boxPath(x, y, w, h) {
  const o = () => j(1.4);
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
const tx = (x, y, s, cls = "dg-label", a = "middle") => `<text class="${cls}" x="${r1(x)}" y="${r1(y)}" text-anchor="${a}">${s}</text>`;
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
const dot = (cx, cy, r = 3.5, cls = "") => `<circle class="ls-dot${cls ? " " + cls : ""}" cx="${r1(cx)}" cy="${r1(cy)}" r="${r}"${cls === "accent" ? ' style="fill:var(--accent)"' : ""}/>`;
const cross = (x, y, s, cls = "dg-line dg-stop") =>
  `<path class="${cls} sd" pathLength="1" d="M${x - s},${y - s} L${x + s},${y + s}"/><path class="${cls} sd" pathLength="1" d="M${x + s},${y - s} L${x - s},${y + s}"/>`;
const step = (x, y, w, s, cls, d, h = 36) => at(d, box(x, y, w, h, cls) + tx(x + w / 2, y + h / 2 + 5, s, cls === "dg-human" ? "dg-label dg-human-text" : "dg-label"));

// The shop of the Angular render experiment, with its short names
// (TREE in scripts/experiments/angular-render.js).
const TREE = ["root", [
  ["header"],
  ["main", [
    ["list", [["card"], ["card"], ["card"]]],
    ["cart", [["item"], ["total"]]],
  ]],
  ["footer"],
]];

// Lays the tree out in a frame: leaves spread evenly, parents centred over
// their children, one row per depth.
function layout(x0, x1, y0, rowH) {
  const nodes = [];
  (function walk(def, parent, depth) {
    const n = { name: def[0], parent, depth, children: [], i: nodes.length };
    nodes.push(n);
    if (parent) parent.children.push(n);
    for (const c of def[1] || []) walk(c, n, depth + 1);
  })(TREE, null, 0);
  const leaves = nodes.filter((n) => !n.children.length);
  const gap = (x1 - x0) / (leaves.length - 1);
  let k = 0;
  (function place(n) {
    if (!n.children.length) n.x = x0 + k++ * gap;
    else { n.children.forEach(place); n.x = (n.children[0].x + n.children[n.children.length - 1].x) / 2; }
    n.y = y0 + n.depth * rowH;
  })(nodes[0]);
  return nodes;
}
const byPath = (nodes, ...names) => {
  // Follows names from the root: byPath(nodes, "main", "list", "card").
  let n = nodes[0];
  for (const s of names) n = n.children.find((c) => c.name === s);
  return n;
};
const pathUp = (n) => { const p = []; for (let q = n; q; q = q.parent) p.unshift(q); return p; };

// A tree of labelled boxes. `state(n)` gives "on" (accent), "off" (ghost) or "".
const BW = 48, BH = 24;
function tree(nodes, state = () => "", delay = (n) => n.depth * 0.3, edgeCls = (n) => (state(n) === "off" ? "dg-line dg-ghost" : "dg-line")) {
  let g = "";
  for (const n of nodes) {
    const s = state(n);
    const cls = s === "on" ? "dg-human" : s === "off" ? "dg-ghost" : "";
    const tcls = s === "on" ? "dg-sub dg-human-text" : s === "off" ? "dg-sub dg-ghost" : "dg-sub";
    let edge = "";
    if (n.parent) {
      const top = n.parent.y + BH / 2, mid = (n.parent.y + n.y) / 2, bottom = n.y - BH / 2;
      edge = `<path class="${edgeCls(n)}" d="M${r1(n.parent.x)},${r1(top)} L${r1(n.parent.x)},${r1(mid)} L${r1(n.x)},${r1(mid)} L${r1(n.x)},${r1(bottom)}"/>`;
    }
    g += at(delay(n), edge + box(n.x - BW / 2, n.y - BH / 2, BW, BH, cls) + tx(n.x, n.y + 3.5, n.name, tcls).replace("<text ", '<text style="font-size:10.5px" '));
  }
  return g;
}
// The same tree as dots, for the small side-by-side trees of slide 12.
function dotTree(nodes, state, d0) {
  let g = "";
  for (const n of nodes) {
    if (n.parent) g += `<path class="dg-line dg-ghost" style="stroke-width:1" d="M${r1(n.parent.x)},${r1(n.parent.y)} L${r1(n.parent.x)},${r1((n.parent.y + n.y) / 2)} L${r1(n.x)},${r1((n.parent.y + n.y) / 2)} L${r1(n.x)},${r1(n.y)}"/>`;
  }
  for (const n of nodes) {
    const s = state(n);
    g += at(d0 + n.depth * 0.25, dot(n.x, n.y, s === "on" ? 4.5 : 3.5, s === "on" ? "accent" : "dg-ghost"));
  }
  return g;
}

const scenes = [];

// 1. A tree of components, checked from the top down.
{
  const nodes = layout(28, 352, 30, 58);
  scenes.push(
    tree(nodes) +
    at(1.4, arrow(390, 24, 390, 206, "dg-line dg-human")) +
    at(1.7, tx(394, 228, "top to bottom", "dg-sub dg-human-text", "end"))
  );
}

// 2. The experiment: one block per component, tap one.
{
  const nodes = layout(30, 370, 30, 58);
  const card = byPath(nodes, "main", "list", "card");
  scenes.push(
    tree(nodes, (n) => (n === card ? "on" : "")) +
    at(1.4, tx(card.x - BW / 2 - 30, card.y + 4, "tap", "dg-sub dg-human-text") + arrow(card.x - BW / 2 - 18, card.y, card.x - BW / 2 - 4, card.y, "dg-line dg-human")) +
    at(1.7, tx(200, 232, "one block of cubes per component", "dg-sub"))
  );
}

// 3. Zone.js: events, timers and requests start a check.
scenes.push(
  step(14, 30, 110, "click", "", 0) +
  step(14, 92, 110, "setTimeout", "", 0.2) +
  step(14, 154, 110, "request", "", 0.4) +
  at(0.7, arrow(128, 48, 166, 104) + arrow(128, 110, 166, 110) + arrow(128, 172, 166, 116)) +
  step(170, 92, 92, "zone.js", "dg-human", 0.9) +
  at(1.2, arrow(266, 110, 296, 110)) +
  step(300, 92, 90, "check", "", 1.4) +
  at(1.8, tx(345, 156, "data changed", "dg-sub") + tx(345, 172, "or not", "dg-sub")) +
  at(2.1, tx(216, 226, "it sees the task, not the data", "dg-sub dg-human-text"))
);

// 4. Zoneless: Angular waits to be told.
scenes.push(
  step(14, 18, 150, "markForCheck()", "", 0) +
  step(14, 66, 150, "setInput()", "", 0.2) +
  step(14, 114, 150, "signal.set()", "", 0.4) +
  step(14, 162, 150, "(click) runs", "", 0.6) +
  at(0.9, arrow(168, 36, 236, 104) + arrow(168, 84, 236, 110) + arrow(168, 132, 236, 116) + arrow(168, 180, 236, 122)) +
  step(240, 94, 146, "check", "dg-human", 1.2) +
  at(1.6, tx(313, 160, "no zone.js", "dg-sub")) +
  at(1.9, tx(200, 226, "Angular waits to be told", "dg-sub dg-human-text"))
);

// 5. Eager everywhere: every component, level by level.
{
  const nodes = layout(30, 370, 30, 58);
  scenes.push(
    tree(nodes, () => "on", (n) => 0.2 + n.depth * 0.35) +
    at(1.8, tx(200, 230, "every component is checked", "dg-sub dg-human-text"))
  );
}

// 6. OnPush: four reasons open the subtree, anything else skips it.
{
  const reasons = ["new input", "event inside", "markForCheck", "signal changed"];
  let g = "";
  reasons.forEach((s, i) => {
    const y = 20 + i * 46;
    g += step(8, y, 148, s, "", 0.2 * i, 32);
    g += at(0.9 + 0.1 * i, arrow(160, y + 16, 214, 106 + i * 4));
  });
  scenes.push(
    g +
    step(218, 90, 120, "OnPush", "dg-human", 1.4, 40) +
    at(1.7, tx(278, 150, "subtree checked", "dg-sub dg-human-text")) +
    at(2.0, tx(200, 222, "no reason: the whole subtree is skipped", "dg-sub"))
  );
}

// 7. OnPush everywhere: an event checks the path up to the root.
{
  const nodes = layout(30, 370, 30, 58);
  const card = byPath(nodes, "main", "list", "card");
  const path = pathUp(card);
  scenes.push(
    tree(nodes, (n) => (path.includes(n) ? "on" : "off"), (n) => (path.includes(n) ? 0.6 + n.depth * 0.3 : 0),
      (n) => (path.includes(n) ? "dg-line dg-human" : "dg-line dg-ghost")) +
    at(0.3, tx(card.x - BW / 2 - 26, card.y + 4, "event", "dg-sub dg-human-text")) +
    at(1.9, tx(224, 228, "the rest is skipped", "dg-sub"))
  );
}

// 8. markForCheck: a timer changes the data, nothing told Angular.
scenes.push(
  step(8, 34, 118, "setInterval", "", 0) +
  at(0.3, arrow(130, 52, 166, 52)) +
  step(170, 34, 104, "ticks++", "", 0.5) +
  at(0.8, arrow(278, 52, 316, 52, "dg-line dg-ghost")) +
  step(320, 34, 70, "view", "dg-ghost", 1.0) +
  at(1.2, cross(290, 52, 6)) +
  at(1.4, tx(355, 94, "not checked", "dg-sub")) +
  at(1.8, arrow(222, 74, 222, 128)) +
  step(150, 132, 144, "markForCheck()", "dg-human", 2.0) +
  at(2.3, arrow(298, 150, 316, 150, "dg-line dg-human")) +
  step(320, 132, 70, "view", "dg-human", 2.5) +
  at(2.8, tx(355, 196, "checked", "dg-sub dg-human-text"))
);

// 9. Same object, same reference: Object.is says nothing changed.
scenes.push(
  step(14, 40, 104, "old value", "", 0) +
  step(14, 150, 104, "new value", "", 0.3) +
  at(0.6, arrow(122, 58, 196, 96) + arrow(122, 168, 196, 130)) +
  step(200, 86, 110, "{ items }", "", 0.8, 50) +
  at(1.1, tx(255, 160, "one object,", "dg-sub") + tx(255, 176, "changed in place", "dg-sub")) +
  at(1.5, tx(200, 24, "Object.is(old, new): true", "dg-sub dg-human-text")) +
  at(1.9, cross(350, 111, 12, "dg-line dg-human")) +
  at(2.1, tx(350, 146, "no check", "dg-sub dg-human-text"))
);

// 10. A signal read in one template: only that component is refreshed.
{
  const nodes = layout(30, 370, 30, 58);
  const card = byPath(nodes, "main", "list", "card");
  scenes.push(
    tree(nodes, (n) => (n === card ? "on" : "off"), (n) => (n === card ? 1.4 : 0)) +
    step(4, 142, 60, "signal", "dg-human", 0.5, 30) +
    at(0.9, `<path class="dg-line dg-runtime sd" pathLength="1" d="M34,172 C34,196 44,204 ${r1(card.x - BW / 2 - 2)},${r1(card.y)}"/>`) +
    at(1.8, tx(250, 234, "only the reader is refreshed", "dg-sub"))
  );
}

// 11. The experiment's Signals tab: a faint walk down, one refresh.
{
  const nodes = layout(30, 370, 30, 58);
  const card = byPath(nodes, "main", "list", "card");
  const path = pathUp(card);
  scenes.push(
    tree(nodes, (n) => (n === card ? "on" : path.includes(n) ? "" : "off"), (n) => (n === card ? 1.6 : path.includes(n) ? 0.4 + n.depth * 0.3 : 0),
      (n) => (path.includes(n) ? "dg-line dg-runtime" : "dg-line dg-ghost")) +
    at(1.9, tx(108, 140, "passed through", "dg-sub", "end") + tx(108, 156, "not checked", "dg-sub", "end"))
  );
}

// 12. The three tabs side by side, as dots.
{
  const cols = [[12, 120, "Eager"], [145, 253, "OnPush"], [278, 386, "Signals"]];
  let g = "";
  cols.forEach(([x0, x1, name], k) => {
    const nodes = layout(x0, x1, 46, 46);
    const card = byPath(nodes, "main", "list", "card");
    const path = pathUp(card);
    const state = k === 0 ? () => "on" : k === 1 ? (n) => (path.includes(n) ? "on" : "") : (n) => (n === card ? "on" : "");
    g += at(0.6 * k, dotTree(nodes, state, 0.6 * k) + tx((x0 + x1) / 2, 214, name, "dg-label"));
  });
  scenes.push(
    g +
    at(2.0, tx(200, 22, "the same tap on one card", "dg-sub"))
  );
}

// 13. Read further.
{
  const paper = (x, y, name, sub, d) => at(d,
    box(x, y, 112, 128) + `<path class="dg-line" d="M${x + 88},${y} L${x + 112},${y + 24}"/>` +
    line(x + 14, y + 72, x + 96, y + 72, "dg-line dg-ghost") + line(x + 14, y + 88, x + 86, y + 88, "dg-line dg-ghost") +
    line(x + 14, y + 104, x + 92, y + 104, "dg-line dg-ghost") +
    tx(x + 56, y + 36, name) + tx(x + 56, y + 54, sub, "dg-sub"));
  scenes.push(
    paper(12, 50, "OnPush", "angular.dev", 0) +
    paper(144, 50, "Zoneless", "angular.dev", 0.3) +
    paper(276, 50, "Experiment", "the cubes", 0.6)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
