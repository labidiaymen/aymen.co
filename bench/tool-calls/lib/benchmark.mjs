// Runs every task --repeat times and builds the report object.

import { runAttempt } from "./attempt.mjs";
import { scoreAttempt } from "./scoring.mjs";

export const RUNNER_VERSION = "1.0.0";

function trim(text, limit) {
  const value = typeof text === "string" ? text : JSON.stringify(text);
  return value.length > limit ? `${value.slice(0, limit - 3)}...` : value;
}

export function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((first, second) => first - second);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const roundTo = (value, decimals) => Math.round(value * 10 ** decimals) / 10 ** decimals;

export function costOfUsage(usage, prices, cacheWriteMultiplier) {
  const cachePrice = prices.cache ?? prices.input;
  return (
    usage.inputTokens * prices.input +
    usage.outputTokens * prices.out +
    usage.cacheReadTokens * cachePrice +
    usage.cacheWriteTokens * prices.input * cacheWriteMultiplier
  ) / 1e6;
}

function addUsage(total, usage) {
  for (const key of Object.keys(total)) total[key] += usage[key] || 0;
  return total;
}

const emptyUsage = () => ({ inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 });

// A short record of what happened, for a failing task.
function transcriptOf(attempt, reason) {
  return {
    reason,
    calls: attempt.calls.map((call) => ({
      tool: call.name,
      arguments: trim(call.arguments, 240),
      result: trim(call.output, 160),
      ...(call.isError ? { error: true } : {}),
    })),
    finalText: trim(attempt.finalText || "", 400),
    endedBy: attempt.endedBy,
  };
}

function rate(passed, attempts) {
  return attempts ? roundTo(passed / attempts, 4) : null;
}

export async function runBenchmark({ taskSet, provider, modelId, providerModel, repeat, only, prices, onProgress = () => {} }) {
  const tasks = only ? taskSet.tasks.filter((task) => only.includes(task.id)) : taskSet.tasks;
  if (tasks.length === 0) throw new Error(`no task matches ${only}`);

  const taskResults = [];
  const providerModelsSeen = new Set();
  const requestLatencies = [];
  const attemptLatencies = [];
  const totalUsage = emptyUsage();
  let providerErrors = 0;

  for (const task of tasks) {
    const result = { id: task.id, group: task.group, passed: 0, attempts: repeat, failures: [], latenciesMs: [] };
    for (let attemptIndex = 0; attemptIndex < repeat; attemptIndex += 1) {
      let attempt;
      try {
        attempt = await runAttempt({ task, toolCatalogue: taskSet.toolCatalogue, provider, providerModel, attemptIndex });
      } catch (error) {
        providerErrors += 1;
        const reason = `provider error: ${trim(error.message, 200)}`;
        result.failures.push({ attempt: attemptIndex + 1, reason, transcript: { reason, calls: [], finalText: "", endedBy: "error" } });
        onProgress({ task, attemptIndex, passed: false, reason });
        continue;
      }
      const attemptUsage = attempt.requests.reduce((total, request) => addUsage(total, request.usage), emptyUsage());
      addUsage(totalUsage, attemptUsage);
      const attemptMilliseconds = attempt.requests.reduce((total, request) => total + request.latencyMs, 0);
      result.latenciesMs.push(attemptMilliseconds);
      attemptLatencies.push(attemptMilliseconds);
      for (const request of attempt.requests) {
        requestLatencies.push(request.latencyMs);
        if (request.providerModel) providerModelsSeen.add(request.providerModel);
      }

      const score = scoreAttempt(task, attempt);
      if (score.passed) result.passed += 1;
      else result.failures.push({ attempt: attemptIndex + 1, reason: score.reason, transcript: transcriptOf(attempt, score.reason) });
      onProgress({ task, attemptIndex, passed: score.passed, reason: score.reason });
    }
    taskResults.push(result);
  }

  const groups = taskSet.groups
    .map((group) => {
      const inGroup = taskResults.filter((result) => result.group === group.id);
      const passed = inGroup.reduce((total, result) => total + result.passed, 0);
      const attempts = inGroup.reduce((total, result) => total + result.attempts, 0);
      return { id: group.id, title: group.title, tasks: inGroup.length, passed, attempts, passRate: rate(passed, attempts) };
    })
    .filter((group) => group.tasks > 0);

  const passed = taskResults.reduce((total, result) => total + result.passed, 0);
  const attempts = taskResults.reduce((total, result) => total + result.attempts, 0);
  const totalCost = costOfUsage(totalUsage, prices, provider.cacheWriteMultiplier);

  return {
    runnerVersion: RUNNER_VERSION,
    runDate: new Date().toISOString(),
    model: modelId,
    provider: provider.name,
    providerModelRequested: providerModel,
    providerModelsReturned: [...providerModelsSeen].sort(),
    tasksHash: taskSet.tasksHash,
    repeat,
    partial: Boolean(only),
    taskCount: tasks.length,
    overall: { passed, attempts, passRate: rate(passed, attempts) },
    groups,
    speed: {
      medianTaskMs: attemptLatencies.length ? Math.round(median(attemptLatencies)) : null,
      medianRequestMs: requestLatencies.length ? Math.round(median(requestLatencies)) : null,
      requests: requestLatencies.length,
    },
    usage: totalUsage,
    cost: {
      totalUsd: roundTo(totalCost, 4),
      perAttemptUsd: attempts ? roundTo(totalCost / attempts, 5) : null,
      pricesPerMillionTokens: { input: prices.input, output: prices.out, cachedInput: prices.cache ?? null },
      pricesPulled: prices.pulled ?? null,
    },
    providerErrors,
    tasks: taskResults.map((result) => ({
      id: result.id,
      group: result.group,
      passed: result.passed,
      attempts: result.attempts,
      passRate: rate(result.passed, result.attempts),
      medianMs: result.latenciesMs.length ? Math.round(median(result.latenciesMs)) : null,
      // One trimmed transcript per failing task: the first failed attempt.
      ...(result.failures.length
        ? { failedAttempts: result.failures.map((failure) => ({ attempt: failure.attempt, reason: failure.reason })), transcript: result.failures[0].transcript }
        : {}),
    })),
  };
}
