# What happens when you call a model

Page: `site/learn/inference.njk`. Drawings: `scripts/diagrams/inference-scenes.mjs`.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | The request | The answer is written in small pieces, one after the other. | attention-is-all-you-need.pdf, p2 | "At each step the model is auto-regressive, consuming the previously generated symbols as additional input when generating the next." |
| 2 | Tokens | Text is read as tokens. A common word is often one token, a rare word often several. The split differs by model. | **ours** | General knowledge, no source here. The drawing's split of "tokenization" into "token" and "ization" is an illustration, not the output of a named tokenizer. |
| 3 | One token at a time | Predict the next token, add it, predict again, until a stop token or a limit. | attention-is-all-you-need.pdf, p2 | Same passage as slide 1. |
| 4 | Prefill | The whole prompt is read in one pass before the first token. | **ours** | Standard serving vocabulary. Consistent with the auto-regressive passage above, but no source here names "prefill". |
| 5 | Decode | One token per step, each step needs the one before. | attention-is-all-you-need.pdf, p2 | Same passage as slide 1. |
| 6 | The KV cache | Results for earlier tokens, keys and values, are kept in GPU memory. The cache grows with every token. | paged-attention.pdf, p1 | "the key-value cache (KV cache) memory for each request is huge and grows and shrinks dynamically." |
| 7 | Batching | A server runs many requests together. With continuous batching, a finished request leaves between steps and a waiting one takes its place. | orca.pdf, p2 | "we propose iteration-level scheduling, a new scheduling mechanism that schedules execution at the granularity of iteration (instead of request) where the scheduler invokes the execution engine to run only a single iteration of the model on the batch." |
| 7 | Batching | Without it, finished requests wait and new requests wait. | orca.pdf, p2 | "requests that have finished earlier than other requests in a batch cannot return to the client, while newly arrived requests have to wait until the current batch completely finishes." |
| 7 | Batching | One request alone uses only a small part of a GPU. | **ours** | Not quoted from a source. The line most likely to be challenged. |
| 8 | The agent loop | Each call sends the whole conversation again, so the prompt grows. | **ours** | How agent loops call a model. No source here. |
| 8 | The agent loop | Prompt caching reuses the work on the unchanged part of the prompt. | https://platform.claude.com/docs/en/build-with-claude/prompt-caching | "On subsequent requests with the same prefix, cached content is reused automatically." |
| 8 | The agent loop | "In an agent, the prompt grows much faster than the answer." | **ours** | Closing line. Needs Aymen's approval. |
| 9 | Read further | Links to the four sources above. | | |
