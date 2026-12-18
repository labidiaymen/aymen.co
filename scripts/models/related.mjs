// The two lists at the end of a model page: the same lab's other models,
// newest first, then other labs' models, closest on the Epoch index, or on
// price when the model has no index.
const price = (m) => Math.log((m.input ?? 0) + (m.out ?? 0) + 0.01);

export function relate(models) {
  for (const m of models) {
    const pool = models.filter((x) => x !== m);
    m.sameLab = pool
      .filter((x) => x.labId === m.labId)
      .sort((a, b) => String(b.released ?? "").localeCompare(String(a.released ?? "")))
      .slice(0, 4)
      .map((x) => x.id);
    const others = pool.filter((x) => x.labId !== m.labId);
    const near = m.eci
      ? others.filter((x) => x.eci).sort((a, b) => Math.abs(a.eci.v - m.eci.v) - Math.abs(b.eci.v - m.eci.v))
      : others.filter((x) => x.input != null && x.out != null).sort((a, b) => Math.abs(price(a) - price(m)) - Math.abs(price(b) - price(m)));
    m.similar = near.slice(0, 4).map((x) => x.id);
  }
}
