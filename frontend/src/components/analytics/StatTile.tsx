import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { CATEGORY_COLOR, CATEGORY_INK } from '@/lib/analytics/format'
import type { CategoryName } from '@/lib/analytics/types'

interface StatTileProps {
  label: string
  value: ReactNode
  unit?: string
  detail?: ReactNode
  loading?: boolean
  className?: string
}

export function StatTile({ label, value, unit, detail, loading, className }: StatTileProps) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col rounded-xl border border-neutral-200 bg-white px-4 py-3.5 dark:border-neutral-800 dark:bg-neutral-900',
        className
      )}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">{label}</p>
      {loading ? (
        <div className="mt-2 h-8 w-24 animate-pulse rounded bg-neutral-100 dark:bg-neutral-800" aria-label="Loading" />
      ) : (
        <p className="mt-1 flex items-baseline gap-1.5 text-[28px] font-semibold leading-tight text-neutral-900 dark:text-neutral-50">
          <span className="truncate">{value}</span>
          {unit && <span className="text-sm font-normal text-neutral-500 dark:text-neutral-400">{unit}</span>}
        </p>
      )}
      {detail && !loading && <div className="mt-1 text-xs leading-snug text-neutral-500 dark:text-neutral-400">{detail}</div>}
    </div>
  )
}

export function CategoryBadge({ category, className }: { category: CategoryName | null | undefined; className?: string }) {
  if (!category) return null
  return (
    <span
      className={cn('inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none', className)}
      style={{ background: CATEGORY_COLOR[category], color: CATEGORY_INK[category] }}
    >
      {category}
    </span>
  )
}
