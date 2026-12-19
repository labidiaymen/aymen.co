---
name: translating
description: How to translate an aymen.co explainer (or any page) into Arabic, and how to review an Arabic page. Use when asked to translate, to build the Arabic version of an explainer, to fix or review the Arabic wording, or to check Arabic technical terms.
---

# Translating to Arabic

Everything here comes from the first twelve Arabic explainers and the review
that followed them (2026-12-14): three reviewers, one comparing every term with
Arabic reference sites. The mistakes listed below were all made once.

## What a translation is

A translation says exactly what the English says. Nothing added, nothing
dropped, nothing softened. "can" stays "can", "a few" stays "a few", "may"
(permission) is not "can" (ability). If the English is wrong, fix the English
first, with its source note, then translate.

Clear Modern Standard Arabic that a developer reads easily. Not stiff, not
dialect. Plain sentences in normal order, the same as the English voice: see
the `writing` skill. No emoji.

## Files

For an explainer with slug `x`:

| File | What to do |
|---|---|
| `site/ar/explain/x.njk` | The page. Copy the English page's structure. |
| `scripts/diagrams/x-scenes.mjs` | Add Arabic labels to its `AR = {...}` map. The English output must not change. |
| `site/_includes/course-art/ar/x.svg` | The card on `/ar/explain/`. Written by the paste script. |
| `site/explain/x.njk` | Add `translation: { url: "/ar/explain/x/", lang: "ar", label: "عربي" }`. |

Arabic front matter: `lang: ar`, `dir: rtl`, `permalink: /ar/explain/x/`,
`courseArt: course-art/ar/x.svg`, `bodyClass: is-course`,
`translation: { url: "/explain/x/", lang: "en", label: "English" }`. No
`course: true` and no `courseSlides`: the English page owns the listing data.
Buttons: السابق and التالي. Kicker: شرح تفاعلي. The last slide is للاستزادة,
with "المصادر التي بُنيت عليها هذه الشرائح:". Link titles of sources stay in
English, the description after them is Arabic.

Regenerate the drawings into both pages:

```
python3 scripts/diagrams/paste-scenes.py x-scenes.mjs site/explain/x.njk site/ar/explain/x.njk x.svg ar/x.svg
```

It must print `site/explain/x.njk scenes same`. If the English changed, the
map leaked into the English output: fix the generator. Some English cards are
hand-picked, not slide 1 (`gateway.svg`): pass `-` for those and check
`git diff site/_includes/course-art/` before committing.

## Terms

Use the term Arabic developers already read on AWS, Microsoft Learn, Google
and Hsoub Academy. Give the English in brackets the first time on a page, then
Arabic only. Keep English only where the sources disagree or no Arabic term is
in use.

| English | Arabic | Note |
|---|---|---|
| embedding | التضمين | First use: التضمين (embedding). Plural تضمينات. |
| vector | متجه، متجهات | Watch the case: يعطي متجهًا. |
| workflow | سير العمل | Indefinite: سير عمل. |
| container | حاوية | Feminine. |
| gateway (LLM) | بوابة LLM، البوابة | Feminine: البوابة توجّه. |
| endpoint | نقطة نهاية | |
| load balancing | موازنة الأحمال | |
| caching | التخزين المؤقت | "prompt caching" stays English, it is a feature name. |
| rate limit | حدّ المعدّل، حدود المعدّل | |
| fallbacks | البدائل الاحتياطية | |
| deployment | عملية نشر | |
| virtual key | مفتاح افتراضي | |
| client / server / host | العميل / الخادم / المضيف | MCP server is خادم MCP. |
| router (MoE) | الموجّه | |
| feed-forward | التغذية الأمامية | |
| batching | المعالجة على دفعات | "continuous batching" stays English. |
| arguments | الوسائط | معاملات means parameters. |
| reranker | مُعيد الترتيب | |
| RAG | التوليد المعزّز بالاسترجاع | First use: RAG، أي التوليد المعزّز بالاسترجاع (retrieval-augmented generation). |
| agent / subagent | الوكيل / وكيل فرعي، وكلاء فرعيون | |
| tool / tool call | الأداة / استدعاء أداة | الأداة is feminine: الأداة تفشل. |
| context window | نافذة السياق | |
| quantization | التكميم | |
| attention | الانتباه | IBM, Hugging Face and Ultralytics Arabic pages (2026-12-19). |
| query / key / value | الاستعلام / المفتاح / القيمة | Plural المفاتيح، القيم. |
| head (attention) | رأس، الرؤوس | multi-head attention is الانتباه متعدد الرؤوس. |
| transformer | المحوّل | First use: المحوّل (transformer). Most Arabic pages use it. |
| multi-query / grouped query attention | الانتباه متعدد الاستعلامات / الانتباه ذو الاستعلامات المجمّعة | Ultralytics glossary. |
| sliding window attention | انتباه النافذة المنزلقة | |
| latent vector | المتجه الكامن | |
| linear attention | الانتباه الخطي | |
| weights / activations | الأوزان / التنشيطات | |
| neural network | الشبكة العصبية | Google ML Crash Course, Arabic. |
| neuron | العصبون | Ours. Some pages use العُقد or الخلايا العصبية. |
| bias | الانحياز | Google ML Crash Course, Arabic. |
| hidden layer | الطبقة المخفية | Google ML Crash Course, Arabic. |
| cost | التكلفة | |
| backpropagation | الانتشار العكسي | Google ML Crash Course, Arabic. |
| gradient / gradient descent | التدرج / انحدار التدرج | Google ML Crash Course, Arabic. |
| differentiable | قابل للاشتقاق | Ultralytics, Arabic. |
| evolution strategies | استراتيجيات التطور | Ours, no Arabic source found. |
| compiler / interpreter | المترجم / المفسّر | References split (مصرّف، المحول البرمجي). Keep المترجم. |
| parser / lexer | المحلّل النحوي / المحلّل المعجمي | Not المحلّل alone. |
| runtime | بيئة التشغيل | |
| garbage collector | جامع القمامة | |
| just-in-time | الترجمة أثناء التشغيل (just-in-time) | |
| chip | رقاقة | Not شريحة: شرائح already means the slides. |
| machine code | كود الآلة | |
| code | الكود | |
| spec / engine | المواصفة / المحرّك | |
| pull request | طلب دمج | |
| token, prompt | English | Sources disagree (رمز مميز، وحدات، مُوجِّه، مطالبة), and رمز already means an error code or an OAuth token here. |
| bytecode, KV cache, prefill, decode, harness, skill, hook, commit | English | No Arabic term in use. |
| perplexity, KL divergence, cosine similarity | English | |

The same term in the drawings and the text. A drawing that says توكن next to a
text that says token was a real bug.

## Grammar that went wrong

- **"Fit" is يتّسع لـ with the container as subject.** السياق يتّسع لكل
  مستنداتك. Never "المستندات تتّسع في السياق". For hardware: لا يسعه GPU واحد،
  صار يمكن تشغيله على عتاد أصغر.
- **فات and فوّت.** "The search misses a match" is البحث يُفوِّت تطابقًا. With
  فات the thing missed is the subject.
- **احتاج takes إلى.** يحتاج إلى أيٍّ منهم.
- **استبدل is easy to read backwards.** Use استعاض عن X بـ Y, where Y is new.
- **Agreement.** Two subjects take a dual verb (فقد ينتظران). Non-human plurals
  take a feminine singular (الاستدعاءات تُرى). Check the gender of a borrowed
  word once and keep it: API is feminine here (واجهة).
- **Conditions.** وإلا رُفض، not وإلا يُرفض.
- **بل does not open a sentence** after a full stop. Join with a comma.
- **الاستدعاء الأخير reads as the final call.** For the previous one: السابق.
- **Do not calque.** "speaks MCP" is يدعم MCP. "recover" is يصحّح مساره.
  "noisy work" is العمل الذي يُنتج مخرجات كثيرة. "end up close" is يصبح قريبًا.
- **Plan as a subscription** is باقة, not خطة.
- **Quotes** are «…», not "…".

## Right to left

- Attach Arabic to an English word with a no-break space: `الـ&nbsp;token`,
  `بالـ&nbsp;API`, `بـ&nbsp;<code>`. In front matter and `data-title`, where an
  entity would show literally, use the U+00A0 character itself.
- و is joined to the next word, Latin or not: `وgit`، `وNode.js`.
- A number next to a unit or a Latin run goes in `<bdi dir="ltr">`:
  `<bdi dir="ltr">16&nbsp;GB</bdi>`. A Latin string that starts or ends with a
  number or punctuation goes in `<code>` or `<bdi dir="ltr">`, or it reorders:
  `1125 passed, 0 failed` and `LLM.int8()` both displayed backwards.
- In the drawings, a label that mixes Arabic and Latin goes in a right-to-left
  isolate: `"&#x2067;خادم MCP&#x2069;"`. The drawings are laid out left to right.
- Keep drawing labels short. A label anchored near the edge runs off the
  canvas (يُعاد استخدامه did, يُستعاد fits).

## Checks

1. `npm run build` and `node scripts/check-assets.mjs`.
2. Text spills: render every scene of the Arabic page and compare each `<text>`
   box with the canvas and with the box it sits in.
3. Fit: step through every slide at 1280, 390 and 375 wide, light and dark.
   Text, drawing and buttons stay inside the screen.
4. Look at the page. The language switch keeps the slide: `/ar/explain/x/#5`.
5. Read it against the English one more time, slide by slide.

## Reviewing an Arabic page

Compare slide by slide with the English: meaning first, then grammar, then
right-to-left, then terms against the table above. Report each problem with
the file and line, the current Arabic, what is wrong, and the replacement.
Mark style preferences as optional. Do not invent problems.
