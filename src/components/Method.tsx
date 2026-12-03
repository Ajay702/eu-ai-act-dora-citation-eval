import { BookCheck, CalendarCheck, Hand, Terminal } from 'lucide-react'
import type { Corpus } from '../../core/types.ts'
import { Card } from '@/components/ui/card'

const STEPS = [
  {
    icon: BookCheck,
    title: 'Citation support',
    body: 'Each citation is resolved to its point, paragraph or article in the official text (a point is read with its lead-in words). It fails if the provision does not exist, if any quoted words are not in it word for word, or if the cited text lacks the gold “anchor” phrases that make the answer true. An optional LLM judge can only turn a pass into a fail.',
  },
  {
    icon: Hand,
    title: 'Correct abstention',
    body: '6 questions have no answer in the law: UK rules, enforcement gossip, a false 4-hour DORA premise, tax, speculation, out-of-scope model validation. Declining them passes. Declining any of the 40 answerable ones fails.',
  },
  {
    icon: CalendarCheck,
    title: 'Date correctness',
    body: 'The 7 date questions check the dates in force after Regulation (EU) 2026/1744: 2 Dec 2026 for the new Art. 5 bans and Art. 50(2) legacy systems, 2 Dec 2027 for Annex III, 2 Aug 2028 for Annex I, and 2 Aug 2027 for sandboxes. Stating a superseded date fails.',
  },
]

export function Method({ corpora }: { corpora: Corpus[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
      <Card className="p-5">
        <h2 className="text-[15px] font-semibold">Method, short enough to publish as a methodology page</h2>
        <div className="mt-4 space-y-4">
          {STEPS.map((s) => (
            <div key={s.title} className="flex gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <s.icon className="size-4" />
              </span>
              <div>
                <div className="text-[13.5px] font-semibold">{s.title}</div>
                <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600">{s.body}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 rounded-xl bg-slate-50 p-3.5 text-[12px] leading-relaxed text-slate-600">
          <span className="font-semibold text-slate-700">Reference text: </span>
          {corpora.map((c) => (
            <span key={c.celex} className="mr-2">
              <a className="text-emerald-700 hover:underline" href={c.sourceUrl} target="_blank" rel="noreferrer">
                CELEX {c.celex}
              </a>{' '}
              ({c.version}, fetched {c.fetchedAt});
            </span>
          ))}
          95% Wilson intervals are shown because with n = 40 one question moves a score by 2.5 points.
        </div>
      </Card>
      <Card className="flex flex-col self-start p-5">
        <div className="flex items-center gap-2">
          <Terminal className="size-4 text-slate-500" />
          <h2 className="text-[15px] font-semibold">Run it on your own connector</h2>
        </div>
        <p className="mt-1 text-[13px] text-slate-500">One command. Your server, your login, your token. The harness never logs in anywhere by itself.</p>
        <pre className="scroll-thin mt-3 overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-[11.5px] leading-relaxed text-slate-300">
          <span className="text-slate-500"># 1. describe your MCP server (stdio or HTTP)</span>
          {'\n'}cp examples/mcp.http.example.json my-mcp.json
          {'\n'}
          <span className="text-slate-500"># 2. ask all 46 questions and score them</span>
          {'\n'}
          <span className="text-emerald-400">MCP_TOKEN=… </span>npm run eval -- \{'\n'}  --source mcp --mcp my-mcp.json --out my-tool
          {'\n'}
          <span className="text-slate-500"># or score answers you exported</span>
          {'\n'}npm run eval -- --source jsonl --answers out.jsonl
          {'\n'}
          <span className="text-slate-500"># → public/reports/my-tool.html (static, publishable)</span>
        </pre>
      </Card>
    </div>
  )
}
