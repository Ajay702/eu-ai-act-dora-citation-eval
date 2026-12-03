import { motion } from 'motion/react'
import { CircleAlert, FileText, LoaderCircle, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { QuestionResult, RunResult } from '../core/types.ts'
import { BeforeAfter } from '@/components/BeforeAfter'
import { Compare } from '@/components/Compare'
import { Method } from '@/components/Method'
import { Results } from '@/components/Results'
import { RunPanel, SOURCES, type SourceId } from '@/components/RunPanel'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import { answerLive, loadBundle, makeRun, scoreOne, scoreUpload, type Bundle } from '@/lib/data'
import { sleep } from '@/lib/utils'

const STEP_MS = 55

export default function App() {
  const [bundle, setBundle] = useState<Bundle | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [source, setSource] = useState<SourceId>('baseline-current')
  const [live, setLive] = useState<QuestionResult[]>([])
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number; current?: string }>({ done: 0, total: 0 })
  const [completed, setCompleted] = useState<Record<string, RunResult>>({})
  const [activeRunId, setActiveRunId] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [uploadErrors, setUploadErrors] = useState<string[]>([])
  const evidenceRef = useRef<HTMLDivElement>(null)
  const cancel = useRef(false)

  useEffect(() => {
    loadBundle().then(setBundle, (e: Error) => setError(e.message))
  }, [])

  const allRuns = useMemo(() => {
    const merged: Record<string, RunResult> = { ...(bundle?.runs ?? {}), ...completed }
    const order = ['baseline-current', 'baseline-stale-2024', 'mcp-local', 'upload', 'sample-jsonl']
    const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length)
    return Object.values(merged).sort((a, b) => rank(a.meta.id) - rank(b.meta.id))
  }, [bundle, completed])

  const activeRun = activeRunId ? (completed[activeRunId] ?? bundle?.runs[activeRunId] ?? null) : null
  const shownResults = running ? live : (activeRun?.results ?? [])
  const heroRun = running && live.length && bundle ? makeRun('live', SOURCES.find((s) => s.id === source)!.title, '', 'baseline', live, bundle) : activeRun

  const run = useCallback(async () => {
    if (!bundle || running) return
    const qs = bundle.set.questions
    cancel.current = false
    setRunning(true)
    setLive([])
    setSelected(null)
    setProgress({ done: 0, total: qs.length })
    const recorded = source === 'mcp-local' ? bundle.runs['mcp-local'] : null
    const acc: QuestionResult[] = []
    for (let i = 0; i < qs.length; i++) {
      if (cancel.current) break
      const q = qs[i]
      setProgress({ done: i, total: qs.length, current: q.question })
      let r: QuestionResult
      if (recorded) r = recorded.results.find((x) => x.question.id === q.id) ?? scoreOne(q, { id: q.id, answer: '', citations: [] }, bundle)
      else r = scoreOne(q, answerLive(source === 'baseline-stale-2024' ? 'stale' : 'current', bundle, q), bundle)
      acc.push(r)
      setLive([...acc])
      await sleep(STEP_MS)
    }
    const meta = SOURCES.find((s) => s.id === source)!
    const base = bundle.runs[source]
    const result = recorded
      ? { ...recorded, results: acc }
      : makeRun(source, base?.meta.label ?? meta.title, base?.meta.description ?? meta.sub, 'baseline', acc, bundle)
    setCompleted((c) => ({ ...c, [source]: result }))
    setActiveRunId(source)
    setProgress({ done: acc.length, total: qs.length })
    setRunning(false)
    const firstFail = acc.find((r) => [r.support, r.abstention, r.date].some((m) => m.verdict === 'fail'))
    setSelected(firstFail?.question.id ?? acc[0]?.question.id ?? null)
  }, [bundle, running, source])

  const onFile = (name: string, text: string) => {
    if (!bundle) return
    const { run: r, errors } = scoreUpload(text, name, bundle)
    setUploadErrors(errors)
    if (r) {
      setCompleted((c) => ({ ...c, upload: r }))
      setActiveRunId('upload')
      setSelected(r.results[0]?.question.id ?? null)
    }
  }

  const pickSource = (s: SourceId) => {
    setSource(s)
    setUploadErrors([])
    setProgress({ done: 0, total: 0 })
    if (completed[s]) setActiveRunId(s)
  }

  if (error)
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <CircleAlert className="mx-auto size-6 text-red-500" />
          <h1 className="mt-2 font-semibold">Could not load the eval data</h1>
          <p className="mt-1 text-sm text-slate-500">{error}. Run <code className="font-mono">npm run eval:all</code> and reload.</p>
        </div>
      </div>
    )

  return (
    <TooltipProvider>
      <div className="min-h-screen">
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
            <div className="flex size-7 items-center justify-center rounded-lg bg-slate-900">
              <ShieldCheck className="size-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-semibold tracking-tight">CiteCheck EU</span>
              <span className="hidden text-[12.5px] text-slate-500 sm:inline">Open citation-accuracy eval for AI Act + DORA answers</span>
            </div>
            <nav className="ml-auto flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={() => document.getElementById('method')?.scrollIntoView({ behavior: 'smooth' })}>
                Method
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a href={`${import.meta.env.BASE_URL}reports/baseline-current.html`} target="_blank" rel="noreferrer">
                  <FileText /> Static report
                </a>
              </Button>
            </nav>
          </div>
        </header>

        <main className="bg-grid">
          <div className="mx-auto max-w-7xl space-y-5 px-4 py-8 sm:px-6 sm:py-10">
            <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="max-w-4xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-[12px] text-slate-600 shadow-xs">
                <span className="size-1.5 rounded-full bg-emerald-500" /> Unofficial demo for Reversa · built only from public information
              </div>
              <h1 className="mt-4 text-[32px] leading-[1.1] font-semibold tracking-tight text-balance text-slate-900 sm:text-[40px]">
                “Every answer links to the supporting law.”
                <span className="block text-slate-400">Does the cited article actually say that?</span>
              </h1>
              <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate-600">
                An open eval of 46 EU AI Act and DORA questions with gold citations from EUR-Lex. It gives three scores (citation support, abstention, dates) and shows every failure next to the article text. Point it at any MCP research tool with one command.
              </p>
            </motion.section>

            {!bundle ? (
              <div className="flex h-64 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-[13px] text-slate-500">
                <LoaderCircle className="size-4 animate-spin" /> Loading the EUR-Lex texts and the question set…
              </div>
            ) : (
              <>
                <BeforeAfter run={heroRun} onOpenEvidence={() => evidenceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
                <RunPanel
                  source={source}
                  onSource={pickSource}
                  onRun={run}
                  onFile={onFile}
                  running={running}
                  progress={progress}
                  hasRecorded={(s) => !!bundle.runs[s]}
                  uploadErrors={uploadErrors}
                />
                <div ref={evidenceRef} className="scroll-mt-20">
                  <Results
                    results={shownResults}
                    corpora={bundle.reference}
                    selected={selected}
                    onSelect={setSelected}
                    pending={running ? Math.max(0, progress.total - live.length) : 0}
                  />
                </div>
                <Compare runs={allRuns} active={activeRunId ?? undefined} onPick={(id) => !running && (setActiveRunId(id), setSelected(null))} />
                <div id="method" className="scroll-mt-20">
                  <Method corpora={bundle.reference} />
                </div>
              </>
            )}
          </div>
        </main>

        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-6 text-[12px] leading-relaxed text-slate-500 sm:px-6">
            Independent, unofficial demo built from public information. It is not affiliated with or endorsed by Reversa, and it uses no Reversa code, data or login. Legal texts © European Union, from EUR-Lex / the Publications Office. Not legal advice. MIT licensed.
          </div>
        </footer>
      </div>
    </TooltipProvider>
  )
}
