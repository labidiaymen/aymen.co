# How a coding agent works

Page: `site/explain/coding-agent.njk`. Drawings: `scripts/diagrams/coding-agent-scenes.mjs`.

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
- HOOKS: https://code.claude.com/docs/en/hooks-guide
- BG: https://code.claude.com/docs/en/interactive-mode (Background Bash commands)
- MON: https://code.claude.com/docs/en/tools-reference (Monitor tool)
- SCHED: https://code.claude.com/docs/en/scheduled-tasks
- SUB: https://code.claude.com/docs/en/sub-agents
- XSM: https://code.claude.com/docs/en/cross-session-messaging
- COMPACT: https://platform.claude.com/docs/en/build-with-claude/compaction
- SDK: https://code.claude.com/docs/en/agent-sdk/agent-loop
- COSTS: https://code.claude.com/docs/en/costs (Why usage climbs in a long session), read on 2026-12-15
- TRACE: Wang et al., TraceLab: Characterizing Coding Agent Workloads for LLM Serving. https://arxiv.org/abs/2606.30560 (real Claude Code and Codex sessions)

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
| 7 | Code that always runs | A hook is a shell command the harness runs at fixed points, so the action always happens instead of the model choosing it. | HOOKS | "Hooks are user-defined shell commands. Claude Code runs them at specific points in its lifecycle, which gives you deterministic control: certain actions always happen rather than relying on the LLM to choose to run them." |
| 7 | Code that always runs | Format each edited file, check and block a command before it runs. | HOOKS | "format files after edits, block commands before they execute" |
| 8 | Waiting for a build | A long command runs in the background and returns a task ID at once. | BG | "it runs the command asynchronously and immediately returns a background task ID." |
| 8 | Waiting for a build | The agent writes a small script that polls the status, and each new line goes back to the model. | MON | "For most watches, Claude writes a small script, runs it in the background, and receives each output line as it arrives." / "Poll a PR or CI job and report when its status changes" |
| 8 | Waiting for a build | The script does the waiting, not the model. A task can take an hour while the model works only part of it. | SCHED, COSTS | SCHED: "Monitor runs a background script and streams each output line back, which avoids polling altogether and is often more token-efficient". The earlier line, "No model call runs while the script waits", was wrong and was changed on 2026-12-15. COSTS: "Background command check-ins: on some accounts, Claude checks on a background command that stops producing output while you're away from the terminal. Each check-in is a turn that sends the full context." Second sentence, TRACE p6, Table 7, per request: "LLM generation 1.7m ... 41.0%" / "Tool execution 2.5m ... 59.8%". The hour is an illustration. Sourced on 2026-12-15. |
| 9 | Timers and loops | A scheduled prompt runs again on an interval, for example every ten minutes, to check a deploy or a pull request. | SCHED | "re-run a prompt automatically on an interval within a Claude Code session. Use them to poll a deployment, babysit a PR" / "every 10 minutes" |
| 9 | Timers and loops | It fires between turns, and waits if the agent is busy. | SCHED | "A scheduled prompt fires between your turns, not while Claude is mid-response. If Claude is busy when a task comes due, the prompt waits until the current turn ends." |
| 10 | Subagents | Its own context window, its own instructions and tools. | SUB | "Each subagent runs in its own context window with a custom system prompt, specific tool access, and your permission rules." |
| 10 | Subagents | It does the noisy work and returns only a summary. Several can work in parallel. | SUB | "the subagent does that work in its own context and returns only the summary." / "Running tests, fetching documentation, or processing log files can consume significant context." / "Research the authentication, database, and API modules in parallel using separate subagents" |
| 11 | Other sessions | One session sends a message to another, for example after a change the other builds on, or when a long run finishes. | XSM | "When a change in one session breaks what another is building on, Claude can warn that session before you notice." / "Get status from long-running work: have a migration or test run report back to the session you're watching" |
| 11 | Other sessions | Plain text, never the conversation or files. Read between tool calls, or starts a new turn when idle. | XSM | "A message is a piece of text one Claude writes to another, never the sender's conversation history or files." / "The receiving Claude reads the message between tool calls during an active turn. When the receiving session is idle, Claude Code starts a new turn with the message." |
| 12 | Permissions | Reading needs no approval. Edits and commands can ask first, depending on the mode. | PERM | Table for Manual mode: "Read-only / File reads, Grep / No" / "Bash commands / Shell execution / Yes, except a built-in set of read-only commands". "The other permission modes change which of these ask you" |
| 12 | Permissions | Rules can allow a trusted command such as the tests, or deny one. | HOW, PERM | "You can also allow specific commands in `.claude/settings.json` so Claude doesn't ask each time. This is useful for trusted commands like `npm test`" / "A scoped rule like `Bash(rm *)` leaves the tool available and blocks matching calls when Claude attempts them." (checked on 2026-12-15) |
| 12 | Permissions | "The agent runs commands on a real machine" | HOW | "Your terminal. Any command you could run" |
| 13 | The context fills up | File contents and command outputs go into the context. | HOW | "Claude's context window holds your conversation history, file contents, command outputs, CLAUDE.md, auto memory, loaded skills, and system instructions." |
| 13 | The context fills up | The model reads the whole conversation at every step. | TOOLS | The round trip example sends the earlier messages again with each `tool_result` (`messages += [...]`). The sentence is ours, approved by Aymen on 2026-12-11. See also `inference.md`, slide 7. |
| 13 | The context fills up | Compaction is a model call: a summary prompt runs over the conversation, and the summary replaces the older turns. | COMPACT | "Compaction replaces the older turns of a conversation with a summary that Claude writes on the server" / "Write your own summarization prompt: when the default summary drops something a later turn needs. Your prompt replaces the default one." |
| 13 | The context fills up | Early details can be lost. The instruction file is sent again with every request, so lasting rules belong there. | HOW, SDK | "detailed instructions from early in the conversation may be lost. Put persistent rules in CLAUDE.md." / "CLAUDE.md content is re-injected on every request." |
| 14 | Read further | Hooks, subagents and messages between sessions, see slides 7, 10 and 11. | HOOKS, SUB | |
| 14 | Read further | ReAct: a model that reasons and acts in turns. | `react.pdf` p1 | "we explore the use of LLMs to generate both reasoning traces and task-specific actions in an interleaved manner" |
| 14 | Read further | SWE-agent: the interface between an agent and a computer. | `swe-agent.pdf` p1 | "SWE-agent is an LM interacting with a computer through an agent-computer interface (ACI), which includes the commands the agent uses and the format of the feedback from the computer." |

## Arabic translation

`site/ar/explain/coding-agent.njk` translates the same 14 slides into Arabic. It
makes no claim the English slides do not make, so the rows above cover it. The
translation was written by Claude on 2026-12-12 and is not yet reviewed by
Aymen. Technical terms follow the term table in `.claude/skills/translating/SKILL.md` (2026-12-14): the Arabic word, with the English in brackets on first use. Here that gives وكيل فرعي for subagent. harness, hook, `npm test`,
`CLAUDE.md`, CI and git stay in English, and so does the link title "subagents"
under "Read further". "Code" is الكود, the word developers say, not الشيفرة
(Aymen, 2026-12-12).
