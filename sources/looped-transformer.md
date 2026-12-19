# What is a looped transformer

Page: `site/explain/looped-transformer.njk`. Drawings: `scripts/diagrams/looped-scenes.mjs`.
Sourced on 2026-12-19. Page numbers are PDF pages.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | One block, many passes | A looped model runs one block of layers several times with the same weights, more work per token without more weights. | dory.pdf, p1; universal-transformers.pdf, p9 | "By repeatedly applying a shared block of layers, a looped model spends more computation per token in latent space without adding parameters." / "When running for a fixed number of steps, the Universal Transformer is equivalent to a multi-layer Transformer with tied parameters across all its layers." |
| 2 | Three parts | Input block once, recurrent block once per loop, output block once, input fed in again before every loop. | dory.pdf, p2 | "Its 72 layers are partitioned into a 16-layer input block, a 40-layer shared recurrent block, and a 16-layer output block. The input and output blocks run once, while the recurrent block runs k times, with the input block's output re-injected before every loop." Secondary pages that give 8, 20 and 8 layers are wrong. |
| 2 | Three parts | Dory is from NVIDIA. | dory.pdf, p1 | The authors' addresses are at nvidia.com and the paper is "© 2026 NVIDIA". arXiv lists no affiliation. |
| 3 | Thinking without words | Reasoning models spend compute by writing tokens, a looped model spends it in its hidden state. | dory.pdf, p1; recurrent-depth.pdf, p1 | "this compute is mostly spent in token space: models generate longer reasoning traces" / "This stands in contrast to mainstream reasoning models that scale up compute by producing more tokens." |
| 3 | Thinking without words | One step of chain of thought per loop. | latent-thoughts.pdf, p1 | "proving that looped models implicitly generate latent thoughts and can simulate T steps of CoT with T loops." |
| 4 | Small but deep | On synthetic tasks, the Latent Thoughts paper shows in theory that repeating one step can solve them. | latent-thoughts.pdf, p1 | "theoretical results showing that many such reasoning problems can be solved via iterative algorithms". "Such" means the synthetic problems: "for many synthetic reasoning problems like addition, p-hop induction, and math problems". |
| 4 | Small but deep | Depth can matter more than weights. | latent-thoughts.pdf, p1 | "many reasoning problems require a large depth but not necessarily many parameters". The paper states this as its claim, from its results on synthetic tasks. |
| 4 | Small but deep | On synthetic tasks, a short block looped many times nearly matches a model as deep as all its loops. | latent-thoughts.pdf, p1 | "for many synthetic reasoning problems like addition, p-hop induction, and math problems, a k-layer transformer looped L times nearly matches the performance of a kL-layer non-looped model". |
| 4 | Small but deep | Dory, 4 billion weights, beats models with more than twice its weights in total, on average with two or more loops. | dory.pdf, p1 | "With two or more loops, Dory1.0-4B outperforms larger models such as Qwen3.5-9B, Gemma 4 12B, and Gemma 4 26B-A4B on average across 12 benchmarks." Reported by the authors, not checked. The three models have 9, 12 and 26 billion weights in total. Gemma 4 26B-A4B uses about 4 billion per token, so the slide says 'in total'. |
| 5 | Choose the depth | One model, any loop count per request. | dory.pdf, p1 | "a single checkpoint can be served at any loop count k and trade inference compute for accuracy per request, with no retraining and no model swap." "Quick" and "hard" requests are **ours**. The paper routes harder prompts to deeper loops in training: "a difficulty-aware loop curriculum that routes harder prompts to deeper loops." |
| 5 | Choose the depth | Trained with a mix of loop counts. | dory.pdf, p2 | "retained the random loop sampling used in pretraining". The method is from a separate paper that Dory cites: "We train Dory1.0-4B with a mixture of loop counts (Ladhak et al., 2026)" (p1). The page says Dory is trained this way, not that Dory introduced it. |
| 5 | Choose the depth | Ouro, from ByteDance Seed and university partners, learns a gate that stops looping when gains stall. | ouro.pdf, p7 | "a smaller value indicates that gains have stalled and LoopLM should opt for an early exit." Affiliations "1 ByteDance Seed, 2 UC Santa Cruz, 3 Princeton University" (p1) and eight more, with most core contributors at ByteDance Seed. |
| 5 | Choose the depth | The Universal Transformer, from 2018, let each token choose its number of steps. | universal-transformers.pdf, p4 | "Adaptive Computation Time (ACT) (Graves, 2016) is a mechanism for dynamically modulating the number of computational steps needed to process each input symbol". arXiv 1807.03819, July 2018. The authors are from the University of Amsterdam, DeepMind and Google Brain (p1). Only the version with dynamic halting does this: "The Universal Transformer with dynamic halting determines the number of steps T for each position individually using ACT (Graves, 2016)" (p4). |
| 6 | Each loop costs | Every loop runs the recurrent block again, so more loops mean more work per token. | dory.pdf, p2, p1 | "the recurrent block runs k times" / "partially offsetting the higher compute per token". |
| 6 | Each loop costs | Fewer tokens with more loops, counting only the tokens it writes, a whole task with two loops costs at most a quarter more compute. | dory.pdf, p1, p12 | "Approximating generation compute as output tokens times layer applications per token" / "two loops cost only 1.03–1.25× the compute of one loop across the four tasks". Also:  "across four agentic benchmarks, four loops reduce the number of generated tokens per attempt by 1.3–2.5× relative to one loop ... partially offsetting the higher compute per token." The estimate counts only the tokens the model writes, not reading the prompt and tool outputs. The blocks in the drawing are not to scale. Dory's blocks are 16, 40 and 16 layers. |
| 6 | Each loop costs | Four loops cost up to about twice as much as one. | dory.pdf, p12 | "Four loops, by contrast, cost 1.07–2.04× the compute of one loop." Same estimate, written tokens only. |
| 7 | The cache | A cache per loop grows with the loops. | dory.pdf, p14 | "a loop-i query attends to earlier tokens' loop-i keys and values. The recurrent block's KV memory therefore grows linearly with the loop count k". |
| 7 | The cache | Keys and values are what each token leaves for later tokens to look up. | | **ours**, a plain gloss. The attention explainer, linked from the slide, explains them. |
| 7 | The cache | Dory keeps the last loop only, same size as no loops, most of the gains kept. | dory.pdf, p14, p1 | "Last-loop KV caching ... maintains a single cache per recurrent attention layer, overwriting its entries at each loop." / "keeping its KV-cache footprint equal to that of a non-looped model at any loop count while retaining most of the accuracy gains." Also from the cited paper: "Last-loop KV caching (Ladhak et al., 2026)" (p14). The drawing shows one cache per loop for the recurrent block only. The input and output blocks keep one cache each. |
| 8 | Knowledge needs weights | About the same knowledge per weight, in the same controlled tests looping improves combining facts. | ouro.pdf, p3 | "recurrence does not increase raw knowledge storage (approximately 2 bits per parameter for looped and non-looped models) but dramatically enhances knowledge manipulation capabilities on tasks requiring fact composition and multi-hop reasoning." The bar heights in the drawing are not measured values. |
| 1 | One block, many passes | A standard model runs each layer once, first to last. Token is a word or a piece of one. Weights are the numbers learned in training. | | **ours**, plain definitions. |
| 3, 4, 5, 6 | | The glosses for hidden state, made-up (synthetic) tasks, gate and agent tasks. | | **ours**, plain definitions. |
| | Description | Running the same layers again can stand in for a bigger model. | latent-thoughts.pdf, p1; dory.pdf, p1 | Rests on the slide 4 rows: on synthetic tasks a looped block nearly matches a deeper model, and Dory beats larger models on average. |
| 9 | Read further | Links to the five papers above, listed by arXiv date. Latent Thoughts was submitted to ICLR in October 2024, before it was on arXiv, so the slide does not say "oldest first". | | |

## Review rounds

Round 1, 2026-12-19, a new agent with `.claude/skills/explainer/reviewer.md`.
Each finding was checked in the paper text. Fixed: slide 6 overstated the
cost of two loops (the estimate counts only written tokens), slide 8 stated a
controlled-test result in general, slide 4 stated a theoretical result as fact
and "twice its size" held only for total weights, slide 9 was not oldest first
and named Ouro by its model name, the labs on slides 2 and 5 had no row,
"token", "gate", "synthetic" and "agent tasks" were not explained. Nothing
rejected. Slide 6 then grew to the tallest slide, so its comparison with a
standard model of the same weights was dropped.

Round 2, 2026-12-19, a new agent. One error fixed: slide 4 stated the
theoretical result for reasoning problems in general, the paper proves it for
synthetic problems. Also fixed: the four tested tasks on slide 6, the
controlled-test scope on slide 8, "steps" to "passes" on slide 5, a gloss for
keys and values on slide 7, a row for "depth can matter more than weights",
the credit of loop mixing and last-loop caching to Ladhak et al. in this note,
and the slide 9 card labels ("2018", "gate", "4B model"). Rejected: a gloss for
"layer" on slide 1, because slide 1 is already the tallest on phones and the
slide shows layers running in order. Rejected for now: larger small labels at
narrow widths, because `dg-sub` is shared by every explainer and is a site
change for Aymen to decide.

Round 3, 2026-12-19, a new agent. No errors. Fixed for clarity: slide 5 now
says only one version of the Universal Transformer let each token choose, and
Ouro is from ByteDance Seed "and other labs", slide 4 puts the measured result
before the theory, slide 6 adds the cost of four loops and puts the subject
first, slide 9 no longer says "oldest first", the glosses are marked ours, the
slide 2 arrow is drawn in the plain accent and the slide 5 one-loop block has
no loop arc. Rejected: tying "loop" to "pass" on slide 2 and a gloss for
"depth" on slide 4, for the same room on phones as in round 2, and labels for
the end boxes on slide 6, because slide 2 already names them. The review stops
here: round 3 found no error.

## Arabic translation

`site/ar/explain/looped-transformer.njk` translates the same 9 slides into Arabic.
It makes no claim the English slides do not make, so the rows above cover it.
Written by Claude on 2026-12-19 and reviewed once against the English by a
second Claude pass the same day. Not yet reviewed by Aymen. No Arabic source
was found for "looped transformer" (searched 2026-12-19), so المحوّل الحلقي
and النموذج الحلقي are ours, with the English in brackets on first use. Other
terms of ours: الحلقة (loop), التمريرة (pass), الكتلة المتكررة / كتلة الإدخال /
كتلة الإخراج, سلسلة أفكار (chain of thought), الحالة المخفية (hidden state),
نموذج الاستدلال (reasoning model, glossed because الاستدلال also means
inference on this site), بوابة (gate). Terms from the attention explainer and
the term table are kept: token and KV cache in English.
