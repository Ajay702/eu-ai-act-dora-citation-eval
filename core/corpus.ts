import type { Article, Citation, Corpus, RegId } from './types.ts'

export const REG_NAMES: Record<RegId, string> = { AIA: 'AI Act', DORA: 'DORA' }

export function findArticle(corpus: Corpus, num: string): Article | undefined {
  const n = num.trim().toLowerCase().replace(/^art(icle)?\.?\s*/, '')
  return corpus.articles.find((a) => a.num.toLowerCase() === n)
}

const ROMAN = /^\((?:i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii)\)\s/
const LABEL = /^\(([a-z]{1,3}|\d{1,2}[a-z]?)\)\s/

/** Lines of a point "(c)" including its roman sub-points "(i)", "(ii)" ... */
function pointLines(lines: string[], point: string): string[] | null {
  const start = lines.findIndex((l) => l.toLowerCase().startsWith(`(${point.toLowerCase()}) `))
  if (start < 0) return null
  const out = [lines[start]]
  // a point is read together with its lead-in ("The management body shall: ... (a) ...")
  for (let k = start - 1; k >= 0; k--) {
    if (!LABEL.test(lines[k])) {
      out.unshift(lines[k])
      break
    }
  }
  const isRoman = ROMAN.test(lines[start])
  // a roman list only belongs to this point if it starts with (i) followed by (ii)
  if (!isRoman && lines[start + 1]?.startsWith('(i) ') && lines[start + 2]?.startsWith('(ii) ')) {
    for (let k = start + 1; k < lines.length && ROMAN.test(lines[k]); k++) out.push(lines[k])
  }
  return out
}

export interface Resolved {
  ok: boolean
  label: string
  /** The cited span (point, paragraph or article). */
  lines: string[]
  /** Whole article, for context display. */
  article?: Article
  error?: string
}

export function citationLabel(c: Citation): string {
  const reg = REG_NAMES[c.reg] ?? c.reg
  const isAnnex = /^annex/i.test(c.article)
  let s = isAnnex ? `${c.article}` : `Art. ${c.article}`
  if (isAnnex) {
    if (c.paragraph) s += `, point ${c.paragraph}`
    if (c.point) s += `(${c.point})`
  } else {
    if (c.paragraph) s += `(${c.paragraph})`
    if (c.point) s += `(${c.point})`
  }
  return `${s} ${reg}`
}

export function resolveCitation(c: Citation, corpora: Corpus[]): Resolved {
  const label = citationLabel(c)
  const corpus = corpora.find((x) => x.reg === c.reg)
  if (!corpus) return { ok: false, label, lines: [], error: `No reference text loaded for ${c.reg}` }
  const article = findArticle(corpus, c.article)
  if (!article) return { ok: false, label, lines: [], error: `${c.article} does not exist in the reference text` }

  let paras = article.paragraphs
  if (c.paragraph) {
    // annexes restart numbering per section, so a point number can match several paragraphs
    const matches = article.paragraphs.filter((x) => x.id === c.paragraph)
    const unnumbered = article.paragraphs.every((x) => x.id === '')
    if (matches.length) paras = matches
    else if (!unnumbered) return { ok: false, label, lines: [], article, error: `Paragraph ${c.paragraph} does not exist in ${c.article}` }
    // unnumbered articles (e.g. Art. 113 AI Act) are often cited as "113(3)": fall back to the whole article
  }
  if (c.point) {
    for (const p of paras) {
      const lines = pointLines(p.lines, c.point)
      if (lines) return { ok: true, label, lines, article }
    }
    return { ok: false, label, lines: [], article, error: `Point (${c.point}) does not exist in the cited provision` }
  }
  return { ok: true, label, lines: paras.flatMap((p) => p.lines.map((l, i) => (i === 0 && p.id ? `${p.id}. ${l}` : l))), article }
}

export function eurLexUrl(corpus: Corpus | undefined, article: string): string {
  if (!corpus) return 'https://eur-lex.europa.eu'
  const base = corpus.sourceUrl
  const anchor = /^annex\s+([ivxl]+)/i.exec(article)
  return anchor ? `${base}#anx_${anchor[1].toUpperCase()}` : `${base}#art_${article}`
}

export { LABEL }
