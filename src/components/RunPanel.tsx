import { AnimatePresence, motion } from 'motion/react'
import { Cpu, FileUp, History, LoaderCircle, Play, PlugZap, RotateCcw, Upload } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export type SourceId = 'baseline-current' | 'baseline-stale-2024' | 'mcp-local' | 'upload'

export const SOURCES: { id: SourceId; title: string; sub: string; icon: typeof Cpu }[] = [
  { id: 'baseline-current', title: 'Baseline RAG', sub: 'BM25 over current EUR-Lex text', icon: Cpu },
  { id: 'baseline-stale-2024', title: 'Baseline RAG, stale index', sub: 'Same RAG, AI Act text of Jul 2024', icon: History },
  { id: 'mcp-local', title: 'Any MCP server', sub: 'Recorded via CLI (stdio / HTTP)', icon: PlugZap },
  { id: 'upload', title: 'Upload JSONL', sub: 'Answers from any tool', icon: FileUp },
]

interface Props {
  source: SourceId
  onSource: (s: SourceId) => void
  onRun: () => void
  onFile: (name: string, text: string) => void
  running: boolean
  progress: { done: number; total: number; current?: string }
  hasRecorded: (s: SourceId) => boolean
  uploadErrors: string[]
}

export function RunPanel({ source, onSource, onRun, onFile, running, progress, hasRecorded, uploadErrors }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)

  const readFile = (f: File | undefined) => {
    if (!f) return
    f.text().then((t) => onFile(f.name, t))
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    readFile(e.dataTransfer.files?.[0])
  }
  const pctDone = progress.total ? (progress.done / progress.total) * 100 : 0
  const recordedMissing = source === 'mcp-local' && !hasRecorded('mcp-local')

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">Choose an answer source</h2>
          <p className="text-[12.5px] text-slate-500">The scorer doesn’t care where answers come from. It only checks them against the law.</p>
        </div>
        {source !== 'upload' && (
          <Button variant="accent" size="lg" onClick={onRun} disabled={running || recordedMissing}>
            {running ? <LoaderCircle className="animate-spin" /> : progress.done ? <RotateCcw /> : <Play />}
            {running ? 'Scoring…' : progress.done ? 'Run again' : 'Run 46 questions'}
          </Button>
        )}
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {SOURCES.map((s) => {
          const Icon = s.icon
          const active = s.id === source
          return (
            <button
              key={s.id}
              onClick={() => !running && onSource(s.id)}
              className={cn(
                'group relative flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition-all',
                active ? 'border-emerald-500/60 bg-emerald-50/40 ring-4 ring-emerald-500/10' : 'border-slate-200 bg-white hover:border-slate-300',
                running && !active && 'opacity-50',
              )}
            >
              <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg', active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500')}>
                <Icon className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-medium text-slate-900">{s.title}</span>
                <span className="block text-[12px] text-slate-500">{s.sub}</span>
              </span>
            </button>
          )
        })}
      </div>

      <AnimatePresence mode="wait">
        {source === 'upload' && (
          <motion.div key="upload" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div
              onDragOver={(e) => (e.preventDefault(), setDrag(true))}
              onDragLeave={() => setDrag(false)}
              onDrop={onDrop}
              onClick={() => fileRef.current?.click()}
              className={cn(
                'mt-4 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-6 py-7 text-center transition-colors',
                drag ? 'border-emerald-400 bg-emerald-50/50' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60',
              )}
            >
              <Upload className="size-5 text-slate-400" />
              <div className="text-[13.5px] font-medium">Drop a .jsonl file of answers, or click to choose</div>
              <div className="max-w-xl font-mono text-[11.5px] text-slate-500">{'{"id":"AIA-02","answer":"…","citations":["Article 113(3)(c) AI Act"]}'}, one per line. Citations and quotes can also just sit in the answer text.</div>
              <input ref={fileRef} type="file" accept=".jsonl,.json,.txt" className="hidden" onChange={(e) => readFile(e.target.files?.[0])} />
            </div>
            <div className="mt-2 flex items-center justify-between text-[12px] text-slate-500">
              <span>Scored entirely in your browser. Nothing is uploaded anywhere.</span>
              <a className="font-medium text-emerald-700 hover:underline" href={`${import.meta.env.BASE_URL}runs/sample-jsonl.answers.jsonl`} download="answers.sample.jsonl" onClick={(e) => e.stopPropagation()}>
                Download a sample file
              </a>
            </div>
            {uploadErrors.length > 0 && (
              <div className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[12px] text-red-700">
                {uploadErrors.slice(0, 4).map((e) => (
                  <div key={e}>{e}</div>
                ))}
              </div>
            )}
          </motion.div>
        )}
        {source === 'mcp-local' && (
          <motion.div key="mcp" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-4 rounded-xl bg-slate-950 p-4 font-mono text-[12px] leading-relaxed text-slate-300">
              <div className="text-slate-500"># point it at any MCP server you control; your own login, your own token</div>
              <div>
                <span className="text-emerald-400">$</span> npm run eval -- --source mcp --mcp examples/mcp.local.json
              </div>
              <div className="text-slate-500"># HTTP: {'{ "transport": "http", "url": "https://…/mcp", "headers": { "Authorization": "Bearer ${MCP_TOKEN}" } }'}</div>
            </div>
            <p className="mt-2 text-[12px] text-slate-500">
              {recordedMissing ? 'No recorded MCP run yet. Run the command above, then reload.' : 'Replays the run recorded by the command above: the local MCP server answered in prose, and the adapter pulled the citations and quotes out of the text.'}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {(running || progress.done > 0) && source !== 'upload' && (
        <div className="mt-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <motion.div className="h-full rounded-full bg-emerald-500" animate={{ width: `${pctDone}%` }} transition={{ ease: 'easeOut', duration: 0.2 }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[11.5px] text-slate-500 tabular-nums">
            <span className="truncate pr-4">{running ? `Asking: ${progress.current ?? ''}` : 'Done: retrieved, answered and scored against EUR-Lex'}</span>
            <span>
              {progress.done}/{progress.total}
            </span>
          </div>
        </div>
      )}
    </Card>
  )
}
