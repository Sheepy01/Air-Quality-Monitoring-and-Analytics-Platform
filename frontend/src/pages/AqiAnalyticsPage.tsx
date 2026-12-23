import { useEffect, useMemo, useState } from 'react'
import { useAnalytics } from '@/lib/analytics/useAnalytics'
import {
  CATEGORY_COLOR,
  MONTHS,
  METRIC_LABEL,
  METRIC_UNIT,
  NAAQS_24H,
  SEASON_LABEL,
  WEEKDAYS,
  categoryOf,
  fmt,
  fmtDate,
  fmtInt,
  fmtPeriod,
  metricColor,
  metricTitle,
  seriesColor,
} from '@/lib/analytics/format'
import type { Distribution, Granularity, Heatmaps, Insights, SeasonKey, Trend } from '@/lib/analytics/types'
import { ChartCard, Segmented } from '@/components/analytics/ChartCard'
import { EChart } from '@/components/analytics/EChart'
import { FilterBar } from '@/components/analytics/FilterBar'
import { PageHeader } from '@/components/analytics/PageParts'
import {
  boxplotOption,
  calendarOption,
  categoryStackOption,
  histogramOption,
  lineOption,
  matrixOption,
  referencesFor,
  scaleFor,
} from '@/components/analytics/charts'
import { useFilterQuery, useIsDark } from '@/lib/analytics/hooks'

const SEASON_ORDER: SeasonKey[] = ['winter', 'summer', 'monsoon', 'post_monsoon']

export function AqiAnalyticsPage() {
  const dark = useIsDark()
  const { query, metric } = useFilterQuery()
  const [granularity, setGranularity] = useState<Granularity>('month')
  const [group, setGroup] = useState<Distribution['group']>('month')
  const [percent, setPercent] = useState<'share' | 'count'>('share')

  const trend = useAnalytics<Trend>('trend', { ...query, granularity, fields: metric })
  const monthlyCategories = useAnalytics<Trend>('trend', { ...query, granularity: 'month', fields: 'aqi' })
  const heat = useAnalytics<Heatmaps>('heatmaps', { ...query, metric })
  const dist = useAnalytics<Distribution>('distribution', { ...query, metric, group })
  const insights = useAnalytics<Insights>('insights', { ...query, metric })

  const label = METRIC_LABEL[metric]
  const unit = METRIC_UNIT[metric]
  const color = metricColor(metric, dark)
  const digits = metric === 'co' ? 2 : metric === 'aqi' ? 0 : 1

  // ---------------------------------------------------------- time series
  const seriesChart = useMemo(() => {
    const periods = trend.data?.periods ?? []
    const anomalyDates = new Map((insights.data?.anomalies ?? []).map((a) => [a.date, a]))
    const markers =
      granularity === 'day'
        ? periods
            .map((p, index) => ({ index, a: anomalyDates.get(p.period) }))
            .filter((m) => m.a)
            .map((m) => ({ index: m.index, label: 'Anomaly' }))
        : []
    return lineOption({
      dark,
      x: periods.map((p) => fmtPeriod(p.period, granularity)),
      series: [{ name: label, color, data: periods.map((p) => p[metric] ?? null) }],
      yName: metricTitle(metric),
      unit,
      digits: digits || 1,
      references: referencesFor(metric),
      zoom: granularity === 'day' || granularity === 'week',
      area: granularity !== 'day',
      showSymbols: granularity === 'year' || (granularity === 'month' && periods.length <= 24),
      markers,
      aqi: metric === 'aqi',
      tooltipExtra: (i) => {
        const p = periods[i]
        const a = granularity === 'day' ? anomalyDates.get(p.period) : undefined
        return `${fmtInt(p.n)} station-days · ${p.stations} stations${
          a ? `<div style="margin-top:4px;opacity:1;color:${dark ? '#f87171' : '#b91c1c'}">Anomaly: typical for this month ≈ ${fmt(a.expected, digits || 1)}</div>` : ''
        }`
      },
    })
  }, [trend.data, insights.data, granularity, dark, label, color, metric, unit, digits])

  // ---------------------------------------------------------- year over year
  const years = useMemo(() => [...new Set((heat.data?.year_month ?? []).map((c) => c.year))].sort(), [heat.data])
  const yoyChart = useMemo(() => {
    const cells = heat.data?.year_month ?? []
    return lineOption({
      dark,
      x: MONTHS,
      series: years.map((year, i) => ({
        name: String(year),
        color: seriesColor(i, dark),
        data: MONTHS.map((_, m) => cells.find((c) => c.year === year && c.month === m + 1)?.mean ?? null),
      })),
      yName: metricTitle(metric),
      unit,
      digits: digits || 1,
      references: referencesFor(metric),
      showSymbols: true,
      aqi: metric === 'aqi',
    })
  }, [heat.data, years, dark, metric, unit, digits])

  // ---------------------------------------------------------- heatmaps
  const allMeans = useMemo(() => (heat.data?.year_month ?? []).map((c) => c.mean), [heat.data])
  const scale = scaleFor(metric, allMeans)

  const yearMonthChart = useMemo(
    () =>
      matrixOption({
        dark,
        xLabels: MONTHS,
        yLabels: years.map(String),
        cells: (heat.data?.year_month ?? []).map((c) => [c.month - 1, years.indexOf(c.year), c.mean, `${fmtInt(c.n)} station-days`]),
        scale: scale.kind,
        range: scale.range,
        unit,
        digits,
        cellLabels: true,
        yLabelWidth: 50,
        valueLabel: `Mean ${label}`,
      }),
    [heat.data, years, dark, scale.kind, scale.range, unit, digits, label]
  )

  const seasonYearChart = useMemo(
    () =>
      matrixOption({
        dark,
        xLabels: years.map(String),
        yLabels: SEASON_ORDER.map((s) => SEASON_LABEL[s]),
        cells: (heat.data?.season_year ?? []).map((c) => [years.indexOf(c.year), SEASON_ORDER.indexOf(c.season), c.mean, `${fmtInt(c.n)} station-days`]),
        scale: scale.kind,
        range: scale.range,
        unit,
        digits,
        cellLabels: true,
        yLabelWidth: 90,
        valueLabel: `Mean ${label}`,
      }),
    [heat.data, years, dark, scale.kind, scale.range, unit, digits, label]
  )

  const weekdayChart = useMemo(() => {
    const cells = heat.data?.weekday_month ?? []
    const s = scaleFor(metric, cells.map((c) => c.mean))
    return matrixOption({
      dark,
      xLabels: MONTHS,
      yLabels: WEEKDAYS,
      cells: cells.map((c) => [c.month - 1, c.weekday - 1, c.mean, `${fmtInt(c.n)} station-days`]),
      scale: s.kind,
      range: s.range,
      unit,
      digits,
      cellLabels: true,
      yLabelWidth: 40,
      valueLabel: `Mean ${label}`,
    })
  }, [heat.data, dark, metric, unit, digits, label])

  const stationRows = heat.data?.stations.filter((s) => heat.data?.station_month.some((c) => c.station_id === s.id)) ?? []
  const stationMonthChart = useMemo(() => {
    const cells = heat.data?.station_month ?? []
    const s = scaleFor(metric, cells.map((c) => c.mean))
    const ids = stationRows.map((r) => r.id)
    return matrixOption({
      dark,
      xLabels: MONTHS,
      yLabels: stationRows.map((r) => r.short_name),
      cells: cells.map((c) => [c.month - 1, ids.indexOf(c.station_id), c.mean, `${fmtInt(c.n)} station-days`]),
      scale: s.kind,
      range: s.range,
      unit,
      digits,
      yLabelWidth: 190,
      valueLabel: `Mean ${label}`,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heat.data, dark, metric, unit, digits, label])

  // calendar: one year at a time
  const calendarYears = useMemo(() => [...new Set((heat.data?.daily ?? []).map((d) => Number(d.date.slice(0, 4))))].sort(), [heat.data])
  const [calendarYear, setCalendarYear] = useState<number | null>(null)
  useEffect(() => {
    if (calendarYears.length && (calendarYear === null || !calendarYears.includes(calendarYear))) {
      setCalendarYear(calendarYears[calendarYears.length - 1])
    }
  }, [calendarYears, calendarYear])
  const calendarDays = useMemo(
    () => (heat.data?.daily ?? []).filter((d) => calendarYear !== null && d.date.startsWith(String(calendarYear)) && d.mean !== null),
    [heat.data, calendarYear]
  )
  const calendarChart = useMemo(() => {
    const s = scaleFor(metric, (heat.data?.daily ?? []).map((d) => d.mean))
    return calendarOption({
      dark,
      year: calendarYear ?? 2024,
      days: calendarDays.map((d) => [d.date, d.mean as number]),
      scale: s.kind,
      range: s.range,
      unit,
      digits,
      label: `Network mean ${label}`,
    })
  }, [calendarDays, calendarYear, heat.data, dark, metric, unit, digits, label])

  // ---------------------------------------------------------- categories over time
  const categoryChart = useMemo(() => {
    const rows = monthlyCategories.data?.categories ?? []
    return categoryStackOption({
      dark,
      x: rows.map((r) => fmtPeriod(r.period, 'month')),
      counts: rows.map((r) => r.counts),
      percent: percent === 'share',
    })
  }, [monthlyCategories.data, dark, percent])

  // ---------------------------------------------------------- distribution
  const histChart = useMemo(() => {
    const h = dist.data?.histogram
    return histogramOption({
      dark,
      bins: h?.bins ?? [],
      overflow: h?.overflow ?? null,
      color,
      unit: metric === 'aqi' ? 'AQI' : unit,
      references: metric === 'aqi' ? [] : NAAQS_24H[metric] ? [{ value: NAAQS_24H[metric]!, label: 'NAAQS' }] : [],
      colorFor: metric === 'aqi' ? (from) => CATEGORY_COLOR[categoryOf(from + 0.5) ?? 'Good'] : undefined,
    })
  }, [dist.data, dark, color, unit, metric])

  const boxChart = useMemo(() => {
    const groups = dist.data?.groups ?? []
    return boxplotOption({
      dark,
      labels: groups.map((g) => g.label.replace(/ \(.*\)$/, '')),
      boxes: groups.map((g) => [g.whisker_low ?? 0, g.q1 ?? 0, g.median ?? 0, g.q3 ?? 0, g.whisker_high ?? 0]),
      extra: groups.map((g) => ({ n: g.n, mean: g.mean, outliersHigh: g.outliers_high, outliersLow: g.outliers_low, sub: g.district })),
      color,
      unit,
      digits: digits || 1,
      references: referencesFor(metric),
      horizontal: group === 'station',
    })
  }, [dist.data, dark, color, unit, digits, metric, group])

  const scaleNote =
    metric === 'aqi'
      ? 'Colours follow the CPCB AQI categories.'
      : `Colour scale runs from 0 to the 95th percentile of the cells shown (darker = higher ${label}).`
  const empty = (has: boolean | undefined) => (has === false ? `No ${label} measurements for this selection.` : null)

  return (
    <div>
      <PageHeader
        title={`${label} trends & seasonality`}
        description="How pollution changes over time: long-term trends, seasonal cycles, unusual days and the distribution of daily values. Change the pollutant with ‘Show’."
      />
      <FilterBar />

      <div className="mt-4 space-y-4">
        <ChartCard
          title={`${label} over time`}
          subtitle={
            granularity === 'day'
              ? `Daily network mean. Red dots mark statistically unusual days (${insights.data?.anomalies.length ?? 0} found). Drag the slider to zoom.`
              : `Mean of all measured station-days per ${granularity}.`
          }
          method="The network mean for a period averages every station-day with a measurement. Anomalies are days whose network mean is more than 3.5 robust standard deviations (median absolute deviation) above the typical value for that calendar month, so normal winter peaks are not flagged."
          state={trend}
          empty={empty(trend.data && trend.data.periods.length > 0)}
          actions={
            <Segmented
              label="Time step"
              value={granularity}
              onChange={setGranularity}
              options={[
                { value: 'day', label: 'Daily' },
                { value: 'week', label: 'Weekly' },
                { value: 'month', label: 'Monthly' },
                { value: 'year', label: 'Yearly' },
              ]}
            />
          }
          bodyHeight={360}
          table={{
            columns: [
              { key: 'period', label: 'Period', render: (r) => fmtPeriod(r.period, granularity) },
              { key: 'value', label: metricTitle(metric), align: 'right', render: (r) => fmt(r.value, digits || 1), sortValue: (r) => r.value },
              { key: 'n', label: 'Station-days', align: 'right', render: (r) => fmtInt(r.n) },
              { key: 'stations', label: 'Stations', align: 'right' },
            ],
            rows: (trend.data?.periods ?? []).map((p) => ({ period: p.period, value: p[metric] ?? null, n: p.n, stations: p.stations })),
          }}
        >
          <EChart option={seriesChart} height={360} ariaLabel={`Line chart of ${label} over time`} />
        </ChartCard>

        <div className="grid gap-4 xl:grid-cols-2">
          <ChartCard
            title="Year-on-year monthly pattern"
            subtitle="Monthly mean for each year, to compare seasons across years"
            method="Mean of all measured station-days in each month of each year. Years start in 2019, when continuous measurements begin for most stations; early years cover fewer stations."
            state={heat}
            empty={empty(heat.data && years.length > 0)}
            table={{
              columns: [
                { key: 'year', label: 'Year' },
                ...MONTHS.map((m, i) => ({ key: m, label: m, align: 'right' as const, render: (r: Record<string, unknown>) => fmt((r.values as (number | null)[])[i], digits) })),
              ],
              rows: years.map((year) => ({
                year,
                values: MONTHS.map((_, m) => heat.data?.year_month.find((c) => c.year === year && c.month === m + 1)?.mean ?? null),
              })),
            }}
          >
            <EChart option={yoyChart} height={320} ariaLabel={`Line chart comparing monthly ${label} by year`} />
          </ChartCard>

          <ChartCard
            title="Monthly intensity by year"
            subtitle={scaleNote}
            method="Each cell is the mean of all measured station-days in that month and year. Empty cells had no measurements."
            state={heat}
            empty={empty(heat.data && years.length > 0)}
            bodyHeight={320}
            table={{
              columns: [
                { key: 'year', label: 'Year' },
                { key: 'month', label: 'Month', render: (r) => MONTHS[r.month - 1] },
                { key: 'mean', label: metricTitle(metric), align: 'right', render: (r) => fmt(r.mean, digits) },
                { key: 'n', label: 'Station-days', align: 'right', render: (r) => fmtInt(r.n) },
              ],
              rows: heat.data?.year_month ?? [],
            }}
          >
            <EChart option={yearMonthChart} height={Math.max(220, years.length * 34 + 90)} ariaLabel={`Heatmap of ${label} by year and month`} />
          </ChartCard>
        </div>

        <ChartCard
          title="Daily calendar"
          subtitle={`Network mean ${label} for each day of the year. ${scaleNote}`}
          method="Mean of all stations reporting that day. Grey days had no measurement in the selection."
          state={heat}
          empty={empty(heat.data && calendarYears.length > 0)}
          actions={
            calendarYears.length > 1 && calendarYear !== null ? (
              <Segmented
                label="Calendar year"
                value={String(calendarYear)}
                onChange={(y) => setCalendarYear(Number(y))}
                options={calendarYears.map((y) => ({ value: String(y), label: String(y) }))}
              />
            ) : undefined
          }
          bodyHeight={230}
          table={{
            columns: [
              { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
              { key: 'mean', label: metricTitle(metric), align: 'right', render: (r) => fmt(r.mean, digits) },
              { key: 'stations', label: 'Stations', align: 'right' },
            ],
            rows: calendarDays,
          }}
        >
          <EChart option={calendarChart} height={230} ariaLabel={`Calendar heatmap of daily ${label} in ${calendarYear}`} />
        </ChartCard>

        <div className="grid gap-4 xl:grid-cols-2">
          <ChartCard
            title="Seasonal comparison"
            subtitle="Mean by IMD season and year"
            method="Seasons follow the India Meteorological Department: winter Jan–Feb, pre-monsoon Mar–May, monsoon Jun–Sep, post-monsoon Oct–Dec. Means are weighted by the number of station-days."
            state={heat}
            empty={empty(heat.data && years.length > 0)}
            bodyHeight={260}
            table={{
              columns: [
                { key: 'season', label: 'Season', render: (r) => SEASON_LABEL[r.season as SeasonKey] },
                { key: 'year', label: 'Year' },
                { key: 'mean', label: metricTitle(metric), align: 'right', render: (r) => fmt(r.mean, digits) },
                { key: 'n', label: 'Station-days', align: 'right', render: (r) => fmtInt(r.n) },
              ],
              rows: heat.data?.season_year ?? [],
            }}
          >
            <EChart option={seasonYearChart} height={260} ariaLabel={`Heatmap of ${label} by season and year`} />
          </ChartCard>

          <ChartCard
            title="Day of week × month"
            subtitle="Does pollution follow a weekly cycle (traffic, work days)?"
            method="Mean of all measured station-days for each weekday in each calendar month, across the selected years."
            state={heat}
            empty={empty(heat.data && heat.data.weekday_month.length > 0)}
            bodyHeight={300}
            table={{
              columns: [
                { key: 'weekday', label: 'Weekday', render: (r) => WEEKDAYS[r.weekday - 1] },
                { key: 'month', label: 'Month', render: (r) => MONTHS[r.month - 1] },
                { key: 'mean', label: metricTitle(metric), align: 'right', render: (r) => fmt(r.mean, digits) },
                { key: 'n', label: 'Station-days', align: 'right', render: (r) => fmtInt(r.n) },
              ],
              rows: heat.data?.weekday_month ?? [],
            }}
          >
            <EChart option={weekdayChart} height={300} ariaLabel={`Heatmap of ${label} by weekday and month`} />
          </ChartCard>
        </div>

        <ChartCard
          title="Seasonal profile by station"
          subtitle={`Mean ${label} for each calendar month at each station. ${scaleNote}`}
          method="Each cell is the mean of a station's measured days in that calendar month, across the selected years. Stations are grouped by district."
          state={heat}
          empty={empty(heat.data && stationRows.length > 0)}
          bodyHeight={Math.max(260, stationRows.length * 20 + 90)}
          table={{
            columns: [
              { key: 'station', label: 'Station' },
              ...MONTHS.map((m, i) => ({ key: m, label: m, align: 'right' as const, render: (r: Record<string, unknown>) => fmt((r.values as (number | null)[])[i], digits) })),
            ],
            rows: stationRows.map((s) => ({
              station: s.short_name,
              values: MONTHS.map((_, i) => heat.data?.station_month.find((c) => c.station_id === s.id && c.month === i + 1)?.mean ?? null),
            })),
          }}
        >
          <EChart option={stationMonthChart} height={Math.max(260, stationRows.length * 20 + 90)} ariaLabel={`Heatmap of ${label} by station and month`} />
        </ChartCard>

        <ChartCard
          title="AQI category mix over time"
          subtitle="Station-days in each CPCB category, per month"
          method="Counts station-days by their daily AQI category. Station-days without enough pollutants for an AQI are not counted. The number of reporting stations changes over time, so compare shares rather than counts between years."
          state={monthlyCategories}
          empty={monthlyCategories.data && !monthlyCategories.data.categories.length ? 'No AQI values for this selection.' : null}
          actions={
            <Segmented
              label="Scale"
              value={percent}
              onChange={setPercent}
              options={[
                { value: 'share', label: 'Share' },
                { value: 'count', label: 'Days' },
              ]}
            />
          }
          bodyHeight={340}
          table={{
            columns: [
              { key: 'period', label: 'Month', render: (r) => fmtPeriod(r.period, 'month') },
              ...(['Good', 'Satisfactory', 'Moderate', 'Poor', 'Very Poor', 'Severe'] as const).map((c) => ({
                key: c,
                label: c,
                align: 'right' as const,
                render: (r: { counts: Record<string, number> }) => fmtInt(r.counts[c]),
                sortValue: (r: { counts: Record<string, number> }) => r.counts[c],
              })),
            ],
            rows: monthlyCategories.data?.categories ?? [],
          }}
        >
          <EChart option={categoryChart} height={340} ariaLabel="Stacked column chart of AQI categories per month" />
        </ChartCard>

        <div className="grid gap-4 xl:grid-cols-2">
          <ChartCard
            title={`Distribution of daily ${label}`}
            subtitle={
              dist.data?.summary.n
                ? `${fmtInt(dist.data.summary.n)} station-days · median ${fmt(dist.data.summary.median, digits)} · 95th percentile ${fmt(dist.data.summary.p95, digits)}`
                : 'Frequency of daily values'
            }
            method={
              metric === 'aqi'
                ? 'Station-days grouped into 25-point AQI bins, coloured by CPCB category.'
                : 'Station-days grouped into equal bins up to the 99th percentile; values above it are combined in the last (grey) bar so a few extreme readings do not stretch the axis.'
            }
            state={dist}
            empty={empty(dist.data ? dist.data.summary.n > 0 : undefined)}
            table={{
              columns: [
                { key: 'from', label: 'From', align: 'right', render: (r) => fmt(r.from, 1) },
                { key: 'to', label: 'To', align: 'right', render: (r) => (r.to === null ? 'and above' : fmt(r.to, 1)) },
                { key: 'count', label: 'Station-days', align: 'right', render: (r) => fmtInt(r.count) },
              ],
              rows: [
                ...(dist.data?.histogram?.bins ?? []),
                ...(dist.data?.histogram?.overflow?.count ? [{ from: dist.data.histogram.overflow.from, to: null, count: dist.data.histogram.overflow.count }] : []),
              ],
            }}
          >
            <EChart option={histChart} height={320} ariaLabel={`Histogram of daily ${label}`} />
          </ChartCard>

          <ChartCard
            title={`Spread of daily ${label} by ${group}`}
            subtitle="Box: middle 50% of days · line: median · whiskers: 1.5 × IQR"
            method="Tukey box plots of station-day values. Outliers beyond the whiskers are counted in the tooltip rather than drawn individually."
            state={dist}
            empty={empty(dist.data ? dist.data.groups.length > 0 : undefined)}
            actions={
              <Segmented
                label="Group by"
                value={group}
                onChange={setGroup}
                options={[
                  { value: 'month', label: 'Month' },
                  { value: 'season', label: 'Season' },
                  { value: 'year', label: 'Year' },
                  { value: 'station', label: 'Station' },
                ]}
              />
            }
            bodyHeight={group === 'station' ? Math.max(320, (dist.data?.groups.length ?? 0) * 20 + 40) : 320}
            table={{
              columns: [
                { key: 'label', label: group[0].toUpperCase() + group.slice(1) },
                { key: 'n', label: 'Days', align: 'right', render: (r) => fmtInt(r.n) },
                { key: 'q1', label: 'Q1', align: 'right', render: (r) => fmt(r.q1, digits) },
                { key: 'median', label: 'Median', align: 'right', render: (r) => fmt(r.median, digits) },
                { key: 'q3', label: 'Q3', align: 'right', render: (r) => fmt(r.q3, digits) },
                { key: 'max', label: 'Max', align: 'right', render: (r) => fmt(r.max, digits) },
              ],
              rows: dist.data?.groups ?? [],
            }}
          >
            <EChart
              option={boxChart}
              height={group === 'station' ? Math.max(320, (dist.data?.groups.length ?? 0) * 20 + 40) : 320}
              ariaLabel={`Box plot of ${label} by ${group}`}
            />
          </ChartCard>
        </div>
      </div>
    </div>
  )
}
