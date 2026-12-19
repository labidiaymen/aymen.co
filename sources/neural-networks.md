# What is a neural network

Page: `site/explain/neural-networks.njk`. Drawings: `scripts/diagrams/neural-networks-scenes.mjs`.
Sourced on 2026-12-19. The explainer is about the idea, with no experiment as
its example. It replaces a first draft (branch `claude/nn-explainer`) that was
built on the code of the robot experiment. Page numbers of PDFs are PDF pages.

- **BP**: D. E. Rumelhart, G. E. Hinton, R. J. Williams, "Learning representations by back-propagating errors", Nature 323, 533-536, 9 October 1986. `papers/backprop.pdf`, from Hinton's page (https://www.cs.toronto.edu/~hinton/absps/naturebp.pdf). A scan with no text layer: its quotes were read from the page images (PDF p1 is journal page 533, p2 is 534), and `check-sources.mjs` marks them UNCHECKED. Not committed.
- **DL**: I. Goodfellow, Y. Bengio, A. Courville, "Deep Learning", MIT Press 2016, chapter 6, "Deep Feedforward Networks". `papers/deep-learning-ch6.html`, the free online chapter (https://www.deeplearningbook.org/contents/mlp.html). Not committed: the book is not under a free license.
- **ZHANG**: C. Zhang, S. Bengio, M. Hardt, B. Recht, O. Vinyals, "Understanding deep learning requires rethinking generalization", ICLR 2017, arXiv:1611.03530v2. `papers/rethinking-generalization.pdf`. Not committed.
- **ES**: T. Salimans, J. Ho, X. Chen, S. Sidor, I. Sutskever, "Evolution Strategies as a Scalable Alternative to Reinforcement Learning", arXiv:1703.03864v2. `papers/evolution-strategies.pdf`. Not committed.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | Numbers in, numbers out | A network reads numbers and answers with numbers. | DL | "A feedforward network deﬁnes a mapping". A picture, a sound or a sentence turned into numbers first is **ours**, a plain description. |
| 2 | One neuron | Each input times a weight, added up, with a bias. | BP | "The total input, xj, to unit j is a linear function of the outputs, yi, of the units that are connected to j and of the weights, wji, on these connections" / "Units can be given biases by introducing an extra input to each unit which always has a value of 1." |
| 2 | One neuron | Then squashed, tanh is a common one. | BP, DL | BP: "A unit has a real-valued output, yj, which is a non-linear function of its total input". DL: "the hyperbolic tangent activation function g(z) = tanh(z)". That tanh stays between −1 and 1 is its definition. |
| 2 | One neuron | The example: 0.5 × 0.8 + (−1) × 0.3 + 0.1 = 0.2, tanh(0.2) = 0.197. | | **ours**, made-up numbers. Computed: `Math.tanh(0.2).toFixed(3)` is 0.197. |
| 3 | Layers | Layers, each reads the one before, hidden in between. | DL | "Because the training data does not show the desired output for each of these layers, they are called hidden layers." / "the learning algorithm must decide how to use these layers to best implement an approximation of f∗". |
| 3 | Layers | Hidden units find their own features. | BP | "internal 'hidden' units which are not part of the input or output come to represent important features of the task domain". |
| 4 | Why the squash | Without it, the layers add up to one linear function. | DL | "if f(1) were linear, then the feedforward network as a whole would remain a linear function of its input." 'a straight line' is **ours**, the picture of a linear function of one input. |
| 4 | Why the squash | With it, the network can learn how inputs interact. | DL | "the model capacity is limited to linear functions, so the model cannot understand the interaction between any two input variables." |
| 5 | The weights are the knowledge | Learning changes the weights, a new network starts random. | BP | "The procedure repeatedly adjusts the weights of the connections in the network" / Fig. 1: "The initial weights were random". 'answers nonsense' is **ours**. |
| 6 | A cost | One number for how wrong, squared difference. | BP | "so as to minimize a measure of the difference between the actual output vector of the net and the desired output vector." Equation 3 is half the sum of the squared differences over cases and outputs. |
| 7 | Backpropagation | For every weight, how the cost changes, going back layer by layer. | BP | "To minimize E by gradient descent it is necessary to compute the partial derivative of E with respect to each weight in the network." / "The backward pass which propagates derivatives from the top layer back to the bottom one is more complicated." |
| 8 | Gradient descent | Each weight steps against its gradient, repeated over the examples. | BP, DL | BP: "To minimize E by gradient descent" (p2) and "The procedure repeatedly adjusts the weights" (p1). DL: "Designing and training a neural network is not much diﬀerent from training any other machine learning model with gradient descent." |
| 9 | Another way: try changes | Copies with small random changes, each scored, step toward the better ones. | ES p3 | Algorithm 1: "Sample" noise, "Compute returns Fi" for θ plus σ times each noise, then move θ by the sum of the returns times their noise. |
| 9 | Another way: try changes | They never work back from the cost. | ES p2 | "no need for backpropagating gradients". |
| 10 | Side by side | Backpropagation needs a cost it can differentiate. | BP, ES p5 | BP: "Any input-output function which has a bounded derivative will do." ES: "the gradients cannot be computed with a backpropagation-like algorithm" when there is no "explicit access to the underlying state transition function". |
| 10 | Side by side | ES needs only a score at the end, works through a simulation. | ES p6, p5 | "only the total return of an episode is used" / "because we do not have explicit access to the underlying state transition function of our decision problems, the gradients cannot be computed". |
| 10 | Side by side | ES needs many tries, which run in parallel. | ES p1, p7 | "while using between 3x and 10x as much data" / "By parallelizing the evaluation of perturbed parameters across 720 CPUs". |
| 11 | The cost is the only teacher | Random labels, learned by heart, chance on new pictures. | ZHANG p2 | "Deep neural networks easily fit random labels. More precisely, when trained on a completely random labeling of the true data, neural networks achieve 0 training error. The test error, of course, is no better than random chance". The pictures are CIFAR10 and ImageNet. |
| 11 | The cost is the only teacher | A low cost on the examples does not prove the idea was learned. | ZHANG p2 | **ours**, the plain reading of the result above. |
| 12 | Read further | The four sources above. | | |
