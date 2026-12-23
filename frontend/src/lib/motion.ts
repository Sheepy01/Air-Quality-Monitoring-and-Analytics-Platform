/**
 * Motion system. GSAP is the single animation engine; every component imports
 * it from here so plugins are registered once and timings stay consistent.
 *
 * Rules the app follows:
 * - Entrances run once per mount (page load / route change), never on data updates.
 * - Every tween is created inside useGSAP (or a gsap.context) so it is reverted on unmount.
 * - prefers-reduced-motion: entrances are skipped, hover physics disabled.
 */
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { Flip } from 'gsap/Flip'
import { useGSAP } from '@gsap/react'
import type { RefObject } from 'react'

gsap.registerPlugin(ScrollTrigger, SplitText, Flip, useGSAP)
gsap.defaults({ ease: 'power3.out', duration: 0.6 })

/** Durations in seconds; CSS mirrors in index.css (--dur-*) */
export const DUR = {
  fast: 0.16,
  base: 0.24,
  slow: 0.42,
  enter: 0.7,
} as const

export const EASE = {
  out: 'power3.out',
  outSoft: 'power2.out',
  inOut: 'power2.inOut',
  expo: 'expo.out',
  spring: 'back.out(1.6)',
} as const

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** True on devices with a precise pointer that can hover (mouse/trackpad) */
export function canHover(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

// --------------------------------------------------------------- refresh on layout shifts

/*
 * Analytics pages change height as data arrives (skeletons -> charts), which
 * leaves ScrollTrigger start positions stale. One shared observer on <body>
 * refreshes them, debounced.
 */
let bodyObserver: ResizeObserver | null = null
let refreshTimer: number | undefined
let lastHeight = 0

function ensureLayoutObserver() {
  if (bodyObserver || typeof ResizeObserver === 'undefined') return
  bodyObserver = new ResizeObserver(() => {
    const h = document.body.scrollHeight
    if (Math.abs(h - lastHeight) < 2) return
    lastHeight = h
    window.clearTimeout(refreshTimer)
    refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 160)
  })
  bodyObserver.observe(document.body)
}

// --------------------------------------------------------------- reveal

interface RevealOptions {
  /** Selector for the elements to reveal, searched inside the scope */
  selector?: string
  /** Vertical travel in px */
  y?: number
  stagger?: number
  /** Delay before the first element that is already on screen at mount */
  delay?: number
}

/**
 * Fades/lifts every `[data-reveal]` element inside `scope` as it scrolls into
 * view, once. Elements already in the viewport on mount animate immediately as
 * one staggered group, so nothing above the fold waits for scrolling.
 */
export function useReveal(scope: RefObject<HTMLElement | null>, options: RevealOptions = {}) {
  const { selector = '[data-reveal]', y = 18, stagger = 0.06, delay = 0 } = options
  useGSAP(
    () => {
      if (prefersReducedMotion() || !scope.current) return
      ensureLayoutObserver()
      const els = gsap.utils.toArray<HTMLElement>(selector, scope.current)
      if (!els.length) return
      gsap.set(els, { autoAlpha: 0, y })
      ScrollTrigger.batch(els, {
        start: 'top 94%',
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, {
            autoAlpha: 1,
            y: 0,
            duration: DUR.enter,
            ease: EASE.out,
            stagger,
            delay,
            overwrite: true,
            clearProps: 'transform,opacity,visibility',
          }),
      })
    },
    { scope }
  )
}

export { gsap, ScrollTrigger, SplitText, Flip, useGSAP }
