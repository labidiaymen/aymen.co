# What is an embedding

Page: `site/explain/embeddings.njk`. Drawings: `scripts/diagrams/embedding-scenes.mjs`.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | Text as numbers | A model turns text into a vector of fixed length. | sentence-bert.pdf, p1 | "derive semantically meaningful sentence embeddings that can be compared using cosine-similarity." Fixed length is general knowledge, no passage here. |
| 2 | A point in space | Similar meanings land close together. | word2vec.pdf, p2 | "with the expectation that not only will similar words tend to be close to each other, but that words can have multiple degrees of similarity" |
| 2 | A point in space | Compare vectors by the angle, cosine similarity. | sentence-bert.pdf, p1 | Same passage as slide 1. |
| 3 | Learned from use | Positions are learned from text, not written by hand. | word2vec.pdf, p2 | Same passage as slide 2. |
| 3 | Learned from use | Sentence models are trained on pairs of sentences. | sentence-bert.pdf, p2 | "We fine-tune SBERT on NLI data". NLI data is labelled sentence pairs. The slide simplifies, other models train differently. |
| 4 | Directions carry meaning | Man to king points like woman to queen. King minus man plus woman is very close to queen. | linguistic-regularities.pdf, p1 | "the male/female relationship is automatically learned, and with the induced vector representations, "King - Man + Woman" results in a vector very close to "Queen."" |
| 5 | Search by meaning | Embed documents once, embed the question, return the closest. | rag.pdf, p1 | "the non-parametric memory is a dense vector index of Wikipedia, accessed with a pre-trained neural retriever." |
| 5 | Search by meaning | "cancel my plan" finds "ending your subscription". | **ours** | Illustration, not from a source. |
| 6 | Retrieval for agents | Retrieve passages and add them to the prompt. The pattern is called retrieval-augmented generation. | rag.pdf, p1 | "We introduce RAG models where the parametric memory is a pre-trained seq2seq model and the non-parametric memory is a dense vector index of Wikipedia" |
| 7 | Limits | Vectors from two models cannot be compared. Changing the model means embedding again. | **ours** | General knowledge, no source here. |
| 7 | Limits | "An embedding finds what is close. It does not know what is true." | **ours** | Closing line. Needs Aymen's approval. |
| 8 | Read further | Links to the four papers above. | | |

## Arabic translation

`site/ar/explain/embeddings.njk` translates the same 8 slides into Arabic. It
makes no claim the English slides do not make, so the rows above cover it. The
translation was written by Claude on 2026-12-12 and is not yet reviewed by
Aymen. Technical terms stay in English: embedding, vector, prompt, cosine
similarity, retrieval-augmented generation, word2vec, and in the drawings SBERT
and RAG. Paper titles stay in English. "Code" is الكود, the word developers
say, not الشيفرة (Aymen, 2026-12-12).
