// Animated drawings for the bricks article.
//   node scripts/diagrams/bricks-figures.mjs workflow|files|tools
let seed = 3318841;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const j = (n = 2) => (rnd() - 0.5) * n * 2;
function box(x, y, w, h, amt = 2.5) {
  const o = () => j(amt);
  return [`M${x + o()},${y + o()}`,
    `C${x + w * 0.4 + o()},${y + o()} ${x + w * 0.7 + o()},${y + o()} ${x + w + o()},${y + o()}`,
    `C${x + w + o()},${y + h * 0.45 + o()} ${x + w + o()},${y + h * 0.7 + o()} ${x + w + o()},${y + h + o()}`,
    `C${x + w * 0.6 + o()},${y + h + o()} ${x + w * 0.3 + o()},${y + h + o()} ${x + o()},${y + h + o()}`,
    `C${x + o()},${y + h * 0.6 + o()} ${x + o()},${y + h * 0.3 + o()} ${x + o()},${y - 2 + o()}`].join(" ");
}
const sk = (x, y, w, h, cls = "") => `<path class="dg-box ${cls}" d="${box(x, y, w, h)}"/><path class="dg-box dg-box2 ${cls}" d="${box(x, y, w, h)}"/>`;
const tx = (x, y, s, cls = "dg-label", a = "middle") => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${a}">${s}</text>`;
const arrow = (x1, y1, x2, y2) => `<path class="dg-line" d="M${x1},${y1} L${x2},${y2}"/><path class="dg-line" d="M${x2 - 7},${y2 - 5} L${x2},${y2} L${x2 - 7},${y2 + 5}"/>`;

const mode = process.argv[2] || "workflow";
let body = "", title = "", desc = "", cap = "", id = "", H = 230;

if (mode === "workflow") {
  id = "bk1"; title = "A piece of work moves through the workflow";
  desc = "A small dot starts at the ticket, moves to the plan, the build step where an agent works, the check made of plain code, and ends at a human. A dashed arrow from the check back to the build is limited.";
  cap = "A piece of work moves step by step. The check can send it back to the build, but only with a limit.";
  const names = [["ticket", ""], ["plan", ""], ["build", "agent"], ["check", "no model"], ["human", ""]];
  names.forEach(([n, sub], i) => {
    const x = 10 + i * 130;
    body += sk(x, 80, 100, 60, i === 2 ? "dg-runtime" : "");
    body += tx(x + 50, sub ? 106 : 116, n, i === 2 ? "dg-human-text" : "dg-label");
    if (sub) body += tx(x + 50, 126, sub, "dg-sub");
    if (i < 4) body += arrow(x + 104, 110, x + 128, 110);
  });
  body += `<path class="dg-line dg-back" d="M460,146 C440,196 400,196 380,146"/><path class="dg-line dg-back" d="M386,156 L380,146 L392,148"/>`;
  body += tx(420, 204, "back, with a limit", "dg-edge dg-edge-back");
  body += `<circle class="mover" cx="60" cy="60" r="8"/>`;
  body += `<style>
    .mover{fill:var(--accent,#0d7377);animation:mv 9s ease-in-out infinite}
    @keyframes mv{0%,6%{transform:translateX(0)}20%,28%{transform:translateX(130px)}42%,50%{transform:translateX(260px)}64%,72%{transform:translateX(390px)}88%,100%{transform:translateX(520px)}}
    @media (prefers-reduced-motion: reduce){.mover{animation:none;transform:translateX(260px)}}
  </style>`;
} else if (mode === "files") {
  id = "bk2"; title = "Many steps share one folder"; H = 270;
  desc = "Two steps on the left write into one shared folder. The folder holds the ticket, the plan, the notes and the memory. Two steps on the right read from the same folder. Every step works on the same files, and memory is saved in the same place.";
  cap = "Many steps write to the same folder and read from it. The notes and the memory are saved in the same place, so every step sees the same files.";
  body += sk(236, 26, 168, 226, "dg-runtime");
  body += tx(320, 54, "shared folder", "dg-human-text");
  [["ticket", 74], ["plan", 112], ["notes", 150], ["memory", 188]].forEach(([n, y], i) => {
    body += `<path class="dg-box file f${i}" d="M258,${y} L258,${y + 28} L382,${y + 28} L382,${y} Z"/>`;
    body += tx(320, y + 19, n, "dg-sub");
  });
  [["plan step", 52], ["build step", 158]].forEach(([n, y], i) => {
    body += sk(20, y, 120, 52);
    body += tx(80, y + 31, n, "dg-label");
    body += `<path class="dg-line dg-runtime fl" style="animation-delay:${i * 0.8}s" d="M146,${y + 26} L226,${y + 26}"/><path class="dg-line dg-runtime" d="M218,${y + 20} L228,${y + 26} L218,${y + 32}"/>`;
  });
    body += tx(186, 40, "write", "dg-sub");
  [["review step", 52], ["next agent", 158]].forEach(([n, y], i) => {
    body += sk(500, y, 120, 52);
    body += tx(560, y + 31, n, "dg-label");
    body += `<path class="dg-line dg-runtime fl" style="animation-delay:${0.4 + i * 0.8}s" d="M410,${y + 26} L490,${y + 26}"/><path class="dg-line dg-runtime" d="M482,${y + 20} L492,${y + 26} L482,${y + 32}"/>`;
  });
  body += tx(450, 40, "read", "dg-sub");
  body += `<style>
    .fl{stroke-dasharray:8 8;animation:flow 1.6s linear infinite}
    @keyframes flow{to{stroke-dashoffset:-32}}
    .file{animation:glow 6.4s ease-in-out infinite}
    .f1{animation-delay:1.2s}.f2{animation-delay:2.4s}.f3{animation-delay:3.6s}
    @keyframes glow{0%,12%{stroke:currentColor}20%,32%{stroke:#0d7377;stroke-width:4}45%,100%{stroke:currentColor}}
    @media (prefers-reduced-motion: reduce){.fl,.file{animation:none}}
  </style>`;
} else {
  id = "bk3"; title = "A step may call only the tools it lists";
  desc = "An agent step on the left. On the right a list of tools. Reading an issue and posting a comment are allowed, and lines reach them. Merging and deleting are not listed, and lines stop at a bar with a cross.";
  cap = "Each step lists the tools it may call. The rest stay out of reach.";
  body += sk(20, 60, 130, 110);
  body += tx(85, 120, "agent step", "dg-label");
  const rows = [["read an issue", 40, true], ["post a comment", 90, true], ["merge", 140, false], ["delete", 190, false]];
  rows.forEach(([n, y, ok]) => {
    body += sk(440, y - 20, 180, 40, ok ? "dg-runtime" : "");
    body += tx(530, y + 5, n, ok ? "dg-human-text" : "dg-sub");
    if (ok) body += `<path class="dg-line dg-runtime t" d="M156,115 C260,115 330,${y} 434,${y}"/>`;
    else {
      body += `<path class="dg-line stub" d="M156,115 C240,115 280,${y} 330,${y}"/>`;
      body += `<path class="x" d="M338,${y - 8} L354,${y + 8} M354,${y - 8} L338,${y + 8}"/>`;
    }
  });
  body += `<style>
    .t{stroke-dasharray:8 8;animation:flow 1.6s linear infinite}
    @keyframes flow{to{stroke-dashoffset:-32}}
    .stub{opacity:.4;stroke-dasharray:3 6}
    .x{fill:none;stroke:var(--text-muted);stroke-width:3;stroke-linecap:round}
    @media (prefers-reduced-motion: reduce){.t{animation:none}}
  </style>`;
}
console.log(`<figure class="diagram">
<svg viewBox="0 0 640 ${H}" role="img" aria-labelledby="${id}-title ${id}-desc" preserveAspectRatio="xMidYMid meet">
  <title id="${id}-title">${title}</title>
  <desc id="${id}-desc">${desc}</desc>
  ${body}
</svg>
  <figcaption>${cap}</figcaption>
</figure>`);
