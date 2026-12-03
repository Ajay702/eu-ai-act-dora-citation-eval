import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { formatDate } from '../../../core/dates.ts'
import type { RunResult } from '../../../core/types.ts'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CountUp } from './CountUp'
import { Section } from './Section'

export function Stale({ current, stale }: { current?: RunResult; stale?: RunResult }) {
  const [showStale, setShowStale] = useState(false)
  if (!current || !stale) return null
  const run = showStale ? stale : current
  const m = run.summary.date
  // A question the stale index gets wrong that the current index gets right.
  const ex = stale.results.find((r) => r.date.wrong.length && current.results.find((c) => c.question.id === r.question.id)?.date.verdict === 'pass')
  const pctOf = (r: RunResult) => `${Math.round((r.summary.date.rate ?? 0) * 100)}%`

  return (
    <Section id="stale" step="Step 4" title="An outdated index gets the dates wrong." tint>
      <p className="mt-6 max-w-[860px] text-[23px] leading-snug text-slate-600">
        The AI Act’s dates changed in 2026. Same tool, same questions: one index has today’s text, the other was never refreshed after 2024.
      </p>

      <div className="mt-12 grid items-center gap-10 md:grid-cols-[1fr_1fr]">
        <div>
          <div className="inline-flex rounded-2xl bg-slate-200/60 p-1.5 text-[18px] font-medium" role="group" aria-label="Which index">
            <span className={cn('rounded-xl px-5 py-2.5 whitespace-nowrap transition-all', !showStale ? 'bg-white text-ink shadow-sm' : 'text-slate-500')}>Current text · {pctOf(current)}</span>
            <span className={cn('rounded-xl px-5 py-2.5 whitespace-nowrap transition-all', showStale ? 'bg-white text-ink shadow-sm' : 'text-slate-500')}>Stale 2024 index · {pctOf(stale)}</span>
          </div>
          <div className="mt-8 text-[20px] font-semibold text-slate-800">Dates right</div>
          <CountUp value={m.rate} className={cn('mt-2 block text-[128px] leading-none font-semibold tracking-tight tabular-nums transition-colors', showStale ? 'text-red-600' : 'text-ink')} />
          <p className="mt-4 text-[19px] text-slate-500 tabular-nums">
            {m.pass} of {m.pass + m.fail} date questions answered with today’s dates
          </p>
          <Button variant="default" size="lg" className="mt-8" onClick={() => setShowStale((s) => !s)}>
            {showStale ? 'Show current index' : 'Show stale index'}
          </Button>
        </div>

        {ex && (
          <div className="rounded-3xl border border-slate-200 bg-white p-8">
            <p className="text-[17px] font-medium text-slate-500">For example</p>
            <p className="mt-1 text-[23px] leading-snug font-medium text-ink">{ex.question.question}</p>
            <AnimatePresence mode="wait">
              <motion.div key={String(showStale)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="mt-6 space-y-3 text-[20px]">
                {showStale ? (
                  <div className="flex items-center justify-between rounded-2xl bg-red-50 px-5 py-4">
                    <span className="text-slate-700">Stale index says</span>
                    <span className="font-semibold text-red-700">{ex.date.wrong.map(formatDate).join(', ')}</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-5 py-4">
                    <span className="text-slate-700">Current index says</span>
                    <span className="font-semibold text-emerald-700">{ex.date.expected.map(formatDate).join(', ')}</span>
                  </div>
                )}
                <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-5 py-4">
                  <span className="text-slate-700">The law today says</span>
                  <span className="font-semibold text-slate-900">{ex.date.expected.map(formatDate).join(', ')}</span>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        )}
      </div>
    </Section>
  )
}
