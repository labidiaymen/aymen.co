// Replays scripted answers from a fixture, for tests. It goes through the
// Anthropic adapter's request builder and response parser, so the tests also
// cover how conversations are written to and read from that wire format.
//
// Fixture shape:
// {
//   "providerModel": "mock-model-1",
//   "tasks": {
//     "<task id>": [ turn, turn ],                  same script for every attempt
//     "<task id>": { "byAttempt": [[turn], [turn]] } one script per attempt, cycled
//   }
// }
// A turn: { "text": "...", "toolCalls": [{ "name": "...", "arguments": {} }],
//           "stopReason": "end_turn", "usage": { "inputTokens": 0, "outputTokens": 0 },
//           "latencyMs": 900 }

import { buildRequestBody, parseResponse } from "./anthropic.mjs";

function checkConversationShape(body) {
  const messages = body.messages;
  if (messages[0]?.role !== "user") throw new Error("mock: the first message must come from the user");
  messages.forEach((message, index) => {
    if (message.role !== "assistant" || !Array.isArray(message.content)) return;
    const callIds = message.content.filter((block) => block.type === "tool_use").map((block) => block.id);
    if (callIds.length === 0) return;
    const next = messages[index + 1];
    if (!next) return;
    const answeredIds = Array.isArray(next.content) ? next.content.filter((block) => block.type === "tool_result").map((block) => block.tool_use_id) : [];
    const unanswered = callIds.filter((id) => !answeredIds.includes(id));
    if (next.role !== "user" || unanswered.length) throw new Error(`mock: tool calls ${unanswered.join(", ")} have no tool_result in the next user message`);
  });
}

export function createMockProvider({ fixture }) {
  if (!fixture || typeof fixture.tasks !== "object") throw new Error("mock: the fixture needs a tasks object");
  const requests = [];
  let callCounter = 0;

  return {
    name: "mock",
    cacheWriteMultiplier: 1.25,
    requests,
    checkReady() {},
    async send(request) {
      const body = buildRequestBody(request);
      checkConversationShape(body);
      requests.push({ context: request.context, body });

      const { taskId, attemptIndex, turnIndex } = request.context;
      const entry = fixture.tasks[taskId];
      const script = !entry ? [] : Array.isArray(entry) ? entry : entry.byAttempt[attemptIndex % entry.byAttempt.length];
      const turn = script[turnIndex] || { text: "No scripted answer for this turn." };

      const content = [];
      if (turn.text) content.push({ type: "text", text: turn.text });
      for (const call of turn.toolCalls || []) {
        callCounter += 1;
        content.push({ type: "tool_use", id: `toolu_mock_${callCounter}`, name: call.name, input: call.arguments ?? {} });
      }
      const responseBody = {
        id: `msg_mock_${requests.length}`,
        type: "message",
        role: "assistant",
        model: fixture.providerModel || request.model,
        content,
        stop_reason: turn.stopReason || ((turn.toolCalls || []).length ? "tool_use" : "end_turn"),
        usage: {
          input_tokens: turn.usage?.inputTokens ?? 800,
          output_tokens: turn.usage?.outputTokens ?? 80,
          cache_read_input_tokens: turn.usage?.cacheReadTokens ?? 0,
          cache_creation_input_tokens: turn.usage?.cacheWriteTokens ?? 0,
        },
      };
      return { ...parseResponse(responseBody), latencyMs: turn.latencyMs ?? 900 };
    },
  };
}
