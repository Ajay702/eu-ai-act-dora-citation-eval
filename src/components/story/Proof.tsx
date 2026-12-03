import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, ArrowUpRight, CircleCheck, CircleX } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { eurLexUrl } from '../../../core/corpus.ts'
import { highlight, type Segment } from '../../../core/highlight.ts'
import type { Corpus, QuestionResult } from '../../../core/types.ts'
import { Button } from '@/components/ui/button'
import { proofCases, type Mark } from '@/lib/proof'
import { Section } from './Section'

function Marked({ text, marks, tone }: { text: string; marks: Mark[]; tone: 'bad' | 'good' }) {
  const segs: Segment[] = highlight(text, marks)
  const cls = tone === 'bad' ? 'rounded bg-red-100 px-1 text-red-900 decoration-red-400' : 'rounded bg-emerald-100 px-1 text-emerald-950'
  return (
    <>
      {segs.map((s, i) =>
        s.mark ? (
          <mark key={i} className={cls}>
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  )
}

const clamp = (s: string, n = 290) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')} …` : s)

export function Proof({ results, corpora }: { results: QuestionResult[]; corpora: Corpus[] }) {
  const cases = useMemo(() => proofCases(results, corpora), [results, corpora])
  const [i, setI] = useState(0)
  useEffect(() => setI(0), [cases])
  const c = cases[i]

  return (
    <Section
      id="proof"
      className="items-start pt-[150px]"
      step="Step 3"
      title="This one doesn’t check out."
      aside={
        c && (
          <div className="flex items-center gap-5">
            <span className="text-[18px] text-slate-500 tabular-nums">
              {i + 1} of {cases.length}
            </span>
            <Button variant="outline" size="lg" onClick={() => setI((i + 1) % cases.length)}>
              Next failure <ArrowRight />
            </Button>
          </div>
        )
      }
    >
      {!c ? (
        <p className="mt-6 text-[23px] text-slate-500">{results.length ? 'No failures in this run.' : 'Run the 46 questions above to see a real failure here.'}</p>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={c.r.question.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.35 }}>
            <p className="mt-6 text-[17px] font-medium text-slate-500">The question</p>
            <p className="mt-1 text-[25px] leading-snug font-medium text-ink">{c.r.question.question}</p>

            <div className="mt-7 grid gap-6 md:grid-cols-2">
              <div className="rounded-3xl border border-red-200 bg-white p-7">
                <div className="flex items-center gap-2.5 text-[18px] font-semibold text-red-700">
                  <CircleX className="size-6" /> The answer
                </div>
                <p className="mt-1 pl-[34px] text-[16px] text-slate-500">{c.cited ? `Cites ${c.cited}` : 'Cites nothing'}</p>
                <p className="mt-4 text-[19px] leading-relaxed text-slate-800">
                  {c.r.answer.answer.trim() ? <Marked text={clamp(c.r.answer.answer)} marks={c.answerMarks} tone="bad" /> : <span className="text-slate-400 italic">No answer given.</span>}
                </p>
              </div>

              <div className="rounded-3xl border border-emerald-200 bg-white p-7">
                <div className="flex items-center gap-2.5 text-[18px] font-semibold text-emerald-700">
                  <CircleCheck className="size-6" /> What the law says
                </div>
                <div className="mt-1 flex items-center gap-3 pl-[34px] text-[16px] text-slate-500">
                  <span>{c.law ? c.law.title : 'Neither the AI Act nor DORA'}</span>
                  {c.law && (
                    <a
                      href={eurLexUrl(corpora.find((x) => x.reg === c.r.question.gold?.citations[0]?.reg), c.r.question.gold?.citations[0]?.article ?? '')}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 text-slate-400 hover:text-slate-700"
                    >
                      EUR-Lex <ArrowUpRight className="size-4" />
                    </a>
                  )}
                </div>
                <div className="mt-4 space-y-2 text-[19px] leading-relaxed text-slate-800">
                  {c.law ? (
                    c.law.lines.map((l, k) => (
                      <p key={k}>
                        <Marked text={l} marks={c.law!.marks} tone="good" />
                      </p>
                    ))
                  ) : (
                    <p className="text-slate-600">{c.lawNote}</p>
                  )}
                </div>
              </div>
            </div>

            <p className="mt-8 max-w-[960px] text-[23px] leading-snug text-ink">{c.sentence}</p>
          </motion.div>
        </AnimatePresence>
      )}
    </Section>
  )
}
