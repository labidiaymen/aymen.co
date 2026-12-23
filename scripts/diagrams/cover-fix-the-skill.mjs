// Cover for "Fix the skill, not the code": a skill file open in an editor,
// with one line added to it. The fix lands in the skill, not in the code.
//   node scripts/diagrams/cover-fix-the-skill.mjs [outdir] [light|dark]
import sharp from "sharp";
const OUT = process.argv[2] || "public/images";
const THEME = process.argv[3] || "light";
const S = "'Liberation Sans',Arial,sans-serif";
const COMMENT = "Moved here from a code review, so the agent keeps it for every component.";
const M = "'Liberation Mono','DejaVu Sans Mono',monospace";
const C = THEME === "dark"
  ? { bg: "#16181d", ink: "#e2e2e2", dim: "#6b7080", acc: "#7d95ff", panel: "#0f1115", line: "#2c3038", addBg: "#14301f", addInk: "#5fd38a" }
  : { bg: "#ffffff", ink: "#1b1b1b", dim: "#9a9a9a", acc: "#2346d8", panel: "#f1f1ee", line: "#d9d9d4", addBg: "#e6f4ea", addInk: "#137333" };
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const SP = "&#160;";
const LINES = [
  ["meta"], ["kv", "name", "build-component"], ["kv", "description", "Build a component for the shared library."], ["meta"], ["blank"],
  ["h", "Build a component"],
  ["li", "1.", "Read the ticket and the design tokens."],
  ["li", "2.", "Follow the library's rules for names and props."],
  ["li", "3.", "Write a test for every state of the component."],
  ["add", "4.", "Keep the existing pattern when both versions work."],
  ["li", "5.", "Stop for review when a visual change needs a new reference image."],
];
const FS = 21, LH = 35;
let y = 104, body = "";
LINES.forEach(([kind, a, b], i) => {
  y += LH;
  if (kind === "add") body += `<rect x="0" y="${y - 27}" width="1200" height="${LH}" fill="${C.addBg}"/><rect x="0" y="${y - 27}" width="6" height="${LH}" fill="${C.addInk}"/>` +
    `<text x="92" y="${y}" font-family="${M}" font-size="${FS}" fill="${C.addInk}">+</text>`;
  body += `<text x="72" y="${y}" font-family="${M}" font-size="17" fill="${C.dim}" text-anchor="end">${i + 1}</text>`;
  let t = "";
  if (kind === "meta") t = `<tspan fill="${C.dim}">---</tspan>`;
  else if (kind === "kv") t = `<tspan fill="${C.acc}">${a}</tspan><tspan fill="${C.dim}">:</tspan>${SP}${esc(b)}`;
  else if (kind === "h") t = `<tspan fill="${C.acc}" font-weight="bold">#</tspan>${SP}<tspan font-weight="bold">${esc(a)}</tspan>`;
  else if (kind === "li" || kind === "add") t = `<tspan fill="${kind === "add" ? C.addInk : C.acc}">${a}</tspan>${SP}${esc(b)}`;
  if (t) body += `<text x="116" y="${y}" font-family="${M}" font-size="${FS}" fill="${kind === "add" ? C.addInk : C.ink}">${t}</text>`;
  // A review thread on the added line, as in a merge request: the review happens on the skill.
  if (kind === "add") {
    const top = y + 18, h = 86;
    body += `<rect x="116" y="${top}" width="1034" height="${h}" rx="8" fill="${C.bg}" stroke="${C.line}" stroke-width="1.5"/>` +
      `<circle cx="150" cy="${top + 30}" r="16" fill="${C.acc}"/>` +
      `<text x="150" y="${top + 36}" text-anchor="middle" font-family="${S}" font-size="15" font-weight="bold" fill="#fff">R</text>` +
      `<text x="180" y="${top + 35}" font-family="${S}" font-size="18" fill="${C.ink}"><tspan font-weight="bold">Reviewer</tspan><tspan fill="${C.dim}" dx="8">commented</tspan></text>` +
      `<text x="180" y="${top + 66}" font-family="${S}" font-size="20" fill="${C.ink}">${esc(COMMENT)}</text>`;
    y += h + 18;
  }
});
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
<rect width="1200" height="630" fill="${C.bg}"/>
<rect width="1200" height="70" fill="${C.panel}"/><rect x="40" y="22" width="190" height="48" rx="6" fill="${C.bg}"/>
<text x="64" y="53" font-family="${M}" font-size="18" fill="${C.ink}">SKILL.md</text><circle cx="208" cy="47" r="5" fill="${C.acc}"/>
<text x="1150" y="53" text-anchor="end" font-family="${M}" font-size="18" fill="${C.dim}">aymen.co</text>
${body}</svg>`;
await sharp(Buffer.from(svg)).png().toFile(`${OUT}/fix-the-skill-cover${THEME === "dark" ? "-dark" : ""}.png`);
console.log("written");
