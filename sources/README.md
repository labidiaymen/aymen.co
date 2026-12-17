# Sources for the courses

Every claim on a course slide in `site/explain/` traces back to a passage in this
folder. Before changing a slide, or writing a new course, read the course's
file here and check the claim against the paper.

This folder is not part of the site. Eleventy only reads `site/`, so nothing
here is published.

## Layout

- `<course>.md`: one file per course. For each slide, the claim it makes, the
  source, and the exact passage with its page. Slides that rest on an example
  or a line of ours, and not on a source, are marked **ours**.
- `papers/`: the PDFs. Page numbers in the notes are PDF pages.
- `fetch.sh`: downloads every paper. Run it in a fresh checkout.

## Licenses

Seven papers carry a Creative Commons license and are committed with credit
to their authors:

| File | Paper | License |
|---|---|---|
| `paged-attention.pdf` | Kwon et al., Efficient Memory Management for Large Language Model Serving with PagedAttention, 2023 | CC BY 4.0 |
| `mixtral.pdf` | Jiang et al., Mixtral of Experts, 2024 | CC BY 4.0 |
| `sentence-bert.pdf` | Reimers and Gurevych, Sentence-BERT, 2019 | CC BY-SA 4.0 |
| `linguistic-regularities.pdf` | Mikolov, Yih and Zweig, Linguistic Regularities in Continuous Space Word Representations, NAACL 2013 | CC BY 4.0 |
| `react.pdf` | Yao et al., ReAct: Synergizing Reasoning and Acting in Language Models, 2023 | CC BY 4.0 |
| `swe-agent.pdf` | Yang et al., SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering, 2024 | CC BY 4.0 |
| `graphrag.pdf` | Edge et al., From Local to Global: A GraphRAG Approach to Query-Focused Summarization, 2025 | CC BY 4.0 |

The others are distributed under arXiv's or USENIX's own terms, which do not
cover republishing them in a public repository. `fetch.sh` downloads them and
`.gitignore` keeps them out of git.

## Courses

| Course | Notes | Live draft |
|---|---|---|
| What happens when you call a model | `inference.md` | https://aymen.co/explain/inference/ |
| What is a mixture of experts | `mixture-of-experts.md` | https://aymen.co/explain/mixture-of-experts/ |
| What is an embedding | `embeddings.md` | https://aymen.co/explain/embeddings/ |
| The bricks of an agent platform | `agent-platform.md` | https://aymen.co/explain/agent-platform/ |
| What is an LLM gateway | `llm-gateway.md` | https://aymen.co/explain/llm-gateway/ |
| How a coding agent works | `coding-agent.md` | https://aymen.co/explain/coding-agent/ |
| How output filters for coding agents work | `output-filters.md` | https://aymen.co/explain/output-filters/ |
| How interpreters and compilers work | `compilers.md` | https://aymen.co/explain/compilers/ |
| How Lumen compiles TypeScript | `lumen.md` | https://aymen.co/explain/lumen/ |
| How GraphRAG works | `graph-rag.md` | https://aymen.co/explain/graph-rag/ |
| How agent identity works | `agent-identity.md` | https://aymen.co/explain/agent-identity/ |
| How two small networks move a robot | `robot-networks.md` | https://aymen.co/explain/robot-networks/ (unlisted draft) |
