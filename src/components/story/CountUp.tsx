import { animate, useInView } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

/** Counts up to a percentage once it scrolls into view (or whenever the value changes while visible). */
export function CountUp({ value, className }: { value: number | null; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: false, amount: 0.5 })
  const [shown, setShown] = useState(0)
  const last = useRef(0)
  useEffect(() => {
    if (value === null || !inView) return
    const target = Math.round(value * 100)
    const ctl = animate(last.current, target, { duration: 1.1, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(Math.round(v)) })
    last.current = target
    return () => ctl.stop()
  }, [value, inView])
  return (
    <span ref={ref} className={className}>
      {value === null ? '–' : `${shown}%`}
    </span>
  )
}
