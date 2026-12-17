// The share-card fonts have no Arabic letters, so an Arabic explainer shares
// the English card of its translation (`translation:` names the other side).
// /explain/rag/ -> /og/explain-rag.png, /explain/ -> /og/explain.png.
const cardFor = (url) => {
  const match = (url || "").match(/^\/explain\/(?:([^/]+)\/)?$/);
  if (!match) return undefined;
  return match[1] ? `/og/explain-${match[1]}.png` : "/og/explain.png";
};

module.exports = {
  eleventyComputed: {
    ogCard: (data) =>
      data.og || data.cover || data.thumb ? undefined : cardFor(data.translation && data.translation.url),
  },
};
