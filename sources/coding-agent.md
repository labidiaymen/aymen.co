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
| 1 | The loop | It calls a tool, reads the result, and decides the next step from it. | HOW | "Each tool use returns information that feeds back into the loop, informing Claude's next decision." / "Claude decides what each step requires based on what it learned from the previous step" |
| 1 | The loop | It repeats until the task is done. You can step in at any point. | BEA, HOW | "The task often terminates upon completion" / "You can interrupt at any point to steer Claude in a different direction" |
| 2 | Tool calls | The model answers with a structured call, the application runs it and sends the result back. | TOOLS | "It then returns a structured call that your application runs (client tools)" / "Your code runs the operation and sends back a `tool_result`." |
| 2 | Tool calls | The program around the model is the harness, which provides the tools and manages what the model sees. | HOW | "Claude Code is the layer around the model that provides the tools and manages the context the model sees. This surrounding layer is what the term agentic harness refers to." |
| 2 | Tool calls | The example "read the file src/app.ts". | **ours** | An example path, not from a source. Approved by Aymen on 2026-12-11. |
| 3 | The tools | Read and edit files, search the code, run shell commands such as tests and git. | HOW | Table of built-in tools: "Read files, edit code, create new files" / "Find files by pattern, search content with regex, explore codebases" / "Run shell commands, start servers, run tests, use git" |
| 3 | The tools | It works across the whole project, not the one open file. | HOW | "Because Claude sees your whole project, it can work across it." / "This is different from inline code assistants that only see the current file." |
| 4 | Reading first | It reads the instruction file at the start of each session: build commands, conventions, rules. AGENTS.md for other agents. | MEM | "Claude reads them at the start of every session." / "Keep it to facts Claude should hold in every session: build commands, conventions, project layout, \"always do X\" rules." / "If your repository uses `AGENTS.md` instead" |
| 4 | Reading first | Then it searches for the relevant files and reads them. | HOW | "Search for the relevant source files" / "Read those files to understand the code" (the fix-the-tests sequence), and the phase "gather context". |
| 5 | An edit | An edit names the file, the old text and the new text. | EDIT | `str_replace` parameters: "`path`: The path to the file to modify" / "`old_str`: The text to replace (must match exactly, including whitespace and indentation)" / "`new_str`: The new text to insert in place of the old text" |
| 5 | An edit | It must appear in exactly one place, otherwise the model gets an error. | EDIT | "Your application should ensure that there is exactly one match for the old text or provide appropriate error messages." / "Error: No match found for replacement. Please check your text and try again." |
| 6 | Checking | It runs the tests, reads the output, fixes and runs again. | HOW | "Run the test suite to see what's failing" / "Read the error output" / "Edit the files to fix the issue" / "Run the tests again to verify" |
| 6 | Checking | Code suits agents: tests check it automatically, results are feedback. | BEA | "Code solutions are verifiable through automated tests; Agents can iterate on solutions using test results as feedback" |
| 7 | Permissions | Reading needs no approval. Edits and commands can ask first, depending on the mode. | PERM | Table for Manual mode: "Read-only / File reads, Grep / No" / "Bash commands / Shell execution / Yes, except a built-in set of read-only commands". "The other permission modes change which of these ask you" |
| 7 | Permissions | Rules can allow a trusted command such as the tests, or deny one. | HOW, PERM | "You can also allow specific commands in `.claude/settings.json` so Claude doesn't ask each time. This is useful for trusted commands like `npm test`" / "Deny rules prevent Claude Code from using the specified tool." |
| 7 | Permissions | "The agent runs commands on a real machine" | HOW | "Your terminal. Any command you could run" |
| 8 | The context fills up | File contents and command outputs go into the context. | HOW | "Claude's context window holds your conversation history, file contents, command outputs, CLAUDE.md, auto memory, loaded skills, and system instructions." |
| 8 | The context fills up | The model reads the whole conversation at every step. | TOOLS | The round trip example sends the earlier messages again with each `tool_result` (`messages += [...]`). The sentence is ours, approved by Aymen on 2026-12-11. See also `inference.md`, slide 7. |
| 8 | The context fills up | Near the limit it is compacted into a summary, early details can be lost, lasting rules belong in CLAUDE.md. | HOW | "It compacts the conversation into a summary. The summary keeps your requests and key code snippets, but detailed instructions from early in the conversation may be lost. Put persistent rules in CLAUDE.md." |
| 9 | Read further | ReAct: a model that reasons and acts in turns. | `react.pdf` p1 | "we explore the use of LLMs to generate both reasoning traces and task-specific actions in an interleaved manner" |
| 9 | Read further | SWE-agent: the interface between an agent and a computer. | `swe-agent.pdf` p1 | "SWE-agent is an LM interacting with a computer through an agent-computer interface (ACI), which includes the commands the agent uses and the format of the feedback from the computer." |
