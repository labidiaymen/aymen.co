// Writes the report as JSON (read by the model page) and as Markdown (for a
// person), at <out>/<lab>/<model-slug>.json and .md.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function reportPaths(outputDirectory, modelId) {
  const [lab, ...rest] = modelId.split("/");
  const slug = rest.join("/");
  if (!lab || !slug || slug.includes("/")) throw new Error(`model id should look like lab/model, got ${modelId}`);
  const folder = join(outputDirectory, lab);
  return { folder, json: join(folder, `${slug}.json`), markdown: join(folder, `${slug}.md`) };
}

const percent = (value) => (value == null ? "-" : `${Math.round(value * 1000) / 10}%`);
const seconds = (milliseconds) => (milliseconds == null ? "-" : `${(milliseconds / 1000).toFixed(1)} s`);
const dollars = (value) => `$${value.toFixed(value < 1 ? 4 : 2)}`;
const cell = (text) => String(text).replace(/\|/g, "\\|").replace(/\n/g, " ");

export function renderMarkdown(report) {
  const lines = [
    `# Tool-call benchmark: ${report.model}`,
    "",
    `Run on ${report.runDate.slice(0, 10)} with runner ${report.runnerVersion}. API model: ${report.providerModelsReturned.join(", ") || report.providerModelRequested}.`,
    `Each task ran ${report.repeat} times. Task files: ${report.tasksHash}.`,
    ...(report.partial ? ["", "This is a partial run (--only), not the full task set."] : []),
    ...(report.providerErrors ? ["", `${report.providerErrors} attempt(s) failed with a provider error and count as failures.`] : []),
    "",
    `Overall: ${percent(report.overall.passRate)} (${report.overall.passed} of ${report.overall.attempts} attempts).`,
    "",
    "| Group | Tasks | Passed | Pass rate |",
    "| --- | --- | --- | --- |",
    ...report.groups.map((group) => `| ${cell(group.title)} | ${group.tasks} | ${group.passed} of ${group.attempts} | ${percent(group.passRate)} |`),
    "",
    `Median time per task: ${seconds(report.speed.medianTaskMs)}. Median time per request: ${seconds(report.speed.medianRequestMs)} over ${report.speed.requests} requests.`,
    `Tokens: ${report.usage.inputTokens} input, ${report.usage.outputTokens} output, ${report.usage.cacheReadTokens} cached input read, ${report.usage.cacheWriteTokens} cache writes.`,
    `Cost of the run: ${dollars(report.cost.totalUsd)} at $${report.cost.pricesPerMillionTokens.input} input and $${report.cost.pricesPerMillionTokens.output} output per million tokens.`,
    "",
    "## Tasks",
    "",
    "| Task | Group | Passed | Median time |",
    "| --- | --- | --- | --- |",
    ...report.tasks.map((task) => `| ${task.id} | ${task.group} | ${task.passed} of ${task.attempts} | ${seconds(task.medianMs)} |`),
  ];

  const failing = report.tasks.filter((task) => task.transcript);
  if (failing.length) {
    lines.push("", "## Failures", "");
    for (const task of failing) {
      lines.push(`### ${task.id}`, "");
      for (const failure of task.failedAttempts) lines.push(`- Attempt ${failure.attempt}: ${failure.reason}`);
      lines.push("", `First failed attempt, ended by ${task.transcript.endedBy}:`, "");
      if (task.transcript.calls.length === 0) lines.push("- No tool calls.");
      for (const call of task.transcript.calls) {
        lines.push(`- \`${call.tool}\` ${cell(call.arguments)}${call.error ? " (error)" : ""}`, `  returned ${cell(call.result)}`);
      }
      if (task.transcript.finalText) lines.push("", `Reply: ${cell(task.transcript.finalText)}`);
      lines.push("");
    }
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

export function writeReport(report, outputDirectory) {
  const paths = reportPaths(outputDirectory, report.model);
  mkdirSync(paths.folder, { recursive: true });
  writeFileSync(paths.json, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(paths.markdown, renderMarkdown(report));
  return paths;
}
