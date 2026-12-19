// Records a Warehouse run with the real model, for the replay the page starts
// on. Run it from the repository root after npm run build:
//   node scripts/train/warehouse-record.cjs <pictures> <seed> scripts/experiments/warehouse-replay.json
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = process.env.ROOT || path.join(__dirname, '../../_site');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  // The same isolation as public/_headers gives the live page.
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' });
  fs.createReadStream(f).pipe(r);
}).listen(8172);
(async () => {
  const [pictures, seed, out] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto('http://localhost:8172/experiments/warehouse/?record');
  await page.waitForFunction(() => window.wh, null, { timeout: 60000 });
  const shots = process.env.SHOTS;
  let n = 0;
  const timer = shots ? setInterval(() => page.screenshot({ path: `${shots}-${n++}.png` }).catch(() => {}), 15000) : null;
  const rec = await page.evaluate(async ([p, s]) => {
    const M = await window.loadModel();
    const model = await M.load();
    return window.wh.record(model, +s, +p);
  }, [pictures, seed]);
  if (timer) clearInterval(timer);
  fs.writeFileSync(out, JSON.stringify({ seed: rec.seed, answers: rec.answers }));
  const ms = rec.answers.map((a) => a.ms);
  console.log(JSON.stringify({ seed: rec.seed, tally: rec.tally, msAvg: Math.round(ms.reduce((a, x) => a + x, 0) / ms.length) }));
  await b.close(); srv.close();
})();
