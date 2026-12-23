import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, BarChart3, Info, Loader2, RotateCcw, Table2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { EASE, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'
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
    body = <ChartSkeleton height={bodyHeight} />
  } else if (state?.error) {
    body = (
      <div className="flex flex-col items-center justify-center gap-3 px-6 text-center" style={{ height: bodyHeight }} role="alert">
        <AlertTriangle className="h-6 w-6 text-amber-500" aria-hidden />
        <p className="max-w-md text-sm text-neutral-600 dark:text-neutral-300">{state.error}</p>
        <button
          type="button"
          onClick={state.retry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-700 shadow-control transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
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
      data-reveal
      className={cn('surface surface-interactive relative flex min-w-0 flex-col overflow-hidden', className)}
      aria-busy={state?.loading || state?.refreshing || undefined}
    >
      {state?.refreshing && <span className="aq-progress" aria-hidden />}
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pt-[18px]">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-[15px] font-semibold leading-tight tracking-[-0.01em] text-neutral-900 dark:text-neutral-50">{title}</h3>
            {state?.refreshing && <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-400" aria-label="Updating" />}
          </div>
          {subtitle && <p className="mt-1 max-w-[68ch] text-[13px] leading-snug text-neutral-500 dark:text-neutral-400">{subtitle}</p>}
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
      {method && (
        <Collapse open={showMethod} id={methodId}>
          <div className="mx-5 mt-3 flex gap-2 rounded-xl border border-forest-100 bg-forest-50/60 px-3 py-2.5 text-xs leading-relaxed text-neutral-700 dark:border-forest-900/60 dark:bg-forest-950/40 dark:text-neutral-300">
            <Info className="mt-px h-3.5 w-3.5 shrink-0 text-forest-600 dark:text-forest-400" aria-hidden />
            <div>{method}</div>
          </div>
        </Collapse>
      )}
      <div className={cn('min-w-0 flex-1 px-3 pb-3 pt-2 transition-opacity duration-base', state?.refreshing && 'opacity-60')}>{body}</div>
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
        'flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition-[background-color,color,transform] duration-fast hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 active:scale-95 dark:text-neutral-400 dark:hover:bg-white/[0.06] dark:hover:text-neutral-100 [&_svg]:h-4 [&_svg]:w-4',
        pressed && 'bg-forest-50 text-forest-800 hover:bg-forest-100 dark:bg-forest-900/50 dark:text-forest-200 dark:hover:bg-forest-900/70'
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
  const root = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)

  // The thumb slides to the selected option; first placement is instant
  useLayoutEffect(() => {
    const el = root.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')
    if (!el || !thumb.current) return
    const to = { x: el.offsetLeft, width: el.offsetWidth }
    if (!placed.current || prefersReducedMotion()) {
      gsap.set(thumb.current, to)
      placed.current = true
    } else {
      gsap.to(thumb.current, { ...to, duration: 0.32, ease: EASE.out, overwrite: true })
    }
  }, [value, options.length])

  return (
    <div
      ref={root}
      role="radiogroup"
      aria-label={label}
      className="relative inline-flex rounded-lg border border-neutral-200 bg-neutral-50 p-0.5 dark:border-white/[0.07] dark:bg-white/[0.03]"
    >
      <span
        ref={thumb}
        className="pointer-events-none absolute bottom-0.5 left-0 top-0.5 rounded-md bg-white shadow-control ring-1 ring-neutral-200/80 dark:bg-neutral-700 dark:ring-white/10"
        aria-hidden
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'relative z-[1] rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500',
            value === option.value
              ? 'text-neutral-900 dark:text-neutral-50'
              : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/** Height-animated disclosure; content stays mounted so aria-controls always resolves */
export function Collapse({ open, id, children }: { open: boolean; id?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  useGSAP(
    () => {
      const el = ref.current
      if (!el) return
      if (first.current || prefersReducedMotion()) {
        first.current = false
        gsap.set(el, { height: open ? 'auto' : 0, autoAlpha: open ? 1 : 0, display: open ? 'block' : 'none' })
        return
      }
      if (open) {
        gsap.set(el, { display: 'block' })
        gsap.fromTo(el, { height: 0, autoAlpha: 0 }, { height: 'auto', autoAlpha: 1, duration: 0.34, ease: EASE.out, overwrite: true })
      } else {
        gsap.to(el, { height: 0, autoAlpha: 0, duration: 0.24, ease: 'power2.in', overwrite: true, onComplete: () => gsap.set(el, { display: 'none' }) })
      }
    },
    { dependencies: [open] }
  )
  return (
    <div ref={ref} id={id} className="overflow-hidden" style={{ display: 'none' }}>
      {children}
    </div>
  )
}

/** Placeholder shaped like a chart: faint gridlines with a slow sheen */
function ChartSkeleton({ height }: { height: number }) {
  return (
    <div className="relative overflow-hidden rounded-xl" style={{ height }} role="status">
      <div className="absolute inset-x-3 bottom-6 top-4 flex flex-col justify-between" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-px bg-neutral-100 dark:bg-white/[0.05]" />
        ))}
      </div>
      <div className="aq-sheen absolute inset-0" aria-hidden />
      <div className="absolute inset-0 flex items-center justify-center gap-2 text-[13px] text-neutral-500 dark:text-neutral-400">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
        Loading data…
      </div>
    </div>
  )
}
