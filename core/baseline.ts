/**
 * Baseline RAG over EUR-Lex: BM25 retrieval over every paragraph/point line of the AI Act and DORA,
 * then an extractive "generator" that answers with the best sentence and cites where it came from.
 * No LLM and no network: deliberately simple, deterministic and reproducible, so the eval has a
 * floor to compare real products against.
 */
import { citationLabel } from './corpus.ts'
import { extractDates, formatDate } from './dates.ts'
import { tokens } from './text.ts'
import type { Answer, Citation, Corpus, RegId } from './types.ts'

interface Chunk {
  reg: RegId
  article: string
  title: string
  paragraph?: string
  point?: string
  text: string
  tf: Map<string, number>
  len: number
}

export interface Index {
  chunks: Chunk[]
  df: Map<string, number>
  avgdl: number
  label: string
}

const ROMAN = /^\((?:i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii)\)\s/
const LABEL = /^\(([a-z]{1,3}|\d{1,2}[a-z]?)\)\s/

export function buildIndex(corpora: Corpus[], label = 'index'): Index {
  const chunks: Chunk[] = []
  for (const corpus of corpora) {
    for (const a of corpus.articles) {
      const titleToks = tokens(a.title)
      for (const p of a.paragraphs) {
        let parent: string | undefined
        let romanMode = false
        p.lines.forEach((line, i) => {
          const lab = LABEL.exec(line)?.[1]
          let point: string | undefined
          if (lab) {
            if (ROMAN.test(line) && (romanMode || (line.startsWith('(i) ') && p.lines[i + 1]?.startsWith('(ii) ') && parent))) {
              romanMode = true
              point = parent
            } else {
              romanMode = false
              parent = lab
              point = lab
            }
          } else romanMode = false
          const toks = [...tokens(line), ...titleToks]
          const tf = new Map<string, number>()
          for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1)
          chunks.push({
            reg: corpus.reg,
            article: a.num,
            title: a.title,
            paragraph: p.id || undefined,
            point: /^annex/i.test(a.num) && !p.id ? undefined : point,
            text: line,
            tf,
            len: toks.length,
          })
        })
      }
    }
  }
  const df = new Map<string, number>()
  for (const c of chunks) for (const t of c.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1)
  const avgdl = chunks.reduce((s, c) => s + c.len, 0) / Math.max(1, chunks.length)
  return { chunks, df, avgdl, label }
}

function idf(ix: Index, t: string): number {
  const n = ix.df.get(t) ?? 0
  return Math.log(1 + (ix.chunks.length - n + 0.5) / (n + 0.5))
}

export interface Hit {
  chunk: Chunk
  score: number
  coverage: number
}

export function search(ix: Index, query: string, opts: { reg?: RegId; boostArticle?: string; preferDates?: boolean } = {}): Hit[] {
  const q = [...new Set(tokens(query))]
  const k1 = 1.2
  const b = 0.75
  const qWeight = q.reduce((s, t) => s + idf(ix, t), 0) || 1
  const hits: Hit[] = []
  for (const c of ix.chunks) {
    if (opts.reg && c.reg !== opts.reg) continue
    let score = 0
    let covered = 0
    for (const t of q) {
      const f = c.tf.get(t)
      if (!f) continue
      const w = idf(ix, t)
      covered += w
      score += (w * (f * (k1 + 1))) / (f + k1 * (1 - b + (b * c.len) / ix.avgdl))
    }
    if (!score) continue
    if (opts.boostArticle && c.article === opts.boostArticle) score *= 1.5
    if (opts.preferDates && extractDates(c.text).length) score *= 1.4
    hits.push({ chunk: c, score, coverage: covered / qWeight })
  }
  return hits.sort((x, y) => y.score - x.score)
}

function routeReg(q: string): RegId | undefined {
  const dora = /\bDORA\b|financial entit|\bICT\b|TLPT|Lead Overseer|crypto-asset service|cyber threat/i.test(q)
  const aia = /AI Act|AI system|general-purpose AI|Annex III|high-risk|deployer/i.test(q)
  if (dora && !aia) return 'DORA'
  if (aia && !dora) return 'AIA'
  return undefined
}

const DATE_Q = /\b(when|what date|by when|deadline|from what|until)\b/i

function bestSentence(text: string, query: string, preferDates: boolean): string {
  const body = text.replace(LABEL, '')
  const sentences = body.split(/(?<=[.;:])\s+(?=[A-Z(‘])/).filter((s) => s.trim().length > 12)
  if (sentences.length <= 1) return body
  const q = new Set(tokens(query))
  let best = sentences[0]
  let bestScore = -1
  for (const s of sentences) {
    let sc = tokens(s).filter((t) => q.has(t)).length
    if (preferDates && extractDates(s).length) sc += 3
    if (sc > bestScore) (bestScore = sc), (best = s)
  }
  return best
}

export interface BaselineOptions {
  /** Abstain when the top hit covers less than this share of the question's idf mass (0 = never abstain). */
  abstainThreshold: number
}

export function answerWithBaseline(ix: Index, id: string, question: string, opts: BaselineOptions): Answer {
  const t0 = performance.now()
  const art = /\bArticle\s+(\d{1,3}[a-z]?)/i.exec(question)?.[1]
  const preferDates = DATE_Q.test(question)
  const hits = search(ix, question, { reg: routeReg(question), boostArticle: art, preferDates })
  const top = hits[0]
  if (!top || top.coverage < opts.abstainThreshold) {
    return {
      id,
      answer: 'I could not find a provision in the AI Act or DORA that answers this question.',
      citations: [],
      abstained: true,
      latencyMs: Math.round(performance.now() - t0),
    }
  }
  const c = top.chunk
  const quote = bestSentence(c.text, question, preferDates)
  const citation: Citation = { reg: c.reg, article: c.article, paragraph: c.paragraph, point: c.point, quote }
  const label = citationLabel(citation)
  const dates = extractDates(quote)
  let answer: string
  if (preferDates && dates.length) {
    const prep = /\bby when|deadline|by what\b/i.test(question) ? 'By' : 'From'
    answer = `${prep} ${formatDate(dates[0])}. ${label} states: “${quote}”`
  } else {
    answer = `According to ${label}: “${quote}”`
  }
  return { id, answer, citations: [citation], latencyMs: Math.round(performance.now() - t0) }
}
