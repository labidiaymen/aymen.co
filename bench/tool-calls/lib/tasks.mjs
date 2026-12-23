import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { hasImplementation } from "./fakes.mjs";

export const GROUP_ORDER = ["right-tool", "multi-step", "no-call"];

// Reads tasks/*.json: tools.json holds the tool definitions, every other file
// is one group of tasks. The hash covers every file, so any change to a task
// or a tool shows up in the report.
export function loadTasks(tasksDirectory) {
  const fileNames = readdirSync(tasksDirectory).filter((name) => name.endsWith(".json")).sort();
  const hash = createHash("sha256");
  const groups = [];
  let toolCatalogue = null;

  for (const fileName of fileNames) {
    const text = readFileSync(join(tasksDirectory, fileName), "utf8");
    hash.update(fileName).update("\0").update(text).update("\0");
    const parsed = JSON.parse(text);
    if (fileName === "tools.json") toolCatalogue = parsed.tools;
    else groups.push({ ...parsed, fileName });
  }
  if (!toolCatalogue) throw new Error(`no tools.json in ${tasksDirectory}`);

  groups.sort((first, second) => GROUP_ORDER.indexOf(first.group) - GROUP_ORDER.indexOf(second.group));
  const tasks = groups.flatMap((group) => group.tasks.map((task) => ({ ...task, group: group.group })));
  checkTasks(tasks, toolCatalogue);

  return {
    toolCatalogue,
    groups: groups.map(({ group, title, about }) => ({ id: group, title, about })),
    tasks,
    tasksHash: `sha256:${hash.digest("hex")}`,
  };
}

function checkTasks(tasks, toolCatalogue) {
  const seenIds = new Set();
  for (const task of tasks) {
    if (!task.id || seenIds.has(task.id)) throw new Error(`task id missing or repeated: ${task.id}`);
    seenIds.add(task.id);
    if (!GROUP_ORDER.includes(task.group)) throw new Error(`${task.id}: unknown group ${task.group}`);
    for (const toolName of task.tools) {
      if (!toolCatalogue[toolName]) throw new Error(`${task.id}: tool ${toolName} is not in tools.json`);
      if (!hasImplementation(toolName)) throw new Error(`${task.id}: tool ${toolName} has no fake implementation`);
    }
    if (task.group === "right-tool" && !task.tools.includes(task.expect.tool)) throw new Error(`${task.id}: expected tool is not offered`);
  }
}

export function toolsForTask(task, toolCatalogue) {
  return task.tools.map((name) => ({ name, description: toolCatalogue[name].description, inputSchema: toolCatalogue[name].input_schema }));
}
