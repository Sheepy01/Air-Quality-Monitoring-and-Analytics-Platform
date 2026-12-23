import { useState, type ReactNode } from 'react'
import { AlertOctagon, AlertTriangle, CheckCircle2, ChevronDown, Info, Loader2, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtDate, fmtInt } from '@/lib/analytics/format'
import type { Insight, InsightSeverity, Overview } from '@/lib/analytics/types'
import type { LoadState } from './ChartCard'
import { SplitText } from '@/components/reactbits/SplitText'
import { SpotlightCard } from '@/components/reactbits/SpotlightCard'

export function PageHeader({
  title,
  description,
  eyebrow = 'Bihar · CPCB daily data',
  children,
}: {
  title: string
  description: ReactNode
  eyebrow?: string
  children?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="eyebrow mb-2" data-reveal>{eyebrow}</p>
        <SplitText
          tag="h1"
          text={title}
          splitType="words"
          stagger={0.05}
          duration={0.85}
          className="font-display text-[30px] font-medium leading-[1.1] tracking-[-0.015em] text-neutral-900 sm:text-[34px] dark:text-neutral-50"
        />
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-neutral-600 dark:text-neutral-400" data-reveal>
          {description}
        </p>
      </div>
      {children}
    </div>
  )
}

/** One line stating exactly what the figures on the page are based on */
export function ScopeLine({ overview }: { overview?: Overview }) {
  if (!overview) return <div className="h-5" />
  const c = overview.counts
  if (!c.days_with_data) {
    return <p className="text-sm text-amber-700 dark:text-amber-400">No measurements match the current filters.</p>
  }
  return (
    <p className="text-[13px] text-neutral-500 dark:text-neutral-400">
      Based on <b className="font-medium text-neutral-700 dark:text-neutral-200">{fmtInt(c.days_with_data)}</b> station-days with
      measurements from <b className="font-medium text-neutral-700 dark:text-neutral-200">{c.stations_reporting}</b> stations,{' '}
      {fmtDate(c.first_date)} – {fmtDate(c.last_date)}. Source: CPCB continuous monitoring stations, daily means.
    </p>
  )
}

const SEVERITY: Record<InsightSeverity, { icon: typeof Info; className: string; chip: string; label: string }> = {
  critical: { icon: AlertOctagon, className: 'text-red-600 dark:text-red-400', chip: 'bg-red-50 ring-red-100 dark:bg-red-950/40 dark:ring-red-900/50', label: 'Critical' },
  warning: { icon: AlertTriangle, className: 'text-amber-600 dark:text-amber-400', chip: 'bg-amber-50 ring-amber-100 dark:bg-amber-950/40 dark:ring-amber-900/50', label: 'Warning' },
  positive: { icon: CheckCircle2, className: 'text-forest-600 dark:text-forest-300', chip: 'bg-forest-50 ring-forest-100 dark:bg-forest-950/50 dark:ring-forest-900/60', label: 'Positive' },
  info: { icon: Info, className: 'text-sky-600 dark:text-sky-400', chip: 'bg-sky-50 ring-sky-100 dark:bg-sky-950/40 dark:ring-sky-900/50', label: 'Note' },
}

/** Severity icon in its tinted chip (shared by the dashboard and landing findings) */
export function SeverityChip({ severity }: { severity: InsightSeverity }) {
  const s = SEVERITY[severity]
  const Icon = s.icon
  return (
    <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-lg ring-1 ring-inset', s.chip)}>
      <Icon className={cn('h-3.5 w-3.5', s.className)} aria-label={s.label} />
    </span>
  )
}

export function InsightsPanel({
  insights,
  state,
  limit,
  note,
}: {
  insights?: Insight[]
  state: LoadState
  limit?: number
  note?: string
}) {
  const [open, setOpen] = useState<string | null>(null)
  const items = limit ? insights?.slice(0, limit) : insights

  return (
    <SpotlightCard as="section" data-reveal className="surface surface-interactive" aria-labelledby="insights-title">
      <header className="flex items-center justify-between px-5 pt-[18px]">
        <div>
          <h3 id="insights-title" className="text-[15px] font-semibold tracking-[-0.01em] text-neutral-900 dark:text-neutral-50">
            Key findings
          </h3>
          <p className="mt-1 text-[13px] text-neutral-500 dark:text-neutral-400">
            Calculated from the filtered data. Open a finding to see how it was computed.
          </p>
        </div>
        {state.refreshing && <Loader2 className="h-4 w-4 animate-spin text-neutral-400" aria-label="Updating" />}
      </header>
      <div className={cn('px-3 pb-3 pt-2 transition-opacity', state.refreshing && 'opacity-60')}>
        {state.loading && (
          <div className="space-y-2 px-2 py-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-neutral-100 dark:bg-neutral-800/70" />
            ))}
          </div>
        )}
        {state.error && (
          <div className="flex items-center justify-between gap-3 px-2 py-3 text-sm text-neutral-600 dark:text-neutral-300" role="alert">
            {state.error}
            <button type="button" onClick={state.retry} className="inline-flex items-center gap-1 text-forest-700 hover:underline dark:text-forest-300">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Retry
            </button>
          </div>
        )}
        {!state.loading && !state.error && items && items.length === 0 && (
          <p className="px-2 py-4 text-sm text-neutral-500">{note ?? 'Not enough data in this selection to derive findings.'}</p>
        )}
        <ul className="space-y-0.5">
          {items?.map((item) => {
            const expanded = open === item.id
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : item.id)}
                  aria-expanded={expanded}
                  className="group flex w-full items-start gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors duration-fast hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 dark:hover:bg-white/[0.03]"
                >
                  <span className="mt-px">
                    <SeverityChip severity={item.severity} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-neutral-900 dark:text-neutral-100">{item.title}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-neutral-600 dark:text-neutral-400">{item.detail}</span>
                    {expanded && (
                      <span className="mt-2 block rounded-lg border border-neutral-200/80 bg-neutral-50 px-2.5 py-1.5 text-xs leading-relaxed text-neutral-600 dark:border-white/[0.06] dark:bg-white/[0.03] dark:text-neutral-300">
                        <b className="font-medium">Method:</b> {item.method}
                      </span>
                    )}
                  </span>
                  <ChevronDown className={cn('mt-1 h-4 w-4 shrink-0 text-neutral-400 transition-transform duration-base ease-out group-hover:text-neutral-600 dark:group-hover:text-neutral-300', expanded && 'rotate-180')} aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </SpotlightCard>
  )
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warning' }) {
  return (
    <div
      data-reveal
      className={cn(
        'flex gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] leading-relaxed',
        tone === 'warning'
          ? 'border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200'
          : 'border-forest-100 bg-forest-50/50 text-neutral-700 dark:border-forest-900/50 dark:bg-forest-950/30 dark:text-neutral-300'
      )}
    >
      <Info className={cn('mt-0.5 h-4 w-4 shrink-0', tone === 'warning' ? 'opacity-70' : 'text-forest-600 dark:text-forest-400')} aria-hidden />
      <div>{children}</div>
    </div>
  )
}
