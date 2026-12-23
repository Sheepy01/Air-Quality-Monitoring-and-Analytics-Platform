import type { CategoryName, MetricKey, PollutantKey, SeasonKey, VariableKey, WeatherKey } from './types'

// ------------------------------------------------------------ labels & units

export const METRIC_LABEL: Record<MetricKey | WeatherKey, string> = {
  aqi: 'AQI',
  pm25: 'PM2.5',
  pm10: 'PM10',
  no2: 'NO₂',
  so2: 'SO₂',
  co: 'CO',
  o3: 'O₃',
  nh3: 'NH₃',
  temperature: 'Temperature',
  humidity: 'Relative humidity',
  wind_speed: 'Wind speed',
}

export const METRIC_UNIT: Record<MetricKey | WeatherKey, string> = {
  aqi: '',
  pm25: 'µg/m³',
  pm10: 'µg/m³',
  no2: 'µg/m³',
  so2: 'µg/m³',
  co: 'mg/m³',
  o3: 'µg/m³',
  nh3: 'µg/m³',
  temperature: '°C',
  humidity: '%',
  wind_speed: 'm/s',
}

/** NAAQS (2009) 24-hour limits. CO and O3 limits are 8-hour/1-hour, not comparable with daily means. */
export const NAAQS_24H: Partial<Record<MetricKey, number>> = { pm25: 60, pm10: 100, no2: 80, so2: 80, nh3: 400 }
/** WHO 2021 24-hour guideline levels */
export const WHO_24H: Partial<Record<MetricKey, number>> = { pm25: 15, pm10: 45, no2: 25, so2: 40 }

export const POLLUTANTS: PollutantKey[] = ['pm25', 'pm10', 'no2', 'so2', 'co', 'o3', 'nh3']
export const METRICS: MetricKey[] = ['aqi', ...POLLUTANTS]
export const WEATHER: WeatherKey[] = ['temperature', 'humidity', 'wind_speed']
export const VARIABLES: VariableKey[] = [...POLLUTANTS, ...WEATHER]

export const CATEGORY_ORDER: CategoryName[] = ['Good', 'Satisfactory', 'Moderate', 'Poor', 'Very Poor', 'Severe']

export const CATEGORY_RANGE: Record<CategoryName, string> = {
  Good: '0–50',
  Satisfactory: '51–100',
  Moderate: '101–200',
  Poor: '201–300',
  'Very Poor': '301–400',
  Severe: '401–500',
}

/** CPCB's published health impact statement for each AQI category */
export const CATEGORY_HEALTH: Record<CategoryName, string> = {
  Good: 'Minimal impact.',
  Satisfactory: 'Minor breathing discomfort to sensitive people.',
  Moderate: 'Breathing discomfort to people with lung disease such as asthma, and to people with heart disease, children and older adults.',
  Poor: 'Breathing discomfort to most people on prolonged exposure.',
  'Very Poor': 'Respiratory illness on prolonged exposure.',
  Severe: 'Affects healthy people and seriously impacts those with existing diseases.',
}

export const SEASON_LABEL: Record<SeasonKey, string> = {
  winter: 'Winter',
  summer: 'Pre-monsoon',
  monsoon: 'Monsoon',
  post_monsoon: 'Post-monsoon',
}

export const SEASON_MONTHS: Record<SeasonKey, string> = {
  winter: 'Jan–Feb',
  summer: 'Mar–May',
  monsoon: 'Jun–Sep',
  post_monsoon: 'Oct–Dec',
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// ------------------------------------------------------------ colours

/** CPCB AQI bulletin colours */
export const CATEGORY_COLOR: Record<CategoryName, string> = {
  Good: '#55a84f',
  Satisfactory: '#a3c853',
  Moderate: '#f5d21f',
  Poor: '#f29c33',
  'Very Poor': '#e93f33',
  Severe: '#af2d24',
}

/** Text colour that stays legible on top of a category fill */
export const CATEGORY_INK: Record<CategoryName, string> = {
  Good: '#ffffff',
  Satisfactory: '#0b0b0b',
  Moderate: '#0b0b0b',
  Poor: '#0b0b0b',
  'Very Poor': '#ffffff',
  Severe: '#ffffff',
}

export function categoryOf(aqi: number | null | undefined): CategoryName | null {
  if (aqi === null || aqi === undefined || Number.isNaN(aqi)) return null
  if (aqi <= 50) return 'Good'
  if (aqi <= 100) return 'Satisfactory'
  if (aqi <= 200) return 'Moderate'
  if (aqi <= 300) return 'Poor'
  if (aqi <= 400) return 'Very Poor'
  return 'Severe'
}

// Validated categorical palette (dataviz reference instance), fixed order
const SERIES_LIGHT = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
const SERIES_DARK = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']

export function seriesColor(index: number, dark: boolean) {
  const palette = dark ? SERIES_DARK : SERIES_LIGHT
  return palette[index % palette.length]
}

/** Each pollutant always keeps its own slot; AQI uses the brand emerald */
export function metricColor(metric: MetricKey | WeatherKey, dark: boolean) {
  if (metric === 'aqi') return dark ? '#4cc38f' : '#17704f'
  const slot = [...POLLUTANTS, ...WEATHER].indexOf(metric as PollutantKey)
  return seriesColor(slot, dark)
}

/** Single-hue sequential ramp (orange) for pollutant concentration heatmaps */
export const HEAT_RAMP_LIGHT = ['#fff1e5', '#fdd5b1', '#fbb27a', '#f58c46', '#e0661f', '#b84a12', '#86340e']
export const HEAT_RAMP_DARK = ['#3a2416', '#5e3418', '#8a461a', '#b85b1c', '#e07428', '#f59a55', '#fbc597']

/** Blue sequential ramp for non-pollution magnitudes (data completeness) */
export const BLUE_RAMP_LIGHT = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e']
export const BLUE_RAMP_DARK = ['#0e3d7e', '#1757ac', '#2370cd', '#338ced', '#6aabf1', '#9dc8f7', '#cce3fd']

/** Diverging blue <-> red with neutral gray midpoint (correlation) */
export const DIVERGING_LIGHT = ['#1757ac', '#519ced', '#b6d5f8', '#efefef', '#f6b8b8', '#ec4647', '#a52a2b']
export const DIVERGING_DARK = ['#6aabf1', '#2370cd', '#1b3a5e', '#383838', '#5e2425', '#c93a3b', '#f08a8b']

export function chartInk(dark: boolean) {
  // Neutral inks share the app's warm/green-tinted grey scale; surface matches the card background
  return {
    primary: dark ? '#ecebe6' : '#161b19',
    secondary: dark ? '#9fa19a' : '#5f615b',
    grid: dark ? '#242a27' : '#ebe9e4',
    axis: dark ? '#3a413d' : '#c9c7c0',
    surface: dark ? '#161b19' : '#ffffff',
    muted: dark ? '#3e413d' : '#d4d2ca',
    reference: dark ? '#f87171' : '#b91c1c',
  }
}

// ------------------------------------------------------------ numbers & dates

const numberFormat = new Intl.NumberFormat('en-IN')

export function fmt(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return value.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function fmtInt(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  return numberFormat.format(Math.round(value))
}

export function fmtPct(value: number | null | undefined, digits = 1): string {
  return value === null || value === undefined ? '—' : `${fmt(value, digits)}%`
}

export function withUnit(value: number | null | undefined, metric: MetricKey | WeatherKey, digits?: number): string {
  if (value === null || value === undefined) return '—'
  const d = digits ?? (metric === 'aqi' ? 0 : metric === 'co' ? 2 : 1)
  const unit = METRIC_UNIT[metric]
  return unit ? `${fmt(value, d)} ${unit}` : fmt(value, d)
}

export function metricTitle(metric: MetricKey | WeatherKey): string {
  const unit = METRIC_UNIT[metric]
  return unit ? `${METRIC_LABEL[metric]} (${unit})` : METRIC_LABEL[metric]
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' })

export function parseDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1))
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return dateFormat.format(parseDate(iso))
}

export function fmtMonth(iso: string): string {
  return monthFormat.format(parseDate(iso))
}

export function fmtPeriod(iso: string, granularity: 'day' | 'week' | 'month' | 'year'): string {
  if (granularity === 'year') return iso.slice(0, 4)
  if (granularity === 'month') return fmtMonth(iso)
  if (granularity === 'week') return `Week of ${fmtDate(iso)}`
  return fmtDate(iso)
}

export function pollutantName(key: string | null | undefined): string {
  if (!key) return '—'
  return METRIC_LABEL[key as MetricKey] ?? key.toUpperCase()
}
