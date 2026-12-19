# What is a mixture of experts

Page: `site/explain/mixture-of-experts.njk`. Drawings: `scripts/diagrams/moe-scenes.mjs`.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | Experts | In a standard model every token passes through every part of every layer. | sparsely-gated-moe.pdf, p1; switch-transformers.pdf, p1 | "typical deep learning models, where the entire model is activated for every example" / "In deep learning, models typically reuse the same parameters for all inputs." The papers say "example", the slide says "token". Sourced on 2026-12-15. |
| 1 | Experts | A mixture of experts replaces the feed-forward block inside a layer with several copies of it, each with its own weights. | mixtral.pdf, p1 | "Mixtral has the same architecture as Mistral 7B, with the difference that each layer is composed of 8 feedforward blocks (i.e. experts)." The p2 table gives hidden_dim 14336, the feed-forward size of Mistral 7B: each expert is a full-size copy, not a piece. GShard puts experts in every other layer (gshard.pdf, p6), so the slide says "a layer", not "each layer". Fixed on 2026-12-14 after a review against the sources. |
| 2 | The router | A router scores the experts and sends each token to the best few. | sparsely-gated-moe.pdf, p1 | "A trainable gating network determines a sparse combination of these experts to use for each example." |
| 2 | The router | Some models send each token to two experts. | mixtral.pdf, p1 | "For every token, at each layer, a router network selects two experts to process the current state and combine their outputs." |
| 2 | The router | Others send it to only one. | switch-transformers.pdf, p6 | "we instead use a simplified strategy where we route to only a single expert." |
| 3 | Only a few run | Only the chosen experts compute. The size of a large model, the work per token of a smaller one. | mixtral.pdf, p4 | "The memory costs for serving Mixtral are proportional to its sparse parameter count", read with the active parameter count on p1. The slide simplifies: see the overhead passage under slide 8. |
| 4 | Per token, not per topic | The router chooses per token and per layer. Two words in the same sentence can go to different experts. No clear pattern of experts by topic. | mixtral.pdf, p7 | "Surprisingly, we do not observe obvious patterns in the assignment of experts based on the topic." The paper also notes "consecutive tokens are often assigned the same experts", so the slide says "can", not "often". Fixed on 2026-12-14 after a review against the sources. |
| 5 | Balance | A router left alone favours the same few experts, and the imbalance reinforces itself. | sparsely-gated-moe.pdf, p5 | "the gating network tends to converge to a state where it always produces large weights for the same few experts. This imbalance is self-reinforcing, as the favored experts are trained more rapidly and thus are selected even more by the gating network." |
| 5 | Balance | Training adds a penalty to spread tokens evenly. | switch-transformers.pdf, p7 | "Using the auxiliary load balancing loss (next section) with a high enough coefficient ensured good load balancing." |
| 6 | Memory | Every expert stays loaded. Saves compute, not memory. | mixtral.pdf, p4 | "The memory costs for serving Mixtral are proportional to its sparse parameter count" |
| 7 | Serving | Experts are spread across GPUs, tokens travel to them. | gshard.pdf, p6 | "experts in the MoE layer are infeasible to be replicated in all the devices due to its sheer size and the only viable strategy is to shard experts into many devices." |
| 7 | Serving | The traffic between devices. | gshard.pdf, p11 | "AllToAll This operator logically splits the input of each participant along one dimension, then sends each piece to a different participant." |
| 7 | Serving | Routing adds overhead. | mixtral.pdf, p4 | "the SMoEs layer introduces additional overhead due to the routing mechanism and due to the increased memory loads when running more than one expert per device." |
| 7 | Serving | "That traffic is an extra cost of the design." | switch-transformers.pdf, p13, p22 | "our Switch Transformers incurs additional communication costs across devices" / "we do an all-to-all communication ... There are additional communication costs". Sourced on 2026-12-15. The earlier line, "a cost a dense model does not have", was wrong: a dense model split across GPUs also communicates (gshard.pdf, p6, allreduce). |
| 8 | Read further | Links to the four papers above. The drawing labels GShard "many chips": it ran on TPUs ("2048 TPU v3 accelerators"). | | |

## Arabic translation

`site/ar/explain/mixture-of-experts.njk` translates the same 8 slides into Arabic.
It makes no claim the English slides do not make, so the rows above cover it.
The translation was written by Claude on 2026-12-12 and is not yet reviewed by
Aymen. Technical terms follow the term table in `.claude/skills/translating/SKILL.md` (2026-12-14): the Arabic word, with the English in brackets on first use. Here that gives الموجّه (router) and التغذية الأمامية (feed-forward). token, GPU and the paper names (Sparse, GShard, Switch, Mixtral) stay in English. The example words in the
drawing for slide 4 ("The", "cat", "sat") also stay in English. "Code" is الكود,
the word developers say, not الشيفرة (Aymen, 2026-12-12).
