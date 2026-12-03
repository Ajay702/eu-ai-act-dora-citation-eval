import { ArrowDown, Info } from 'lucide-react'
import { Section } from './Section'

const CLAIMS = [
  { text: 'Every answer links to the supporting law', url: 'https://reversa.ai/en/news/re-versing-reversa' },
  { text: '99.97% relevant regulation detected', url: 'https://reversa.ai' },
  { text: '~90% time saved', url: 'https://reversa.ai/en/news/re-versing-reversa' },
]

export function Problem() {
  return (
    <Section id="problem">
      <h1 className="max-w-[980px] text-[68px] leading-[1.04] font-semibold tracking-tight text-balance text-ink">Does the cited article actually say that?</h1>
      <p className="mt-8 max-w-[860px] text-[26px] leading-snug text-slate-600">
        Legal AI tools promise a source for every answer, but nobody publishes how often that source really backs the answer up.
      </p>

      <div className="mt-14">
        <div className="text-[17px] font-medium text-slate-500">What Reversa says publicly</div>
        <ul className="mt-4 flex flex-wrap gap-4">
          {CLAIMS.map((c) => (
            <li key={c.text}>
              <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex items-center rounded-full border border-slate-200 bg-white px-6 py-3 text-[21px] text-slate-800 shadow-sm transition-colors hover:border-slate-300">
                “{c.text}”
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-[19px] text-slate-500">No method is published for any of them. This page checks the first one.</p>
      </div>

      <div className="mt-16 flex flex-wrap items-center justify-between gap-6">
        <p className="inline-flex items-center gap-2.5 rounded-xl bg-slate-100 px-4 py-2.5 text-[16px] text-slate-600">
          <Info className="size-5 shrink-0 text-slate-400" />
          Unofficial demo · built from public information · answers come from a stand-in RAG, not Reversa
        </p>
        <a href="#run" className="inline-flex items-center gap-2 text-[18px] font-medium text-slate-500 hover:text-ink">
          Run the check <ArrowDown className="size-5" />
        </a>
      </div>
    </Section>
  )
}
