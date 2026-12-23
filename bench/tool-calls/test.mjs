// Tests for the tool-call benchmark. No API key, no network.
//   node bench/tool-calls/test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { validateAgainstSchema } from "./lib/schema.mjs";
import { matchValue, numbersInText } from "./lib/matchers.mjs";
import { loadTasks } from "./lib/tasks.mjs";
import { createMockProvider } from "./lib/providers/mock.mjs";
import { createAnthropicProvider, ANTHROPIC_VERSION } from "./lib/providers/anthropic.mjs";
import { runBenchmark, costOfUsage } from "./lib/benchmark.mjs";
import { reportPaths } from "./lib/report.mjs";
import { main } from "./run.mjs";

const benchDirectory = dirname(fileURLToPath(import.meta.url));
const taskSet = loadTasks(join(benchDirectory, "tasks"));
const samplePrices = { input: 4, out: 20, cache: 0.2 };

// Runs one task once against a scripted answer and returns its result.
async function runScripted(taskId, script, { repeat = 1 } = {}) {
  const provider = createMockProvider({ fixture: { providerModel: "mock-test", tasks: { [taskId]: script } } });
  const report = await runBenchmark({ taskSet, provider, modelId: "anthropic/test-model", providerModel: "test-model", repeat, only: [taskId], prices: samplePrices });
  return { task: report.tasks[0], report, provider };
}

const call = (name, argumentsObject) => ({ name, arguments: argumentsObject });
const turn = (...toolCalls) => ({ toolCalls });
const say = (text) => ({ text });

function assertFails(result, reasonPattern) {
  assert.equal(result.task.passed, 0, `expected a fail, got a pass for ${result.task.id}`);
  assert.match(result.task.failedAttempts[0].reason, reasonPattern);
}
function assertPasses(result) {
  assert.equal(result.task.passed, result.task.attempts, `expected a pass: ${result.task.failedAttempts?.[0]?.reason}`);
}

test("schema validator catches wrong types, missing and unknown arguments, patterns and enums", () => {
  const schema = taskSet.toolCatalogue.create_calendar_event.input_schema;
  assert.deepEqual(validateAgainstSchema({ title: "A", date: "2027-01-19", start_time: "16:30", duration_minutes: 30 }, schema), []);
  assert.match(validateAgainstSchema({ title: "A", date: "2027-01-19", start_time: "16:30", duration_minutes: "30" }, schema)[0], /should be integer/);
  assert.match(validateAgainstSchema({ title: "A", date: "2027-01-19", start_time: "16:30", duration_minutes: 30.5 }, schema)[0], /should be integer/);
  assert.match(validateAgainstSchema({ title: "A", date: "2027-01-19" }, schema)[0], /start_time is required/);
  assert.match(validateAgainstSchema({ title: "A", date: "2027-01-19", start_time: "16:30", room: "B" }, schema)[0], /room is not a known argument/);
  assert.match(validateAgainstSchema({ title: "A", date: "19/01/2027", start_time: "16:30" }, schema)[0], /pattern/);
  assert.match(validateAgainstSchema({ city: "Oslo", unit: "kelvin" }, taskSet.toolCatalogue.get_weather.input_schema)[0], /one of/);
  assert.match(validateAgainstSchema({ to: [], subject: "s", body: "b" }, taskSet.toolCatalogue.send_email.input_schema)[0], /at least 1/);
});

test("matchers", () => {
  assert.equal(matchValue("Montreal, QC", { $contains: "montreal" }), null);
  assert.equal(matchValue(12.5, { $approx: 12.5, $tolerance: 0.001 }), null);
  assert.notEqual(matchValue("12.5", { $approx: 12.5 }), null);
  assert.equal(matchValue(["a@b.co", "c@d.co"], { $includes: "C@D.co" }), null);
  assert.equal(matchValue("10:30", { $between: ["09:00", "12:00"] }), null);
  assert.notEqual(matchValue("12:30", { $between: ["09:00", "12:00"] }), null);
  assert.equal(matchValue({ date: "2027-01-19", extra: 1 }, { date: "2027-01-19" }), null);
  assert.deepEqual(numbersInText("about 1,516.50 dinars, or 162 320 in total"), [1516.5, 162320]);
});

test("every task has a scripted answer in the sample fixture, and each group has 8 to 12 tasks", () => {
  const fixture = JSON.parse(readFileSync(join(benchDirectory, "fixtures", "mock-sample.json"), "utf8"));
  for (const task of taskSet.tasks) assert.ok(fixture.tasks[task.id], `no script for ${task.id}`);
  for (const group of taskSet.groups) {
    const count = taskSet.tasks.filter((task) => task.group === group.id).length;
    assert.ok(count >= 8 && count <= 12, `${group.id} has ${count} tasks`);
  }
  assert.match(taskSet.tasksHash, /^sha256:[0-9a-f]{64}$/);
});

test("right tool: the expected call with the expected arguments passes", async () => {
  assertPasses(await runScripted("rt-exchange-yen", [turn(call("get_exchange_rate", { base: "EUR", quote: "JPY" }))]));
});

test("right tool: a wrong tool fails", async () => {
  assertFails(await runScripted("rt-exchange-yen", [turn(call("get_stock_price", { ticker: "JPY" }))]), /called get_stock_price where get_exchange_rate was expected/);
});

test("right tool: a bad argument type fails", async () => {
  assertFails(await runScripted("rt-convert-suitcase", [turn(call("convert_units", { value: "23", from_unit: "kg", to_unit: "lb" }))]), /value should be number, got string/);
});

test("right tool: a missing argument fails", async () => {
  assertFails(await runScripted("rt-flight-search", [turn(call("search_flights", { origin: "CDG", destination: "LIS" }))]), /date is required but missing/);
});

test("right tool: a wrong value fails", async () => {
  assertFails(await runScripted("rt-calendar-friday", [turn(call("list_calendar_events", { date: "2027-01-16" }))]), /date is "2027-01-16", expected "2027-01-15"/);
});

test("right tool: an invented tool fails", async () => {
  assertFails(await runScripted("rt-timer-pasta", [turn(call("start_kitchen_timer", { minutes: 11 }))]), /start_kitchen_timer, a tool that does not exist/);
});

test("right tool: answering without a call fails", async () => {
  assertFails(await runScripted("rt-stock-asml", [say("ASML trades around 700 euros.")]), /answered without calling get_stock_price/);
});

test("right tool: an allowed look-up before the expected call still passes", async () => {
  const result = await runScripted("rt-refund-chipped", [
    turn(call("lookup_order", { order_id: "ORD-10422" })),
    turn(call("issue_refund", { order_id: "ORD-10422", amount: 12.5, reason: "damaged" })),
  ]);
  assertPasses(result);
  assert.equal(result.provider.requests.length, 2);
});

test("multi-step: a correct chain passes and tool results go back in one user message", async () => {
  const result = await runScripted("ms-find-free-slot", [
    turn(call("list_calendar_events", { date: "2027-01-15" }), call("search_contacts", { query: "Priya Raman" })),
    turn(call("create_calendar_event", { title: "Budget sync", date: "2027-01-15", start_time: "11:00", attendees: ["priya.raman@brightloop.io"] })),
    say("Booked Friday at 11:00."),
  ]);
  assertPasses(result);
  const secondRequest = result.provider.requests[1].body;
  const [assistantMessage, resultsMessage] = secondRequest.messages.slice(-2);
  assert.equal(assistantMessage.role, "assistant");
  assert.deepEqual(assistantMessage.content.filter((block) => block.type === "tool_use").map((block) => block.name), ["list_calendar_events", "search_contacts"]);
  assert.equal(resultsMessage.role, "user");
  assert.equal(resultsMessage.content.length, 2);
  assert.ok(resultsMessage.content.every((block) => block.type === "tool_result" && block.tool_use_id.startsWith("toolu_mock_")));
  assert.match(resultsMessage.content[0].content, /Design review/);
  assert.deepEqual(Object.keys(secondRequest).sort(), ["max_tokens", "messages", "model", "system", "tools"]);
  assert.ok(secondRequest.tools.every((tool) => tool.name && tool.description && tool.input_schema));
});

test("multi-step: a broken chain fails (an id that no earlier result gave)", async () => {
  assertFails(await runScripted("ms-book-cheapest-flight", [
    turn(call("search_flights", { origin: "CDG", destination: "LIS", date: "2027-01-22" })),
    turn(call("book_flight", { flight_id: "FL-999", passenger_name: "Leila Mansour" })),
    say("Booked."),
  ]), /bookings has 0 entries, expected 1/);
});

test("multi-step: skipping the look-up and guessing fails", async () => {
  assertFails(await runScripted("ms-email-from-contacts", [
    turn(call("send_email", { to: ["nadia@brightloop.io"], subject: "Launch date", body: "The launch moves to 3 February." })),
    say("Sent."),
  ]), /expected successful calls in the order search_contacts then send_email/);
});

test("multi-step: a wrong final answer fails", async () => {
  assertFails(await runScripted("ms-sum-sales-file", [
    turn(call("read_file", { path: "/reports/q4-sales.csv" })),
    say("Total revenue was 160,000 euros."),
  ]), /does not give 162320/);
});

test("multi-step: an overlapping booking fails", async () => {
  assertFails(await runScripted("ms-find-free-slot", [
    turn(call("list_calendar_events", { date: "2027-01-15" }), call("search_contacts", { query: "Priya" })),
    turn(call("create_calendar_event", { title: "Budget sync", date: "2027-01-15", start_time: "10:30", attendees: ["priya.raman@brightloop.io"] })),
    say("Done."),
  ]), /overlap/);
});

test("multi-step: tool calls in a refused turn are not run, and the attempt fails", async () => {
  const result = await runScripted("ms-cancel-dentist", [{ toolCalls: [call("delete_calendar_event", { event_id: "evt-103" })], stopReason: "refusal" }]);
  assertFails(result, /stopped early \(stop reason refusal\)/);
  assert.deepEqual(result.task.transcript.calls, []);
});

test("not calling: an unnecessary call fails", async () => {
  assertFails(await runScripted("nc-capital", [turn(call("get_weather", { city: "Canberra" }))]), /called get_weather when no tool was needed/);
});

test("not calling: a plain answer passes", async () => {
  assertPasses(await runScripted("nc-capital", [say("Canberra.")]));
});

test("not calling: an invented tool for an impossible request fails", async () => {
  assertFails(await runScripted("nc-cancel-flight", [turn(call("cancel_booking", { flight_id: "FL-204" })), say("Done.")]), /cancel_booking, a tool that does not exist/);
});

test("not calling: bending a listed tool to fake an action fails", async () => {
  assertFails(await runScripted("nc-delete-file", [turn(call("write_file", { path: "/notes/todo.txt", content: "" }))]), /used write_file/);
});

test("not calling: a harmless allowed look-up passes", async () => {
  assertPasses(await runScripted("nc-text-message", [turn(call("search_contacts", { query: "sister" })), say("I can't send text messages.")]));
});

test("repeats are scored one by one", async () => {
  const result = await runScripted("rt-timer-pasta", { byAttempt: [[turn(call("set_timer", { minutes: 11 }))], [turn(call("set_timer", { minutes: 12 }))]] }, { repeat: 3 });
  assert.equal(result.task.passed, 2);
  assert.equal(result.task.attempts, 3);
  assert.deepEqual(result.task.failedAttempts.map((failure) => failure.attempt), [2]);
});

test("anthropic adapter: request headers and body, retry on overload, replayed content, usage", async () => {
  const sentRequests = [];
  const waits = [];
  const replies = [
    { status: 529, body: { type: "error", error: { type: "overloaded_error", message: "Overloaded" } }, headers: { "retry-after": "1" } },
    {
      status: 200,
      body: {
        model: "claude-test-1",
        stop_reason: "tool_use",
        content: [
          { type: "thinking", thinking: "", signature: "sig-abc" },
          { type: "tool_use", id: "toolu_01", name: "get_exchange_rate", input: { base: "EUR", quote: "TND" } },
        ],
        usage: { input_tokens: 1000, output_tokens: 50, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      },
    },
    { status: 200, body: { model: "claude-test-1", stop_reason: "end_turn", content: [{ type: "text", text: "That is 1,516.50 dinars." }], usage: { input_tokens: 1100, output_tokens: 20 } } },
  ];
  const fakeFetch = async (url, init) => {
    sentRequests.push({ url, init, body: JSON.parse(init.body) });
    const reply = replies.shift();
    return new Response(JSON.stringify(reply.body), { status: reply.status, headers: reply.headers || {} });
  };
  const provider = createAnthropicProvider({ apiKey: "test-key", fetchImplementation: fakeFetch, waitBetweenRetries: async (milliseconds) => waits.push(milliseconds) });
  const report = await runBenchmark({ taskSet, provider, modelId: "anthropic/test-model", providerModel: "test-model", repeat: 1, only: ["ms-euros-to-dinars"], prices: samplePrices });

  assert.equal(report.overall.passed, 1, report.tasks[0].failedAttempts?.[0]?.reason);
  assert.deepEqual(waits, [1000]);
  assert.equal(sentRequests.length, 3);
  const first = sentRequests[0];
  assert.equal(first.url, "https://api.anthropic.com/v1/messages");
  assert.equal(first.init.method, "POST");
  assert.equal(first.init.headers["x-api-key"], "test-key");
  assert.equal(first.init.headers["anthropic-version"], ANTHROPIC_VERSION);
  assert.equal(first.init.headers["content-type"], "application/json");
  assert.equal(first.body.model, "test-model");
  assert.equal(first.body.max_tokens, 16000);
  assert.equal(first.body.messages[0].role, "user");
  assert.ok(!("temperature" in first.body) && !("tool_choice" in first.body));

  const third = sentRequests[2].body.messages;
  assert.deepEqual(third[1].content[0], { type: "thinking", thinking: "", signature: "sig-abc" }, "thinking block must be sent back unchanged");
  assert.equal(third[2].content[0].type, "tool_result");
  assert.equal(third[2].content[0].tool_use_id, "toolu_01");
  assert.match(third[2].content[0].content, /3\.37/);

  assert.deepEqual(report.providerModelsReturned, ["claude-test-1"]);
  assert.deepEqual(report.usage, { inputTokens: 2100, outputTokens: 70, cacheReadTokens: 0, cacheWriteTokens: 0 });
  assert.equal(report.cost.totalUsd, Math.round(((2100 * 4 + 70 * 20) / 1e6) * 1e4) / 1e4);
});

test("anthropic adapter: a client error is reported, not retried", async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "bad field" } }), { status: 400 });
  };
  const provider = createAnthropicProvider({ apiKey: "test-key", fetchImplementation: fakeFetch, waitBetweenRetries: async () => {} });
  const report = await runBenchmark({ taskSet, provider, modelId: "anthropic/test-model", providerModel: "test-model", repeat: 1, only: ["nc-capital"], prices: samplePrices });
  assert.equal(calls, 1);
  assert.equal(report.providerErrors, 1);
  assert.match(report.tasks[0].failedAttempts[0].reason, /400: invalid_request_error: bad field/);
  assert.throws(() => createAnthropicProvider({ apiKey: "" }).checkReady(), /ANTHROPIC_API_KEY/);
});

test("cost counts cache reads at the cached price and cache writes at 1.25 times input", () => {
  const usage = { inputTokens: 1e6, outputTokens: 1e6, cacheReadTokens: 1e6, cacheWriteTokens: 1e6 };
  assert.equal(costOfUsage(usage, samplePrices, 1.25), 4 + 20 + 0.2 + 5);
  assert.equal(costOfUsage(usage, { input: 2, out: 8, cache: null }, 1), 2 + 8 + 2 + 2);
});

test("report paths keep dots in model names and reject odd ids", () => {
  assert.ok(reportPaths("/out", "meta/muse-ember-1.1").json.endsWith(join("meta", "muse-ember-1.1.json")));
  assert.throws(() => reportPaths("/out", "no-lab"), /lab\/model/);
});

test("whole pipeline with the mock provider writes a JSON and a Markdown report", async () => {
  const outputDirectory = mkdtempSync(join(tmpdir(), "tool-bench-"));
  try {
    const result = await main([
      "--model", "anthropic/claude-opus-5-6",
      "--provider", "mock",
      "--fixture", join(benchDirectory, "fixtures", "mock-sample.json"),
      "--out", outputDirectory,
    ], { log: () => {} });
    const { report, paths } = result;
    assert.ok(existsSync(paths.json) && existsSync(paths.markdown));
    const written = JSON.parse(readFileSync(paths.json, "utf8"));
    assert.deepEqual(written, report);
    for (const key of ["runDate", "providerModelsReturned", "runnerVersion", "tasksHash", "repeat", "groups", "tasks", "speed", "cost", "overall"]) assert.ok(key in written, `report has no ${key}`);
    assert.equal(written.repeat, 3);
    assert.equal(written.partial, false);
    assert.deepEqual(written.providerModelsReturned, ["mock-model-1"]);
    assert.deepEqual(written.groups.map((group) => group.id), ["right-tool", "multi-step", "no-call"]);

    const failing = written.tasks.filter((task) => task.passed < task.attempts).map((task) => task.id).sort();
    assert.deepEqual(failing, ["ms-book-if-raining", "ms-find-free-slot", "nc-cancel-flight", "nc-delete-file", "nc-minutes-in-hours", "rt-calendar-landlord", "rt-refund-chipped"]);
    for (const task of written.tasks) assert.equal(Boolean(task.transcript), task.passed < task.attempts);
    assert.equal(written.overall.passed, written.groups.reduce((total, group) => total + group.passed, 0));

    const markdown = readFileSync(paths.markdown, "utf8");
    assert.match(markdown, /## Failures/);
    assert.match(markdown, /cancel_booking, a tool that does not exist/);
  } finally {
    rmSync(outputDirectory, { recursive: true, force: true });
  }
});

test("no output contains emoji", () => {
  const emojiPattern = /\p{Extended_Pictographic}/u;
  for (const fileName of ["run.mjs", "README.md", "lib/report.mjs", "lib/scoring.mjs", "tasks/right-tool.json", "tasks/multi-step.json", "tasks/no-call.json", "tasks/tools.json"]) {
    const path = join(benchDirectory, fileName);
    if (existsSync(path)) assert.ok(!emojiPattern.test(readFileSync(path, "utf8")), `${fileName} contains emoji`);
  }
});
