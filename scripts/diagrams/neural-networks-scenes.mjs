// One animated scene per slide of the explainer "What is a neural network".
// The Warehouse robot is its worked example, from slide 2 on.
//   node scripts/diagrams/neural-networks-scenes.mjs > scenes.html
//
// Same grammar as the other course scenes: parts carry class "sa" (fade in) or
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
const dot = (cx, cy, r = 3.5, accent = false) => `<circle class="ls-dot" cx="${r1(cx)}" cy="${r1(cy)}" r="${r}"${accent ? ' style="fill:var(--accent)"' : ""}/>`;
const ring = (cx, cy, r, cls = "dg-line") => {
  // A hand-drawn circle: four arcs, each a little off.
  const p = [0, 1, 2, 3].map((k) => [cx + Math.cos(k * Math.PI / 2) * (r + j(0.8)), cy + Math.sin(k * Math.PI / 2) * (r + j(0.8))]);
  return `<path class="${cls}" d="M${r1(p[0][0])},${r1(p[0][1])} A${r} ${r} 0 0 1 ${r1(p[1][0])},${r1(p[1][1])} A${r} ${r} 0 0 1 ${r1(p[2][0])},${r1(p[2][1])} A${r} ${r} 0 0 1 ${r1(p[3][0])},${r1(p[3][1])} A${r} ${r} 0 0 1 ${r1(p[0][0])},${r1(p[0][1] - 1)}"/>`;
};
const cross = (x, y, s, cls = "dg-line dg-fail") =>
  `<path class="${cls} sd" pathLength="1" d="M${x - s},${y - s} L${x + s},${y + s}"/><path class="${cls} sd" pathLength="1" d="M${x + s},${y - s} L${x - s},${y + s}"/>`;
const step = (x, y, w, s, cls, d, h = 40) => at(d, box(x, y, w, h, cls) + tx(x + w / 2, y + h / 2 + 5, s, cls ? "dg-label dg-human-text" : "dg-label"));

// A column of n points between y0 and y1, with an extra gap before each index in `gaps`.
function column(x, n, y0, y1, gaps = [], gap = 0) {
  const step = (y1 - y0 - gaps.length * gap) / (n - 1);
  const ys = [];
  let y = y0;
  for (let i = 0; i < n; i++) { if (gaps.includes(i)) y += gap; ys.push([x, y]); y += step; }
  return ys;
}
// Every point of one column to every point of the next, in one faint path.
const wires = (a, b, cls = "dg-line dg-ghost", w = 0.5) =>
  `<path class="${cls}" style="stroke-width:${w}" d="${a.flatMap(([x1, y1]) => b.map(([x2, y2]) => `M${r1(x1)},${r1(y1)} L${r1(x2)},${r1(y2)}`)).join(" ")}"/>`;
const dots = (pts, r = 3.2, accent = []) => pts.map(([x, y], i) => dot(x, y, r, accent.includes(i))).join("");

const scenes = [];

// 1. Numbers in, numbers out: a small network, nothing else.
{
  const inp = column(118, 5, 44, 196);
  const hid = column(200, 4, 64, 176);
  const out = column(282, 3, 84, 156);
  scenes.push(
    at(0, dots(inp, 4) + tx(104, 30, "numbers in", "dg-sub", "end")) +
    at(0.5, wires(inp, hid, "dg-line dg-human", 0.9)) +
    at(0.8, dots(hid, 4)) +
    at(1.1, wires(hid, out, "dg-line dg-human", 0.9)) +
    at(1.4, dots(out, 4) + tx(296, 70, "numbers out", "dg-sub", "start")) +
    at(1.8, tx(200, 226, "every line is a weight, a number it learned", "dg-sub dg-human-text"))
  );
}

// 2. The example: what looks and what moves.
scenes.push(
  step(12, 24, 112, "camera", "", 0) +
  at(0.3, arrow(68, 68, 68, 96)) +
  step(12, 100, 112, "Florence-2", "", 0.5) +
  at(0.8, tx(68, 164, "looks: where", "dg-sub") + tx(68, 180, "the red box is", "dg-sub")) +
  at(1.1, arrow(128, 120, 158, 120)) +
  step(162, 100, 104, "plain code", "", 1.3) +
  at(1.6, tx(214, 164, "the targets,", "dg-sub") + tx(214, 180, "the turn,", "dg-sub") + tx(214, 196, "the belts", "dg-sub")) +
  at(1.9, arrow(270, 110, 290, 68) + arrow(270, 130, 290, 172)) +
  step(294, 44, 94, "legs net", "dg-human", 2.1) +
  step(294, 152, 94, "arms net", "dg-human", 2.3) +
  at(2.6, tx(341, 222, "move the joints", "dg-sub"))
);

// 3. One unit: multiply, add, squash.
{
  const ins = [[40, 56], [40, 120], [40, 184]];
  const names = ["input 1", "input 2", "input 3"];
  let g = "";
  ins.forEach(([x, y], i) => {
    g += at(0.2 * i, dot(x, y, 4) + tx(x - 10, y + 4, names[i].replace("input ", "x"), "dg-sub", "end"));
    g += at(0.6 + 0.2 * i, line(x + 6, y, 166, 120) + tx(x + 58, y + (i === 1 ? -6 : i === 0 ? 8 : -2), `× w${i + 1}`, "dg-sub"));
  });
  // tanh: a small curve that flattens at both ends.
  const curve = Array.from({ length: 21 }, (_, k) => { const u = -2.5 + k * 0.25; return `${r1(276 + u * 14)},${r1(120 - Math.tanh(u) * 24)}`; });
  scenes.push(
    g +
    at(1.3, ring(184, 120, 18) + tx(184, 125, "+", "dg-label")) +
    at(1.5, tx(184, 160, "add", "dg-sub")) +
    at(1.8, arrow(204, 120, 236, 120)) +
    at(2.0, box(240, 84, 72, 72, "dg-human") + `<path class="dg-line dg-human sd" pathLength="1" d="M${curve.join(" L")}"/>`) +
    at(2.2, tx(276, 176, "tanh", "dg-sub dg-human-text")) +
    at(2.5, arrow(316, 120, 350, 120)) +
    at(2.7, dot(360, 120, 4) + tx(360, 150, "-1 to 1", "dg-sub")) +
    at(3.0, tx(200, 222, "the weights w are what was learned", "dg-sub"))
  );
}

// 4. The legs: twenty numbers in, six out.
{
  const groups = [["tilt", 3], ["speed", 3], ["spin", 3], ["height", 1], ["joint angles", 6], ["clock", 2], ["distance left", 1], ["box", 1]];
  const starts = []; let n = 0;
  for (const [, c] of groups) { starts.push(n); n += c; }
  const inp = column(150, 20, 16, 222, starts.slice(1), 4);
  // The last two inputs get more room: their labels sit on one line each.
  inp[19][1] += 4;
  const hid = column(238, 16, 30, 210);
  const out = column(312, 6, 44, 212, [3], 26);
  let labels = "";
  groups.forEach(([name, c], k) => {
    const ys = inp.slice(starts[k], starts[k] + c).map((p) => p[1]);
    labels += tx(138, r1((ys[0] + ys[ys.length - 1]) / 2 + 4), name, "dg-sub", "end");
  });
  const outNames = ["hip", "knee", "ankle", "hip", "knee", "ankle"];
  scenes.push(
    at(0, dots(inp) + labels) +
    at(0.6, wires(inp, hid)) +
    at(0.9, dots(hid)) +
    at(1.2, wires(hid, out)) +
    at(1.5, dots(out, 3.6, [0, 1, 2, 3, 4, 5]) + outNames.map((s, i) => tx(324, out[i][1] + 4, s, "dg-sub dg-human-text", "start")).join("")) +
    at(1.8, tx(324, out[0][1] - 18, "left leg", "dg-sub", "start") + tx(324, out[3][1] - 18, "right leg", "dg-sub", "start")) +
    at(2.0, tx(238, 230, "16 hidden", "dg-sub"))
  );
}

// 5. A loop, read and answer, again and again.
scenes.push(
  step(140, 14, 120, "the body", "", 0) +
  at(0.3, arrow(262, 40, 316, 92)) +
  step(270, 96, 120, "20 numbers", "", 0.5) +
  at(0.8, arrow(316, 140, 262, 188)) +
  step(140, 176, 120, "the network", "dg-human", 1.0) +
  at(1.3, arrow(138, 188, 84, 140)) +
  step(10, 96, 120, "6 angles", "", 1.5) +
  at(1.8, arrow(84, 92, 138, 40)) +
  at(2.1, tx(200, 106, "every second", "dg-sub") + tx(200, 122, "physics step", "dg-sub") + tx(200, 138, "no plan", "dg-sub dg-human-text"))
);

// 6. The Walker's network, with two new inputs weighted zero.
{
  const inp = column(150, 20, 22, 218, [18], 14);
  const hid = column(250, 16, 30, 210);
  const out = column(330, 6, 50, 190);
  scenes.push(
    at(0, dots(inp.slice(0, 18)) + tx(138, 104, "the Walker's", "dg-sub", "end") + tx(138, 120, "18 inputs", "dg-sub", "end")) +
    at(0.3, wires(inp.slice(0, 18), hid) + dots(hid)) +
    at(0.6, wires(hid, out) + dots(out)) +
    at(0.9, tx(340, 30, "trained", "dg-sub", "start") + tx(340, 46, "to walk", "dg-sub", "start")) +
    at(1.4, wires(inp.slice(18), hid, "dg-line dg-runtime", 0.6) + dots(inp.slice(18), 3.6, [0, 1])) +
    at(1.7, tx(138, 202, "distance left", "dg-sub dg-human-text", "end") + tx(138, 222, "box", "dg-sub dg-human-text", "end")) +
    at(2.0, tx(338, 222, "new: weight 0", "dg-sub dg-human-text"))
  );
}

// The changes drawn on slides 6 and 7: pairs at angles that keep the line to
// the right of the centre free for its label.
const PAIRS = [[35, 72], [80, 64], [120, 70], [150, 66]].map(([a, r]) => [r * Math.cos(a * Math.PI / 180), -r * Math.sin(a * Math.PI / 180)]);

// 7. Copies with small changes, each tried both ways.
{
  const c = [170, 112];
  const dirs = PAIRS;
  let g = "";
  dirs.forEach(([dx, dy], i) => {
    g += at(0.5 + i * 0.25,
      line(c[0], c[1], c[0] + dx, c[1] + dy, "dg-line dg-ghost") + line(c[0], c[1], c[0] - dx, c[1] - dy, "dg-line dg-ghost") +
      dot(c[0] + dx, c[1] + dy, 4) + dot(c[0] - dx, c[1] - dy, 4) +
      tx(c[0] + dx * 1.22, c[1] + dy * 1.22 + 4, "+", "dg-sub") + tx(c[0] - dx * 1.22, c[1] - dy * 1.22 + 4, "−", "dg-sub"));
  });
  scenes.push(
    at(0, dot(c[0], c[1], 6, true) + tx(c[0] + 26, c[1] + 4, "the weights", "dg-sub dg-human-text", "start")) +
    g +
    at(1.8, tx(200, 214, "each change tried added and subtracted", "dg-sub")) +
    at(2.1, tx(200, 230, "every copy walks the same trip", "dg-sub"))
  );
}

// 8. Rank the copies, step toward the ones that cost less.
{
  const c = [150, 116];
  let g = "";
  PAIRS.forEach(([dx, dy]) => {
    g += line(c[0], c[1], c[0] + dx, c[1] + dy, "dg-line dg-ghost") + line(c[0], c[1], c[0] - dx, c[1] - dy, "dg-line dg-ghost") +
      dot(c[0] + dx, c[1] + dy, 4) + dot(c[0] - dx, c[1] - dy, 4);
  });
  const ranks = ["lowest cost", "", "", "", "", "", "", "highest cost"];
  let list = "";
  ranks.forEach((s, i) => {
    const y = 34 + i * 22;
    list += box(276, y - 12, 18, 18, i < 3 ? "dg-human" : "dg-ghost") + (s ? tx(302, y + 2, s, "dg-sub", "start") : "");
  });
  scenes.push(
    at(0, g + dot(c[0], c[1], 6, true)) +
    at(0.6, list) +
    at(1.0, tx(396, 220, "only the order counts", "dg-sub", "end")) +
    at(1.5, arrow(c[0], c[1], c[0] + 30, c[1] - 66, "dg-line dg-human")) +
    at(1.9, tx(c[0] - 8, 214, "Adam takes the step", "dg-sub dg-human-text"))
  );
}

// 9. The cost of one trip.
{
  const x0 = 30, x1 = 380, y = 170;
  // Walk 6 s, stand 2.5 s, twice: TRIP.walk and TRIP.stand.
  const seg = (x1 - x0) / 2, walk = seg * 6 / 8.5;
  const marks = [x0, x0 + walk, x0 + seg, x0 + seg + walk, x1];
  const last = (a, b) => box(b - (b - a) / 2.5, y - 84, (b - a) / 2.5, 84, "dg-human");
  // Distance to the goal: falls while walking, near zero while standing.
  const dist = (a, b) => Array.from({ length: 13 }, (_, k) => { const u = k / 12; return `${r1(a + u * (b - a))},${r1(y - 70 * (1 - u) ** 1.6 - 4)}`; });
  scenes.push(
    at(0, line(x0, y, x1, y) + marks.map((m) => `<path class="dg-line" d="M${r1(m)},${y - 5} L${r1(m)},${y + 5}"/>`).join("")) +
    at(0.3, tx((marks[0] + marks[1]) / 2, y + 22, "walk", "dg-sub") + tx((marks[1] + marks[2]) / 2, y + 22, "stand", "dg-sub") +
      tx((marks[2] + marks[3]) / 2, y + 22, "walk", "dg-sub") + tx((marks[3] + marks[4]) / 2, y + 22, "stand", "dg-sub")) +
    at(0.7, `<path class="dg-line sd" pathLength="1" d="M${dist(marks[0], marks[1]).join(" L")} L${r1(marks[2])},${y - 4}"/>` +
      `<path class="dg-line sd" pathLength="1" d="M${dist(marks[2], marks[3]).join(" L")} L${r1(marks[4])},${y - 4}"/>`) +
    at(1.0, tx(x0, 40, "every step: distance to the goal, and lean", "dg-sub", "start")) +
    at(1.5, last(marks[1], marks[2]) + last(marks[3], marks[4])) +
    at(1.8, tx(x1, 60, "last second: be there, be still", "dg-sub dg-human-text", "end")) +
    at(2.2, tx(200, 230, "a fall costs the most", "dg-sub"))
  );
}

// A body on two legs, side view: torso, then hip, knee and ankle angles.
function figure(x, hip, knee, ankle, cls = "dg-line") {
  const top = 70, hipY = 118, upper = 44, lower = 44;
  const kx = x + Math.sin(hip) * upper, ky = hipY + Math.cos(hip) * upper;
  const ax = kx + Math.sin(hip - knee) * lower, ay = ky + Math.cos(hip - knee) * lower;
  return box(x - 14, top, 28, hipY - top, cls === "dg-line" ? "" : "dg-human") +
    `<path class="${cls}" d="M${x},${hipY} L${r1(kx)},${r1(ky)} L${r1(ax)},${r1(ay)} L${r1(ax + 22 * Math.cos(ankle))},${r1(ay + 22 * Math.sin(ankle))}"/>`;
}

// 10. Walking is the network. Standing is plain code.
scenes.push(
  at(0, figure(90, 0.5, 0.7, 0.1) + `<path class="dg-line dg-ghost" d="M90,118 L${r1(90 - 18)},${r1(118 + 40)} L${r1(90 - 26)},206 L${r1(90 - 4)},206"/>`) +
  at(0.3, tx(90, 40, "walking", "dg-sub") + tx(90, 232, "the network", "dg-sub")) +
  at(0.8, arrow(146, 150, 232, 150) + tx(189, 136, "2 cm left", "dg-sub")) +
  at(1.2, figure(286, 0, 0, 0, "dg-line dg-human") + `<path class="dg-line dg-human" d="M286,118 L286,206 L308,206"/>`) +
  at(1.5, tx(286, 40, "standing", "dg-sub dg-human-text") + tx(286, 232, "plain code", "dg-sub dg-human-text")) +
  at(1.8, tx(318, 96, "upright", "dg-sub", "start") + tx(318, 168, "straight", "dg-sub", "start"))
);

// 11. The clock restarts at zero for every walk.
{
  const x0 = 40, x1 = 380, y = 118, amp = 50, per = 120;
  const wave = Array.from({ length: 69 }, (_, k) => { const x = x0 + k * 5; return `${x},${r1(y - amp * Math.sin((x - x0) / per * 2 * Math.PI))}`; });
  const others = [x0 + 34, x0 + 74, x0 + 196, x0 + 252];
  scenes.push(
    at(0, line(x0, y, x1, y, "dg-line dg-ghost") + tx(x0 - 8, y + 4, "0", "dg-sub", "end")) +
    at(0.3, `<path class="dg-line sd" pathLength="1" d="M${wave.join(" L")}"/>` + tx(x1, 30, "sin and cos of time", "dg-sub", "end")) +
    at(1.0, others.map((x) => cross(x, y - amp * Math.sin((x - x0) / per * 2 * Math.PI), 6)).join("")) +
    at(1.3, tx(230, 222, "other starts: every trip fell", "dg-sub")) +
    at(1.7, dot(x0, y, 6, true) + tx(x0, 180, "every walk", "dg-sub dg-human-text") + tx(x0, 197, "starts here", "dg-sub dg-human-text"))
  );
}

// 12. The arms: nine in, three out.
{
  const inp = column(150, 9, 30, 210, [3, 6], 16);
  const hid = column(238, 16, 30, 210);
  const out = column(312, 3, 70, 170);
  const groups = [["hand to target", 0], ["joint angles", 3], ["target from", 6]];
  let labels = "";
  groups.forEach(([s, k]) => { labels += tx(138, inp[k + 1][1] + 4, s, "dg-sub", "end"); });
  labels += tx(138, inp[7][1] + 20, "the shoulder", "dg-sub", "end");
  const names = ["forward", "out", "elbow"];
  scenes.push(
    at(0, dots(inp) + labels) +
    at(0.5, wires(inp, hid)) +
    at(0.8, dots(hid)) +
    at(1.1, wires(hid, out)) +
    at(1.4, dots(out, 3.8, [0, 1, 2]) + names.map((s, i) => tx(324, out[i][1] + 4, s, "dg-sub dg-human-text", "start")).join("")) +
    at(1.8, tx(312, 214, "how fast to turn", "dg-sub")) +
    at(2.1, tx(396, 22, "one net, both arms", "dg-sub", "end"))
  );
}

// 13. Training the reach: angles only, toward a target.
{
  const sx = 80, sy = 60;
  const pose = (p, el, cls) => {
    const ex = sx + Math.sin(p) * 80, ey = sy + Math.cos(p) * 80;
    const hx = ex + Math.sin(p + el) * 86, hy = ey + Math.cos(p + el) * 86;
    return [`<path class="${cls}" d="M${sx},${sy} L${r1(ex)},${r1(ey)} L${r1(hx)},${r1(hy)}"/>`, hx, hy];
  };
  const [a0] = pose(0.1, 0.2, "dg-line dg-ghost");
  const [a1] = pose(0.7, 0.6, "dg-line dg-ghost");
  const [a2, hx, hy] = pose(1.2, 0.9, "dg-line");
  const target = [hx + 16, hy - 10];
  scenes.push(
    at(0, dot(sx, sy, 5) + tx(sx - 10, sy - 12, "shoulder", "dg-sub")) +
    at(0.3, a0) + at(0.6, a1) + at(0.9, a2 + dot(hx, hy, 4)) +
    at(1.2, dot(target[0], target[1], 6, true) + tx(target[0] + 12, target[1] - 8, "target", "dg-sub dg-human-text", "start")) +
    at(1.5, `<path class="dg-line dg-runtime" d="M${r1(hx)},${r1(hy)} L${r1(target[0])},${r1(target[1])}"/>`) +
    at(1.8, tx(392, 190, "cost: the distance,", "dg-sub", "end") + tx(392, 206, "more at the end,", "dg-sub", "end") + tx(392, 222, "plus every turn", "dg-sub", "end"))
  );
}

// 14. One large model looks, two small networks move.
scenes.push(
  at(0, box(14, 40, 180, 150, "dg-ghost") + tx(104, 110, "Florence-2", "dg-label") + tx(104, 130, "looks", "dg-sub")) +
  at(0.6, box(236, 70, 70, 40, "dg-human") + tx(271, 95, "legs", "dg-label dg-human-text")) +
  at(0.8, box(316, 70, 70, 40, "dg-human") + tx(351, 95, "arms", "dg-label dg-human-text")) +
  at(1.1, tx(311, 140, "a few hundred", "dg-sub") + tx(311, 156, "weights each", "dg-sub")) +
  at(1.5, tx(200, 226, "trained by trying changes, not by examples", "dg-sub"))
);

// 15. Read further.
{
  const paper = (x, y, name, sub, d) => at(d,
    box(x, y, 104, 128) + `<path class="dg-line" d="M${x + 80},${y} L${x + 104},${y + 24}"/>` +
    line(x + 14, y + 72, x + 90, y + 72, "dg-line dg-ghost") + line(x + 14, y + 88, x + 80, y + 88, "dg-line dg-ghost") +
    line(x + 14, y + 104, x + 86, y + 104, "dg-line dg-ghost") +
    tx(x + 52, y + 36, name) + tx(x + 52, y + 54, sub, "dg-sub"));
  scenes.push(
    paper(20, 46, "ES", "Salimans", 0) +
    paper(148, 46, "Adam", "Kingma, Ba", 0.3) +
    paper(276, 46, "Warehouse", "the robot", 0.6)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
