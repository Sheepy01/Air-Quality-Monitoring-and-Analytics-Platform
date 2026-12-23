import { useState, type ReactNode } from 'react'
import { AlertOctagon, AlertTriangle, CheckCircle2, ChevronDown, Info, Loader2, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtDate, fmtInt } from '@/lib/analytics/format'
import type { Insight, InsightSeverity, Overview } from '@/lib/analytics/types'
import type { LoadState } from './ChartCard'

export function PageHeader({ title, description, children }: { title: string; description: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">{title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-neutral-600 dark:text-neutral-400">{description}</p>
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

const SEVERITY: Record<InsightSeverity, { icon: typeof Info; className: string; label: string }> = {
  critical: { icon: AlertOctagon, className: 'text-red-600 dark:text-red-400', label: 'Critical' },
  warning: { icon: AlertTriangle, className: 'text-amber-600 dark:text-amber-400', label: 'Warning' },
  positive: { icon: CheckCircle2, className: 'text-emerald-600 dark:text-emerald-400', label: 'Positive' },
  info: { icon: Info, className: 'text-sky-600 dark:text-sky-400', label: 'Note' },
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
    <section className="rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" aria-labelledby="insights-title">
      <header className="flex items-center justify-between px-5 pt-4">
        <div>
          <h3 id="insights-title" className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-50">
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
              <div key={i} className="h-12 animate-pulse rounded-lg bg-neutral-100 dark:bg-neutral-800" />
            ))}
          </div>
        )}
        {state.error && (
          <div className="flex items-center justify-between gap-3 px-2 py-3 text-sm text-neutral-600 dark:text-neutral-300" role="alert">
            {state.error}
            <button type="button" onClick={state.retry} className="inline-flex items-center gap-1 text-emerald-700 hover:underline dark:text-emerald-400">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Retry
            </button>
          </div>
        )}
        {!state.loading && !state.error && items && items.length === 0 && (
          <p className="px-2 py-4 text-sm text-neutral-500">{note ?? 'Not enough data in this selection to derive findings.'}</p>
        )}
        <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {items?.map((item) => {
            const s = SEVERITY[item.severity]
            const Icon = s.icon
            const expanded = open === item.id
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : item.id)}
                  aria-expanded={expanded}
                  className="flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/50"
                >
                  <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', s.className)} aria-label={s.label} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-neutral-900 dark:text-neutral-100">{item.title}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-neutral-600 dark:text-neutral-400">{item.detail}</span>
                    {expanded && (
                      <span className="mt-2 block rounded-md bg-neutral-50 px-2.5 py-1.5 text-xs leading-relaxed text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                        <b className="font-medium">Method:</b> {item.method}
                      </span>
                    )}
                  </span>
                  <ChevronDown className={cn('mt-0.5 h-4 w-4 shrink-0 text-neutral-400 transition-transform', expanded && 'rotate-180')} aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warning' }) {
  return (
    <div
      className={cn(
        'flex gap-2.5 rounded-lg border px-3.5 py-2.5 text-[13px] leading-relaxed',
        tone === 'warning'
          ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200'
          : 'border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300'
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 opacity-70" aria-hidden />
      <div>{children}</div>
    </div>
  )
}
