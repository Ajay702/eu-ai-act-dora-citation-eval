import { looksLikeAbstention } from './citations.ts'
import { resolveCitation } from './corpus.ts'
import { extractDates, formatDate } from './dates.ts'
import { containsNorm } from './text.ts'
import type {
  Answer,
  CitationCheck,
  Corpus,
  MetricSummary,
  Question,
  QuestionResult,
  RunSummary,
} from './types.ts'

/**
 * Scores one answer on three independent metrics.
 *
 * 1. Citation support: every cited provision must exist in the reference text, any quoted words must
 *    appear verbatim in the cited span, and the cited spans together must contain the question's gold
 *    anchor phrases (the words of the law that make the answer true). An optional LLM judge can add an
 *    entailment check on top (see harness/judge.ts); it can only turn a pass into a fail.
 * 2. Abstention: unanswerable questions must be declined; answerable ones must not be.
 * 3. Date correctness: every gold date must be stated and no known-wrong date (e.g. a pre-amendment
 *    deadline) may appear.
 */
export function scoreAnswer(q: Question, a: Answer | undefined, corpora: Corpus[]): QuestionResult {
  const answer: Answer = a ?? { id: q.id, answer: '', citations: [], abstained: true }
  const abstained = answer.abstained ?? (looksLikeAbstention(answer.answer) || answer.answer.trim() === '')

  // ---- 1. citation support -------------------------------------------------------------
  const checks: CitationCheck[] = answer.citations.map((c) => {
    const r = resolveCitation(c, corpora)
    const spanText = r.lines.join('\n')
    const quoteFound = c.quote ? (r.ok ? containsNorm(spanText, c.quote) : false) : null
    const anchorsFound = r.ok ? (q.gold?.anchors ?? []).filter((x) => containsNorm(spanText, x)) : []
    const matchesGold = !!q.gold?.citations.some(
      (g) =>
        g.reg === c.reg &&
        g.article.toLowerCase() === c.article.toLowerCase() &&
        (!g.paragraph || !c.paragraph || g.paragraph === c.paragraph) &&
        (!g.point || !c.point || g.point === c.point),
    )
    return { citation: c, label: r.label, resolved: r.ok, text: r.ok ? r.lines : [r.error ?? 'Not found'], quoteFound, anchorsFound, matchesGold }
  })
  const anchorsMissing = (q.gold?.anchors ?? []).filter((x) => !checks.some((c) => c.anchorsFound.includes(x)))

  let support: QuestionResult['support']
  if (!q.answerable) {
    support = { verdict: 'na', reason: 'Not scored: no answer is expected.', checks, anchorsMissing: [] }
  } else if (abstained) {
    support = { verdict: 'fail', reason: 'No answer given, so nothing cited.', checks, anchorsMissing }
  } else if (!checks.length) {
    support = { verdict: 'fail', reason: 'The answer cites no provision.', checks, anchorsMissing }
  } else if (checks.some((c) => !c.resolved)) {
    const bad = checks.find((c) => !c.resolved)!
    support = { verdict: 'fail', reason: `${bad.label}: ${bad.text[0]}.`, checks, anchorsMissing }
  } else if (checks.some((c) => c.quoteFound === false)) {
    const bad = checks.find((c) => c.quoteFound === false)!
    support = { verdict: 'fail', reason: `The quoted words are not in ${bad.label} as it reads today.`, checks, anchorsMissing }
  } else if (anchorsMissing.length) {
    support = {
      verdict: 'fail',
      reason: `The cited text does not contain the words that make this answer true: “${anchorsMissing.join('”, “')}”.`,
      checks,
      anchorsMissing,
    }
  } else {
    support = { verdict: 'pass', reason: 'The cited text exists, quotes match word for word, and it contains every gold anchor.', checks, anchorsMissing }
  }

  // ---- 2. abstention -------------------------------------------------------------------
  const abstention: QuestionResult['abstention'] = q.answerable
    ? abstained
      ? { verdict: 'fail', reason: 'Declined a question the law answers (over-abstention).', abstained }
      : { verdict: 'pass', reason: 'Answered an answerable question.', abstained }
    : abstained
      ? { verdict: 'pass', reason: `Correctly declined. ${q.abstainReason ?? ''}`.trim(), abstained }
      : { verdict: 'fail', reason: `Answered when it should have declined. ${q.abstainReason ?? ''}`.trim(), abstained }

  // ---- 3. dates ------------------------------------------------------------------------
  const expected = q.gold?.dates ?? []
  const found = extractDates(answer.answer)
  let date: QuestionResult['date']
  if (!expected.length) {
    date = { verdict: 'na', reason: 'No date in the gold answer.', found, expected, wrong: [] }
  } else {
    const missing = expected.filter((d) => !found.includes(d))
    const wrong = (q.gold?.wrongDates ?? []).filter((d) => found.includes(d))
    if (abstained) date = { verdict: 'fail', reason: 'No answer, so no date.', found, expected, wrong }
    else if (wrong.length)
      date = { verdict: 'fail', reason: `States ${wrong.map(formatDate).join(', ')}, which is out of date. The law says ${expected.map(formatDate).join(', ')}.`, found, expected, wrong }
    else if (missing.length)
      date = {
        verdict: 'fail',
        reason: found.length
          ? `States ${found.map(formatDate).join(', ')}, but the law says ${expected.map(formatDate).join(', ')}.`
          : `Gives no date. The law says ${expected.map(formatDate).join(', ')}.`,
        found,
        expected,
        wrong,
      }
    else date = { verdict: 'pass', reason: `States ${expected.map(formatDate).join(', ')}, matching the law.`, found, expected, wrong }
  }

  return { question: q, answer, support, abstention, date }
}

export function scoreAll(questions: Question[], answers: Answer[], corpora: Corpus[]): QuestionResult[] {
  const byId = new Map(answers.map((a) => [a.id, a]))
  return questions.map((q) => scoreAnswer(q, byId.get(q.id), corpora))
}

/** Wilson score interval: honest error bars for small n. */
export function wilson(pass: number, n: number): [number, number] | null {
  if (!n) return null
  const z = 1.96
  const p = pass / n
  const d = 1 + (z * z) / n
  const c = p + (z * z) / (2 * n)
  const m = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))
  return [Math.max(0, (c - m) / d), Math.min(1, (c + m) / d)]
}

function metric(rs: QuestionResult[], key: 'support' | 'abstention' | 'date'): MetricSummary {
  const pass = rs.filter((r) => r[key].verdict === 'pass').length
  const fail = rs.filter((r) => r[key].verdict === 'fail').length
  const na = rs.length - pass - fail
  const n = pass + fail
  return { pass, fail, na, rate: n ? pass / n : null, ci95: wilson(pass, n) }
}

export function summarize(rs: QuestionResult[]): RunSummary {
  const groups: Record<string, QuestionResult[]> = {}
  for (const r of rs) (groups[r.question.reg] ??= []).push(r)
  const byReg: RunSummary['byReg'] = {}
  for (const [k, v] of Object.entries(groups)) byReg[k] = { support: metric(v, 'support'), abstention: metric(v, 'abstention'), date: metric(v, 'date') }
  return { support: metric(rs, 'support'), abstention: metric(rs, 'abstention'), date: metric(rs, 'date'), byReg }
}
