# What happens when you call a model

Page: `site/explain/inference.njk`. Drawings: `scripts/diagrams/inference-scenes.mjs`.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | Tokens | Text is read as tokens. A common word is often one token, a rare word often several. The split differs by model. | **ours** | General knowledge, no source here. The drawing's split of "tokenization" into "token" and "ization" is an illustration, not the output of a named tokenizer. |
| 2 | One token at a time | The answer is written one token at a time: predict the next token, add it, predict again, until a stop token or a limit. | attention-is-all-you-need.pdf, p2 | "At each step the model is auto-regressive, consuming the previously generated symbols as additional input when generating the next." |
| 3 | Prefill | The whole prompt is read in one pass before the first token. | **ours** | Standard serving vocabulary. Consistent with the auto-regressive passage above, but no source here names "prefill". |
| 4 | Decode | One token per step, each step needs the one before. | attention-is-all-you-need.pdf, p2 | Same passage as slide 2. |
| 5 | The KV cache | Results for earlier tokens, keys and values, are kept in GPU memory. The cache grows with every token. | paged-attention.pdf, p1 | "the key-value cache (KV cache) memory for each request is huge and grows and shrinks dynamically." |
| 6 | Batching | A server runs many requests together. With continuous batching, a finished request leaves between steps and a waiting one takes its place. | orca.pdf, p2 | "we propose iteration-level scheduling, a new scheduling mechanism that schedules execution at the granularity of iteration (instead of request) where the scheduler invokes the execution engine to run only a single iteration of the model on the batch." The name "continuous batching" is in neither Orca nor PagedAttention: Orca calls the method iteration-level scheduling. |
| 6 | Batching | Without it, finished requests wait and new requests wait. | orca.pdf, p2 | "requests that have finished earlier than other requests in a batch cannot return to the client, while newly arrived requests have to wait until the current batch completely finishes." |
| 6 | Batching | One request alone uses only a small part of a GPU. | paged-attention.pdf, p1 | "This sequential generation process makes the workload memory-bound, underutilizing the computation power of GPUs and limiting the serving throughput." Was **ours** until 2026-12-15. |
| 7 | The agent loop | Each call sends the whole conversation again, so the prompt grows. | **ours** | How agent loops call a model. No source here. |
| 7 | The agent loop | Prompt caching reuses the work on the start of the prompt, as long as that start is exactly the same as in an earlier call made a few minutes before. | https://platform.claude.com/docs/en/build-with-claude/prompt-caching | "On subsequent requests with the same prefix, cached content is reused automatically." / "changing any block at or before the breakpoint produces a different hash." / "By default, the cache has a 5-minute lifetime." (checked 2026-12-15). The slide said "the unchanged part" before 2026-12-14. Changed on 2026-12-15 from "as in the last call". |
| 7 | The agent loop | "In an agent, the prompt grows much faster than the answer." | **ours** | Closing line. Needs Aymen's approval. |
| 8 | Read further | Links to the four sources above. | | |

## Arabic translation

`site/ar/explain/inference.njk` translates the same 8 slides into Arabic. It
makes no claim the English slides do not make, so the rows above cover it. The
translation was written by Claude on 2026-12-12 and is not yet reviewed by
Aymen. Technical terms follow the term table in `.claude/skills/translating/SKILL.md` (2026-12-14): the Arabic word, with the English in brackets on first use. Here that gives المعالجة على دفعات for batching. token, prompt,
prefill, decode, KV cache, keys and values, GPU, continuous batching, batch,
prompt caching and Transformer stay in English. The example words in the drawings of slides 1 and 2
("agent", "tokenization", "The cat sat on") stay in English, and the drawing labels write token in English, as the text does. "Code" is الكود, the word developers say, not
الشيفرة (Aymen, 2026-12-12).
