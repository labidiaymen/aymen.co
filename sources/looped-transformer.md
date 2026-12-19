# What is a looped transformer

Page: `site/explain/looped-transformer.njk`. Drawings: `scripts/diagrams/looped-scenes.mjs`.
Sourced on 2026-12-20. Page numbers are PDF pages.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | One block, many passes | A looped model runs one block of layers several times with the same weights, more work per token without more weights. | dory.pdf, p1; universal-transformers.pdf, p9 | "By repeatedly applying a shared block of layers, a looped model spends more computation per token in latent space without adding parameters." / "When running for a fixed number of steps, the Universal Transformer is equivalent to a multi-layer Transformer with tied parameters across all its layers." |
| 2 | Three parts | Input block once, recurrent block once per loop, output block once, input fed in again before every loop. | dory.pdf, p2 | "Its 72 layers are partitioned into a 16-layer input block, a 40-layer shared recurrent block, and a 16-layer output block. The input and output blocks run once, while the recurrent block runs k times, with the input block's output re-injected before every loop." Secondary pages that give 8, 20 and 8 layers are wrong. |
| 3 | Thinking without words | Reasoning models spend compute by writing tokens, a looped model spends it in its hidden state. | dory.pdf, p1; recurrent-depth.pdf, p1 | "this compute is mostly spent in token space: models generate longer reasoning traces" / "This stands in contrast to mainstream reasoning models that scale up compute by producing more tokens." |
| 3 | Thinking without words | One step of chain of thought per loop. | latent-thoughts.pdf, p1 | "proving that looped models implicitly generate latent thoughts and can simulate T steps of CoT with T loops." |
| 4 | Small but deep | A short block looped many times nearly matches a model as deep as all its loops, on reasoning tasks. | latent-thoughts.pdf, p1 | "for many synthetic reasoning problems like addition, p-hop induction, and math problems, a k-layer transformer looped L times nearly matches the performance of a kL-layer non-looped model". |
| 4 | Small but deep | Dory, 4 billion weights, beats models more than twice its size on average with two or more loops. | dory.pdf, p1 | "With two or more loops, Dory1.0-4B outperforms larger models such as Qwen3.5-9B, Gemma 4 12B, and Gemma 4 26B-A4B on average across 12 benchmarks." Reported by the authors, not checked. |
| 5 | Choose the depth | One model, any loop count per request. | dory.pdf, p1 | "a single checkpoint can be served at any loop count k and trade inference compute for accuracy per request, with no retraining and no model swap." "Quick" and "hard" requests are **ours**. The paper routes harder prompts to deeper loops in training: "a difficulty-aware loop curriculum that routes harder prompts to deeper loops." |
| 5 | Choose the depth | Ouro's gate stops looping when gains stall. | ouro.pdf, p7 | "a smaller value indicates that gains have stalled and LoopLM should opt for an early exit." |
| 5 | Choose the depth | The Universal Transformer let each token choose its number of steps. | universal-transformers.pdf, p4 | "Adaptive Computation Time (ACT) (Graves, 2016) is a mechanism for dynamically modulating the number of computational steps needed to process each input symbol". |
| 6 | Each loop costs | More loops mean more work per token, more than a standard model with the same weights. | dory.pdf, p1 | "partially offsetting the higher compute per token". The comparison with a standard model of the same weights is **ours**, from the recurrent block running k times. |
| 6 | Each loop costs | Fewer tokens with more loops, a whole task with two loops costs only a little more compute. | dory.pdf, p1, p12 | "two loops cost only 1.03–1.25× the compute of one loop across the four tasks". Also:  "across four agentic benchmarks, four loops reduce the number of generated tokens per attempt by 1.3–2.5× relative to one loop ... partially offsetting the higher compute per token." |
| 7 | The cache | A cache per loop grows with the loops. | dory.pdf, p14 | "a loop-i query attends to earlier tokens' loop-i keys and values. The recurrent block's KV memory therefore grows linearly with the loop count k". |
| 7 | The cache | Dory keeps the last loop only, same size as no loops, most of the gains kept. | dory.pdf, p14, p1 | "Last-loop KV caching ... maintains a single cache per recurrent attention layer, overwriting its entries at each loop." / "keeping its KV-cache footprint equal to that of a non-looped model at any loop count while retaining most of the accuracy gains." |
| 8 | Knowledge needs weights | About the same knowledge per weight, looping improves combining facts. | ouro.pdf, p3 | "recurrence does not increase raw knowledge storage (approximately 2 bits per parameter for looped and non-looped models) but dramatically enhances knowledge manipulation capabilities on tasks requiring fact composition and multi-hop reasoning." The bar heights in the drawing are not measured values. |
| 9 | Read further | Links to the five papers above. | | |

## Arabic translation

`site/ar/explain/looped-transformer.njk` translates the same 9 slides into Arabic.
It makes no claim the English slides do not make, so the rows above cover it.
Written by Claude on 2026-12-20 and reviewed once against the English by a
second Claude pass the same day. Not yet reviewed by Aymen. No Arabic source
was found for "looped transformer" (searched 2026-12-20), so المحوّل الحلقي
and النموذج الحلقي are ours, with the English in brackets on first use. Other
terms of ours: الحلقة (loop), التمريرة (pass), الكتلة المتكررة / كتلة الإدخال /
كتلة الإخراج, سلسلة أفكار (chain of thought), الحالة المخفية (hidden state),
نموذج الاستدلال (reasoning model, glossed because الاستدلال also means
inference on this site), بوابة (gate). Terms from the attention explainer and
the term table are kept: token and KV cache in English.
