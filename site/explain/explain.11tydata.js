// Each explainer gets a share card built from its own title and description by
// scripts/og-images.mjs. The generator names cards by the same filename, and
// the two must agree: explain-<name>.png, and explain.png for the index.
const cardFor = (name) => (name === "index" ? "/og/explain.png" : `/og/explain-${name}.png`);
const fileName = (data) => data.page.inputPath.split("/").pop().replace(/\.njk$/, "");

module.exports = {
  eleventyComputed: {
    // Only for a page with no image of its own: `og`, `cover` and `thumb` all
    // win over it in base.njk.
    ogCard: (data) => (data.og || data.cover || data.thumb ? undefined : cardFor(fileName(data))),
  },
};
