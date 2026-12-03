import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const badgeVariants = cva('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset [&_svg]:size-3', {
  variants: {
    tone: {
      pass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
      fail: 'bg-red-50 text-red-700 ring-red-600/15',
      na: 'bg-slate-50 text-slate-500 ring-slate-500/15',
      neutral: 'bg-white text-slate-600 ring-slate-200',
      amber: 'bg-amber-50 text-amber-800 ring-amber-600/20',
      indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-600/15',
    },
  },
  defaultVariants: { tone: 'neutral' },
})

export function Badge({ className, tone, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}
