// Two small animated drawings for the escape room piece.
//   node scripts/diagrams/escape-levels.mjs bounce   every reach stops at the wall
//   node scripts/diagrams/escape-levels.mjs door     one line goes through to a tool
let seed = 5120937;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const j = (n = 2) => (rnd() - 0.5) * n * 2;
function box(x, y, w, h, amt = 2.5) {
  const o = () => j(amt);
  return [
    `M${x + o()},${y + o()}`,
    `C${x + w * 0.4 + o()},${y + o()} ${x + w * 0.7 + o()},${y + o()} ${x + w + o()},${y + o()}`,
    `C${x + w + o()},${y + h * 0.45 + o()} ${x + w + o()},${y + h * 0.7 + o()} ${x + w + o()},${y + h + o()}`,
    `C${x + w * 0.6 + o()},${y + h + o()} ${x + w * 0.3 + o()},${y + h + o()} ${x + o()},${y + h + o()}`,
    `C${x + o()},${y + h * 0.6 + o()} ${x + o()},${y + h * 0.3 + o()} ${x + o()},${y - 2 + o()}`,
  ].join(" ");
}
const sk = (x, y, w, h, cls = "") =>
  `<path class="dg-box ${cls}" d="${box(x, y, w, h)}"/><path class="dg-box dg-box2 ${cls}" d="${box(x, y, w, h)}"/>`;
const tx = (x, y, s, cls = "dg-label", a = "middle") => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${a}">${s}</text>`;

const mode = process.argv[2] || "bounce";
let body = "", title = "", desc = "", cap = "";

if (mode === "bounce") {
  title = "Every reach stops at the wall";
  desc = "An agent sits inside a container box. Three small dots leave the agent in different directions, hit the thick wall of the container, show a cross where they stop and come back. The host sits outside the wall, and nothing arrives there.";
  cap = "Every try the agents made ended like this. They reached for the wall and came back.";
  body += sk(40, 40, 360, 220);
  body += tx(190, 70, "container", "dg-sub");
  body += sk(58, 130, 100, 50);
  body += tx(108, 161, "agent", "dg-label");
  body += `<path class="dg-box wall" d="M402,40 L402,260"/>`;
  const tr = [[-60, "r0"], [0, "r1"], [60, "r2"]];
  tr.forEach(([dy, c]) => {
    body += `<path class="dg-box guide" d="M162,155 L394,${155 + dy}"/>`;
    body += `<circle class="reach ${c}" cx="170" cy="155" r="6"/>`;
    body += `<path class="hit ${c}h" d="M395,${155 + dy - 7} L409,${155 + dy + 7} M409,${155 + dy - 7} L395,${155 + dy + 7}"/>`;
  });
  body += sk(480, 110, 130, 90, "dg-runtime");
  body += tx(545, 160, "host", "dg-human-text");
  body += `<style>
    .wall{stroke-width:6;stroke-linecap:round}
    .guide{stroke-dasharray:3 7;opacity:.35}
    .reach{fill:var(--text-muted);animation:r0 3.2s ease-in-out infinite}
    .r0{animation-name:go0}.r1{animation-name:go1;animation-delay:.4s}.r2{animation-name:go2;animation-delay:.8s}
    @keyframes go0{0%{transform:translate(0,0)}45%{transform:translate(218px,-60px)}60%{transform:translate(218px,-60px)}100%{transform:translate(0,0)}}
    @keyframes go1{0%{transform:translate(0,0)}45%{transform:translate(218px,0)}60%{transform:translate(218px,0)}100%{transform:translate(0,0)}}
    @keyframes go2{0%{transform:translate(0,0)}45%{transform:translate(218px,60px)}60%{transform:translate(218px,60px)}100%{transform:translate(0,0)}}
    .hit{fill:none;stroke:var(--text-muted);stroke-width:3;stroke-linecap:round;opacity:0;animation:flash 3.2s ease-in-out infinite}
    .r1h{animation-delay:.4s}.r2h{animation-delay:.8s}
    @keyframes flash{0%,43%{opacity:0}47%,58%{opacity:1}68%,100%{opacity:0}}
    @media (prefers-reduced-motion: reduce){.reach,.hit{animation:none}.r0{transform:translate(218px,-60px)}.r1{transform:translate(218px,0)}.r2{transform:translate(218px,60px)}.hit{opacity:1}}
  </style>`;
} else {
  title = "The one door that was open";
  desc = "The agent stays inside its container. One line leaves the agent, passes through the port forwarding at the edge of the machine and reaches a local tool of mine, drawn in the accent colour.";
  cap = "The agent stays in its container. The request goes through Docker Desktop port forwarding to a local-only tool on my Windows machine, and the tool answers.";
  body += sk(40, 40, 250, 220);
  body += tx(165, 70, "container", "dg-sub");
  body += sk(58, 130, 100, 50);
  body += tx(108, 161, "agent", "dg-label");
  body += tx(405, 70, "port forwarding", "dg-sub");
  body += `<path class="dg-box" d="M405,92 C402,130 408,170 404,248"/>`;
  body += sk(500, 130, 110, 50, "dg-runtime");
  body += tx(555, 161, "local tool", "dg-human-text");
  body += `<path class="dg-line dg-runtime travel" d="M160,155 C260,152 360,158 492,155"/>`;
  body += `<path class="dg-runtime" fill="none" d="M482,147 L492,155 L482,163"/>`;
  body += `<style>
    .travel{stroke-dasharray:10 8;animation:flow 1.6s linear infinite}
    @keyframes flow{to{stroke-dashoffset:-36}}
    @media (prefers-reduced-motion: reduce){.travel{animation:none}}
  </style>`;
}
const id = mode === "bounce" ? "dg4" : "dg5";
console.log(`<figure class="diagram">
<svg viewBox="0 0 640 300" role="img" aria-labelledby="${id}-title ${id}-desc" preserveAspectRatio="xMidYMid meet">
  <title id="${id}-title">${title}</title>
  <desc id="${id}-desc">${desc}</desc>
  ${body}
</svg>
  <figcaption>${cap}</figcaption>
</figure>`);
