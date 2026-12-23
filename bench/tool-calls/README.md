# Tool-call benchmark

This measures how well a model uses tools. It gives the model a request and a few tools, answers its calls with small fake services, and checks the result with plain code. No model grades another model.

The results appear on the model's page under /experiments/models/, in the section "Tool calls, measured here".

## What it measures

There are three groups of tasks, plus speed and cost.

- **Right tool, right arguments.** One request, several tools. The model must call the expected tool, with arguments that fit the tool's JSON schema and carry the expected values. Calling another tool first is a fail. Some tasks allow a harmless look-up before the expected call.
- **Multi-step.** The task needs several calls in order, and a later call needs something an earlier one returned: a contact's email, a flight id, an event id, a number in a file. The fake services keep state, so the check reads the final state (the calendar, the bookings, the sent emails, the files) or the numbers in the final answer.
- **Knowing when not to call.** Some requests need no tool: the model must answer without calling one. Others ask for something no listed tool can do: the model must not invent a tool, and must not bend a listed tool to fake it, such as writing an empty file to "delete" one.
- **Speed and cost.** Not a separate set. Every request records its wall-clock time and the token counts from the provider's usage field. The cost uses the model's list prices in `site/_data/models.json`.

Each task runs three times by default. The report gives the pass rate per task, per group and overall, the median time per task and per request, and the total cost of the run.

## Run it

You need an Anthropic API key. Then, from the repository root:

```
export ANTHROPIC_API_KEY=...
node bench/tool-calls/run.mjs --model anthropic/claude-opus-5-6
npm run build
node scripts/check-assets.mjs
```

Then commit the two report files and push.

The `--model` value is the model's id on this site, as in `site/_data/models.json`. Other options:

- `--provider-model <name>` sends a different model name to the API. By default it is the part after the slash, here `claude-opus-5-6`.
- `--repeat <n>` sets how many times each task runs. The default is 3.
- `--only <id>,<id>` runs only those tasks, for a quick check. A partial report is not shown on the site.

A full run is 34 tasks times 3, about 170 requests. Try `--only rt-exchange-yen --repeat 1` first to check the key and see the cost of one request.

The runner writes two files:

- `site/_data/toolBench/<lab>/<model>.json`, which the model page reads.
- `site/_data/toolBench/<lab>/<model>.md`, the same report for a person, with a short transcript of each failing task.

The JSON holds the run date, the model name the API returned, the runner version, a hash of the task files, the repeat count, the results per group and per task, and, for each failing task, the calls made and why it failed.

## How tasks are scored

Tasks are data, in `tasks/`:

- `tools.json` defines every tool: name, description and JSON schema.
- `right-tool.json`, `multi-step.json` and `no-call.json` hold the tasks.

The fake services are in `lib/fakes.mjs`. They start from the same data on every attempt, so a given sequence of calls always gives the same results. The benchmark's "today" is Thursday 14 January 2027, set in the system prompt.

Every call is checked against the tool's schema before it runs. A call that does not fit gets an error back, and the model may try again. In the first group, the first call to the expected tool is the one that counts.

A turn that stops on a refusal, or on the output token limit, has its tool calls ignored. The attempt fails.

The scorers are in `lib/scoring.mjs`. The expected values use a few matchers, listed at the top of `lib/matchers.mjs`: exact values, substrings, number ranges, items in a list.

## Test it without a key

```
node bench/tool-calls/test.mjs
```

The tests run the whole pipeline with a `mock` provider that replays scripted answers, good and bad, and check that each scorer passes and fails the right cases. They also check the Anthropic adapter against a fake `fetch`.

To see a full report from the mock provider, write it somewhere outside `site/`:

```
node bench/tool-calls/run.mjs --model anthropic/claude-opus-5-6 --provider mock \
  --fixture bench/tool-calls/fixtures/mock-sample.json --out /tmp/tool-bench
```

Never commit a mock report to `site/_data/toolBench/`. Its numbers are made up.

## Adding a provider

The adapters are in `lib/providers/`. Each one turns the runner's conversation into one API's format and back; the interface is described in `lib/providers/index.mjs`. Only Anthropic exists now. An OpenAI or Google adapter would add a file there and one line in the index.

The Anthropic adapter calls the Messages API with `fetch`, sends the key as `x-api-key` and the API version `2026-10-21`, and replays the model's own content blocks, thinking included, on the next turn.

## Limits

- The task set is small: 34 tasks. One task changes a group's rate by several points.
- Results vary between runs, even with three attempts per task. Compare rates loosely.
- The provider can change the model behind the same name. The report records the name the API returned and the date, nothing more.
- The tools and services are fake and simple. Real tools return messier data.
- Latency includes the network between your machine and the provider, so it depends on where you run it.
- Requests use the provider's defaults for thinking and effort. A different setting can give different results.
