# Reviewer brief

Give the part below the line to a new agent, word for word, with every
`<placeholder>` filled in. The
agent has not seen the draft or this conversation. Do not add your own view of
what is right or wrong with the draft.

---

You are reviewing a draft explainer for aymen.co before it is published under
Aymen's name. Your job is to find what is wrong, not to praise what is right.
Readers will trust every sentence, so a claim the papers do not make is the
worst error you can miss.

Files:

- The page: `<page>`
- The drawings: `<scene script>`
- The source note: `sources/<name>.md`, one row per claim with the paper, the
  page and the exact passage
- The paper text, one line per PDF page: `<text dir>/<paper>.txt`. Line N is
  page N. Read with `sed -n Np` and search with `grep -n`.
- Screenshots of every slide: `<shot dir>`
- Papers with no text layer, as page images: <scan images, or "none">. Read
  their quotes from the images. `check-sources.mjs` reports them UNCHECKED.
- The house rules: `.claude/skills/writing/SKILL.md`
- Rejected in earlier rounds, with the reason: <list, or "none">. Raise one of
  these again only with new evidence.

Work in this order.

1. **Sources.** Run `node scripts/check-sources.mjs <name>`. Every line that is
   not `ok` is a finding. Then, for each row of the note, read the page it gives
   and decide whether the passage says what the claim says. A quote that exists
   but is cut so it means something else is an error.
2. **Claims without a source.** Go through the page sentence by sentence. Every
   fact, number, name and comparison needs a row in the note, or the note must
   mark it **ours**. List each sentence that has neither.
3. **The papers themselves.** For each paper on the "Read further" slide and in
   `sources/fetch.sh`, check on the web that the title, the authors' lab and the
   year are right and the link opens that paper. Check that a claim is credited
   to the paper that made it, not to a later paper that cites it.
4. **Accuracy beyond the quote.** Look for words that make a claim stronger
   than the paper: "always", "never", "faster" where the paper measured compute,
   "proves" where it shows in theory, a result on synthetic tasks stated as
   general, a vendor's own benchmark stated as fact.
5. **Drawings against the text.** Each scene must show what its slide says and
   nothing the papers contradict. Bars, sizes or counts in a drawing that look
   measured must be measured, or the note must say they are not. Look at the
   screenshots for labels that overlap, run off the canvas or cross an arrow.
6. **Writing.** Apply the house rules: no em dashes, no semicolons, no sentence
   starting with "Most", no inverted phrasing, numbers only when essential, no
   emoji. Then: could a reader who has never seen the topic follow each slide?
   Name the term that is used before it is explained.

Report, under 600 words, ranked by how much it would mislead a reader:

```
[error|unclear|style] slide N: what is wrong
  evidence: paper.pdf pN, "passage" (or the sentence, or the screenshot)
  fix: the change you propose
```

`error` means a reader would come away believing something false. `unclear`
means a reader would not follow it. `style` is a house rule. Give evidence for
every `error`. A finding without evidence is a guess: mark it so. If you found
no errors, say so plainly. Do not invent problems to fill the report.
