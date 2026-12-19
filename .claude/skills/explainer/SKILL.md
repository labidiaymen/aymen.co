---
name: explainer
description: How to make an interactive explainer for aymen.co (site/explain/), from the papers to the published English and Arabic pages. Use when asked to write, draft, start or publish an explainer or a course, to add slides to one, or to review one. For the wording itself, also load `writing`. For the Arabic page, also load `translating`.
---

# Making an explainer

This is the flow that produced the attention and the looped transformer
explainers (2026-12-19 and 20). Each step is here because skipping it let a
real error through once. The `CLAUDE.md` section "Courses" has the standing
rules. This file is the order of work.

## 1. Sources before slides

- Pick the papers the explainer rests on: the original idea, then the work a
  reader would meet today. Download each into `sources/papers/` and add a
  `get` line to `sources/fetch.sh`. Papers under arXiv's own terms are not
  committed: add each PDF to `.gitignore`. Only Creative Commons papers are
  committed, with their credit in `sources/README.md`.
- Extract the text one line per PDF page, so a passage can be quoted with its
  page and a reviewer can `grep` it:
  `for p in $(seq 1 N); do pdftotext -f $p -l $p x.pdf - | tr '\n' ' '; echo; done > x.txt`.
  Keep these text files outside the repository.
- Read the primary paper for every number. Secondary pages are often wrong:
  three of them gave Dory 8, 20 and 8 layers. The paper says 16, 40 and 16.
- Write `sources/<name>.md`: one row per claim, with the slide, the source, the
  page and the exact passage. A line that rests on our own reasoning or
  example is marked **ours**, and the note says what the paper shows instead.
  Vendor results are marked as reported by the authors, not checked.

## 2. The page and its drawings

Copy the structure of a published explainer (`site/explain/attention.njk`).

- Front matter: `unlisted: true`, `course: true`, `courseTags`, `courseArt`,
  `courseSlides`, `courseParts`, `bodyClass: is-course`. The `description` and
  the lead must not repeat each other or the first slide.
- As many slides as the story needs. Two or three short sentences each, in the
  house voice (the `writing` skill). Detail goes in the source note.
- The last slide is "Read further": the papers, one short line each. A long
  list here shrinks every drawing on a phone (see step 3).
- Link to another explainer where a term is already explained there:
  `<a href="/explain/attention/#4">KV cache</a>`. The Arabic page links to the
  Arabic slide.
- Drawings: `scripts/diagrams/<name>-scenes.mjs`, one 400x240 scene per slide,
  seeded so the output is byte-identical. Copy the helpers from
  `attention-scenes.mjs`. The accent (`dg-human`) marks at most two things a
  scene is about. A drawing that implies a measured value it does not have says
  so in the source note.
- Paste the drawings and write the card in one step:
  `python3 scripts/diagrams/paste-scenes.py <name>-scenes.mjs site/explain/<name>.njk - <card>.svg -`
- The share image: `npm run build && node scripts/course-cards.mjs <name>`,
  then build again.

## 3. Check it like a reader

```
npm run build && node scripts/check-assets.mjs
node scripts/check-explainer.mjs <name>
```

`check-explainer.mjs` steps through every slide at 1280 wide, at 390 and 375
wide and in dark mode. It reports labels off the canvas or overlapping, slides
that do not fit, script errors, the drawing height at each size and the text
height of every slide on a phone. It writes a screenshot of every slide.

- Look at the screenshots. The script does not see an arrow crossing its own
  label, a box cutting into a token, or a drawing that says the wrong thing.
- On a phone the text area is as tall as the tallest slide, so the drawing gets
  what is left. Compare its height with a published explainer at the same size.
  If it is much smaller, shorten the tallest slide the script names.
- Once the page is listed, a closing slide that points to the next explainer is
  added. It takes room too, so leave some margin.

## 4. Review rounds

First the mechanical check of the source note:

```
node scripts/check-sources.mjs <name>
```

It looks up every quoted passage in the paper text, on the page the note
gives, and reports `MISSING` or `WRONG PAGE`. Our own words quoted in a note go
in single quotes so they are not looked up. On its first run it found a wrong
page and a quote of our own words in the published attention note. Fix the
note until it passes.

Then review in rounds, two at least and three at most:

1. Start a **new** agent for each round, never one that has seen the draft or an
   earlier round. Give it `reviewer.md` from this folder, word for word, with
   the paths filled in. The only thing it gets from earlier rounds is the list
   of findings you rejected and why.
2. Verify each finding yourself in the paper text before you apply it. A
   reviewer can be wrong too. Apply the true ones, update the source note, and
   write down each rejected one with its reason.
3. Build, then run `check-sources.mjs` and `check-explainer.mjs` again.
4. Stop when a round reports no `error`, and never before the second round. If
   the third round still reports an `error`, stop anyway and show Aymen the
   open findings with the draft. Do not run a fourth round.

Each round on the first two explainers found real errors the author had
missed: a claim the paper did not make ("writes nothing"), a result that holds
only "in theory", "slower" where the paper measured compute, a rebuilt cache
the paper says is never built.

Add a line to the source note for each round: the date, what it found, what was
fixed and what was rejected.

## 5. The Arabic page

Follow the `translating` skill. In addition:

- Terms the table does not have: search Arabic pages (IBM, Hugging Face,
  Ultralytics, Microsoft Learn) and use the form they use. If no Arabic source
  has the term, say so in the source note and give the English in brackets on
  first use. Add confirmed terms to the table in `translating`.
- English in brackets inside Arabic text breaks across lines and reorders. Keep
  each one whole: `<bdi dir="ltr" style="white-space:nowrap">(multi-query attention)</bdi>`.
- Write `KV&nbsp;cache` so it never splits across a line.
- Arabic letters sit lower than Latin ones: a label near the bottom edge that
  fits in English can run off the canvas in Arabic. The check script catches it.
- Labels go in the scene script's `AR` map. Re-run `paste-scenes.py` with the
  Arabic page and card. It must print `scenes same` for the English page.
- Run `check-explainer.mjs ar/<name>`, then review the Arabic in rounds as in
  step 4: a new agent each round, two to three rounds. Its brief is the
  translation review in `translating`, checking the Arabic against the English
  for meaning first, and `reviewer.md` steps 5 and 6 for the drawings.
- Add an "Arabic translation" section to the source note: who wrote it, who
  reviewed it, and the terms that are ours.

## 6. Show, then publish

- Commit locally as Labidi Aymen, no trailers, and show Aymen the screenshots
  (desktop and phone, both languages). Do not push a draft he has not seen.
- Publish only when he says so: remove `unlisted` from both pages, add the
  English URL to `site/_data/courseLoop.json` where it belongs in the order,
  build, run both checks, push to `master`.
- Check the deploy: `gh api repos/labidiaymen/aymen.co/commits/<sha>/check-runs`
  shows both Workers Builds. Then both pages and both share images return 200,
  and the explainer is on `/explain/` and `/ar/explain/`. Report the full URLs.
