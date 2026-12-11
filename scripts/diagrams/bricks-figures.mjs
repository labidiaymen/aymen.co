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
  id = "bk2"; title = "Every step of the workflow touches the same folder"; H = 350;
  desc = "A workflow runs from top to bottom on the left: ticket, plan, build, check and human. On the right is one shared folder drawn as a file explorer tree, with a ticket folder, a plan folder, a notes folder with the build and review notes, and a memory folder. Every step has a line to and from the folder.";
  cap = "Every step of the workflow reads and writes the same folder. The notes and the memory are saved in the same place.";
  const names = ["ticket", "plan", "build", "check", "human"];
  names.forEach((n, i) => {
    const y = 18 + i * 66;
    body += sk(20, y, 130, 44, i === 2 ? "dg-runtime" : "");
    body += tx(85, y + 28, n, i === 2 ? "dg-human-text" : "dg-label");
    if (i < 4) body += `<path class="dg-line" d="M85,${y + 48} L85,${y + 62}"/><path class="dg-line" d="M80,${y + 55} L85,${y + 63} L90,${y + 55}"/>`;
    body += `<path class="dg-line dg-runtime fl" style="animation-delay:${i * 0.5}s" d="M158,${y + 22} L326,${y + 22}"/>`;
    body += `<path class="dg-line dg-runtime" d="M164,${y + 16} L156,${y + 22} L164,${y + 28} M320,${y + 16} L328,${y + 22} L320,${y + 28}"/>`;
  });
  body += sk(334, 8, 296, 334, "dg-runtime");
  const row = (n) => 36 + n * 29;
  body += `<path class="dg-line" d="M352,${row(0) - 8} L364,${row(0) - 8} L358,${row(0)} Z" fill="currentColor"/>`;
  body += `<path class="dg-box" d="M372,${row(0) - 13} L380,${row(0) - 13} L383,${row(0) - 10} L394,${row(0) - 10} L394,${row(0) + 1} L372,${row(0) + 1} Z"/>`;
  body += tx(402, row(0), "shared folder", "dg-human-text", "start");
  const tree = [["ticket", ["ticket.md"]], ["plan", ["plan.md"]], ["notes", ["build.md", "review.md"]], ["memory", ["lessons.md"]]];
  let r = 1, k = 0;
  const top = row(1) - 12, rowsTotal = tree.reduce((n, [, f]) => n + 1 + f.length, 0);
  body += `<path class="dg-line" d="M364,${row(0) + 8} L364,${row(rowsTotal) - 6}"/>`;
  tree.forEach(([folder, files]) => {
    body += `<path class="dg-line" d="M364,${row(r) - 5} L376,${row(r) - 5}"/>`;
    body += `<path class="dg-box" d="M382,${row(r) - 13} L390,${row(r) - 13} L393,${row(r) - 10} L404,${row(r) - 10} L404,${row(r) + 1} L382,${row(r) + 1} Z"/>`;
    body += tx(412, row(r), folder, "dg-label", "start");
    const fy0 = r + 1;
    body += `<path class="dg-line" d="M394,${row(r) + 6} L394,${row(fy0 + files.length - 1) - 6}"/>`;
    files.forEach((f, i) => {
      const y = row(fy0 + i);
      body += `<path class="dg-line" d="M394,${y - 5} L406,${y - 5}"/>`;
      body += `<rect class="hl h${k}" x="408" y="${y - 15}" width="170" height="22" rx="4"/>`;
      body += `<path class="dg-box" d="M414,${y - 13} L423,${y - 13} L427,${y - 9} L427,${y + 1} L414,${y + 1} Z"/>`;
      body += tx(434, y, f, "dg-sub", "start");
      k++;
    });
    r += 1 + files.length;
  });
  body += `<style>
    .fl{stroke-dasharray:8 8;animation:flow 1.6s linear infinite}
    @keyframes flow{to{stroke-dashoffset:-32}}
    .hl{fill:#0d7377;opacity:0;animation:hl 7s ease-in-out infinite}
    .h1{animation-delay:1.2s}.h2{animation-delay:2.4s}.h3{animation-delay:3.6s}.h4{animation-delay:4.8s}
    @keyframes hl{0%,10%{opacity:0}18%,30%{opacity:.35}40%,100%{opacity:0}}
    @media (prefers-reduced-motion: reduce){.fl,.hl{animation:none}}
  </style>`;
} else if (mode === "graph") {
  id = "bk5"; title = "The full graph, with the run details and the agent step"; H = 350; W = 800;
  desc = "A workflow canvas in the style of a workflow editor. Six nodes run left to right: ticket, plan, build, check, review and human. The check can send the work back to the build, with a limit. A panel on the right first shows the details of the run. Then a cursor selects the build node, which is the coding agent, and the panel switches to the details of that agent step: its model, its container, its access, its time limit, its tools, its secrets, its skills and what it writes.";
  cap = "The full graph. Select the coding agent step and its details open next to the run details.";
  body += `<defs><pattern id="gp" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="var(--text-muted)" opacity=".35"/></pattern></defs>`;
  body += `<rect x="4" y="4" width="540" height="342" rx="10" fill="url(#gp)" stroke="var(--text-muted)" stroke-opacity=".3"/>`;
  const nodes = [["ticket", "trigger"], ["plan", "model"], ["build", "agent"], ["check", "code"], ["review", "model"], ["human", "approve"]];
  nodes.forEach(([n, kind], i) => {
    const x = 20 + i * 88, y = 120;
    body += sk(x, y, 70, 56, i === 2 ? "dg-runtime sel" : "");
    body += tx(x + 35, y + 33, n, i === 2 ? "dg-human-text" : "dg-label").replace('class="', 'font-size="12" class="');
    body += `<text class="dg-sub" x="${x + 35}" y="${y + 74}" text-anchor="middle" font-size="10">${kind}</text>`;
    body += `<circle cx="${x}" cy="${y + 28}" r="3.5" fill="var(--text-muted)"/><circle cx="${x + 70}" cy="${y + 28}" r="3.5" fill="var(--text-muted)"/>`;
    if (i < 5) body += `<path class="dg-line dg-runtime fl" style="animation-delay:${i * 0.4}s" d="M${x + 74},${y + 28} L${x + 86},${y + 28}"/>`;
  });
  body += `<path class="dg-line dg-back" d="M283,204 C283,262 195,262 195,204"/><path class="dg-line dg-back" d="M189,212 L195,203 L201,212"/>`;
  body += `<text class="dg-edge dg-edge-back" x="239" y="282" text-anchor="middle" font-size="11">back, with a limit</text>`;
  body += sk(558, 10, 232, 330, "dg-runtime");
  // run details panel
  body += `<g class="p-run">`;
  body += tx(674, 42, "Run details", "dg-human-text");
  [["status", "done"], ["path", "ticket to human"], ["time", "within the limit"], ["retries", "within the limit"], ["cost", "low"], ["waiting on", "a human"]].forEach(([k, v], i) => {
    body += `<text class="dg-sub" x="574" y="${86 + i * 40}" font-size="11">${k}</text>`;
    body += `<text class="dg-label" x="574" y="${104 + i * 40}" font-size="12">${v}</text>`;
  });
  body += `</g>`;
  // agent step panel
  body += `<g class="p-agent">`;
  body += tx(674, 42, "Agent step: build", "dg-human-text");
  [["model", "a coding model"], ["runs in", "its own container"], ["access", "edit, or read only"], ["time", "limited"], ["tools", "read, post comments"], ["secrets", "named, never written out"], ["skills", "from folders"], ["writes", "notes and screenshots"]].forEach(([k, v], i) => {
    body += `<text class="dg-sub" x="574" y="${72 + i * 33}" font-size="11">${k}</text>`;
    body += `<text class="dg-label" x="574" y="${88 + i * 33}" font-size="11">${v}</text>`;
  });
  body += `</g>`;
  body += `<path class="cur" d="M0,0 L0,18 L5,14 L9,22 L12,20 L8,13 L14,13 Z" fill="var(--text)" stroke="var(--bg,#111)" stroke-width="1"/>`;
  body += `<style>
    .fl{stroke-dasharray:6 6;animation:flow 1.6s linear infinite}
    @keyframes flow{to{stroke-dashoffset:-24}}
    .p-run{animation:prun 12s ease-in-out infinite}
    .p-agent{opacity:0;animation:pagent 12s ease-in-out infinite}
    @keyframes prun{0%,38%{opacity:1}44%,92%{opacity:0}98%,100%{opacity:1}}
    @keyframes pagent{0%,40%{opacity:0}46%,90%{opacity:1}96%,100%{opacity:0}}
    .sel{animation:selr 12s ease-in-out infinite}
    @keyframes selr{0%,40%{stroke-width:2.6}46%,90%{stroke-width:5}96%,100%{stroke-width:2.6}}
    .cur{animation:cur 12s ease-in-out infinite}
    @keyframes cur{0%{transform:translate(500px,300px);opacity:0}8%{opacity:1}34%,60%{transform:translate(214px,160px);opacity:1}72%,100%{transform:translate(500px,300px);opacity:0}}
    @media (prefers-reduced-motion: reduce){.fl,.p-run,.p-agent,.sel,.cur{animation:none}.p-run{opacity:0}.p-agent{opacity:1}.sel{stroke-width:5}.cur{transform:translate(214px,160px)}}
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
