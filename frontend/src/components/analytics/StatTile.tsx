import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CATEGORY_COLOR, CATEGORY_INK } from '@/lib/analytics/format'
import type { CategoryName } from '@/lib/analytics/types'
import { TiltCard } from '@/components/motion/TiltCard'
import { CountUp } from '@/components/motion/CountUp'

interface StatTileProps {
  label: string
  value: ReactNode
  unit?: string
  detail?: ReactNode
  loading?: boolean
  className?: string
  icon?: LucideIcon
  /** Colour of the thin indicator beside the label (e.g. the AQI category colour) */
  accent?: string | null
}

/** KPI card: one headline figure with its unit and a line of context */
export function StatTile({ label, value, unit, detail, loading, className, icon: Icon, accent }: StatTileProps) {
  return (
    <TiltCard
      data-reveal
      className={cn('surface surface-interactive group flex min-w-0 flex-col px-4 pb-3.5 pt-3.5', className)}
    >
      <div className="stat-head flex items-start justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1.5 pt-1 text-[12.5px] font-medium leading-tight text-neutral-500 dark:text-neutral-400">
          {accent && <span className="h-2.5 w-1 shrink-0 rounded-full" style={{ background: accent }} aria-hidden />}
          <span className="truncate">{label}</span>
        </p>
        {Icon && (
          <span
            className="stat-icon -mr-0.5 -mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-forest-50 text-forest-700 ring-1 ring-inset ring-forest-100 transition-colors group-hover:bg-forest-100/70 dark:bg-forest-900/40 dark:text-forest-300 dark:ring-forest-800/50 dark:group-hover:bg-forest-900/70"
            aria-hidden
          >
            <Icon className="h-3.5 w-3.5" strokeWidth={2} />
          </span>
        )}
      </div>
      {loading ? (
        <div className="mt-2 h-8 w-24 animate-pulse rounded-md bg-neutral-100 dark:bg-neutral-800" aria-label="Loading" />
      ) : (
        <p className="mt-1.5 flex items-baseline gap-1.5 text-[28px] font-semibold leading-tight tracking-tight text-neutral-900 tabular-nums dark:text-neutral-50">
          <span className="truncate">{typeof value === 'string' ? <CountUp text={value} /> : value}</span>
          {unit && <span className="text-[13px] font-normal tracking-normal text-neutral-500 dark:text-neutral-400">{unit}</span>}
        </p>
      )}
      {detail && !loading && <div className="mt-1 text-xs leading-snug text-neutral-500 dark:text-neutral-400">{detail}</div>}
    </TiltCard>
  )
}

export function CategoryBadge({ category, className }: { category: CategoryName | null | undefined; className?: string }) {
  if (!category) return null
  return (
    <span
      className={cn('inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold leading-none shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)]', className)}
      style={{ background: CATEGORY_COLOR[category], color: CATEGORY_INK[category] }}
    >
      {category}
    </span>
  )
}
