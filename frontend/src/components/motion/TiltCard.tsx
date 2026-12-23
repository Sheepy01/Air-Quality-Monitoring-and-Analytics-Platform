import { useRef, type HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
import { canHover, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'

interface TiltCardProps extends HTMLAttributes<HTMLDivElement> {
  /** Largest rotation in degrees; kept small so values stay readable */
  max?: number
  /** Hover elevation toward the viewer, in px */
  lift?: number
  /** Pointer-following light */
  glare?: boolean
}

/**
 * CSS-3D card: perspective tilt toward the pointer, a soft light that follows
 * it, and a small lift on hover. GSAP quickTo eases the values; the transform
 * itself lives in CSS (.tilt-card) and reads the custom properties set here.
 * Flat on touch devices and under prefers-reduced-motion.
 */
export function TiltCard({ max = 4, lift = 6, glare = true, className, children, ...rest }: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const el = ref.current
      if (!el || prefersReducedMotion() || !canHover()) return undefined
      const s = { rx: 0, ry: 0, gx: 50, gy: 0, lift: 0 }
      const write = () => {
        el.style.setProperty('--rx', `${s.rx.toFixed(2)}deg`)
        el.style.setProperty('--ry', `${s.ry.toFixed(2)}deg`)
        el.style.setProperty('--gx', `${s.gx.toFixed(1)}%`)
        el.style.setProperty('--gy', `${s.gy.toFixed(1)}%`)
        el.style.setProperty('--lift', `${s.lift.toFixed(1)}px`)
      }
      const tilt = { duration: 0.6, ease: 'power3.out', onUpdate: write }
      const light = { duration: 0.35, ease: 'power2.out', onUpdate: write }
      const to = {
        rx: gsap.quickTo(s, 'rx', tilt),
        ry: gsap.quickTo(s, 'ry', tilt),
        lift: gsap.quickTo(s, 'lift', tilt),
        gx: gsap.quickTo(s, 'gx', light),
        gy: gsap.quickTo(s, 'gy', light),
      }

      const onEnter = (event: PointerEvent) => {
        if (event.pointerType === 'touch') return
        el.dataset.active = 'true'
        to.lift(lift)
      }
      const onMove = (event: PointerEvent) => {
        if (event.pointerType === 'touch') return
        const r = el.getBoundingClientRect()
        const px = Math.min(1, Math.max(0, (event.clientX - r.left) / r.width))
        const py = Math.min(1, Math.max(0, (event.clientY - r.top) / r.height))
        to.rx((0.5 - py) * 2 * max)
        to.ry((px - 0.5) * 2 * max)
        to.gx(px * 100)
        to.gy(py * 100)
      }
      const onLeave = () => {
        el.dataset.active = 'false'
        to.rx(0)
        to.ry(0)
        to.lift(0)
      }

      el.addEventListener('pointerenter', onEnter)
      el.addEventListener('pointermove', onMove)
      el.addEventListener('pointerleave', onLeave)
      return () => {
        el.removeEventListener('pointerenter', onEnter)
        el.removeEventListener('pointermove', onMove)
        el.removeEventListener('pointerleave', onLeave)
        for (const p of ['--rx', '--ry', '--gx', '--gy', '--lift']) el.style.removeProperty(p)
      }
    },
    { scope: ref, dependencies: [max, lift] }
  )

  return (
    <div ref={ref} className={cn('tilt-card', className)} {...rest}>
      {glare && <span className="tilt-glare" aria-hidden />}
      {children}
    </div>
  )
}
