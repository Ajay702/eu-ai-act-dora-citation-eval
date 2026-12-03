/** Normalisation used for every string comparison (quotes, anchors, dates). */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’‛′`]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/ /g, ' ')
    .replace(/\(\s+\d+\s+\)/g, '') // OJ footnote markers "( 1 )"
    .replace(/(\d) (?=\d{3}\b)/g, '$1') // "35 000 000" -> "35000000"
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim()
}

export function containsNorm(haystack: string, needle: string): boolean {
  return norm(haystack).includes(norm(needle))
}

const STOP = new Set(
  'a an the of to in on for and or by with from at as is are be been shall may must which that this these those it its their there what when where who whom how does do did can could would should under any all such than other into not no if within per being has have had about after before between more most also only'.split(
    ' ',
  ),
)

export function tokens(s: string): string[] {
  return norm(s)
    .replace(/[^a-z0-9%^\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((t) => t && !STOP.has(t))
    .map(stem)
}

export function stem(t: string): string {
  if (t.length <= 4) return t
  return t
    .replace(/(ies)$/, 'y')
    .replace(/(sses)$/, 'ss')
    .replace(/([^s])s$/, '$1')
    .replace(/(ing|ed)$/, '')
}
