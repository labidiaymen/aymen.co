// Records a drive with the real vision model, for the replay the City page
// starts on: node scripts/train/city-record.cjs 120 33 scripts/experiments/city-replay.json
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
// Run it from the repository root after npm run build.
const root = process.env.ROOT || path.join(__dirname, "../../_site");
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.avif': 'image/avif', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(root, u); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', // the same isolation as public/_headers gives the live page
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' }); fs.createReadStream(f).pipe(r); }).listen(8161);
(async () => {
  const [sec, seed, out] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto('http://localhost:8161/experiments/city/?record');
  await page.waitForFunction(() => window.city, null, { timeout: 60000 });
  const rec = await page.evaluate(async ([sec, seed]) => {
    const M = await import('/js/experiments/city-models.js');
    const v = await M.loadVision(() => {});
    window.city.live();
    window.city.setVision(v);
    return window.city.record(+sec, +seed);
  }, [sec, seed]);
  fs.writeFileSync(out, JSON.stringify(rec));
  const ms = rec.events.map((e) => e.ms), near = rec.events.filter((e) => e.b.some((x) => x[0] === 'person' && (x[5] - x[3]) / 270 >= 0.12)).length;
  console.log(JSON.stringify({ seed: +seed, crashes: rec.crashes, pictures: rec.events.length, near, msAvg: Math.round(ms.reduce((a, b) => a + b, 0) / ms.length), bytes: JSON.stringify(rec).length }));
  await b.close(); srv.close();
})();
