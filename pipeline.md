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

## Approved

## Drafted

## Published

## Later

## Rejected
