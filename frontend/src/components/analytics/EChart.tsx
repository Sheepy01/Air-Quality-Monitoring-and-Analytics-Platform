import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { BarChart, BoxplotChart, HeatmapChart, LineChart, ScatterChart } from 'echarts/charts'
import {
  CalendarComponent,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  MarkPointComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsCoreOption } from 'echarts/core'
import { prefersReducedMotion } from '@/lib/motion'

echarts.use([
  BarChart,
  BoxplotChart,
  HeatmapChart,
  LineChart,
  ScatterChart,
  CalendarComponent,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  MarkPointComponent,
  TooltipComponent,
  VisualMapComponent,
  CanvasRenderer,
])

export type ChartOption = EChartsCoreOption

const FONT = '"Geist Variable", system-ui, -apple-system, "Segoe UI", sans-serif'

/**
 * Series get a stable id per position so ECharts reuses their views between
 * updates. A metric or filter change then morphs the existing marks
 * (animationDurationUpdate) instead of replaying the entrance.
 */
function withStableIds(option: ChartOption): ChartOption {
  const series = (option as { series?: unknown }).series
  if (!Array.isArray(series)) return option
  return {
    ...option,
    series: series.map((s, i) => (s && typeof s === 'object' && !('id' in s) ? { ...s, id: `s${i}` } : s)),
  }
}

// ------------------------------------------------------------ chart

interface EChartProps {
  option: ChartOption
  height?: number | string
  className?: string
  ariaLabel: string
  onEvents?: Record<string, (params: unknown) => void>
}

export function EChart({ option, height = 320, className, ariaLabel, onEvents }: EChartProps) {
  const ref = useRef<HTMLDivElement>(null)
  const chart = useRef<echarts.ECharts | null>(null)
  /** Set once the chart has scrolled into view and played its entrance */
  const apply = useRef<(() => void) | null>(null)
  const latest = useRef(option)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const instance = echarts.init(el, undefined, { renderer: 'canvas' })
    chart.current = instance
    const reduce = prefersReducedMotion()

    const render = (first: boolean) => {
      instance.setOption(
        {
          animation: !reduce,
          animationDuration: first ? 900 : 450,
          animationEasing: 'cubicOut',
          animationDurationUpdate: 450,
          animationEasingUpdate: 'cubicInOut',
          textStyle: { fontFamily: FONT },
          ...withStableIds(latest.current),
        },
        { notMerge: true }
      )
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        render(true)
        apply.current = () => render(false)
      },
      { rootMargin: '0px 0px -8% 0px' }
    )
    io.observe(el)
    const resize = new ResizeObserver(() => instance.resize())
    resize.observe(el)
    return () => {
      io.disconnect()
      resize.disconnect()
      instance.dispose()
      chart.current = null
      apply.current = null
    }
  }, [])

  useEffect(() => {
    // Before the entrance the newest option simply waits in `latest`
    latest.current = option
    apply.current?.()
  }, [option])

  useEffect(() => {
    const instance = chart.current
    if (!instance || !onEvents) return
    for (const [name, handler] of Object.entries(onEvents)) instance.on(name, handler)
    return () => {
      for (const name of Object.keys(onEvents)) instance.off(name)
    }
  }, [onEvents])

  return <div ref={ref} role="img" aria-label={ariaLabel} className={className} style={{ height, width: '100%' }} />
}
