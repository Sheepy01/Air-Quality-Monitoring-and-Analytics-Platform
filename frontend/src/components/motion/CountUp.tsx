import { useState } from 'react'
import { gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'

const NUMBER = /^(-?)(\d[\d,]*(?:\.\d+)?)(.*)$/

/** How to count up to `text`, or null when it is not a countable figure */
function plan(text: string) {
  const m = NUMBER.exec(text)
  if (!m) return null
  const [, sign, digits, suffix] = m
  const target = Number(digits.replace(/,/g, ''))
  if (!Number.isFinite(target) || target === 0) return null
  const decimals = digits.split('.')[1]?.length ?? 0
  const grouping = digits.includes(',')
  const format = (v: number) =>
    sign + v.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: grouping }) + suffix
  return { target, format }
}

/**
 * Counts a formatted figure ("1,234", "42.5%", "182") up from zero the first
 * time it is shown. Later changes (filters) swap the text instantly, so data
 * updates never replay the animation. The final text is always the exact
 * string passed in; only the in-between frames are generated, and once the
 * count settles the figure is plain text again (copyable, read once).
 */
export function CountUp({ text, duration = 1.1 }: { text: string; duration?: number }) {
  // Start at zero when a count will run, so the final figure never flashes first
  const [frame, setFrame] = useState<{ for: string; value: string } | null>(() => {
    if (prefersReducedMotion()) return null
    const p = plan(text)
    return p ? { for: text, value: p.format(0) } : null
  })

  // Runs once per mount: dependencies are intentionally empty
  useGSAP(() => {
    const p = plan(text)
    if (!p || prefersReducedMotion()) return
    const counter = { v: 0 }
    gsap.to(counter, {
      v: p.target,
      duration,
      ease: 'power2.out',
      onUpdate: () => setFrame({ for: text, value: p.format(counter.v) }),
      onComplete: () => setFrame(null),
    })
  }, [])

  if (!frame || frame.for !== text) return <>{text}</>
  return (
    <>
      <span aria-hidden>{frame.value}</span>
      <span className="sr-only">{text}</span>
    </>
  )
}
