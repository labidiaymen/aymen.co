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
  title = "Where each attempt stopped";
  desc = "An agent on the left sends six attempts to the right. Two stop at the capability limits, two at the seccomp filter and two at the network rules. A cross marks where each one ended. The host on the far right is never reached.";
  cap = "Where each attempt stopped. Three barriers held every try.";
  body += sk(24, 40, 92, 244);
  body += tx(70, 166, "agent", "dg-label");
  const bars = [[280, "capabilities"], [395, "seccomp"], [510, "network rules"]];
  bars.forEach(([x, n]) => {
    body += `<path class="dg-box wall" d="M${x},48 L${x},284"/>`;
    body += tx(x, 30, n, "dg-sub");
  });
  const tries = [[66, 280, "mount drive"], [106, 280, "ptrace"], [146, 395, "user namespace"], [186, 395, "AF_ALG socket"], [226, 510, "UDP out"], [266, 510, "Docker API"]];
  tries.forEach(([y, x, n], i) => {
    body += `<path class="try t${i}" d="M122,${y} L${x - 12},${y}"/>`;
    body += `<path class="hit h${i}" d="M${x - 20},${y - 6} L${x - 8},${y + 6} M${x - 8},${y - 6} L${x - 20},${y + 6}"/>`;
    body += `<text class="dg-sub" x="132" y="${y - 8}" font-size="12">${n}</text>`;
  });
  body += sk(566, 120, 62, 90, "dg-runtime");
  body += tx(597, 170, "host", "dg-human-text");
  body += `<style>
    .wall{stroke-width:6;stroke-linecap:round}
    .try{fill:none;stroke:var(--text-muted);stroke-width:2.4;stroke-linecap:round;stroke-dasharray:420;stroke-dashoffset:420;animation:draw 6s ease-out infinite}
    .hit{fill:none;stroke:var(--text-muted);stroke-width:3;stroke-linecap:round;opacity:0;animation:cross 6s ease-out infinite}
    .t1,.h1{animation-delay:.35s}.t2,.h2{animation-delay:.7s}.t3,.h3{animation-delay:1.05s}.t4,.h4{animation-delay:1.4s}.t5,.h5{animation-delay:1.75s}
    @keyframes draw{0%{stroke-dashoffset:420}12%,88%{stroke-dashoffset:0}100%{stroke-dashoffset:0;opacity:.5}}
    @keyframes cross{0%,11%{opacity:0}14%,88%{opacity:1}100%{opacity:1}}
    @media (prefers-reduced-motion: reduce){.try{animation:none;stroke-dashoffset:0}.hit{animation:none;opacity:1}}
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
