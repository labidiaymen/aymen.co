// Checks that every quoted passage in a source note is really in the paper,
// on the page the note gives.
//
//   node scripts/check-sources.mjs <name> [--text dir]
//
// Reads sources/<name>.md. For each table row it takes the papers and pages in
// the Source column ("dory.pdf, p1, p12") and every "quoted passage" in the
// Passage column, split at "...". Our own words quoted in a note go in single
// quotes, so they are not looked up. The PDFs in sources/papers/ are turned into
// text one line per page (cached in --text, default under the temp dir), and
// each passage is looked up with only letters and digits kept, so line breaks,
// ligatures and hyphenation do not matter.
//
// Prints one line per passage: ok, WRONG PAGE (found, but on another page) or
// MISSING (not in any listed paper). Exits 1 if any passage is not ok.
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const name = args.find((a) => !a.startsWith('--'));
const textArg = args.indexOf('--text');
const textDir = textArg >= 0 ? args[textArg + 1] : join(tmpdir(), 'paper-text');
if (!name) {
  console.error('usage: node scripts/check-sources.mjs <name> [--text dir]');
  process.exit(2);
}
mkdirSync(textDir, { recursive: true });

const normalize = (s) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const pagesCache = new Map();
function paperPages(paper) {
  if (pagesCache.has(paper)) return pagesCache.get(paper);
  const pdf = join(root, 'sources/papers', `${paper}.pdf`);
  const txt = join(textDir, `${paper}.txt`);
  let pages = null;
  if (!existsSync(txt) && existsSync(pdf)) {
    const info = execFileSync('pdfinfo', [pdf]).toString();
    const count = Number(/Pages:\s+(\d+)/.exec(info)[1]);
    const lines = [];
    for (let p = 1; p <= count; p++) {
      const page = execFileSync('pdftotext', ['-f', String(p), '-l', String(p), pdf, '-']).toString();
      lines.push(page.replace(/\n/g, ' '));
    }
    writeFileSync(txt, lines.join('\n'));
  }
  if (existsSync(txt)) {
    // Undo hyphenation at line ends before keeping letters only.
    pages = readFileSync(txt, 'utf8')
      .split('\n')
      .map((line) => normalize(line.replace(/(\w)- (\w)/g, '$1$2')));
  }
  pagesCache.set(paper, pages);
  return pages;
}

const note = readFileSync(join(root, 'sources', `${name}.md`), 'utf8');
let failures = 0;
let checked = 0;

for (const line of note.split('\n')) {
  if (!line.startsWith('|') || /^\|\s*-/.test(line) || /^\|\s*#\s*\|/.test(line)) continue;
  const cells = line.split('|').slice(1, -1).map((c) => c.trim());
  if (cells.length < 5) continue;
  const [row, slide, , source, passage] = cells;

  // "dory.pdf, p1, p12; ouro.pdf, p7" -> [{paper, pages}]
  const refs = [];
  for (const part of source.split(';')) {
    const paper = /([\w.-]+)\.pdf/.exec(part);
    if (!paper) continue;
    const pages = [...part.matchAll(/\bp(\d+)/g)].map((m) => Number(m[1]));
    refs.push({ paper: paper[1], pages });
  }
  // A page given inside the passage, as in "... values" (p3) or (p3, p4), also counts.
  const inline = [...passage.matchAll(/\((p\d+(?:,\s*p\d+)*)\)/g)].flatMap((m) =>
    [...m[1].matchAll(/p(\d+)/g)].map((n) => Number(n[1])),
  );
  for (const ref of refs) ref.pages.push(...inline);

  const quotes = [...passage.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const quote of quotes) {
    for (const piece of quote.split(/\.\.\.|…/)) {
      const needle = normalize(piece);
      if (needle.length < 12) continue;
      checked++;
      const label = `row ${row} (${slide}): "${piece.trim().slice(0, 60)}${piece.trim().length > 60 ? '...' : ''}"`;
      let status = 'MISSING';
      let where = '';
      for (const ref of refs) {
        const pages = paperPages(ref.paper);
        if (!pages) {
          where = `${ref.paper}.pdf not found, run bash sources/fetch.sh`;
          continue;
        }
        // A passage may run on from a listed page onto the next one, past the page number.
        if (ref.pages.some((p) => ((pages[p - 1] ?? '').replace(/\d+$/, '') + (pages[p] ?? '')).includes(needle))) {
          status = 'ok';
          break;
        }
        const found = pages.findIndex((p) => p.includes(needle));
        if (found >= 0) {
          status = 'WRONG PAGE';
          where = `${ref.paper}.pdf p${found + 1}, note says p${ref.pages.join(', p') || '?'}`;
        }
      }
      if (!refs.length) where = 'no paper in the Source column';
      if (status !== 'ok') failures++;
      console.log(`${status.padEnd(10)} ${label}${where ? `  [${where}]` : ''}`);
    }
  }
}

console.log(`\n${checked} passages checked, ${failures} not ok.`);
process.exit(failures ? 1 : 0);
