// One animated scene per slide of the explainer "How tool calling works".
//   node scripts/diagrams/tool-calling-scenes.mjs > scenes.html
//   node scripts/diagrams/tool-calling-scenes.mjs --ar > scenes-ar.html   (Arabic labels, once a translation exists)
//
// Shared grammar across the course scenes: parts carry class "sa" (fade in) or
// "sd" (draw the stroke) with a --d delay, and play when the lesson script marks
// the scene "is-on". Seeded, so re-running prints byte-identical output.
let seed = 20261213;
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
// The Arabic page, once written, reuses the drawings with its own labels. Tool
// names, JSON and field names stay in English. Fill the map when translating.
const AR = process.argv.includes("--ar") ? {"text": "نص", "model": "النموذج", "database": "قاعدة بيانات", "shell": "الطرفية", "request": "الطلب", "messages": "الرسائل", "tools": "الأدوات", "name": "الاسم", "description": "الوصف", "input schema": "مخطط المدخلات", "program": "البرنامج", "clear sky": "سماء صافية", "tool call": "استدعاء أداة", "result": "النتيجة", "answer": "الإجابة", "no more calls": "لا استدعاءات أخرى", "fails": "تفشل", "service not available": "الخدمة غير متاحة", "the model reads it and adapts": "يقرؤها النموذج ويغيّر طريقته", "with strict: true": "&#x2067;مع strict: true&#x2069;", "sent with": "تُرسل مع", "every request": "كل طلب", "context": "السياق", "tool definitions": "تعريفات الأدوات", "instructions": "التعليمات", "task": "المهمة"} : {};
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
// A box with a label, and an optional second line under it.
const node = (x, y, w, h, s, sub = "", cls = "", tcls = "dg-label") =>
  box(x, y, w, h, cls) +
  (sub ? tx(x + w / 2, y + h / 2 - 2, s, tcls) + tx(x + w / 2, y + h / 2 + 13, sub, "dg-sub") : tx(x + w / 2, y + h / 2 + 5, s, tcls));
const H_ = "dg-label dg-human-text";
const ghosts = (x, y, w, n, step = 12) => {
  let s = "";
  for (let i = 0; i < n; i++) s += line(x, y + i * step, x + w - ((i * 37) % 5) * 8, y + i * step, "dg-line dg-ghost");
  return s;
};

const Q = (s) => s.replace(/"/g, "&quot;");

// 0. A model only writes text: it cannot reach a database or a shell itself.
scenes.push(
  at(0, node(14, 40, 80, 44, "text")) +
  at(0.3, arrow(98, 62, 138, 62) + node(142, 34, 116, 56, "model")) +
  at(0.7, arrow(262, 62, 302, 62) + node(306, 40, 80, 44, "text")) +
  at(1.2, node(40, 164, 120, 44, "database", "", "dg-ghost") + node(240, 164, 120, 44, "shell", "", "dg-ghost")) +
  at(1.6, line(170, 96, 110, 158, "dg-line dg-ghost") + line(230, 96, 290, 158, "dg-line dg-ghost")) +
  at(2.0, cross(140, 127, 8) + cross(260, 127, 8))
);

// 1. The request carries the tools: a name, a description and an input schema each.
scenes.push(
  at(0, box(14, 24, 200, 196) + tx(114, 236, "request", "dg-sub")) +
  at(0.3, node(28, 38, 172, 34, "messages", "", "", "dg-sub")) +
  at(0.6, tx(28, 98, "tools", "dg-sub", "start")) +
  at(0.8, node(28, 106, 172, 30, "get_weather", "", "dg-human", "dg-sub dg-human-text")) +
  at(1.0, node(28, 144, 172, 30, "search_docs", "", "", "dg-sub")) +
  at(1.2, node(28, 182, 172, 30, "send_email", "", "", "dg-sub")) +
  at(1.7, arrow(204, 121, 236, 104, "dg-line dg-human") + box(240, 40, 146, 140, "dg-human")) +
  at(2.0, tx(252, 66, "name", "dg-sub", "start") + tx(252, 94, "description", "dg-sub", "start") +
    tx(252, 122, "input schema", "dg-sub", "start") + tx(262, 146, "location:", "dg-sub", "start") + tx(262, 164, "string", "dg-sub", "start"))
);

// 2. The model writes a structured call in place of an answer.
scenes.push(
  at(0, node(14, 90, 96, 56, "model")) +
  at(0.4, arrow(114, 118, 150, 118) + box(154, 36, 232, 168, "dg-human")) +
  at(0.8, tx(168, 64, "tool_use", H_, "start")) +
  at(1.1, tx(168, 96, "name: get_weather", "dg-sub", "start")) +
  at(1.4, tx(168, 122, "input:", "dg-sub", "start") + tx(184, 144, Q('{"location": "Tunis"}'), "dg-sub", "start")) +
  at(1.9, tx(168, 184, "stop_reason: tool_use", "dg-sub", "start"))
);

// 3. The program runs the tool and sends the result back as a message.
scenes.push(
  at(0, node(14, 30, 96, 50, "model")) +
  at(0.3, arrow(114, 55, 140, 55) + node(144, 30, 104, 50, "program")) +
  at(0.7, arrow(252, 55, 272, 55) + node(276, 30, 110, 50, "get_weather", "", "", "dg-sub")) +
  at(1.2, arrow(331, 84, 331, 140) + node(276, 144, 110, 44, "clear sky", "", "", "dg-sub")) +
  at(1.6, arrow(272, 166, 252, 166) + node(124, 144, 124, 44, "tool_result", "", "dg-human", "dg-sub dg-human-text")) +
  at(2.1, arrow(130, 158, 72, 86, "dg-line dg-human"))
);

// 4. The loop: call, run, result, until the model answers with no call.
scenes.push(
  at(0, node(30, 30, 110, 50, "model")) +
  at(0.4, arrow(144, 55, 246, 55) + node(250, 30, 120, 50, "tool call", "", "", "dg-sub")) +
  at(0.8, arrow(310, 84, 310, 146) + node(250, 150, 120, 50, "program")) +
  at(1.2, arrow(246, 175, 144, 175) + node(30, 150, 110, 50, "result")) +
  at(1.6, arrow(85, 146, 85, 84)) +
  at(2.2, arrow(142, 82, 160, 96, "dg-line dg-human") + node(164, 94, 76, 34, "answer", "", "dg-human", "dg-sub dg-human-text") +
    tx(202, 145, "no more calls", "dg-sub"))
);

// 5. Several calls in one response, each result names the call it answers.
scenes.push(
  at(0, node(14, 96, 86, 50, "model")) +
  at(0.4, arrow(104, 110, 126, 70) + node(130, 40, 126, 50, "get_weather", "toolu_01", "", "dg-sub")) +
  at(0.6, arrow(104, 132, 126, 172) + node(130, 150, 126, 50, "get_time", "toolu_02", "", "dg-sub")) +
  at(1.2, arrow(260, 65, 286, 65, "dg-line dg-human") + node(290, 40, 96, 50, "result", "toolu_01", "dg-human", H_)) +
  at(1.5, arrow(260, 175, 286, 175, "dg-line dg-human") + node(290, 150, 96, 50, "result", "toolu_02", "dg-human", H_))
);

// 6. A failure goes back as a result marked as an error, and the model adapts.
scenes.push(
  at(0, node(14, 30, 96, 50, "model")) +
  at(0.3, arrow(114, 55, 146, 55) + node(150, 30, 120, 50, "get_weather", "", "dg-fail", "dg-sub dg-fail-text")) +
  at(0.8, cross(296, 55, 8) + tx(312, 60, "fails", "dg-sub", "start")) +
  at(1.2, arrow(210, 84, 210, 130) + box(150, 134, 236, 72, "dg-human")) +
  at(1.5, tx(162, 158, "tool_result", "dg-sub dg-human-text", "start") + tx(162, 178, "is_error: true", "dg-sub", "start") +
    tx(162, 196, "service not available", "dg-sub", "start")) +
  at(2.0, arrow(146, 152, 62, 86, "dg-line dg-human") + tx(14, 228, "the model reads it and adapts", "dg-sub", "start"))
);

// 7. The schema shapes the arguments. Strict mode makes the call match it.
scenes.push(
  at(0, box(10, 50, 170, 110) + tx(22, 76, "input schema", "dg-sub", "start") + tx(22, 106, "passengers: integer", "dg-sub", "start") +
    tx(22, 130, "required", "dg-sub", "start")) +
  at(0.6, arrow(184, 90, 200, 76) + box(204, 50, 186, 44) + tx(214, 77, Q('{"passengers": "2"}'), "dg-sub", "start") + cross(374, 72, 7)) +
  at(1.2, arrow(184, 120, 200, 134, "dg-line dg-human") + box(204, 116, 186, 44, "dg-human") + tx(214, 143, Q('{"passengers": 2}'), "dg-sub dg-human-text", "start") + check(364, 136)) +
  at(1.6, tx(214, 184, "with strict: true", "dg-sub", "start"))
);

// 8. The tool definitions go into the context with every request.
{
  let out = "";
  ["get_weather", "search_docs", "send_email"].forEach((t, i) => {
    out += at(i * 0.2, node(14, 40 + i * 44, 150, 34, t, "", "", "dg-sub"));
  });
  out += at(0.7, tx(89, 194, "sent with", "dg-sub") + tx(89, 210, "every request", "dg-sub"));
  out += at(1.0, arrow(168, 101, 208, 150));
  out += at(0.1, `<path class="dg-line" d="M214,22 L214,214 L376,214 L376,22"/>` + tx(295, 236, "context", "dg-sub"));
  ["tool definitions", "tool definitions", "tool definitions", "instructions", "task"].forEach((p, i) => {
    const y = 184 - i * 30;
    out += at(1.2 + i * 0.3, box(222, y, 146, 24, i < 3 ? "dg-human" : "") + tx(295, y + 16, p, i < 3 ? "dg-sub dg-human-text" : "dg-sub"));
  });
  scenes.push(out);
}

// 9. Read further.
{
  const paper = (x, name, sub, d) => at(d,
    box(x, 50, 76, 118) + `<path class="dg-line" d="M${x + 60},50 L${x + 76},66"/>` +
    line(x + 10, 118, x + 64, 118, "dg-line dg-ghost") + line(x + 10, 134, x + 52, 134, "dg-line dg-ghost") +
    line(x + 10, 150, x + 58, 150, "dg-line dg-ghost") +
    // Link titles stay in English on both pages, so they skip the Arabic map.
    [name, sub].map((s, i) => `<text class="dg-sub" x="${x + 38}" y="${86 + i * 18}" text-anchor="middle">${s}</text>`).join(""));
  scenes.push(
    paper(5, "How tool", "use works", 0) +
    paper(84, "Define", "tools", 0.15) +
    paper(163, "Handle", "tool calls", 0.3) +
    paper(242, "Strict", "tool use", 0.45) +
    paper(321, "Function", "calling", 0.6)
  );
}

console.log(scenes.map((s, i) =>
  `<svg class="ls-scene" data-scene="${i}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`
).join("\n"));
