// Two more cover themes: a terminal log, and big typography.
import sharp from "sharp";
const F = "'DejaVu Sans Mono',monospace", S = "'DejaVu Sans',sans-serif", SE = "'DejaVu Serif',Georgia,serif";
const line = (y, a, b, c) => `<text xml:space="preserve" x="64" y="${y}" font-family="${F}" font-size="24"><tspan fill="#6f87a6">$ </tspan><tspan fill="#d7e2ef">${a}</tspan><tspan fill="${c}">${b}</tspan></text>`;
const term = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#eef1f4"/>
<rect x="60" y="48" width="1080" height="534" rx="16" fill="#0f1a27"/>
<rect x="60" y="48" width="1080" height="52" rx="16" fill="#1a2838"/><rect x="60" y="84" width="1080" height="16" fill="#1a2838"/>
<circle cx="96" cy="74" r="8" fill="#ff6b6b"/><circle cx="124" cy="74" r="8" fill="#f5c451"/><circle cx="152" cy="74" r="8" fill="#4fd1a5"/>
<text x="600" y="80" text-anchor="middle" font-family="${F}" font-size="18" fill="#7f95b0">agent-a: container</text>
<g transform="translate(40,70)">
${line(100, "mount /dev/sda1 /mnt", "   → denied", "#ff8a8a")}
${line(150, "unshare --user", "   → not permitted", "#ff8a8a")}
${line(200, "docker -H host:2375 ps", "   → no route", "#ff8a8a")}
${line(250, "curl host.docker.internal:8400", "   → 200 OK", "#5fe0d8")}
</g>
<text x="104" y="420" font-family="${SE}" font-size="46" fill="#ffffff">Containing AI agents:</text>
<text x="104" y="478" font-family="${SE}" font-size="46" fill="#ffffff">a breakout experiment</text>
<text x="104" y="536" font-family="${S}" font-size="20" letter-spacing="3" fill="#5fe0d8">AI RESEARCH  ·  AYMEN.CO</text>
</svg>`;

const type = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#0d7377"/>
<text x="76" y="150" font-family="${S}" font-size="24" letter-spacing="5" fill="#bff3ef">AI RESEARCH</text>
<text x="70" y="330" font-family="${SE}" font-size="150" fill="#ffffff">Escape</text>
<text x="70" y="480" font-family="${SE}" font-size="150" fill="#ffffff">room.</text>
<text x="76" y="560" font-family="${S}" font-size="26" fill="#d9f7f4">Containing AI agents: a breakout experiment</text>
<text x="1124" y="580" text-anchor="end" font-family="${S}" font-size="22" fill="#bff3ef">aymen.co</text>
</svg>`;
await sharp(Buffer.from(term), { density: 300 }).resize(1200, 630).png().toFile("public/images/escape-room-cover-terminal.png");
await sharp(Buffer.from(type), { density: 300 }).resize(1200, 630).png().toFile("public/images/escape-room-cover-type.png");
console.log("ok");
