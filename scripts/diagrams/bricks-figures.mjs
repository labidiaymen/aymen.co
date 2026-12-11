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
let body = "", title = "", desc = "", cap = "", id = "", H = 230, W = 640;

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
  desc = "Five workflow nodes sit in a row, in the style of a workflow editor: ticket, plan, build, check and human. Below them, in the center, a small file explorer tree shows one shared folder with a ticket folder, a plan folder, a notes folder with build and review files, and a memory folder. Each node has a line down to the folder, and as each step runs the file it touches is highlighted.";
  cap = "Every step touches the same folder. As each step runs, the file it works on is highlighted.";
  const nodes = [["ticket", "trigger"], ["plan", "model"], ["build", "agent"], ["check", "code"], ["human", "approve"]];
  const files = [["ticket", 0], ["plan", 0], ["build", 0], ["review", 0], ["lessons", 0]];
  const TX = 232, TW = 176, TY = 118;
  const rowY = (n) => TY + 22 + n * 17;
  nodes.forEach(([n, kind], i) => {
    const x = 36 + i * 116, y = 10;
    body += sk(x, y, 88, 46, i === 2 ? "dg-runtime" : "");
    body += `<rect class="act a${i}" x="${x - 3}" y="${y - 3}" width="94" height="52" rx="8"/>`;
    body += tx(x + 44, y + 29, n, i === 2 ? "dg-human-text" : "dg-label").replace('class="', 'font-size="12" class="');
    body += `<circle cx="${x}" cy="${y + 23}" r="3.5" fill="var(--text-muted)"/><circle cx="${x + 88}" cy="${y + 23}" r="3.5" fill="var(--text-muted)"/>`;
    body += `<text class="dg-sub" x="${x + 44}" y="${y + 68}" text-anchor="middle" font-size="10">${kind}</text>`;
    if (i < 4) body += `<path class="dg-line" d="M${x + 92},${y + 23} L${x + 112},${y + 23}"/><path class="dg-line" d="M${x + 106},${y + 18} L${x + 112},${y + 23} L${x + 106},${y + 28}"/>`;
    const tx2 = TX + 20 + i * 34;
    body += `<path class="dg-line dg-runtime fl c${i}" d="M${x + 44},82 C${x + 44},104 ${tx2},96 ${tx2},${TY}"/>`;
  });
  body += sk(TX, TY, TW, 192, "dg-runtime");
  const ico = (x, y) => `<path class="dg-box" d="M${x},${y - 9} L${x + 6},${y - 9} L${x + 8},${y - 7} L${x + 15},${y - 7} L${x + 15},${y + 1} L${x},${y + 1} Z"/>`;
  const doc = (x, y) => `<path class="dg-box" d="M${x},${y - 9} L${x + 6},${y - 9} L${x + 9},${y - 6} L${x + 9},${y + 1} L${x},${y + 1} Z"/>`;
  body += `<path class="dg-line" d="M${TX + 8},${rowY(0) - 8} L${TX + 16},${rowY(0) - 8} L${TX + 12},${rowY(0) - 2} Z" fill="currentColor"/>`;
  body += ico(TX + 20, rowY(0)) + tx(TX + 40, rowY(0), "shared folder", "dg-human-text", "start").replace('class="', 'font-size="11" class="');
  const tree = [["ticket", ["ticket.md"]], ["plan", ["plan.md"]], ["notes", ["build.md", "review.md"]], ["memory", ["lessons.md"]]];
  let r = 1, k = 0;
  const total = tree.reduce((n, [, f]) => n + 1 + f.length, 0);
  body += `<path class="dg-line" d="M${TX + 12},${rowY(0) + 5} L${TX + 12},${rowY(total) - 6}"/>`;
  tree.forEach(([folder, fl]) => {
    body += `<path class="dg-line" d="M${TX + 12},${rowY(r) - 3} L${TX + 20},${rowY(r) - 3}"/>`;
    body += ico(TX + 24, rowY(r)) + tx(TX + 44, rowY(r), folder, "dg-label", "start").replace('class="', 'font-size="10" class="');
    body += `<path class="dg-line" d="M${TX + 30},${rowY(r) + 5} L${TX + 30},${rowY(r + fl.length) - 6}"/>`;
    fl.forEach((f, i) => {
      const y = rowY(r + 1 + i);
      body += `<path class="dg-line" d="M${TX + 30},${y - 3} L${TX + 38},${y - 3}"/>`;
      body += `<rect class="hl h${k}" x="${TX + 40}" y="${y - 12}" width="${TW - 50}" height="15" rx="3"/>`;
      body += doc(TX + 44, y) + tx(TX + 58, y, f, "dg-sub", "start").replace('class="', 'font-size="10" class="');
      k++;
    });
    r += 1 + fl.length;
  });
  body += `<style>
    .fl{stroke-dasharray:6 6;animation:flow 1.6s linear infinite}
    @keyframes flow{to{stroke-dashoffset:-24}}
    .act{fill:none;stroke:#0d7377;stroke-width:3;opacity:0;animation:act 10s ease-in-out infinite}
    .hl{fill:#0d7377;opacity:0;animation:act2 10s ease-in-out infinite}
    .a1,.h1{animation-delay:2s}.a2,.h2{animation-delay:4s}.a3,.h3{animation-delay:6s}.a4,.h4{animation-delay:8s}
    @keyframes act{0%{opacity:0}2%,16%{opacity:1}20%,100%{opacity:0}}
    @keyframes act2{0%{opacity:0}2%,16%{opacity:.35}20%,100%{opacity:0}}
    @media (prefers-reduced-motion: reduce){.fl,.act,.hl{animation:none}}
  </style>`;
} else if (mode === "entry") {
  id = "bk4"; title = "Three ways in"; H = 250;
  desc = "Three entry points on the left: the interface, the MCP server and a coding agent. Each has a line to the platform on the right, which holds the workflows, the skills, the files, the tools and the runs. All three can manage the same things.";
  cap = "A human, a client of the MCP server or a coding agent can manage the same platform.";
  [["interface", 30], ["MCP server", 100], ["coding agent", 170]].forEach(([n, y], i) => {
    body += sk(20, y, 150, 50, i === 2 ? "dg-runtime" : "");
    body += tx(95, y + 31, n, i === 2 ? "dg-human-text" : "dg-label");
    body += `<path class="dg-line dg-runtime fl" style="animation-delay:${i * 0.5}s" d="M178,${y + 25} C260,${y + 25} 290,125 366,125"/>`;
    body += `<path class="dg-line dg-runtime" d="M358,119 L368,125 L358,131"/>`;
  });
  body += sk(374, 20, 246, 210, "dg-runtime");
  body += tx(497, 50, "the platform", "dg-human-text");
  ["workflows", "skills", "files", "tools", "runs"].forEach((n, i) => {
    body += tx(497, 86 + i * 27, n, "dg-sub");
  });
  body += `<style>
    .fl{stroke-dasharray:8 8;animation:flow 1.6s linear infinite}
    @keyframes flow{to{stroke-dashoffset:-32}}
    @media (prefers-reduced-motion: reduce){.fl{animation:none}}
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
<svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${id}-title ${id}-desc" preserveAspectRatio="xMidYMid meet">
  <title id="${id}-title">${title}</title>
  <desc id="${id}-desc">${desc}</desc>
  ${body}
</svg>
  <figcaption>${cap}</figcaption>
</figure>`);
