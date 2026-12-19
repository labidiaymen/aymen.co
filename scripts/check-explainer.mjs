// Steps through every slide of an explainer in the built site and checks it the
// way a reader sees it.
//
//   npm run build && node scripts/check-explainer.mjs looped-transformer
//   node scripts/check-explainer.mjs ar/looped-transformer      (the Arabic page)
//   node scripts/check-explainer.mjs attention --out /tmp/shots  (keep the screenshots there)
//
// For each page it reports:
//   - drawing labels that run off the 400x240 canvas, or overlap another label;
//   - at 1280 wide, 390 and 375 wide (phones) and 1280 dark: whether every slide
//     fits the screen (buttons visible, no sideways scroll) and any script error;
//   - the drawing height at each size, and the height of every slide's text on
//     a phone. The text area is as tall as the tallest slide, so one long slide
//     (often the sources) shrinks every drawing on a phone.
// Screenshots are written as <out>/<size>-<slide>.png for a look by eye: the
// checks do not see a path that crosses its own label.
// Exits 1 when a label spills or a slide does not fit.
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";

// Playwright is installed on the machine, not in package.json.
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const args = process.argv.slice(2);
const name = args.find((a) => !a.startsWith("--"));
if (!name) {
  console.error("Usage: node scripts/check-explainer.mjs <name | ar/name> [--out dir]");
  process.exit(2);
}
const outAt = args.indexOf("--out");
const OUT = outAt > -1 ? args[outAt + 1] : join(tmpdir(), "check-explainer", name.replace("/", "-"));
const SITE = resolve("_site");
const url = name.startsWith("ar/") ? `/ar/explain/${name.slice(3)}/` : `/explain/${name}/`;
if (!existsSync(join(SITE, url, "index.html"))) {
  console.error(`No ${url} in _site: run \`npm run build\` first.`);
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });
// Old screenshots of a longer draft would sit next to the new ones: clear them.
for (const f of readdirSync(OUT)) if (/^(desk|phone|small|dark)-\d+\.png$/.test(f)) unlinkSync(join(OUT, f));

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif",
  ".woff2": "font/woff2",
};
const server = await new Promise((ok) => {
  const s = createServer((req, res) => {
    let file = join(SITE, decodeURIComponent(req.url.split(/[?#]/)[0]));
    if (!file.startsWith(SITE)) return res.writeHead(403).end();
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  s.listen(0, "127.0.0.1", () => ok(s));
});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
let failed = false;

// Labels: every <text> of every scene, against the canvas and against each other.
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(base + url);
  await page.waitForTimeout(800);
  const bad = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll(".ls-scene").forEach((svg, n) => {
      svg.style.visibility = "visible";
      const ts = [...svg.querySelectorAll("text")].map((t) => ({ s: t.textContent, b: t.getBBox() }));
      for (const t of ts) {
        if (t.b.x < 0 || t.b.x + t.b.width > 400 || t.b.y < 0 || t.b.y + t.b.height > 240)
          out.push(`slide ${n + 1}: "${t.s}" runs off the canvas`);
      }
      for (let i = 0; i < ts.length; i++) for (let k = i + 1; k < ts.length; k++) {
        const a = ts[i].b, c = ts[k].b;
        if (a.x < c.x + c.width && c.x < a.x + a.width && a.y < c.y + c.height && c.y < a.y + a.height)
          out.push(`slide ${n + 1}: "${ts[i].s}" overlaps "${ts[k].s}"`);
      }
    });
    return out;
  });
  console.log(url);
  console.log(bad.length ? `labels: ${bad.length} problem(s)\n  ${bad.join("\n  ")}` : "labels: none off the canvas, none overlapping");
  if (bad.length) failed = true;
  await page.close();
}

// Every slide, at each size.
for (const [size, width, height, scheme] of [
  ["desk", 1280, 800, "light"], ["phone", 390, 844, "light"], ["small", 375, 667, "light"], ["dark", 1280, 800, "dark"],
]) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: scheme });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + url);
  const slides = await page.locator(".lesson-steps > li").count();
  const misfit = [];
  // Measured on the first slide: a listed explainer ends on a closing slide
  // that hides the scene.
  let drawing = 0;
  for (let i = 0; i < slides; i++) {
    // Long enough for the scene's drawing to finish playing.
    await page.waitForTimeout(3400);
    await page.screenshot({ path: join(OUT, `${size}-${i + 1}.png`) });
    const fits = await page.evaluate(() => {
      const r = document.querySelector(".lesson-controls").getBoundingClientRect();
      return r.bottom <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth;
    });
    if (!fits) misfit.push(i + 1);
    if (i === 0) drawing = await page.evaluate(() => document.querySelector(".ls-scene").getBoundingClientRect().height | 0);
    const next = page.locator('[data-act="next"]');
    if (i < slides - 1 && (await next.isEnabled())) await next.click();
  }
  let line = `${size} ${width}x${height}: ${slides} slides, ${misfit.length ? `slide ${misfit.join(", ")} do not fit` : "all fit"}, ` +
    `${errors.length} script error(s), drawing ${drawing}px tall`;
  if (size === "phone") {
    const texts = await page.evaluate(() => [...document.querySelectorAll(".lesson-steps > li")].map((s) => s.offsetHeight));
    const tallest = texts.indexOf(Math.max(...texts));
    line += `\n  text height per slide: ${texts.join(" ")} (tallest: slide ${tallest + 1})`;
  }
  console.log(line);
  if (misfit.length || errors.length) failed = true;
  for (const e of errors.slice(0, 3)) console.log(`  error: ${e}`);
  await page.close();
}

await browser.close();
server.close();
console.log(`screenshots: ${OUT}`);
process.exit(failed ? 1 : 0);
