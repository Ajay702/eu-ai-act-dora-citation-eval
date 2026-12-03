import { CircleAlert, FileText, LoaderCircle, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { QuestionResult, RunResult } from '../core/types.ts'
import { Compare } from '@/components/Compare'
import { Method } from '@/components/Method'
import { Results } from '@/components/Results'
import { RunPanel, SOURCES, type SourceId } from '@/components/RunPanel'
import { DetailsDrawer, type DetailsTab } from '@/components/story/DetailsDrawer'
import { PlugIn } from '@/components/story/PlugIn'
import { Problem } from '@/components/story/Problem'
import { Proof } from '@/components/story/Proof'
import { RunStep } from '@/components/story/RunStep'
import { Scores } from '@/components/story/Scores'
import { Stale } from '@/components/story/Stale'
import { TooltipProvider } from '@/components/ui/tooltip'
import { answerLive, loadBundle, makeRun, scoreOne, scoreUpload, type Bundle } from '@/lib/data'
import { sleep } from '@/lib/utils'

const STEP_MS = 55

const SOURCE_LABEL: Record<SourceId, string> = {
  'baseline-current': 'a stand-in RAG over today’s EUR-Lex text (not Reversa)',
  'baseline-stale-2024': 'the same stand-in RAG over a stale 2024 index',
  'mcp-local': 'a local MCP server (recorded run)',
  upload: 'your uploaded JSONL file',
}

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
  const [uploaded, setUploaded] = useState<string | undefined>()
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [detailsTab, setDetailsTab] = useState<DetailsTab>('questions')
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

  // The story only shows runs made (or uploaded) in this session, so the numbers appear when you press Run.
  const activeRun = activeRunId ? (completed[activeRunId] ?? bundle?.runs[activeRunId] ?? null) : null
  const shownResults = running ? live : (activeRun?.results ?? [])

  const run = useCallback(async () => {
    if (!bundle || running) return
    const qs = bundle.set.questions
    cancel.current = false
    setRunning(true)
    setLive([])
    setSelected(null)
    setProgress({ done: 0, total: qs.length, current: qs[0]?.question })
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
      setUploaded(`Scored ${r.results.length} answers from ${name}`)
    }
  }

  const pickSource = (s: SourceId) => {
    setSource(s)
    setUploadErrors([])
    setUploaded(undefined)
    setProgress({ done: 0, total: 0 })
    if (completed[s]) setActiveRunId(s)
  }

  const openDetails = (tab: DetailsTab) => {
    setDetailsTab(tab)
    setDetailsOpen(true)
  }

  const runFromDetails = () => {
    setDetailsOpen(false)
    document.getElementById('run')?.scrollIntoView({ behavior: 'smooth' })
    setTimeout(run, 400)
  }

  if (error)
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-lg rounded-2xl border border-red-200 bg-white p-8 text-center">
          <CircleAlert className="mx-auto size-8 text-red-500" />
          <h1 className="mt-3 text-[24px] font-semibold">Could not load the eval data</h1>
          <p className="mt-2 text-[17px] text-slate-500">
            {error}. Run <code className="font-mono">npm run eval:all</code> and reload.
          </p>
        </div>
      </div>
    )

  return (
    <TooltipProvider>
      <div className="min-h-screen">
        <header className="fixed inset-x-0 top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
          <div className="mx-auto flex h-[72px] max-w-[1100px] items-center gap-3 px-8">
            <div className="flex size-9 items-center justify-center rounded-xl bg-accent">
              <ShieldCheck className="size-5 text-white" />
            </div>
            <span className="text-[21px] font-semibold tracking-tight">CiteCheck EU</span>
            <a
              href={`${import.meta.env.BASE_URL}reports/baseline-current.html`}
              target="_blank"
              rel="noreferrer"
              className="ml-auto inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[18px] font-medium text-slate-600 hover:bg-slate-100 hover:text-ink"
            >
              <FileText className="size-5" /> Report
            </a>
          </div>
        </header>

        <main>
          <Problem />
          {!bundle ? (
            <div className="flex h-64 items-center justify-center gap-3 text-[19px] text-slate-500">
              <LoaderCircle className="size-5 animate-spin" /> Loading the EUR-Lex texts and the questions…
            </div>
          ) : (
            <>
              <RunStep
                onRun={run}
                running={running}
                ready={!!bundle && source !== 'upload'}
                progress={progress}
                results={shownResults}
                total={bundle.set.questions.length}
                sourceLabel={SOURCE_LABEL[source]}
              />
              <Scores run={running ? null : activeRun} label={activeRunId && activeRunId in SOURCE_LABEL ? SOURCE_LABEL[activeRunId as SourceId] : undefined} onSeeAll={() => openDetails('questions')} />
              <Proof results={running ? [] : shownResults} corpora={bundle.reference} />
              <Stale current={bundle.runs['baseline-current']} stale={bundle.runs['baseline-stale-2024']} />
              <PlugIn onDetails={() => openDetails('questions')} />

              <DetailsDrawer
                open={detailsOpen}
                onOpenChange={setDetailsOpen}
                tab={detailsTab}
                onTab={setDetailsTab}
                questions={
                  shownResults.length ? (
                    <Results results={shownResults} corpora={bundle.reference} selected={selected} onSelect={setSelected} pending={running ? Math.max(0, progress.total - live.length) : 0} />
                  ) : (
                    <p className="py-16 text-center text-[19px] text-slate-500">Run the 46 questions first, then every answer shows up here next to the law it cites.</p>
                  )
                }
                compare={<Compare runs={allRuns} active={activeRunId ?? undefined} onPick={(id) => !running && (setActiveRunId(id), setSelected(null))} />}
                source={
                  <RunPanel
                    source={source}
                    onSource={pickSource}
                    onRun={runFromDetails}
                    onFile={onFile}
                    running={running}
                    hasRecorded={(s) => !!bundle.runs[s]}
                    uploadErrors={uploadErrors}
                    uploaded={uploaded}
                  />
                }
                method={<Method corpora={bundle.reference} />}
              />
            </>
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-[1100px] px-8 py-8 text-[15px] leading-relaxed text-slate-500">
            Independent, unofficial demo built from public information. Not affiliated with or endorsed by Reversa; uses no Reversa code, data or login. Legal texts © European Union,
            from EUR-Lex / the Publications Office. Not legal advice. MIT licensed.
          </div>
        </footer>
      </div>
    </TooltipProvider>
  )
}
