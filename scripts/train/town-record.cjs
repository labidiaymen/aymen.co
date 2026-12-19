// Records a Town run with the real model, for the replay the page starts
// on. Run it from the repository root after npm run experiments and
// npm run build:
//   node scripts/train/town-record.cjs scripts/experiments/town-replay.json
// It runs every decision of one town, from a fresh start, with the seed in
// town-core.js. It takes a while on the processor: run it in the background.
// Each answer is written to <out>.part as it comes. Run it again and it goes
// on from there.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = process.env.ROOT || path.join(__dirname, '../../_site');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
const port = +(process.env.PORT || 8933);
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  // The same isolation as public/_headers gives the live page.
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' });
  fs.createReadStream(f).pipe(r);
}).listen(port);
(async () => {
  const [out] = process.argv.slice(2);
  const b = await chromium.launch();
  const page = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  const part = out + '.part';
  const prior = fs.existsSync(part) ? fs.readFileSync(part, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  page.on('console', (m) => {
    const t = m.text();
    if (!t.startsWith('decision ')) return;
    console.log(t.slice(0, 240));
    fs.appendFileSync(part, t.slice(9) + '\n');
  });
  page.setDefaultTimeout(0);
  await page.goto(`http://localhost:${port}/experiments/town/?record&view=2d`);
  await page.waitForFunction(() => window.town, null, { timeout: 60000 });
  const rec = await page.evaluate(async (prior) => {
    window.town.stop();
    const M = await window.loadModel();
    const model = await M.load(await M.probe());
    const d = new Date();
    const r = await window.town.record(model, prior);
    return { model: M.NAME, device: model.device, date: d.toISOString().slice(0, 10), ...r };
  }, prior);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(rec, null, 1) + '\n');
  console.log(JSON.stringify(rec.summary));
  await b.close(); srv.close();
})();
