import { useMemo, useState } from 'react'
import { useAnalytics } from '@/lib/analytics/useAnalytics'
import {
  CATEGORY_HEALTH,
  CATEGORY_ORDER,
  CATEGORY_RANGE,
  chartInk,
  fmt,
  fmtDate,
  fmtInt,
  fmtPct,
  metricColor,
} from '@/lib/analytics/format'
import type { Insights, Overview, Stations } from '@/lib/analytics/types'
import { ChartCard, Segmented } from '@/components/analytics/ChartCard'
import { EChart, type ChartOption } from '@/components/analytics/EChart'
import { FilterBar } from '@/components/analytics/FilterBar'
import { Notice, PageHeader, ScopeLine } from '@/components/analytics/PageParts'
import { CategoryBadge, StatTile } from '@/components/analytics/StatTile'
import { DataTable } from '@/components/analytics/DataTable'
import { categoryShareOption, tip, tooltipBase } from '@/components/analytics/charts'
import { useFilterQuery, useIsDark } from '@/lib/analytics/hooks'

type Pm = 'pm25' | 'pm10'
const LIMITS: Record<Pm, { naaqs: number; who: number; label: string }> = {
  pm25: { naaqs: 60, who: 15, label: 'PM2.5' },
  pm10: { naaqs: 100, who: 45, label: 'PM10' },
}

/** Bar colours: WHO guideline in a neutral grey, NAAQS in the pollutant's own colour */
const WHO_BAR = (dark: boolean) => (dark ? '#8a8b84' : '#a3a39b')

export function HealthPage() {
  const dark = useIsDark()
  const { query } = useFilterQuery()
  const [pm, setPm] = useState<Pm>('pm25')

  const overview = useAnalytics<Overview>('overview', query)
  const aqiStations = useAnalytics<Stations>('stations', { ...query, metric: 'aqi' })
  const pmStations = useAnalytics<Stations>('stations', { ...query, metric: pm })
  const pm25Stations = useAnalytics<Stations>('stations', { ...query, metric: 'pm25' })
  const insights = useAnalytics<Insights>('insights', { ...query, metric: 'aqi' })

  const o = overview.data
  const exposureRows = useMemo(
    () =>
      (aqiStations.data?.stations ?? [])
        .filter((s) => s.poor_or_worse_pct !== null && s.days >= 30)
        .sort((a, b) => (b.poor_or_worse_pct ?? 0) - (a.poor_or_worse_pct ?? 0)),
    [aqiStations.data]
  )
  const exposureChart = useMemo(
    () =>
      categoryShareOption({
        dark,
        rows: exposureRows.map((s) => ({ label: s.short_name, counts: s.categories })),
      }),
    [exposureRows, dark]
  )

  const pmRows = useMemo(
    () => (pmStations.data?.stations ?? []).filter((s) => s.days >= 30).sort((a, b) => (b.exceed_pct ?? 0) - (a.exceed_pct ?? 0)),
    [pmStations.data]
  )
  const pmChart = useMemo<ChartOption>(() => {
    const ink = chartInk(dark)
    const limits = LIMITS[pm]
    return {
      grid: { left: 8, right: 40, top: 36, bottom: 8, containLabel: true },
      legend: { top: 0, left: 0, icon: 'rect', itemWidth: 10, itemHeight: 10, textStyle: { color: ink.secondary, fontSize: 11 } },
      tooltip: {
        ...tooltipBase(dark),
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: dark ? 'rgba(124,195,162,0.06)' : 'rgba(29,111,80,0.05)' } },
        formatter: (params: { dataIndex: number }[]) => {
          const s = pmRows[params[0]?.dataIndex ?? 0]
          return `${tip.head(s.short_name)}${tip.row(`Above WHO (${limits.who})`, `${fmtPct(s.exceed_who_pct)}<span class="aqt-u">${fmtInt(s.exceed_who_days)} days</span>`, WHO_BAR(dark))}${tip.row(`Above NAAQS (${limits.naaqs})`, `${fmtPct(s.exceed_pct)}<span class="aqt-u">${fmtInt(s.exceed_days)} days</span>`, metricColor(pm, dark))}${tip.note(`${fmtInt(s.days)} days measured`)}`
        },
      },
      xAxis: { type: 'value', max: 100, axisLabel: { color: ink.secondary, fontSize: 11, formatter: '{value}%' }, splitLine: { lineStyle: { color: ink.grid } } },
      yAxis: {
        type: 'category',
        inverse: true,
        data: pmRows.map((s) => s.short_name),
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: { color: ink.primary, fontSize: 11, width: 170, overflow: 'truncate' },
      },
      series: [
        {
          type: 'bar',
          name: `Above WHO guideline (${limits.who} µg/m³)`,
          data: pmRows.map((s) => s.exceed_who_pct),
          color: WHO_BAR(dark),
          barMaxWidth: 7,
          barGap: '20%',
          itemStyle: { borderRadius: [0, 3, 3, 0] },
        },
        {
          type: 'bar',
          name: `Above NAAQS limit (${limits.naaqs} µg/m³)`,
          data: pmRows.map((s) => s.exceed_pct),
          color: metricColor(pm, dark),
          barMaxWidth: 7,
          itemStyle: { borderRadius: [0, 3, 3, 0] },
        },
      ],
    }
  }, [pmRows, dark, pm])

  const episodes = insights.data?.episodes ?? []
  const longest = episodes[0]
  const aqi = o?.metrics.aqi

  return (
    <div>
      <PageHeader
        title="Health & exposure"
        description="How often the air at each station reached levels CPCB associates with health effects, and how often particulate matter exceeded Indian limits and WHO guidelines."
      />
      <FilterBar showMetric={false} />

      <div className="mt-4 space-y-4">
        <ScopeLine overview={o} />
        <Notice>
          Exposure here is counted in <b>station-days</b>: days a monitor recorded a given level. Population-weighted exposure and
          health-risk scores are not shown because the district population fields in the database are empty, and station readings describe
          the air near each monitor, not a whole district.
        </Notice>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Poor or worse days" loading={overview.loading} value={fmtPct(aqi?.exceed_pct)} detail={`${fmtInt(aqi?.exceed_days)} station-days with AQI above 200`} />
          <StatTile
            label="Severe days"
            loading={overview.loading}
            value={fmtInt(o?.categories.find((c) => c.category === 'Severe')?.count)}
            detail={`${fmtPct(o?.categories.find((c) => c.category === 'Severe')?.share)} of station-days with an AQI`}
          />
          <StatTile
            label="PM2.5 above WHO guideline"
            loading={pm25Stations.loading}
            value={fmtPct(pmTotals(pm25Stations.data, 'pm25'))}
            detail="Share of measured days above 15 µg/m³ (WHO 2021, 24-hour)"
          />
          <StatTile
            label="Longest poor-air episode"
            loading={insights.loading}
            value={longest ? `${longest.days} days` : '—'}
            detail={longest ? `${fmtDate(longest.start)} – ${fmtDate(longest.end)}, network AQI above 200` : 'No run of 3+ days above 200 in this selection'}
          />
        </div>

        <ChartCard
          title="Air quality exposure by station"
          subtitle="Share of each station's days in each CPCB AQI category, most-exposed first"
          method="Station-days with a computed AQI, grouped by category. Stations with fewer than 30 AQI days are left out so short records don't distort the ranking."
          state={aqiStations}
          empty={aqiStations.data && !exposureRows.length ? 'No station has 30 or more AQI days in this selection.' : null}
          bodyHeight={Math.max(300, exposureRows.length * 22 + 60)}
          table={{
            columns: [
              { key: 'short_name', label: 'Station' },
              { key: 'poor', label: 'Poor or worse', align: 'right', render: (r) => fmtPct(r.poor_or_worse_pct), sortValue: (r) => r.poor_or_worse_pct },
              ...CATEGORY_ORDER.map((c) => ({ key: c, label: c, align: 'right' as const, render: (r: (typeof exposureRows)[number]) => fmtInt(r.categories[c]), sortValue: (r: (typeof exposureRows)[number]) => r.categories[c] })),
            ],
            rows: exposureRows,
          }}
        >
          <EChart option={exposureChart} height={Math.max(300, exposureRows.length * 22 + 60)} ariaLabel="Stacked bars of AQI category shares by station" />
        </ChartCard>

        <ChartCard
          title="Particulate matter above safe levels"
          subtitle={`Share of measured days each station's ${LIMITS[pm].label} exceeded the WHO 24-hour guideline and India's NAAQS 24-hour limit`}
          method={`WHO 2021 air quality guideline (24-hour): PM2.5 15, PM10 45 µg/m³. NAAQS 2009 (24-hour): PM2.5 60, PM10 100 µg/m³. Each station's daily mean is compared with both. Stations with fewer than 30 measured days are left out.`}
          state={pmStations}
          empty={pmStations.data && !pmRows.length ? 'No station has 30 or more measured days in this selection.' : null}
          actions={<Segmented label="Pollutant" value={pm} onChange={setPm} options={[{ value: 'pm25', label: 'PM2.5' }, { value: 'pm10', label: 'PM10' }]} />}
          bodyHeight={Math.max(300, pmRows.length * 24 + 60)}
          table={{
            columns: [
              { key: 'short_name', label: 'Station' },
              { key: 'mean', label: 'Mean (µg/m³)', align: 'right', render: (r) => fmt(r.mean, 1) },
              { key: 'exceed_who_pct', label: 'Days above WHO', align: 'right', render: (r) => fmtPct(r.exceed_who_pct) },
              { key: 'exceed_pct', label: 'Days above NAAQS', align: 'right', render: (r) => fmtPct(r.exceed_pct) },
              { key: 'days', label: 'Days measured', align: 'right', render: (r) => fmtInt(r.days) },
            ],
            rows: pmRows,
          }}
        >
          <EChart option={pmChart} height={Math.max(300, pmRows.length * 24 + 60)} ariaLabel={`Bar chart of days above limits for ${LIMITS[pm].label}`} />
        </ChartCard>

        <div className="grid gap-4 xl:grid-cols-2">
          <ChartCard title="CPCB AQI categories and health impacts" subtitle="Published CPCB guidance, with this selection's share of station-days" state={overview} bodyHeight={280}>
            <DataTable
              spec={{
                rowKey: (r) => r.category,
                columns: [
                  { key: 'category', label: 'Category', render: (r) => <CategoryBadge category={r.category} /> },
                  { key: 'range', label: 'AQI', render: (r) => CATEGORY_RANGE[r.category as keyof typeof CATEGORY_RANGE] },
                  { key: 'share', label: 'Share of days', align: 'right', render: (r) => fmtPct(r.share) },
                  {
                    key: 'impact',
                    label: 'Possible health impact (CPCB)',
                    render: (r) => <span className="block min-w-[180px] whitespace-normal text-[13px]">{CATEGORY_HEALTH[r.category as keyof typeof CATEGORY_HEALTH]}</span>,
                  },
                ],
                rows: o?.categories ?? CATEGORY_ORDER.map((c) => ({ category: c, count: 0, share: null })),
              }}
              maxHeight={420}
            />
          </ChartCard>

          <ChartCard
            title="Poor-air episodes"
            subtitle="Runs of 3 or more consecutive days with network mean AQI above 200, longest first"
            method="Network mean AQI = mean of all stations reporting that day (days with at least 3 stations, or all selected stations if fewer)."
            state={insights}
            empty={insights.data && !episodes.length ? 'No poor-air episodes in this selection.' : null}
            bodyHeight={280}
          >
            <DataTable
              spec={{
                rowKey: (r) => r.start,
                columns: [
                  { key: 'start', label: 'Start', render: (r) => fmtDate(r.start) },
                  { key: 'end', label: 'End', render: (r) => fmtDate(r.end) },
                  { key: 'days', label: 'Days', align: 'right' },
                  { key: 'mean', label: 'Mean AQI', align: 'right', render: (r) => fmt(r.mean, 0) },
                  { key: 'peak', label: 'Peak AQI', align: 'right', render: (r) => fmt(r.peak, 0) },
                ],
                rows: episodes,
              }}
              maxHeight={420}
            />
          </ChartCard>
        </div>
      </div>
    </div>
  )
}

/** Network-wide share of measured days above the WHO guideline, from per-station counts */
function pmTotals(stations: Stations | undefined, metric: Pm): number | null {
  if (!stations || stations.metric !== metric) return null
  const days = stations.stations.reduce((s, x) => s + x.days, 0)
  const above = stations.stations.reduce((s, x) => s + (x.exceed_who_days ?? 0), 0)
  return days ? (100 * above) / days : null
}
