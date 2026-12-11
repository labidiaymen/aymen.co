# What is a mixture of experts

Page: `site/learn/mixture-of-experts.njk`. Drawings: `scripts/diagrams/moe-scenes.mjs`.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | A dense model | In a standard model every token passes through every part of every layer. | **ours** | Definition by contrast. No source here. |
| 2 | Experts | A mixture of experts replaces the feed-forward block with several smaller networks. | mixtral.pdf, p1 | "each layer is composed of 8 feedforward blocks (i.e. experts)." |
| 3 | The router | A router scores the experts and sends each token to the best few. | sparsely-gated-moe.pdf, p1 | "A trainable gating network determines a sparse combination of these experts to use for each example." |
| 3 | The router | Some models send each token to two experts. | mixtral.pdf, p1 | "For every token, at each layer, a router network selects two experts to process the current state and combine their outputs." |
| 3 | The router | Others send it to only one. | switch-transformers.pdf, p6 | "we instead use a simplified strategy where we route to only a single expert." |
| 4 | Only a few run | Only the chosen experts compute. The size of a large model, the work per token of a smaller one. | mixtral.pdf, p4 | "The memory costs for serving Mixtral are proportional to its sparse parameter count", read with the active parameter count on p1. The slide simplifies: see the overhead passage under slide 8. |
| 5 | Per token, not per topic | The router chooses per token and per layer. No clear pattern of experts by topic. | mixtral.pdf, p7 | "Surprisingly, we do not observe obvious patterns in the assignment of experts based on the topic." |
| 6 | Balance | A router left alone favours the same few experts, and the imbalance reinforces itself. | sparsely-gated-moe.pdf, p5 | "the gating network tends to converge to a state where it always produces large weights for the same few experts. This imbalance is self-reinforcing, as the favored experts are trained more rapidly and thus are selected even more by the gating network." |
| 6 | Balance | Training adds a penalty to spread tokens evenly. | switch-transformers.pdf, p7 | "Using the auxiliary load balancing loss (next section) with a high enough coefficient ensured good load balancing." |
| 7 | Memory | Every expert stays loaded. Saves compute, not memory. | mixtral.pdf, p4 | "The memory costs for serving Mixtral are proportional to its sparse parameter count" |
| 8 | Serving | Experts are spread across GPUs, tokens travel to them. | gshard.pdf, p6 | "experts in the MoE layer are infeasible to be replicated in all the devices due to its sheer size and the only viable strategy is to shard experts into many devices." |
| 8 | Serving | The traffic between devices. | gshard.pdf, p11 | "AllToAll This operator logically splits the input of each participant along one dimension, then sends each piece to a different participant." |
| 8 | Serving | Routing adds overhead. | mixtral.pdf, p4 | "the SMoEs layer introduces additional overhead due to the routing mechanism and due to the increased memory loads when running more than one expert per device." |
| 8 | Serving | "That traffic between GPUs is a cost a dense model does not have." | **ours** | Open to challenge: a dense model split across GPUs also communicates. A safer line was offered: "That traffic is an extra cost of the design." |
| 9 | Read further | Links to the four papers above. | | |
