import type { Citation, RegId } from './types.ts'

/**
 * Pulls structured citations out of free text, so answers from any tool (an MCP server that returns
 * prose, a chat export, a JSONL dump) can be scored. Understands the usual EU drafting styles:
 *   "Article 5(1)(ba)", "Art. 26(6)", "Article 5(1), first subparagraph, point (ba)",
 *   "Article 113, point (c)", "Annex III, point 5(b)", "point 5(b) of Annex III"
 */
export function parseCitations(text: string, defaultReg: RegId = 'AIA'): Citation[] {
  const out: Citation[] = []
  const seen = new Set<string>()
  const push = (c: Citation) => {
    const k = `${c.reg}|${c.article}|${c.paragraph ?? ''}|${c.point ?? ''}`
    if (!seen.has(k)) {
      seen.add(k)
      out.push(c)
    }
  }

  const regAt = (idx: number, len: number): RegId => {
    const after = text.slice(idx, idx + len + 90)
    const before = text.slice(Math.max(0, idx - 60), idx)
    const pick = (s: string): RegId | null => {
      if (/\bDORA\b|2022\/2554|Digital Operational Resilience/i.test(s)) return 'DORA'
      if (/\bAI Act\b|\bAIA\b|2024\/1689|Artificial Intelligence Act/i.test(s)) return 'AIA'
      return null
    }
    return pick(after) ?? pick(before) ?? defaultReg
  }

  const art = /\bArt(?:icle|\.)?\s*(\d{1,3}[a-z]?)((?:\s?\(\s?[0-9a-z]{1,4}\s?\))*)((?:,\s*(?:first|second|third|fourth|fifth)\s+(?:sub)?paragraph)?(?:,\s*points?\s*\(([a-z]{1,3}|[ivx]+)\))?)/gi
  for (const m of text.matchAll(art)) {
    const groups = [...(m[2] ?? '').matchAll(/\(\s?([0-9a-z]{1,4})\s?\)/gi)].map((g) => g[1].toLowerCase())
    let paragraph: string | undefined
    let point: string | undefined
    for (const g of groups) {
      if (/^\d/.test(g) && paragraph === undefined && point === undefined) paragraph = g
      else if (point === undefined) point = g
    }
    if (m[4]) point = m[4].toLowerCase()
    push({ reg: regAt(m.index ?? 0, m[0].length), article: m[1].toLowerCase(), paragraph, point })
  }

  const annexA = /\bAnnex\s+([IVXL]+)(?:,?\s*(?:point\s*)?(\d{1,2})(?:\s?\(([a-z])\))?)?/g
  for (const m of text.matchAll(annexA)) {
    push({ reg: regAt(m.index ?? 0, m[0].length), article: `Annex ${m[1]}`, paragraph: m[2], point: m[3] })
  }
  const annexB = /\bpoints?\s+(\d{1,2})\s?(?:\(([a-z])\))?\s+of\s+Annex\s+([IVXL]+)/g
  for (const m of text.matchAll(annexB)) {
    push({ reg: regAt(m.index ?? 0, m[0].length), article: `Annex ${m[3]}`, paragraph: m[1], point: m[2] })
  }
  // drop bare "Annex III" when a more specific Annex III citation exists
  return out.filter(
    (c) => !(c.article.startsWith('Annex') && !c.paragraph && out.some((o) => o !== c && o.article === c.article && o.paragraph)),
  )
}

const ABSTAIN_RE =
  /\b(cannot|can't|can not|could not|couldn't|did not|didn't|unable to|not able to)\s+(answer|find|determine|confirm|identify|locate)|\bno (relevant |applicable |such )?(provision|article|rule|basis)\b|\bnot (covered|addressed|regulated|specified|set out|found)\b|\boutside (the |its )?scope\b|\bdoes not (contain|specify|set|provide|lay down|regulate|address)\b|\binsufficient (information|evidence|context)\b|\bi don't know\b|\bi do not know\b|\bno answer\b|\bdeclin(e|ing) to answer\b/i

/** Removes “quoted law” so references and phrases inside quotations are not read as the tool's own words. */
export function stripQuotes(text: string): string {
  return text.replace(/[“"][^”"]{12,}[”"]/g, ' ')
}

export function looksLikeAbstention(answer: string): boolean {
  return ABSTAIN_RE.test(stripQuotes(answer))
}
