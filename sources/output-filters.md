# How output filters for coding agents work

Page: `site/explain/output-filters.njk`. Drawings: `scripts/diagrams/output-filters-scenes.mjs`.

Sources read on 2026-12-11: the README of each project on GitHub. READMEs
change with each release, so check the passages again before editing a slide.

- RTK: https://github.com/rtk-ai/rtk (README)
- CM: https://github.com/mksglu/context-mode (README)
- SNIP: https://github.com/edouard-claude/snip (README)
- HOOKS: https://code.claude.com/docs/en/hooks-guide
- CA: `coding-agent.md` in this folder

RTK is the example through slides 2 to 6. Lines that speak of output filters in
general describe what all three READMEs show: a hook in front of the shell or
the tools, and output cut before it enters the context.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | Output fills the context | A passing test run prints a line per package. git log prints full details of every commit. | SNIP | "A passing `go test` produces hundreds of lines the LLM will never use. `git log` dumps full commit metadata when a one-liner per commit suffices." The go test example lists one `ok` line per package. |
| 1 | Output fills the context | Command output goes into the context, which the model reads again at every step. | CA | Slide 13 of the coding agent explainer, rows HOW and TOOLS. |
| 2 | A hook rewrites the command | `rtk init -g` registers the hook. `git status` becomes `rtk git status`, the agent reads a short summary, nothing new to learn or call. | RTK | "rtk init -g  # Claude Code" / "when it runs `git status`, RTK runs `rtk git status` and the agent reads a 3-line summary instead of 40 lines. Nothing to learn, nothing to call" |
| 3 | A filter per command | Filters written against real output. Tests: failures with assertions, passing collapsed to a count. Push: confirmation line. Search grouped by file, long lines cut. Lint grouped by rule and file. | RTK | "written against real command output" / table: "Failures only, with their assertion; passing tests collapsed to a count" / "A confirmation line instead of progress output" / "matches grouped by file, long lines cut" / "Grouped by rule and file" |
| 4 | Nothing is lost | Raw output on filter failure, exit code unchanged. Never more than the command printed. Cut output says where the full version is, `rtk bypass` runs unfiltered. | RTK | "**Never blocks.** If a filter fails, you get the raw output, and the command's exit code is passed through unchanged." / "**Never worse.** RTK never prints more than the command did." / "**Nothing hidden.** Output that is cut says where the full version is, and `rtk bypass` runs any command unfiltered" |
| 5 | What it saves | Command output is one part of input tokens, which are one part of the bill. A large cut in output is a smaller cut in cost. | RTK | "The compressor reduces the **command output** your agent reads, which is one part of the input tokens, which are one part of the bill: a 90% cut in command output is not a 90% cut in cost." |
| 5 | What it saves | Only shell commands are rewritten. Read, Grep, Glob pass through. | RTK | "The hook rewrites shell commands. Built-in tools such as `Read`, `Grep` and `Glob` pass through untouched out of the box" |
| 5 | What it saves | Filtered once before it enters the conversation, so the prompt cache works. | RTK | "**Does RTK break the prompt cache?** No: output is filtered once, before it enters the conversation." |
| 6 | Hook or rules file | Many agents. Hook or plugin: installed, automatic. Rules file: asks the model to prefer rtk commands. | RTK | "RTK supports 18 AI coding tools. With a **hook** or **plugin**, `rtk init` installs it and compression is automatic. With a **rules file**, RTK asks the model to prefer `rtk` commands instead." |
| 6 | Hook or rules file | A hook runs every time, the harness runs it and the model does not choose. | HOOKS | "certain actions always happen rather than relying on the LLM to choose to run them" |
| 6 | Hook or rules file | A rules file is a request to the model. | RTK | "RTK asks the model to prefer `rtk` commands instead." |
| 7 | A sandbox and an index | The PreToolUse hook checks each call. Large reads, curl, wget, file dumps are stopped, and the reply names the `ctx_*` call to use. | CM | "Before a tool runs, the `PreToolUse` hook checks the call in a fixed order" / "a full-file Read over `OUTPUT_CAP` (16,384 B) and one-file shell dumps such as `cat` or `tail`" / "When a check matches, the hook stops the call and its reply names the exact `ctx_*` call to use" |
| 7 | A sandbox and an index | Local sandbox, full output in a SQLite index on the machine, the agent gets the part it asks for, the rest can be searched. | CM | "The Context Mode plugin runs that work in a local sandbox, keeps the full output in a SQLite index on your machine, and gives the agent the part it asks for." / "the full output stays in the index" / `ctx_search` |
| 8 | Code Mode | The agent sends a short script, it reads the data in the sandbox, only what it prints reaches the context. | CM | "The agent sends a short script as a tool parameter, the script reads the data in the sandbox, and only what it prints goes into the context." |
| 8 | Code Mode | About a megabyte of JSON records, the agent reads a short summary. | CM | "`ctx_execute` on 5,000 JSON records ... The data is 1,039,898 B; the agent gets 254 B." |
| 9 | Filters as files | Between the agent and the shell, hook with `snip init`. YAML filters: match, inject, pipeline, on_error. | SNIP | "snip sits between your AI tool and the shell, filtering output through **declarative YAML pipelines**." / "snip init" / the git-log example with `match`, `inject`, `pipeline`, `on_error: "passthrough"` |
| 9 | Filters as files | go test filter injects `-json` and counts: "1125 passed, 0 failed". | SNIP | "**After** — snip returns this (8 tokens): 1125 passed, 0 failed" / "The filter injects `-json` and counts individual test results" |
| 9 | Filters as files | A new filter is a file in a folder, no rebuild. | SNIP | "Write a YAML file, drop it in a folder, done." / "Write YAML, drop in a folder, done" against "Write Rust, recompile, wait for release" |
| 10 | Read further | The three READMEs and the hooks guide. | RTK, CM, SNIP, HOOKS | |

## Arabic translation

`site/ar/explain/output-filters.njk` translates the same 10 slides into Arabic. It
makes no claim the English slides do not make, so the rows above cover it. The
translation was written by Claude on 2026-12-12 and is not yet reviewed by
Aymen. Technical terms stay in English: hook, plugin, sandbox, lint, prompt
cache, YAML, JSON, README, input tokens (in the drawing), and the command and
product names (`git status`, `rtk git status`, `git push`, `rtk bypass`,
`go test`, `npm test`, RTK, context-mode, snip, Code Mode, Claude Code). The
test count "1125 passed, 0 failed" is quoted as snip prints it. "Filter" is
فلتر, "exit code" is رمز الخروج, "index" is فهرس. "Code" is الكود, the word
developers say, not الشيفرة (Aymen, 2026-12-12).
