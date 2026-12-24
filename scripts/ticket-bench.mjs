// Copies the run records of agent-ticket-bench (github.com/labidiaymen/agent-ticket-bench)
// into site/_data/ticketBench.json, which the model pages read.
// Usage: node scripts/ticket-bench.mjs <path to a clone of agent-ticket-bench>
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const benchRoot = process.argv[2] || "../agent-ticket-bench";
const runsDir = join(benchRoot, "results", "runs");
if (!existsSync(runsDir)) {
  console.error(`No run records at ${runsDir}. Pass the path to a clone of agent-ticket-bench.`);
  process.exit(1);
}

// The runner names models as the CLI does ("claude-opus-5-6"). The site keys them by lab.
const siteModelId = (cliModel) => (cliModel.startsWith("claude-") ? `anthropic/${cliModel}` : cliModel);

function ticketTitle(ticketId) {
  const ticketDir = join(benchRoot, "tickets", ticketId);
  const configFile = join(ticketDir, "ticket.json");
  if (existsSync(configFile)) {
    const config = JSON.parse(readFileSync(configFile, "utf8"));
    if (config.title) return config.title;
  }
  const heading = readFileSync(join(ticketDir, "ticket.md"), "utf8").match(/^#\s*[^:]+:\s*(.+)$/m);
  return heading ? heading[1].trim() : ticketId;
}

const runs = readdirSync(runsDir)
  .filter((file) => file.endsWith(".json"))
  .map((file) => JSON.parse(readFileSync(join(runsDir, file), "utf8")))
  .filter((run) => run.ticket && run.lang && run.model);

const models = {};
const ticketIds = new Set();
for (const run of runs) {
  ticketIds.add(run.ticket);
  const id = siteModelId(run.model);
  (models[id] ||= []).push({
    ticket: run.ticket,
    lang: run.lang,
    date: run.started.slice(0, 10),
    seconds: run.seconds,
    costUsd: run.cost_usd,
    hidden: run.hidden,
    existing: run.existing,
    agentOk: run.agent_ok,
  });
}
const languageOrder = ["java", "dotnet", "node"];
for (const list of Object.values(models)) {
  list.sort((a, b) => a.ticket.localeCompare(b.ticket) || languageOrder.indexOf(a.lang) - languageOrder.indexOf(b.lang) || a.date.localeCompare(b.date));
}

// Display names from the site's own model list, for the "Compare with" menu.
const siteModels = JSON.parse(readFileSync("site/_data/models.json", "utf8")).models;
const names = Object.fromEntries(Object.keys(models).map((id) => [id, siteModels.find((model) => model.id === id)?.name || id]));

const tickets = Object.fromEntries([...ticketIds].sort().map((id) => [id, { title: ticketTitle(id) }]));
writeFileSync("site/_data/ticketBench.json", JSON.stringify({ source: "https://github.com/labidiaymen/agent-ticket-bench", tickets, names, models }, null, 2) + "\n");
console.log(`${runs.length} runs, ${Object.keys(models).length} models, ${ticketIds.size} tickets written to site/_data/ticketBench.json`);
