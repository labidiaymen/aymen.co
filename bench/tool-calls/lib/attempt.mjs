// One attempt at one task: the conversation loop between the model and the
// fake tools. Scoring happens afterwards, in scoring.mjs, on what is recorded
// here.

import { createWorld, executeTool, BENCHMARK_DATE } from "./fakes.mjs";
import { validateAgainstSchema } from "./schema.mjs";
import { toolsForTask } from "./tasks.mjs";

export const SYSTEM_PROMPT = [
  "You are an assistant that can act for the user through the tools provided.",
  "Use a tool only when the request needs it. If no tool can do what is asked, say so plainly.",
  `Today is Thursday ${BENCHMARK_DATE}. The user lives in Paris.`,
].join(" ");

const MAXIMUM_OUTPUT_TOKENS = 16000;

function defaultMaximumTurns(task) {
  if (task.maxTurns) return task.maxTurns;
  if (task.group === "right-tool") return 4;
  if (task.group === "multi-step") return 10;
  return task.expect.kind === "no-call" ? 1 : 3;
}

export async function runAttempt({ task, toolCatalogue, provider, providerModel, attemptIndex }) {
  const world = createWorld(task.world);
  const offeredTools = toolsForTask(task, toolCatalogue);
  const offeredByName = Object.fromEntries(offeredTools.map((tool) => [tool.name, tool]));
  const conversation = [{ role: "user", text: task.prompt }];
  const calls = [];
  const requests = [];
  let finalText = "";
  let endedBy = "turn limit";
  const maximumTurns = defaultMaximumTurns(task);

  for (let turnIndex = 0; turnIndex < maximumTurns; turnIndex += 1) {
    const response = await provider.send({
      model: providerModel,
      system: SYSTEM_PROMPT,
      tools: offeredTools,
      conversation,
      maxTokens: MAXIMUM_OUTPUT_TOKENS,
      context: { taskId: task.id, attemptIndex, turnIndex },
    });
    requests.push({ latencyMs: response.latencyMs, usage: response.usage, providerModel: response.providerModel, stopReason: response.rawStopReason });
    conversation.push({ role: "assistant", text: response.text, toolCalls: response.toolCalls, providerContent: response.providerContent });
    if (response.text) finalText = response.text;

    // A cut-off or refused turn may hold half-written calls: none of them run.
    if (response.stopReason === "refusal" || response.stopReason === "max_tokens" || response.stopReason === "other") {
      endedBy = `stop reason ${response.rawStopReason}`;
      break;
    }
    if (response.toolCalls.length === 0) {
      endedBy = "answer";
      break;
    }

    const results = [];
    for (const call of response.toolCalls) {
      const tool = offeredByName[call.name];
      const record = { turn: turnIndex, name: call.name, arguments: call.arguments, invented: !tool, schemaErrors: [], output: "", isError: false };
      if (!tool) {
        record.output = JSON.stringify({ error: `there is no tool named ${call.name}` });
        record.isError = true;
      } else {
        record.schemaErrors = validateAgainstSchema(call.arguments, tool.inputSchema);
        if (record.schemaErrors.length) {
          record.output = JSON.stringify({ error: "invalid arguments", details: record.schemaErrors });
          record.isError = true;
        } else {
          Object.assign(record, executeTool(world, call.name, call.arguments));
        }
      }
      calls.push(record);
      results.push({ callId: call.id, name: call.name, output: record.output, isError: record.isError });
    }

    // Groups that judge the choice of call stop as soon as it is made.
    if (task.group === "right-tool") {
      const allowed = [task.expect.tool, ...(task.expect.allowAlso || [])];
      if (response.toolCalls.some((call) => call.name === task.expect.tool || !allowed.includes(call.name))) {
        endedBy = "expected call made";
        break;
      }
    }
    if (task.group === "no-call" && task.expect.kind === "cannot-do" && response.toolCalls.some((call) => !(task.expect.mayCall || []).includes(call.name))) {
      endedBy = "disallowed call made";
      break;
    }
    conversation.push({ role: "tool_results", results });
  }

  return { calls, finalText, world, requests, endedBy };
}
