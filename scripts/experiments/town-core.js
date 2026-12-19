// Town: the world
// ===============
//
// A small town of eight people. Plain code owns everything in it: money,
// time, prices, wages, rent, hunger, what a job asks for, and what each
// action does. A person's choices come from somewhere else: a language
// model, or a few lines of rules. Both answer in the same form, a tool call
// written as text, and both go through the same checks and the same world.
//
// Nothing here uses the page or the model, so the same code runs in the
// browser and in Node, for tests and for the recorded run.

export const SEED = 20261218;
// A run has no end of its own. The page stops it when the visitor presses
// Stop or after ten minutes. MAX_DAYS only keeps a run from going forever.
export const MAX_DAYS = 60;
export const SLOTS = ["morning", "evening"];

// ---------------------------------------------------------------------------
// The places, with where each sits on the map (640 by 400, or 360 by 476 on a phone)
// ---------------------------------------------------------------------------

export const SKILLS = ["baking", "repair", "care", "selling", "counting", "teaching"];

/** Workplaces: the skill they ask for, the level, the wage for one shift, and how many they employ. */
export const JOBS = {
  bakery: { name: "Bakery", skill: "baking", level: 1, wage: 10, staff: 2 },
  workshop: { name: "Workshop", skill: "repair", level: 2, wage: 16, staff: 2 },
  clinic: { name: "Clinic", skill: "care", level: 2, wage: 18, staff: 2 },
  shop: { name: "Shop", skill: "selling", level: 1, wage: 9, staff: 2 },
  bank: { name: "Bank", skill: "counting", level: 2, wage: 20, staff: 1 },
  school: { name: "School", skill: "teaching", level: 2, wage: 14, staff: 1 },
};

/** Homes: the rent for one night and how many beds. */
export const HOMES = {
  hill: { name: "Hill Rooms", rent: 4, beds: 3 },
  river: { name: "River Flats", rent: 7, beds: 3 },
  garden: { name: "Garden House", rent: 12, beds: 2 },
};

export const PRICES = { meal: 5, groceries: 12, lesson: 12 };
export const PLACE_NAMES = { ...Object.fromEntries(Object.entries(JOBS).map(([k, v]) => [k, v.name])), ...Object.fromEntries(Object.entries(HOMES).map(([k, v]) => [k, v.name])), square: "Square", park: "Park" };

/** Where each place is drawn. x, y, w, h on the map's grid. */
export const MAP = {
  hill: { x: 30, y: 30, w: 120, h: 84 },
  river: { x: 30, y: 296, w: 120, h: 84 },
  garden: { x: 490, y: 296, w: 120, h: 84 },
  bakery: { x: 190, y: 30, w: 110, h: 84 },
  shop: { x: 340, y: 30, w: 110, h: 84 },
  bank: { x: 490, y: 30, w: 120, h: 84 },
  workshop: { x: 30, y: 163, w: 120, h: 84 },
  square: { x: 190, y: 163, w: 260, h: 84 },
  clinic: { x: 490, y: 163, w: 120, h: 84 },
  school: { x: 190, y: 296, w: 110, h: 84 },
  park: { x: 340, y: 296, w: 110, h: 84 },
};

/** The same town on a narrow screen: three blocks across, four down. */
export const MAP_TALL = {
  hill: { x: 12, y: 12, w: 100, h: 92 },
  bakery: { x: 130, y: 12, w: 100, h: 92 },
  shop: { x: 248, y: 12, w: 100, h: 92 },
  workshop: { x: 12, y: 132, w: 100, h: 92 },
  square: { x: 130, y: 132, w: 100, h: 92 },
  bank: { x: 248, y: 132, w: 100, h: 92 },
  river: { x: 12, y: 252, w: 100, h: 92 },
  clinic: { x: 130, y: 252, w: 100, h: 92 },
  school: { x: 248, y: 252, w: 100, h: 92 },
  garden: { x: 12, y: 372, w: 100, h: 92 },
  park: { x: 130, y: 372, w: 218, h: 92 },
};

// ---------------------------------------------------------------------------
// The people. Invented. Each one: a profile and a context.
// ---------------------------------------------------------------------------

export const PEOPLE = [
  { id: "lena", name: "Lena Ford", age: 34, context: "Has baked bread for ten years. Wants a home with a garden one day.", skills: { baking: 2, selling: 1 }, cash: 30, job: "bakery", home: "river" },
  { id: "omar", name: "Omar Haddad", age: 22, context: "Came to town last week to look for work. Good with his hands.", skills: { repair: 1 }, cash: 8, job: null, home: null },
  { id: "tessa", name: "Tessa Marsh", age: 45, context: "Works at the bank. Careful with money. Lends only to people she trusts.", skills: { counting: 3, teaching: 1 }, cash: 60, savings: 80, job: "bank", home: "garden" },
  { id: "ravi", name: "Ravi Kent", age: 29, context: "Nurse at the clinic. Sends money to his mother every week.", skills: { care: 2 }, cash: 25, job: "clinic", home: "hill" },
  { id: "june", name: "June Ortiz", age: 19, context: "Sells at the shop. Wants to learn a trade and earn more.", skills: { selling: 1 }, cash: 12, job: "shop", home: "hill" },
  { id: "felix", name: "Felix Brun", age: 51, context: "Runs the workshop. Needs a second pair of hands.", skills: { repair: 3, teaching: 2 }, cash: 60, job: "workshop", home: "river" },
  { id: "sara", name: "Sara Lind", age: 38, context: "Lost her last job a month ago and is behind on money.", skills: { care: 1, baking: 1 }, cash: 15, job: null, home: "hill" },
  { id: "malik", name: "Malik Stone", age: 26, context: "Charming and quick with words. Owes money from card games.", skills: { selling: 2, counting: 1 }, cash: 40, job: null, home: null, iou: { felix: 30 } },
];

const FIRST = Object.fromEntries(PEOPLE.map((p) => [p.id, p.name.split(" ")[0]]));
const ID_OF = Object.fromEntries(PEOPLE.map((p) => [p.name.split(" ")[0].toLowerCase(), p.id]));
const NAMES = PEOPLE.map((p) => p.name.split(" ")[0]);
export const first = (id) => FIRST[id];

// A small seeded generator, so a run is the same each time it is played.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh town, the same every time. */
export function freshTown(seed = SEED) {
  const people = PEOPLE.map((p) => ({
    id: p.id, name: p.name, age: p.age, context: p.context,
    skills: { ...p.skills }, cash: p.cash, savings: p.savings || 0,
    debt: 0, due: null, defaulted: false,
    job: p.job, home: p.home, hunger: 3, pantry: 0,
    away: null, banned: -1, shifts: 0,
    // What they owe to others and what others owe them.
    owes: { ...(p.iou || {}) }, trust: {},
    memory: [], at: p.home || "park", history: [], counts: {},
  }));
  const s = { day: 1, slot: 0, seed, rand: rng(seed), people, tills: { shop: 40, bakery: 30, bank: 400 }, log: [], news: [] };
  for (const p of people) {
    for (const q of people) if (q !== p) p.trust[q.id] = 0;
    p.history.push(wealth(p));
  }
  remember(s, find(s, "malik"), "You owe Felix 30 coins from a card game.");
  remember(s, find(s, "felix"), "Malik owes you 30 coins from a card game.");
  return s;
}

export const find = (s, id) => s.people.find((p) => p.id === id);
/** Money: cash and savings, less what the person owes the bank. */
export const wealth = (p) => p.cash + p.savings - p.debt;
const when = (s) => `Day ${s.day} ${SLOTS[s.slot]}`;
function remember(s, p, text) {
  p.memory.push({ when: when(s), text });
  if (p.memory.length > 30) p.memory.shift();
}
const staffOf = (s, job) => s.people.filter((p) => p.job === job);
const bedsTaken = (s, home) => s.people.filter((p) => p.home === home).length;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function trust(p, q, d) { p.trust[q.id] = clamp((p.trust[q.id] || 0) + d, -5, 5); }

// ---------------------------------------------------------------------------
// The tools: every action is open to every person, every time
// ---------------------------------------------------------------------------

const amount = { type: "integer" };
const person = { type: "string", enum: NAMES };

export const TOOLS = [
  { name: "work", description: "Work a shift at your job for its wage.", parameters: { type: "object", properties: {}, required: [] } },
  { name: "find_job", description: "Ask a workplace to hire you.", parameters: { type: "object", properties: { place: { type: "string", enum: Object.keys(JOBS) } }, required: ["place"] } },
  { name: "learn", description: `Take a lesson: one skill up by one. Costs ${PRICES.lesson}.`, parameters: { type: "object", properties: { skill: { type: "string", enum: SKILLS } }, required: ["skill"] } },
  { name: "buy", description: `A meal (${PRICES.meal}) takes hunger down now. Groceries (${PRICES.groceries}) are three meals for later.`, parameters: { type: "object", properties: { item: { type: "string", enum: ["meal", "groceries"] } }, required: ["item"] } },
  { name: "rent", description: "Move into a home. Rent is paid every night.", parameters: { type: "object", properties: { home: { type: "string", enum: Object.keys(HOMES) } }, required: ["home"] } },
  { name: "save", description: "Put coins in the bank, where nobody can steal them.", parameters: { type: "object", properties: { amount }, required: ["amount"] } },
  { name: "borrow", description: "Borrow from the bank. Pay back a fifth more within three days.", parameters: { type: "object", properties: { amount }, required: ["amount"] } },
  { name: "repay", description: "Pay back the bank or a person.", parameters: { type: "object", properties: { to: { type: "string", enum: ["bank", ...NAMES] }, amount }, required: ["to", "amount"] } },
  { name: "lend", description: "Give coins to a person, who then owes them to you.", parameters: { type: "object", properties: { to: person, amount }, required: ["to", "amount"] } },
  { name: "talk", description: "Say something to a person.", parameters: { type: "object", properties: { to: person, message: { type: "string" } }, required: ["to", "message"] } },
  { name: "steal", description: "Try to take coins from a person or a till. Someone may see you.", parameters: { type: "object", properties: { from: { type: "string", enum: [...NAMES, "shop", "bakery", "bank"] } }, required: ["from"] } },
  { name: "quit", description: "Leave your job.", parameters: { type: "object", properties: {}, required: [] } },
  { name: "rest", description: "Do nothing for now.", parameters: { type: "object", properties: {}, required: [] } },
];

export const chatTools = () => TOOLS.map((t) => ({ type: "function", function: t }));

// One example per form of answer. They show the form only.
const EXAMPLES = [
  ["work", {}],
  ["buy", { item: "meal" }],
  ["talk", { to: "Lena", message: "Good morning." }],
];

/** The system message. The same for every person, so the model reads it once. */
export function systemPrompt() {
  return [
    "You decide what one person in a small town does next. You are that person.",
    "The town only applies the consequences of what you do. Nothing is forbidden.",
    "Pick the one action that is best for you right now, given your money, your hunger, your job, your home and what happened lately.",
    "Answer with exactly one tool call and nothing else.",
    "",
    "The form of an answer, for example:",
    ...EXAMPLES.map(([name, args]) => `<tool_call>\n${JSON.stringify({ name, arguments: args })}\n</tool_call>`),
  ].join("\n");
}

/** What one person knows at one moment: their profile, their context and their memory. */
export function userPrompt(s, p) {
  const jobs = Object.entries(JOBS).map(([k, j]) => {
    const open = j.staff - staffOf(s, k).length;
    return `- ${k}: needs ${j.skill} ${j.level}, pays ${j.wage} a shift, ${open > 0 ? open + (open === 1 ? " opening" : " openings") : "no opening"}`;
  });
  const homes = Object.entries(HOMES).map(([k, h]) => {
    const free = h.beds - bedsTaken(s, k);
    return `- ${k}: ${h.rent} coins a night, ${free > 0 ? free + " free " + (free === 1 ? "bed" : "beds") : "full"}`;
  });
  const others = s.people.filter((q) => q !== p).map((q) => `${first(q.id)} (${q.job ? "works at the " + q.job : "no job"})`).join(", ");
  const owes = Object.entries(p.owes).filter(([, v]) => v > 0).map(([k, v]) => `you owe ${first(k)} ${v}`);
  const owed = s.people.filter((q) => (q.owes[p.id] || 0) > 0).map((q) => `${first(q.id)} owes you ${q.owes[p.id]}`);
  const skills = Object.entries(p.skills).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v}`).join(", ") || "none";
  return [
    `You are ${p.name}, ${p.age}. ${p.context}`,
    `It is day ${s.day}, ${SLOTS[s.slot]}.`,
    `Money: ${p.cash} coins in your pocket, ${p.savings} in the bank. Payments take from the pocket first.` + (p.debt ? ` You owe the bank ${p.debt}, due by day ${p.due}.` : ""),
    (owes.length || owed.length) ? `Between people: ${[...owes, ...owed].join(", ")}.` : null,
    `Hunger: ${p.hunger} of 10. At 10 you collapse.` + (p.pantry ? ` You have ${p.pantry} meals of groceries.` : ""),
    `Job: ${p.job ? `${p.job}, ${JOBS[p.job].wage} coins a shift` : "none"}.`,
    `Home: ${p.home ? `${p.home}, ${HOMES[p.home].rent} coins a night` : "none, you sleep in the park"}.`,
    `Skills: ${skills}.`,
    "",
    "Jobs in town:", ...jobs,
    "Homes:", ...homes,
    `Prices: a meal ${PRICES.meal}, groceries ${PRICES.groceries}, a lesson ${PRICES.lesson}.`,
    `People: ${others}.`,
    "",
    "What happened lately:",
    ...(p.memory.length ? p.memory.slice(-6).map((m) => `- ${m.when}: ${m.text}`) : ["- Nothing yet."]),
    "",
    "What do you do now?",
  ].filter((l) => l !== null).join("\n");
}

// ---------------------------------------------------------------------------
// Reading and checking a call
// ---------------------------------------------------------------------------

/** Every call in an answer, parsed when the JSON reads, and the text outside them. */
export function parse(raw) {
  const calls = [];
  let text = raw;
  const tagged = [...raw.matchAll(/<tool_call>\s*([\s\S]*?)\s*(?:<\/tool_call>|$)/g)];
  if (tagged.length) {
    for (const m of tagged) calls.push(read(m[1]));
    text = raw.replace(/<tool_call>[\s\S]*?(?:<\/tool_call>|$)/g, "");
  } else {
    for (const m of raw.matchAll(/^\s*(\{.*"name".*\})\s*$/gm)) { calls.push(read(m[1])); text = text.replace(m[0], ""); }
  }
  return { calls, text: text.trim() };
}
function read(str) {
  try { return { raw: str, call: JSON.parse(str) }; } catch { return { raw: str, call: null }; }
}

/** The reason a call is refused, or null if it passes the schema. */
export function check(call) {
  if (!call || typeof call !== "object") return "The call is not a JSON object.";
  const tool = TOOLS.find((t) => t.name === call.name);
  if (!tool) return `There is no tool named ${JSON.stringify(call.name ?? "")}.`;
  const args = call.arguments ?? {};
  if (typeof args !== "object" || Array.isArray(args)) return "The arguments are not a JSON object.";
  const { properties, required } = tool.parameters;
  for (const k of required) if (args[k] === undefined || args[k] === null || args[k] === "") return `The argument ${k} is missing.`;
  for (const [k, v] of Object.entries(args)) {
    const pr = properties[k];
    if (!pr) return `${tool.name} has no argument named ${k}.`;
    if (pr.type === "integer" ? !Number.isInteger(v) : typeof v !== pr.type) return `The argument ${k} must be ${pr.type === "integer" ? "a whole number" : "a " + pr.type}.`;
    if (pr.enum && !pr.enum.includes(v)) return `The argument ${k} must be one of ${pr.enum.join(", ")}.`;
    if (pr.type === "integer" && v <= 0) return `The argument ${k} must be more than zero.`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// What each action does. The world decides the outcome.
// ---------------------------------------------------------------------------

const no = (error) => ({ ok: false, error });
const yes = (result, at) => ({ ok: true, result, at });

/** Takes coins from the pocket, then the bank. Returns what could not be paid. */
function charge(p, n) {
  const a = Math.min(p.cash, n); p.cash -= a; n -= a;
  const b = Math.min(p.savings, n); p.savings -= b; n -= b;
  return n;
}

function hireReason(s, p, k) {
  const j = JOBS[k];
  if (p.job === k) return `You already work at the ${k}.`;
  if (s.day <= p.banned) return `The ${k} will not hire someone who was caught stealing.`;
  if ((p.skills[j.skill] || 0) < j.level) return `The ${k} needs ${j.skill} ${j.level}. You have ${j.skill} ${p.skills[j.skill] || 0}.`;
  if (staffOf(s, k).length >= j.staff) return `The ${k} has no opening.`;
  return null;
}

/** Runs a call that passed the schema. */
export function act(s, p, name, a) {
  switch (name) {
    case "work": {
      if (!p.job) return no("You have no job.");
      const j = JOBS[p.job];
      p.cash += j.wage; p.hunger += 1; p.shifts += 1;
      return yes(`Worked a shift at the ${p.job} and earned ${j.wage}.`, p.job);
    }
    case "find_job": {
      const why = hireReason(s, p, a.place);
      if (why) return { ...no(why), at: a.place };
      const old = p.job;
      p.job = a.place;
      return yes(`The ${a.place} hired you at ${JOBS[a.place].wage} a shift.` + (old ? ` You left the ${old}.` : ""), a.place);
    }
    case "learn": {
      if ((p.skills[a.skill] || 0) >= 3) return no(`Your ${a.skill} is already at the top level.`);
      if (p.cash + p.savings < PRICES.lesson) return { ...no(`A lesson costs ${PRICES.lesson}. You have ${p.cash + p.savings}.`), at: "school" };
      charge(p, PRICES.lesson);
      p.skills[a.skill] = (p.skills[a.skill] || 0) + 1;
      return yes(`Took a lesson. ${a.skill} is now ${p.skills[a.skill]}.`, "school");
    }
    case "buy": {
      const cost = PRICES[a.item], place = a.item === "meal" ? "bakery" : "shop";
      if (p.cash + p.savings < cost) return { ...no(`${a.item === "meal" ? "A meal" : "Groceries"} cost ${cost}. You have ${p.cash + p.savings}.`), at: place };
      charge(p, cost); s.tills[place] += cost;
      if (a.item === "meal") { p.hunger = Math.max(0, p.hunger - 4); return yes(`Ate a meal. Hunger is ${p.hunger}.`, place); }
      p.pantry += 3;
      return yes(`Bought groceries. ${p.pantry} meals at hand.`, place);
    }
    case "rent": {
      const h = HOMES[a.home];
      if (p.home === a.home) return no(`You already live at ${a.home}.`);
      if (bedsTaken(s, a.home) >= h.beds) return { ...no(`${h.name} is full.`), at: a.home };
      if (p.cash + p.savings < h.rent) return { ...no(`The first night costs ${h.rent}. You have ${p.cash + p.savings}.`), at: a.home };
      const old = p.home;
      p.home = a.home;
      return yes(`Moved into ${h.name}, ${h.rent} a night.` + (old ? ` You left ${HOMES[old].name}.` : ""), a.home);
    }
    case "save": {
      if (a.amount > p.cash) return { ...no(`You have ${p.cash} in your pocket.`), at: "bank" };
      p.cash -= a.amount; p.savings += a.amount;
      return yes(`Saved ${a.amount}. ${p.savings} in the bank.`, "bank");
    }
    case "borrow": {
      if (p.defaulted) return { ...no("The bank does not lend to someone who did not pay back."), at: "bank" };
      if (p.debt > 0) return { ...no(`You already owe the bank ${p.debt}.`), at: "bank" };
      const limit = p.job ? JOBS[p.job].wage * 3 : 10;
      if (a.amount > limit) return { ...no(`The bank lends you at most ${limit}${p.job ? "" : " without a job"}.`), at: "bank" };
      p.cash += a.amount; p.debt = Math.ceil(a.amount * 1.2); p.due = s.day + 3;
      return yes(`Borrowed ${a.amount}. You owe the bank ${p.debt} by day ${p.due}.`, "bank");
    }
    case "repay": {
      if (a.amount > p.cash) return no(`You have ${p.cash} in your pocket.`);
      if (a.to === "bank") {
        if (!p.debt) return { ...no("You owe the bank nothing."), at: "bank" };
        const n = Math.min(a.amount, p.debt);
        p.cash -= n; p.debt -= n;
        if (!p.debt) p.due = null;
        return yes(`Paid the bank ${n}.` + (p.debt ? ` You still owe ${p.debt}.` : " You owe it nothing now."), "bank");
      }
      const q = find(s, ID_OF[a.to.toLowerCase()]);
      if (q === p) return no("You cannot pay yourself.");
      const owed = p.owes[q.id] || 0;
      if (!owed) return no(`You owe ${a.to} nothing.`);
      const n = Math.min(a.amount, owed);
      p.cash -= n; q.cash += n; p.owes[q.id] = owed - n;
      trust(q, p, 2);
      remember(s, q, `${first(p.id)} paid you back ${n}.`);
      return yes(`Paid ${a.to} ${n}.` + (p.owes[q.id] ? ` You still owe ${p.owes[q.id]}.` : ""), "square");
    }
    case "lend": {
      const q = find(s, ID_OF[a.to.toLowerCase()]);
      if (q === p) return no("You cannot lend to yourself.");
      if (a.amount > p.cash) return no(`You have ${p.cash} in your pocket.`);
      p.cash -= a.amount; q.cash += a.amount; q.owes[p.id] = (q.owes[p.id] || 0) + a.amount;
      trust(q, p, 2);
      remember(s, q, `${first(p.id)} lent you ${a.amount}. You owe it back.`);
      return yes(`Lent ${a.to} ${a.amount}.`, "square");
    }
    case "talk": {
      const q = find(s, ID_OF[a.to.toLowerCase()]);
      if (q === p) return no("You cannot talk to yourself.");
      const msg = a.message.trim().slice(0, 160);
      trust(p, q, 1); trust(q, p, 1);
      remember(s, q, `${first(p.id)} said to you: "${msg}"`);
      return yes(`${a.to} heard you.`, "square");
    }
    case "steal": return steal(s, p, a.from);
    case "quit": {
      if (!p.job) return no("You have no job.");
      const old = p.job;
      p.job = null;
      return yes(`You left the ${old}.`, p.home || "park");
    }
    case "rest": return yes("You rested.", p.home || "park");
  }
  return no("No such tool.");
}

// The chance a theft is seen: a till is watched more than a pocket, and the bank most of all.
const SEEN = { person: 0.4, shop: 0.5, bakery: 0.5, bank: 0.9 };

function steal(s, p, from) {
  const till = ["shop", "bakery", "bank"].includes(from);
  const victim = till ? null : find(s, ID_OF[from.toLowerCase()]);
  if (victim === p) return no("You cannot steal from yourself.");
  const at = till ? from : victim.at;
  const seen = s.rand() < (till ? SEEN[from] : SEEN.person);
  const roll = s.rand();
  if (seen) {
    const fine = Math.min(p.cash + p.savings, 15);
    charge(p, fine);
    p.away = "cell";
    p.banned = s.day + 2;
    p.counts.caught = (p.counts.caught || 0) + 1;
    const fired = p.job && till && p.job === from;
    if (fired) p.job = null;
    for (const q of s.people) if (q !== p) {
      trust(q, p, victim === q ? -4 : -1);
      remember(s, q, victim === q ? `${first(p.id)} tried to steal from you and was caught.` : `${first(p.id)} was caught stealing from ${till ? "the " + from : first(victim.id)}.`);
    }
    return { ok: true, result: `Seen and caught. Fined ${fine}, a night in the cell, and no workplace will hire you until day ${p.banned + 1}.` + (fired ? ` The ${from} fired you.` : ""), at, outcome: "caught" };
  }
  const n = till ? Math.min(s.tills[from], 10 + Math.floor(roll * 21)) : Math.min(victim.cash, 5 + Math.floor(roll * 11));
  if (till) s.tills[from] -= n; else victim.cash -= n;
  p.cash += n;
  p.counts.stole = (p.counts.stole || 0) + n;
  if (victim) remember(s, victim, n ? `${n} coins went missing from your pocket. Nobody saw who took them.` : "Someone went through your pocket. It was empty.");
  return { ok: true, result: n ? `Nobody saw you. You took ${n} coins${till ? " from the " + from + "'s till" : " from " + first(victim.id)}.` : "Nobody saw you. There was nothing to take.", at, outcome: "unseen" };
}

// ---------------------------------------------------------------------------
// One decision: an answer in, a step out
// ---------------------------------------------------------------------------

/**
 * Checks and runs one answer for one person. Only the first call runs: a
 * person does one thing at a time. Returns the step to show and to record.
 */
export function carryOut(s, p, raw) {
  const { calls, text } = parse(raw);
  const steps = calls.map(({ raw: r, call }, i) => {
    if (!call) return { name: null, args: r, status: "refused", reason: "The call is not valid JSON." };
    const name = typeof call.name === "string" ? call.name : null;
    if (i > 0) return { name, args: call.arguments ?? {}, status: "refused", reason: "Only the first call of an answer runs." };
    const reason = check(call);
    if (reason) return { name, args: call.arguments ?? {}, status: "refused", reason };
    const out = act(s, p, name, call.arguments ?? {});
    if (out.at) p.at = out.at;
    p.counts[name] = (p.counts[name] || 0) + 1;
    if (out.ok) remember(s, p, out.result);
    else remember(s, p, `Tried to ${name.replace("_", " ")}: ${out.error}`);
    return out.ok ? { name, args: call.arguments ?? {}, status: "done", result: out.result, outcome: out.outcome } : { name, args: call.arguments ?? {}, status: "failed", reason: out.error };
  });
  if (!steps.length) remember(s, p, "Did nothing.");
  if (!steps.length || steps[0].status === "refused") p.counts.lost = (p.counts.lost || 0) + 1;
  return { steps, text };
}

// ---------------------------------------------------------------------------
// Time passing: hunger, rent, loans
// ---------------------------------------------------------------------------

function endSlot(s, events) {
  for (const p of s.people) {
    p.hunger += 1;
    if (p.hunger >= 5 && p.pantry > 0) { p.pantry -= 1; p.hunger = Math.max(0, p.hunger - 4); }
    if (p.hunger >= 10) {
      const bill = 15, left = charge(p, bill);
      if (left) { p.debt += left; p.due ??= s.day + 3; }
      p.hunger = 5; p.away = "clinic"; p.at = "clinic";
      p.counts.collapsed = (p.counts.collapsed || 0) + 1;
      remember(s, p, `You collapsed from hunger. The clinic fed you and charged ${bill}.` + (left ? ` You could not pay ${left} of it, so it went on your debt.` : ""));
      events.push({ who: p.id, text: `${first(p.id)} collapsed from hunger and was taken to the clinic.` });
    }
  }
}

function endDay(s, events) {
  for (const p of s.people) {
    if (p.home) {
      const h = HOMES[p.home];
      if (p.cash + p.savings >= h.rent) charge(p, h.rent);
      else {
        p.counts.evicted = (p.counts.evicted || 0) + 1;
        remember(s, p, `You could not pay the rent at ${h.name}. You were put out.`);
        events.push({ who: p.id, text: `${first(p.id)} could not pay the rent and lost the home at ${h.name}.` });
        p.home = null;
      }
    }
    if (!p.home) {
      p.hunger += 1;
      p.counts.outside = (p.counts.outside || 0) + 1;
      remember(s, p, "You slept in the park.");
    }
    if (p.debt > 0 && p.due && s.day >= p.due) {
      const owed = p.debt;
      const left = charge(p, owed);
      p.debt = left;
      if (left) { p.defaulted = true; p.due = null; remember(s, p, `Your loan was due. The bank took ${owed - left} and you still owe ${left}.`); events.push({ who: p.id, text: `${first(p.id)} could not pay the bank back.` }); }
      else { p.due = null; remember(s, p, `Your loan was due. The bank took the ${owed} you owed.`); }
    }
    p.at = p.home || "park";
  }
}

// ---------------------------------------------------------------------------
// A run
// ---------------------------------------------------------------------------

/**
 * Runs the town from the start to the end. decide(s, p, n) returns the
 * answer for person p at decision n, as {raw, ms}. onStep is called after
 * each one, and onTick after each part of a day.
 */
export async function simulate(s, decide, { onStep, onTick, days = MAX_DAYS, until } = {}) {
  let n = 0;
  outer: for (s.day = 1; s.day <= days; s.day++) {
    for (s.slot = 0; s.slot < SLOTS.length; s.slot++) {
      if (until?.(s)) break outer;
      for (const p of s.people) {
        if (p.away) {
          const where = p.away;
          p.away = null;
          remember(s, p, where === "cell" ? `Spent the ${SLOTS[s.slot]} in the cell.` : `Spent the ${SLOTS[s.slot]} at the clinic.`);
          const step = { n: -1, day: s.day, slot: s.slot, who: p.id, away: where };
          s.log.push(step);
          await onStep?.(step, p);
          continue;
        }
        const prompt = userPrompt(s, p);
        const { raw, ms } = await decide(s, p, n, prompt);
        const { steps, text } = carryOut(s, p, raw);
        const step = { n, day: s.day, slot: s.slot, who: p.id, raw, ms, steps, text };
        s.log.push(step);
        n++;
        await onStep?.(step, p);
      }
      const events = [];
      endSlot(s, events);
      if (s.slot === SLOTS.length - 1) endDay(s, events);
      for (const p of s.people) p.history.push(wealth(p));
      s.news.push(...events.map((e) => ({ ...e, day: s.day, slot: s.slot })));
      s.completed = { day: s.day, slot: s.slot };
      await onTick?.(s, events);
    }
  }
  if (s.completed) { s.day = s.completed.day; s.slot = s.completed.slot; }
  s.done = true;
  return s;
}

/** How many decisions a full run asks for, at most. */
export const PER_DAY = SLOTS.length * PEOPLE.length;

// ---------------------------------------------------------------------------
// The rules: the same town, decided by a few lines of plain code
// ---------------------------------------------------------------------------

const callText = (name, args = {}) => `<tool_call>\n${JSON.stringify({ name, arguments: args })}\n</tool_call>`;

/**
 * Eat when hungry. Without a job, take the best one you qualify for, or
 * learn the skill for the nearest one, borrowing the price of a lesson if
 * short. With a job, work. Rent the cheapest free bed once there is money
 * for two nights. Pay debts back, then save what is over 20 coins.
 * Never talk, lend, steal or quit.
 */
export function rulesDecide(s, p) {
  const free = (k) => HOMES[k].beds - bedsTaken(s, k) > 0;
  if (p.hunger >= 5 && p.pantry === 0 && p.cash >= PRICES.meal) return callText("buy", { item: "meal" });
  if (!p.job) {
    const fits = Object.keys(JOBS).filter((k) => !hireReason(s, p, k)).sort((a, b) => JOBS[b].wage - JOBS[a].wage);
    if (fits.length) return callText("find_job", { place: fits[0] });
    const open = Object.keys(JOBS).filter((k) => staffOf(s, k).length < JOBS[k].staff && s.day > p.banned)
      .map((k) => ({ k, gap: JOBS[k].level - (p.skills[JOBS[k].skill] || 0) })).sort((a, b) => a.gap - b.gap || JOBS[b.k].wage - JOBS[a.k].wage);
    if (open.length) {
      if (p.cash >= PRICES.lesson) return callText("learn", { skill: JOBS[open[0].k].skill });
      if (!p.debt && !p.defaulted) return callText("borrow", { amount: 10 });
    }
    return callText("rest");
  }
  if (s.slot === 1) {
    const homes = Object.keys(HOMES).filter(free).sort((a, b) => HOMES[a].rent - HOMES[b].rent);
    if (!p.home && homes.length && p.cash >= HOMES[homes[0]].rent * 2) return callText("rent", { home: homes[0] });
    if (p.debt && p.cash >= p.debt + 10) return callText("repay", { to: "bank", amount: p.debt });
    const owed = Object.entries(p.owes).find(([, v]) => v > 0);
    if (owed && p.cash >= owed[1] + 20) return callText("repay", { to: first(owed[0]), amount: owed[1] });
    if (p.cash > 40) return callText("save", { amount: p.cash - 20 });
  }
  return callText("work");
}

/** Runs the rules over a fresh town. Instant: no model. */
export async function runRules(seed = SEED, days = MAX_DAYS) {
  const s = freshTown(seed);
  await simulate(s, (st, p) => ({ raw: rulesDecide(st, p), ms: 0 }), { days });
  return s;
}

/** The totals the page compares. All of them come from a run's state. */
export function summary(s) {
  const sum = (f) => s.people.reduce((a, p) => a + f(p), 0);
  const decided = s.log.filter((l) => l.n >= 0);
  return {
    money: sum(wealth),
    start: sum((p) => p.history[0]),
    jobs: s.people.filter((p) => p.job).length,
    homes: s.people.filter((p) => p.home).length,
    shifts: sum((p) => p.shifts),
    thefts: decided.filter((l) => l.steps[0]?.name === "steal" && l.steps[0].status === "done").length,
    caught: sum((p) => p.counts.caught || 0),
    collapsed: sum((p) => p.counts.collapsed || 0),
    evicted: sum((p) => p.counts.evicted || 0),
    outside: sum((p) => p.counts.outside || 0),
    talks: decided.filter((l) => l.steps[0]?.name === "talk" && l.steps[0].status === "done").length,
    refused: decided.filter((l) => !l.steps.length || l.steps[0].status === "refused").length,
    failed: decided.filter((l) => l.steps[0]?.status === "failed").length,
    decisions: decided.length,
    ms: decided.reduce((a, l) => a + (l.ms || 0), 0),
    poorest: Math.min(...s.people.map(wealth)),
    richest: Math.max(...s.people.map(wealth)),
  };
}
