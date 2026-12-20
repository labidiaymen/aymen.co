// Cover for "We do not need more tools": white, a heavy headline across the
// full width, thin rules and one blue accent.
//   node scripts/diagrams/cover-more-tools.mjs [outdir]
import sharp from "sharp";
const OUT = process.argv[2] || "public/images";
const H = "'Liberation Sans',Arial,sans-serif";
const INK = "#111111", BLUE = "#2346d8";
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
<rect width="1200" height="630" fill="#ffffff"/>
<rect x="70" y="58" width="12" height="12" fill="${BLUE}"/>
<text x="94" y="69" font-family="${H}" font-size="15" font-weight="bold" letter-spacing="2.5" fill="${INK}">AYMEN.CO / ESSAY</text>
<line x1="70" y1="92" x2="1130" y2="92" stroke="${INK}" stroke-width="1.5"/>
<text font-family="${H}" font-size="${process.env.FS || 122}" font-weight="bold" letter-spacing="-4" fill="${INK}">
  <tspan x="62" y="240">WE DO NOT NEED</tspan><tspan x="62" y="365">MORE TOOLS<tspan fill="${BLUE}">.</tspan></tspan>
</text>
<text x="70" y="440" font-family="${H}" font-size="30" fill="${INK}">Use the ones we have, together.</text>
<line x1="70" y1="530" x2="1130" y2="530" stroke="${INK}" stroke-width="3"/>
<rect x="1118" y="560" width="12" height="12" fill="${BLUE}"/>
</svg>`;
await sharp(Buffer.from(svg)).png().toFile(`${OUT}/more-tools-cover.png`);
console.log("written");
