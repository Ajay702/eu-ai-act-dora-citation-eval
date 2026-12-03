/**
 * citecheck: run the EU AI Act + DORA citation eval against any answer source.
 *
 *   npm run eval                                              # baseline RAG over current EUR-Lex text
 *   npm run eval -- --source baseline --index stale           # same RAG over the 2024 (pre-Omnibus) text
 *   npm run eval -- --source jsonl --answers my-answers.jsonl # score answers exported from any tool
 *   npm run eval -- --source mcp --mcp examples/mcp.local.json   # ask an MCP server directly
 *   ... --judge anthropic                                     # optional LLM entailment judge
 *
 * Writes public/runs/<out>.json (dashboard), public/runs/<out>.answers.jsonl and public/reports/<out>.html.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { answerWithBaseline, buildIndex } from '../core/baseline.ts'
import { parseJsonl } from '../core/normalize-answer.ts'
import { scoreAll, summarize } from '../core/scorer.ts'
import type { Answer, RunResult } from '../core/types.ts'
import { collectFromMcp, type McpConfig } from './adapters/mcp.ts'
import { applyLlmJudge } from './judge.ts'
import { loadQuestions, loadReferenceCorpora, loadIndexCorpora, ROOT, loadJson } from './load.ts'
import { renderReport } from './report-html.ts'

function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : fallback
}

const source = arg('source', 'baseline')!
const index = (arg('index', 'current') as 'current' | 'stale')
const threshold = Number(arg('abstain', '0.3'))
const judge = arg('judge')
const only = arg('only')
const pct = (x: number | null) => (x === null ? '  n/a' : `${(x * 100).toFixed(0).padStart(4)}%`)

async function main() {
  const set = loadQuestions()
  let questions = only ? set.questions.filter((q) => q.id.startsWith(only)) : set.questions
  const reference = loadReferenceCorpora()
  let answers: Answer[]
  let label: string
  let description: string
  let out = arg('out')

  if (source === 'baseline') {
    const ix = buildIndex(loadIndexCorpora(index), index)
    answers = questions.map((q) => answerWithBaseline(ix, q.id, q.question, { abstainThreshold: threshold }))
    label = index === 'stale' ? 'Baseline RAG, stale index (AI Act text of Jul 2024)' : 'Baseline RAG, current EUR-Lex text'
    description =
      index === 'stale'
        ? `BM25 retrieval + extractive answer over the original 2024 AI Act text, before Regulation (EU) 2026/1744. Shows what happens when an index is not refreshed after an amendment. Abstains below ${threshold} query coverage.`
        : `BM25 retrieval + extractive answer over the consolidated AI Act (27 Jul 2026) and DORA. No LLM. Abstains below ${threshold} query coverage.`
    out ??= index === 'stale' ? 'baseline-stale-2024' : 'baseline-current'
  } else if (source === 'jsonl') {
    const file = arg('answers')
    if (!file || !existsSync(file)) throw new Error('--answers <file.jsonl> is required for --source jsonl')
    const parsed = parseJsonl(readFileSync(file, 'utf8'), questions)
    for (const e of parsed.errors) console.warn(`  warn: ${e}`)
    answers = parsed.answers
    // a partial file is scored on the questions it answers
    questions = questions.filter((q) => answers.some((a) => a.id === q.id))
    label = arg('label', `Answers from ${file}`)!
    description = `Imported from ${file} (${answers.length} answers).`
    out ??= 'jsonl'
  } else if (source === 'mcp') {
    const file = arg('mcp')
    if (!file || !existsSync(file)) throw new Error('--mcp <config.json> is required for --source mcp')
    const cfg = loadJson<McpConfig>(file)
    console.log(`Asking ${questions.length} questions via MCP tool "${cfg.tool}" (${cfg.name}) ...`)
    answers = await collectFromMcp(cfg, questions, (d, t, q) => process.stdout.write(`\r  ${d}/${t} ${q.id}        `))
    process.stdout.write('\n')
    label = arg('label', cfg.name)!
    description = `Collected live over MCP (${cfg.transport}) by calling tool "${cfg.tool}" once per question.`
    out ??= 'mcp'
  } else throw new Error(`Unknown --source ${source}`)

  const results = scoreAll(questions, answers, reference)
  let judgeLabel = 'deterministic (citation resolution + verbatim quote + gold anchors)'
  if (judge === 'anthropic') judgeLabel = await applyLlmJudge(results, console.log)

  const run: RunResult = {
    meta: {
      id: out,
      label: label!,
      source,
      description: description!,
      createdAt: new Date().toISOString(),
      corpora: reference.map((c) => ({ reg: c.reg, celex: c.celex, version: c.version })),
      judge: judgeLabel,
      questionSet: set.id,
    },
    summary: summarize(results),
    results,
  }

  for (const d of ['public/runs', 'public/reports']) mkdirSync(join(ROOT, d), { recursive: true })
  writeFileSync(join(ROOT, 'public/runs', `${out}.json`), JSON.stringify(run))
  writeFileSync(join(ROOT, 'public/runs', `${out}.answers.jsonl`), answers.map((a) => JSON.stringify(a)).join('\n') + '\n')
  writeFileSync(join(ROOT, 'public/reports', `${out}.html`), renderReport(run, reference))

  const manifestFile = join(ROOT, 'public/runs/index.json')
  const manifest: { id: string; label: string; createdAt: string }[] = existsSync(manifestFile) ? loadJson(manifestFile) : []
  const entry = { id: out, label: label!, createdAt: run.meta.createdAt }
  const i = manifest.findIndex((m) => m.id === out)
  if (i >= 0) manifest[i] = entry
  else manifest.push(entry)
  writeFileSync(manifestFile, JSON.stringify(manifest, null, 2))

  const s = run.summary
  console.log(`\n${label}`)
  console.log(`  citation support  ${pct(s.support.rate)}  (${s.support.pass}/${s.support.pass + s.support.fail})`)
  console.log(`  abstention        ${pct(s.abstention.rate)}  (${s.abstention.pass}/${s.abstention.pass + s.abstention.fail})`)
  console.log(`  date correctness  ${pct(s.date.rate)}  (${s.date.pass}/${s.date.pass + s.date.fail})`)
  if (process.argv.includes('--verbose'))
    for (const r of results)
      console.log(
        `  ${r.question.id.padEnd(8)} S:${r.support.verdict.padEnd(4)} A:${r.abstention.verdict.padEnd(4)} D:${r.date.verdict.padEnd(4)} ${r.answer.citations.map((c) => `${c.article}(${c.paragraph ?? ''})(${c.point ?? ''})`).join(',')} | ${r.support.verdict === 'fail' ? r.support.reason.slice(0, 90) : ''}`,
      )
  console.log(`\n  report: public/reports/${out}.html   dashboard data: public/runs/${out}.json`)
}

main().catch((e) => {
  console.error(`error: ${(e as Error).message}`)
  process.exit(1)
})
