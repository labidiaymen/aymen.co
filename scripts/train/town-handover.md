# Town: what is left

Branch `claude/town-17976669348831`. Not on master. Read CLAUDE.md and
.claude/skills/writing/SKILL.md first.

## State

- 2D and 3D views, the rules run and the recorder (`scripts/train/town-record.cjs`) are done.
- The code that runs until Stop or ten minutes is committed but not tested.
- `scripts/train/town-replay.json.part` holds 167 real answers from Qwen3 0.6B (wasm, 2026-12-19), up to day 14.
  The cloud run ended when headless Chromium closed, so the final replay file was not written.

## To do

1. Build `scripts/experiments/town-replay.json` from the 167 answers, in the format `window.town.record()` returns.
   Copy the .part next to an output path and run `node scripts/train/town-record.cjs <out>.json` after
   `npm run experiments` and `npm run build`. It takes the .part as prior answers. Stop once the file is written.
   Never edit or invent an answer.
2. Runs go until Stop or ten minutes: a clear Stop and Play button, the same limit for the rules and a live run,
   and a status line with the day and the time left.
3. The comparison covers the same days for the model and the rules, and the page says which days. Real numbers only.
4. List it:
   - remove `unlisted: true`;
   - add an entry in `site/_data/experiments.json` after Web OS, with tags ["ai","3d"] and one sentence;
   - add `/images/experiments/town.png`, a 1200x750 light 3D capture, with no orange or sunrise colours, and set `og:` to it;
   - check the sitemap and that there is no noindex.
5. Run `npm run experiments`, `npm run build` and `node scripts/check-assets.mjs`.
6. Take screenshots at 1280 and 390, light and dark, plus the Experiments card and a short video.
   Show Aymen before pushing to master.
7. Commit as Labidi Aymen <labidipc@aymen.co>, with no Co-Authored-By and no Claude-Session trailers.
   Push to master only after he says yes, then give https://aymen.co/experiments/town/.

## Known

- Labels overlap in 3D on a phone.
- People sometimes cut across a lot while walking.
- Not tested: the live model button, a real phone, switching the view several times, and the 3D view during the rules run.

## Page text

- Plain declarative sentences.
- No em dashes, no semicolons, no emoji.
- Never start a sentence with "Most".
- Short.
