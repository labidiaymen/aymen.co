# What is an embedding

Page: `site/explain/embeddings.njk`. Drawings: `scripts/diagrams/embedding-scenes.mjs`.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | Text as numbers | A model returns vectors of one fixed length, whether the text is one word or a paragraph. | sentence-bert.pdf, pp1-2 | "derive a fixed sized sentence embedding" / "compared using cosine-similarity." Some models can return shorter vectors on request (OpenAI text-embedding-3, `dimensions`), and inputs are capped, so the slide no longer says "every vector" or "a whole page". Fixed on 2026-12-14 after a review against the sources. |
| 2 | A point in space | Similar meanings land close together. | word2vec.pdf, p2 | "with the expectation that not only will similar words tend to be close to each other, but that words can have multiple degrees of similarity" |
| 2 | A point in space | Compare vectors by the angle, cosine similarity. | sentence-bert.pdf, p1 | Same passage as slide 1. |
| 3 | Learned from use | Positions are learned from text, not written by hand. | word2vec.pdf, p2 | Same passage as slide 2. |
| 3 | Learned from use | Sentence models are trained on pairs of sentences. | sentence-bert.pdf, p2 | "We fine-tune SBERT on NLI data". NLI data is labelled sentence pairs. The slide simplifies, other models train differently. |
| 4 | Directions carry meaning | In Mikolov's 2013 work on word vectors, man to king points like woman to queen. | linguistic-regularities.pdf, p1; word2vec.pdf, p2 | "the male/female relationship is automatically learned, and with the induced vector representations, "King - Man + Woman" results in a vector very close to "Queen."" That result used RNN language model vectors. The word2vec paper repeats it, citing [20]. The slide said "the word2vec work" before 2026-12-14. |
| 5 | Search by meaning | Embed documents once, embed the question, return the closest. | rag.pdf, p1 | "the non-parametric memory is a dense vector index of Wikipedia, accessed with a pre-trained neural retriever." |
| 5 | Search by meaning | "cancel my plan" finds "ending your subscription". | https://arxiv.org/abs/2004.04906 (DPR), p1 | "synonyms or paraphrases that consist of completely different tokens may still be mapped to vectors close to each other." The example itself is an illustration. Sourced on 2026-12-15. |
| 6 | Retrieval for agents | Retrieve passages and add them to the prompt. The pattern is called retrieval-augmented generation. | rag.pdf, p1 | "We introduce RAG models where the parametric memory is a pre-trained seq2seq model and the non-parametric memory is a dense vector index of Wikipedia" |
| 7 | Limits | Vectors from two models cannot be compared. Changing the model means embedding again. | https://www.mongodb.com/docs/voyageai/tutorials/migrate-embedding-model/ ; https://qdrant.tech/documentation/tutorials-operations/embedding-model-migration/ | "Embeddings that different models generate aren't comparable, so a migration involves more than changing a model name. Always regenerate the embeddings for your entire corpus with the successor model" / "Switching models requires re-embedding all vectors in your collection". The MongoDB page names one exception: the voyage-4 models share one space. Read on 2026-12-15. |
| 7 | Limits | "An embedding finds what is close. It does not know what is true." | https://arxiv.org/abs/2401.14887 ; https://arxiv.org/abs/2401.05856, p2, p4 | "the retriever's highest-scoring documents that are not directly relevant to the query (e.g., do not contain the answer) negatively impact the effectiveness of the LLM." / "chunks that are semantically close to the query are likely to contain the answer" / "for questions that are related to the content but don't have answers the system could be fooled into giving a response." The passages back "close is not the same as correct". No passage says an embedding "does not know what is true". Closing line, needs Aymen's approval. |
| 8 | Read further | Links to the four papers above. | | |

## Arabic translation

`site/ar/explain/embeddings.njk` translates the same 8 slides into Arabic. It
makes no claim the English slides do not make, so the rows above cover it. The
translation was written by Claude on 2026-12-12 and is not yet reviewed by
Aymen. Technical terms follow the term table in `.claude/skills/translating/SKILL.md` (2026-12-14): the Arabic word, with the English in brackets on first use. Here that gives التضمين, متجه and التوليد المعزّز بالاسترجاع (retrieval-augmented generation), in the drawings too. prompt, cosine similarity, word2vec, SBERT and RAG stay in English. Paper titles stay in English. "Code" is الكود, the word developers
say, not الشيفرة (Aymen, 2026-12-12).
