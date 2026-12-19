// One animated scene per slide of the explainer "How agent identity works".
//   node scripts/diagrams/agent-identity-scenes.mjs > scenes.html
//
// Same grammar as the other course scenes: parts carry class "sa" (fade in) or
// "sd" (draw the stroke) with a --d delay, and play when the lesson script marks
// the scene "is-on". Seeded, so re-running prints byte-identical output.
// The Arabic page reuses the drawings with its own labels. The scenes are laid
// out left to right, so a label that mixes Arabic and Latin is wrapped in a
// right-to-left isolate to keep its word order.
let seed = 20261216;
const AR = process.argv.includes("--ar") ? {"agent": "الوكيل", "Alice's login": "&#x2067;دخول Alice&#x2069;", "log": "السجل", "delegates": "يفوّض", "issued": "الإصدار", "expired": "الانتهاء", "valid": "صالح", "a stolen token": "&#x2067;الـ token المسروق&#x2069;", "stops working": "يتوقّف عن العمل", "auth server": "خادم التخويل", "issues": "يُصدر", "MCP client": "&#x2067;عميل MCP&#x2069;", "token for it": "&#x2067;token له&#x2069;", "MCP server": "&#x2067;خادم MCP&#x2069;", "its own token": "&#x2067;token خاص به&#x2069;", "not the same token": "&#x2067;لا الـ token نفسه&#x2069;", "email": "بريد", "hidden": "تعليمة", "instruction": "مخفية", "inbox": "صندوق الوارد", "read": "قراءة", "attacker": "المهاجم", "send": "إرسال", "read-only scope": "نطاق للقراءة فقط", "for": "لحساب", "action": "الإجراء", "read file": "قراءة ملف", "send: denied": "إرسال: مرفوض", "off": "متوقّف", "signed in": "مسجّل الدخول", "every entry names the agent": "كل سطر يذكر الوكيل", "and the user it acted for": "والمستخدم الذي عمل لحسابه", "standard": "معيار", "spec": "مواصفة", "draft": "مسودة"} : {};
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
const cross = (x, y, s, cls = "dg-line dg-fail") =>
  `<path class="${cls} sd" pathLength="1" d="M${x - s},${y - s} L${x + s},${y + s}"/><path class="${cls} sd" pathLength="1" d="M${x + s},${y - s} L${x - s},${y + s}"/>`;
const check = (x, y, cls = "dg-line dg-human") => `<path class="${cls} sd" pathLength="1" d="M${x},${y} l4,4 l8,-9"/>`;
// A box with a label, and an optional second line under it.
const node = (x, y, w, h, s, sub = "", cls = "", tcls = "dg-label") =>
  box(x, y, w, h, cls) +
  (sub ? tx(x + w / 2, y + h / 2 - 2, s, tcls) + tx(x + w / 2, y + h / 2 + 13, sub, "dg-sub") : tx(x + w / 2, y + h / 2 + 5, s, tcls));
const H_ = "dg-label dg-human-text";
const HS = "dg-sub dg-human-text";
// A page: a box with a folded corner and a few ghost lines of text.
const page = (x, y, w, h, n = 3, cls = "") =>
  box(x, y, w, h, cls) + `<path class="dg-line ${cls}" d="M${x + w - 12},${y} L${x + w},${y + 12}"/>` +
  Array.from({ length: n }, (_, i) => line(x + 8, y + 16 + i * 10, x + w - 10 - ((i * 7) % 3) * 6, y + 16 + i * 10, "dg-line dg-ghost")).join("");
// A dot in the vector space.
const dot = (x, y, cls = "dg-ghost") => `<circle class="dg-box ${cls}" cx="${x}" cy="${y}" r="3.5"/>`;
// A log: a box with a heading and a few lines of entries.
const log = (x, y, w, h, rows, title = "log") =>
  box(x, y, w, h) + tx(x + 10, y + 16, title, "dg-sub", "start") + line(x + 6, y + 22, x + w - 6, y + 22, "dg-line dg-ghost") +
  rows.map(([s, cls], i) => tx(x + 10, y + 40 + i * 18, s, cls || "dg-sub", "start")).join("");
// A short bar across an arrow: the call is stopped there.
const bar = (x, y, cls = "dg-line dg-human") => `<path class="${cls} sd" pathLength="1" style="stroke-width:3" d="M${x - 10},${y - 10} L${x + 10},${y + 10}"/>`;

const scenes = [];

// 0. A borrowed login: the person and the agent call with the same login, and the log sees one name.
scenes.push(
  at(0, node(14, 28, 86, 38, "Alice")) +
  at(0.2, node(14, 150, 86, 38, "agent")) +
  at(0.6, arrow(104, 48, 146, 98) + arrow(104, 168, 146, 120, "dg-line dg-human")) +
  at(0.9, node(150, 88, 116, 40, "Alice's login")) +
  at(1.3, arrow(270, 108, 296, 108) + node(300, 88, 86, 40, "API")) +
  at(1.8, log(282, 146, 104, 76, [["alice"], ["alice", HS]]))
);

// 1. An identity of its own: each has a badge, and the log tells them apart.
scenes.push(
  at(0, node(14, 22, 86, 38, "Alice") + box(26, 66, 62, 22) + tx(57, 81, "alice", "dg-sub")) +
  at(0.3, node(14, 140, 86, 38, "agent") + box(26, 184, 62, 22, "dg-human") + tx(57, 199, "agent-7", HS)) +
  at(0.8, arrow(104, 76, 296, 104) + arrow(104, 194, 296, 116, "dg-line dg-human")) +
  at(1.2, node(300, 88, 86, 40, "API")) +
  at(1.7, log(282, 146, 104, 76, [["alice"], ["agent-7", HS]]))
);

// 2. Acting for a user: the token names the user as subject and the agent as actor.
scenes.push(
  at(0, node(14, 26, 86, 38, "Alice")) +
  at(0.4, arrow(57, 68, 57, 138) + tx(66, 108, "delegates", "dg-sub", "start")) +
  at(0.7, node(14, 142, 86, 38, "agent")) +
  at(1.1, arrow(104, 160, 136, 150)) +
  at(1.3, box(140, 112, 130, 74) + tx(205, 132, "token", "dg-sub") +
    tx(152, 154, "sub: alice", "dg-sub", "start") + tx(152, 174, "act: agent-7", HS, "start")) +
  at(1.8, arrow(274, 150, 296, 150) + node(300, 130, 86, 40, "API"))
);

// 3. Small and short-lived: a narrow scope, and a token that expires.
scenes.push(
  at(0, box(14, 30, 172, 66, "dg-human") + tx(26, 52, "token", "dg-sub", "start") + tx(26, 76, "scope: files:read", HS, "start")) +
  at(0.5, box(214, 30, 172, 66, "dg-ghost") + tx(226, 52, "token", "dg-sub dg-ghost", "start") + tx(226, 76, "scope: everything", "dg-sub dg-ghost", "start")) +
  at(0.9, cross(300, 63, 18)) +
  at(1.3, line(30, 176, 210, 176) + line(30, 168, 30, 184) + line(150, 168, 150, 184) +
    tx(30, 204, "issued", "dg-sub") + tx(150, 204, "expired", "dg-sub")) +
  at(1.6, box(30, 150, 120, 16, "dg-human") + tx(90, 140, "valid", HS)) +
  at(2.0, tx(306, 172, "a stolen token", "dg-sub") + tx(306, 190, "stops working", "dg-sub"))
);

// 4. MCP: a token issued for the server, and the server's own token for the API behind it.
scenes.push(
  at(0, node(10, 18, 104, 40, "auth server")) +
  at(0.4, arrow(60, 62, 60, 116) + tx(52, 94, "issues", "dg-sub", "end")) +
  at(0.6, node(14, 120, 92, 44, "agent", "MCP client")) +
  at(1.0, arrow(110, 142, 150, 142) + tx(130, 110, "token for it", "dg-sub")) +
  at(1.2, node(154, 120, 92, 44, "MCP server")) +
  at(1.6, arrow(250, 136, 296, 136, "dg-line dg-human") + tx(273, 110, "its own token", HS)) +
  at(1.8, node(300, 120, 86, 44, "API")) +
  at(2.3, arrow(250, 156, 296, 156, "dg-line dg-fail") + cross(273, 156, 7) + tx(273, 192, "not the same token", "dg-sub"))
);

// 5. What goes wrong: a hidden instruction in an email makes the agent forward the inbox. A read-only scope stops it.
scenes.push(
  at(0, node(14, 30, 92, 40, "email") + tx(60, 92, "hidden", "dg-sub") + tx(60, 108, "instruction", "dg-sub")) +
  at(0.5, arrow(110, 52, 150, 108, "dg-line dg-fail")) +
  at(0.8, node(150, 110, 92, 44, "agent")) +
  at(1.2, arrow(246, 120, 290, 72) + node(294, 34, 92, 44, "inbox", "read")) +
  at(1.6, arrow(246, 144, 290, 184, "dg-line dg-fail") + node(294, 166, 92, 44, "attacker", "send")) +
  at(2.2, bar(268, 164) + tx(200, 214, "read-only scope", HS))
);

// 6. Who did what: the log names the agent and the user, and one agent can be switched off alone.
scenes.push(
  at(0, box(14, 28, 254, 120) + tx(24, 48, "agent", "dg-sub", "start") + tx(104, 48, "for", "dg-sub", "start") +
    tx(160, 48, "action", "dg-sub", "start") + line(20, 58, 262, 58, "dg-line dg-ghost")) +
  at(0.4, tx(24, 82, "agent-7", "dg-sub", "start") + tx(104, 82, "alice", "dg-sub", "start") + tx(160, 82, "read file", "dg-sub", "start")) +
  at(0.7, tx(24, 112, "agent-7", "dg-sub", "start") + tx(104, 112, "alice", "dg-sub", "start") + tx(160, 112, "send: denied", "dg-sub", "start")) +
  at(1.2, node(294, 28, 92, 44, "agent-7", "off", "dg-human", H_)) +
  at(1.6, node(294, 104, 92, 44, "Alice", "signed in")) +
  at(2.0, tx(140, 186, "every entry names the agent", "dg-sub") + tx(140, 204, "and the user it acted for", "dg-sub"))
);

// 7. Read further.
{
  const paper = (x, name, sub, d) => at(d,
    box(x, 50, 80, 118) + `<path class="dg-line" d="M${x + 64},50 L${x + 80},66"/>` +
    line(x + 10, 118, x + 68, 118, "dg-line dg-ghost") + line(x + 10, 134, x + 56, 134, "dg-line dg-ghost") +
    line(x + 10, 150, x + 62, 150, "dg-line dg-ghost") +
    tx(x + 40, 86, name, "dg-sub") + tx(x + 40, 104, sub, "dg-sub"));
  scenes.push(
    paper(14, "RFC 8693", "standard", 0) +
    paper(110, "MCP", "spec", 0.2) +
    paper(206, "OWASP", "LLM06", 0.4) +
    paper(302, "IETF", "draft", 0.6)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
