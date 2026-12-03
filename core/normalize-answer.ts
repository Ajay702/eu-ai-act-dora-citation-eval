import { looksLikeAbstention, parseCitations, stripQuotes } from './citations.ts'
import type { Answer, Citation, Question, RegId } from './types.ts'

/** Raw answer shape accepted from JSONL files and MCP tools. Everything except the text is optional. */
export interface RawAnswer {
  id?: string
  question?: string
  answer?: string
  text?: string
  citations?: (Partial<Citation> | string)[]
  abstained?: boolean
  latencyMs?: number
}

function defaultReg(q?: Question): RegId {
  return q?.reg === 'DORA' ? 'DORA' : 'AIA'
}

/** Attach the nearest “quoted” text that follows each citation in prose answers. */
function attachQuotes(text: string, cits: Citation[]): Citation[] {
  return cits.map((c) => {
    if (c.quote) return c
    const pattern = /^annex/i.test(c.article) ? `\\b${c.article}\\b` : `\\b(?:Article|Art\\.?)\\s*${c.article}\\b`
    const at = text.search(new RegExp(pattern, 'i'))
    if (at < 0) return c
    const m = /[“"]([^”"]{12,})[”"]/.exec(text.slice(at, at + 400))
    return m ? { ...c, quote: m[1].replace(/\s*(…|\.\.\.)\s*$/, '').trim() } : c
  })
}

export function normalizeAnswer(raw: RawAnswer, q?: Question): Answer {
  const text = (raw.answer ?? raw.text ?? '').trim()
  const reg = defaultReg(q)
  let citations: Citation[] = []
  if (raw.citations?.length) {
    for (const c of raw.citations) {
      if (typeof c === 'string') citations.push(...parseCitations(c, reg))
      else if (c.article)
        citations.push({
          reg: (c.reg as RegId) ?? reg,
          article: String(c.article).replace(/^art(icle)?\.?\s*/i, ''),
          paragraph: c.paragraph ? String(c.paragraph) : undefined,
          point: c.point ? String(c.point).replace(/[()]/g, '') : undefined,
          quote: c.quote,
        })
    }
  } else {
    citations = attachQuotes(text, parseCitations(stripQuotes(text), reg))
  }
  const abstained = raw.abstained ?? (looksLikeAbstention(text) || !text)
  return { id: raw.id ?? q?.id ?? '', answer: text, citations, abstained, latencyMs: raw.latencyMs }
}

/** Parse a JSONL document; lines may match questions by id or by exact question text. */
export function parseJsonl(content: string, questions: Question[]): { answers: Answer[]; errors: string[] } {
  const answers: Answer[] = []
  const errors: string[] = []
  content.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return
    try {
      const raw = JSON.parse(line) as RawAnswer
      const q = questions.find((x) => x.id === raw.id) ?? questions.find((x) => raw.question && x.question.trim() === raw.question.trim())
      if (!q) {
        errors.push(`line ${i + 1}: no question with id "${raw.id ?? ''}"`)
        return
      }
      answers.push(normalizeAnswer({ ...raw, id: q.id }, q))
    } catch (e) {
      errors.push(`line ${i + 1}: ${(e as Error).message}`)
    }
  })
  return { answers, errors }
}
