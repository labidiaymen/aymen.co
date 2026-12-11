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
let body = "", title = "", desc = "", cap = "", id = "";

if (mode === "workflow") {
  id = "bk1"; title = "A piece of work moves through the workflow";
  desc = "A small dot starts at the ticket, moves to the plan, the build step where an agent works, the check made of plain code, and ends at a person. A dashed arrow from the check back to the build is limited.";
  cap = "A piece of work moves step by step. The check can send it back to the build, but only with a limit.";
  const names = [["ticket", ""], ["plan", ""], ["build", "agent"], ["check", "no model"], ["person", ""]];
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
  id = "bk2"; title = "Agents write to files and read them back";
  desc = "A step with an agent writes a note into a shared folder. The folder holds the ticket, the plan and the notes. The next step reads from the folder, so the context does not live in a conversation.";
  cap = "The context lives in files. One step writes a note and the next step reads it.";
  body += sk(20, 80, 120, 70);
  body += tx(80, 121, "agent step", "dg-label");
  body += sk(250, 40, 150, 150, "dg-runtime");
  body += tx(325, 68, "folder", "dg-human-text");
  [["ticket", 92], ["plan", 122], ["notes", 152]].forEach(([n, y], i) => {
    body += `<path class="dg-box" d="M276,${y - 14} L276,${y + 8} L374,${y + 8} L374,${y - 14} Z" ${i === 2 ? 'class="newfile"' : ""}/>`;
    body += tx(325, y + 3, n, i === 2 ? "dg-label newfile" : "dg-sub");
  });
  body += sk(510, 80, 120, 70);
  body += tx(570, 121, "next step", "dg-label");
  body += `<path class="dg-line dg-runtime w" d="M146,115 L244,115"/><path class="dg-line dg-runtime" d="M236,109 L246,115 L236,121"/>`;
  body += tx(195, 100, "writes", "dg-sub");
  body += `<path class="dg-line dg-runtime r" d="M406,115 L504,115"/><path class="dg-line dg-runtime" d="M496,109 L506,115 L496,121"/>`;
  body += tx(455, 100, "reads", "dg-sub");
  body += `<style>
    .w{stroke-dasharray:8 8;animation:flow 1.6s linear infinite}
    .r{stroke-dasharray:8 8;animation:flow 1.6s linear infinite;animation-delay:.8s}
    @keyframes flow{to{stroke-dashoffset:-32}}
    .newfile{animation:pop 6s ease-in-out infinite}
    @keyframes pop{0%,20%{opacity:.15}35%,100%{opacity:1}}
    @media (prefers-reduced-motion: reduce){.w,.r{animation:none}.newfile{animation:none;opacity:1}}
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
<svg viewBox="0 0 640 230" role="img" aria-labelledby="${id}-title ${id}-desc" preserveAspectRatio="xMidYMid meet">
  <title id="${id}-title">${title}</title>
  <desc id="${id}-desc">${desc}</desc>
  ${body}
</svg>
  <figcaption>${cap}</figcaption>
</figure>`);
