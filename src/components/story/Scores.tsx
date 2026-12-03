import { ArrowRight } from 'lucide-react'
import type { RunResult } from '../../../core/types.ts'
import { CountUp } from './CountUp'
import { Section } from './Section'

const ITEMS = [
  { k: 'support', title: 'Citation support', line: 'of answers cite law that actually says what the answer claims' },
  { k: 'abstention', title: 'Knows when to say no', line: 'declined the questions the law can’t answer, and answered the rest' },
  { k: 'date', title: 'Dates right', line: 'gave the dates in force today, not out-of-date ones' },
] as const

export function Scores({ run, label, onSeeAll }: { run: RunResult | null; label?: string; onSeeAll: () => void }) {
  return (
    <Section id="result" step="Step 2" title="Three numbers that matter." tint>
      <p className="mt-6 text-[23px] text-slate-600">{run ? `Answers from ${label ?? run.meta.label}.` : 'Run the 46 questions above to fill these in.'}</p>
      <div className="mt-14 grid gap-6 md:grid-cols-3">
        {ITEMS.map((it) => {
          const m = run?.summary[it.k]
          const n = m ? m.pass + m.fail : 0
          return (
            <div key={it.k} className="rounded-3xl border border-slate-200/80 bg-white p-9 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)]">
              <div className="text-[20px] font-semibold text-slate-800">{it.title}</div>
              <CountUp value={m?.rate ?? null} className="mt-3 block text-[104px] leading-none font-semibold tracking-tight text-ink tabular-nums" />
              <p className="mt-5 text-[19px] leading-snug text-slate-600">{it.line}</p>
              <p className="mt-4 text-[16px] text-slate-400 tabular-nums">{m ? `${m.pass} of ${n} questions` : ' '}</p>
            </div>
          )
        })}
      </div>
      {run && (
        <button onClick={onSeeAll} className="mt-10 inline-flex cursor-pointer items-center gap-2 text-[19px] font-medium text-accent hover:underline">
          See all 46 questions <ArrowRight className="size-5" />
        </button>
      )}
    </Section>
  )
}
