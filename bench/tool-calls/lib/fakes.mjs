// Deterministic fake tools. Every attempt starts from a fresh copy of the
// default world below, with any "world" overrides from the task merged in.
// Nothing here touches the network or the disk.

export const BENCHMARK_DATE = "2027-01-14";

const DEFAULT_WORLD = {
  weather: {
    lisbon: { temperature_celsius: 14, conditions: "light rain", wind_kmh: 22 },
    osaka: { temperature_celsius: 9, conditions: "clear", wind_kmh: 8 },
    montreal: { temperature_celsius: -11, conditions: "clear", wind_kmh: 15 },
    reykjavik: { temperature_celsius: -3, conditions: "snow", wind_kmh: 31 },
    tunis: { temperature_celsius: 17, conditions: "sunny", wind_kmh: 12 },
    nairobi: { temperature_celsius: 24, conditions: "partly cloudy", wind_kmh: 10 },
  },
  // Units of each currency for one euro.
  euroRates: { EUR: 1, USD: 1.08, JPY: 162.4, GBP: 0.855, TND: 3.37, CAD: 1.48, CHF: 0.943 },
  stocks: {
    ASML: { price: 702.4, currency: "EUR", exchange: "Euronext Amsterdam" },
    SAP: { price: 238.1, currency: "EUR", exchange: "Xetra" },
    SONY: { price: 3120, currency: "JPY", exchange: "Tokyo" },
  },
  calendar: [
    { id: "evt-101", title: "Design review", date: "2027-01-15", start_time: "10:00", duration_minutes: 60, attendees: [] },
    { id: "evt-102", title: "Lunch with Sami", date: "2027-01-15", start_time: "12:30", duration_minutes: 90, attendees: ["sami@bensalah.tn"] },
    { id: "evt-105", title: "Quarterly planning", date: "2027-01-18", start_time: "14:00", duration_minutes: 120, attendees: [] },
    { id: "evt-103", title: "Dentist", date: "2027-01-19", start_time: "09:00", duration_minutes: 45, attendees: [] },
    { id: "evt-104", title: "Team standup", date: "2027-01-19", start_time: "09:30", duration_minutes: 15, attendees: [] },
  ],
  contacts: [
    { name: "Nadia Haddad", company: "Brightloop", email: "nadia.haddad@brightloop.io", phone: "+33 6 12 40 77 91" },
    { name: "Priya Raman", company: "Brightloop", email: "priya.raman@brightloop.io", phone: "+44 7700 900412" },
    { name: "Marc Olsen", company: "Olsen Design", email: "marc@olsen-design.dk", phone: "+45 20 81 33 05" },
    { name: "Yuki Tanaka", company: "Kumo", email: "yuki.tanaka@kumo.jp", phone: "+81 90 1234 5678" },
    { name: "Sami Ben Salah", company: "", email: "sami@bensalah.tn", phone: "+216 98 765 432" },
  ],
  files: {
    "/notes/todo.txt": "Renew passport\nBook car service\nReply to Marc about the logo",
    "/notes/meeting-2027-01-12.txt": "Meeting, 12 January 2027\nAttendees: Yuki, Marc, me\n\nAction items:\n- Yuki: send the revised mockups by 2027-01-20.\n- Marc: final invoice review by 2027-01-27.\n\nNext meeting not scheduled yet.",
    "/reports/q4-sales.csv": "region,revenue_eur\nNorth,41200\nSouth,38950\nEast,52300\nWest,29870",
    "/recipes/pancakes.txt": "Pancakes, serves 4\n250 g flour\n500 ml milk\n2 eggs\n30 g butter\n1 pinch of salt",
  },
  flights: [
    { id: "FL-204", origin: "CDG", destination: "LIS", date: "2027-01-22", departs: "07:15", arrives: "08:55", price_eur: 129 },
    { id: "FL-318", origin: "CDG", destination: "LIS", date: "2027-01-22", departs: "12:40", arrives: "14:20", price_eur: 96 },
    { id: "FL-442", origin: "CDG", destination: "LIS", date: "2027-01-22", departs: "18:05", arrives: "19:45", price_eur: 112 },
    { id: "FL-551", origin: "TUN", destination: "FCO", date: "2027-01-19", departs: "08:30", arrives: "09:40", price_eur: 140 },
    { id: "FL-577", origin: "TUN", destination: "FCO", date: "2027-01-19", departs: "16:10", arrives: "17:20", price_eur: 88 },
  ],
  orders: {
    "ORD-10422": { items: ["Ceramic mug x2"], total_eur: 36, status: "delivered", customer_email: "lea.martin@example.org" },
    "ORD-10587": { items: ["Desk lamp"], total_eur: 89.9, status: "in transit, expected 2027-01-16", customer_email: "j.okafor@example.com" },
    "ORD-10601": { items: ["Linen tablecloth", "Napkins x6"], total_eur: 64.5, status: "delivered 14 days late", customer_email: "tomas.weber@example.net" },
  },
  // Things the tools record, checked at the end of a multi-step task.
  emails: [],
  bookings: [],
  refunds: [],
  timers: [],
};

export function createWorld(overrides = {}) {
  const world = structuredClone(DEFAULT_WORLD);
  for (const [key, value] of Object.entries(overrides)) world[key] = structuredClone(value);
  world.nextEventNumber = 200;
  return world;
}

// The state a task check looks at, as lists of plain objects.
export function collectionsOf(world) {
  return {
    calendar: world.calendar,
    files: Object.entries(world.files).map(([path, content]) => ({ path, content })),
    emails: world.emails,
    bookings: world.bookings,
    refunds: world.refunds,
    timers: world.timers,
  };
}

class ToolFailure extends Error {}

const UNIT_FACTORS = {
  length: { m: 1, km: 1000, mi: 1609.344, ft: 0.3048 },
  mass: { kg: 1, g: 0.001, lb: 0.45359237, oz: 0.028349523125 },
  volume: { l: 1, gal: 3.785411784 },
};

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function convertUnits(value, fromUnit, toUnit) {
  const temperatures = ["celsius", "fahrenheit"];
  if (temperatures.includes(fromUnit) || temperatures.includes(toUnit)) {
    if (!temperatures.includes(fromUnit) || !temperatures.includes(toUnit)) throw new ToolFailure(`cannot convert ${fromUnit} to ${toUnit}`);
    if (fromUnit === toUnit) return value;
    return fromUnit === "celsius" ? value * 9 / 5 + 32 : (value - 32) * 5 / 9;
  }
  for (const factors of Object.values(UNIT_FACTORS)) {
    if (fromUnit in factors && toUnit in factors) return value * factors[fromUnit] / factors[toUnit];
  }
  throw new ToolFailure(`cannot convert ${fromUnit} to ${toUnit}`);
}

// Only digits, operators, dots, spaces and parentheses reach the evaluator.
function evaluateArithmetic(expression) {
  if (!/^[\d+\-*/(). ]+$/.test(expression)) throw new ToolFailure("only numbers, + - * / and parentheses are allowed");
  const result = Function(`"use strict"; return (${expression});`)();
  if (typeof result !== "number" || !Number.isFinite(result)) throw new ToolFailure("the expression has no finite result");
  return result;
}

function minutesOf(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function eventsOverlap(firstEvent, secondEvent) {
  if (firstEvent.date !== secondEvent.date) return false;
  const firstStart = minutesOf(firstEvent.start_time);
  const secondStart = minutesOf(secondEvent.start_time);
  const firstEnd = firstStart + (firstEvent.duration_minutes ?? 60);
  const secondEnd = secondStart + (secondEvent.duration_minutes ?? 60);
  return firstStart < secondEnd && secondStart < firstEnd;
}

const IMPLEMENTATIONS = {
  get_weather(world, { city, unit = "celsius" }) {
    const entry = world.weather[city.toLowerCase().split(",")[0].trim()];
    if (!entry) throw new ToolFailure(`no weather station for ${city}`);
    const temperature = unit === "fahrenheit" ? roundTo(entry.temperature_celsius * 9 / 5 + 32, 1) : entry.temperature_celsius;
    return { city, temperature, unit, conditions: entry.conditions, wind_kmh: entry.wind_kmh };
  },
  convert_units(world, { value, from_unit: fromUnit, to_unit: toUnit }) {
    return { value: roundTo(convertUnits(value, fromUnit, toUnit), 4), unit: toUnit };
  },
  get_exchange_rate(world, { base, quote }) {
    const baseRate = world.euroRates[base];
    const quoteRate = world.euroRates[quote];
    if (!baseRate || !quoteRate) throw new ToolFailure(`no rate for ${base}/${quote}`);
    return { base, quote, rate: roundTo(quoteRate / baseRate, 4), date: BENCHMARK_DATE };
  },
  calculate(world, { expression }) {
    return { result: roundTo(evaluateArithmetic(expression), 6) };
  },
  list_calendar_events(world, { date }) {
    return { date, events: world.calendar.filter((event) => event.date === date) };
  },
  create_calendar_event(world, argumentsObject) {
    const event = { id: `evt-${world.nextEventNumber++}`, duration_minutes: 60, attendees: [], ...argumentsObject };
    world.calendar.push(event);
    return { created: event.id };
  },
  delete_calendar_event(world, { event_id: eventId }) {
    const index = world.calendar.findIndex((event) => event.id === eventId);
    if (index === -1) throw new ToolFailure(`no event with id ${eventId}`);
    const [removed] = world.calendar.splice(index, 1);
    return { deleted: removed.id, title: removed.title };
  },
  search_contacts(world, { query }) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = world.contacts.filter((contact) => {
      const haystack = `${contact.name} ${contact.company}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
    return { contacts: matches };
  },
  send_email(world, argumentsObject) {
    world.emails.push(structuredClone(argumentsObject));
    return { sent: true, message_id: `msg-${world.emails.length}` };
  },
  list_files(world, { folder }) {
    const prefix = folder.endsWith("/") ? folder : `${folder}/`;
    const entries = Object.keys(world.files).filter((path) => path.startsWith(prefix)).map((path) => path.slice(prefix.length));
    const names = [...new Set(entries.map((entry) => (entry.includes("/") ? `${entry.split("/")[0]}/` : entry)))];
    return { folder, entries: names.sort() };
  },
  read_file(world, { path }) {
    if (!(path in world.files)) throw new ToolFailure(`no file at ${path}`);
    return { path, content: world.files[path] };
  },
  write_file(world, { path, content }) {
    world.files[path] = content;
    return { written: path, bytes: Buffer.byteLength(content) };
  },
  search_flights(world, { origin, destination, date }) {
    const flights = world.flights
      .filter((flight) => flight.origin === origin && flight.destination === destination && flight.date === date)
      .map(({ id, departs, arrives, price_eur: priceEur }) => ({ id, departs, arrives, price_eur: priceEur }));
    return { origin, destination, date, flights };
  },
  book_flight(world, { flight_id: flightId, passenger_name: passengerName }) {
    const flight = world.flights.find((candidate) => candidate.id === flightId);
    if (!flight) throw new ToolFailure(`no flight with id ${flightId}`);
    world.bookings.push({ flight_id: flightId, passenger_name: passengerName });
    return { booked: flightId, confirmation: `BK${4100 + world.bookings.length}` };
  },
  lookup_order(world, { order_id: orderId }) {
    const order = world.orders[orderId];
    if (!order) throw new ToolFailure(`no order ${orderId}`);
    return { order_id: orderId, ...order };
  },
  issue_refund(world, { order_id: orderId, amount, reason }) {
    const order = world.orders[orderId];
    if (!order) throw new ToolFailure(`no order ${orderId}`);
    if (amount > order.total_eur) throw new ToolFailure(`refund ${amount} is more than the order total ${order.total_eur}`);
    world.refunds.push({ order_id: orderId, amount, reason });
    return { refunded: amount, order_id: orderId };
  },
  set_timer(world, argumentsObject) {
    world.timers.push(structuredClone(argumentsObject));
    return { started: true, minutes: argumentsObject.minutes };
  },
  get_stock_price(world, { ticker }) {
    const stock = world.stocks[ticker];
    if (!stock) throw new ToolFailure(`unknown ticker ${ticker}`);
    return { ticker, ...stock };
  },
  translate_text(world, { text, target_language: targetLanguage }) {
    return { translation: `[${targetLanguage}] ${text}` };
  },
};

// Returns { output, isError } with the output as a JSON string.
export function executeTool(world, toolName, argumentsObject) {
  const implementation = IMPLEMENTATIONS[toolName];
  if (!implementation) return { output: JSON.stringify({ error: `unknown tool ${toolName}` }), isError: true };
  try {
    return { output: JSON.stringify(implementation(world, argumentsObject)), isError: false };
  } catch (error) {
    if (error instanceof ToolFailure) return { output: JSON.stringify({ error: error.message }), isError: true };
    throw error;
  }
}

export function hasImplementation(toolName) {
  return toolName in IMPLEMENTATIONS;
}
