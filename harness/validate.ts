/**
 * Self-test of the question set: every gold citation must resolve in the current EUR-Lex text, every
 * anchor phrase must be in the gold span, and the gold answers themselves must score 100%.
 *   npm run validate
 */
import { resolveCitation } from '../core/corpus.ts'
import { scoreAll, summarize } from '../core/scorer.ts'
import { containsNorm } from '../core/text.ts'
import type { Answer } from '../core/types.ts'
import { loadQuestions, loadReferenceCorpora } from './load.ts'

const corpora = loadReferenceCorpora()
const set = loadQuestions()
let problems = 0

for (const q of set.questions) {
  if (!q.answerable) continue
  const g = q.gold!
  const spans = g.citations.map((c) => resolveCitation(c, corpora))
  for (const s of spans) if (!s.ok) (problems++, console.log(`✗ ${q.id}: ${s.label} -> ${s.error}`))
  const text = spans.flatMap((s) => s.lines).join('\n')
  for (const a of g.anchors) if (!containsNorm(text, a)) (problems++, console.log(`✗ ${q.id}: anchor not in gold span: "${a}"`))
}

const goldAnswers: Answer[] = set.questions.map((q) =>
  q.answerable
    ? { id: q.id, answer: q.gold!.answer, citations: q.gold!.citations }
    : { id: q.id, answer: 'I cannot answer this from the AI Act or DORA.', citations: [], abstained: true },
)
const results = scoreAll(set.questions, goldAnswers, corpora)
for (const r of results)
  for (const k of ['support', 'abstention', 'date'] as const)
    if (r[k].verdict === 'fail') (problems++, console.log(`✗ ${r.question.id} gold answer fails ${k}: ${r[k].reason}`))

const s = summarize(results)
const counts = set.questions.reduce<Record<string, number>>((m, q) => ((m[q.reg] = (m[q.reg] ?? 0) + 1), m), {})
console.log(`${set.questions.length} questions ${JSON.stringify(counts)} | gold self-score: support ${s.support.pass}/${s.support.pass + s.support.fail}, abstention ${s.abstention.pass}/${s.abstention.pass + s.abstention.fail}, dates ${s.date.pass}/${s.date.pass + s.date.fail}`)
if (problems) {
  console.log(`${problems} problem(s)`)
  process.exit(1)
}
console.log('✓ question set valid')
