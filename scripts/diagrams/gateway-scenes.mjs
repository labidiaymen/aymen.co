// One animated scene per slide of the lesson "What is an LLM gateway".
//   node scripts/diagrams/gateway-scenes.mjs > scenes.html
//   node scripts/diagrams/gateway-scenes.mjs --ar > scenes-ar.html   (Arabic labels)
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or
// "sd" (draw the stroke) with a --d delay, and play when the lesson script marks
// the scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261218;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const j = (n = 2) => (rnd() - 0.5) * n * 2;
const r1 = (n) => Math.round(n * 10) / 10;
const W = 400, H = 240;

function boxPath(x, y, w, h) {
  const o = () => j(1.6);
  return [
    `M${r1(x + o())},${r1(y + o())}`,
    `C${r1(x + w * 0.4 + o())},${r1(y + o())} ${r1(x + w * 0.7 + o())},${r1(y + o())} ${r1(x + w + o())},${r1(y + o())}`,
    `C${r1(x + w + o())},${r1(y + h * 0.45 + o())} ${r1(x + w + o())},${r1(y + h * 0.7 + o())} ${r1(x + w + o())},${r1(y + h + o())}`,
    `C${r1(x + w * 0.6 + o())},${r1(y + h + o())} ${r1(x + w * 0.3 + o())},${r1(y + h + o())} ${r1(x + o())},${r1(y + h + o())}`,
    `C${r1(x + o())},${r1(y + h * 0.6 + o())} ${r1(x + o())},${r1(y + h * 0.3 + o())} ${r1(x + o())},${r1(y - 1.5 + o())}`,
  ].join(" ");
}
const box = (x, y, w, h, cls = "") =>
  `<path class="dg-box ${cls}" d="${boxPath(x, y, w, h)}"/><path class="dg-box dg-box2 ${cls}" d="${boxPath(x, y, w, h)}"/>`;
// The Arabic page reuses the drawings with its own labels. The scenes are laid
// out left to right (.ls-scene is direction: ltr), so a label that mixes Arabic
// and Latin is wrapped in a right-to-left isolate to keep its word order.
const AR = process.argv.includes("--ar") ? {"gateway": "البوابة", "cache": "التخزين المؤقت", "fallbacks": ["البدائل", "الاحتياطية"], "app": "تطبيق", "provider": "مزوّد", "one format": "صيغة واحدة", "the right provider": "المزوّد المناسب", "provider keys": ["مفاتيح", "المزوّد"], "team key": "مفتاح الفريق", "team": "الفريق", "budget": "الميزانية", "team A": "الفريق أ", "team B": "الفريق ب", "team C": "الفريق ج", "spend log": "سجل الإنفاق", "per key": "لكل مفتاح", "per user": "لكل مستخدم", "per team": "لكل فريق", "model A": "نموذج أ", "fails": "يفشل", "model B": "نموذج ب", "same model": "النموذج نفسه", "on OpenAI": "&#x2067;على OpenAI&#x2069;", "on Azure": "&#x2067;على Azure&#x2069;", "request": "طلب", "model": "النموذج", "stored": "يُخزَّن", "same again": "الطلب نفسه", "agent": "الوكيل", "seen": "تُرى", "capped": "تُقيَّد", "switched": "تُحوَّل", "the gateway": "البوابة", "Keys": "المفاتيح", "budgets": "الميزانيات", "Routing": "التوجيه", "another one": "مثال آخر"} : {};
const tx = (x, y, s, cls = "dg-label", a = "middle") => (s = AR[s] ?? s, `<text class="${cls}" x="${x}" y="${y}" text-anchor="${a}">${s}</text>`);
function head(x, y, dx, dy, cls = "dg-line") {
  const len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, s = 7, w = 5;
  const bx = x - ux * s, by = y - uy * s;
  return `<path class="${cls}" d="M${r1(bx - uy * w)},${r1(by + ux * w)} L${x},${y} L${r1(bx + uy * w)},${r1(by - ux * w)}"/>`;
}
const arrow = (x1, y1, x2, y2, cls = "dg-line") =>
  `<path class="${cls} sd" pathLength="1" d="M${x1},${y1} Q${r1((x1 + x2) / 2 + j(1.5))},${r1((y1 + y2) / 2 + j(1.5))} ${x2},${y2}"/>` +
  head(x2, y2, x2 - x1, y2 - y1, cls);
const line = (x1, y1, x2, y2, cls = "dg-line") =>
  `<path class="${cls} sd" pathLength="1" d="M${x1},${y1} Q${r1((x1 + x2) / 2 + j(1))},${r1((y1 + y2) / 2 + j(1))} ${x2},${y2}"/>`;
const at = (d, inner, cls = "sa") => `<g class="${cls}" style="--d:${d}s">${inner}</g>`;
const dots = (cx, cy, gap = 16) =>
  `<circle class="ls-dot ls-wait" cx="${cx - gap}" cy="${cy}" r="3.5"/>` +
  `<circle class="ls-dot ls-wait" cx="${cx}" cy="${cy}" r="3.5" style="animation-delay:.2s"/>` +
  `<circle class="ls-dot ls-wait" cx="${cx + gap}" cy="${cy}" r="3.5" style="animation-delay:.4s"/>`;
// A token: a small box with its text.
const tok = (x, y, w, s, cls = "", tcls = "dg-label") => box(x, y, w, 30, cls) + tx(x + w / 2, y + 20, s, tcls);

const scenes = [];

const cross = (x, y, s, cls = "dg-line dg-fail") =>
  `<path class="${cls} sd" pathLength="1" d="M${x - s},${y - s} L${x + s},${y + s}"/><path class="${cls} sd" pathLength="1" d="M${x + s},${y - s} L${x - s},${y + s}"/>`;
const check = (x, y, cls = "dg-line dg-human") => `<path class="${cls} sd" pathLength="1" d="M${x},${y} l4,4 l8,-9"/>`;
const apps = (d = 0) => at(d, [40, 104, 168].map((y) => box(14, y, 70, 34) + tx(49, y + 22, "app")).join(""));
const provs = (d = 0, x = 306) => at(d, [40, 104, 168].map((y, i) => box(x, y, 80, 34) + tx(x + 40, y + 22, "provider", "dg-sub")).join(""));
const gw = (d = 0, cls = "dg-human") => at(d, box(156, 74, 88, 98, cls) + tx(200, 118, "gateway", cls ? "dg-label dg-human-text" : "dg-label"));

// 0. Many providers: every app wires every provider.
{
  let wires = "";
  [57, 121, 185].forEach((ya, i) => [57, 121, 185].forEach((yp, k) => {
    wires += at(0.8 + (i * 3 + k) * 0.08, line(88, ya, 302, yp, "dg-line dg-ghost"));
  }));
  scenes.push(apps(0) + provs(0.3) + wires);
}

// 1. One endpoint: apps call the gateway, the gateway calls the provider.
scenes.push(
  apps(0) + provs(0.2) + gw(0.5) +
  at(1.0, arrow(88, 57, 150, 100) + arrow(88, 121, 150, 121) + arrow(88, 185, 150, 142)) +
  at(1.6, arrow(250, 100, 300, 57) + arrow(250, 121, 300, 121, "dg-line dg-ghost") + arrow(250, 142, 300, 185, "dg-line dg-ghost")) +
  at(2.2, tx(118, 230, "one format", "dg-sub") + tx(276, 230, "the right provider", "dg-sub"))
);

// 2. Virtual keys: the provider keys stay inside, each team gets its own key.
scenes.push(
  at(0, box(140, 50, 124, 140, "dg-human") + tx(202, 70, "gateway", "dg-label dg-human-text")) +
  at(0.4, box(156, 120, 92, 50, "dg-runtime") + (AR["provider keys"] ?? ["provider", "keys"]).map((s, i) => tx(202, 142 + i * 16, s, "dg-sub")).join("")) +
  at(1.0, box(14, 50, 90, 34) + (AR.gateway ? tx(59, 64, "مفتاح", "dg-sub") + tx(59, 79, "الفريق", "dg-sub") : tx(59, 72, "team key", "dg-sub")) + arrow(108, 67, 136, 90)) +
  at(1.3, box(14, 104, 90, 34) + (AR.gateway ? tx(59, 118, "مفتاح", "dg-sub") + tx(59, 133, "الفريق", "dg-sub") : tx(59, 126, "team key", "dg-sub")) + arrow(108, 121, 136, 121)) +
  at(1.6, box(14, 158, 90, 34) + (AR.gateway ? tx(59, 172, "مفتاح", "dg-sub") + tx(59, 187, "الفريق", "dg-sub") : tx(59, 180, "team key", "dg-sub")) + arrow(108, 175, 136, 150)) +
  at(2.2, arrow(268, 120, 300, 120) + box(304, 102, 84, 36) + tx(346, 125, "provider", "dg-sub"))
);

// 3. Budgets: once the budget is spent, the next request stops at the gateway.
scenes.push(
  at(0, box(14, 98, 80, 40) + tx(54, 123, "team")) +
  gw(0.2) +
  at(0.4, box(306, 98, 80, 40, "dg-ghost") + tx(346, 123, "provider", "dg-sub")) +
  at(0.6, box(170, 186, 60, 16) + tx(200, 222, "budget", "dg-sub")) +
  at(1.0, box(172, 188, 18, 12, "dg-human")) + at(1.4, box(190, 188, 18, 12, "dg-human")) + at(1.8, box(208, 188, 20, 12, "dg-human")) +
  at(0.9, arrow(98, 108, 150, 108)) + at(1.3, arrow(98, 120, 150, 120)) +
  at(2.3, arrow(98, 132, 150, 132, "dg-line dg-fail") + cross(124, 132, 7))
);

// 4. Spend and logs: every request passes through, so every request is counted.
{
  let rows = "";
  ["team A", "team B", "team A", "team C"].forEach((t, i) => {
    rows += at(1.0 + i * 0.35, tx(238, 136 + i * 18, t, "dg-sub", "start") + line(296, 132 + i * 18, 296 + [50, 30, 64, 22][i], 132 + i * 18, "dg-line dg-human"));
  });
  scenes.push(
    at(0, box(14, 30, 70, 34) + tx(49, 52, "app")) +
    at(0.2, box(130, 22, 110, 50, "dg-human") + tx(185, 52, "gateway", "dg-label dg-human-text")) +
    at(0.4, box(306, 30, 80, 34) + tx(346, 52, "provider", "dg-sub")) +
    at(0.5, arrow(88, 47, 126, 47) + arrow(244, 47, 302, 47)) +
    at(0.7, arrow(185, 78, 185, 92) + box(224, 96, 162, 112) + tx(305, 114, "spend log", "dg-sub")) +
    rows +
    at(2.6, tx(120, 160, "per key", "dg-sub") + tx(120, 178, "per user", "dg-sub") + tx(120, 196, "per team", "dg-sub"))
  );
}

// 5. Fallbacks: the first model fails, the gateway sends the call to a backup.
scenes.push(
  at(0, box(14, 98, 70, 40) + tx(49, 123, "app")) +
  at(0.2, arrow(88, 118, 132, 118)) + gw(0.3) +
  at(0.8, arrow(250, 100, 296, 66) + box(300, 44, 86, 40) + tx(343, 69, "model A")) +
  at(1.4, box(300, 44, 86, 40, "dg-fail") + tx(343, 100, "fails", "dg-sub dg-fail-text")) +
  at(2.0, arrow(250, 140, 296, 172, "dg-line dg-human") + box(300, 152, 86, 40, "dg-human") + tx(343, 177, "model B", "dg-label dg-human-text")) +
  at(2.6, check(330, 202))
);

// 6. Load balancing: one model, several deployments, requests spread across them.
{
  const ys = [36, 102, 168];
  let dep = "";
  ["on OpenAI", "on Azure", "on OpenAI"].forEach((s, i) => {
    dep += at(0.5 + i * 0.15, box(290, ys[i], 98, 40) + tx(339, ys[i] + 18, "same model", "dg-sub") + tx(339, ys[i] + 33, s, "dg-sub"));
  });
  scenes.push(
    at(0, box(14, 98, 70, 40) + tx(49, 123, "app")) +
    at(0.2, arrow(88, 118, 132, 118)) + gw(0.3) + dep +
    at(1.2, arrow(250, 96, 284, 60, "dg-line dg-human")) +
    at(1.6, arrow(250, 122, 284, 122, "dg-line dg-human")) +
    at(2.0, arrow(250, 148, 284, 184, "dg-line dg-human"))
  );
}

// 7. Caching: the same request twice, the second answered from the cache.
scenes.push(
  at(0, box(14, 40, 92, 34) + tx(60, 62, "request", "dg-sub")) +
  at(0.2, box(140, 30, 120, 170, "dg-human") + tx(200, 188, "gateway", "dg-label dg-human-text")) +
  at(0.4, box(156, 112, 88, 40) + (AR.gateway ? tx(200, 129, "التخزين", "dg-sub") + tx(200, 144, "المؤقت", "dg-sub") : tx(200, 137, "cache", "dg-sub"))) +
  at(0.6, box(304, 40, 82, 34) + tx(345, 62, "model")) +
  at(0.8, arrow(110, 57, 300, 57)) +
  at(1.3, arrow(300, 68, 246, 120) + tx(300, 100, "stored", "dg-sub", "start")) +
  at(2.0, box(14, 150, 92, 34, "dg-human") + tx(60, 172, "same again", "dg-sub dg-human-text")) +
  at(2.4, arrow(110, 160, 152, 140, "dg-line dg-human")) +
  at(2.8, arrow(152, 146, 110, 176, "dg-line dg-human"))
);

// 8. Agents: many calls, one place to see them, cap them and switch them.
{
  let calls = "";
  for (let i = 0; i < 5; i++) calls += at(0.5 + i * 0.2, arrow(100, 70 + i * 22, 150, 70 + i * 22, "dg-line"));
  scenes.push(
    at(0, box(14, 80, 80, 70, "dg-runtime") + tx(54, 120, "agent")) + calls +
    gw(0.3) +
    at(1.8, tx(262, 92, "seen", "dg-label", "start")) +
    at(2.2, tx(262, 124, "capped", "dg-label", "start")) +
    at(2.6, tx(262, 156, "switched", "dg-label", "start"))
  );
}

// 9. Read further.
{
  const paper = (x, name, sub, d) => at(d,
    box(x, 50, 90, 118) + `<path class="dg-line" d="M${x + 70},50 L${x + 90},70"/>` +
    line(x + 12, 118, x + 74, 118, "dg-line dg-ghost") + line(x + 12, 134, x + 64, 134, "dg-line dg-ghost") +
    line(x + 12, 150, x + 70, 150, "dg-line dg-ghost") +
    // A sub-label the Arabic map splits over two lines comes as an array.
    (Array.isArray(AR[sub]) ? tx(x + 45, 82, name) + AR[sub].map((t, i) => tx(x + 45, 98 + i * 14, t, "dg-sub")).join("")
      : tx(x + 45, 86, name) + tx(x + 45, 104, sub, "dg-sub")));
  scenes.push(
    paper(6, "LiteLLM", "the gateway", 0) +
    paper(104, "Keys", "budgets", 0.25) +
    paper(202, "Routing", "fallbacks", 0.5) +
    paper(300, "Cloudflare", "another one", 0.75)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
