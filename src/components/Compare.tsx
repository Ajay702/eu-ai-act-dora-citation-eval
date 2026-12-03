import { FileText } from 'lucide-react'
import type { RunResult } from '../../core/types.ts'
import { Card } from '@/components/ui/card'
import { cn, pct } from '@/lib/utils'

const cell = (v: number | null) =>
  cn('tabular-nums font-semibold', v === null ? 'text-slate-400' : v >= 0.85 ? 'text-emerald-700' : v >= 0.6 ? 'text-amber-700' : 'text-red-700')

export function Compare({ runs, active, onPick }: { runs: RunResult[]; active?: string; onPick: (id: string) => void }) {
  if (!runs.length) return null
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold">Same questions, different sources</h2>
          <p className="text-[12.5px] text-slate-500">An index that wasn’t refreshed after the Digital Omnibus still looks fine on citations. Date correctness is where it breaks.</p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[11px] tracking-wider text-slate-400 uppercase">
              <th className="px-5 py-2.5 font-semibold">Answer source</th>
              <th className="px-3 py-2.5 font-semibold">n</th>
              <th className="px-3 py-2.5 font-semibold">Citation support</th>
              <th className="px-3 py-2.5 font-semibold">Abstention</th>
              <th className="px-3 py-2.5 font-semibold">Dates</th>
              <th className="px-5 py-2.5 text-right font-semibold">Static report</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.meta.id} onClick={() => onPick(r.meta.id)} className={cn('cursor-pointer border-t border-slate-100 transition-colors hover:bg-slate-50', active === r.meta.id && 'bg-emerald-50/50')}>
                <td className="px-5 py-3">
                  <div className="font-medium text-slate-800">{r.meta.label}</div>
                  <div className="max-w-md truncate text-[11.5px] text-slate-500">{r.meta.description}</div>
                </td>
                <td className="px-3 py-3 text-slate-500 tabular-nums">{r.results.length}</td>
                <td className={cn('px-3 py-3', cell(r.summary.support.rate))}>{pct(r.summary.support.rate)}</td>
                <td className={cn('px-3 py-3', cell(r.summary.abstention.rate))}>{pct(r.summary.abstention.rate)}</td>
                <td className={cn('px-3 py-3', cell(r.summary.date.rate))}>{pct(r.summary.date.rate)}</td>
                <td className="px-5 py-3 text-right">
                  {r.meta.id !== 'upload' && (
                    <a
                      onClick={(e) => e.stopPropagation()}
                      href={`${import.meta.env.BASE_URL}reports/${r.meta.id}.html`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[12.5px] font-medium text-emerald-700 hover:underline"
                    >
                      <FileText className="size-3.5" /> HTML
                    </a>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
