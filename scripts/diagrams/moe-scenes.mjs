// One animated scene per slide of the lesson "What is a mixture of experts".
//   node scripts/diagrams/moe-scenes.mjs > scenes.html
//   node scripts/diagrams/moe-scenes.mjs --ar > scenes-ar.html   (Arabic labels)
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or "sd"
// (draw the stroke) with a --d delay, and play when the lesson script marks the
// scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261215;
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
// The Arabic page reuses the drawings with its own labels. The scenes are laid out
// left to right, so a label that mixes Arabic and a Latin word sits in a
// right-to-left isolate (U+2067 ... U+2069) to read in the right order.
const AR = process.argv.includes("--ar") ? {"one block": "كتلة واحدة", "copied into": "تُنسخ إلى", "picks a few": "يختار قليلًا منهم", "without balancing": "بلا موازنة", "with balancing": "مع الموازنة", "too many": "كثيرة جدًا", "even": "متوازن", "GPU memory: every expert loaded": "⁧ذاكرة الـ GPU: كل الخبراء محمّلون⁩", "GPU one": "⁧GPU الأول⁩", "GPU two": "⁧GPU الثاني⁩", "goes over": "يذهب", "comes back": "يعود", "the idea": "الفكرة", "many chips": "رقاقات كثيرة", "one expert": "خبير واحد", "routing": "التوجيه", "router": "الموجّه", "next layer": "الطبقة التالية"} : {};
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

// A column of eight experts on the right: small boxes, by index.
const EX = 300, EW = 72, EH = 20, EY = (i) => 18 + i * 26;
const expert = (i, cls = "") => box(EX, EY(i), EW, EH, cls);
const expertMid = (i) => EY(i) + EH / 2;
const busy = (i) => `<circle class="ls-dot ls-wait" cx="${EX + 24}" cy="${expertMid(i)}" r="3"/>` +
  `<circle class="ls-dot ls-wait" cx="${EX + 36}" cy="${expertMid(i)}" r="3" style="animation-delay:.2s"/>` +
  `<circle class="ls-dot ls-wait" cx="${EX + 48}" cy="${expertMid(i)}" r="3" style="animation-delay:.4s"/>`;

// 1. Experts: the one feed-forward block is copied into several experts, each the same size.
{
  let ex = "";
  for (let i = 0; i < 8; i++) ex += at(0.9 + i * 0.12, expert(i));
  scenes.push(
    at(0, box(80, 108, 72, 20) + tx(116, 150, "one block", "dg-sub")) +
    at(0.5, arrow(162, 118, 284, 118)) +
    ex +
    at(2.1, tx(223, 104, "copied into", "dg-sub"))
  );
}

// 2. The router scores every expert and picks a few for this token.
{
  let lines = "";
  for (let i = 0; i < 8; i++) {
    const on = i === 2 || i === 5;
    lines += at(on ? 1.6 : 1.0 + i * 0.05, arrow(178, 120, EX - 6, expertMid(i), on ? "dg-line dg-human" : "dg-line dg-ghost"));
  }
  let ex = "";
  for (let i = 0; i < 8; i++) ex += expert(i, i === 2 || i === 5 ? "dg-human" : "");
  scenes.push(
    at(0, tok(12, 104, 60, "token")) +
    at(0.3, arrow(78, 119, 100, 119)) +
    at(0.5, box(104, 96, 74, 46) + tx(141, 124, "router")) +
    at(0.7, ex) + lines +
    at(2.3, tx(141, 172, "picks a few", "dg-sub"))
  );
}

// 3. Only the chosen experts compute. Their results are combined and passed on.
{
  let ex = "";
  for (let i = 0; i < 8; i++) ex += expert(i, i === 2 || i === 5 ? "dg-human" : "dg-ghost");
  scenes.push(
    at(0, tok(12, 104, 60, "token") + arrow(78, 119, 100, 119) + box(104, 96, 74, 46) + tx(141, 124, "router")) +
    at(0, ex + arrow(178, 112, EX - 6, expertMid(2), "dg-line dg-human") + arrow(178, 128, EX - 6, expertMid(5), "dg-line dg-human")) +
    at(0.8, busy(2) + busy(5)) +
    at(1.8, arrow(EX + EW + 2, expertMid(2), 386, 108, "dg-line dg-human") + arrow(EX + EW + 2, expertMid(5), 386, 130, "dg-line dg-human")) +
    at(2.1, `<circle class="dg-line dg-human" cx="389" cy="119" r="8" fill="none"/>` + tx(389, 123, "+", "dg-sub dg-human-text")) +
    at(2.5, arrow(389, 129, 389, 212, "dg-line dg-human")) +
    at(2.7, tx(396, 232, "next layer", "dg-sub dg-human-text", "end"))
  );
}

// 4. Every token chooses again: three words, three different pairs.
{
  const words = [["The", 40, [0, 3], "dg-line dg-human"], ["cat", 112, [1, 6], "dg-line"], ["sat", 184, [3, 7], "dg-line dg-ghost"]];
  let out = "";
  words.forEach(([w, y, pick, cls], k) => {
    const d = 0.5 + k * 0.7;
    out += at(d, tok(20, y, 60, w) + pick.map((i) => arrow(86, y + 15, EX - 6, expertMid(i), cls)).join(""));
  });
  let ex = "";
  for (let i = 0; i < 8; i++) ex += expert(i);
  scenes.push(at(0, ex) + out);
}

// 5. Balance: without it, a few experts get most tokens; with it, an even spread.
{
  const base = 190, bw = 26;
  const panel = (x0, hs, d, label, fail) => {
    let s = at(d, line(x0 - 6, base, x0 + 4 * (bw + 12) - 6, base, "dg-line dg-ghost") + tx(x0 + 2 * (bw + 12) - 12, 218, label, "dg-sub"));
    hs.forEach((h, i) => {
      s += at(d + 0.3 + i * 0.15, box(x0 + i * (bw + 12), base - h, bw, h, fail === i ? "dg-fail" : fail === -1 ? "dg-human" : ""));
    });
    return s;
  };
  scenes.push(
    panel(32, [150, 24, 30, 16], 0, "without balancing", 0) +
    panel(226, [62, 58, 66, 60], 1.6, "with balancing", -1) +
    at(1.2, tx(48, 30, "too many", "dg-label dg-fail-text", "start")) +
    at(3.0, tx(282, 112, "even", "dg-label dg-human-text"))
  );
}

// 6. Memory: every expert stays loaded, even though two of them run.
{
  let ex = "";
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    const i = r * 4 + c, on = i === 1 || i === 6;
    ex += at(0.5 + i * 0.1, box(40 + c * 84, 72 + r * 52, 68, 34, on ? "dg-human" : ""));
    if (on) ex += at(1.8, `<circle class="ls-dot ls-wait" cx="${62 + c * 84}" cy="${89 + r * 52}" r="3"/><circle class="ls-dot ls-wait" cx="${74 + c * 84}" cy="${89 + r * 52}" r="3" style="animation-delay:.2s"/><circle class="ls-dot ls-wait" cx="${86 + c * 84}" cy="${89 + r * 52}" r="3" style="animation-delay:.4s"/>`);
  }
  scenes.push(
    at(0, box(18, 40, 364, 150, "dg-runtime") + tx(200, 60, "GPU memory: every expert loaded", "dg-sub")) +
    ex
  );
}

// 7. Serving: experts spread over two GPUs, tokens travel between them.
{
  let ex = "";
  for (let i = 0; i < 4; i++) ex += box(30, 54 + i * 34, 84, 24) + box(286, 54 + i * 34, 84, 24);
  scenes.push(
    at(0, box(16, 32, 112, 170) + tx(72, 222, "GPU one", "dg-sub") + box(272, 32, 112, 170) + tx(328, 222, "GPU two", "dg-sub")) +
    at(0.3, ex) +
    at(1.0, arrow(118, 66, 282, 134, "dg-line dg-human") + tx(200, 82, "goes over", "dg-sub")) +
    at(1.8, arrow(282, 168, 118, 100, "dg-line dg-human") + tx(200, 166, "comes back", "dg-sub"))
  );
}

// 8. Read further: the papers behind the slides.
{
  const paper = (x, name, sub, d) => at(d,
    box(x, 50, 86, 118) + `<path class="dg-line" d="M${x + 66},50 L${x + 86},70"/>` +
    line(x + 12, 118, x + 74, 118, "dg-line dg-ghost") + line(x + 12, 134, x + 64, 134, "dg-line dg-ghost") +
    line(x + 12, 150, x + 70, 150, "dg-line dg-ghost") +
    tx(x + 43, 86, name) + tx(x + 43, 104, sub, "dg-sub"));
  scenes.push(
    paper(12, "Sparse", "the idea", 0) +
    paper(108, "GShard", "many chips", 0.25) +
    paper(204, "Switch", "one expert", 0.5) +
    paper(300, "Mixtral", "routing", 0.75)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
