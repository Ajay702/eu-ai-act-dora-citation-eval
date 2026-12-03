import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** One idea per screen: a full-height band with centred, max-1100px content that fades in on enter. */
export function Section({ id, step, title, aside, children, className, tint }: { id: string; step?: string; title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string; tint?: boolean }) {
  return (
    <section id={id} aria-label={typeof title === 'string' ? title : id} className={cn('flex min-h-screen scroll-mt-0 items-center pt-[72px] pb-8', tint && 'bg-slate-50/70', className)}>
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto w-full max-w-[1100px] px-8"
      >
        {step && <div className="mb-5 text-[17px] font-semibold tracking-wide text-accent uppercase">{step}</div>}
        {title && (
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="text-[52px] leading-[1.08] font-semibold tracking-tight text-balance text-ink">{title}</h2>
            {aside}
          </div>
        )}
        {children}
      </motion.div>
    </section>
  )
}
