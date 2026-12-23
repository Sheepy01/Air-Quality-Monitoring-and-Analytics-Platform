/**
 * ECharts option builders. One y-axis per chart (never dual-axis); hairline
 * grid; 2px lines; colour follows the entity (pollutant / year / category).
 */
import type { ChartOption } from './EChart'
import {
  BLUE_RAMP_DARK,
  BLUE_RAMP_LIGHT,
  CATEGORY_COLOR,
  CATEGORY_INK,
  CATEGORY_ORDER,
  DIVERGING_DARK,
  DIVERGING_LIGHT,
  HEAT_RAMP_DARK,
  HEAT_RAMP_LIGHT,
  NAAQS_24H,
  categoryOf,
  chartInk,
  fmt,
} from '@/lib/analytics/format'
import type { CategoryName, MetricKey } from '@/lib/analytics/types'

type Dark = boolean

export function tooltipBase(dark: Dark) {
  const ink = chartInk(dark)
  return {
    className: 'aq-tooltip',
    backgroundColor: dark ? 'rgba(28,34,31,0.96)' : 'rgba(255,255,255,0.97)',
    borderColor: dark ? 'rgba(255,255,255,0.08)' : '#e6e4de',
    borderWidth: 1,
    padding: [10, 12],
    textStyle: { color: ink.primary, fontSize: 12, fontFamily: '"Geist Variable", system-ui, sans-serif' },
    extraCssText: `border-radius: 12px; white-space: normal; box-shadow: ${dark ? '0 18px 40px -12px rgba(0,0,0,0.7)' : '0 16px 36px -14px rgba(22,27,25,0.28), 0 2px 6px rgba(22,27,25,0.06)'};`,
    transitionDuration: 0.18,
    confine: true,
  }
}

function valueAxis(dark: Dark, name?: string, extra: Record<string, unknown> = {}) {
  const ink = chartInk(dark)
  return {
    type: 'value',
    name,
    nameLocation: 'end',
    nameGap: 12,
    nameTextStyle: { color: ink.secondary, fontSize: 11, align: 'left' },
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: ink.secondary, fontSize: 11 },
    splitLine: { lineStyle: { color: ink.grid, width: 1 } },
    ...extra,
  }
}

function categoryAxis(dark: Dark, data: (string | number)[], extra: Record<string, unknown> = {}) {
  const ink = chartInk(dark)
  return {
    type: 'category',
    data,
    axisLine: { lineStyle: { color: ink.axis } },
    axisTick: { show: false },
    axisLabel: { color: ink.secondary, fontSize: 11, hideOverlap: true },
    ...extra,
  }
}

const esc = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)

function dot(color: string) {
  return `<span class="aqt-dot" style="background:${color}"></span>`
}

/**
 * Tooltip building blocks (styled by .aq-tooltip in index.css): a header, value
 * rows with a colour key, an AQI category chip and a muted note.
 */
export const tip = {
  head: (title: string, sub?: string) =>
    `<div class="aqt-h">${esc(title)}${sub ? `<span class="aqt-sub">${esc(sub)}</span>` : ''}</div>`,
  row: (label: string, value: string, color?: string, after = '') =>
    `<div class="aqt-r">${color ? dot(color) : ''}<span class="aqt-l">${esc(label)}</span><span class="aqt-v">${value}</span>${after}</div>`,
  note: (html: string) => `<div class="aqt-n">${html}</div>`,
  /** CPCB category chip for an AQI value */
  aqi: (value: number | null | undefined) => {
    const c = categoryOf(value)
    return c ? `<span class="aqt-chip" style="background:${CATEGORY_COLOR[c]};color:${CATEGORY_INK[c]}">${c}</span>` : ''
  },
  esc: (text: string) => esc(text),
}

/** Hex colour with alpha, for gradient stops */
function alpha(hex: string, a: number) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

export interface Reference {
  value: number
  label: string
}

/** Shared look of threshold lines (NAAQS / CPCB category limits) */
function referenceStyle(dark: Dark) {
  const ink = chartInk(dark)
  return {
    symbol: 'none',
    silent: true,
    lineStyle: { color: ink.reference, type: 'solid', width: 1, opacity: 0.7 },
    label: { color: ink.reference, fontSize: 10, position: 'insideEndTop', formatter: (p: { name: string }) => p.name },
  }
}

function referenceLines(dark: Dark, references: Reference[] = []) {
  if (!references.length) return undefined
  return { ...referenceStyle(dark), data: references.map((r) => ({ yAxis: r.value, name: r.label })) }
}

/** Vertical threshold lines for charts whose value axis is horizontal */
function referenceLinesX(dark: Dark, references: Reference[] = []) {
  if (!references.length) return undefined
  return { ...referenceStyle(dark), data: references.map((r) => ({ xAxis: r.value, name: r.label })) }
}

// ------------------------------------------------------------ line

export interface LineSeries {
  name: string
  color: string
  data: (number | null)[]
}

export function lineOption(opts: {
  dark: Dark
  x: string[]
  series: LineSeries[]
  yName?: string
  unit?: string
  digits?: number
  references?: Reference[]
  area?: boolean
  zoom?: boolean
  showSymbols?: boolean
  markers?: { index: number; label: string }[]
  tooltipExtra?: (index: number) => string
  /** Values are AQI: tooltips show the CPCB category */
  aqi?: boolean
}): ChartOption {
  const { dark, x, series, unit = '', digits = 1 } = opts
  const ink = chartInk(dark)
  const multi = series.length > 1
  return {
    grid: { left: 8, right: multi ? 16 : 24, top: multi ? 44 : 32, bottom: opts.zoom ? 56 : 8, containLabel: true },
    legend: multi
      ? { top: 0, left: 0, icon: 'roundRect', itemWidth: 12, itemHeight: 4, textStyle: { color: ink.secondary, fontSize: 11 } }
      : undefined,
    tooltip: {
      ...tooltipBase(dark),
      trigger: 'axis',
      axisPointer: { type: 'line', lineStyle: { color: ink.axis, type: [4, 3] }, z: 1 },
      formatter: (params: { dataIndex: number; seriesName: string; value: number | null; color: string }[]) => {
        if (!params.length) return ''
        const i = params[0].dataIndex
        const rows = params
          .map((p) => {
            const missing = p.value === null || p.value === undefined
            const value = missing ? '<span class="aqt-missing">no data</span>' : `${fmt(p.value, digits)}${unit ? `<span class="aqt-u">${unit}</span>` : ''}`
            return tip.row(p.seriesName, value, p.color, opts.aqi && !missing ? tip.aqi(p.value) : '')
          })
          .join('')
        const extra = opts.tooltipExtra ? opts.tooltipExtra(i) : ''
        return `${tip.head(x[i])}${rows}${extra ? tip.note(extra) : ''}`
      },
    },
    xAxis: categoryAxis(dark, x, { boundaryGap: false }),
    yAxis: valueAxis(dark, opts.yName),
    dataZoom: opts.zoom
      ? [
          { type: 'inside', throttle: 50 },
          {
            type: 'slider',
            height: 22,
            bottom: 8,
            borderColor: ink.grid,
            fillerColor: dark ? 'rgba(124,195,162,0.12)' : 'rgba(29,111,80,0.08)',
            handleStyle: { color: dark ? '#3e413d' : '#ffffff', borderColor: ink.axis },
            moveHandleStyle: { color: ink.axis },
            textStyle: { color: ink.secondary, fontSize: 10 },
            dataBackground: { lineStyle: { color: ink.axis }, areaStyle: { color: ink.grid } },
          },
        ]
      : undefined,
    series: series.map((s, index) => ({
      type: 'line',
      name: s.name,
      data: s.data,
      color: s.color,
      connectNulls: false,
      showSymbol: opts.showSymbols ?? x.length <= 24,
      symbol: 'circle',
      symbolSize: 6,
      itemStyle: { borderColor: ink.surface, borderWidth: 1.5 },
      lineStyle: { width: 2, cap: 'round', join: 'round' },
      areaStyle:
        opts.area && !multi
          ? {
              color: {
                type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                colorStops: [
                  { offset: 0, color: alpha(s.color, dark ? 0.22 : 0.16) },
                  { offset: 1, color: alpha(s.color, 0) },
                ],
              },
            }
          : undefined,
      emphasis: { focus: multi ? 'series' : 'none', scale: 1.6 },
      markLine: index === 0 ? referenceLines(dark, opts.references) : undefined,
      markPoint:
        index === 0 && opts.markers?.length
          ? {
              symbol: 'circle',
              symbolSize: 9,
              itemStyle: { color: ink.reference, borderColor: ink.surface, borderWidth: 2 },
              label: { show: false },
              data: opts.markers.map((m) => ({ coord: [m.index, s.data[m.index]], name: m.label })),
              tooltip: { show: false },
            }
          : undefined,
    })),
  }
}

// ------------------------------------------------------------ horizontal bars (ranking)

export function rankingOption(opts: {
  dark: Dark
  labels: string[]
  values: (number | null)[]
  color: string
  highlight?: boolean[]
  unit?: string
  digits?: number
  references?: Reference[]
  tooltip?: (index: number) => string
}): ChartOption {
  const { dark, labels, values, color, unit = '', digits = 1 } = opts
  const ink = chartInk(dark)
  return {
    grid: { left: 8, right: 48, top: 8, bottom: 8, containLabel: true },
    tooltip: {
      ...tooltipBase(dark),
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: dark ? 'rgba(124,195,162,0.06)' : 'rgba(29,111,80,0.05)' } },
      formatter: (params: { dataIndex: number }[]) => {
        const i = params[0]?.dataIndex ?? 0
        return opts.tooltip
          ? opts.tooltip(i)
          : `${tip.head(labels[i])}${tip.row('Value', `${fmt(values[i], digits)}${unit ? `<span class="aqt-u">${unit}</span>` : ''}`, color)}`
      },
    },
    xAxis: valueAxis(dark, undefined, { splitNumber: 4 }),
    yAxis: categoryAxis(dark, labels, {
      inverse: true,
      axisLine: { show: false },
      axisLabel: { color: ink.primary, fontSize: 11, width: 170, overflow: 'truncate' },
    }),
    series: [
      {
        type: 'bar',
        data: values.map((v, i) => ({
          value: v,
          itemStyle: { color: opts.highlight && !opts.highlight[i] ? ink.muted : color, borderRadius: [0, 4, 4, 0] },
        })),
        barMaxWidth: 14,
        barCategoryGap: '30%',
        animationDelay: (i: number) => Math.min(i * 18, 500),
        label: {
          show: true,
          position: 'right',
          color: ink.secondary,
          fontSize: 10,
          // surface-coloured halo keeps values legible where they cross a threshold line
          textBorderColor: ink.surface,
          textBorderWidth: 3,
          formatter: (p: { value: number | null }) => (p.value === null ? '' : fmt(p.value, digits)),
        },
        markLine: referenceLinesX(dark, opts.references),
      },
    ],
  }
}

// ------------------------------------------------------------ AQI category composition

/** 100% bar per row (one row = overall share, many rows = per location) */
export function categoryShareOption(opts: {
  dark: Dark
  rows: { label: string; counts: Record<CategoryName, number> }[]
  barWidth?: number
}): ChartOption {
  const { dark, rows } = opts
  const ink = chartInk(dark)
  const totals = rows.map((r) => CATEGORY_ORDER.reduce((sum, c) => sum + (r.counts[c] ?? 0), 0))
  return {
    grid: { left: 8, right: 16, top: 34, bottom: 8, containLabel: true },
    legend: { top: 0, left: 0, icon: 'rect', itemWidth: 10, itemHeight: 10, textStyle: { color: ink.secondary, fontSize: 11 } },
    tooltip: {
      ...tooltipBase(dark),
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: 'transparent' } },
      formatter: (params: { dataIndex: number }[]) => {
        const i = params[0]?.dataIndex ?? 0
        const lines = CATEGORY_ORDER.map((c) => {
          const n = rows[i].counts[c] ?? 0
          return tip.row(c, `${fmt((100 * n) / (totals[i] || 1), 1)}%<span class="aqt-u">${n.toLocaleString('en-IN')} days</span>`, CATEGORY_COLOR[c])
        }).join('')
        return `${tip.head(rows[i].label, `${totals[i].toLocaleString('en-IN')} station-days`)}${lines}`
      },
    },
    xAxis: valueAxis(dark, undefined, { max: 100, axisLabel: { color: ink.secondary, fontSize: 11, formatter: '{value}%' } }),
    yAxis: categoryAxis(
      dark,
      rows.map((r) => r.label),
      { inverse: true, axisLine: { show: false }, axisLabel: { color: ink.primary, fontSize: 11, width: 170, overflow: 'truncate' } }
    ),
    series: CATEGORY_ORDER.map((c) => ({
      type: 'bar',
      name: c,
      stack: 'share',
      color: CATEGORY_COLOR[c],
      barMaxWidth: opts.barWidth ?? 16,
      itemStyle: { borderColor: ink.surface, borderWidth: 1.5, borderRadius: 3 },
      data: rows.map((r, i) => (totals[i] ? (100 * (r.counts[c] ?? 0)) / totals[i] : 0)),
      label:
        rows.length === 1
          ? {
              show: true,
              color: c === 'Moderate' || c === 'Satisfactory' || c === 'Poor' ? '#0b0b0b' : '#ffffff',
              fontSize: 11,
              formatter: (p: { value: number }) => (p.value >= 7 ? `${fmt(p.value, 0)}%` : ''),
            }
          : undefined,
    })),
  }
}

/** Station-day counts per category over time (stacked columns) */
export function categoryStackOption(opts: {
  dark: Dark
  x: string[]
  counts: Record<CategoryName, number>[]
  percent: boolean
}): ChartOption {
  const { dark, x, counts, percent } = opts
  const ink = chartInk(dark)
  const totals = counts.map((c) => CATEGORY_ORDER.reduce((s, k) => s + (c[k] ?? 0), 0))
  return {
    grid: { left: 8, right: 16, top: 40, bottom: 8, containLabel: true },
    legend: { top: 0, left: 0, icon: 'rect', itemWidth: 10, itemHeight: 10, textStyle: { color: ink.secondary, fontSize: 11 } },
    tooltip: {
      ...tooltipBase(dark),
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)' } },
      formatter: (params: { dataIndex: number }[]) => {
        const i = params[0]?.dataIndex ?? 0
        const lines = [...CATEGORY_ORDER]
          .reverse()
          .map((c) => {
            const n = counts[i][c] ?? 0
            return tip.row(c, `${n.toLocaleString('en-IN')}<span class="aqt-u">${fmt((100 * n) / (totals[i] || 1), 0)}%</span>`, CATEGORY_COLOR[c])
          })
          .join('')
        return `${tip.head(x[i], `${totals[i].toLocaleString('en-IN')} station-days`)}${lines}`
      },
    },
    xAxis: categoryAxis(dark, x),
    yAxis: valueAxis(dark, percent ? '% of station-days' : 'Station-days', percent ? { max: 100 } : {}),
    series: CATEGORY_ORDER.map((c) => ({
      type: 'bar',
      name: c,
      stack: 'cat',
      color: CATEGORY_COLOR[c],
      barCategoryGap: '20%',
      itemStyle: { borderColor: ink.surface, borderWidth: 0.5 },
      data: counts.map((row, i) => (percent ? (totals[i] ? (100 * (row[c] ?? 0)) / totals[i] : 0) : row[c] ?? 0)),
    })),
  }
}

// ------------------------------------------------------------ heatmaps

export type ScaleKind = 'aqi' | 'heat' | 'blue' | 'diverging'

export function visualMapFor(kind: ScaleKind, dark: Dark, range: [number, number], unit: string, opts: { orient?: 'horizontal' | 'vertical' } = {}) {
  const ink = chartInk(dark)
  const common = {
    orient: opts.orient ?? 'horizontal',
    left: 'center',
    bottom: 0,
    itemWidth: 10,
    itemHeight: opts.orient === 'vertical' ? 140 : 180,
    textStyle: { color: ink.secondary, fontSize: 11 },
    dimension: 2,
  }
  if (kind === 'aqi') {
    return {
      ...common,
      type: 'piecewise',
      itemWidth: 14,
      itemHeight: 10,
      itemGap: 10,
      itemSymbol: 'roundRect',
      pieces: [
        { min: 0, max: 50, label: 'Good', color: CATEGORY_COLOR.Good },
        { min: 50.0001, max: 100, label: 'Satisfactory', color: CATEGORY_COLOR.Satisfactory },
        { min: 100.0001, max: 200, label: 'Moderate', color: CATEGORY_COLOR.Moderate },
        { min: 200.0001, max: 300, label: 'Poor', color: CATEGORY_COLOR.Poor },
        { min: 300.0001, max: 400, label: 'Very Poor', color: CATEGORY_COLOR['Very Poor'] },
        { min: 400.0001, label: 'Severe', color: CATEGORY_COLOR.Severe },
      ],
    }
  }
  const colors =
    kind === 'heat' ? (dark ? HEAT_RAMP_DARK : HEAT_RAMP_LIGHT)
      : kind === 'blue' ? (dark ? BLUE_RAMP_DARK : BLUE_RAMP_LIGHT)
        : dark ? DIVERGING_DARK : DIVERGING_LIGHT
  return {
    ...common,
    type: 'continuous',
    min: range[0],
    max: range[1],
    calculable: false,
    realtime: false,
    precision: range[1] - range[0] < 5 ? 2 : 0,
    text: [`${fmt(range[1], range[1] - range[0] < 5 ? 2 : 0)}${unit ? ' ' + unit : ''}`, fmt(range[0], range[1] - range[0] < 5 ? 2 : 0)],
    showLabel: true,
    inRange: { color: colors },
  }
}

/** Colour-scale domain for concentrations: 0 to the 95th percentile, so one outlier doesn't wash out the map */
export function scaleRange(values: (number | null | undefined)[]): [number, number] {
  const v = values.filter((x): x is number => typeof x === 'number').sort((a, b) => a - b)
  if (!v.length) return [0, 1]
  const p95 = v[Math.min(v.length - 1, Math.floor(0.95 * (v.length - 1)))]
  return [0, Math.max(p95, v[0] + 1)]
}

export function matrixOption(opts: {
  dark: Dark
  xLabels: string[]
  yLabels: string[]
  cells: [number, number, number | null, string?][] // x, y, value, tooltip extra
  scale: ScaleKind
  range: [number, number]
  unit: string
  digits?: number
  cellLabels?: boolean
  xTitle?: string
  yLabelWidth?: number
  valueLabel?: string
}): ChartOption {
  const { dark, xLabels, yLabels, cells, scale, range, unit, digits = 0 } = opts
  const ink = chartInk(dark)
  return {
    grid: { left: 8, right: 12, top: 8, bottom: 54, containLabel: true },
    tooltip: {
      ...tooltipBase(dark),
      trigger: 'item',
      formatter: (p: { data: [number, number, number | null, string?] }) => {
        const [xi, yi, v, extra] = p.data
        const value = v === null ? '<span class="aqt-missing">no data</span>' : `${fmt(v, Math.max(digits, 1))}${unit ? `<span class="aqt-u">${unit}</span>` : ''}`
        const chip = scale === 'aqi' && v !== null ? tip.aqi(v) : ''
        return `${tip.head(yLabels[yi], xLabels[xi])}${tip.row(opts.valueLabel ?? 'Value', value, undefined, chip)}${extra ? tip.note(extra) : ''}`
      },
    },
    xAxis: categoryAxis(dark, xLabels, {
      splitArea: { show: false },
      axisLine: { show: false },
      name: opts.xTitle,
      nameLocation: 'middle',
      nameGap: 26,
      nameTextStyle: { color: ink.secondary, fontSize: 11 },
    }),
    yAxis: categoryAxis(dark, yLabels, {
      inverse: true,
      axisLine: { show: false },
      axisLabel: { color: ink.primary, fontSize: 11, width: opts.yLabelWidth ?? 150, overflow: 'truncate' },
    }),
    visualMap: visualMapFor(scale, dark, range, unit),
    series: [
      {
        type: 'heatmap',
        data: cells.filter((c) => c[2] !== null),
        itemStyle: { borderColor: ink.surface, borderWidth: 2, borderRadius: 3 },
        emphasis: { itemStyle: { borderColor: ink.primary, borderWidth: 1.5 } },
        label: opts.cellLabels
          ? {
              show: true,
              fontSize: 10,
              color: ink.primary,
              formatter: (p: { data: [number, number, number] }) => fmt(p.data[2], digits),
            }
          : { show: false },
        progressive: 0,
      },
    ],
  }
}

export function calendarOption(opts: {
  dark: Dark
  year: number
  days: [string, number][]
  scale: ScaleKind
  range: [number, number]
  unit: string
  digits?: number
  label: string
}): ChartOption {
  const { dark, year, days, scale, range, unit, digits = 0 } = opts
  const ink = chartInk(dark)
  return {
    tooltip: {
      ...tooltipBase(dark),
      formatter: (p: { data: [string, number] }) =>
        `${tip.head(new Date(p.data[0]).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}${tip.row(
          opts.label,
          `${fmt(p.data[1], Math.max(digits, 1))}${unit ? `<span class="aqt-u">${unit}</span>` : ''}`,
          undefined,
          scale === 'aqi' ? tip.aqi(p.data[1]) : ''
        )}`,
    },
    visualMap: { ...visualMapFor(scale, dark, range, unit), dimension: 1 },
    calendar: {
      range: String(year),
      top: 28,
      left: 36,
      right: 12,
      bottom: 64,
      cellSize: ['auto', 15],
      orient: 'horizontal',
      splitLine: { show: true, lineStyle: { color: dark ? '#36403b' : '#cfccc4', width: 1 } },
      itemStyle: { color: dark ? '#1d2421' : '#f3f2ee', borderColor: ink.surface, borderWidth: 2 },
      yearLabel: { show: false },
      monthLabel: { color: ink.secondary, fontSize: 11 },
      dayLabel: { color: ink.secondary, fontSize: 10, firstDay: 1, nameMap: ['S', 'M', 'T', 'W', 'T', 'F', 'S'] },
    },
    series: [
      {
        type: 'heatmap',
        coordinateSystem: 'calendar',
        data: days,
        itemStyle: { borderColor: ink.surface, borderWidth: 2, borderRadius: 2 },
        emphasis: { itemStyle: { borderColor: ink.primary, borderWidth: 1.5 } },
      },
    ],
  }
}

// ------------------------------------------------------------ distribution

export function boxplotOption(opts: {
  dark: Dark
  labels: string[]
  boxes: [number, number, number, number, number][] // whiskerLow, q1, median, q3, whiskerHigh
  extra: { n: number; mean: number | null; outliersHigh: number; outliersLow: number; sub?: string }[]
  color: string
  unit: string
  digits?: number
  references?: Reference[]
  horizontal?: boolean
}): ChartOption {
  const { dark, labels, boxes, extra, color, unit, digits = 1 } = opts
  const ink = chartInk(dark)
  const horizontal = Boolean(opts.horizontal)
  const catAxis = categoryAxis(dark, labels, horizontal
    ? { inverse: true, axisLine: { show: false }, axisLabel: { color: ink.primary, fontSize: 11, width: 170, overflow: 'truncate' } }
    : {})
  const valAxis = valueAxis(dark, unit || undefined)
  return {
    grid: { left: 8, right: 24, top: 28, bottom: 8, containLabel: true },
    tooltip: {
      ...tooltipBase(dark),
      trigger: 'item',
      formatter: (p: { dataIndex: number }) => {
        const i = p.dataIndex
        const [lo, q1, md, q3, hi] = boxes[i]
        const e = extra[i]
        const u = unit ? ' ' + unit : ''
        return `${tip.head(labels[i], e.sub)}${tip.row('Median', `${fmt(md, digits)}${u ? `<span class="aqt-u">${u.trim()}</span>` : ''}`, color)}${tip.row('Mean', fmt(e.mean, digits))}${tip.row('Middle 50%', `${fmt(q1, digits)} – ${fmt(q3, digits)}`)}${tip.row('Whiskers', `${fmt(lo, digits)} – ${fmt(hi, digits)}`)}${tip.note(`${e.n.toLocaleString('en-IN')} station-days · ${e.outliersHigh.toLocaleString('en-IN')} high outliers`)}`
      },
    },
    xAxis: horizontal ? valAxis : catAxis,
    yAxis: horizontal ? catAxis : valAxis,
    series: [
      {
        type: 'boxplot',
        data: boxes,
        itemStyle: { color: dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.03)', borderColor: color, borderWidth: 1.5 },
        emphasis: { itemStyle: { borderWidth: 2.5 } },
        boxWidth: horizontal ? [6, 14] : [8, 28],
        markLine: horizontal ? referenceLinesX(dark, opts.references) : referenceLines(dark, opts.references),
      },
    ],
  }
}

export function histogramOption(opts: {
  dark: Dark
  bins: { from: number; to: number; count: number }[]
  overflow: { from: number; count: number } | null
  color: string
  unit: string
  references?: Reference[]
  colorFor?: (from: number, to: number) => string
}): ChartOption {
  const { dark, bins, overflow, color, unit } = opts
  const ink = chartInk(dark)
  const labels = bins.map((b) => fmt(b.from, b.to - b.from < 1 ? 2 : 0))
  const data = bins.map((b) => ({ value: b.count, itemStyle: { color: opts.colorFor ? opts.colorFor(b.from, b.to) : color } }))
  if (overflow && overflow.count) {
    labels.push(`≥${fmt(overflow.from, 0)}`)
    data.push({ value: overflow.count, itemStyle: { color: ink.muted } })
  }
  const total = data.reduce((s, d) => s + d.value, 0)
  // Reference lines sit on a category axis: place them at the bin containing the value
  const refData = (opts.references ?? [])
    .map((r) => {
      const index = bins.findIndex((b) => r.value >= b.from && r.value < b.to)
      return index >= 0 ? { xAxis: index, name: r.label } : null
    })
    .filter(Boolean)
  return {
    grid: { left: 8, right: 16, top: 28, bottom: 24, containLabel: true },
    tooltip: {
      ...tooltipBase(dark),
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' } },
      formatter: (params: { dataIndex: number }[]) => {
        const i = params[0]?.dataIndex ?? 0
        const range = i < bins.length ? `${fmt(bins[i].from, 1)} – ${fmt(bins[i].to, 1)}` : `${fmt(overflow?.from, 1)} and above`
        const n = data[i].value
        return `${tip.head(`${range}${unit ? ' ' + unit : ''}`)}${tip.row('Station-days', `${n.toLocaleString('en-IN')}<span class="aqt-u">${fmt((100 * n) / (total || 1), 1)}%</span>`)}`
      },
    },
    xAxis: categoryAxis(dark, labels, {
      name: unit,
      nameLocation: 'middle',
      nameGap: 26,
      nameTextStyle: { color: ink.secondary, fontSize: 11 },
    }),
    yAxis: valueAxis(dark, 'Station-days'),
    series: [
      {
        type: 'bar',
        data,
        barCategoryGap: '8%',
        animationDelay: (i: number) => Math.min(i * 10, 400),
        itemStyle: { borderRadius: [3, 3, 0, 0] },
        markLine: refData.length
          ? {
              symbol: 'none',
              silent: true,
              lineStyle: { color: ink.reference, width: 1, type: 'solid' },
              label: { color: ink.reference, fontSize: 10, formatter: (p: { name: string }) => p.name },
              data: refData,
            }
          : undefined,
      },
    ],
  }
}

export function densityOption(opts: {
  dark: Dark
  xEdges: number[]
  yEdges: number[]
  cells: { xi: number; yi: number; count: number }[]
  xName: string
  yName: string
}): ChartOption {
  const { dark, xEdges, yEdges, cells, xName, yName } = opts
  const ink = chartInk(dark)
  const digits = (edges: number[]) => (edges[1] - edges[0] < 1 ? 2 : edges[1] - edges[0] < 10 ? 1 : 0)
  const xLabels = xEdges.slice(0, -1).map((e) => fmt(e, digits(xEdges)))
  const yLabels = yEdges.slice(0, -1).map((e) => fmt(e, digits(yEdges)))
  const max = Math.max(1, ...cells.map((c) => c.count))
  return {
    grid: { left: 8, right: 16, top: 28, bottom: 64, containLabel: true },
    tooltip: {
      ...tooltipBase(dark),
      trigger: 'item',
      formatter: (p: { data: [number, number, number] }) => {
        const [xi, yi, count] = p.data
        return `${tip.head(`${count.toLocaleString('en-IN')} station-days`)}${tip.row(xName, `${fmt(xEdges[xi], 1)} – ${fmt(xEdges[xi + 1], 1)}`)}${tip.row(yName, `${fmt(yEdges[yi], 1)} – ${fmt(yEdges[yi + 1], 1)}`)}`
      },
    },
    xAxis: categoryAxis(dark, xLabels, {
      name: xName,
      nameLocation: 'middle',
      nameGap: 26,
      nameTextStyle: { color: ink.secondary, fontSize: 11 },
      axisLabel: { color: ink.secondary, fontSize: 10, interval: 3 },
    }),
    yAxis: categoryAxis(dark, yLabels, {
      name: yName,
      nameTextStyle: { color: ink.secondary, fontSize: 11, align: 'left' },
      axisLine: { show: false },
      axisLabel: { color: ink.secondary, fontSize: 10, interval: 3 },
    }),
    visualMap: visualMapFor('blue', dark, [1, max], 'station-days'),
    series: [
      {
        type: 'heatmap',
        data: cells.map((c) => [c.xi, c.yi, c.count]),
        itemStyle: { borderColor: ink.surface, borderWidth: 0.5 },
        progressive: 0,
      },
    ],
  }
}

/** Reference line(s) drawn on trend charts of a metric */
export function referencesFor(metric: MetricKey): Reference[] {
  if (metric === 'aqi') return [{ value: 200, label: 'Poor (>200)' }]
  const limit = NAAQS_24H[metric]
  return limit ? [{ value: limit, label: `NAAQS 24-h ${limit}` }] : []
}

/** AQI uses the fixed CPCB scale; concentrations use a 0–p95 heat ramp */
export function scaleFor(metric: MetricKey, values: (number | null | undefined)[]): { kind: ScaleKind; range: [number, number] } {
  return metric === 'aqi' ? { kind: 'aqi', range: [0, 500] } : { kind: 'heat', range: scaleRange(values) }
}
