// Records a Web OS run with the real model, for the replay the page starts
// on. Run it from the repository root after npm run experiments and
// npm run build:
//   node scripts/train/web-os-record.cjs scripts/experiments/web-os-replay.json "First request." "Second request." ...
// The requests run one after the other on one desktop, dated today.
// With MODE=screen it records Screen mode, with both models, into the file
// the page fetches when Screen is chosen:
//   MODE=screen node scripts/train/web-os-record.cjs public/experiments/web-os/screen-replay.json "First request." ...
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = process.env.ROOT || path.join(__dirname, '../../_site');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
const port = +(process.env.PORT || 8931);
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  // The same isolation as public/_headers gives the live page.
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' });
  fs.createReadStream(f).pipe(r);
}).listen(port);
(async () => {
  const [out, ...requests] = process.argv.slice(2);
  const b = await chromium.launch();
  const page = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`http://localhost:${port}/experiments/web-os/?record`);
  await page.waitForFunction(() => window.os, null, { timeout: 60000 });
  const rec = await page.evaluate(async ([reqs, screen]) => {
    const M = await window.loadModel();
    const model = await M.load(await M.probe());
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (screen) {
      const E = await window.loadEyes();
      const eyes = await E.load();
      const r = await window.os.recordScreen(model, eyes, reqs, today);
      return { model: M.NAME, eyes: E.NAME, device: model.device, ...r };
    }
    const r = await window.os.record(model, reqs, today);
    return { model: M.NAME, device: model.device, ...r };
  }, [requests, process.env.MODE === 'screen']);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(rec, null, 1) + '\n');
  for (const run of rec.runs) console.log(JSON.stringify(run).slice(0, 2000));
  await b.close(); srv.close();
})();
