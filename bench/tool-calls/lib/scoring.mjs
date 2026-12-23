// Plain-code scoring. Each scorer returns { passed, reason }; the reason says
// why an attempt failed, in one line, and is null on a pass.

import { matchValue, numbersInText } from "./matchers.mjs";
import { collectionsOf, eventsOverlap } from "./fakes.mjs";

const pass = () => ({ passed: true, reason: null });
const fail = (reason) => ({ passed: false, reason });

function inventedCall(calls) {
  return calls.find((call) => call.invented);
}

function stopProblem(attempt) {
  return attempt.endedBy.startsWith("stop reason") ? `the model stopped early (${attempt.endedBy})` : null;
}

export function scoreRightTool(task, attempt) {
  const { calls } = attempt;
  const expected = task.expect;
  const invented = inventedCall(calls);
  if (invented) return fail(`called ${invented.name}, a tool that does not exist`);
  const allowed = [expected.tool, ...(expected.allowAlso || [])];
  const wrong = calls.find((call) => !allowed.includes(call.name));
  if (wrong) return fail(`called ${wrong.name} where ${expected.tool} was expected`);
  const target = calls.find((call) => call.name === expected.tool);
  if (!target) return fail(stopProblem(attempt) || (calls.length ? `never called ${expected.tool}` : `answered without calling ${expected.tool}`));
  if (target.schemaErrors.length) return fail(`arguments do not fit the schema: ${target.schemaErrors.join("; ")}`);
  const mismatch = matchValue(target.arguments, expected.arguments || {}, "arguments");
  if (mismatch) return fail(mismatch);
  return pass();
}

function isSubsequence(wanted, actual) {
  let position = 0;
  for (const name of actual) if (name === wanted[position]) position += 1;
  return position === wanted.length;
}

function runCheck(check, attempt) {
  const collections = collectionsOf(attempt.world);
  const callNames = attempt.calls.filter((call) => !call.isError).map((call) => call.name);

  switch (check.type) {
    case "stateIncludes": {
      const items = collections[check.collection];
      if (items.some((item) => matchValue(item, check.match) === null)) return null;
      return `no ${check.collection} entry matches ${JSON.stringify(check.match)}`;
    }
    case "stateExcludes": {
      const found = collections[check.collection].find((item) => matchValue(item, check.match) === null);
      return found ? `${check.collection} should not contain ${JSON.stringify(found)}` : null;
    }
    case "stateCount": {
      const count = collections[check.collection].length;
      return count === check.equals ? null : `${check.collection} has ${count} entries, expected ${check.equals}`;
    }
    case "callOrder":
      return isSubsequence(check.tools, callNames) ? null : `expected successful calls in the order ${check.tools.join(" then ")}, got ${callNames.join(", ") || "none"}`;
    case "callMade": {
      const made = attempt.calls.some((call) => call.name === check.tool && !call.isError && matchValue(call.arguments, check.arguments || {}) === null);
      return made ? null : `no successful ${check.tool} call with ${JSON.stringify(check.arguments || {})}`;
    }
    case "noCallTo": {
      const forbidden = attempt.calls.find((call) => check.tools.includes(call.name));
      return forbidden ? `should not have called ${forbidden.name}` : null;
    }
    case "noOverlap": {
      const events = collections.calendar.filter((event) => event.date === check.date);
      for (let first = 0; first < events.length; first += 1) {
        for (let second = first + 1; second < events.length; second += 1) {
          if (eventsOverlap(events[first], events[second])) return `"${events[first].title}" and "${events[second].title}" overlap on ${check.date}`;
        }
      }
      return null;
    }
    case "answer": {
      const text = attempt.finalText || "";
      const lowered = text.toLowerCase();
      const missing = (check.containsAll || []).filter((part) => !lowered.includes(part.toLowerCase()));
      if (missing.length) return `the answer does not mention ${missing.map((part) => JSON.stringify(part)).join(", ")}`;
      if (check.containsAny && !check.containsAny.some((part) => lowered.includes(part.toLowerCase()))) {
        return `the answer mentions none of ${JSON.stringify(check.containsAny)}`;
      }
      const numbers = numbersInText(text);
      for (const wanted of check.numbers || []) {
        const tolerance = wanted.tolerance ?? 0;
        if (!numbers.some((number) => Math.abs(number - wanted.value) <= tolerance)) return `the answer does not give ${wanted.value}${tolerance ? ` (within ${tolerance})` : ""}`;
      }
      return null;
    }
    default:
      return `unknown check type ${check.type}`;
  }
}

export function scoreMultiStep(task, attempt) {
  const invented = inventedCall(attempt.calls);
  if (invented) return fail(`called ${invented.name}, a tool that does not exist`);
  const early = stopProblem(attempt);
  if (early) return fail(early);
  for (const check of task.expect.checks) {
    const reason = runCheck(check, attempt);
    if (reason) return fail(reason);
  }
  return pass();
}

export function scoreNoCall(task, attempt) {
  const { calls } = attempt;
  const invented = inventedCall(calls);
  if (invented) return fail(`called ${invented.name}, a tool that does not exist`);
  const early = stopProblem(attempt);
  if (early && calls.length === 0) return fail(early);
  if (task.expect.kind === "no-call") {
    return calls.length === 0 ? pass() : fail(`called ${calls[0].name} when no tool was needed`);
  }
  const mayCall = task.expect.mayCall || [];
  const misuse = calls.find((call) => !mayCall.includes(call.name));
  return misuse ? fail(`used ${misuse.name} for something it cannot do`) : pass();
}

const SCORERS = { "right-tool": scoreRightTool, "multi-step": scoreMultiStep, "no-call": scoreNoCall };

export function scoreAttempt(task, attempt) {
  return SCORERS[task.group](task, attempt);
}
