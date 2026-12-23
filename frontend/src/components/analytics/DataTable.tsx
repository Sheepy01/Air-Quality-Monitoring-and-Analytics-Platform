import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface Column<Row> {
  key: string
  label: string
  align?: 'left' | 'right'
  /** Display value; defaults to row[key] */
  render?: (row: Row) => ReactNode
  /** Sort value; defaults to row[key] */
  sortValue?: (row: Row) => number | string | null | undefined
}

export interface TableSpec<Row = Record<string, unknown>> {
  columns: Column<Row>[]
  rows: Row[]
  caption?: string
  rowKey?: (row: Row, index: number) => string | number
}

export function DataTable<Row>({ spec, maxHeight = 360 }: { spec: TableSpec<Row>; maxHeight?: number }) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null)

  const rows = useMemo(() => {
    if (!sort) return spec.rows
    const column = spec.columns.find((c) => c.key === sort.key)
    const value = (row: Row) =>
      column?.sortValue ? column.sortValue(row) : ((row as Record<string, unknown>)[sort.key] as number | string | null)
    return [...spec.rows].sort((a, b) => {
      const va = value(a)
      const vb = value(b)
      if (va === vb) return 0
      if (va === null || va === undefined) return 1
      if (vb === null || vb === undefined) return -1
      return (va < vb ? -1 : 1) * sort.dir
    })
  }, [spec, sort])

  const toggleSort = (key: string) =>
    setSort((current) => (current?.key === key ? (current.dir === 1 ? { key, dir: -1 } : null) : { key, dir: 1 }))

  return (
    <div className="overflow-auto rounded-lg border border-neutral-200 dark:border-neutral-800" style={{ maxHeight }}>
      <table className="w-full border-collapse text-sm">
        {spec.caption && <caption className="sr-only">{spec.caption}</caption>}
        <thead className="sticky top-0 z-10 bg-neutral-50 dark:bg-neutral-800">
          <tr>
            {spec.columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                aria-sort={sort?.key === column.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
                className={cn(
                  'whitespace-nowrap px-3 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300',
                  column.align === 'right' ? 'text-right' : 'text-left'
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleSort(column.key)}
                  className={cn('inline-flex items-center gap-1 hover:text-neutral-900 dark:hover:text-white', column.align === 'right' && 'flex-row-reverse')}
                >
                  {column.label}
                  {sort?.key === column.key &&
                    (sort.dir === 1 ? <ArrowUp className="h-3 w-3" aria-hidden /> : <ArrowDown className="h-3 w-3" aria-hidden />)}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={spec.rowKey ? spec.rowKey(row, index) : index}
              className="border-t border-neutral-100 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50"
            >
              {spec.columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    'whitespace-nowrap px-3 py-1.5 text-neutral-800 dark:text-neutral-200',
                    column.align === 'right' && 'text-right tabular-nums'
                  )}
                >
                  {column.render ? column.render(row) : String((row as Record<string, unknown>)[column.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={spec.columns.length} className="px-3 py-6 text-center text-neutral-500">
                No rows
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
