import { answerWithBaseline, buildIndex, type Index } from '../../core/baseline.ts'
import { parseJsonl } from '../../core/normalize-answer.ts'
import { scoreAnswer, summarize } from '../../core/scorer.ts'
import type { Answer, Corpus, Question, QuestionResult, RunResult } from '../../core/types.ts'

export interface QuestionSet {
  id: string
  title: string
  notes: string
  questions: Question[]
}

export interface Bundle {
  set: QuestionSet
  reference: Corpus[]
  stale: Corpus[]
  runs: Record<string, RunResult>
}

const base = import.meta.env.BASE_URL

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${base}${path}`)
  if (!res.ok) throw new Error(`Could not load ${path} (HTTP ${res.status})`)
  return (await res.json()) as T
}

export async function loadBundle(): Promise<Bundle> {
  const [set, aia, aia2024, dora, manifest] = await Promise.all([
    getJson<QuestionSet>('data/questions.json'),
    getJson<Corpus>('data/corpus-aia-current.json'),
    getJson<Corpus>('data/corpus-aia-2024.json'),
    getJson<Corpus>('data/corpus-dora.json'),
    getJson<{ id: string }[]>('runs/index.json').catch(() => []),
  ])
  const runs: Record<string, RunResult> = {}
  await Promise.all(
    manifest.map(async (m) => {
      try {
        runs[m.id] = await getJson<RunResult>(`runs/${m.id}.json`)
      } catch {
        /* a missing recorded run just isn't offered */
      }
    }),
  )
  return { set, reference: [aia, dora], stale: [aia2024, dora], runs }
}

const indexCache = new Map<string, Index>()
export function getIndex(kind: 'current' | 'stale', b: Bundle): Index {
  if (!indexCache.has(kind)) indexCache.set(kind, buildIndex(kind === 'current' ? b.reference : b.stale, kind))
  return indexCache.get(kind)!
}

export function answerLive(kind: 'current' | 'stale', b: Bundle, q: Question): Answer {
  return answerWithBaseline(getIndex(kind, b), q.id, q.question, { abstainThreshold: 0.3 })
}

export function scoreOne(q: Question, a: Answer, b: Bundle): QuestionResult {
  return scoreAnswer(q, a, b.reference)
}

export function makeRun(id: string, label: string, description: string, source: string, results: QuestionResult[], b: Bundle): RunResult {
  return {
    meta: {
      id,
      label,
      source,
      description,
      createdAt: new Date().toISOString(),
      corpora: b.reference.map((c) => ({ reg: c.reg, celex: c.celex, version: c.version })),
      judge: 'deterministic (citation resolution + verbatim quote + gold anchors)',
      questionSet: b.set.id,
    },
    summary: summarize(results),
    results,
  }
}

export function scoreUpload(text: string, fileName: string, b: Bundle): { run: RunResult | null; errors: string[] } {
  const { answers, errors } = parseJsonl(text, b.set.questions)
  if (!answers.length) return { run: null, errors: errors.length ? errors : ['No answers found in file.'] }
  const qs = b.set.questions.filter((q) => answers.some((a) => a.id === q.id))
  const results = qs.map((q) => scoreAnswer(q, answers.find((a) => a.id === q.id), b.reference))
  return {
    run: makeRun('upload', `Uploaded: ${fileName}`, `${answers.length} answers imported from ${fileName}, scored in your browser.`, 'jsonl', results, b),
    errors,
  }
}
