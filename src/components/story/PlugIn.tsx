import { Check, Copy, FileText, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Section } from './Section'

const CMD = 'MCP_TOKEN=… npm run eval -- --source mcp --mcp my-mcp.json'

export function PlugIn({ onDetails }: { onDetails: () => void }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard?.writeText(CMD.replace('…', '$YOUR_TOKEN')).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)), () => {})
  }
  return (
    <Section id="plug-in" step="Step 5" title="Point it at your own tool. One command.">
      <p className="mt-6 max-w-[860px] text-[23px] leading-snug text-slate-600">
        Any MCP server works. Your server, your login, your token. You get the same three numbers and a report you can publish.
      </p>

      <div className="mt-12 flex items-center gap-4 rounded-2xl bg-slate-900 py-6 pr-5 pl-8">
        <code className="flex-1 overflow-x-auto font-mono text-[22px] whitespace-nowrap text-slate-100">
          <span className="text-slate-500">$ </span>
          {CMD}
        </code>
        <button onClick={copy} aria-label="Copy command" className="flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white">
          {copied ? <Check className="size-6" /> : <Copy className="size-6" />}
        </button>
      </div>
      <p className="mt-4 text-[17px] text-slate-500">Or score answers exported from anywhere: one JSON line per answer. Works offline, no keys needed.</p>

      <div className="mt-14 flex flex-wrap items-center gap-4">
        <Button variant="accent" size="lg" asChild>
          <a href={`${import.meta.env.BASE_URL}reports/baseline-current.html`} target="_blank" rel="noreferrer">
            <FileText /> Open the HTML report
          </a>
        </Button>
        <Button variant="outline" size="lg" onClick={onDetails}>
          <SlidersHorizontal /> Details
        </Button>
      </div>
      <p className="mt-4 text-[17px] text-slate-500">Details has every question, run comparisons, uploading your own answers, and how scoring works.</p>
    </Section>
  )
}
