"""Regenerate an explainer's drawings and paste them into its pages.

    python3 scripts/diagrams/paste-scenes.py <gen.mjs> <en.njk> <ar.njk|-> <art-en|-> <art-ar|->

Runs the generator plain and with --ar, replaces everything between
`<div class="ls-scenes">` and its closing div in each page, and, for an art
path under site/_includes/course-art/, rewrites the card from slide 1.
Pass `-` to skip a page or a card. Some cards are hand-picked drawings, not
slide 1 (gateway.svg is one): check `git diff` on the cards before committing.
"""
import re, subprocess, sys

gen, en, ar, art_en, art_ar = sys.argv[1:6]

def run(*args):
    return subprocess.run(["node", "scripts/diagrams/" + gen, *args],
                          capture_output=True, text=True, check=True).stdout.rstrip("\n")

for page, art, args in ((en, art_en, []), (ar, art_ar, ["--ar"])):
    if page == "-":
        continue
    out = run(*args)
    text = open(page, encoding="utf-8").read()
    a, b = '<div class="ls-scenes">\n', "\n      </div>\n"
    i = text.index(a) + len(a)
    k = text.index(b, i)
    changed = text[i:k] != out
    open(page, "w", encoding="utf-8").write(text[:i] + out + text[k:])
    print(page, "scenes changed" if changed else "scenes same")
    if art != "-":
        s0 = re.search(r'<svg class="ls-scene" data-scene="0"[^>]*>.*?</svg>', out, re.S).group(0)
        s0 = s0.replace('<svg class="ls-scene" data-scene="0"', '<svg class="course-art-svg"', 1)
        path = "site/_includes/course-art/" + art
        try:
            old = open(path, encoding="utf-8").read()
        except FileNotFoundError:
            old = ""
        open(path, "w", encoding="utf-8").write(s0 + "\n")
        print(art, "card same" if old.strip() == s0.strip() else "card written")
