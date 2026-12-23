import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Activity, AlertTriangle, ArrowRight, CalendarCheck2, Cloud, CloudFog, RadioTower } from 'lucide-react'
import { useAnalytics } from '@/lib/analytics/useAnalytics'
import {
  CATEGORY_COLOR,
  CATEGORY_ORDER,
  METRIC_LABEL,
  METRIC_UNIT,
  NAAQS_24H,
  POLLUTANTS,
  categoryOf,
  fmt,
  fmtDate,
  fmtInt,
  fmtMonth,
  fmtPct,
  metricColor,
  metricTitle,
  pollutantName,
  withUnit,
} from '@/lib/analytics/format'
import type { CategoryName, Insights, Overview, Stations, Trend } from '@/lib/analytics/types'
import { ChartCard } from '@/components/analytics/ChartCard'
import { EChart } from '@/components/analytics/EChart'
import { FilterBar } from '@/components/analytics/FilterBar'
import { InsightsPanel, PageHeader, ScopeLine } from '@/components/analytics/PageParts'
import { CategoryBadge, StatTile } from '@/components/analytics/StatTile'
import { DataTable } from '@/components/analytics/DataTable'
import { categoryShareOption, lineOption, rankingOption, referencesFor, tip } from '@/components/analytics/charts'
import { useFilterQuery, useIsDark } from '@/lib/analytics/hooks'

export function DashboardPage() {
  const dark = useIsDark()
  const { query, metric } = useFilterQuery()

  const overview = useAnalytics<Overview>('overview', query)
  const trend = useAnalytics<Trend>('trend', { ...query, granularity: 'month', fields: metric })
  const stations = useAnalytics<Stations>('stations', { ...query, metric })
  const insights = useAnalytics<Insights>('insights', { ...query, metric })

  const o = overview.data
  const label = METRIC_LABEL[metric]
  const unit = METRIC_UNIT[metric]
  const color = metricColor(metric, dark)

  const trendOption = useMemo(() => {
    const periods = trend.data?.periods ?? []
    return lineOption({
      dark,
      x: periods.map((p) => fmtMonth(p.period)),
      series: [{ name: label, color, data: periods.map((p) => p[metric] ?? null) }],
      yName: metricTitle(metric),
      unit,
      digits: metric === 'co' ? 2 : 1,
      references: referencesFor(metric),
      area: true,
      aqi: metric === 'aqi',
      tooltipExtra: (i) => `${fmtInt(periods[i].n)} station-days · ${periods[i].stations} stations`,
    })
  }, [trend.data, dark, metric, label, unit, color])

  const ranked = useMemo(() => (stations.data?.stations ?? []).filter((s) => s.ranked), [stations.data])
  const rankingChart = useMemo(
    () =>
      rankingOption({
        dark,
        labels: ranked.map((s) => s.short_name),
        values: ranked.map((s) => s.mean),
        color,
        highlight: ranked.map((s) => s.hotspot),
        unit,
        digits: metric === 'co' ? 2 : 1,
        references: referencesFor(metric).map((r) => ({ ...r, label: r.label.split(' ')[0] })),
        tooltip: (i) => {
          const s = ranked[i]
          const value = `${fmt(s.mean, metric === 'aqi' ? 0 : metric === 'co' ? 2 : 1)}${unit ? `<span class="aqt-u">${unit}</span>` : ''}`
          return `${tip.head(s.short_name, `${s.district}, ${s.state}`)}${tip.row(`Mean ${label}`, value, s.hotspot ? color : undefined, metric === 'aqi' ? tip.aqi(s.mean) : '')}${tip.note(`${fmtInt(s.days)} days measured${s.hotspot ? ' · <b>Hotspot</b> (top quartile)' : ''}`)}`
        },
      }),
    [ranked, dark, color, unit, metric, label]
  )

  const shareChart = useMemo(() => {
    const counts = Object.fromEntries((o?.categories ?? []).map((c) => [c.category, c.count])) as Record<CategoryName, number>
    return categoryShareOption({ dark, rows: [{ label: 'All station-days', counts }], barWidth: 34 })
  }, [o, dark])

  const aqi = o?.metrics.aqi
  const pm25 = o?.metrics.pm25
  const pm10 = o?.metrics.pm10
  const loading = overview.loading
  const noData = o && o.counts.days_with_data === 0

  return (
    <div>
      <PageHeader
        title="Air quality overview"
        description="Headline indicators, trends and the locations driving pollution, for the stations and period selected below."
      />
      <FilterBar />

      <div className="mt-4 space-y-4">
        <ScopeLine overview={o} />

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <StatTile
            label="Mean AQI"
            icon={Activity}
            accent={categoryOf(aqi?.mean) ? CATEGORY_COLOR[categoryOf(aqi?.mean)!] : null}
            loading={loading}
            value={fmt(aqi?.mean, 0)}
            detail={
              <span className="flex flex-wrap items-center gap-1.5">
                <CategoryBadge category={categoryOf(aqi?.mean)} /> median {fmt(aqi?.median, 0)}
              </span>
            }
          />
          <StatTile
            label="Poor or worse"
            icon={AlertTriangle}
            loading={loading}
            value={fmtPct(aqi?.exceed_pct)}
            detail={`${fmtInt(aqi?.exceed_days)} of ${fmtInt(aqi?.n)} station-days with AQI > 200`}
          />
          <StatTile
            label="Mean PM2.5"
            icon={CloudFog}
            loading={loading}
            value={fmt(pm25?.mean)}
            unit="µg/m³"
            detail={`Above the 60 µg/m³ daily limit on ${fmtPct(pm25?.exceed_pct, 0)} of days`}
          />
          <StatTile
            label="Mean PM10"
            icon={Cloud}
            loading={loading}
            value={fmt(pm10?.mean)}
            unit="µg/m³"
            detail={`Above the 100 µg/m³ daily limit on ${fmtPct(pm10?.exceed_pct, 0)} of days`}
          />
          <StatTile
            label="Stations reporting"
            icon={RadioTower}
            loading={loading}
            value={o ? String(o.counts.stations_reporting) : '—'}
            detail={o ? `${fmtDate(o.counts.first_date)} – ${fmtDate(o.counts.last_date)}` : undefined}
          />
          <StatTile
            label="Data completeness"
            icon={CalendarCheck2}
            loading={loading}
            value={fmtPct(o?.counts.completeness_pct, 0)}
            detail={`${fmtInt(o?.counts.days_with_data)} of ${fmtInt(o?.counts.station_days)} station-days measured`}
          />
        </div>
        {overview.error && (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            Headline figures could not be loaded: {overview.error}{' '}
            <button type="button" className="underline" onClick={overview.retry}>Retry</button>
          </p>
        )}

        <div className="grid gap-4 xl:grid-cols-3">
          <ChartCard
            className="xl:col-span-2"
            title={`Monthly mean ${label}`}
            subtitle={metric === 'aqi' ? 'Mean of daily station AQI values per month; red line marks the Poor threshold.' : `Mean of daily station values per month; red line marks the NAAQS 24-hour limit where one exists.`}
            method="Each point averages every station-day with a measurement in that month, across the selected stations. Months without measurements are left as gaps, not interpolated."
            state={trend}
            empty={trend.data && !trend.data.periods.length ? 'No measurements for this selection.' : null}
            table={{
              caption: `Monthly mean ${label}`,
              columns: [
                { key: 'period', label: 'Month', render: (r) => fmtMonth(r.period) },
                { key: 'value', label: metricTitle(metric), align: 'right', render: (r) => fmt(r.value, metric === 'co' ? 2 : 1), sortValue: (r) => r.value },
                { key: 'n', label: 'Station-days', align: 'right', render: (r) => fmtInt(r.n) },
                { key: 'stations', label: 'Stations', align: 'right' },
              ],
              rows: (trend.data?.periods ?? []).map((p) => ({ period: p.period, value: p[metric] ?? null, n: p.n, stations: p.stations })),
            }}
          >
            <EChart option={trendOption} height={320} ariaLabel={`Line chart of monthly mean ${label}`} />
          </ChartCard>

          <ChartCard
            title="AQI category share"
            subtitle="Share of station-days in each CPCB category"
            method="Each station-day's AQI uses CPCB 24-hour breakpoints for PM2.5, PM10, NO₂, SO₂ and NH₃ (at least three pollutants, one of them PM). Days without enough pollutants have no AQI and are excluded."
            state={overview}
            empty={o && !o.counts.aqi_days ? 'No AQI values in this selection.' : null}
            bodyHeight={160}
            table={{
              columns: [
                { key: 'category', label: 'Category', render: (r) => <CategoryBadge category={r.category} /> },
                { key: 'count', label: 'Station-days', align: 'right', render: (r) => fmtInt(r.count) },
                { key: 'share', label: 'Share', align: 'right', render: (r) => fmtPct(r.share) },
              ],
              rows: o?.categories ?? [],
            }}
          >
            <EChart option={shareChart} height={110} ariaLabel="Stacked bar of AQI category shares" />
            <div className="mt-3 border-t border-neutral-100 px-2 pt-3 dark:border-white/[0.06]">
              <p className="mb-2 text-xs font-medium text-neutral-500 dark:text-neutral-400">Pollutant setting the AQI</p>
              <ul className="space-y-1.5">
                {(o?.dominant_pollutants ?? []).slice(0, 5).map((d) => (
                  <li key={d.pollutant} className="flex items-center gap-2 text-[13px]">
                    <span className="w-12 shrink-0 text-neutral-700 dark:text-neutral-200">{pollutantName(d.pollutant)}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-100 dark:bg-white/[0.06]">
                      <span className="aq-bar block h-full rounded-full" style={{ width: `${d.share ?? 0}%`, background: metricColor(d.pollutant, dark) }} />
                    </span>
                    <span className="w-12 shrink-0 text-right tabular-nums text-neutral-600 dark:text-neutral-300">{fmtPct(d.share, 0)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </ChartCard>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <InsightsPanel insights={insights.data?.insights} state={insights} note={insights.data?.note} />

          <ChartCard
            title={`Stations ranked by mean ${label}`}
            subtitle={
              stations.data?.hotspot_threshold != null
                ? `Highlighted: hotspots, the top quarter of stations (mean ≥ ${withUnit(stations.data.hotspot_threshold, metric)}).`
                : 'Stations with enough measurements to rank.'
            }
            method={`Mean of daily values per station. Stations with fewer than ${stations.data?.min_days_for_ranking ?? 30} measured days are not ranked. A hotspot is a station whose mean is at or above the 75th percentile of ranked stations.`}
            state={stations}
            empty={stations.data && !ranked.length ? `No station has enough ${label} measurements to rank.` : null}
            bodyHeight={Math.max(240, ranked.length * 22 + 24)}
            actions={
              <Link to="/map" className="group inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-forest-700 transition-colors hover:bg-forest-50 dark:text-forest-300 dark:hover:bg-forest-950/40">
                Map <ArrowRight className="h-3.5 w-3.5 transition-transform duration-base ease-out group-hover:translate-x-0.5" aria-hidden />
              </Link>
            }
            table={{
              columns: [
                { key: 'rank', label: '#', align: 'right' },
                { key: 'short_name', label: 'Station' },
                { key: 'district', label: 'District' },
                { key: 'mean', label: `Mean ${metricTitle(metric)}`, align: 'right', render: (r) => fmt(r.mean, metric === 'co' ? 2 : 1) },
                { key: 'days', label: 'Days', align: 'right', render: (r) => fmtInt(r.days) },
                { key: 'hotspot', label: 'Hotspot', render: (r) => (r.hotspot ? 'Yes' : '') },
              ],
              rows: ranked,
            }}
          >
            <EChart option={rankingChart} height={Math.max(240, ranked.length * 22 + 24)} ariaLabel={`Bar chart ranking stations by mean ${label}`} />
          </ChartCard>
        </div>

        <ChartCard
          title="Pollutant summary"
          subtitle="Daily-mean statistics per pollutant, compared with India's NAAQS 24-hour limits"
          method="Percentiles are computed over all measured station-days. CO and O₃ limits are set for 8-hour and 1-hour averages, which daily means can't be compared with, so no exceedance is given for them."
          state={overview}
          bodyHeight={300}
        >
          <DataTable
            spec={{
              caption: 'Pollutant summary statistics',
              rowKey: (r) => r.key,
              columns: [
                { key: 'label', label: 'Pollutant' },
                { key: 'mean', label: 'Mean', align: 'right', render: (r) => withUnit(r.mean, r.key) },
                { key: 'median', label: 'Median', align: 'right', render: (r) => fmt(r.median, r.key === 'co' ? 2 : 1) },
                { key: 'p95', label: '95th pct', align: 'right', render: (r) => fmt(r.p95, r.key === 'co' ? 2 : 1) },
                { key: 'max', label: 'Highest day', align: 'right', render: (r) => (r.maxObs ? `${fmt(r.maxObs.value, 2)} · ${r.maxObs.station.split(',')[0]}, ${fmtDate(r.maxObs.date)}` : '—'), sortValue: (r) => r.maxObs?.value },
                { key: 'limit', label: 'NAAQS 24-h', align: 'right', render: (r) => (r.limit ? fmt(r.limit, 0) : 'n/a') },
                { key: 'exceed_pct', label: 'Days above limit', align: 'right', render: (r) => (r.limit ? fmtPct(r.exceed_pct) : '—') },
                { key: 'n', label: 'Days measured', align: 'right', render: (r) => fmtInt(r.n) },
              ],
              rows: POLLUTANTS.map((key) => ({
                key,
                label: metricTitle(key),
                ...(o?.metrics[key] ?? { mean: null, median: null, p95: null, n: 0, exceed_pct: null }),
                limit: NAAQS_24H[key] ?? null,
                maxObs: o?.extremes[key]?.max ?? null,
              })),
            }}
            maxHeight={340}
          />
        </ChartCard>

        {o?.extremes.aqi.max && o.extremes.aqi.min && !noData && (
          <div className="grid gap-3 sm:grid-cols-2">
            {(['max', 'min'] as const).map((which) => {
              const obs = o.extremes.aqi[which]!
              return (
                <div
                  key={which}
                  className="surface relative overflow-hidden px-4 py-3.5"
                  style={{ boxShadow: `inset 3px 0 0 ${CATEGORY_COLOR[(obs.category as CategoryName) ?? 'Moderate'] ?? 'transparent'}, var(--shadow-card)` }}
                >
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">{which === 'max' ? 'Highest daily AQI' : 'Lowest daily AQI'}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                    <span className="text-2xl font-semibold tabular-nums tracking-tight text-neutral-900 dark:text-neutral-50">{fmt(obs.value, 0)}</span>
                    <CategoryBadge category={(obs.category as CategoryName) ?? null} />
                    <span>
                      {obs.station}, {fmtDate(obs.date)} · set by {pollutantName(obs.dominant_pollutant)}
                    </span>
                  </p>
                </div>
              )
            })}
          </div>
        )}
        <p className="pb-2 text-xs text-neutral-500 dark:text-neutral-500">
          AQI categories: {CATEGORY_ORDER.join(' · ')} (CPCB National AQI). Hover any chart for exact values, or switch it to a table.
        </p>
      </div>
    </div>
  )
}
