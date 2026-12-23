import { useMemo, useState } from 'react'
import { useAnalytics } from '@/lib/analytics/useAnalytics'
import {
  METRIC_LABEL,
  METRIC_UNIT,
  NAAQS_24H,
  POLLUTANTS,
  VARIABLES,
  WEATHER,
  WHO_24H,
  fmt,
  fmtInt,
  fmtMonth,
  fmtPct,
  metricColor,
  metricTitle,
  pollutantName,
} from '@/lib/analytics/format'
import type { Correlation, Overview, PollutantKey, Stations, Trend, VariableKey, WeatherKey } from '@/lib/analytics/types'
import { ChartCard } from '@/components/analytics/ChartCard'
import { EChart, type ChartOption } from '@/components/analytics/EChart'
import { FilterBar } from '@/components/analytics/FilterBar'
import { PageHeader, ScopeLine } from '@/components/analytics/PageParts'
import { densityOption, lineOption, matrixOption } from '@/components/analytics/charts'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useFilterQuery, useIsDark } from '@/lib/analytics/hooks'

const LIMITED: PollutantKey[] = ['pm25', 'pm10', 'no2', 'so2', 'nh3']

type LooseOption = Record<string, unknown> & { series?: Record<string, unknown>[] }

/** 70 px card charts: no axis labels (the card states median and p95); tooltip and the NAAQS line stay */
function sparkline(option: ChartOption): ChartOption {
  const o = option as LooseOption
  return {
    ...o,
    grid: { left: 2, right: 2, top: 6, bottom: 2 },
    xAxis: { ...(o.xAxis as object), axisLabel: { show: false } },
    yAxis: { ...(o.yAxis as object), axisLabel: { show: false }, splitLine: { show: false } },
    series: (o.series ?? []).map((series) => ({
      ...series,
      markLine: series.markLine ? { ...(series.markLine as object), label: { show: false } } : undefined,
    })),
  }
}

export function PollutantsPage() {
  const dark = useIsDark()
  const { query } = useFilterQuery()
  const [x, setX] = useState<VariableKey>('pm25')
  const [y, setY] = useState<VariableKey>('wind_speed')

  const overview = useAnalytics<Overview>('overview', query)
  const monthly = useAnalytics<Trend>('trend', { ...query, granularity: 'month', fields: [...POLLUTANTS, ...WEATHER] })
  const stations = useAnalytics<Stations>('stations', { ...query, metric: 'aqi' })
  const correlation = useAnalytics<Correlation>('correlation', { ...query, x, y: y === x ? undefined : y })

  const o = overview.data
  const periods = useMemo(() => monthly.data?.periods ?? [], [monthly.data])

  const sparkOptions = useMemo(
    () =>
      Object.fromEntries(
        [...POLLUTANTS, ...WEATHER].map((key) => [
          key,
          lineOption({
            dark,
            x: periods.map((p) => fmtMonth(p.period)),
            series: [{ name: METRIC_LABEL[key], color: metricColor(key, dark), data: periods.map((p) => p[key] ?? null) }],
            unit: METRIC_UNIT[key],
            digits: key === 'co' ? 2 : 1,
            references: NAAQS_24H[key as PollutantKey] ? [{ value: NAAQS_24H[key as PollutantKey]!, label: 'NAAQS' }] : [],
            showSymbols: false,
          }),
        ])
      ),
    [periods, dark]
  )

  // Station x pollutant, as a multiple of the NAAQS 24-hour limit
  const stationList = useMemo(() => (stations.data?.stations ?? []).filter((s) => s.days_with_data > 0), [stations.data])
  const burdenChart = useMemo(
    () =>
      matrixOption({
        dark,
        xLabels: LIMITED.map((p) => METRIC_LABEL[p]),
        yLabels: stationList.map((s) => s.short_name),
        cells: stationList.flatMap((s, yi) =>
          LIMITED.map((p, xi) => {
            const mean = s.averages[p]
            const ratio = mean === null ? null : mean / NAAQS_24H[p]!
            return [xi, yi, ratio, mean === null ? 'not measured' : `mean ${fmt(mean, 1)} ${METRIC_UNIT[p]} (limit ${NAAQS_24H[p]})`] as [number, number, number | null, string]
          })
        ),
        scale: 'diverging',
        range: [0, 2],
        unit: '× limit',
        digits: 2,
        cellLabels: true,
        yLabelWidth: 190,
        valueLabel: 'Mean ÷ NAAQS limit',
      }),
    [stationList, dark]
  )

  const vars = useMemo(() => correlation.data?.variables ?? [], [correlation.data])
  const corrChart = useMemo(() => {
    const keys = vars.map((v) => v.key)
    const cells: [number, number, number | null, string][] = []
    for (const m of correlation.data?.matrix ?? []) {
      const xi = keys.indexOf(m.x)
      const yi = keys.indexOf(m.y)
      const extra = `${fmtInt(m.n)} station-day pairs`
      cells.push([xi, yi, m.rho, extra])
      if (xi !== yi) cells.push([yi, xi, m.rho, extra])
    }
    return matrixOption({
      dark,
      xLabels: vars.map((v) => METRIC_LABEL[v.key]),
      yLabels: vars.map((v) => METRIC_LABEL[v.key]),
      cells,
      scale: 'diverging',
      range: [-1, 1],
      unit: '',
      digits: 2,
      cellLabels: true,
      yLabelWidth: 110,
      valueLabel: 'Spearman ρ',
    })
  }, [correlation.data, vars, dark])

  const scatter = correlation.data?.scatter
  const densityChart = useMemo(
    () =>
      scatter
        ? densityOption({
            dark,
            xEdges: scatter.x_edges,
            yEdges: scatter.y_edges,
            cells: scatter.cells,
            xName: metricTitle(scatter.x),
            yName: metricTitle(scatter.y),
          })
        : {},
    [scatter, dark]
  )

  const strongest = useMemo(() => {
    return (correlation.data?.matrix ?? [])
      .filter((m) => m.x !== m.y && m.rho !== null)
      .sort((a, b) => Math.abs(b.rho!) - Math.abs(a.rho!))
      .slice(0, 3)
  }, [correlation.data])

  return (
    <div>
      <PageHeader
        title="Pollutant analysis"
        description="Concentrations of each measured pollutant, how they compare with national limits, how they vary between stations, and how they move with each other and with the weather."
      />
      <FilterBar showMetric={false} />

      <div className="mt-4 space-y-4">
        <ScopeLine overview={o} />

        <section aria-label="Pollutant summaries" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {POLLUTANTS.map((key) => {
            const stats = o?.metrics[key]
            const limit = NAAQS_24H[key]
            return (
              <div key={key} data-reveal className="surface surface-interactive flex flex-col p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-neutral-50">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: metricColor(key, dark) }} aria-hidden />
                    {METRIC_LABEL[key]}
                  </h3>
                  <span className="text-xs text-neutral-500">{METRIC_UNIT[key]}</span>
                </div>
                {overview.loading ? (
                  <div className="mt-3 h-16 animate-pulse rounded-lg bg-neutral-100 dark:bg-neutral-800/70" />
                ) : (
                  <>
                    <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-neutral-900 dark:text-neutral-50">
                      {fmt(stats?.mean, key === 'co' ? 2 : 1)}
                      <span className="ml-1.5 text-xs font-normal text-neutral-500">mean</span>
                    </p>
                    <dl className="mt-1 grid grid-cols-3 gap-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                      <div><dt>Median</dt><dd className="font-medium text-neutral-800 dark:text-neutral-200">{fmt(stats?.median, key === 'co' ? 2 : 1)}</dd></div>
                      <div><dt>95th pct</dt><dd className="font-medium text-neutral-800 dark:text-neutral-200">{fmt(stats?.p95, key === 'co' ? 2 : 1)}</dd></div>
                      <div><dt>Days</dt><dd className="font-medium text-neutral-800 dark:text-neutral-200">{fmtInt(stats?.n)}</dd></div>
                    </dl>
                    <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-300">
                      {limit
                        ? <>Above NAAQS ({limit}) on <b>{fmtPct(stats?.exceed_pct)}</b> of days{WHO_24H[key] ? <span className="text-neutral-400"> · WHO guideline {WHO_24H[key]}</span> : null}</>
                        : <span className="text-neutral-500">No 24-hour limit (8-hour standard)</span>}
                    </p>
                  </>
                )}
                <EChart option={sparkline(sparkOptions[key])} height={70} ariaLabel={`Monthly ${METRIC_LABEL[key]} trend`} className="mt-2" />
              </div>
            )
          })}
          <div data-reveal className="flex flex-col justify-center rounded-card border border-dashed border-neutral-300 bg-neutral-50/60 p-4 text-[13px] leading-relaxed text-neutral-600 dark:border-white/[0.1] dark:bg-white/[0.02] dark:text-neutral-400">
            <p className="font-medium text-neutral-800 dark:text-neutral-200">Reading these cards</p>
            <p className="mt-1">
              Each mini chart shows the monthly mean on its own scale. Pollutants have different units (CO is in mg/m³), so they are never drawn on a shared axis.
            </p>
          </div>
        </section>

        <div className="grid gap-4 xl:grid-cols-5">
          <ChartCard
            className="xl:col-span-3"
            title="Pollution burden by station"
            subtitle="Station mean as a multiple of each pollutant's NAAQS 24-hour limit. Red: above the limit on average · blue: below."
            method="For each station, the mean of its measured daily values divided by the NAAQS (2009) 24-hour limit: PM2.5 60, PM10 100, NO₂ 80, SO₂ 80, NH₃ 400 µg/m³. 1.0 means the average day sits exactly at the limit. CO and O₃ have only 8-hour limits and are left out."
            state={stations}
            empty={stations.data && !stationList.length ? 'No stations with measurements in this selection.' : null}
            bodyHeight={Math.max(300, stationList.length * 20 + 90)}
            table={{
              columns: [
                { key: 'short_name', label: 'Station' },
                { key: 'district', label: 'District' },
                ...LIMITED.map((p) => ({
                  key: p,
                  label: metricTitle(p),
                  align: 'right' as const,
                  render: (r: (typeof stationList)[number]) => fmt(r.averages[p], 1),
                  sortValue: (r: (typeof stationList)[number]) => r.averages[p],
                })),
              ],
              rows: stationList,
            }}
          >
            <EChart option={burdenChart} height={Math.max(300, stationList.length * 20 + 90)} ariaLabel="Heatmap of station mean concentration relative to NAAQS limits" />
          </ChartCard>

          <div className="space-y-4 xl:col-span-2">
            <ChartCard
              title="Which pollutant sets the AQI"
              subtitle="Share of station-days where each pollutant had the highest sub-index"
              method="The CPCB AQI is the highest of the pollutant sub-indices; that pollutant is the day's dominant pollutant."
              state={overview}
              bodyHeight={180}
              table={{
                columns: [
                  { key: 'pollutant', label: 'Pollutant', render: (r) => pollutantName(r.pollutant) },
                  { key: 'count', label: 'Station-days', align: 'right', render: (r) => fmtInt(r.count) },
                  { key: 'share', label: 'Share', align: 'right', render: (r) => fmtPct(r.share) },
                ],
                rows: o?.dominant_pollutants ?? [],
              }}
            >
              <ul className="space-y-2 px-2 py-2">
                {(o?.dominant_pollutants ?? []).map((d) => (
                  <li key={d.pollutant} className="flex items-center gap-3 text-sm">
                    <span className="w-12 shrink-0 font-medium text-neutral-800 dark:text-neutral-200">{pollutantName(d.pollutant)}</span>
                    <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                      <span className="aq-bar block h-full rounded-full" style={{ width: `${d.share ?? 0}%`, background: metricColor(d.pollutant, dark) }} />
                    </span>
                    <span className="w-14 shrink-0 text-right tabular-nums text-neutral-600 dark:text-neutral-300">{fmtPct(d.share)}</span>
                  </li>
                ))}
              </ul>
            </ChartCard>

            <ChartCard title="Strongest relationships" subtitle="Largest Spearman correlations in this selection" state={correlation} bodyHeight={150}>
              <ul className="space-y-2 px-2 py-2 text-sm">
                {strongest.map((m) => (
                  <li key={`${m.x}-${m.y}`} className="flex items-center justify-between gap-3">
                    <span className="text-neutral-800 dark:text-neutral-200">
                      {METRIC_LABEL[m.x]} ↔ {METRIC_LABEL[m.y]}
                    </span>
                    <span className="tabular-nums text-neutral-600 dark:text-neutral-300">
                      ρ = {fmt(m.rho, 2)} <span className="text-xs text-neutral-400">({m.rho! > 0 ? 'rise together' : 'move oppositely'})</span>
                    </span>
                  </li>
                ))}
              </ul>
            </ChartCard>
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <ChartCard
            title="Correlation matrix"
            subtitle="Spearman rank correlation between pollutants and station weather (−1 to +1)"
            method={correlation.data?.method ?? 'Spearman rank correlation.'}
            state={correlation}
            bodyHeight={420}
            table={{
              columns: [
                { key: 'x', label: 'Variable A', render: (r) => METRIC_LABEL[r.x as VariableKey] },
                { key: 'y', label: 'Variable B', render: (r) => METRIC_LABEL[r.y as VariableKey] },
                { key: 'rho', label: 'ρ', align: 'right', render: (r) => fmt(r.rho, 2) },
                { key: 'n', label: 'Pairs', align: 'right', render: (r) => fmtInt(r.n) },
              ],
              rows: (correlation.data?.matrix ?? []).filter((m) => m.x !== m.y),
            }}
          >
            <EChart option={corrChart} height={420} ariaLabel="Correlation matrix heatmap" />
          </ChartCard>

          <ChartCard
            title="Relationship explorer"
            subtitle={
              scatter
                ? `${fmtInt(scatter.n)} station-days · Spearman ρ = ${fmt(scatter.spearman_rho, 2)} · Pearson r = ${fmt(scatter.pearson_r, 2)} · fit: ${METRIC_LABEL[scatter.y]} ≈ ${fmt(scatter.fit.intercept, 2)} ${scatter.fit.slope < 0 ? '−' : '+'} ${fmt(Math.abs(scatter.fit.slope), 4)} × ${METRIC_LABEL[scatter.x]}`
                : 'Pick two different variables'
            }
            method={`A 2-D histogram: each cell counts station-days falling in that range of both variables (darker = more days). The axes cover the 0.5th–99.5th percentiles${scatter ? `; ${fmtInt(scatter.outside_range)} station-days outside that range are left out of the picture but included in the statistics` : ''}.`}
            state={correlation}
            empty={x === y ? 'Choose two different variables.' : correlation.data && !scatter ? 'Not enough days where both variables were measured.' : null}
            actions={
              <div className="flex items-center gap-1.5">
                <VariableSelect value={x} onChange={setX} label="X axis" />
                <span className="text-xs text-neutral-400">vs</span>
                <VariableSelect value={y} onChange={setY} label="Y axis" />
              </div>
            }
            bodyHeight={420}
          >
            <EChart option={densityChart} height={420} ariaLabel={`Density plot of ${METRIC_LABEL[x]} against ${METRIC_LABEL[y]}`} />
          </ChartCard>
        </div>

        <ChartCard
          title="Meteorology at the stations"
          subtitle="Monthly means of temperature, humidity and wind speed recorded by the monitoring stations"
          method="Daily means from each station's own sensors (AT, RH, WS). Rainfall is not shown: the CPCB daily exports record it inconsistently between stations."
          state={monthly}
          bodyHeight={190}
        >
          <div className="grid gap-4 md:grid-cols-3">
            {WEATHER.map((key: WeatherKey) => (
              <div key={key}>
                <p className="px-2 text-xs font-medium text-neutral-600 dark:text-neutral-300">
                  {metricTitle(key)} · mean {fmt(o?.weather[key]?.mean, 1)}
                </p>
                <EChart option={{ ...sparkOptions[key], grid: { left: 4, right: 8, top: 12, bottom: 4, containLabel: true } }} height={160} ariaLabel={`Monthly ${METRIC_LABEL[key]}`} />
              </div>
            ))}
          </div>
        </ChartCard>
      </div>
    </div>
  )
}

function VariableSelect({ value, onChange, label }: { value: VariableKey; onChange: (v: VariableKey) => void; label: string }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as VariableKey)}>
      <SelectTrigger aria-label={label} className="h-8 w-[130px] text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {VARIABLES.map((key) => (
          <SelectItem key={key} value={key} className="text-xs">
            {METRIC_LABEL[key]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
