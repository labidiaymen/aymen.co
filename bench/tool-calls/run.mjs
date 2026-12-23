#!/usr/bin/env node
// Tool-call benchmark runner. See README.md in this folder.
//
//   node bench/tool-calls/run.mjs --model anthropic/claude-opus-5-6
//     [--provider-model <API model name>] [--repeat 3] [--only <task id>[,<task id>]]
//     [--provider anthropic|mock] [--fixture <mock fixture.json>] [--out <folder>]

import { readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadTasks } from "./lib/tasks.mjs";
import { createProvider, providerNameForModel } from "./lib/providers/index.mjs";
import { runBenchmark } from "./lib/benchmark.mjs";
import { writeReport } from "./lib/report.mjs";

const benchDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(benchDirectory, "..", "..");

const OPTIONS = {
  "--model": "model",
  "--provider-model": "providerModel",
  "--repeat": "repeat",
  "--only": "only",
  "--provider": "provider",
  "--fixture": "fixture",
  "--out": "out",
};

export function parseArguments(argumentList) {
  const parsed = {};
  for (let index = 0; index < argumentList.length; index += 1) {
    const flag = argumentList[index];
    if (flag === "--help" || flag === "-h") return { help: true };
    const [name, inlineValue] = flag.split(/=(.*)/s);
    const key = OPTIONS[name];
    if (!key) throw new Error(`unknown option ${flag}`);
    const value = inlineValue ?? argumentList[++index];
    if (value === undefined) throw new Error(`${name} needs a value`);
    parsed[key] = value;
  }
  return parsed;
}

const USAGE = `Usage: node bench/tool-calls/run.mjs --model <lab/model id from site/_data/models.json>
  --provider-model <name>  model name to send to the API (default: the part after the slash)
  --repeat <n>             attempts per task (default 3)
  --only <ids>             comma-separated task ids, for a quick partial run
  --provider <name>        anthropic or mock (default: chosen from the lab)
  --fixture <file>         scripted answers for the mock provider
  --out <folder>           where reports go (default site/_data/toolBench)`;

export async function main(argumentList, { log = console.log, providerOptions = {} } = {}) {
  const options = parseArguments(argumentList);
  if (options.help) {
    log(USAGE);
    return null;
  }
  if (!options.model) throw new Error(`--model is required\n${USAGE}`);

  const repeat = options.repeat === undefined ? 3 : Number(options.repeat);
  if (!Number.isInteger(repeat) || repeat < 1) throw new Error("--repeat must be a whole number of 1 or more");

  const modelsData = JSON.parse(readFileSync(join(repositoryRoot, "site", "_data", "models.json"), "utf8"));
  const modelEntry = modelsData.models.find((entry) => entry.id === options.model);
  if (!modelEntry) throw new Error(`${options.model} is not in site/_data/models.json`);
  if (modelEntry.input == null || modelEntry.out == null) throw new Error(`${options.model} has no input or output price in models.json`);

  const providerName = options.provider || providerNameForModel(options.model);
  if (!providerName) throw new Error(`no provider adapter for ${options.model.split("/")[0]} yet; see lib/providers/index.mjs`);
  const extraOptions = { ...providerOptions };
  if (providerName === "mock") {
    if (!options.fixture) throw new Error("the mock provider needs --fixture");
    extraOptions.fixture = JSON.parse(readFileSync(resolve(options.fixture), "utf8"));
  }
  const provider = createProvider(providerName, extraOptions);
  provider.checkReady();

  const providerModel = options.providerModel || options.model.split("/").slice(1).join("/");
  const taskSet = loadTasks(join(benchDirectory, "tasks"));
  const only = options.only ? options.only.split(",").map((id) => id.trim()).filter(Boolean) : null;

  log(`Running ${only ? only.length : taskSet.tasks.length} task(s) x ${repeat} on ${providerName}:${providerModel}`);
  const report = await runBenchmark({
    taskSet,
    provider,
    modelId: options.model,
    providerModel,
    repeat,
    only,
    prices: { input: modelEntry.input, out: modelEntry.out, cache: modelEntry.cache, pulled: modelsData.pulled },
    onProgress: ({ task, attemptIndex, passed, reason }) => log(`  ${passed ? "pass" : "FAIL"}  ${task.id} #${attemptIndex + 1}${reason ? `  ${reason}` : ""}`),
  });

  const outputDirectory = resolve(options.out || join(repositoryRoot, "site", "_data", "toolBench"));
  const paths = writeReport(report, outputDirectory);
  const shown = (path) => relative(process.cwd(), path) || path;
  log(`Overall ${(report.overall.passRate * 100).toFixed(1)}% (${report.overall.passed}/${report.overall.attempts}), cost $${report.cost.totalUsd}, median task ${report.speed.medianTaskMs} ms`);
  log(`Wrote ${shown(paths.json)} and ${shown(paths.markdown)}`);
  if (report.providerErrors) log(`Warning: ${report.providerErrors} attempt(s) hit a provider error and count as failures. Rerun before publishing.`);
  if (report.partial) log("Note: this was a partial run (--only). Do not publish it as the model's result.");
  return { report, paths };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
