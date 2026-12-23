/*
 * Adapted from React Bits "SplitText" (https://reactbits.dev/text-animations/split-text)
 * Copyright (c) 2026 David Haz. MIT + Commons Clause, see ./LICENSE.md
 *
 * Changes: trimmed to the masked "rise" effect used by this app, plays once per
 * mount (load or first scroll into view), waits for web fonts so lines split at
 * their final widths, and is skipped entirely under prefers-reduced-motion.
 */
import { useRef, type CSSProperties, type ElementType } from 'react'
import { EASE, SplitText as GSAPSplitText, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'

type Tag = 'h1' | 'h2' | 'h3' | 'p' | 'span'
type SplitKind = 'lines' | 'words' | 'chars'

interface SplitTextProps {
  text: string
  tag?: Tag
  className?: string
  style?: CSSProperties
  /** Unit that animates; each one rises out of its own mask */
  splitType?: SplitKind
  /** Seconds before the first unit moves */
  delay?: number
  duration?: number
  stagger?: number
  trigger?: 'load' | 'view'
  id?: string
}

export function SplitText({
  text,
  tag = 'p',
  className,
  style,
  splitType = 'words',
  delay = 0,
  duration = 0.9,
  stagger = 0.045,
  trigger = 'load',
  id,
}: SplitTextProps) {
  const ref = useRef<HTMLElement>(null)

  useGSAP(
    (_context, contextSafe) => {
      const el = ref.current
      if (!el || prefersReducedMotion()) return
      gsap.set(el, { autoAlpha: 0 })

      const run = contextSafe!(() => {
        if (!el.isConnected) return
        gsap.set(el, { autoAlpha: 1 })
        GSAPSplitText.create(el, {
          type: splitType === 'chars' ? 'words, chars' : splitType,
          mask: splitType,
          autoSplit: splitType === 'lines',
          aria: 'auto',
          onSplit(self) {
            const targets = splitType === 'chars' ? self.chars : splitType === 'lines' ? self.lines : self.words
            return gsap.from(targets, {
              yPercent: 110,
              duration,
              ease: EASE.expo,
              stagger,
              delay,
              scrollTrigger: trigger === 'view' ? { trigger: el, start: 'top 90%', once: true } : undefined,
            })
          },
        })
      })

      if (document.fonts && document.fonts.status !== 'loaded') void document.fonts.ready.then(run)
      else run()
    },
    { dependencies: [text], scope: ref, revertOnUpdate: true }
  )

  const Component = tag as ElementType
  return (
    <Component ref={ref} id={id} className={className} style={style}>
      {text}
    </Component>
  )
}
