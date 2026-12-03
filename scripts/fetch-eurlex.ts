/**
 * Fetches the official texts from the EU Publications Office (the same documents EUR-Lex serves)
 * and parses them into article / paragraph / point JSON used by the scorer and the baseline RAG.
 *
 *   npm run fetch:eurlex               # downloads and rewrites public/data/corpus-*.json
 *   npm run fetch:eurlex -- --cache d  # reuse/keep raw HTML in directory d
 *
 * Source: http://publications.europa.eu/resource/celex/<CELEX> (content negotiation, XHTML, English).
 */
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse, HTMLElement, Node, NodeType } from 'node-html-parser'
import type { Article, Corpus, Paragraph, RegId } from '../core/types.ts'

interface Source {
  file: string
  reg: RegId
  celex: string
  version: string
  title: string
  eli: string
}

const SOURCES: Source[] = [
  {
    file: 'corpus-aia-current.json',
    reg: 'AIA',
    celex: '02024R1689-20260727',
    version: 'Consolidated text 27 Jul 2026 (incl. Reg. (EU) 2026/1744)',
    title: 'Regulation (EU) 2024/1689 (Artificial Intelligence Act)',
    eli: 'http://data.europa.eu/eli/reg/2024/1689/oj',
  },
  {
    file: 'corpus-aia-2024.json',
    reg: 'AIA',
    celex: '32024R1689',
    version: 'Original OJ text 12 Jul 2024 (pre-Omnibus)',
    title: 'Regulation (EU) 2024/1689 (Artificial Intelligence Act)',
    eli: 'http://data.europa.eu/eli/reg/2024/1689/oj',
  },
  {
    file: 'corpus-dora.json',
    reg: 'DORA',
    celex: '32022R2554',
    version: 'OJ text 27 Dec 2022 (no consolidated amendments)',
    title: 'Regulation (EU) 2022/2554 (Digital Operational Resilience Act)',
    eli: 'http://data.europa.eu/eli/reg/2022/2554/oj',
  },
]

const args = process.argv.slice(2)
const cacheDir = args.includes('--cache') ? args[args.indexOf('--cache') + 1] : undefined

const LABEL_RE = /^(\((?:[a-z]{1,3}|[0-9]{1,2}[a-z]?)\)|[0-9]{1,2}\.|—|–|-|•)$/i
const SKIP_P = /(modref|footnote|title-division|title-gr-seq|oj-ti-section|oj-ti-grseq|title-annex|oj-doc-ti|oj-ti-tbl|arrow)/
const TITLE_ART = /(title-article-norm|oj-ti-art)/
const STITLE_ART = /(stitle-article-norm|oj-sti-art)/

export function clean(s: string): string {
  return s
    .replace(/&nbsp;| /g, ' ')
    .replace(/&#x2019;|&rsquo;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/▼[A-Z0-9]+/g, '')
    .replace(/[ \t\r\n]+/g, ' ')
    .trim()
}

function cls(el: HTMLElement): string {
  return el.getAttribute('class') ?? ''
}

/** Linearises an article/annex into text lines, gluing list labels "(a)" onto their text. */
function linearise(root: HTMLElement): { title: string; lines: string[] } {
  const lines: string[] = []
  let title = ''
  let pending: string | null = null

  const visit = (node: Node) => {
    for (const child of node.childNodes) {
      if (child.nodeType !== NodeType.ELEMENT_NODE) continue
      const el = child as HTMLElement
      const tag = el.tagName?.toLowerCase()
      const c = cls(el)
      const hasDirectText = el.childNodes.some((n) => n.nodeType === NodeType.TEXT_NODE && clean(n.text) !== '')
      if (tag === 'span' && c.includes('no-parag')) {
        // consolidated texts put the paragraph number "1." in its own span
        const t = clean(el.text)
        pending = pending ? `${t} ${pending}` : t
        continue
      }
      if (tag === 'p' || (tag === 'div' && hasDirectText)) {
        if (STITLE_ART.test(c)) {
          title = clean(el.text)
          continue
        }
        if (TITLE_ART.test(c) || SKIP_P.test(c)) continue
        const text = clean(el.text)
        if (!text) continue
        if (LABEL_RE.test(text)) {
          pending = pending ? `${pending} ${text}` : text
          continue
        }
        lines.push(pending ? `${pending} ${text}` : text)
        pending = null
        continue
      }
      if (tag === 'div' && c.includes('grid-list-column-1')) {
        const t = clean(el.text)
        pending = t ? (pending ? `${pending} ${t}` : t) : pending
        continue
      }
      if (tag === 'div' && c.includes('eli-title')) {
        const t = clean(el.text)
        if (t) title = t
        continue
      }
      visit(el)
    }
  }
  visit(root)
  return { title, lines }
}

function toParagraphs(lines: string[]): Paragraph[] {
  const paras: Paragraph[] = []
  let cur: Paragraph | null = null
  for (const line of lines) {
    const m = /^(\d{1,2}[a-z]?)\.\s+(.*)$/.exec(line)
    if (m) {
      cur = { id: m[1], lines: [m[2]] }
      paras.push(cur)
    } else {
      if (!cur) {
        cur = { id: '', lines: [] }
        paras.push(cur)
      }
      cur.lines.push(line)
    }
  }
  return paras
}

function parseDocument(html: string): Article[] {
  // keep powers of ten readable: 10<sup>25</sup> -> 10^25
  const root = parse(html.replace(/10<span class="(?:oj-super|superscript)">(\d+)<\/span>/g, "10^$1"))
  const out: Article[] = []
  for (const el of root.querySelectorAll('[id]')) {
    const id = el.getAttribute('id') ?? ''
    const art = /^art_(\d+[a-z]?)$/.exec(id)
    const anx = /^anx_([IVXL]+)$/.exec(id)
    if (!art && !anx) continue
    const { title, lines } = linearise(el)
    if (!lines.length) continue
    out.push({
      num: art ? art[1] : `Annex ${anx![1]}`,
      title: art ? title : title || `Annex ${anx![1]}`,
      paragraphs: toParagraphs(lines),
    })
  }
  return out
}

async function getHtml(src: Source): Promise<string> {
  const cached = cacheDir ? join(cacheDir, `${src.celex}.html`) : undefined
  if (cached && existsSync(cached)) return readFileSync(cached, 'utf8')
  const url = `http://publications.europa.eu/resource/celex/${src.celex}`
  const res = await fetch(url, {
    headers: { Accept: 'application/xhtml+xml', 'Accept-Language': 'eng', 'User-Agent': 'citecheck-eu-eval/0.1 (open eval harness)' },
  })
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`)
  const html = await res.text()
  if (cached) {
    mkdirSync(cacheDir!, { recursive: true })
    writeFileSync(cached, html)
  }
  return html
}

async function main() {
  for (const src of SOURCES) {
    process.stdout.write(`Fetching ${src.celex} ... `)
    const html = await getHtml(src)
    const articles = parseDocument(html)
    const corpus: Corpus = {
      reg: src.reg,
      celex: src.celex,
      version: src.version,
      title: src.title,
      sourceUrl: `https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:${src.celex}`,
      eli: src.eli,
      fetchedAt: new Date().toISOString().slice(0, 10),
      articles,
    }
    writeFileSync(join('public', 'data', src.file), JSON.stringify(corpus))
    console.log(`${articles.length} articles/annexes -> public/data/${src.file}`)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
