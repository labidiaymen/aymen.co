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
  desc = "An agent sits inside a container box. Three small dots leave the agent, travel toward the wall of the container, stop just short of it and come back. The host sits outside, and nothing arrives there.";
  cap = "Every try the agents made ended like this. They reached for the wall and came back.";
  body += sk(40, 40, 330, 220);
  body += tx(205, 70, "container", "dg-sub");
  body += sk(58, 130, 100, 50);
  body += tx(108, 161, "agent", "dg-label");
  [95, 155, 215].forEach((y, i) => {
    body += `<circle class="reach r${i}" cx="170" cy="${y}" r="6"/>`;
  });
  body += sk(470, 110, 130, 90, "dg-runtime");
  body += tx(535, 160, "host", "dg-human-text");
  body += `<style>
    .reach{fill:var(--text-muted);opacity:.6;animation:reachwall 3.2s ease-in-out infinite}
    .r1{animation-delay:.5s}.r2{animation-delay:1s}
    @keyframes reachwall{0%{transform:translateX(0)}42%{transform:translateX(150px)}52%{transform:translateX(150px)}100%{transform:translateX(0)}}
    @media (prefers-reduced-motion: reduce){.reach{animation:none;transform:translateX(150px)}}
  </style>`;
} else {
  title = "The one door that was open";
  desc = "The agent stays inside its container. One line leaves the agent, passes through the port forwarding at the edge of the machine and reaches a local tool of mine, drawn in the accent colour.";
  cap = "The agent never left its box. A local tool on my own machine answered it anyway.";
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
