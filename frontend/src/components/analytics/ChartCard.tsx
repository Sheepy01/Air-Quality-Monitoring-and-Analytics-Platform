import { useId, useState, type ReactNode } from 'react'
import { AlertTriangle, BarChart3, Info, Loader2, RotateCcw, Table2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DataTable, type TableSpec } from './DataTable'

export interface LoadState {
  loading: boolean
  refreshing: boolean
  error: string | null
  retry: () => void
}

interface ChartCardProps {
  title: string
  subtitle?: ReactNode
  /** How the figure is computed; shown behind the info toggle */
  method?: ReactNode
  /** View controls (granularity, grouping) rendered in the header */
  actions?: ReactNode
  state?: LoadState
  /** When set, the body shows this message instead of the chart */
  empty?: string | false | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each card supplies its own row shape
  table?: TableSpec<any>
  className?: string
  bodyHeight?: number
  children: ReactNode
}

export function ChartCard({
  title,
  subtitle,
  method,
  actions,
  state,
  empty,
  table,
  className,
  bodyHeight = 320,
  children,
}: ChartCardProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const [showMethod, setShowMethod] = useState(false)
  const methodId = useId()

  let body: ReactNode
  if (state?.loading) {
    body = (
      <div className="flex items-center justify-center gap-2 text-sm text-neutral-500" style={{ height: bodyHeight }}>
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Loading…
      </div>
    )
  } else if (state?.error) {
    body = (
      <div className="flex flex-col items-center justify-center gap-3 px-6 text-center" style={{ height: bodyHeight }} role="alert">
        <AlertTriangle className="h-6 w-6 text-amber-500" aria-hidden />
        <p className="max-w-md text-sm text-neutral-600 dark:text-neutral-300">{state.error}</p>
        <button
          type="button"
          onClick={state.retry}
          className="inline-flex items-center gap-1.5 rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Try again
        </button>
      </div>
    )
  } else if (empty) {
    body = (
      <div className="flex items-center justify-center px-6 text-center text-sm text-neutral-500 dark:text-neutral-400" style={{ minHeight: Math.min(bodyHeight, 200) }}>
        {empty}
      </div>
    )
  } else if (view === 'table' && table) {
    body = <DataTable spec={table} maxHeight={Math.max(bodyHeight, 280)} />
  } else {
    body = children
  }

  return (
    <section
      className={cn(
        'flex min-w-0 flex-col rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900',
        className
      )}
      aria-busy={state?.loading || state?.refreshing || undefined}
    >
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pt-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-[15px] font-semibold leading-tight text-neutral-900 dark:text-neutral-50">{title}</h3>
            {state?.refreshing && <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-400" aria-label="Updating" />}
          </div>
          {subtitle && <p className="mt-1 text-[13px] leading-snug text-neutral-500 dark:text-neutral-400">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {actions}
          {method && (
            <IconToggle
              label="How this is calculated"
              pressed={showMethod}
              onClick={() => setShowMethod((v) => !v)}
              controls={methodId}
            >
              <Info />
            </IconToggle>
          )}
          {table && !empty && !state?.error && (
            <IconToggle
              label={view === 'chart' ? 'Show as table' : 'Show as chart'}
              pressed={view === 'table'}
              onClick={() => setView((v) => (v === 'chart' ? 'table' : 'chart'))}
            >
              {view === 'chart' ? <Table2 /> : <BarChart3 />}
            </IconToggle>
          )}
        </div>
      </header>
      {method && showMethod && (
        <div id={methodId} className="mx-5 mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-xs leading-relaxed text-neutral-600 dark:bg-neutral-800/60 dark:text-neutral-300">
          {method}
        </div>
      )}
      <div className={cn('min-w-0 flex-1 px-3 pb-3 pt-2 transition-opacity', state?.refreshing && 'opacity-60')}>{body}</div>
    </section>
  )
}

function IconToggle({
  label,
  pressed,
  onClick,
  controls,
  children,
}: {
  label: string
  pressed: boolean
  onClick: () => void
  controls?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      aria-controls={controls}
      onClick={onClick}
      className={cn(
        'flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100 [&_svg]:h-4 [&_svg]:w-4',
        pressed && 'bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100'
      )}
    >
      {children}
    </button>
  )
}

/** Small segmented control for view options inside a card (granularity, grouping) */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-neutral-200 p-0.5 dark:border-neutral-700">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500',
            value === option.value
              ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
              : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
