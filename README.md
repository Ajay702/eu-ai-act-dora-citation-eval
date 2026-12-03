# CiteCheck EU: open citation-accuracy eval for EU AI Act + DORA answers

An open harness that scores legal research answers on one question: **does the cited article actually say that?**
This is an unofficial, independent demo for [Reversa](https://reversa.ai), built only from public information. It is not affiliated with Reversa, and it uses no Reversa code, data or login.

## The problem
Reversa's stated core promise is ["Every answer links to the supporting law"](https://reversa.ai/en/news/re-versing-reversa).
Its public numbers vary by source, and none of them has a published method: 99.97% "relevant regulation detected"
([homepage](https://reversa.ai)), 78% less analysis time ([Rud Pedersen](https://reversa.ai/en/case-studies/rud-pedersen)),
~90% time saved (blog), 80% (press). None of them measures whether a citation supports the answer. The AI Act also
just changed its dates (Reg. (EU) 2026/1744: new bans from 2 Dec 2026, Annex III from 2 Dec 2027), and those dates are easy to get wrong.

## What the demo shows
- **46 questions**: 25 AI Act, 15 DORA, and 6 that should be declined. Each has a gold article, paragraph and point, plus gold
  "anchor" phrases copied word for word from the official text (`public/data/questions.json`).
- **3 scores per answer**: (1) **citation support**: the provision exists today, quoted words match it word for word, and the
  cited span contains the anchors; (2) **abstention**: declines the unanswerable questions and answers the rest; (3) **date correctness**:
  states the dates in force today, not superseded ones. Wilson 95% intervals are included.
- **Reference text** comes from the EU Publications Office (the same documents EUR-Lex serves): the consolidated AI Act of 27 Jul 2026 and DORA.
- **A baseline RAG** (BM25 plus an extractive answer, no LLM), run twice: once over the current text and once over a stale 2024 index. Date
  correctness drops from 43% to 14%, and the stale AI-literacy quote is flagged as "not in Art. 4 as it reads today".
- **A dashboard** (`npm run dev`) shows each answer side by side with the cited EUR-Lex text, with pass or fail per metric. It also has a static HTML report per run.

## Run it
```bash
npm install && npm run dev        # dashboard at http://localhost:5173 (works offline, no keys)
npm run eval:all                  # re-run every recorded run -> public/runs/*.json + public/reports/*.html
npm run validate                  # self-test: gold answers must score 100% against the law
npm run fetch:eurlex              # refresh the legal texts from the Publications Office
```

## Plug it into your product
```bash
# Any MCP server: stdio or Streamable HTTP. Your server, your login, your token (read from env).
cp examples/mcp.http.example.json my-mcp.json   # set url + tool name
MCP_TOKEN=... npm run eval -- --source mcp --mcp my-mcp.json --out my-tool
# Or answers exported from anywhere, one JSON per line: {"id":"AIA-02","answer":"...","citations":[...]}
npm run eval -- --source jsonl --answers answers.jsonl
# Optional LLM entailment judge on top (can only turn a pass into a fail):
ANTHROPIC_API_KEY=... npm run eval -- --judge anthropic
```
Prose answers work too. The adapter extracts "Article 5(1)(ba)", "Annex III, point 5(b)" and quoted text.
`examples/mcp.local.json` runs the whole MCP path offline against a local mock server (`harness/mcp/mock-server.ts`).
The generated `public/reports/<run>.html` is a self-contained page you could publish as a methodology page.

## Layout
`core/` holds the scorer, citation parser, date extraction and baseline RAG, shared by the CLI and the browser. `harness/` holds the CLI, the MCP/JSONL
adapters, the report and the judge. `scripts/` holds the EUR-Lex fetch and parser. `src/` holds the dashboard.

## Honest limits
- 46 questions is a probe, not a benchmark. One question moves a score by about 2.5 points.
- Support is checked with anchor phrases, not full legal reasoning. A paraphrase that cites the right text passes, and
  a subtly wrong claim that cites text containing the anchors can still pass. The optional LLM judge narrows that gap.
- The baseline's abstention threshold (0.3) was set by looking at this question set, so its abstention score is optimistic.
- Gold answers were written by a non-lawyer from the official text. Legal review is the obvious next step.
- I never ran it against Reversa's connector (that needs a Reversa account). Only Reversa can do that, with its own login.
- Not legal advice.
