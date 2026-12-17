// The share image of each Arabic explainer is a screenshot of its own first
// slide, made by scripts/course-cards.mjs: public/images/explain/ar-<name>.png,
// and ar-index.png for /ar/explain/.
const fileName = (data) => data.page.inputPath.split("/").pop().replace(/\.njk$/, "");

module.exports = {
  eleventyComputed: {
    ogCard: (data) =>
      data.og || data.cover || data.thumb ? undefined : `/images/explain/ar-${fileName(data)}.png`,
  },
};
