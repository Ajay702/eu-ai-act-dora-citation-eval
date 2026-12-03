import { motion } from 'motion/react'
import { LoaderCircle, Play, RotateCcw } from 'lucide-react'
import type { QuestionResult } from '../../../core/types.ts'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Section } from './Section'

const failed = (r: QuestionResult) => [r.support, r.abstention, r.date].some((m) => m.verdict === 'fail')

interface Props {
  onRun: () => void
  running: boolean
  ready: boolean
  progress: { done: number; total: number; current?: string }
  results: QuestionResult[]
  total: number
  sourceLabel: string
}

export function RunStep({ onRun, running, ready, progress, results, total, sourceLabel }: Props) {
  const finished = !running && progress.total > 0 && progress.done === progress.total
  const fails = results.filter(failed).length
  return (
    <Section id="run" step="Step 1" title="Ask all 46 questions. Check every citation.">
      <p className="mt-6 max-w-[820px] text-[23px] leading-snug text-slate-600">
        25 on the EU AI Act, 15 on DORA, and 6 that should be declined. Each answer is checked against the official EUR-Lex text.
      </p>

      <div className="mt-14 flex flex-wrap items-center gap-8">
        <Button variant="accent" size="xl" onClick={onRun} disabled={!ready || running}>
          {running ? <LoaderCircle className="animate-spin" /> : finished ? <RotateCcw /> : <Play />}
          {running ? 'Checking…' : finished ? 'Run again' : 'Run 46 questions'}
        </Button>
        <div className="text-[18px] leading-snug text-slate-500">
          Answers from: <span className="font-medium text-slate-700">{sourceLabel}</span>
        </div>
      </div>

      <div className="mt-14 min-h-[150px]">
        {(running || progress.done > 0) && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="flex items-baseline justify-between gap-6 text-[20px] tabular-nums">
              <span className="truncate text-slate-600">
                {running ? (
                  <>
                    Question {Math.min(progress.done + 1, progress.total)} of {progress.total}: <span className="text-slate-800">{progress.current}</span>
                  </>
                ) : (
                  <>
                    Done. <span className="font-medium text-slate-800">{results.length} answers checked</span>, {fails} with a problem.
                  </>
                )}
              </span>
              <span className="shrink-0 font-medium text-slate-800">
                {progress.done}/{progress.total}
              </span>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200/70">
              <motion.div className="h-full rounded-full bg-accent" animate={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} transition={{ ease: 'easeOut', duration: 0.2 }} />
            </div>
            <div className="mt-6 flex flex-wrap gap-2" aria-hidden>
              {Array.from({ length: total }).map((_, i) => {
                const r = results[i]
                return <span key={i} className={cn('size-[18px] rounded-full transition-colors duration-300', !r ? 'bg-slate-200/70' : failed(r) ? 'bg-red-500' : 'bg-emerald-500')} />
              })}
            </div>
            <div className="mt-4 flex gap-6 text-[16px] text-slate-500">
              <span className="inline-flex items-center gap-2"><span className="size-3.5 rounded-full bg-emerald-500" /> checks out</span>
              <span className="inline-flex items-center gap-2"><span className="size-3.5 rounded-full bg-red-500" /> problem found</span>
            </div>
          </motion.div>
        )}
      </div>
    </Section>
  )
}
