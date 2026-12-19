# What is attention

Page: `site/explain/attention.njk`. Drawings: `scripts/diagrams/attention-scenes.mjs`.
Sourced on 2026-12-19. Page numbers are PDF pages.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | Looking back | Each token looks at itself and the tokens before it. | attention-is-all-you-need.pdf, p5 | "self-attention layers in the decoder allow each position in the decoder to attend to all positions in the decoder up to and including that position." |
| 1 | Looking back | In a standard transformer, every layer has its own attention. | attention-is-all-you-need.pdf, p3 | Each of the N = 6 identical layers has a self-attention sub-layer (section 3.1). |
| 1 | Looking back | Attention is how the model finds out that "it" means the cat. | attention-is-all-you-need.pdf, p14 | "Two attention heads, also in layer 5 of 6, apparently involved in anaphora resolution." The example sentence is **ours**. |
| 2 | Query, key, value | Three vectors per token, from learned weights. | attention-is-all-you-need.pdf, p4 | "linearly project the queries, keys and values h times with different, learned linear projections" |
| 2 | Query, key, value | The query is compared with every key, the scores become weights, the output is a mix of the values. | attention-is-all-you-need.pdf, p4 | "We compute the dot products of the query with all keys, divide each by √dk, and apply a softmax function to obtain the weights on the values." / "The output is computed as a weighted sum" ... "of the values" (p3, p4). "Add up to one" is what a softmax does. The wording of what the query, key and value "say" is **ours**. |
| 3 | Heads | Several heads side by side, each following a different relation. Results joined and passed on. | attention-is-all-you-need.pdf, p5 | "Multi-head attention allows the model to jointly attend to information from different representation subspaces at different positions." / "These are concatenated and once again projected". |
| 4 | The KV cache | Keys and values of earlier tokens are kept, and the cache grows. | paged-attention.pdf, p1; multi-query.pdf, p1 | "the key-value cache (KV cache) memory for each request is huge and grows and shrinks dynamically." / "incremental inference ... is often slow, due to the memory-bandwidth cost of repeatedly loading the large "keys" and "values" tensors." |
| 5 | Long text | Work grows with the square of the length, memory in step with it. | mistral-7b.pdf, p2 | "The number of operations in vanilla attention is quadratic in the sequence length, and the memory increases linearly with the number of tokens." "Four times" for twice the length follows from quadratic. |
| 6 | Shared keys | Multi-query attention shares one key and value head across all query heads. | multi-query.pdf, p1 | "the keys and values are shared across all of the different attention "heads", greatly reducing the size of these tensors" |
| 6 | Shared keys | Grouped query attention sits between. | gqa.pdf, p1 | "a generalization of multi-query attention which uses an intermediate (more than one, less than number of query heads) number of key-value heads." |
| 7 | A window | A token sees a window of fixed size, and the cache keeps only the window. | mistral-7b.pdf, p2 | "each token can attend to at most W tokens from the previous layer" / "A fixed attention span means that we can limit our cache size using a rolling buffer cache. The cache has a fixed size of W". |
| 7 | A window | Reach grows by one window per layer. Mistral 7B uses the window in every layer. | mistral-7b.pdf, p2 | "At each attention layer, information can move forward by W tokens." Table 1 gives one window_size for the whole model. |
| 7 | A window | Gemma 2 alternates window and full attention layers. | gemma-2.pdf, p2 | "We alternate between a local sliding window attention ... and global attention ... in every other layer. The sliding window size of local attention layers is set to 4096 tokens, while the span of the global attention layers is set to 8192 tokens." 8192 is Gemma 2's context length, so 'sees the whole text' holds up to that length. |
| 8 | A compressed cache | Keys and values compressed into one latent, which is what the cache stores. | deepseek-v2.pdf, p7 | "The core of MLA is the low-rank joint compression for keys and values to reduce KV cache" / "During inference, MLA only needs to cache c_t^KV". |
| 8 | A compressed cache | Plus a small key for position. | deepseek-v2.pdf, p8 | "we propose the decoupled RoPE strategy that uses additional multi-head" ... "queries" ... "and a shared key" ... "to carry RoPE". |
| 8 | A compressed cache | Attention works from the latent, the full keys and values are never stored. | deepseek-v2.pdf, p7 | "since W^UK can be absorbed into W^Q, and W^UV can be absorbed into W^O, we even do not need to compute keys and values out for attention." Fixed on 2026-12-19: the slide first said the keys and values were rebuilt. |
| 9 | Fewer attention layers | Jamba: one attention layer for every seven Mamba layers. | jamba.pdf, p5 | "a : m = 1 : 7: ratio attention-to-Mamba layers." The drawing shows 1 in 8. |
| 9 | Fewer attention layers | A Mamba layer keeps a summary of fixed size. Linear attention works in a similar way. | mamba-2.pdf, p1, p5 | SSMs have "constant state size during generation." / The paper's title, "Transformers are SSMs", and its link between SSMs and "linear attention (Katharopoulos et al. 2020)". |
| 9 | Fewer attention layers | A fixed state cannot hold every detail exactly. The attention layers look back precisely. | jamba.pdf, p9 | **ours**, reasoned from the constant state. Jamba shows the effect: "pure Mamba fails, suggesting that it struggles to develop in-context learning capabilities, while the Attention-Mamba hybrid exhibits in-context learning similar to vanilla Transformers." |
| 10 | Read further | Links to the eight papers above. | | |

## Arabic translation

`site/ar/explain/attention.njk` translates the same 10 slides into Arabic.
It makes no claim the English slides do not make, so the rows above cover it.
Written by Claude on 2026-12-19 and reviewed once against the English by a
second Claude pass the same day. Not yet reviewed by Aymen. Terms follow
`.claude/skills/translating/SKILL.md`: token and KV cache stay in English.
Terms the table did not have, checked on 2026-12-19 against Arabic pages from
IBM (ibm.com/sa-ar/think/topics/self-attention), Hugging Face
(huggingface.co/docs/transformers/ar/attention) and the Ultralytics glossary
(ultralytics.com/ar/glossary: attention-mechanism, grouped-query-attention-gqa,
sliding-window-attention): الانتباه (attention), الاستعلام / المفتاح / القيمة
(query / key / value), الرؤوس (heads), المحوّل (transformer), الانتباه متعدد
الاستعلامات (multi-query attention), الانتباه ذو الاستعلامات المجمّعة (grouped
query attention), انتباه النافذة المنزلقة (sliding window attention), المتجه الكامن
(latent vector), الانتباه الخطي (linear attention). No Arabic page was found for
multi-head latent attention or hybrid models: الانتباه الكامن متعدد الرؤوس and
النماذج الهجينة are ours, with the English in brackets.
