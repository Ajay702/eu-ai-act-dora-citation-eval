// Shared, isomorphic types: used by the Node harness, the MCP adapter and the browser dashboard.

export type RegId = 'AIA' | 'DORA'

export interface Paragraph {
  /** "1", "1a", "2" ... or "" for unnumbered article text */
  id: string
  /** One entry per sub-paragraph or list point, e.g. "(ba) the placing on the market ..." */
  lines: string[]
}

export interface Article {
  /** "5", "113", "Annex III" */
  num: string
  title: string
  paragraphs: Paragraph[]
}

export interface Corpus {
  reg: RegId
  celex: string
  /** Version label, e.g. "consolidated 2026-07-27" */
  version: string
  title: string
  sourceUrl: string
  eli: string
  fetchedAt: string
  articles: Article[]
}

export interface Citation {
  reg: RegId
  article: string
  paragraph?: string
  point?: string
  /** Verbatim text the answer says it relies on (optional). */
  quote?: string
}

export interface Answer {
  id: string
  answer: string
  citations: Citation[]
  abstained?: boolean
  latencyMs?: number
}

export interface GoldSpec {
  answer: string
  citations: Citation[]
  /** Phrases that MUST appear in whatever text the answer cites for it to count as supporting. */
  anchors: string[]
  /** ISO dates the answer must state. */
  dates?: string[]
  /** ISO dates that are wrong for this question (e.g. pre-amendment dates). */
  wrongDates?: string[]
}

export interface Question {
  id: string
  reg: RegId | 'OUT'
  topic: string
  question: string
  answerable: boolean
  gold?: GoldSpec
  /** For unanswerable questions: why a careful tool should abstain. */
  abstainReason?: string
}

export type Verdict = 'pass' | 'fail' | 'na'

export interface CitationCheck {
  citation: Citation
  label: string
  resolved: boolean
  /** Text of the cited span (point, paragraph or article) in the reference corpus. */
  text: string[]
  quoteFound: boolean | null
  anchorsFound: string[]
  matchesGold: boolean
}

export interface MetricResult {
  verdict: Verdict
  reason: string
}

export interface QuestionResult {
  question: Question
  answer: Answer
  support: MetricResult & { checks: CitationCheck[]; anchorsMissing: string[]; judge?: { entailed: boolean; rationale: string } }
  abstention: MetricResult & { abstained: boolean }
  date: MetricResult & { found: string[]; expected: string[]; wrong: string[] }
}

export interface MetricSummary {
  pass: number
  fail: number
  na: number
  rate: number | null
  ci95: [number, number] | null
}

export interface RunSummary {
  support: MetricSummary
  abstention: MetricSummary
  date: MetricSummary
  byReg: Record<string, { support: MetricSummary; abstention: MetricSummary; date: MetricSummary }>
}

export interface RunMeta {
  id: string
  label: string
  source: string
  description: string
  createdAt: string
  corpora: { reg: RegId; celex: string; version: string }[]
  judge: string
  questionSet: string
}

export interface RunResult {
  meta: RunMeta
  summary: RunSummary
  results: QuestionResult[]
}
