export type Mark = 'quote' | 'anchor' | 'date' | null
export interface Segment {
  text: string
  mark: Mark
}

// length-preserving fold so indexes map back to the original string
const fold = (s: string) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/ /g, ' ')

/** Splits text into segments, marking every occurrence of the given phrases (quote wins over anchor). */
export function highlight(text: string, marks: { phrase: string; mark: Exclude<Mark, null> }[]): Segment[] {
  const f = fold(text)
  const tag: Mark[] = new Array(text.length).fill(null)
  const order: Exclude<Mark, null>[] = ['date', 'anchor', 'quote']
  for (const kind of order) {
    for (const m of marks.filter((x) => x.mark === kind && x.phrase.trim().length > 2)) {
      const p = fold(m.phrase.trim())
      let at = f.indexOf(p)
      while (at >= 0) {
        for (let i = at; i < at + p.length; i++) tag[i] = kind
        at = f.indexOf(p, at + p.length)
      }
    }
  }
  const out: Segment[] = []
  for (let i = 0; i < text.length; i++) {
    const last = out[out.length - 1]
    if (last && last.mark === tag[i]) last.text += text[i]
    else out.push({ text: text[i], mark: tag[i] })
  }
  return out
}
