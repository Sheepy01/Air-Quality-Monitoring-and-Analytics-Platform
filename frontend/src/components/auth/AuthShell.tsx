import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check } from 'lucide-react'
import { BrandMark } from '@/components/layout/BrandMark'
import { SplitText } from '@/components/reactbits/SplitText'
import { useAnalytics } from '@/lib/analytics/useAnalytics'
import type { Meta } from '@/lib/analytics/types'
import { fmtDate, fmtInt } from '@/lib/analytics/format'
import { EASE, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'

const NO_QUERY = {}

interface AuthShellProps {
  eyebrow: string
  heading: string
  intro: ReactNode
  /** What an account opens: plain statements of features that exist */
  points?: string[]
  children: ReactNode
}

/** Shared frame for sign-in and registration: brand bar, context column, form card */
export function AuthShell({ eyebrow, heading, intro, points, children }: AuthShellProps) {
  const root = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      gsap
        .timeline({ defaults: { ease: EASE.out } })
        .from('[data-auth-card]', { autoAlpha: 0, y: 24, duration: 0.9, ease: EASE.expo, clearProps: 'transform,opacity,visibility' }, 0.1)
        .from('[data-auth-fade]', { autoAlpha: 0, y: 14, duration: 0.7, stagger: 0.08, clearProps: 'transform,opacity,visibility' }, 0.25)
    },
    { scope: root }
  )

  return (
    <div ref={root} className="relative flex min-h-screen flex-col overflow-hidden bg-background">
      {/* Canopy light: the same soft top-left glow as the workspace */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(56rem_30rem_at_12%_-8%,rgb(43_138_100/0.10),transparent_70%),radial-gradient(44rem_30rem_at_105%_108%,rgb(142_220_187/0.16),transparent_70%)] dark:bg-[radial-gradient(56rem_30rem_at_12%_-8%,rgb(124_195_162/0.08),transparent_70%),radial-gradient(44rem_30rem_at_105%_108%,rgb(43_138_100/0.10),transparent_70%)]"
      />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" className="group flex items-center gap-2.5 rounded-lg">
          <BrandMark className="h-8 w-8" />
          <span className="font-display text-[19px] tracking-[-0.01em] text-neutral-900 dark:text-neutral-50">Bihar Air Quality</span>
        </Link>
        <Link
          to="/"
          className="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-neutral-500 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
        >
          <ArrowLeft className="h-4 w-4 transition-transform duration-base ease-out group-hover:-translate-x-0.5" aria-hidden />
          Home
        </Link>
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 pb-16 pt-2 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-20">
        <section className="hidden lg:block">
          <p data-auth-fade className="eyebrow">{eyebrow}</p>
          <SplitText
            tag="h1"
            text={heading}
            splitType="words"
            stagger={0.05}
            duration={0.85}
            className="mt-3 max-w-xl font-display text-[46px] font-medium leading-[1.06] tracking-[-0.02em] text-neutral-900 dark:text-neutral-50"
          />
          <p data-auth-fade className="mt-5 max-w-md text-[15.5px] leading-relaxed text-neutral-600 dark:text-neutral-300">
            {intro}
          </p>
          {points && points.length > 0 && (
            <ul data-auth-fade className="mt-6 space-y-2.5">
              {points.map((p) => (
                <li key={p} className="flex items-start gap-2.5 text-[14.5px] text-neutral-700 dark:text-neutral-300">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md bg-forest-50 text-forest-700 ring-1 ring-inset ring-forest-100 dark:bg-forest-900/40 dark:text-forest-300 dark:ring-forest-800/50">
                    <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          )}
          <Coverage />
        </section>

        <div data-auth-card className="mx-auto w-full max-w-[440px]">
          {children}
        </div>
      </main>
    </div>
  )
}

/** What the record covers, read from the data itself; hidden if it cannot be loaded */
function Coverage() {
  const meta = useAnalytics<Meta>('meta', NO_QUERY)
  if (meta.error) return null
  const m = meta.data
  const bihar = m?.states.find((s) => s.name === 'Bihar')
  const hasOther = m?.states.some((s) => s.name !== 'Bihar') ?? false
  const items = [
    { label: 'Monitoring stations', value: m ? fmtInt(m.totals.stations) : undefined },
    { label: 'Bihar districts', value: bihar ? fmtInt(bihar.districts.length) : undefined },
    { label: 'Pollutants', value: m ? fmtInt(m.metrics.filter((x) => x.key !== 'aqi').length) : undefined },
    { label: 'Years of daily data', value: m ? fmtInt(m.years.length) : undefined },
  ]

  return (
    <div data-auth-fade className="mt-10 max-w-lg border-t border-neutral-200 pt-6 dark:border-white/[0.07]">
      <dl className="grid grid-cols-4 gap-5">
        {items.map((it) => (
          <div key={it.label} className="min-w-0">
            <dt className="text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">{it.label}</dt>
            <dd className="mt-1.5 font-display text-[30px] leading-none tabular-nums text-neutral-900 dark:text-neutral-50">
              {it.value ?? <span className="aq-sheen block h-[30px] w-10 rounded-md bg-neutral-200/70 dark:bg-neutral-800" aria-label="Loading" />}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-[12.5px] leading-relaxed text-neutral-500 dark:text-neutral-400">
        {m
          ? `Daily means from CPCB continuous monitoring stations, ${fmtDate(m.date_range.min)} – ${fmtDate(m.date_range.max)}${hasOther ? ', including Aurangabad (Maharashtra) stations in the same dataset' : ''}. Historical record, not a live feed.`
          : 'Daily means from CPCB continuous monitoring stations. Historical record, not a live feed.'}
      </p>
    </div>
  )
}
