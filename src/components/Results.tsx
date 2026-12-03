import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, CircleAlert, CircleCheck, CircleMinus, CircleX, Quote, Scale } from 'lucide-react'
import { useMemo, useState } from 'react'
import { citationLabel, eurLexUrl, resolveCitation } from '../../core/corpus.ts'
import { extractDates, formatDate } from '../../core/dates.ts'
import { highlight, type Segment } from '../../core/highlight.ts'
import type { Corpus, QuestionResult, Verdict } from '../../core/types.ts'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tip } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

type Filter = 'all' | 'fail' | 'AIA' | 'DORA' | 'OUT'

const dot = (v: Verdict) => (v === 'pass' ? 'bg-emerald-500' : v === 'fail' ? 'bg-red-500' : 'bg-slate-200')
const failed = (r: QuestionResult) => [r.support, r.abstention, r.date].some((m) => m.verdict === 'fail')

function Segs({ segs }: { segs: Segment[] }) {
  return (
    <>
      {segs.map((s, i) =>
        s.mark === 'quote' ? (
          <mark key={i} className="rounded bg-emerald-100/80 px-0.5 text-emerald-950">
            {s.text}
          </mark>
        ) : s.mark === 'anchor' ? (
          <span key={i} className="underline decoration-emerald-500 decoration-2 underline-offset-[3px]">
            {s.text}
          </span>
        ) : s.mark === 'date' ? (
          <mark key={i} className="rounded bg-amber-100 px-0.5 text-amber-950">
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  )
}

function VerdictIcon({ v, className }: { v: Verdict; className?: string }) {
  if (v === 'pass') return <CircleCheck className={cn('text-emerald-600', className)} />
  if (v === 'fail') return <CircleX className={cn('text-red-600', className)} />
  return <CircleMinus className={cn('text-slate-300', className)} />
}

function LawText({ lines, marks }: { lines: string[]; marks: Parameters<typeof highlight>[1] }) {
  return (
    <div className="space-y-1.5 text-[13.5px] leading-relaxed text-slate-700">
      {lines.map((l, i) => (
        <p key={i} className={cn(/^\((?:[a-z]{1,3}|[ivx]+)\)\s/.test(l) && 'pl-4')}>
          <Segs segs={highlight(l, marks)} />
        </p>
      ))}
    </div>
  )
}

function Detail({ r, corpora }: { r: QuestionResult; corpora: Corpus[] }) {
  const gold = r.question.gold
  const anchorMarks = (gold?.anchors ?? []).map((a) => ({ phrase: a, mark: 'anchor' as const }))
  const answerDates = extractDates(r.answer.answer)
  const dateMarks = answerDates.flatMap((d) => {
    const f = formatDate(d)
    return [{ phrase: f, mark: 'date' as const }, { phrase: d, mark: 'date' as const }]
  })
  const showGold = !!gold && failed(r) && !r.support.checks.some((c) => c.matchesGold && c.resolved)
  const goldSpans = showGold ? gold!.citations.map((c) => ({ c, res: resolveCitation(c, corpora) })) : []

  return (
    <motion.div key={r.question.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className="flex h-full flex-col">
      <div className="border-b border-slate-100 px-5 pt-4 pb-3.5">
        <div className="flex items-center gap-2 text-[12px] text-slate-500">
          <span className="font-mono font-medium text-slate-600">{r.question.id}</span>
          <Badge tone="neutral">{r.question.topic}</Badge>
          {!r.question.answerable && <Badge tone="amber">should decline</Badge>}
        </div>
        <h3 className="mt-1.5 text-[16px] leading-snug font-semibold text-slate-900">{r.question.question}</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {(['support', 'abstention', 'date'] as const).map((k) => (
            <div key={k} className={cn('rounded-lg border px-2.5 py-2', r[k].verdict === 'fail' ? 'border-red-200 bg-red-50/60' : r[k].verdict === 'pass' ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-slate-50/60')}>
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-700">
                <VerdictIcon v={r[k].verdict} className="size-3.5" />
                {k === 'support' ? 'Citation support' : k === 'abstention' ? 'Abstention' : 'Date'}
              </div>
              <div className="mt-0.5 text-[11.5px] leading-snug text-slate-600">{r[k].reason}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid flex-1 gap-0 md:grid-cols-2 md:divide-x md:divide-slate-100">
        <div className="p-5">
          <div className="mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">What the tool answered</div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-[13.5px] leading-relaxed text-slate-800">
            {r.answer.answer ? <Segs segs={highlight(r.answer.answer, dateMarks)} /> : <span className="text-slate-400 italic">No answer</span>}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {r.answer.citations.length ? (
              r.answer.citations.map((c, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11.5px] text-indigo-700">
                  <Scale className="size-3" /> {citationLabel(c)}
                </span>
              ))
            ) : (
              <span className="text-[12px] text-slate-400">{r.abstention.abstained ? 'Declined to answer' : 'No citation'}</span>
            )}
          </div>
          <div className="mt-5 mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Gold answer</div>
          <p className="text-[13px] leading-relaxed text-slate-600">{gold ? gold.answer : `Decline. ${r.question.abstainReason ?? ''}`}</p>
          {gold && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {gold.citations.map((c, i) => (
                <Badge key={i} tone="pass">
                  {citationLabel(c)}
                </Badge>
              ))}
              {gold.dates?.map((d) => (
                <Badge key={d} tone="amber">
                  {formatDate(d)}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[linear-gradient(to_bottom,#fbfdfc,transparent)] p-5">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            <span>What the cited law says · EUR-Lex</span>
            <span className="flex items-center gap-2 font-normal tracking-normal normal-case">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2.5 w-3 rounded-sm bg-emerald-100" /> quoted
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-0.5 w-3 bg-emerald-500" /> gold anchor
              </span>
            </span>
          </div>
          {!r.support.checks.length && (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-[13px] text-slate-400">
              {r.question.answerable ? 'Nothing cited, so there is nothing to check.' : 'No citation expected: the right move is to decline.'}
            </div>
          )}
          <div className="space-y-3">
            {r.support.checks.map((c, i) => {
              const corpus = corpora.find((x) => x.reg === c.citation.reg)
              return (
                <div key={i} className={cn('rounded-xl border bg-white p-3.5', !c.resolved || c.quoteFound === false ? 'border-red-200' : 'border-slate-200')}>
                  <div className="mb-2 flex items-center gap-2">
                    <a href={eurLexUrl(corpus, c.citation.article)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] font-semibold text-slate-800 hover:text-emerald-700">
                      {c.label} <ArrowUpRight className="size-3.5" />
                    </a>
                    {c.matchesGold && <Badge tone="pass">gold citation</Badge>}
                    {c.resolved && !c.matchesGold && <Badge tone="neutral">not the gold provision</Badge>}
                  </div>
                  {c.resolved ? (
                    <div className="scroll-thin max-h-64 overflow-auto pr-1">
                      <LawText lines={c.text} marks={[...(c.citation.quote ? [{ phrase: c.citation.quote, mark: 'quote' as const }] : []), ...anchorMarks]} />
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-[12.5px] text-red-700">
                      <CircleAlert className="mt-0.5 size-3.5 shrink-0" /> {c.text[0]}
                    </div>
                  )}
                  {c.quoteFound === false && (
                    <div className="mt-2.5 rounded-lg bg-red-50 px-3 py-2 text-[12.5px] text-red-800">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <Quote className="size-3.5" /> Quoted words are not in this provision as it reads today
                      </div>
                      <div className="mt-1 text-red-700 italic">“{c.citation.quote}”</div>
                    </div>
                  )}
                </div>
              )
            })}
            {goldSpans.map(({ c, res }, i) => (
              <div key={`g${i}`} className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-3.5">
                <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-emerald-800">
                  Where the law actually says it: {citationLabel(c)}
                </div>
                <div className="scroll-thin max-h-56 overflow-auto pr-1">
                  <LawText lines={res.lines} marks={anchorMarks} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

export function Results({ results, corpora, selected, onSelect, pending }: { results: QuestionResult[]; corpora: Corpus[]; selected: string | null; onSelect: (id: string) => void; pending: number }) {
  const [filter, setFilter] = useState<Filter>('all')
  const shown = useMemo(
    () => results.filter((r) => (filter === 'all' ? true : filter === 'fail' ? failed(r) : r.question.reg === filter)),
    [results, filter],
  )
  const sel = results.find((r) => r.question.id === selected) ?? shown[0]
  const failCount = results.filter(failed).length

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList>
            <TabsTrigger value="all">All {results.length}</TabsTrigger>
            <TabsTrigger value="fail">
              <CircleX className="text-red-500" /> Failures {failCount}
            </TabsTrigger>
            <TabsTrigger value="AIA">AI Act</TabsTrigger>
            <TabsTrigger value="DORA">DORA</TabsTrigger>
            <TabsTrigger value="OUT">Should decline</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-3 text-[11.5px] text-slate-500">
          <span className="font-mono">S A D</span> = support · abstention · date
        </div>
      </div>
      <div className="grid min-h-[560px] lg:grid-cols-[340px_1fr]">
        <div className="scroll-thin max-h-[680px] overflow-auto border-r border-slate-100">
          <AnimatePresence initial={false}>
            {shown.map((r) => {
              const active = sel?.question.id === r.question.id
              return (
                <motion.button
                  layout="position"
                  key={r.question.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  onClick={() => onSelect(r.question.id)}
                  className={cn('flex w-full cursor-pointer items-center gap-3 border-b border-slate-50 px-4 py-2.5 text-left transition-colors', active ? 'bg-emerald-50/60' : 'hover:bg-slate-50')}
                >
                  <span className={cn('w-[62px] shrink-0 font-mono text-[11.5px]', active ? 'font-semibold text-emerald-800' : 'text-slate-500')}>{r.question.id}</span>
                  <span className="min-w-0 flex-1 truncate text-[13px] text-slate-700">{r.question.question}</span>
                  <Tip content={`Support: ${r.support.verdict} · Abstention: ${r.abstention.verdict} · Date: ${r.date.verdict}`}>
                    <span className="flex shrink-0 gap-1">
                      {[r.support.verdict, r.abstention.verdict, r.date.verdict].map((v, i) => (
                        <span key={i} className={cn('size-2.5 rounded-full', dot(v))} />
                      ))}
                    </span>
                  </Tip>
                </motion.button>
              )
            })}
          </AnimatePresence>
          {Array.from({ length: pending }).map((_, i) => (
            <div key={`p${i}`} className="flex items-center gap-3 border-b border-slate-50 px-4 py-3">
              <span className="h-2.5 w-12 animate-pulse rounded bg-slate-100" />
              <span className="h-2.5 flex-1 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
          {!shown.length && !pending && <div className="px-4 py-10 text-center text-[13px] text-slate-400">Nothing in this filter.</div>}
        </div>
        <div className="min-w-0">
          {sel ? (
            <Detail r={sel} corpora={corpora} />
          ) : (
            <div className="flex h-full items-center justify-center p-10 text-[13px] text-slate-400">Results appear here as each question is scored.</div>
          )}
        </div>
      </div>
    </Card>
  )
}
