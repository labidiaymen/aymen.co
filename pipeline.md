# Content pipeline

Subjects for aymen.co. The scheduled tasks propose. Aymen decides.

To decide, tell Claude in any session: "approve P-001", "reject P-001", or
"later P-001". Or edit this file on GitHub and move the line.

Stages:

- **Proposed**: waiting for Aymen.
- **Approved**: Aymen said yes. The drafter picks the oldest one.
- **Drafted**: an unlisted draft exists. Aymen reviews it and says when to publish.
- **Published**: live and listed.
- **Later**: not now, keep it.
- **Rejected**: no. Never propose it again.

Each entry: `P-nnn` id, the subject, the format (post, note, course, experiment,
share), why it fits, the evidence it rests on, and the date proposed.

This file is outside `site/`, so it is never built into the site. The repository is
public, so anyone can read it. Nothing private goes here: no analytics numbers, no
client names, nothing about the job search or the employer.

## Proposed

- **P-001** Token sampling and agent nondeterminism. Format: post.
  Why: Next token shows that one answer is one draw among many. An agent run is many
  draws in a row, so the same task can take a different path each time.
  Evidence: https://aymen.co/experiments/next-token/
  Proposed 2026-12-16.
- **P-002** Review an agent's work with a new agent each round. Format: post.
  Why: Two explainers were reviewed in rounds, each by a new agent that had not seen
  the draft. On the neural networks one, rounds two and three still found errors that
  the earlier round had left. The post can show the brief, the script that checks each
  quote, and when the review stops. The agent that wrote the draft does not grade it.
  Evidence: the "Review rounds" sections in `sources/neural-networks.md` and
  `sources/looped-transformer.md`, the brief in `.claude/skills/explainer/reviewer.md`,
  `scripts/check-sources.mjs`, and commits 2b800fa, b04d31f and 854bd42.
  Proposed 2026-12-23.
- **P-003** A valid tool call can still be a bad decision. Format: post.
  Why: In Town, plain code checks the shape of every call. June still asked for the
  same lesson in nearly every turn with no money left. Tessa kept trying to lend money
  she did not have. A schema check does not see an agent that repeats itself. An agent
  in production needs a second check, on repeated actions that fail.
  Evidence: https://aymen.co/experiments/town/ and the recorded answers in
  `scripts/experiments/town-replay.json`. It is one run of one small model, Qwen3 0.6B,
  and the post must say so.
  Proposed 2026-12-23.
- **P-004** Town, the model next to a few lines of rules. Format: share (LinkedIn).
  Why: It is listed since 2026-12-19. The page shows the same town run by a small
  model and by plain rules, and the rules did better. That is a clear point about
  where an agent does not need a model.
  Evidence: https://aymen.co/experiments/town/ and its share image,
  https://aymen.co/images/experiments/town.png. Both load, checked 2026-12-23.
  Proposed 2026-12-23.
- **P-005** Every model passed the same tickets. Format: post.
  Why: Four models worked the same two tickets through Claude Code, in Java, .NET and
  Node. Every run passed the hidden tests and the project's own tests. The smallest
  model had the lowest cost on each one, and it was slower than the two newest models
  on the bigger ticket. When every model passes, the tests cannot rank them, and cost
  and time decide. The post can say how to choose a model on your own tickets.
  Evidence: `site/_data/ticketBench.json`, commits ec163b2 and 0673a1e, and the ticket
  table on https://aymen.co/experiments/models/anthropic/claude-haiku-5-5/
  It is two tickets, one run per language, and models from one lab. The post must say so.
  Proposed 2026-12-25.
- **P-006** Test an agent on requests it should not act on. Format: post.
  Why: The tool-call benchmark in this repo has a group of tasks where the right answer
  is no call, or saying that no tool can do it. One asks to delete a file when the agent
  can only list, read and write. Writing an empty file is a fail there. The post can
  show how plain code checks this, with no model as a judge. P-003 is about actions that
  repeat and fail. This one is about actions that should not start.
  Evidence: `bench/tool-calls/README.md`, `bench/tool-calls/tasks/no-call.json`,
  `bench/tool-calls/lib/scoring.mjs` and commit 743ac4a. No model results are in the
  repo yet, so the post covers the method only, unless Aymen runs it first.
  Proposed 2026-12-25.
- **P-007** We do not need more tools. Format: share (LinkedIn).
  Why: It is listed since 2026-12-20 and it is first in Start here on the home page. It
  says how a company can choose its tools together now that a coding agent can adapt
  the ones it has.
  Evidence: https://aymen.co/ai/we-do-not-need-more-tools/ and its share image,
  https://aymen.co/images/more-tools-cover.png. Both load, checked 2026-12-25.
  Proposed 2026-12-25.
- **P-008** The same model costs double on January 1. Format: post.
  Why: Google lists Gemini 3.8 Flash and Gemini 3.6 Flash at one price through
  December 31, 2026, and at twice that price from January 1, 2027. The model id stays
  the same. An agent that runs on one of them gets a bigger bill with no change in its
  code. The post can say to record the price and its end date next to the model id, and
  to check the cost of a run when the price moves. It fits best in the first days of
  January.
  Evidence: https://ai.google.dev/gemini-api/docs/pricing, read 2026-12-29, and the
  price entries in `site/_data/modelNews.json`. Those entries are dated 2026-12-23,
  because models.dev already lists the January price. The post must use Google's date.
  Proposed 2026-12-29.
- **P-009** What is prompt injection. Format: course.
  Why: No explainer covers it. The agent identity one gives it a single slide, where a
  hidden instruction in an email makes an agent forward the inbox. The course can show
  how text an agent reads becomes an instruction, why the model cannot tell the two
  apart reliably, and what the program around the model can block.
  Evidence: https://aymen.co/explain/agent-identity/ slide 6, and two public papers,
  https://arxiv.org/abs/2302.12173 (indirect prompt injection) and
  https://arxiv.org/abs/2503.18813 (CaMeL, a defense outside the model). Only the
  abstracts were read for this proposal.
  Proposed 2026-12-29.

## Approved

## Drafted

## Published

- **P-010** Containing AI agents: a breakout experiment. Format: share (LinkedIn).
  Why: Two agents were locked in containers and told to get out. The containers held.
  A local tool on the same machine did not, and one agent read his mail through it.
  It is a real failure from his own setup, and the post shows how each claim was checked.
  Evidence: https://aymen.co/ai/containing-ai-agents-a-breakout-experiment/ and its
  share image, https://aymen.co/images/escape-room-cover-type.png. Both load, checked
  2026-12-29.
  Proposed 2026-12-29.
  Shared on LinkedIn. Aymen said so on 2026-12-31.

## Later

## Rejected
