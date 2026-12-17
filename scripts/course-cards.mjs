// Share cards for the explainers: a screenshot of each course's first slide,
// its opening drawing and the slide's own title, at 1200x630.
//
//   npm run build && node scripts/course-cards.mjs
//
// Run by hand, like the diagram generators, then commit the PNGs: the
// Cloudflare build has no browser. It serves the built _site, opens every page
// in site/explain/ and site/ar/explain/ in Playwright's Chromium (light theme),
// hides the site chrome for the screenshot only, and writes
//   public/images/explain/<name>.png      English course, index.png for /explain/
//   public/images/explain/ar-<name>.png   Arabic course, ar-index.png for /ar/explain/
// site/explain/explain.11tydata.js and site/ar/explain/explain.11tydata.js
// point og:image at these files. Pass names to redo only some: `rag lumen`.
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { createRequire } from "node:module";

// Playwright is installed globally on the machine, not in package.json.
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const SITE = resolve("_site");
const OUT = "public/images/explain";
const WIDTH = 1200;
const HEIGHT = 630;

if (!existsSync(join(SITE, "explain/index.html"))) {
  console.error("No built site: run `npm run build` first.");
  process.exit(1);
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".woff2": "font/woff2",
};

function serve() {
  const server = createServer((req, res) => {
    let file = join(SITE, decodeURIComponent(req.url.split(/[?#]/)[0]));
    if (!file.startsWith(SITE)) return res.writeHead(403).end();
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

// A course page: the stage (drawing and slide text) is lifted over the whole
// viewport, the text panel is replaced by the first slide's own title, and the
// drawing takes the rest of the height. Nothing on the page is reworded.
const COURSE_CSS = `
  .site-header, .site-footer, .skip-link, .lesson-side, .lesson-panel,
  .lesson-dots, .lesson-controls, .lesson-next, [role="status"], [role="alert"] { display: none !important; }
  html, body { overflow: hidden !important; }
  .lesson-stage {
    position: fixed !important; inset: 0 !important; z-index: 2147483647 !important;
    width: ${WIDTH}px !important; height: ${HEIGHT}px !important; max-width: none !important;
    margin: 0 !important; padding: 44px 72px 40px !important; box-sizing: border-box !important;
    display: flex !important; flex-direction: column !important;
    align-items: center !important; justify-content: center !important; gap: 22px !important;
    background: var(--card-paper) !important; border: 0 !important;
  }
  .lesson-stage > .lesson-figure {
    flex: 1 1 0 !important; min-height: 0 !important; width: 100% !important; max-width: none !important;
    margin: 0 !important;
  }
  .lesson.is-live .lesson-figure .ls-scenes {
    width: 100% !important; height: 100% !important; max-width: none !important;
  }
  .lesson.is-live .lesson-figure .ls-scene,
  .lesson.is-live .lesson-figure .ls-scene svg { width: 100% !important; height: 100% !important; }
  .card-slide-title {
    flex: 0 0 auto; margin: 0 !important; text-align: center; max-width: 1000px;
    font-size: 34px !important; line-height: 1.25 !important;
  }
`;

// The list page: its own top, the heading and the first row of cards.
const INDEX_CSS = `
  .site-header, .site-footer, .skip-link, [role="status"], [role="alert"] { display: none !important; }
  html, body { overflow: hidden !important; }
`;

async function settle(page) {
  // Let the first scene's draw-in animation finish, then a moment for paint.
  await page.evaluate(() =>
    Promise.race([
      Promise.all(document.getAnimations().filter((a) => a.effect && isFinite(a.effect.getComputedTiming().endTime)).map((a) => a.finished)),
      new Promise((ok) => setTimeout(ok, 8000)),
    ])
  );
  await page.waitForTimeout(400);
}

async function shootCourse(page, url, file) {
  await page.goto(url, { waitUntil: "networkidle" });
  await settle(page);
  await page.evaluate((css) => {
    const paper = getComputedStyle(document.body).backgroundColor;
    document.documentElement.style.setProperty("--card-paper", paper);
    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
    const source = document.querySelector(".lesson-steps > li .lesson-step-title");
    const stage = document.querySelector(".lesson-stage");
    if (source && stage) {
      const title = source.cloneNode(true);
      title.classList.add("card-slide-title");
      stage.appendChild(title);
    }
  }, COURSE_CSS);
  await page.waitForTimeout(300);
  const problems = await page.evaluate(() => {
    const out = [];
    const stage = document.querySelector(".lesson-stage").getBoundingClientRect();
    const scene = document.querySelector(".ls-scene.is-on");
    if (!scene) out.push("no scene on");
    const title = document.querySelector(".card-slide-title");
    if (!title) out.push("no slide title");
    for (const el of [scene, title].filter(Boolean)) {
      const r = el.getBoundingClientRect();
      if (r.left < stage.left - 1 || r.right > stage.right + 1 || r.top < stage.top - 1 || r.bottom > stage.bottom + 1) out.push("cut: " + el.className);
    }
    return out;
  });
  await page.screenshot({ path: file, clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } });
  return problems;
}

async function shootIndex(page, url, file) {
  await page.goto(url, { waitUntil: "networkidle" });
  await settle(page);
  await page.addStyleTag({ content: INDEX_CSS });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({ path: file, clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } });
  return [];
}

const only = process.argv.slice(2);
const pages = [];
for (const [dir, prefix, urlBase] of [
  ["site/explain", "", "/explain/"],
  ["site/ar/explain", "ar-", "/ar/explain/"],
]) {
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".njk")).sort()) {
    const name = basename(f, ".njk");
    if (only.length && !only.includes(name)) continue;
    pages.push({
      url: name === "index" ? urlBase : `${urlBase}${name}/`,
      file: join(OUT, `${prefix}${name}.png`),
      index: name === "index",
    });
  }
}

mkdirSync(OUT, { recursive: true });
const server = await serve();
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: WIDTH, height: HEIGHT },
  deviceScaleFactor: 1,
  colorScheme: "light",
});
// The light theme whatever the machine prefers: the site reads this before paint.
await context.addInitScript(() => localStorage.setItem("theme", "light"));
const page = await context.newPage();

let bad = 0;
for (const p of pages) {
  const problems = await (p.index ? shootIndex : shootCourse)(page, origin + p.url, p.file);
  if (problems.length) bad++;
  console.log(`${problems.length ? "!" : " "} ${p.file}${problems.length ? "  " + problems.join(", ") : ""}`);
}

await browser.close();
server.close();
console.log(`${pages.length} course cards written to ${OUT}${bad ? `, ${bad} to check` : ""}`);
