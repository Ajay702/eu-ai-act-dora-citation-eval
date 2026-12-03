import { motion } from 'motion/react'
import { BookCheck, CalendarCheck, Hand } from 'lucide-react'
import type { MetricSummary, RunSummary } from '../../core/types.ts'
import { Tip } from '@/components/ui/tooltip'
import { cn, pct } from '@/lib/utils'

function Ring({ value, tone, size = 64 }: { value: number | null; tone: 'emerald' | 'amber' | 'red' | 'slate'; size?: number }) {
  const r = (size - 8) / 2
  const c = 2 * Math.PI * r
  const color = { emerald: '#059669', amber: '#d97706', red: '#dc2626', slate: '#94a3b8' }[tone]
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="#eef2f6" strokeWidth={7} fill="none" />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color}
        strokeWidth={7}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={c}
        initial={false}
        animate={{ strokeDashoffset: c * (1 - (value ?? 0)) }}
        transition={{ type: 'spring', stiffness: 60, damping: 18 }}
      />
    </svg>
  )
}

const toneFor = (v: number | null) => (v === null ? 'slate' : v >= 0.85 ? 'emerald' : v >= 0.6 ? 'amber' : 'red')

const META = {
  support: { icon: BookCheck, title: 'Citation support', help: 'Does the cited provision exist today, do quoted words match it word for word, and does it contain the words that make the answer true?' },
  abstention: { icon: Hand, title: 'Correct abstention', help: 'Declines the 6 questions the law cannot answer and answers the 40 it can. Both over- and under-abstention count as failures.' },
  date: { icon: CalendarCheck, title: 'Date correctness', help: 'States the application dates in force today (e.g. 2 Dec 2026 for the new bans, 2 Dec 2027 for Annex III) and not superseded ones.' },
} as const

export function MetricTile({ k, m, compact }: { k: keyof typeof META; m: MetricSummary; compact?: boolean }) {
  const meta = META[k]
  const Icon = meta.icon
  const n = m.pass + m.fail
  return (
    <Tip content={meta.help}>
      <div className={cn('flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3', compact && 'p-2.5')}>
        <div className="relative">
          <Ring value={m.rate} tone={toneFor(m.rate)} size={compact ? 48 : 56} />
          <Icon className="absolute inset-0 m-auto size-4 text-slate-400" />
        </div>
        <div className="min-w-0">
          <div className="text-[12px] font-medium whitespace-nowrap text-slate-500">{meta.title}</div>
          <motion.div key={m.rate} initial={{ opacity: 0.3, y: 3 }} animate={{ opacity: 1, y: 0 }} className="text-[26px] leading-tight font-semibold tracking-tight tabular-nums">
            {pct(m.rate)}
          </motion.div>
          <div className="text-[11.5px] whitespace-nowrap text-slate-500 tabular-nums">{m.pass}/{n} pass</div>
          {m.ci95 && n > 0 && <div className="text-[11px] whitespace-nowrap text-slate-400 tabular-nums">CI {Math.round(m.ci95[0] * 100)}–{pct(m.ci95[1])}</div>}
        </div>
      </div>
    </Tip>
  )
}

export function Scorecard({ s, compact }: { s: RunSummary; compact?: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <MetricTile k="support" m={s.support} compact={compact} />
      <MetricTile k="abstention" m={s.abstention} compact={compact} />
      <MetricTile k="date" m={s.date} compact={compact} />
    </div>
  )
}
