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
  id = "bk2"; title = "Every step of the workflow touches the same folder"; H = 322;
  desc = "A workflow of five steps runs left to right: ticket, plan, build, check and human. Below it a single shared folder, drawn as a file explorer tree, holds a ticket folder, a plan folder, a notes folder with the build and review notes, and a memory folder. Each step has a line to and from the folder, so every step reads and writes the same files.";
  cap = "Every step of the workflow reads and writes the same folder. The notes and the memory are saved in the same place.";
  const names = ["ticket", "plan", "build", "check", "human"];
  names.forEach((n, i) => {
    const x = 10 + i * 130;
    body += sk(x, 16, 100, 56, i === 2 ? "dg-runtime" : "");
    body += tx(x + 50, 50, n, i === 2 ? "dg-human-text" : "dg-label");
    if (i < 4) body += arrow(x + 104, 44, x + 128, 44);
    body += `<path class="dg-line dg-runtime fl" style="animation-delay:${i * 0.5}s" d="M${x + 50},80 L${x + 50},166"/>`;
    body += `<path class="dg-line dg-runtime" d="M${x + 44},88 L${x + 50},78 L${x + 56},88 M${x + 44},158 L${x + 50},168 L${x + 56},158"/>`;
  });
  body += sk(10, 172, 620, 134, "dg-runtime");
  body += `<path class="dg-line" d="M26,194 L38,194 L32,202 Z" fill="currentColor"/>`;
  body += `<path class="dg-box" d="M46,189 L54,189 L57,192 L68,192 L68,203 L46,203 Z"/>`;
  body += tx(76, 199, "shared folder", "dg-human-text", "start");
  const cols = [["ticket", ["ticket.md"]], ["plan", ["plan.md"]], ["notes", ["build.md", "review.md"]], ["memory", ["lessons.md"]]];
  let k = 0;
  cols.forEach(([folder, files], c) => {
    const x = 40 + c * 150;
    body += `<path class="dg-line" d="M${x - 6},210 L${x - 6},${224 + files.length * 24}"/>`;
    body += `<path class="dg-box" d="M${x},218 L${x + 8},218 L${x + 11},221 L${x + 22},221 L${x + 22},232 L${x},232 Z"/>`;
    body += tx(x + 30, 229, folder, "dg-label", "start");
    files.forEach((f, i) => {
      const y = 240 + i * 24;
      body += `<rect class="hl h${k}" x="${x + 10}" y="${y - 2}" width="124" height="20" rx="4"/>`;
      body += `<path class="dg-box" d="M${x + 16},${y + 1} L${x + 25},${y + 1} L${x + 29},${y + 5} L${x + 29},${y + 15} L${x + 16},${y + 15} Z"/>`;
      body += tx(x + 36, y + 13, f, "dg-sub", "start");
      k++;
    });
  });
  body += `<style>
    .fl{stroke-dasharray:8 8;animation:flow 1.6s linear infinite}
    @keyframes flow{to{stroke-dashoffset:-32}}
    .hl{fill:#0d7377;opacity:0;animation:hl 7s ease-in-out infinite}
    .h1{animation-delay:1.2s}.h2{animation-delay:2.4s}.h3{animation-delay:3.6s}.h4{animation-delay:4.8s}
    @keyframes hl{0%,10%{opacity:0}18%,30%{opacity:.35}40%,100%{opacity:0}}
    @media (prefers-reduced-motion: reduce){.fl,.hl{animation:none}}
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
