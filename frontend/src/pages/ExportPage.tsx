import { useState } from 'react'
import axios from 'axios'
import { CheckCircle2, Download, Loader2 } from 'lucide-react'
import { api } from '@/services/api'
import { ENDPOINTS } from '@/services/endpoints'
import { toSearch } from '@/lib/analytics/api'
import { useAnalytics } from '@/lib/analytics/useAnalytics'
import { CATEGORY_ORDER, METRIC_UNIT, POLLUTANTS, SEASON_LABEL, WEATHER, fmtDate, fmtInt, metricTitle } from '@/lib/analytics/format'
import type { Overview } from '@/lib/analytics/types'
import { FilterBar } from '@/components/analytics/FilterBar'
import { Notice, PageHeader } from '@/components/analytics/PageParts'
import { useFilterStore } from '@/store/filterStore'
import { useFilterQuery, useMeta } from '@/lib/analytics/hooks'

const MAX_ROWS = 25000

const COLUMNS: { name: string; description: string }[] = [
  { name: 'date', description: 'Calendar day (YYYY-MM-DD)' },
  { name: 'state, district, station', description: 'Monitoring location (CPCB station name)' },
  ...POLLUTANTS.map((key) => ({ name: `${key} (${METRIC_UNIT[key]})`, description: `Daily mean ${metricTitle(key)}` })),
  ...WEATHER.map((key) => ({ name: `${key} (${METRIC_UNIT[key]})`, description: `Daily mean ${metricTitle(key)} at the station` })),
  { name: 'aqi, aqi_category', description: `CPCB daily AQI and category (${CATEGORY_ORDER.join(', ')}); blank when fewer than 3 pollutants were measured` },
  { name: 'dominant_pollutant', description: 'Pollutant with the highest AQI sub-index that day' },
]

export function ExportPage() {
  const { query } = useFilterQuery()
  const filters = useFilterStore((s) => s.filters)
  const meta = useMeta()
  const overview = useAnalytics<Overview>('overview', query)
  const [status, setStatus] = useState<{ kind: 'idle' | 'working' | 'done' | 'error'; message?: string }>({ kind: 'idle' })

  const rows = overview.data?.counts.days_with_data
  const tooMany = rows !== undefined && rows > MAX_ROWS

  const stationNames = meta.data?.states
    .flatMap((s) => s.districts.flatMap((d) => d.stations))
    .filter((s) => filters.stations.includes(s.id))
    .map((s) => s.short_name)

  const download = async () => {
    setStatus({ kind: 'working' })
    try {
      const response = await api.get(`${ENDPOINTS.ANALYTICS.EXPORT}?${toSearch(query)}`, { responseType: 'blob', timeout: 120000 })
      const url = URL.createObjectURL(response.data as Blob)
      const link = document.createElement('a')
      const stamp = new Date().toISOString().slice(0, 10)
      link.href = url
      link.download = `bihar-air-quality-${stamp}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setStatus({ kind: 'done', message: `Downloaded ${fmtInt(rows)} rows.` })
    } catch (error) {
      let message = 'The export failed. Please try again.'
      if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
        try {
          message = JSON.parse(await error.response.data.text()).detail ?? message
        } catch {
          // keep the generic message
        }
      } else if (axios.isAxiosError(error) && !error.response) {
        message = 'Could not reach the server. Check your connection and try again.'
      }
      setStatus({ kind: 'error', message })
    }
  }

  return (
    <div>
      <PageHeader
        title="Export data"
        description="Download the daily records behind the dashboard as CSV, using the filters below. Only days with at least one measurement are included."
      />
      <FilterBar showMetric={false} />

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-50">Your selection</h2>
          <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-neutral-500">Dates</dt>
              <dd className="text-neutral-800 dark:text-neutral-200">
                {filters.start || filters.end ? `${fmtDate(filters.start) } – ${fmtDate(filters.end)}` : 'All available dates'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Locations</dt>
              <dd className="text-neutral-800 dark:text-neutral-200">
                {filters.stations.length ? `${filters.stations.length} station${filters.stations.length > 1 ? 's' : ''}` : 'All stations'}
                {stationNames && stationNames.length > 0 && stationNames.length <= 4 && (
                  <span className="block text-xs text-neutral-500">{stationNames.join('; ')}</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Seasons</dt>
              <dd className="text-neutral-800 dark:text-neutral-200">{filters.seasons.length ? filters.seasons.map((s) => SEASON_LABEL[s]).join(', ') : 'All year'}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">AQI categories</dt>
              <dd className="text-neutral-800 dark:text-neutral-200">{filters.categories.length ? filters.categories.join(', ') : 'All days'}</dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-neutral-100 pt-4 dark:border-neutral-800">
            <div>
              <p className="text-xs text-neutral-500">Rows in this export</p>
              <p className="text-2xl font-semibold text-neutral-900 dark:text-neutral-50">
                {overview.loading ? <Loader2 className="h-5 w-5 animate-spin text-neutral-400" aria-label="Counting" /> : fmtInt(rows)}
              </p>
            </div>
            <button
              type="button"
              onClick={download}
              disabled={status.kind === 'working' || overview.loading || !rows || tooMany}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {status.kind === 'working' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
              {status.kind === 'working' ? 'Preparing CSV…' : 'Download CSV'}
            </button>
          </div>

          <div className="mt-3 space-y-2" aria-live="polite">
            {tooMany && (
              <Notice tone="warning">
                Exports are limited to {fmtInt(MAX_ROWS)} rows. Narrow the date range or locations (a single year of all stations is about 12,000 rows).
              </Notice>
            )}
            {rows === 0 && <Notice tone="warning">No measured days match these filters.</Notice>}
            {status.kind === 'done' && (
              <p className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" aria-hidden /> {status.message}
              </p>
            )}
            {status.kind === 'error' && <p className="text-sm text-red-600 dark:text-red-400" role="alert">{status.message}</p>}
          </div>
        </section>

        <section className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-50">Columns</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {COLUMNS.map((c) => (
              <li key={c.name}>
                <code className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">{c.name}</code>
                <span className="mt-0.5 block text-xs text-neutral-500">{c.description}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-neutral-500">
            Source: CPCB continuous ambient air quality monitoring stations (daily means). Empty cells mean the value was not recorded; nothing is filled in.
          </p>
        </section>
      </div>
    </div>
  )
}
