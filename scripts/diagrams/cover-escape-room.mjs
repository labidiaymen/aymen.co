// Cover art for the escape room piece. Two agents in two containers, and every
// reach they make stops at the wall. Nothing arrives at the host.
// Writes public/images/escape-room-cover.png.
import sharp from "sharp";

let seed = 7731905;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const j = (n = 2) => (rnd() - 0.5) * n * 2;

const PAPER = "#fbfaf8", INK = "#1b1a18", MUTED = "#6f6b64", ACCENT = "#0d7377";

function box(x, y, w, h, amt = 3) {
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
  `<path class="bx ${cls}" d="${box(x, y, w, h)}"/><path class="bx bx2 ${cls}" d="${box(x, y, w, h)}"/>`;
const t = (x, y, s, cls = "lbl", anchor = "start") =>
  `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;

function stub(ox, oy, x1, y1) {
  const mx = ox + (x1 - ox) * 0.55 + j(6);
  const my = oy + (y1 - oy) * 0.35 + j(6);
  return `<path class="ln stop" d="M${ox + j(2)},${oy + j(2)} Q${mx},${my} ${x1 + j(2)},${y1 + j(2)}"/>`;
}

let g = "";
// two containers, one agent each, and every reach gives out at the wall
[[120, "agent a"], [330, "agent b"]].forEach(([y, name]) => {
  g += sk(560, y, 270, 170);
  g += sk(580, y + 62, 110, 48);
  g += t(635, y + 93, name, "lbl", "middle");
  const oy = y + 86;
  [y + 20, y + 62, y + 112, y + 152].forEach((ty) => g += stub(690, oy, 802 + j(8), ty));
});

// the host, and nothing arrives
g += sk(950, 250, 180, 150, "acs");
g += t(1040, 332, "host", "lblacc", "middle");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${PAPER}"/>
  <rect width="1200" height="12" fill="${ACCENT}"/>
  <style>
    .bx,.ln{fill:none;stroke:${INK};stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
    .bx2{opacity:.4}
    .stop{stroke:${MUTED};stroke-width:2.6;opacity:.55}
    .acs{stroke:${ACCENT}}
    .lbl{fill:${INK};font-family:'DejaVu Sans Mono',monospace;font-size:23px}
    .lblacc{fill:${ACCENT};font-family:'DejaVu Sans Mono',monospace;font-size:21px}
    .sub{fill:${MUTED};font-family:'DejaVu Sans Mono',monospace;font-size:18px}
    .kick{fill:${ACCENT};font-family:'DejaVu Sans',sans-serif;font-size:22px;letter-spacing:3px}
    .head{fill:${INK};font-family:'DejaVu Serif',Georgia,serif;font-size:40px}
    .foot{fill:${MUTED};font-family:'DejaVu Sans',sans-serif;font-size:22px}
    .footacc{fill:${ACCENT};font-family:'DejaVu Sans',sans-serif;font-size:22px}
  </style>
  ${t(76, 128, "AI RESEARCH", "kick")}
  ${t(76, 232, "Containing AI agents:", "head")}
  ${t(76, 286, "a breakout experiment", "head")}
  ${t(76, 372, "I asked two agents to find a way out.", "sub")}
  ${t(76, 402, "Neither one did.", "sub")}
  <path class="ln" style="stroke:#e6e3dc;stroke-width:2" d="M76,540 C400,543 800,538 1124,541"/>
  ${t(76, 580, "aymen.co", "footacc")}
  ${t(1124, 580, "December 2026", "foot", "end")}
  ${g}
</svg>`;

await sharp(Buffer.from(svg), { density: 300 }).resize(1200, 630).png({ compressionLevel: 9 })
  .toFile("public/images/escape-room-cover.png");
console.log("wrote public/images/escape-room-cover.png");
