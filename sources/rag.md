# How RAG works

Page: `site/explain/rag.njk`. Drawings: `scripts/diagrams/rag-scenes.mjs`.

Sources read on 2026-12-12. Web pages change, so check the passages again
before editing a slide. The CR, CIT and CE links were moved on 2026-12-15 to
the addresses the old ones redirect to.

- RAG: Lewis et al., "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks", NeurIPS 2020. https://arxiv.org/abs/2005.11401 (abstract)
- CR: Anthropic, "Introducing Contextual Retrieval", 2024-09-19. https://www.anthropic.com/research/contextual-retrieval
- CIT: Claude docs, "Citations". https://platform.claude.com/docs/en/build-with-claude/citations
- CE: Anthropic, "Effective context engineering for AI agents". https://www.anthropic.com/research/effective-context-engineering-for-ai-agents
- EMB: `embeddings.md` in this folder, for what an embedding is.

The explainer comes after the embeddings explainer and does not explain
embeddings again.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | The model does not know your documents | A model knows what was in its training data. Your own documents were not in it. | CR | "For an AI model to be useful in specific contexts, it often needs access to background knowledge. For example, customer support chatbots need knowledge about the specific business they're being used for" |
| 1 | The model does not know your documents | RAG retrieves passages and adds them to the prompt. | CR | "RAG is a method that retrieves relevant information from a knowledge base and appends it to the user's prompt" |
| 2 | Small documents go in whole | If everything fits in the prompt, no RAG is needed. RAG is for collections too large for the context. | CR | "If your knowledge base is smaller than 200,000 tokens (about 500 pages of material), you can just include the entire knowledge base in the prompt that you give the model, with no need for RAG or similar methods." / "For larger knowledge bases that don't fit within the context window, RAG is the typical solution." |
| 3 | Build the index | Chunks of a few hundred tokens, an embedding model turns each into a vector, stored in a database searched by meaning. Done before any question. | CR | "Break down the knowledge base (the "corpus" of documents) into smaller chunks of text, usually no more than a few hundred tokens; Use an embedding model to convert these chunks into vector embeddings that encode meaning; Store these embeddings in a vector database that allows for searching by semantic similarity." The post calls these steps preprocessing. |
| 4 | Search at question time | The question is matched against the index, the closest chunks come back. | CR | "At runtime, when a user inputs a query to the model, the vector database is used to find the most relevant chunks based on semantic similarity to the query." |
| 4 | Search at question time | The question is turned into a vector too. | RAG | "q(x) a query representation produced by a query encoder, also based on BERT BASE." (full paper, https://arxiv.org/html/2005.11401). The paper uses a separate query encoder, so the slide does not say "the same model". |
| 5 | Put the chunks in the prompt | The closest chunks are added to the prompt. | CR | "Then, the most relevant chunks are added to the prompt sent to the generative model." |
| 6 | Cite the source | The answer can point to the passage it used. A reader can then check the claim against the document. | CIT | "Claude can provide detailed citations when answering questions about documents, helping you track and verify the sources behind each response." Changed on 2026-12-15 from "A reader then checks the claim against the document." |
| 6 | Cite the source | Provenance is one of the problems retrieval addresses. | RAG | "providing provenance for their decisions ... remain open research problems" |
| 7 | Keywords and meaning | Embeddings can miss exact matches like an error code. Keyword search (BM25) finds them. Run both and merge. | CR | "While embedding models excel at capturing semantic relationships, they can miss crucial exact matches." / "Suppose a user queries "Error code TS-999" ... An embedding model might find content about error codes in general, but could miss the exact "TS-999" match. BM25 looks for this specific text string" / "Combine and deduplicate results from (3) and (4) using rank fusion techniques". The name "hybrid search" is ours: the source describes the method without the word. |
| 7 | Keywords and meaning | A reranker scores each candidate against the question and keeps the best. | CR | "Pass the top-N chunks, along with the user's query, through the reranking model; Using a reranking model, give each chunk a score based on its relevance and importance to the prompt, then select the top-K chunks" |
| 8 | What goes wrong | A chunk loses its context: "revenue grew by 3%" does not say which company. Retrieval then fails. | CR | "traditional RAG solutions remove context when encoding information, which often results in the system failing to retrieve the relevant information" / "A relevant chunk might contain the text: "The company's revenue grew by 3% over the previous quarter." However, this chunk on its own doesn't specify which company it's referring to or the relevant time period" |
| 8 | What goes wrong | The model answers from the chunks it got. | RAG | "the seq2seq model (BART) then conditions on these latent documents together with the input to generate the output." (full paper, https://arxiv.org/html/2005.11401) |
| 9 | Retrieval as a tool | An agent keeps references (paths, links) and loads data at run time with tools, instead of processing everything up front. | CE | "Rather than pre-processing all relevant data up front, agents built with the "just in time" approach maintain lightweight identifiers (file paths, stored queries, web links, etc.) and use these references to dynamically load data into context at runtime using tools." |
| 9 | Retrieval as a tool | Claude Code works this way: targeted queries, only the results read. | CE | "Anthropic's agentic coding solution Claude Code uses this approach to perform complex data analysis over large databases. The model can write targeted queries, store results, and leverage Bash commands like head and tail to analyze large volumes of data without ever loading the full data objects into context." |
| 10 | Read further | The four sources above. | | |

## Drawings

- Scene 0 (also the card art): question and documents, a search step, the passages into the prompt, the model.
- Scene 7 uses the "ACME, Q2 2023" example from CR, shortened to "revenue grew 3%".
- Scene 8 lists example paths ("docs/", "api.md", "tests/", "faq", "wiki"). They are illustrations, not from a source.

## Arabic translation

`site/ar/explain/rag.njk` translates the same 10 slides into Arabic. It makes
no claim the English slides do not make, so the rows above cover it. The
translation was written by Claude on 2026-12-12 and is not yet reviewed by
Aymen. It uses the same Arabic words as the embeddings translation, so the two
read as one sequence: مقطع for chunk and passage, السياق for context.
Technical terms follow the term table in `.claude/skills/translating/SKILL.md` (2026-12-14): the Arabic word, with the English in brackets on first use. Here that gives التوليد المعزّز بالاسترجاع (retrieval-augmented generation), التضمين and متجه, in the drawings too. These stay in English: RAG, prompt, tokens, reranker, wiki, Claude Code, and in the
drawings BM25, TS-999 and the file paths. Paper and page titles stay in
English. The ACME example is translated: «نمت الإيرادات بنسبة 3%». "Code" is
الكود, the word developers say, not الشيفرة (Aymen, 2026-12-12).
