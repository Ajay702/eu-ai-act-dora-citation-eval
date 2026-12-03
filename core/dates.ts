const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const MON = MONTHS.map((m) => m.slice(0, 3))

function monthIndex(s: string): number {
  const k = s.toLowerCase().slice(0, 3)
  return MON.indexOf(k)
}

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`

/** Extracts every calendar date in a text as ISO strings (EU day-first for numeric dates). */
export function extractDates(text: string): string[] {
  const found = new Set<string>()
  const t = text.replace(/ /g, ' ')
  const month = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?'
  for (const m of t.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${month}\\s+(\\d{4})\\b`, 'gi')))
    found.add(iso(+m[3], monthIndex(m[2]), +m[1]))
  for (const m of t.matchAll(new RegExp(`\\b${month}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'gi')))
    found.add(iso(+m[3], monthIndex(m[1]), +m[2]))
  for (const m of t.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) found.add(`${m[1]}-${m[2]}-${m[3]}`)
  for (const m of t.matchAll(/\b(\d{1,2})[./](\d{1,2})[./](\d{4})\b/g)) found.add(iso(+m[3], +m[2] - 1, +m[1]))
  return [...found].filter((d) => !Number.isNaN(Date.parse(d)))
}

export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  return `${d} ${MONTHS[m - 1][0].toUpperCase()}${MONTHS[m - 1].slice(1)} ${y}`
}
