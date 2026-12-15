# How quantization works

Page: `site/explain/quantization.njk`. Drawings: `scripts/diagrams/quantization-scenes.mjs`.

Sources read on 2026-12-12. Paper passages are from the arXiv abstracts.
Documentation passages are from the Markdown sources on GitHub, which change
with each release, so check them again before editing a slide.

- TF: Transformers, quantization overview. https://huggingface.co/docs/transformers/main/en/quantization/overview (source: https://github.com/huggingface/transformers/blob/main/docs/source/en/quantization/overview.md)
- OPT: Optimum, quantization concept guide. https://huggingface.co/docs/optimum/concept_guides/quantization (source: https://github.com/huggingface/optimum/blob/main/docs/source/concept_guides/quantization.mdx)
- INT8: Dettmers et al., LLM.int8(). https://arxiv.org/abs/2208.07339
- GPTQ: Frantar et al., GPTQ. https://arxiv.org/abs/2210.17323
- AWQ: Lin et al., AWQ. https://arxiv.org/abs/2306.00978
- SQ: Xiao et al., SmoothQuant. https://arxiv.org/abs/2211.10438
- GGUF: Hugging Face Hub, GGUF. https://huggingface.co/docs/hub/gguf (source: https://github.com/huggingface/hub-docs/blob/main/docs/hub/gguf.md)
- QZ: llama.cpp, quantize README. https://github.com/ggml-org/llama.cpp/blob/master/tools/quantize/README.md
- PPL: llama.cpp, perplexity README. https://github.com/ggml-org/llama.cpp/blob/master/tools/perplexity/README.md
- INF: `inference.md` in this folder, for the KV cache.
- ACC: Accelerate, big model inference. https://huggingface.co/docs/accelerate/en/usage_guides/big_modeling
- NIB: Wikipedia, Nibble. https://en.wikipedia.org/wiki/Nibble
- QSP: Wikipedia, Quantization (signal processing). https://en.wikipedia.org/wiki/Quantization_(signal_processing)
- BF16: Kurtic et al., "Give Me BF16 or Give Me Death"? Accuracy-Performance Trade-Offs in LLM Quantization. https://arxiv.org/abs/2411.02355
- QHR: Liu et al., Quantization Hurts Reasoning? An Empirical Study on Quantized Reasoning Models. https://arxiv.org/abs/2504.04823
- FLIPS: Dutta et al., Accuracy is Not All You Need. https://arxiv.org/abs/2407.09141
- SQ also from the full paper, Figure 2 caption: https://arxiv.org/html/2211.10438

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | A model is numbers | A model is a large set of numbers called weights, usually stored in 16 bits. | TF | "Quantization stores a model's weights, and sometimes its activations, in fewer bits so the model needs less memory. Models are usually loaded in bf16, which takes 2 bytes per parameter." |
| 1 | A model is numbers | To run the model, all its weights are loaded into memory. | TF | "An 8B model needs about 16GB for its weights in bf16" |
| 2 | Memory decides where it runs | 2 bytes per weight, an 8 billion weight model needs about 16 GB for its weights. | TF | "Models are usually loaded in bf16, which takes 2 bytes per parameter. An 8B model needs about 16GB for its weights in bf16" |
| 2 | Memory decides where it runs | The KV cache needs room in the same memory. | INF | Slide 5 of the inference explainer: "The cache grows with every token and lives in GPU memory." |
| 2 | Memory decides where it runs | If they do not fit together, some tools move part of the model to the CPU, which is much slower. Others refuse to load it. | ACC, vLLM | ACC: "Setting device_map=\"auto\" automatically fills all available space on the GPU(s) first, then the CPU, and finally, the hard drive (the absolute slowest option) if there is still not enough memory." vLLM `vllm/config/offload.py`, `cpu_offload_gb`: "Default is 0, which means no offloading". Fixed on 2026-12-14 after a review against the sources. |
| 3 | Fewer bits per weight | Fewer bits, often 8 or 4. About 8 GB at 8 bits, 4 to 5 GB at 4 bits. Some accuracy is lost. | TF | "about 8GB at 8 bits, and about 4–5GB at 4 bits. Fewer bits cost some accuracy, and each quantization method makes a different tradeoff between memory, speed, and accuracy." |
| 4 | Scale and rounding | A 4-bit number holds 16 values. | NIB | "A nibble uses four digits in binary positional notation (base 2) to encode one of sixteen" values. OPT gives the same for int8: "Only 256 values can be represented in `int8`". |
| 4 | Scale and rounding | A scale maps a range of values onto the small type, each value is rounded. | OPT | "The idea is to find the best way to project our range `[a, b]` of `float32` values to the `int8` space." / "`S` is the scale" / "`x_q = round(x/S + Z)`" |
| 4 | Scale and rounding | Weights are quantized in small blocks, the scale is stored with the block, and the weight is rebuilt from it. | GGUF | Q4_0: "4-bit round-to-nearest quantization (`q`). Each block has 32 weights. Weight formula: `w = q * block_scale`." |
| 5 | What is lost | Rounding moves each weight. Fewer bits, larger steps, larger moves. | QSP | "A typical (mid-tread) uniform quantizer with a quantization step size equal to some value Δ can be expressed as Q(x) = Δ ⋅ ⌊x/Δ + 1/2⌋" / "The potential signal-to-quantization-noise power ratio therefore changes by 4, or 10 ⋅ log10(4), approximately 6 dB per bit." |
| 5 | What is lost | The answers change. | TF, QZ | TF: "Fewer bits cost some accuracy". QZ: "This process however, may introduce some accuracy loss" |
| 6 | Outliers | A few of the values a large model computes while it runs (activations) are much larger than the rest and matter most. | INT8 | "highly systematic emergent features in transformer language models that dominate attention and transformer predictive performance". The outliers are feature dimensions of the hidden states, not weights. Fixed on 2026-12-14 after a review against the sources. |
| 6 | Outliers | One scale that covers them costs the small values precision. | SQ | Figure 2: "the activation X is hard to quantize because outliers stretch the quantization range, leaving few effective bits for most values." |
| 6 | Outliers | LLM.int8 computes the outliers in 16 bits, the rest in 8 bits. | INT8 | "a new mixed-precision decomposition scheme, which isolates the outlier feature dimensions into a 16-bit matrix multiplication while still more than 99.9% of values are multiplied in 8-bit." The slide said "keeps" and "stores" before 2026-12-14. |
| 7 | Weights or activations | Weights and sometimes activations are quantized. | TF | "Quantization stores a model's weights, and sometimes its activations, in fewer bits" |
| 7 | Weights or activations | Weight-only quantization. | AWQ | "a hardware-friendly approach for LLM low-bit weight-only quantization" |
| 7 | Weights or activations | Quantizing activations lets the hardware compute with integers. | OPT | "operations like matrix multiplication can be performed much faster with integer arithmetic" |
| 7 | Weights or activations | Harder, because the activations hold the outliers. | SQ | "Based on the fact that weights are easy to quantize while activations are not, SmoothQuant smooths the activation outliers" |
| 7 | Weights or activations | "Activations are the values the model computes while it runs." | OPT | "Post training dynamic quantization: the range for each activation is computed on the fly at runtime." / "typically by passing representative data through the model and recording the activation values." |
| 8 | Formats you meet | GGUF is the file format of llama.cpp. | GGUF | "GGUF format ... a binary format that is optimized for quick loading and saving of models ... GGUF was developed by @ggerganov who is also the developer of llama.cpp" |
| 8 | Formats you meet | Types such as Q4_K and Q8_0. | GGUF | Quantization Types table: "Q4_K ... 4-bit quantization", "Q8_0 ... 8-bit round-to-nearest quantization" |
| 8 | Formats you meet | GPTQ quantizes weights to 3 or 4 bits, once. | GPTQ | "a new one-shot weight quantization method ... reducing the bitwidth down to 3 or 4 bits per weight" |
| 8 | Formats you meet | AWQ looks at the activations to find the weights to protect. | AWQ | "AWQ finds that not all weights in an LLM are equally important. Protecting only 1% salient weights can greatly reduce quantization error. To identify salient weight channels, we should refer to the activation distribution, not weights." |
| 8 | Formats you meet | Done before the model is served. | TF, AWQ | TF: "Some methods, such as AWQ, AutoRound, AQLM, compressed-tensors, and GGUF, can only be loaded from a checkpoint. You quantize the model with the method's own library first". AWQ: "The scale is determined by collecting the activation statistics offline." |
| 9 | Check the quality | Compare the quantized model with the original, with perplexity and KL divergence. | QZ | "accuracy loss which is usually measured in Perplexity (ppl) and/or Kullback–Leibler Divergence (kld)." |
| 9 | Check the quality | Perplexity: how well the model predicts the text. | PPL | "Perplexity measures how well the model can predict the next token with lower values being better." / "the perplexity of base models is used primarily to judge the quality loss from e.g. quantized models vs. FP16." |
| 9 | Check the quality | KL divergence: how far the two models' predictions differ. | PPL | "This is a measure of how similar the FP16 and the quantized logit distributions are with a value of 0 indicating that the distribution are the same." |
| 9 | Check the quality | A quantized model is a different model. How much it loses depends on the task. | QHR, BF16 | QHR abstract: "We further identify model size, model origin, and task difficulty as critical determinants of performance." BF16, p5: "The lowest task recovery occurs on TruthfulQA, reaching 96.88% for W4A16-INT at 8B" against "a competitive 99.36%" on average. Sourced on 2026-12-15. First sentence, FLIPS p1: "the behavior of compressed models as visible to end users is often significantly different from the baseline model, even when accuracy is similar." |

Every line is sourced. The lines first marked **ours** were sourced on 2026-12-12 (ACC, NIB, QSP, SQ, OPT). Slide 9 was sourced on 2026-12-15 (QHR, BF16, FLIPS).

## Arabic translation

`site/ar/explain/quantization.njk` translates the same 10 slides into Arabic. It
makes no claim the English slides do not make, so the rows above cover it. The
translation was written by Claude on 2026-12-12 and is not yet reviewed by
Aymen. Quantization is التكميم and a quantized model is المُكمَّم. Scale is
معامل القياس, outliers are القيم الشاذة, activations are التنشيطات, weights are
الأوزان. Technical terms stay in English: bit, byte, GB, GPU, CPU, KV cache,
perplexity, KL divergence, and the names GGUF, GPTQ, AWQ, Q4_K, Q8_0,
LLM.int8, llama.cpp, SmoothQuant. The numbers in the weight grids of the
drawings stay as they are. "Code" is الكود, the word developers say, not
الشيفرة (Aymen, 2026-12-12).
