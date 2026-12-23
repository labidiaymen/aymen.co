// Every provider has the same small interface:
//
//   provider.name                 "anthropic", "mock", ...
//   provider.cacheWriteMultiplier price of a cache write as a multiple of the input price
//   provider.checkReady()         throws if a key or setting is missing
//   provider.send(request)        one model turn
//
// request:  { model, system, tools: [{ name, description, inputSchema }],
//             conversation, maxTokens, context: { taskId, attemptIndex, turnIndex } }
// conversation entries:
//   { role: "user", text }
//   { role: "assistant", text, toolCalls, providerContent }
//   { role: "tool_results", results: [{ callId, name, output, isError }] }
// response: { text, toolCalls: [{ id, name, arguments }],
//             stopReason: "tool_calls" | "end" | "max_tokens" | "refusal" | "other",
//             rawStopReason, providerModel, latencyMs, providerContent,
//             usage: { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens } }
//
// To add OpenAI or Google, write an adapter that maps this shape to its API
// and register it below.

import { createAnthropicProvider } from "./anthropic.mjs";
import { createMockProvider } from "./mock.mjs";

const FACTORIES = {
  anthropic: createAnthropicProvider,
  mock: createMockProvider,
};

// The site's lab id decides the provider unless one is named.
const PROVIDER_FOR_LAB = { anthropic: "anthropic" };

export function providerNameForModel(modelId) {
  return PROVIDER_FOR_LAB[modelId.split("/")[0]] || null;
}

export function createProvider(name, options = {}) {
  const factory = FACTORIES[name];
  if (!factory) throw new Error(`no provider adapter named "${name}" (available: ${Object.keys(FACTORIES).join(", ")})`);
  return factory(options);
}
