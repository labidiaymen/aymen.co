// The share image of each explainer is a screenshot of its first slide, made by
// scripts/course-cards.mjs and committed under public/images/explain/: <name>.png,
// and index.png for /explain/. Re-run that script after changing a first slide.
const fileName = (data) => data.page.inputPath.split("/").pop().replace(/\.njk$/, "");

module.exports = {
  eleventyComputed: {
    // Only for a page with no image of its own: `og`, `cover` and `thumb` all
    // win over it in base.njk.
    ogCard: (data) =>
      data.og || data.cover || data.thumb ? undefined : `/images/explain/${fileName(data)}.png`,
  },
};
