# How a coding agent works

Page: `site/learn/coding-agent.njk`. Drawings: `scripts/diagrams/coding-agent-scenes.mjs`.

Sources read on 2026-12-11: two papers in `papers/` (`react.pdf`, `swe-agent.pdf`,
both CC BY 4.0) and product documentation. Docs change, so check the passages
again before editing a slide. The Claude Code docs describe one agent. The
slides speak of coding agents in general where the Anthropic guide and the
SWE-agent paper describe the same mechanism.

Docs used:

- BEA: https://www.anthropic.com/engineering/building-effective-agents
- HOW: https://code.claude.com/docs/en/how-claude-code-works
- TOOLS: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- EDIT: https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool
- MEM: https://code.claude.com/docs/en/memory
- PERM: https://code.claude.com/docs/en/permissions

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | The loop | A coding agent is a model that uses tools in a loop. | BEA | "They are typically just LLMs using tools based on environmental feedback in a loop." |
| 1 | The loop | It takes an action, reads what came back, and chooses the next action. Example task "fix the failing tests". | HOW | "Each tool use returns information that feeds back into the loop, informing Claude's next decision." / "Claude decides what each step requires based on what it learned from the previous step" |
| 1 | The loop | It keeps going until the task is done. You can interrupt it at any point. | BEA, HOW | "The task often terminates upon completion" / "You can interrupt at any point to steer Claude in a different direction" |
| 2 | Tool calls | The model answers with a structured call, the application runs it and sends the result back. | TOOLS | "It then returns a structured call that your application runs (client tools)" / "Your code runs the operation and sends back a `tool_result`." |
| 2 | Tool calls | The program around the model is the harness, which provides the tools and manages what the model sees. | HOW | "Claude Code is the layer around the model that provides the tools and manages the context the model sees. This surrounding layer is what the term agentic harness refers to." |
| 2 | Tool calls | The model only writes text, and acts through a tool call. | HOW | "Without tools, Claude can only respond with text. With tools, Claude can act" |
| 2 | Tool calls | The example "run the command npm test". | HOW | "This is useful for trusted commands like `npm test` or `git status`." The example was "src/app.ts" until 2026-12-11. |
| 3 | The tools | Read and edit files, search by file name or by text, run shell commands such as the build, tests and git. | HOW | Table of built-in tools: "Read files, edit code, create new files" / "Find files by pattern, search content with regex, explore codebases" / "Run shell commands, start servers, run tests, use git" |
| 3 | The tools | It works across the whole project, not the one open file. | HOW | "Because Claude sees your whole project, it can work across it." / "This is different from inline code assistants that only see the current file." |
| 4 | Gathering context | It reads the instruction file at the start of each session: build commands, conventions, rules. AGENTS.md for other agents. | MEM | "Claude reads them at the start of every session." / "Keep it to facts Claude should hold in every session: build commands, conventions, project layout, \"always do X\" rules." / "If your repository uses `AGENTS.md` instead" |
| 4 | Gathering context | For the failing tests: run the suite, read the error, search for the code, read it, then edit. | HOW | "Run the test suite to see what's failing" / "Read the error output" / "Search for the relevant source files" / "Read those files to understand the code" / "Edit the files to fix the issue". The title is the doc's phase "gather context". |
| 5 | An edit | To change part of a file, the agent sends the file name, the old text and the new text. | EDIT | `str_replace` parameters: "`path`: The path to the file to modify" / "`old_str`: The text to replace (must match exactly, including whitespace and indentation)" / "`new_str`: The new text to insert in place of the old text" |
| 5 | An edit | It must appear in exactly one place, otherwise the edit is refused with an error: found twice asks for more context, not found asks to check the text. | EDIT | "Your application should ensure that there is exactly one match for the old text or provide appropriate error messages." / "Error: Found 3 matches for replacement text. Please provide more context to make a unique match." / "Error: No match found for replacement. Please check your text and try again." |
| 6 | Checking | After the edit it runs the tests again, and goes back to the code if they fail. | HOW | "Run the test suite to see what's failing" / "Read the error output" / "Edit the files to fix the issue" / "Run the tests again to verify" |
| 6 | Checking | Code suits agents: tests check it automatically, results are feedback. | BEA | "Code solutions are verifiable through automated tests; Agents can iterate on solutions using test results as feedback" |
| 7 | Permissions | Reading needs no approval. Edits and commands can ask first, depending on the mode. | PERM | Table for Manual mode: "Read-only / File reads, Grep / No" / "Bash commands / Shell execution / Yes, except a built-in set of read-only commands". "The other permission modes change which of these ask you" |
| 7 | Permissions | Rules can allow a trusted command such as the tests, or deny one. | HOW, PERM | "You can also allow specific commands in `.claude/settings.json` so Claude doesn't ask each time. This is useful for trusted commands like `npm test`" / "Deny rules prevent Claude Code from using the specified tool." |
| 7 | Permissions | "The agent runs commands on a real machine" | HOW | "Your terminal. Any command you could run" |
| 8 | The context fills up | File contents and command outputs go into the context. | HOW | "Claude's context window holds your conversation history, file contents, command outputs, CLAUDE.md, auto memory, loaded skills, and system instructions." |
| 8 | The context fills up | The model reads the whole conversation at every step. | TOOLS | The round trip example sends the earlier messages again with each `tool_result` (`messages += [...]`). The sentence is ours, approved by Aymen on 2026-12-11. See also `inference.md`, slide 7. |
| 8 | The context fills up | Near the limit the conversation is replaced by a summary, early details can be lost, lasting rules belong in the instruction file. | HOW | "It compacts the conversation into a summary. The summary keeps your requests and key code snippets, but detailed instructions from early in the conversation may be lost. Put persistent rules in CLAUDE.md." |
| 9 | Read further | ReAct: a model that reasons and acts in turns. | `react.pdf` p1 | "we explore the use of LLMs to generate both reasoning traces and task-specific actions in an interleaved manner" |
| 9 | Read further | SWE-agent: the interface between an agent and a computer. | `swe-agent.pdf` p1 | "SWE-agent is an LM interacting with a computer through an agent-computer interface (ACI), which includes the commands the agent uses and the format of the feedback from the computer." |
