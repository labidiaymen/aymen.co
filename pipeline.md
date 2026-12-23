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

## Approved

## Drafted

## Published

## Later

## Rejected
