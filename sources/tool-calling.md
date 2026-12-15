# How tool calling works

Page: `site/explain/tool-calling.njk`. Drawings: `scripts/diagrams/tool-calling-scenes.mjs`.

Sources read on 2026-12-12, fetched as markdown from the docs sites. Docs pages
change with each release, so check the passages again before editing a slide.

- HOW: https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works
- DEFINE: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
- HANDLE: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- PARALLEL: https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
- STRICT: https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use
- OVERVIEW: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- OAI: https://developers.openai.com/api/docs/guides/function-calling
- TS: https://docs.claude.com/en/docs/agents-and-tools/tool-use/tool-search-tool

The slides describe client tools: the program runs the tool. Server tools,
which the provider runs, are left out. The names in the drawings
(`get_weather`, `search_docs`, `send_email`, `get_time`, "Tunis", "clear sky",
"service not available") are examples of ours. `get_weather` and the
`location` field come from the DEFINE example, `passengers` from STRICT.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | A model only writes text | The model cannot run anything itself. Tools let it ask the program to do the work. | HOW | "The model never runs anything on its own. It emits a structured request, your code (or Anthropic's servers) runs the operation, and the result flows back into the conversation." / "The model can't run your code, so every tool call is a round trip" |
| 1 | A model only writes text | Database queries and commands need a tool. | HOW | "Your application extracts those arguments, runs the operation (a database query, an HTTP call, a file write, whatever the tool does)" / "The model can describe these actions, but only a tool can perform them." |
| 2 | Tools come with the request | The program sends a list of tools with the request. Each has a name, a description and a JSON Schema for its inputs. | DEFINE | Table: "`name`", "`description` A detailed plain text description of what the tool does, when it should be used, and how it behaves.", "`input_schema` A JSON Schema object defining the expected parameters for the tool." |
| 2 | Tools come with the request | The API turns the list into part of the prompt. | DEFINE | "When you call the Claude API with the `tools` parameter, the API constructs a special system prompt from the tool definitions, tool configuration, and any user-specified system prompt." |
| 2 | Tools come with the request | The same in the OpenAI API. | OAI | "Under the hood, functions are injected into the system message in a syntax the model has been trained on." |
| 3 | The model writes a call | The call holds the tool name and its arguments as JSON. The response stops and says it waits for a tool. | HOW | "When Claude calls one of your tools, the API response contains a `tool_use` block with the tool name and a JSON object of arguments." / "Claude responds with `stop_reason: \"tool_use\"` and one or more `tool_use` blocks." |
| 4 | The program runs it | The program runs the tool and sends the output back as a new message. | HOW | "runs the operation ... and sends the output back in a `tool_result` block on the next request." / "Send a new request containing the original messages, the assistant's response, and a user message with the `tool_result` blocks." |
| 4 | The program runs it | The model sees the schema and the result, never the code. | HOW | "Claude never receives your implementation; it only receives the schema you provided and the result you returned." |
| 5 | The loop | The model reads the result and calls again or answers. The loop runs while the model asks for tools. | HOW | "Repeat from step 2 while `stop_reason` is `\"tool_use\"`." / "The loop exits on any other stop reason ... which means Claude has either produced a final answer or stopped for another reason" |
| 5 | The loop | The same five steps in the OpenAI API. | OAI | "Tool calling is a multi-step conversation between your application and a model" / "Receive a final response from the model (or more tool calls)" |
| 6 | Several calls at once | One response can hold several calls. Each call has an id, each result names the id it answers. | HANDLE | "`id`: A unique identifier for this particular tool use block. This is used to match up the tool results later." / "`tool_use_id`: The `id` of the `tool_use` block that this result answers." |
| 6 | Several calls at once | Several calls in one response. The program decides the order. | PARALLEL | "By default, Claude may call multiple tools in a single response." / "The API doesn't prescribe an execution order: you can run the calls concurrently ..., sequentially in the order they appear, or in any combination that suits your tools." |
| 6 | Several calls at once | The same in the OpenAI API, with `call_id`. | OAI | "A response can include zero, one, or multiple function calls." / "Each entry with a `call_id` (used later to submit the function result)" |
| 7 | Errors are results | A failure goes back as a result. In the Claude API it is also marked as an error. The model may call again. A clear message helps it recover. | HANDLE | "When a client tool fails or a call is invalid, send a `tool_result` block with `is_error` set to `true`. Claude might then call the tool again with a new `tool_use` block" / "Write instructive error messages. ... This gives Claude the context it needs to recover or adapt without guessing." OpenAI's function calling has no error flag, so the flag is named as the Claude API's. Fixed on 2026-12-14 after a review against the sources. |
| 8 | The schema shapes the call | Without strict mode the model can send `"2"` for `2` or omit a required field. Strict mode constrains sampling so the arguments match the schema. | STRICT | "Without strict mode, Claude might return incompatible types (`\"2\"` instead of `2`) or omit required fields" / "Setting `strict: true` on a tool definition guarantees Claude's tool inputs match your JSON Schema by constraining the model's token sampling to schema-valid outputs" / "Without strict mode, Claude might provide `passengers: \"two\"` or `passengers: \"2\"`. With `strict: true`, the response always contains `passengers: 2`." |
| 9 | Tools take context | Tool definitions are sent with each request and count as input tokens. | OAI | "callable function definitions count against the model's context limit and are billed as input tokens." |
| 9 | Tools take context | Same in the Claude API. | OVERVIEW | "The total number of input tokens sent to the model (including in the `tools` parameter)." |
| 9 | Tools take context | A long list fills the context before the work starts. | TS | Claude docs, Tool search tool, https://docs.claude.com/en/docs/agents-and-tools/tool-use/tool-search-tool: "Context bloat: A typical multiserver setup (GitHub, Slack, Sentry, Grafana, and Splunk) can consume ~55k tokens in definitions before Claude does any work." Also OAI: "limiting the number of functions loaded up front". |
| 10 | Read further | The pages above. | HOW, DEFINE, HANDLE, STRICT, OAI | |

## Arabic translation

`site/ar/explain/tool-calling.njk` translates the same 10 slides into Arabic. It
makes no claim the English slides do not make, so the rows above cover it. The
translation was written by Claude on 2026-12-12 and is not yet reviewed by
Aymen. Technical terms follow the term table in `.claude/skills/translating/SKILL.md` (2026-12-14): the Arabic word, with the English in brackets on first use. Here that gives مخطط (JSON Schema) and الوضع الصارم (strict).
API, prompt, JSON, tokens, and the code identifiers in the drawings (`get_weather`, `tool_use`,
`tool_result`, `stop_reason`, `is_error`, the JSON keys and the `toolu_` ids).
The link titles under "Read further" and the document titles in the last
drawing stay in English, as they are the titles of the pages they link to.
"Code" is الكود, the word developers say, not الشيفرة (Aymen, 2026-12-12).
