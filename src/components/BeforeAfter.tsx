import { motion } from 'motion/react'
import { ArrowRight, ExternalLink, FileSearch, ScanSearch } from 'lucide-react'
import type { RunResult } from '../../core/types.ts'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Scorecard } from '@/components/Scorecard'

const CLAIMS = [
  { value: '99.97%', what: 'relevant regulation detected', where: 'Homepage (Radar alerts, last 3 months)', url: 'https://reversa.ai' },
  { value: '−78%', what: 'analysis time per document (45 → 10 min)', where: 'Rud Pedersen case study', url: 'https://reversa.ai/en/case-studies/rud-pedersen' },
  { value: '~90%', what: 'time saved, “in our clients’ experience”', where: 'Re-versing Reversa, 27 Oct 2026', url: 'https://reversa.ai/en/news/re-versing-reversa' },
  { value: '80%', what: 'less analysis time (repeated in press)', where: 'tech.eu, 24 Nov 2026', url: 'https://tech.eu/2026/11/24/reversa-raises-eur750k-to-automate-regulatory-processes-with-ai-agents/' },
]

export function BeforeAfter({ run, onOpenEvidence }: { run: RunResult | null; onOpenEvidence: () => void }) {
  return (
    <div className="grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1.35fr]">
      <Card className="p-5">
        <div className="flex items-center gap-2">
          <Badge tone="amber">Before</Badge>
          <h3 className="text-[15px] font-semibold">Headline numbers, no method</h3>
        </div>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
          These numbers may well be true. But a legal buyer can’t check any of them, and none of them measures the core promise: <em>every answer links to the supporting law</em>.
        </p>
        <ul className="mt-4 divide-y divide-slate-100">
          {CLAIMS.map((c, i) => (
            <motion.li key={c.value} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }} className="flex items-center gap-3 py-2.5">
              <span className="w-[72px] shrink-0 text-[19px] font-semibold tracking-tight tabular-nums text-slate-800">{c.value}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] text-slate-700">{c.what}</div>
                <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11.5px] text-slate-400 hover:text-slate-600">
                  {c.where} <ExternalLink className="size-3" />
                </a>
              </div>
              <Badge tone="na" className="shrink-0">method: not published</Badge>
            </motion.li>
          ))}
        </ul>
      </Card>

      <div className="hidden items-center lg:flex">
        <div className="flex size-9 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm">
          <ArrowRight className="size-4 text-slate-400" />
        </div>
      </div>

      <Card className="relative overflow-hidden p-5">
        <div className="pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-emerald-100/50 blur-3xl" />
        <div className="relative flex items-center gap-2">
          <Badge tone="pass">After</Badge>
          <h3 className="text-[15px] font-semibold">A scorecard anyone can re-run</h3>
        </div>
        <p className="relative mt-1.5 text-[13px] leading-relaxed text-slate-500">
          46 fixed questions, gold citations from EUR-Lex, three scores, and every pass or fail shown next to the law it cites.
        </p>
        <div className="relative mt-4">
          {run ? (
            <>
              <div className="mb-2.5 flex items-center gap-2 text-[12.5px] text-slate-600">
                <ScanSearch className="size-3.5 text-slate-400" />
                <span className="truncate font-medium">{run.meta.label}</span>
                <span className="text-slate-400">· {run.results.length} questions</span>
              </div>
              <Scorecard s={run.summary} />
              <div className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
                {(['AIA', 'DORA', 'OUT'] as const).map((reg) => {
                  const b = run.summary.byReg[reg]
                  if (!b) return <div key={reg} />
                  const label = reg === 'AIA' ? 'AI Act' : reg === 'DORA' ? 'DORA' : 'Should decline'
                  const main = reg === 'OUT' ? b.abstention : b.support
                  return (
                    <div key={reg} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">{label}</span>
                      <span className="font-semibold text-slate-800 tabular-nums">
                        {main.pass}/{main.pass + main.fail} <span className="font-normal text-slate-400">{reg === 'OUT' ? 'declined' : 'supported'}</span>
                      </span>
                    </div>
                  )
                })}
              </div>
              <button onClick={onOpenEvidence} className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-medium text-emerald-700 hover:text-emerald-800">
                <FileSearch className="size-3.5" /> Every number links to its evidence <ArrowRight className="size-3" />
              </button>
            </>
          ) : (
            <div className="flex h-[132px] items-center justify-center rounded-xl border border-dashed border-slate-200 text-[13px] text-slate-400">
              Run the eval below to fill this in.
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
