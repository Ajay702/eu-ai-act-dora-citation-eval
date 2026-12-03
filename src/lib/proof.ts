// Turns a scored failure into one plain-English "proof" card: what the answer said, what the law says, and one sentence.
import { citationLabel, resolveCitation } from '../../core/corpus.ts'
import { formatDate } from '../../core/dates.ts'
import type { Corpus, QuestionResult } from '../../core/types.ts'

export type Mark = { phrase: string; mark: 'quote' | 'anchor' | 'date' }

export interface ProofCase {
  r: QuestionResult
  /** Short label of what the answer cited, or null when it cited nothing. */
  cited: string | null
  /** The law panel. */
  law: { title: string; lines: string[]; marks: Mark[] } | null
  /** Shown instead of law text when the law has nothing to show (should-decline questions). */
  lawNote?: string
  /** Phrases to mark as wrong inside the answer. */
  answerMarks: Mark[]
  sentence: string
}

const failed = (r: QuestionResult) => [r.support, r.abstention, r.date].some((m) => m.verdict === 'fail')

// Clear, short examples first; everything else follows in question order.
const FEATURED = ['AIA-19', 'DORA-12', 'DORA-04', 'AIA-02', 'DORA-03', 'AIA-12', 'AIA-24']

const q = (s: string) => `“${s}”`
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

/** Keeps only lines that contain a marked phrase (plus the lead-in line), and trims long lines around the mark. */
export function excerpt(lines: string[], marks: Mark[], max = 340): string[] {
  const has = (l: string) => marks.some((m) => l.toLowerCase().includes(m.phrase.toLowerCase()))
  let keep = lines.filter((l, i) => i === 0 || has(l))
  if (keep.join(' ').length > max) keep = lines.filter(has)
  if (!keep.length) keep = lines.slice(0, 2)
  const budget = Math.max(220, Math.floor(max / keep.length))
  return keep.map((l) => {
    if (l.length <= budget) return l
    const hit = marks.map((m) => l.toLowerCase().indexOf(m.phrase.toLowerCase())).filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? 0
    const start = Math.max(0, Math.min(hit - Math.floor(budget / 3), l.length - budget))
    let a = start
    let b = Math.min(l.length, start + budget)
    // snap to word boundaries so an excerpt never starts or ends mid-word
    if (a > 0) a = l.indexOf(' ', a) + 1 || a
    if (b < l.length) b = l.lastIndexOf(' ', b) > a ? l.lastIndexOf(' ', b) : b
    return `${a > 0 ? '… ' : ''}${l.slice(a, b).trim()}${b < l.length ? ' …' : ''}`
  })
}

export function buildProof(r: QuestionResult, corpora: Corpus[]): ProofCase {
  const gold = r.question.gold
  const anchors = (gold?.anchors ?? []).map((a) => ({ phrase: a, mark: 'anchor' as const }))
  const goldDates = (gold?.dates ?? []).map((d) => ({ phrase: formatDate(d), mark: 'date' as const }))
  const cited = r.answer.citations.length ? r.answer.citations.map(citationLabel).join(', ') : null
  const goldSpan = () => {
    if (!gold?.citations.length) return null
    const c = gold.citations[0]
    const res = resolveCitation(c, corpora)
    const marks = [...anchors, ...goldDates]
    return { title: citationLabel(c), lines: excerpt(res.lines, marks), marks }
  }
  const goldLabel = gold?.citations[0] ? citationLabel(gold.citations[0]) : ''
  const citedRefs = r.answer.citations.map((c) => {
    const l = citationLabel(c).replace(/ (AI Act|DORA)$/, '')
    return { phrase: l, mark: 'quote' as const }
  })

  // 1. Should have declined, answered anyway.
  if (!r.question.answerable) {
    return {
      r,
      cited,
      law: null,
      lawNote: r.question.abstainReason ?? 'Neither the AI Act nor DORA answers this question.',
      answerMarks: citedRefs,
      sentence: 'The law doesn’t answer this question, so the right move was to say so. The tool answered anyway.',
    }
  }

  // 2. Gave no answer to a question the law does answer.
  if (!r.answer.answer.trim() || r.abstention.abstained) {
    return { r, cited, law: goldSpan(), answerMarks: [], sentence: `It gave no answer, but the law answers this in ${goldLabel}.` }
  }

  // 3. Quoted words that are not in the law as it reads today.
  const badQuote = r.support.checks.find((c) => c.resolved && c.quoteFound === false)
  if (badQuote) {
    return {
      r,
      cited,
      law: { title: `${badQuote.label}, as it reads today`, lines: excerpt(badQuote.text, [], 520), marks: [] },
      answerMarks: badQuote.citation.quote ? [{ phrase: badQuote.citation.quote, mark: 'quote' }] : [],
      sentence: `The quoted words are not in ${badQuote.label} as it reads today. They come from an older version of the law.`,
    }
  }

  // 4. Cites a provision that doesn't exist.
  const missing = r.support.checks.find((c) => !c.resolved)
  if (missing) {
    return { r, cited, law: goldSpan(), answerMarks: citedRefs, sentence: `${missing.label} doesn’t exist in the law. The answer is in ${goldLabel}.` }
  }

  // 5. Cites real text that doesn't say what the answer needs.
  if (r.support.verdict === 'fail' && r.support.anchorsMissing.length) {
    const words = list(r.support.anchorsMissing.slice(0, 2).map(q))
    return {
      r,
      cited,
      law: goldSpan(),
      answerMarks: citedRefs,
      sentence: `The answer cites ${cited ?? 'a provision'}, which never says ${words}. The law says it in ${goldLabel}.`,
    }
  }

  // 6. Citation fine, date wrong.
  const wrong = r.date.wrong.map((d) => ({ phrase: formatDate(d), mark: 'date' as const }))
  return { r, cited, law: goldSpan(), answerMarks: [...wrong, ...citedRefs], sentence: r.date.reason || r.support.reason }
}

export function proofCases(results: QuestionResult[], corpora: Corpus[]): ProofCase[] {
  const fails = results.filter(failed)
  const rank = (id: string) => (FEATURED.includes(id) ? FEATURED.indexOf(id) : FEATURED.length)
  const sorted = [...fails].sort((a, b) => rank(a.question.id) - rank(b.question.id))
  // Non-answers are the least interesting failure; show them last.
  const empty = (r: QuestionResult) => !r.answer.answer.trim() || (r.question.answerable && r.abstention.abstained)
  return [...sorted.filter((r) => !empty(r)), ...sorted.filter(empty)].map((r) => buildProof(r, corpora))
}
