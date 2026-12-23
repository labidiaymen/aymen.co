// Renders a share card per note, so a note pasted into LinkedIn or X shows its
// own text. Posts use their own cover image instead.
// Runs after Eleventy; the templates point at /og/<slug>.png.
import { readFileSync, readdirSync, mkdirSync, existsSync, writeFileSync } from "node:fs";
import { join, basename } from "node:path";
import satori from "satori";
import sharp from "sharp";
import { plain, truncate } from "../lib/markdown-text.cjs";
import categories from "../lib/categories.cjs";

const OUT_DIR = "_site/og";
const WIDTH = 1200;
const HEIGHT = 630;

const PAPER = "#fbfaf8";
const INK = "#1b1a18";
const MUTED = "#6f6b64";
const ACCENT = "#0d7377";

const serif = readFileSync("assets/og/Newsreader.ttf");
const sans = readFileSync("assets/og/Inter.ttf");

function frontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { data: {}, body: raw };
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([\w-]+)\s*:\s*(.*)$/);
    if (kv) data[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return { data, body: raw.slice(match[0].length) };
}


// Notes open with their title in bold; the card shows it as its own line.
function splitNote(markdown) {
  const match = markdown.trim().match(/^\*\*(.+?)\*\*\s*/);
  if (!match) return { title: null, rest: markdown };
  return { title: match[1].trim(), rest: markdown.trim().slice(match[0].length) };
}

const row = (children, style = {}) => ({
  type: "div",
  props: { style: { display: "flex", ...style }, children },
});
const text = (value, style) => ({ type: "div", props: { style: { display: "flex", ...style }, children: value } });

function card({ kicker, headline, footnote, sub }) {
  // A short title alone leaves the middle of the card empty, so a post also
  // sets its description underneath; the headline gives way a little for it.
  const long = headline.length > 180 ? 40 : headline.length > 110 ? 48 : headline.length > 60 ? 58 : 68;
  const size = sub ? Math.min(long, 56) : long;
  return {
    type: "div",
    props: {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: PAPER,
        padding: "72px 84px",
        borderTop: `12px solid ${ACCENT}`,
        fontFamily: "Inter",
      },
      children: [
        row([
          text(kicker, {
            fontFamily: "Inter",
            fontSize: 26,
            letterSpacing: 3,
            textTransform: "uppercase",
            color: ACCENT,
          }),
        ]),
        row(
          [
            {
              type: "div",
              props: {
                style: { display: "flex", flexDirection: "column", maxWidth: 1000 },
                children: [
                  text(headline, {
                    fontFamily: "Newsreader",
                    fontSize: size,
                    lineHeight: 1.22,
                    color: INK,
                  }),
                  ...(sub
                    ? [
                        text(sub, {
                          fontFamily: "Inter",
                          fontSize: 27,
                          lineHeight: 1.45,
                          color: MUTED,
                          marginTop: 22,
                        }),
                      ]
                    : []),
                ],
              },
            },
          ],
          { flexGrow: 1, alignItems: "center" }
        ),
        row(
          [
            text(footnote, { fontFamily: "Inter", fontSize: 26, color: MUTED }),
            text("aymen.co", { fontFamily: "Inter", fontSize: 26, color: ACCENT }),
          ],
          { justifyContent: "space-between", borderTop: `2px solid #e6e3dc`, paddingTop: 28 }
        ),
      ],
    },
  };
}

// The reading page is a shelf, so its card is the shelf: the covers carry it
// and the row runs off the right edge rather than stopping short.
const SHELF_W = 190;
const SHELF_H = 285;

async function coverImage(path) {
  const buffer = await sharp(path)
    .resize(SHELF_W * 2, SHELF_H * 2, { fit: "cover" })
    .jpeg({ quality: 82 })
    .toBuffer();
  return `data:image/jpeg;base64,${buffer.toString("base64")}`;
}

function shelfCard({ headline, covers }) {
  return {
    type: "div",
    props: {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        backgroundColor: PAPER,
        paddingTop: 66,
        borderTop: `12px solid ${ACCENT}`,
        fontFamily: "Inter",
        overflow: "hidden",
      },
      children: [
        row(
          [
            text("Reading", {
              fontSize: 26,
              letterSpacing: 3,
              textTransform: "uppercase",
              color: ACCENT,
            }),
            text("aymen.co", { fontSize: 26, color: MUTED }),
          ],
          { padding: "0 84px", justifyContent: "space-between" }
        ),
        row(
          [
            text(headline, {
              fontFamily: "Newsreader",
              fontSize: 52,
              lineHeight: 1.22,
              color: INK,
              maxWidth: 900,
            }),
          ],
          { padding: "34px 84px 0" }
        ),
        row(
          covers.map((src) => ({
            type: "img",
            props: {
              src,
              width: SHELF_W,
              height: SHELF_H,
              style: { borderRadius: 3, border: "1px solid rgba(27,26,24,0.1)" },
            },
          })),
          { marginTop: "auto", paddingLeft: 84, gap: 16, flexShrink: 0 }
        ),
      ],
    },
  };
}

async function render(tree, file) {
  const svg = await satori(tree, {
    width: WIDTH,
    height: HEIGHT,
    fonts: [
      { name: "Newsreader", data: serif, weight: 400, style: "normal" },
      { name: "Inter", data: sans, weight: 500, style: "normal" },
    ],
  });
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(file);
}

function readDir(dir) {
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".md")) : [];
}

const monthYear = (iso) =>
  new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

mkdirSync(OUT_DIR, { recursive: true });
let made = 0;

for (const file of readDir("site/notes")) {
  const slug = basename(file, ".md");
  const { data, body } = frontmatter(readFileSync(join("site/notes", file), "utf8"));
  await render(
    card({
      kicker: data.title ? `Note · ${data.title}` : "Note",
      headline: truncate(plain(body), 240),
      footnote: monthYear(data.date),
    }),
    join(OUT_DIR, `${slug}.png`)
  );
  made++;
}

// A post with no picture of its own gets a card built from its title, so a
// shared link never falls back to the site-wide card. Anything with `og`,
// `cover` or `thumb` already has a real image and is left alone.
const firstCategory = (raw) =>
  (raw || "").replace(/[[\]"']/g, "").split(",")[0].trim();

for (const file of readDir("site/posts")) {
  const { data } = frontmatter(readFileSync(join("site/posts", file), "utf8"));
  if (data.og || data.cover || data.thumb) continue;

  const slug = firstCategory(data.categories);
  const label = categories.CATEGORY_LABELS[slug] || slug;
  await render(
    card({
      kicker: data.format === "letter" ? "Open letter" : label,
      headline: data.seoTitle || data.title || "",
      sub: truncate(data.description || "", 190) || undefined,
      footnote: monthYear(data.date),
    }),
    join(OUT_DIR, `${basename(file, ".md")}.png`)
  );
  made++;
}

// One card for the reading page, built from the same books.json the page reads.
const books = JSON.parse(readFileSync("site/_data/books.json", "utf8"));
const { data: readingData } = frontmatter(readFileSync("site/reading.njk", "utf8"));
await render(
  shelfCard({
    headline: readingData.lead || "Not a recommendation list. Just what is on the shelf.",
    // Seven fills the frame; the rest would be cut off anyway.
    covers: await Promise.all(books.slice(0, 7).map((b) => coverImage(join("public", b.cover)))),
  }),
  join(OUT_DIR, "reading.png")
);
made++;

// One card per model page, laid out like a repository card: the lab and the
// name, the description, a row of facts, the lab's tile, and its colour as a
// strip along the bottom. Same data as the page: site/_data/models.json.
const css = readFileSync("site/css/main.css", "utf8");
const labColours = Object.fromEntries([...css.matchAll(/\.lab-tile\[data-lab="([^"]+)"\] \{ background-color: (#[0-9a-f]{6})/g)].map((match) => [match[1], match[2]]));
const labSlug = (lab) => String(lab).replace(/\(.*\)/, "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const labInitials = (lab) => {
  const words = String(lab).replace(/\(.*\)/, "").trim().split(/[\s.]+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
};
// Same rounding as the "usd" filter in eleventy.config.js, so the card matches the page.
const usd = (value) => (value == null ? "–" : value === 0 ? "$0" : value < 0.1 ? "$" + +value.toPrecision(2) : "$" + (value < 1 || value % 1 ? value.toFixed(2) : String(value)));
const tokens = (value) => (!value ? "–" : value >= 1e6 ? `${Math.round(value / 1e5) / 10}M` : `${Math.round(value / 1e3)}K`);
const modelData = JSON.parse(readFileSync("site/_data/models.json", "utf8"));
const benchName = Object.fromEntries(modelData.benchmarks.map((bench) => [bench.key, bench.name]));
const logoCache = new Map();
function labLogo(labId) {
  if (logoCache.has(labId)) return logoCache.get(labId);
  const file = join("public/images/labs", `${labId}.svg`);
  const uri = existsSync(file)
    ? `data:image/svg+xml;base64,${Buffer.from(readFileSync(file, "utf8").replace(/currentColor/g, "#ffffff")).toString("base64")}`
    : null;
  logoCache.set(labId, uri);
  return uri;
}

function stat(value, label) {
  return {
    type: "div",
    props: {
      style: { display: "flex", flexDirection: "column", marginRight: 64 },
      children: [
        text(value, { fontSize: 40, color: INK, lineHeight: 1.1 }),
        text(label, { fontSize: 22, color: MUTED, marginTop: 8 }),
      ],
    },
  };
}

function modelCard(model) {
  const colour = labColours[labSlug(model.lab)] || ACCENT;
  const logo = labLogo(model.labId);
  const best = Object.entries(model.scores || {}).sort(([, a], [, b]) => a.rank / a.of - b.rank / b.of)[0];
  const stats = [
    stat(`${usd(model.input)} / ${usd(model.out)}`, "per million tokens, in / out"),
    stat(tokens(model.context), "context"),
  ];
  if (best) stats.push(stat(`#${best[1].rank} of ${best[1].of}`, `on ${benchName[best[0]] || best[0]}`));
  else if (model.released) stats.push(stat(monthYear(model.released), "released"));
  const nameSize = model.name.length > 28 ? 58 : model.name.length > 20 ? 68 : 78;
  return {
    type: "div",
    props: {
      style: { width: "100%", height: "100%", display: "flex", flexDirection: "column", backgroundColor: "#ffffff", fontFamily: "Inter" },
      children: [
        row(
          [
            {
              type: "div",
              props: {
                style: { display: "flex", flexDirection: "column", flexGrow: 1, maxWidth: 820 },
                children: [
                  text(`${model.lab} /`, { fontSize: 40, color: MUTED }),
                  text(model.name, { fontSize: nameSize, color: INK, lineHeight: 1.1, marginTop: 6, letterSpacing: -1 }),
                  ...(model.description ? [text(truncate(model.description, 110), { fontSize: 28, lineHeight: 1.4, color: MUTED, marginTop: 24 })] : []),
                ],
              },
            },
            {
              type: "div",
              props: {
                style: { display: "flex", alignItems: "center", justifyContent: "center", width: 168, height: 168, borderRadius: 32, backgroundColor: colour, flexShrink: 0 },
                children: logo
                  ? [{ type: "img", props: { src: logo, width: 100, height: 100 } }]
                  : [text(labInitials(model.lab), { fontSize: 64, color: "#ffffff" })],
              },
            },
          ],
          { padding: "76px 84px 0", justifyContent: "space-between", alignItems: "flex-start", flexGrow: 1 }
        ),
        row(stats, { padding: "0 84px 52px", alignItems: "flex-end" }),
        row(
          [
            text("aymen.co/experiments/models", { fontSize: 22, color: MUTED }),
            text(model.open ? "Open weights" : "", { fontSize: 22, color: MUTED }),
          ],
          { padding: "0 84px 26px", justifyContent: "space-between" }
        ),
        row([], { height: 18, backgroundColor: colour, flexShrink: 0 }),
      ],
    },
  };
}

for (const model of modelData.models) {
  const file = join(OUT_DIR, "models", `${model.id}.png`);
  mkdirSync(join(file, ".."), { recursive: true });
  await render(modelCard(model), file);
  made++;
}

console.log(`✓ ${made} share cards written to ${OUT_DIR}`);
