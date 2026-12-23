/*
 * Adapted from React Bits "Magnet" (https://reactbits.dev/animations/magnet)
 * Copyright (c) 2026 David Haz. MIT + Commons Clause, see ./LICENSE.md
 *
 * Changes: the hand-rolled spring is replaced by GSAP quickTo so it shares the
 * app's motion engine; the multi-magnet arbitration and tilt/scale options are
 * removed. Disabled on touch devices and under prefers-reduced-motion.
 */
import { useRef, type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { canHover, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'

interface MagnetProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  /** Distance in px around the element where the pull starts */
  padding?: number
  /** Higher = weaker pull (pointer offset is divided by this) */
  strength?: number
  /** Largest displacement in px */
  maxOffset?: number
  disabled?: boolean
  innerClassName?: string
}

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value))

export function Magnet({
  children,
  padding = 56,
  strength = 4,
  maxOffset = 10,
  disabled = false,
  className,
  innerClassName,
  ...rest
}: MagnetProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const wrap = wrapRef.current
      const inner = innerRef.current
      if (disabled || !wrap || !inner || prefersReducedMotion() || !canHover()) return undefined
      const xTo = gsap.quickTo(inner, 'x', { duration: 0.55, ease: 'power3.out' })
      const yTo = gsap.quickTo(inner, 'y', { duration: 0.55, ease: 'power3.out' })
      let active = false

      const onMove = (event: PointerEvent) => {
        if (event.pointerType === 'touch') return
        const r = wrap.getBoundingClientRect()
        const dx = event.clientX - (r.left + r.width / 2)
        const dy = event.clientY - (r.top + r.height / 2)
        const near = Math.abs(dx) < r.width / 2 + padding && Math.abs(dy) < r.height / 2 + padding
        if (near) {
          active = true
          xTo(clamp(dx / strength, maxOffset))
          yTo(clamp(dy / strength, maxOffset))
        } else if (active) {
          active = false
          xTo(0)
          yTo(0)
        }
      }
      window.addEventListener('pointermove', onMove, { passive: true })
      return () => window.removeEventListener('pointermove', onMove)
    },
    { dependencies: [disabled, padding, strength, maxOffset] }
  )

  return (
    <div ref={wrapRef} className={cn('inline-block', className)} {...rest}>
      <div ref={innerRef} className={innerClassName}>
        {children}
      </div>
    </div>
  )
}
