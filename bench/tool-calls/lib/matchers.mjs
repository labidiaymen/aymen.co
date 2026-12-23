// Expected values in the task files. A plain value must be equal (strings
// ignore case and surrounding spaces). An object whose keys start with "$" is
// a matcher; any other object matches when each of its keys matches.
//
//   { "$contains": "landlord" }            substring, ignoring case
//   { "$containsAny": ["feb", "02-03"] }    at least one substring
//   { "$containsAll": ["625", "75"] }       every substring
//   { "$oneOf": ["09:00", "11:00"] }        equal to one of the values
//   { "$approx": 12.9, "$tolerance": 0.01 } number within the tolerance
//   { "$between": ["09:00", "12:00"] }      inclusive range, numbers or strings
//   { "$includes": "a@b.co" }               an array with a matching item
//   { "$all": [matcher, matcher] }          every matcher
//   { "$present": true } / { "$absent": true }

function normalizeText(value) {
  return String(value).trim().toLowerCase();
}

function isMatcher(expected) {
  return expected && typeof expected === "object" && !Array.isArray(expected) && Object.keys(expected).some((key) => key.startsWith("$"));
}

export function describeExpected(expected) {
  return JSON.stringify(expected);
}

// Returns null when the value matches, otherwise a short reason.
export function matchValue(actual, expected, location = "value") {
  if (isMatcher(expected)) return matchWithOperator(actual, expected, location);

  if (expected && typeof expected === "object" && !Array.isArray(expected)) {
    if (!actual || typeof actual !== "object") return `${location} is missing`;
    for (const [key, expectedValue] of Object.entries(expected)) {
      const reason = matchValue(actual[key], expectedValue, `${location}.${key}`);
      if (reason) return reason;
    }
    return null;
  }

  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || actual.length !== expected.length) return `${location} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`;
    for (let index = 0; index < expected.length; index += 1) {
      const reason = matchValue(actual[index], expected[index], `${location}[${index}]`);
      if (reason) return reason;
    }
    return null;
  }

  if (typeof expected === "number") {
    return typeof actual === "number" && Math.abs(actual - expected) < 1e-9 ? null : `${location} is ${JSON.stringify(actual)}, expected ${expected}`;
  }
  if (typeof expected === "string") {
    return typeof actual === "string" && normalizeText(actual) === normalizeText(expected) ? null : `${location} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`;
  }
  return actual === expected ? null : `${location} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`;
}

function matchWithOperator(actual, expected, location) {
  const shown = JSON.stringify(actual);
  if ("$present" in expected) return actual === undefined ? `${location} is missing` : null;
  if ("$absent" in expected) return actual === undefined ? null : `${location} should be absent, got ${shown}`;
  if ("$all" in expected) {
    for (const part of expected.$all) {
      const reason = matchValue(actual, part, location);
      if (reason) return reason;
    }
    return null;
  }
  if ("$contains" in expected) {
    return typeof actual === "string" && normalizeText(actual).includes(normalizeText(expected.$contains))
      ? null : `${location} is ${shown}, expected it to contain ${JSON.stringify(expected.$contains)}`;
  }
  if ("$containsAny" in expected) {
    return typeof actual === "string" && expected.$containsAny.some((part) => normalizeText(actual).includes(normalizeText(part)))
      ? null : `${location} is ${shown}, expected one of ${JSON.stringify(expected.$containsAny)} in it`;
  }
  if ("$containsAll" in expected) {
    const missing = typeof actual === "string" ? expected.$containsAll.filter((part) => !normalizeText(actual).includes(normalizeText(part))) : expected.$containsAll;
    return missing.length === 0 ? null : `${location} is ${shown}, missing ${JSON.stringify(missing)}`;
  }
  if ("$oneOf" in expected) {
    return expected.$oneOf.some((option) => matchValue(actual, option) === null)
      ? null : `${location} is ${shown}, expected one of ${JSON.stringify(expected.$oneOf)}`;
  }
  if ("$approx" in expected) {
    const tolerance = expected.$tolerance ?? 1e-6;
    return typeof actual === "number" && Math.abs(actual - expected.$approx) <= tolerance
      ? null : `${location} is ${shown}, expected ${expected.$approx} (within ${tolerance})`;
  }
  if ("$between" in expected) {
    const [lowest, highest] = expected.$between;
    const comparable = typeof lowest === "number" ? typeof actual === "number" : typeof actual === "string";
    return comparable && actual >= lowest && actual <= highest
      ? null : `${location} is ${shown}, expected between ${JSON.stringify(lowest)} and ${JSON.stringify(highest)}`;
  }
  if ("$includes" in expected) {
    return Array.isArray(actual) && actual.some((item) => matchValue(item, expected.$includes) === null)
      ? null : `${location} is ${shown}, expected it to include ${JSON.stringify(expected.$includes)}`;
  }
  return `unknown matcher ${JSON.stringify(expected)} at ${location}`;
}

// Numbers written in a reply, with thousands separators removed:
// "1,516.50 dinars" gives [1516.5].
export function numbersInText(text) {
  const cleaned = String(text || "").replace(/(\d)[,\u00a0\u202f ](?=\d{3}\b)/g, "$1");
  return [...cleaned.matchAll(/-?\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));
}
