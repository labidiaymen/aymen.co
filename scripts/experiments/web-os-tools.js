// Web OS: the tools and the desktop behind them
// =============================================
//
// A small desktop with three apps: Files, Notes and Calendar. Its state is
// plain data in memory. A language model never touches it. The model gets
// the user's request and the list of tools below, and answers with tool
// calls written as text. This module reads those calls, checks each one
// against the tool's schema, and runs only the ones that pass.
//
// Nothing here uses the page or the model, so the same code runs in the
// browser and in Node, for tests and for the recorded run.

/** Each tool: a name, what it does, and a JSON schema for its arguments. */
export const TOOLS = [
  {
    name: "open_app",
    description: "Open the files, notes or calendar app on the screen.",
    parameters: {
      type: "object",
      properties: { app: { type: "string", enum: ["files", "notes", "calendar"], description: "The app to open." } },
      required: ["app"],
    },
  },
  {
    name: "list_files",
    description: "List the names of the files. Use it when the user asks which files there are.",
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    name: "open_file",
    description: "Open a file and read its text. Use it before you answer anything about what a file says.",
    parameters: {
      type: "object",
      properties: { name: { type: "string", description: "The file name, for example notes.txt." } },
      required: ["name"],
    },
  },
  {
    name: "create_note",
    description: "Create a new note. Only when the user asks for a note.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "A short title for the note." },
        text: { type: "string", description: "The text of the note." },
      },
      required: ["title", "text"],
    },
  },
  {
    name: "add_event",
    description: "Add an event to the calendar. Only when the user asks to add or plan something.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "What the event is." },
        date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "The day, as YYYY-MM-DD." },
        time: { type: "string", pattern: "^\\d{2}:\\d{2}$", description: "The start time, as HH:MM in 24 hours." },
      },
      required: ["title", "date"],
    },
  },
  {
    name: "list_events",
    description: "List the events on the calendar, on one day or on every day. Use it when the user asks what is planned.",
    parameters: {
      type: "object",
      properties: { date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Only this day, as YYYY-MM-DD." } },
      required: [],
    },
  },
];

/** Tools that only read. After one of them the model gets its result and a second turn. */
export const READS = new Set(["list_files", "open_file", "list_events"]);

/** The tools in the shape the model's chat template expects. */
export const chatTools = () => TOOLS.map((t) => ({ type: "function", function: t }));

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  return isoDay(new Date(y, m - 1, d + n));
}
export const dayName = (iso) => { const [y, m, d] = iso.split("-").map(Number); return DAYS[new Date(y, m - 1, d).getDay()]; };

// One example per tool, in the form the model is asked to answer in. In my
// first tests without them, the model often wrote a call as plain JSON or
// picked the wrong tool. None of them is a request from the tests.
const examples = (today) => [
  ["Show me the files app.", "open_app", { app: "files" }],
  ["Which files are there?", "list_files", {}],
  ["What does ideas.txt say?", "open_file", { name: "ideas.txt" }],
  ["Write a note called Plants that says water them on Sunday.", "create_note", { title: "Plants", text: "water them on Sunday" }],
  ["Put yoga on 2027-01-04 at 18:00.", "add_event", { title: "Yoga", date: "2027-01-04", time: "18:00" }],
  ["Do I have anything tomorrow?", "list_events", { date: addDays(today, 1) }],
];

/** The system message: what the model is, the date, and how to answer. */
export function systemPrompt(today) {
  return [
    "You operate a small desktop with three apps: files, notes and calendar.",
    `Today is ${dayName(today)} ${today}. Tomorrow is ${dayName(addDays(today, 1))} ${addDays(today, 1)}.`,
    "The days after that are " + [2, 3, 4, 5, 6].map((n) => `${dayName(addDays(today, n))} ${addDays(today, n)}`).join(", ") + ".",
    "Do what the user asks by calling the tools. Call only the tools the request needs.",
    "Never make up the content of a file: open it first.",
    "Use the user's own words for titles and text.",
    "",
    "Examples of calls follow. They only show the form. None of them has happened.",
    ...examples(today).flatMap(([q, name, args]) => [`User: ${q}`, `<tool_call>\n${JSON.stringify({ name, arguments: args })}\n</tool_call>`]),
  ].join("\n");
}

// ---------------------------------------------------------------------------
// The desktop
// ---------------------------------------------------------------------------

/** A fresh desktop. The same every time, so a recorded run plays back the same. */
export function freshDesktop(today) {
  return {
    today,
    open: [],
    files: [
      { name: "shopping.txt", text: "Milk\nBread\nCoffee\nOranges" },
      { name: "trip.txt", text: "Train to the coast on Saturday at 09:10.\nBring a jacket." },
      { name: "ideas.txt", text: "A shelf for the hallway.\nLearn to bake bread." },
    ],
    notes: [{ title: "Welcome", text: "Notes made by the model appear here." }],
    events: [{ title: "Dentist", date: addDays(today, 3), time: "15:30" }],
    viewing: null,
  };
}

function openApp(s, app) {
  s.open = s.open.filter((a) => a !== app);
  s.open.push(app);
}

/** Runs a call that passed the schema. Returns {ok, result} or {ok: false, error}. */
export function run(s, name, args) {
  switch (name) {
    case "open_app":
      openApp(s, args.app);
      return { ok: true, result: `The ${args.app} app is open.` };
    case "list_files":
      openApp(s, "files");
      return { ok: true, result: s.files.map((f) => f.name) };
    case "open_file": {
      const f = s.files.find((x) => x.name.toLowerCase() === args.name.trim().toLowerCase());
      if (!f) return { ok: false, error: `There is no file named ${args.name}.` };
      openApp(s, "files");
      s.viewing = f.name;
      return { ok: true, result: f.text };
    }
    case "create_note":
      s.notes.push({ title: args.title, text: args.text, fresh: true });
      openApp(s, "notes");
      return { ok: true, result: `Note "${args.title}" created.` };
    case "add_event": {
      const e = { title: args.title, date: args.date, fresh: true };
      if (args.time) e.time = args.time;
      s.events.push(e);
      openApp(s, "calendar");
      return { ok: true, result: `Event "${args.title}" added on ${args.date}${args.time ? " at " + args.time : ""}.` };
    }
    case "list_events": {
      openApp(s, "calendar");
      const list = s.events.filter((e) => !args.date || e.date === args.date).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
      return { ok: true, result: list.map((e) => `${e.date}${e.time ? " " + e.time : ""} ${e.title}`) };
    }
  }
  return { ok: false, error: "No such tool." };
}

// ---------------------------------------------------------------------------
// Checking a call against its schema
// ---------------------------------------------------------------------------

/** Returns the reason a call is refused, or null if it passes. tools is the list it is checked against. */
export function check(call, tools = TOOLS) {
  if (!call || typeof call !== "object") return "The call is not a JSON object.";
  const tool = tools.find((t) => t.name === call.name);
  if (!tool) return `There is no tool named ${JSON.stringify(call.name ?? "")}.`;
  const args = call.arguments ?? {};
  if (typeof args !== "object" || Array.isArray(args)) return "The arguments are not a JSON object.";
  const { properties, required } = tool.parameters;
  for (const k of required) if (args[k] === undefined || args[k] === null || args[k] === "") return `The argument ${k} is missing.`;
  for (const [k, v] of Object.entries(args)) {
    const p = properties[k];
    if (!p) return `${tool.name} has no argument named ${k}.`;
    if (p.type === "integer" ? !Number.isInteger(v) : typeof v !== p.type) return `The argument ${k} must be ${p.type === "integer" ? "a whole number" : "a " + p.type}.`;
    if (p.enum && !p.enum.includes(v)) return `The argument ${k} must be one of ${p.enum.join(", ")}.`;
    if (p.pattern && !new RegExp(p.pattern).test(v)) return `The argument ${k} does not match the form ${p.description.replace(/^.*as /, "").replace(/\.$/, "")}.`;
  }
  if (tool.name === "add_event") {
    const [y, m, d] = args.date.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    if (dt.getMonth() !== m - 1 || dt.getDate() !== d) return `${args.date} is not a real day.`;
    if (args.time) { const [h, mi] = args.time.split(":").map(Number); if (h > 23 || mi > 59) return `${args.time} is not a real time.`; }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Reading the model's answer
// ---------------------------------------------------------------------------

/**
 * The model writes each call as JSON between <tool_call> and </tool_call>.
 * Returns {calls: [{raw, call | null}], text}: every call it wrote, parsed
 * when the JSON reads, and whatever text it wrote outside the calls.
 */
export function parse(raw) {
  const calls = [];
  let text = raw;
  const tagged = [...raw.matchAll(/<tool_call>\s*([\s\S]*?)\s*(?:<\/tool_call>|$)/g)];
  if (tagged.length) {
    for (const m of tagged) calls.push(read(m[1]));
    text = raw.replace(/<tool_call>[\s\S]*?(?:<\/tool_call>|$)/g, "");
  } else {
    // Without the markers, a line that is a JSON object with a name still counts.
    for (const m of raw.matchAll(/^\s*(\{.*"name".*\})\s*$/gm)) { calls.push(read(m[1])); text = text.replace(m[0], ""); }
  }
  return { calls, text: text.trim() };
}

function read(s) {
  try { return { raw: s, call: JSON.parse(s) }; }
  catch { return { raw: s, call: null }; }
}

/**
 * Checks and runs every call of one answer, in order. Returns one entry per
 * call: {name, args, status: "done" | "failed" | "refused", result | reason}.
 */
export function carryOut(s, raw) {
  const { calls, text } = parse(raw);
  const steps = calls.map(({ raw: r, call }) => {
    if (!call) return { name: null, args: r, status: "refused", reason: "The call is not valid JSON." };
    const reason = check(call);
    if (reason) return { name: typeof call.name === "string" ? call.name : null, args: call.arguments ?? {}, status: "refused", reason };
    const out = run(s, call.name, call.arguments ?? {});
    return out.ok ? { name: call.name, args: call.arguments ?? {}, status: "done", result: out.result } : { name: call.name, args: call.arguments ?? {}, status: "failed", reason: out.error };
  });
  return { steps, text };
}

/** What goes back to the model after a call, as the tool's message. */
export const toolMessage = (st) => JSON.stringify(st.status === "done" ? { result: st.result } : { error: st.reason });

/** At most this many answers from the model for one request. */
export const MAX_TURNS = 3;

/**
 * One request, start to end. ask(messages) returns the model's raw answer
 * and how long it took: {raw, ms}. onTurn is called after each answer has
 * been carried out. Returns the turns: [{raw, ms, steps, text}].
 */
export async function handle(s, request, ask, onTurn) {
  const messages = [{ role: "system", content: systemPrompt(s.today) }, { role: "user", content: request }];
  const turns = [];
  for (let i = 0; i < MAX_TURNS; i++) {
    const { raw, ms } = await ask(messages, i);
    const { steps, text } = carryOut(s, raw);
    const turn = { raw, ms, steps, text };
    turns.push(turn);
    onTurn?.(turn, i);
    // The model gets another turn only when it read something, or when a
    // call failed or was refused and it can try again.
    const again = steps.some((st) => READS.has(st.name) || st.status !== "done");
    if (!steps.length || !again) break;
    messages.push({ role: "assistant", content: raw });
    for (const st of steps) messages.push({ role: "tool", content: toolMessage(st) });
  }
  return turns;
}
