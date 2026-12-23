/*
 * Adapted from React Bits "SpotlightCard" (https://reactbits.dev/components/spotlight-card)
 * Copyright (c) 2026 David Haz. MIT + Commons Clause, see ./LICENSE.md
 *
 * Changes: listeners are scoped to the card (no window-wide tracking), colours
 * come from theme CSS variables (--spotlight / --spotlight-edge) so light and
 * dark switch without re-rendering, proximity/ambient/grain/flare modes are
 * removed, and the card surface itself is left to the caller's classes.
 * Keyboard focus moves the light to the focused control.
 */
import { useEffect, useRef, type HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
import { canHover, prefersReducedMotion } from '@/lib/motion'

type SpotlightCardProps = HTMLAttributes<HTMLDivElement> & {
  /** Radius of the light in px */
  size?: number
  /** 0–1, how soft the light's edge is */
  softness?: number
  /** Element to render; defaults to div */
  as?: 'div' | 'section' | 'article' | 'li'
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** Smooth radial falloff as a list of colour stops (from React Bits) */
const falloff = (color: string, softness: number) => {
  const soft = clamp(softness, 0, 1)
  const core = (1 - soft) ** 1.5 * 0.85
  const stop = (alpha: number, at: number) =>
    `color-mix(in srgb, ${color} ${(alpha * 100).toFixed(2)}%, transparent) ${(at * 100).toFixed(2)}%`
  const list = [stop(1, 0)]
  for (let i = 0; i <= 10; i++) {
    const t = core + ((1 - core) * i) / 10
    const g = (t - core) / (1 - core)
    const smooth = 1 - g * g * (3 - 2 * g)
    const glow = Math.exp(-4.6 * g * g) * (1 - g ** 6)
    list.push(stop(smooth + (glow - smooth) * soft, t))
  }
  return list.join(', ')
}

const FILL = falloff('var(--spotlight)', 0.75)
const RIM = falloff('var(--spotlight-edge)', 1)
const RING_MASK =
  '[-webkit-mask:linear-gradient(#000_0_0)_content-box,linear-gradient(#000_0_0)] [-webkit-mask-composite:xor] [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]'

export function SpotlightCard({ children, className, size = 280, softness = 0.75, as = 'div', ...rest }: SpotlightCardProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const lightRef = useRef<HTMLSpanElement>(null)
  const edgeRef = useRef<HTMLSpanElement>(null)
  const fill = softness === 0.75 ? FILL : falloff('var(--spotlight)', softness)

  useEffect(() => {
    const root = rootRef.current
    const light = lightRef.current
    const edge = edgeRef.current
    if (!root || !light || !edge || !canHover()) return undefined

    const reduce = prefersReducedMotion()
    const state = { x: 0, y: 0, presence: 0 }
    const pointer = { x: 0, y: 0, active: false }
    let focus: Element | null = null
    let raf = 0
    let last = 0

    const paint = () => {
      light.style.background = `radial-gradient(circle ${size}px at ${state.x.toFixed(1)}px ${state.y.toFixed(1)}px, ${fill})`
      edge.style.background = `radial-gradient(circle ${(size * 0.6).toFixed(1)}px at ${state.x.toFixed(1)}px ${state.y.toFixed(1)}px, ${RIM})`
      light.style.opacity = String(state.presence)
      edge.style.opacity = String(state.presence)
    }

    const tick = (now: number) => {
      raf = 0
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      const rect = root.getBoundingClientRect()
      let tx = state.x
      let ty = state.y
      let target = 0
      if (focus && root.contains(focus)) {
        const box = focus.getBoundingClientRect()
        tx = box.left + box.width / 2 - rect.left
        ty = box.top + box.height / 2 - rect.top
        target = 1
      } else if (pointer.active) {
        tx = pointer.x - rect.left
        ty = pointer.y - rect.top
        target = 1
      }
      if (state.presence < 0.02 && target > 0) {
        state.x = tx
        state.y = ty
      }
      const follow = reduce ? 1 : 1 - Math.exp(-dt / 0.08)
      state.x += (tx - state.x) * follow
      state.y += (ty - state.y) * follow
      const fade = reduce ? 1 : 1 - Math.exp(-dt / (target > state.presence ? 0.1 : 0.3))
      state.presence += (target - state.presence) * fade
      if (Math.abs(target - state.presence) < 0.002) state.presence = target
      paint()
      const moving = Math.abs(tx - state.x) > 0.1 || Math.abs(ty - state.y) > 0.1
      if (moving || state.presence !== target) raf = requestAnimationFrame(tick)
    }

    const wake = () => {
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.active = true
      wake()
    }
    const onLeave = () => {
      pointer.active = false
      wake()
    }
    const onFocusIn = (event: FocusEvent) => {
      if (!(event.target instanceof Element) || !event.target.matches(':focus-visible')) return
      focus = event.target
      wake()
    }
    const onFocusOut = (event: FocusEvent) => {
      if (root.contains(event.relatedTarget as Node | null)) return
      focus = null
      wake()
    }

    root.addEventListener('pointermove', onMove)
    root.addEventListener('pointerleave', onLeave)
    root.addEventListener('focusin', onFocusIn)
    root.addEventListener('focusout', onFocusOut)
    return () => {
      cancelAnimationFrame(raf)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerleave', onLeave)
      root.removeEventListener('focusin', onFocusIn)
      root.removeEventListener('focusout', onFocusOut)
    }
  }, [size, fill])

  const Component = as as 'div'
  return (
    <Component ref={rootRef} className={cn('relative isolate', className)} {...rest}>
      <span ref={lightRef} className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] opacity-0" aria-hidden="true" />
      {children}
      <span
        ref={edgeRef}
        className={cn('pointer-events-none absolute inset-0 z-[1] rounded-[inherit] p-px opacity-0', RING_MASK)}
        aria-hidden="true"
      />
    </Component>
  )
}
