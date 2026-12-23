// Response shapes of /api/v1/analytics/* (see backend/air/analytics.py)

export type PollutantKey = 'pm25' | 'pm10' | 'no2' | 'so2' | 'co' | 'o3' | 'nh3'
export type MetricKey = 'aqi' | PollutantKey
export type WeatherKey = 'temperature' | 'humidity' | 'wind_speed'
export type VariableKey = PollutantKey | WeatherKey
export type CategoryName = 'Good' | 'Satisfactory' | 'Moderate' | 'Poor' | 'Very Poor' | 'Severe'
export type SeasonKey = 'winter' | 'summer' | 'monsoon' | 'post_monsoon'
export type Granularity = 'day' | 'week' | 'month' | 'year'

export interface Filters {
  start: string | null
  end: string | null
  stations: number[]
  seasons: SeasonKey[]
  categories: CategoryName[]
}

export interface MetricInfo {
  key: MetricKey
  label: string
  unit: string
  naaqs: number | null
  who: number | null
  note?: string
}

export interface StationMeta {
  id: number
  name: string
  short_name: string
  days_with_data: number
  first_date: string | null
  last_date: string | null
}

export interface DistrictMeta {
  id: number
  name: string
  latitude: number | null
  longitude: number | null
  location_source: string | null
  stations: StationMeta[]
}

export interface Meta {
  date_range: { min: string; max: string }
  years: number[]
  states: { name: string; districts: DistrictMeta[] }[]
  metrics: MetricInfo[]
  weather: { key: WeatherKey; label: string; unit: string }[]
  categories: { name: CategoryName; min: number; max: number | null }[]
  seasons: { key: SeasonKey; label: string; months: number[] }[]
  totals: { station_days: number; station_days_with_data: number; stations: number }
}

export interface Describe {
  n: number
  mean: number | null
  median: number | null
  sd: number | null
  min: number | null
  max: number | null
  p5: number | null
  p25: number | null
  p75: number | null
  p95: number | null
}

export interface MetricStats extends Describe {
  exceed_days: number | null
  exceed_pct: number | null
}

export interface Observation {
  value: number | null
  date: string
  station_id: number
  station: string
  district: string
  category: CategoryName | 'Unknown' | null
  dominant_pollutant: PollutantKey | null
}

export interface Overview {
  counts: {
    station_days: number
    days_with_data: number
    aqi_days: number
    stations_reporting: number
    completeness_pct: number | null
    first_date: string | null
    last_date: string | null
  }
  metrics: Record<MetricKey, MetricStats>
  weather: Record<WeatherKey, Describe>
  categories: { category: CategoryName; count: number; share: number | null }[]
  dominant_pollutants: { pollutant: PollutantKey; count: number; share: number | null }[]
  extremes: Record<MetricKey, { max: Observation | null; min: Observation | null }>
}

export type TrendPeriod = {
  period: string
  n: number
  stations: number
} & Partial<Record<MetricKey | WeatherKey, number | null>>

export interface Trend {
  granularity: Granularity
  periods: TrendPeriod[]
  categories: { period: string; counts: Record<CategoryName, number> }[]
}

export interface StationStats {
  id: number
  name: string
  short_name: string
  agency: string | null
  district_id: number
  district: string
  state: string
  latitude: number | null
  longitude: number | null
  station_days: number
  days_with_data: number
  completeness_pct: number | null
  days: number
  mean: number | null
  min: number | null
  max: number | null
  first_date: string | null
  last_date: string | null
  exceed_days: number | null
  exceed_pct: number | null
  exceed_who_days: number | null
  exceed_who_pct: number | null
  poor_or_worse_pct: number | null
  categories: Record<CategoryName, number>
  averages: Record<MetricKey, number | null>
  dominant_pollutant: PollutantKey | null
  ranked: boolean
  hotspot: boolean
  rank?: number
}

export interface DistrictStats {
  district_id: number
  district: string
  state: string
  latitude: number | null
  longitude: number | null
  station_ids: number[]
  days: number
  mean: number | null
  max: number | null
  exceed_days: number | null
  exceed_pct: number | null
  poor_or_worse_pct: number | null
  categories: Record<CategoryName, number>
  hotspot: boolean
}

export interface Stations {
  metric: MetricKey
  hotspot_threshold: number | null
  min_days_for_ranking: number
  stations: StationStats[]
  districts: DistrictStats[]
}

export interface Heatmaps {
  metric: MetricKey
  year_month: { year: number; month: number; mean: number | null; n: number }[]
  weekday_month: { weekday: number; month: number; mean: number | null; n: number }[]
  station_month: { station_id: number; month: number; mean: number | null; n: number }[]
  season_year: { year: number; season: SeasonKey; mean: number | null; n: number }[]
  daily: { date: string; mean: number | null; stations: number }[]
  coverage: { station_id: number; year: number; station_days: number; days_with_data: number; pct: number | null }[]
  stations: { id: number; name: string; short_name: string; district: string; state: string }[]
}

export interface BoxGroup {
  key: number | string
  label: string
  district?: string
  n: number
  mean: number | null
  q1: number | null
  median: number | null
  q3: number | null
  whisker_low: number | null
  whisker_high: number | null
  min: number | null
  max: number | null
  outliers_low: number
  outliers_high: number
}

export interface Distribution {
  metric: MetricKey
  group: 'month' | 'year' | 'season' | 'station'
  summary: Describe
  histogram: {
    bins: { from: number; to: number; count: number }[]
    overflow: { from: number; count: number } | null
  } | null
  groups: BoxGroup[]
}

export interface Correlation {
  variables: { key: VariableKey; label: string; unit: string }[]
  method: string
  matrix: { x: VariableKey; y: VariableKey; rho: number | null; n: number }[]
  scatter: {
    x: VariableKey
    y: VariableKey
    n: number
    outside_range: number
    x_edges: number[]
    y_edges: number[]
    cells: { xi: number; yi: number; count: number }[]
    pearson_r: number | null
    spearman_rho: number | null
    fit: { slope: number; intercept: number }
  } | null
}

export type InsightSeverity = 'info' | 'warning' | 'critical' | 'positive'

export interface Insight {
  id: string
  kind: string
  severity: InsightSeverity
  title: string
  detail: string
  method: string
  station_id?: number
}

export interface Insights {
  metric: MetricKey
  insights: Insight[]
  anomalies: { date: string; value: number; expected: number; z: number; stations: number }[]
  episodes: { start: string; end: string; days: number; peak: number; mean: number }[]
  note?: string
}

// /api/v1/public/summary/: the only analytics available without an account
export interface StationExtreme {
  district: string
  short_name: string
  mean: number | null
  days: number
}

export interface PublicSummary {
  coverage: {
    stations: number
    bihar_districts: number
    other_states: string[]
    pollutants: number
    years: number[]
    date_range: { min: string | null; max: string | null }
  }
  overview: Overview
  extremes: { highest: StationExtreme | null; lowest: StationExtreme | null; min_days_for_ranking: number }
  insights: Insights
}
