# What is a neural network

Page: `site/explain/neural-networks.njk`. Drawings: `scripts/diagrams/neural-networks-scenes.mjs`.
Sourced on 2026-12-19. The explainer is about the idea, with no experiment as
its example. It replaces a first draft (branch `claude/nn-explainer`) that was
built on the code of the robot experiment. Page numbers of PDFs are PDF pages.
The numbers in the drawings (the inputs, weights, answers and costs) are made
up to show the idea and are not measured.

- **BP**: D. E. Rumelhart, G. E. Hinton, R. J. Williams, "Learning representations by back-propagating errors", Nature 323, 533-536, 9 October 1986. `papers/backprop.pdf`, from Hinton's page (https://www.cs.toronto.edu/~hinton/absps/naturebp.pdf). A scan with no text layer: its quotes were read from the page images (PDF p1 is journal page 533, p2 is 534), and `check-sources.mjs` marks them UNCHECKED. Not committed.
- **DL**: I. Goodfellow, Y. Bengio, A. Courville, "Deep Learning", MIT Press 2016, chapter 6, "Deep Feedforward Networks". `papers/deep-learning-ch6.html`, the free online chapter (https://www.deeplearningbook.org/contents/mlp.html). Not committed: the book is not under a free license.
- **ZHANG**: C. Zhang, S. Bengio, M. Hardt, B. Recht, O. Vinyals, "Understanding deep learning requires rethinking generalization", ICLR 2017, arXiv:1611.03530v2. `papers/rethinking-generalization.pdf`. Not committed.
- **ES**: T. Salimans, J. Ho, X. Chen, S. Sidor, I. Sutskever, "Evolution Strategies as a Scalable Alternative to Reinforcement Learning", arXiv:1703.03864v2. `papers/evolution-strategies.pdf`. Not committed.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | Numbers in, numbers out | A network reads numbers and answers with numbers. | DL | "A feedforward network deﬁnes a mapping". A picture, a sound or a sentence turned into numbers first is **ours**, a plain description. |
| 2 | One neuron | Each input times a weight, added up, with a bias. | BP | "The total input, xj, to unit j is a linear function of the outputs, yi, of the units that are connected to j and of the weights, wji, on these connections" / "Units can be given biases by introducing an extra input to each unit which always has a value of 1." |
| 2 | One neuron | Then squashed, tanh is one classic squash. | BP, DL | BP: "A unit has a real-valued output, yj, which is a non-linear function of its total input". DL: "the hyperbolic tangent activation function g(z) = tanh(z)". That tanh stays between −1 and 1 is its definition. Classic, not current: "Prior to the introduction of rectified linear units, most neural networks used the logistic sigmoid activation function" (DL), and the rectified linear unit "is the default activation function recommended" (DL). |
| 2 | One neuron | The example: 0.5 × 0.8 + (−1) × 0.3 + 0.1 = 0.2, tanh(0.2) = 0.197. | | **ours**, made-up numbers. Computed: `Math.tanh(0.2).toFixed(3)` is 0.197. |
| 3 | Layers | Layers, each reads the one before, hidden in between. | DL, BP | "Because the training data does not show the desired output for each of these layers, they are called hidden layers." / "the learning algorithm must decide how to use these layers to best implement an approximation of f∗". DL: "These chain structures are the most commonly used structures of neural networks." BP allows more: "connections can skip intermediate layers". |
| 3 | Layers | Hidden units find their own features. | BP | "internal 'hidden' units which are not part of the input or output come to represent important features of the task domain". |
| 4 | Why the squash | Without it, the layers add up to one linear function. | DL | "if f(1) were linear, then the feedforward network as a whole would remain a linear function of its input." 'a straight line' is **ours**, the picture of a linear function of one input. 'one multiplication and one addition' adds back the intercept that DL sets aside: "Ignoring the intercept terms for the moment". 'build curves' is **ours**, the picture of a nonlinear function. |
| 4 | Why the squash | With it, the network can learn how inputs interact. | DL | "the model capacity is limited to linear functions, so the model cannot understand the interaction between any two input variables." |
| 4 | Why the squash | Answers that depend on two inputs together, not on each one alone. | DL | **ours**, a plain reading of "the interaction between any two input variables". |
| 5 | The weights are the knowledge | Learning changes the weights, a new network starts random. | BP | "The procedure repeatedly adjusts the weights of the connections in the network" / Fig. 1: "The initial weights were random". 'answers nonsense' is **ours**. In general, DL: "it is important to initialize all weights to small random values". |
| 5 | The weights are the knowledge | Everything it learns is in the weights and biases. | DL | "learns the value of the parameters θ that result in the best function approximation". |
| 6 | A cost | One number for how wrong, squared difference. | BP | "so as to minimize a measure of the difference between the actual output vector of the net and the desired output vector." Equation 3 is half the sum of the squared differences over cases and outputs. |
| 7 | Backpropagation | For every weight, how the cost changes, going back layer by layer. | BP | "To minimize E by gradient descent it is necessary to compute the partial derivative of E with respect to each weight in the network." / "The backward pass which propagates derivatives from the top layer back to the bottom one is more complicated." |
| 7 | Backpropagation | Proposed for networks in 1981, found again by several teams in the mid 1980s. | DL | "Werbos (1981) proposed applying these techniques to training artificial neural networks. The idea was finally developed in practice after being independently rediscovered in different ways (LeCun, 1985; Parker, 1985; Rumelhart et al., 1986a)." |
| 8 | Gradient descent | The gradient is the rates of change, each weight steps against it, repeated over the examples. | BP, DL | BP: "To minimize E by gradient descent" (p2) and "The procedure repeatedly adjusts the weights" (p1). DL: "Designing and training a neural network is not much diﬀerent from training any other machine learning model with gradient descent." |
| 8 | Gradient descent | The cost usually falls, nothing guarantees the best weights. 'usually falls' is **ours**. The drawing's lower valley that the steps never reach is **ours**, a picture of the passage. | DL | "Stochastic gradient descent applied to nonconvex loss functions has no such convergence guarantee and is sensitive to the values of the initial parameters." |
| 9 | Another way: try changes | Copies with small random changes, each scored (higher is better), and in the version tested a step toward the better ones. | ES p3, p2, p4 | The paper tests one version: "The version of ES we use in this work belongs to the class of natural evolution strategies (NES)" (p2). Other versions recombine the best: "The highest scoring parameter vectors are then recombined to form the population for the next generation" (p2). Algorithm 1: "Sample" noise, "Compute returns Fi" for θ plus σ times each noise, then move θ by the sum of the returns times their noise. The step favours the better copies because the scores are ranked first: "applying a rank transformation to the returns before computing each parameter update" (p4). |
| 9 | Another way: try changes | A family of methods that never work back from the cost. | ES p1, p2 | "Evolution Strategies (ES), a class of black box optimization algorithms" / "no need for backpropagating gradients". |
| 9 | Another way: try changes | The version tested is by OpenAI. | ES p1 | The authors' affiliation on p1: "OpenAI". |
| 10 | Side by side | Backpropagation needs every step from the weights to the cost to be differentiable, and gives every weight its direction in one pass back. | BP, ES p5 | BP equations 4 to 6 apply the chain rule from the output back to each weight: "We can then apply the chain rule to compute" and "For a weight wji, from i to j the derivative is". BP on the squash: "Any input-output function which has a bounded derivative will do." ES, by contrast: "F(θ) can be non-smooth in θ". 'smooth enough to say which way is down' is **ours**, a plain gloss of differentiable. |
| 10 | Side by side | ES needs only a score at the end, works when the training cannot look inside how the score is made. | ES p6, p5 | "only the total return of an episode is used" / "because we do not have explicit access to the underlying state transition function of our decision problems, the gradients cannot be computed". |
| 10 | Side by side | ES needs many tries for each step, which run in parallel. | ES p3, p7 | Algorithm 1 samples n changes and computes a return for each before one update. "By parallelizing the evaluation of perturbed parameters across 720 CPUs". |
| 11 | The cost is the only teacher | Random labels, learned by heart, chance on new pictures. | ZHANG p2 | "Deep neural networks easily fit random labels. More precisely, when trained on a completely random labeling of the true data, neural networks achieve 0 training error. The test error, of course, is no better than random chance". The pictures are CIFAR10 and ImageNet. 0 training error is for CIFAR10. On ImageNet with random labels: "95.20% accuracy is still very surprising for a million random labels from 1000 categories" (p5), so the slide says 'the labels', not every label. |
| 11 | The cost is the only teacher | A network learns whatever lowers its cost. | | **ours**, the plain reading of what a cost is for. |
| 11 | The cost is the only teacher | A low cost on the examples does not prove the idea was learned. | ZHANG p2 | **ours**, the plain reading of the result above. |
| 11 | The cost is the only teacher | The example names, dog and ship, and the drawing's dog, car, cat and ship. | | **ours**, examples of picture names. The paper names the datasets, CIFAR10 and ImageNet, not these classes. |
| 12 | Read further | The four sources above. | | |

## Review rounds

Round 1, 2026-12-19, a new agent with `.claude/skills/explainer/reviewer.md`.
Each finding was checked in the sources. Fixed: slide 7 read as if
backpropagation was first described in 1986, the book cites Werbos 1981 and
three rediscoveries. Slide 10 sourced "differentiate" to a sentence about the
squash, now the chain rule. Slide 8 promised good weights, gradient descent has
no such guarantee. The 3x to 10x data comparison was with A3C, not with
backpropagation, and is dropped. Also: tanh as classic, not common, the
"simulation" contrast, the slide 9 arrow (the step is the score-weighted sum,
so it points right), "every label" holds for CIFAR10 only, rows for the weights
and the gradient, the made-up numbers noted, the bias in "one multiplication",
"gradient" and "evolution strategies" introduced. Nothing rejected.

Round 2, 2026-12-19, a new agent. Two errors fixed: slide 9 described every
evolution strategy by the update of the version the paper tests, and the slide
11 drawing still said "every one learned by heart". Also: slide 7 now says the
result tells each weight which way to move, "score" is explained as higher is
better, "labels" became names given at random, the slide 8 drawing shows a
lower valley the steps never reach, "usually falls" is marked ours, minus signs
in the drawings. Rejected: "one weighted sum" on slide 4, because the note
already marks the one-input picture as ours. Left for Aymen: larger small
labels on small phones, a style shared by every explainer.

Round 3, 2026-12-19, a new agent. One error fixed: slide 8 called the
directions to move the gradient, but the gradient points the way the cost
rises and each weight steps against it. Also: rows for the chain of layers, the
random start in general, OpenAI and the rank transformation, the example names
marked ours, "two ways" instead of "the two ways", an example of inputs that
interact, the slide 10 wording, minus signs in the slide 5 drawing, rows in
order. Nothing rejected. The review stops here: three rounds, the last error
fixed and checked in the sources, no fourth round.

## Arabic translation

`site/ar/explain/neural-networks.njk` translates the same 12 slides into Arabic.
It makes no claim the English slides do not make, so the rows above cover it.
Written by Claude on 2026-12-19. Not yet reviewed by Aymen.

Terms, with where they come from (searched 2026-12-19):

- الشبكة العصبية (neural network), الطبقة المخفية (hidden layer), الانحياز
  (bias), الانتشار العكسي (backpropagation), التدرج (gradient), انحدار التدرج
  (gradient descent): Google Machine Learning Crash Course, Arabic pages.
- قابل للاشتقاق (differentiable): Ultralytics glossary, Arabic.
- التكلفة (cost): already used on the site's Arabic pages.
- tanh stays in Latin letters, as in the English.
- Ours: العصبون (neuron, Google also writes العُقد), الضغط and دالة الضغط
  (squash, the English page avoids the term activation), استراتيجيات التطور
  (evolution strategies, no Arabic source found), the drawing labels المطلوب /
  الناتج (needs / gives).

Arabic review round 1 (2026-12-19, a new agent, the translating review and
reviewer.md steps 5 and 6): no errors. Fixed: slide 8 "against it" now names
the gradient, slides 8 and 9 "work back" now say through the layers, (squash)
moved next to its verb, the slide 11 word order, "فهي" on slide 3, "can" in
the description.

Arabic review round 2 (2026-12-19, a new agent): no errors. Fixed: the slide 11
word order again, "فتكون" on slide 5, the slide 7 label now says "اتجاه تحريك".
Not changed: the drawings stay left to right, as the translating skill says.
The review stops here: two rounds, the last with no error.
