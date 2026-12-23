// Anthropic Messages API adapter, plain fetch, no SDK.
//
// Request: POST https://api.anthropic.com/v1/messages with the headers
// x-api-key, anthropic-version and content-type. Body: model, max_tokens,
// system, tools ([{ name, description, input_schema }]) and messages.
// Response: content blocks ("text", "tool_use" with id, name, input, and
// "thinking", which is sent back unchanged), stop_reason, model, and usage
// (input_tokens, output_tokens, cache_read_input_tokens,
// cache_creation_input_tokens). Tool results go back in one user message as
// "tool_result" blocks with tool_use_id, content and, on failure, is_error.

export const ANTHROPIC_ENDPOINT = "https://api.anthropic.com/v1/messages";
export const ANTHROPIC_VERSION = "2026-10-21";
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504, 529]);
const MAXIMUM_RETRIES = 4;
const REQUEST_TIMEOUT_MILLISECONDS = 300_000;

function toAnthropicMessages(conversation) {
  return conversation.map((entry) => {
    if (entry.role === "user") return { role: "user", content: entry.text };
    if (entry.role === "assistant") {
      // The provider's own content is replayed as it came, thinking blocks included.
      if (entry.providerContent) return { role: "assistant", content: entry.providerContent };
      const content = [];
      if (entry.text) content.push({ type: "text", text: entry.text });
      for (const call of entry.toolCalls || []) content.push({ type: "tool_use", id: call.id, name: call.name, input: call.arguments });
      return { role: "assistant", content };
    }
    if (entry.role === "tool_results") {
      return {
        role: "user",
        content: entry.results.map((result) => ({
          type: "tool_result",
          tool_use_id: result.callId,
          content: result.output,
          ...(result.isError ? { is_error: true } : {}),
        })),
      };
    }
    throw new Error(`unknown conversation role ${entry.role}`);
  });
}

export function buildRequestBody({ model, system, tools, conversation, maxTokens }) {
  return {
    model,
    max_tokens: maxTokens,
    system,
    tools: tools.map((tool) => ({ name: tool.name, description: tool.description, input_schema: tool.inputSchema })),
    messages: toAnthropicMessages(conversation),
  };
}

const STOP_REASONS = {
  tool_use: "tool_calls",
  end_turn: "end",
  stop_sequence: "end",
  max_tokens: "max_tokens",
  refusal: "refusal",
};

export function parseResponse(responseBody) {
  const content = Array.isArray(responseBody.content) ? responseBody.content : [];
  const usage = responseBody.usage || {};
  return {
    text: content.filter((block) => block.type === "text").map((block) => block.text).join("\n").trim(),
    toolCalls: content
      .filter((block) => block.type === "tool_use")
      .map((block) => ({ id: block.id, name: block.name, arguments: block.input ?? {} })),
    stopReason: STOP_REASONS[responseBody.stop_reason] || "other",
    rawStopReason: responseBody.stop_reason ?? null,
    providerModel: responseBody.model ?? null,
    usage: {
      inputTokens: usage.input_tokens ?? 0,
      outputTokens: usage.output_tokens ?? 0,
      cacheReadTokens: usage.cache_read_input_tokens ?? 0,
      cacheWriteTokens: usage.cache_creation_input_tokens ?? 0,
    },
    providerContent: content,
  };
}

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

export function createAnthropicProvider({ apiKey = process.env.ANTHROPIC_API_KEY, fetchImplementation = globalThis.fetch, waitBetweenRetries = sleep } = {}) {
  return {
    name: "anthropic",
    // Five-minute cache writes are billed at 1.25 times the input price.
    cacheWriteMultiplier: 1.25,
    checkReady() {
      if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
    },
    async send(request) {
      if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
      const body = JSON.stringify(buildRequestBody(request));
      for (let attemptNumber = 0; ; attemptNumber += 1) {
        const startedAt = performance.now();
        const response = await fetchImplementation(ANTHROPIC_ENDPOINT, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": ANTHROPIC_VERSION,
          },
          body,
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MILLISECONDS),
        });
        const latencyMs = performance.now() - startedAt;
        const responseText = await response.text();
        if (response.ok) return { ...parseResponse(JSON.parse(responseText)), latencyMs };

        if (RETRYABLE_STATUSES.has(response.status) && attemptNumber < MAXIMUM_RETRIES) {
          const retryAfterSeconds = Number(response.headers.get("retry-after"));
          const waitMilliseconds = Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0 ? retryAfterSeconds * 1000 : 2000 * 2 ** attemptNumber;
          await waitBetweenRetries(waitMilliseconds);
          continue;
        }
        let message = responseText.slice(0, 300);
        try {
          const parsed = JSON.parse(responseText);
          message = `${parsed.error?.type || "error"}: ${parsed.error?.message || message}`;
        } catch {
          // Not JSON; keep the raw text.
        }
        throw new Error(`Anthropic API returned ${response.status}: ${message}`);
      }
    },
  };
}
