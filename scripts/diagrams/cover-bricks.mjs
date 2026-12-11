// Three alternate styles for the bricks cover. Writes bricks-cover-{a,b,c}.png.
import sharp from "sharp";
const F = "'DejaVu Sans Mono',monospace", S = "'DejaVu Sans',sans-serif", SE = "'DejaVu Serif',Georgia,serif";
const names = ["skill", "workflow", "files", "agent", "check", "person"];

// A: a tower of colored blocks, one per brick, on warm cream.
const colA = ["#ff6b4a", "#ffb02e", "#2fb67c", "#2f6fed", "#8a5cf6", "#1b1a18"];
let a = "";
names.forEach((n, i) => {
  const y = 480 - (i + 1) * 62, x = 800 + (i % 2 ? 22 : -22);
  a += `<rect x="${x}" y="${y}" width="260" height="56" rx="14" fill="${colA[i]}"/><text x="${x + 130}" y="${y + 37}" text-anchor="middle" font-family="${F}" font-size="24" font-weight="bold" fill="#fff">${n}</text>`;
});
const A = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#fff4e2"/>
<text x="76" y="130" font-family="${S}" font-size="22" font-weight="bold" letter-spacing="4" fill="#ff6b4a">AGENT-NATIVE DELIVERY</text>
<text x="76" y="260" font-family="${SE}" font-size="64" fill="#1b1a18">The bricks of</text>
<text x="76" y="334" font-family="${SE}" font-size="64" fill="#1b1a18">an agent platform</text>
<text x="76" y="410" font-family="${F}" font-size="22" fill="#7a6a5e">The same pieces in every project.</text>
<text x="76" y="580" font-family="${S}" font-size="22" font-weight="bold" fill="#ff6b4a">aymen.co</text>
${a}
<rect x="720" y="486" width="420" height="10" rx="5" fill="#1b1a18"/>
</svg>`;

// B: isometric cubes in a small pyramid, deep green background.
const cube = (cx, cy, s, top, left, right) => {
  const h = s * 0.5;
  return `<polygon points="${cx},${cy - s} ${cx + s},${cy - h} ${cx},${cy} ${cx - s},${cy - h}" fill="${top}"/>` +
    `<polygon points="${cx - s},${cy - h} ${cx},${cy} ${cx},${cy + s} ${cx - s},${cy + h}" fill="${left}"/>` +
    `<polygon points="${cx + s},${cy - h} ${cx},${cy} ${cx},${cy + s} ${cx + s},${cy + h}" fill="${right}"/>`;
};
let b = "";
const s = 62;
[[900, 440], [900 - s, 440 - s * 0.5 + 0], [900 + s, 440 - s * 0.5 + 0]].length;
const pos = [[838, 470], [962, 470], [900, 408 + 0], [776, 408], [1024, 408], [900, 346]];
const pal = [["#7cf0c0", "#2bb98a", "#1e8d69"], ["#ffe08a", "#f2b632", "#c48f1c"], ["#ff9f8a", "#ee6a4f", "#b84a35"], ["#9bbcff", "#4d7fe8", "#3660b8"], ["#d3b8ff", "#9a6df0", "#744cc0"], ["#ffffff", "#d7dde3", "#aab4bd"]];
pos.forEach(([x, y], i) => { b += cube(x, y + 36, s, ...pal[i]); });
const B = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#0f3d36"/>
<text x="76" y="130" font-family="${S}" font-size="22" letter-spacing="4" fill="#7cf0c0">AGENT-NATIVE DELIVERY</text>
<text x="76" y="250" font-family="${SE}" font-size="58" fill="#ffffff">The bricks of</text>
<text x="76" y="318" font-family="${SE}" font-size="58" fill="#ffffff">an agent platform</text>
<text x="76" y="390" font-family="${F}" font-size="21" fill="#a9d9cd">skill · workflow · files · agent · check · person</text>
<text x="76" y="580" font-family="${S}" font-size="22" fill="#7cf0c0">aymen.co</text>
${b}
</svg>`;

// C: big type, yellow, with six small colored squares as a row.
let c = "";
colA.forEach((col, i) => { c += `<rect x="${76 + i * 70}" y="470" width="56" height="56" rx="12" fill="${col}"/>`; });
const C = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#ffd23f"/>
<text x="76" y="120" font-family="${S}" font-size="22" font-weight="bold" letter-spacing="4" fill="#1b1a18">AGENT-NATIVE DELIVERY</text>
<text x="70" y="300" font-family="${SE}" font-size="170" fill="#1b1a18">Bricks.</text>
<text x="76" y="390" font-family="${S}" font-size="30" fill="#1b1a18">The pieces of an agent platform</text>
${c}
<text x="1124" y="580" text-anchor="end" font-family="${S}" font-size="22" font-weight="bold" fill="#1b1a18">aymen.co</text>
</svg>`;
await sharp(Buffer.from(A), { density: 300 }).resize(1200, 630).png().toFile("public/images/bricks-cover.png");
console.log("ok");
