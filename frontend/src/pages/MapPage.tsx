import { useEffect, useMemo, useState } from 'react'
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet'
import type { LatLngBoundsExpression } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ArrowLeft, Crosshair, Filter, MapPin } from 'lucide-react'
import { useAnalytics } from '@/lib/analytics/useAnalytics'
import {
  CATEGORY_COLOR,
  CATEGORY_ORDER,
  HEAT_RAMP_DARK,
  HEAT_RAMP_LIGHT,
  METRIC_LABEL,
  METRIC_UNIT,
  categoryOf,
  fmt,
  fmtDate,
  fmtInt,
  fmtPct,
  pollutantName,
  withUnit,
} from '@/lib/analytics/format'
import type { DistrictStats, Meta, MetricKey, Stations } from '@/lib/analytics/types'
import { FilterBar } from '@/components/analytics/FilterBar'
import { Notice, PageHeader } from '@/components/analytics/PageParts'
import { CategoryBadge } from '@/components/analytics/StatTile'
import { scaleRange } from '@/components/analytics/charts'
import { useFilterStore } from '@/store/filterStore'
import { cn } from '@/lib/utils'
import { useFilterQuery, useIsDark, useMeta } from '@/lib/analytics/hooks'

// OpenStreetMap standard tiles: no API key needed (attribution required).
// Desaturated in CSS (.aq-map) so the AQI colours carry the meaning; inverted for dark mode.
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'


function colorScale(metric: MetricKey, values: (number | null)[], dark: boolean) {
  if (metric === 'aqi') {
    return (v: number | null) => (v === null ? '#9ca3af' : CATEGORY_COLOR[categoryOf(v)!])
  }
  const [, max] = scaleRange(values)
  const ramp = dark ? HEAT_RAMP_DARK : HEAT_RAMP_LIGHT
  return (v: number | null) => {
    if (v === null) return '#9ca3af'
    // Lightest step (ramp[0]) is reserved for the map background contrast; bins match the legend
    const index = Math.max(1, Math.min(ramp.length - 1, Math.floor((v / max) * (ramp.length - 1) + 0.5)))
    return ramp[Math.max(1, index)]
  }
}

function FitBounds({ bounds, version }: { bounds: LatLngBoundsExpression | null; version: string }) {
  const map = useMap()
  useEffect(() => {
    if (bounds) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 9 })
    // refit only when the set of locations changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version])
  return null
}

function FlyTo({ target }: { target: { lat: number; lng: number; key: number } | null }) {
  const map = useMap()
  useEffect(() => {
    if (target) map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 8), { duration: 0.6 })
  }, [target, map])
  return null
}

export function MapPage() {
  const dark = useIsDark()
  const { query, metric } = useFilterQuery()
  const meta = useMeta()
  const stations = useAnalytics<Stations>('stations', { ...query, metric })
  const setStations = useFilterStore((s) => s.setStations)
  const [selected, setSelected] = useState<number | null>(null)
  const [flyTarget, setFlyTarget] = useState<{ lat: number; lng: number; key: number } | null>(null)

  const districts = useMemo(() => stations.data?.districts ?? [], [stations.data])
  const located = districts.filter((d) => d.latitude !== null && d.longitude !== null && d.days > 0)
  const unlocated = districts.filter((d) => (d.latitude === null || d.longitude === null) && d.days > 0)
  const color = useMemo(() => colorScale(metric, located.map((d) => d.mean), dark), [metric, located, dark])
  const label = METRIC_LABEL[metric]

  // Fit to Bihar when present; Aurangabad (MH) is ~1,000 km away and would shrink Bihar to a dot
  const focus = located.some((d) => d.state === 'Bihar') ? located.filter((d) => d.state === 'Bihar') : located
  const bounds: LatLngBoundsExpression | null = focus.length
    ? (focus.map((d) => [d.latitude!, d.longitude!]) as [number, number][])
    : null
  const offView = located.filter((d) => !focus.includes(d))
  const shared = located.filter((d) => d.station_ids.length > 1)

  const selectedDistrict = districts.find((d) => d.district_id === selected) ?? null
  const selectedStations = (stations.data?.stations ?? []).filter((s) => s.district_id === selected)

  const legend = useMemo(() => {
    if (metric === 'aqi') return CATEGORY_ORDER.map((c) => ({ color: CATEGORY_COLOR[c], label: c }))
    if (!located.some((d) => d.mean !== null)) return []
    const [, max] = scaleRange(located.map((d) => d.mean))
    const ramp = dark ? HEAT_RAMP_DARK : HEAT_RAMP_LIGHT
    const steps = ramp.length - 1
    // Enough decimals that neighbouring bin edges never print the same
    const digits = metric === 'co' || max / steps < 1 ? 2 : max / steps < 10 ? 1 : 0
    const edge = (i: number) => fmt((max * (i + 0.5)) / steps, digits)
    return ramp.slice(1).map((c, i) => ({
      color: c,
      label: i === steps - 1 ? `≥ ${edge(i)}` : `${i === 0 ? '0' : edge(i)}–${edge(i + 1)}`,
    }))
  }, [metric, located, dark])

  return (
    <div>
      <PageHeader
        title="Map view"
        description={`Mean ${label} at each monitored town for the current filters. Click a location for its stations, or use the list.`}
      />
      <FilterBar />

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="relative overflow-hidden rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" aria-label="Map of monitoring locations">
          <div className={cn('aq-map h-[560px] transition-opacity', dark && 'aq-map-dark', stations.refreshing && 'opacity-70')}>
            <MapContainer center={[25.8, 85.6]} zoom={7} scrollWheelZoom className="h-full w-full" style={{ background: dark ? '#1f1f1f' : '#eef0f2' }}>
              <TileLayer url={TILE_URL} attribution={ATTRIBUTION} maxZoom={19} />
              <FitBounds bounds={bounds} version={focus.map((d) => d.district_id).join(',')} />
              <FlyTo target={flyTarget} />
              {located.map((d) => (
                <CircleMarker
                  key={d.district_id}
                  center={[d.latitude!, d.longitude!]}
                  radius={9 + 4 * Math.sqrt(d.station_ids.length)}
                  pathOptions={{
                    fillColor: color(d.mean),
                    fillOpacity: 0.9,
                    color: d.hotspot ? (dark ? '#fecaca' : '#7f1d1d') : dark ? '#171717' : '#ffffff',
                    weight: d.hotspot ? 3 : 2,
                  }}
                  eventHandlers={{ click: () => setSelected(d.district_id) }}
                >
                  <Tooltip direction="top" offset={[0, -8]} opacity={1}>
                    <div className="text-xs">
                      <b>{d.district}</b>
                      {d.hotspot && <span className="ml-1 font-semibold text-red-700">· hotspot</span>}
                      <br />
                      Mean {label}: <b>{withUnit(d.mean, metric)}</b>
                      <br />
                      {d.station_ids.length} station{d.station_ids.length > 1 ? 's' : ''} · {fmtInt(d.days)} days
                    </div>
                  </Tooltip>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>

          <div className="pointer-events-none absolute bottom-3 left-3 z-[400] max-w-[calc(100%-1.5rem)] rounded-lg border border-neutral-200 bg-white/95 px-3 py-2 text-[11px] shadow-sm dark:border-neutral-700 dark:bg-neutral-900/95">
            <p className="mb-1 font-semibold text-neutral-700 dark:text-neutral-200">
              Mean {label}
              {metric !== 'aqi' && <span className="font-normal text-neutral-500"> ({METRIC_UNIT[metric]})</span>}
            </p>
            <ul className="flex flex-wrap gap-x-3 gap-y-1">
              {legend.map((item, index) => (
                <li key={index} className="flex items-center gap-1 text-neutral-600 dark:text-neutral-300">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} aria-hidden />
                  {item.label}
                </li>
              ))}
              <li className="flex items-center gap-1 text-neutral-600 dark:text-neutral-300">
                <span className="h-2.5 w-2.5 rounded-full border-2 border-red-900 dark:border-red-200" aria-hidden /> Hotspot
              </li>
            </ul>
          </div>

          {stations.error && (
            <div className="absolute inset-x-3 top-3 z-[400] rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/60 dark:text-red-200" role="alert">
              {stations.error}{' '}
              <button type="button" className="underline" onClick={stations.retry}>Retry</button>
            </div>
          )}
        </section>

        <aside className="rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" aria-label="Location details">
          {selectedDistrict ? (
            <DistrictPanel
              district={selectedDistrict}
              stations={selectedStations}
              metric={metric}
              meta={meta.data}
              onBack={() => setSelected(null)}
              onFilter={() => setStations(selectedDistrict.station_ids)}
            />
          ) : (
            <div className="flex max-h-[560px] flex-col">
              <div className="border-b border-neutral-100 px-4 py-3 dark:border-neutral-800">
                <h3 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-50">Locations by mean {label}</h3>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {stations.data?.hotspot_threshold != null
                    ? `Hotspot: a station in the top quarter (mean ≥ ${withUnit(stations.data.hotspot_threshold, metric)}).`
                    : 'Click a row to zoom to it.'}
                </p>
              </div>
              <ol className="flex-1 overflow-y-auto p-2">
                {stations.loading && <li className="px-2 py-3 text-sm text-neutral-500">Loading…</li>}
                {districts.filter((d) => d.days > 0).map((d, i) => (
                  <li key={d.district_id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(d.district_id)
                        if (d.latitude !== null && d.longitude !== null) setFlyTarget({ lat: d.latitude, lng: d.longitude, key: Date.now() })
                      }}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800"
                    >
                      <span className="w-5 text-right text-xs tabular-nums text-neutral-400">{i + 1}</span>
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: color(d.mean) }} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-neutral-900 dark:text-neutral-100">
                          {d.district}
                          {d.hotspot && <span className="ml-1.5 rounded bg-red-100 px-1 text-[10px] font-semibold text-red-800 dark:bg-red-950 dark:text-red-200">HOTSPOT</span>}
                        </span>
                        <span className="block text-[11px] text-neutral-500">
                          {d.state} · {d.station_ids.length} station{d.station_ids.length > 1 ? 's' : ''}
                          {(d.latitude === null || d.longitude === null) && ' · not on map'}
                        </span>
                      </span>
                      <span className="text-sm tabular-nums text-neutral-700 dark:text-neutral-200">{fmt(d.mean, metric === 'co' ? 2 : metric === 'aqi' ? 0 : 1)}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </aside>
      </div>

      <div className="mt-4 space-y-2">
        <Notice>
          <b>Marker positions are town centres</b> (OpenStreetMap), not exact monitor sites: the CPCB export does not include station coordinates.
          {shared.length > 0 && <> Stations in the same town share one marker, sized by station count ({shared.map((d) => `${d.district} ${d.station_ids.length}`).join(', ')}).</>}{' '}
          Pollution is shown only where it was measured. No interpolated heat surface is drawn, because {districts.length} sparse locations can't
          support estimating values between towns.
          {unlocated.length > 0 && (
            <>
              {' '}Not on the map: {unlocated.map((d) => d.district).join(', ')} (Forest Rest House, Manguraha, West Champaran: its location could not be verified in OpenStreetMap).
            </>
          )}
          {offView.length > 0 && (
            <>
              {' '}Outside the default view: {offView.map((d) => `${d.district}, ${d.state}`).join('; ')}, which you can select in the list to zoom there.
            </>
          )}
        </Notice>
      </div>
    </div>
  )
}

function DistrictPanel({
  district,
  stations,
  metric,
  meta,
  onBack,
  onFilter,
}: {
  district: DistrictStats
  stations: Stations['stations']
  metric: MetricKey
  meta?: Meta
  onBack: () => void
  onFilter: () => void
}) {
  const label = METRIC_LABEL[metric]
  const total = CATEGORY_ORDER.reduce((s, c) => s + district.categories[c], 0)
  const source = meta?.states.flatMap((s) => s.districts).find((d) => d.id === district.district_id)?.location_source
  const filtered = useFilterStore((s) => s.filters.stations)
  const alreadyFiltered = filtered.length === district.station_ids.length && district.station_ids.every((id) => filtered.includes(id))

  return (
    <div className="flex max-h-[560px] flex-col">
      <div className="flex items-start gap-2 border-b border-neutral-100 px-4 py-3 dark:border-neutral-800">
        <button type="button" onClick={onBack} className="mt-0.5 rounded-md p-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800" aria-label="Back to list">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 text-[15px] font-semibold text-neutral-900 dark:text-neutral-50">
            <MapPin className="h-4 w-4 text-neutral-400" aria-hidden />
            {district.district}
            {district.hotspot && <span className="rounded bg-red-100 px-1.5 text-[10px] font-semibold text-red-800 dark:bg-red-950 dark:text-red-200">HOTSPOT</span>}
          </h3>
          <p className="text-xs text-neutral-500">
            {district.state}
            {source ? ` · ${source}` : ' · location not available'}
          </p>
        </div>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
        <dl className="grid grid-cols-2 gap-3">
          <div>
            <dt className="text-[11px] uppercase tracking-wide text-neutral-500">Mean {label}</dt>
            <dd className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">
              {withUnit(district.mean, metric)}
              {metric === 'aqi' && <CategoryBadge category={categoryOf(district.mean)} className="ml-2 align-middle" />}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wide text-neutral-500">Highest day</dt>
            <dd className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">{withUnit(district.max, metric)}</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wide text-neutral-500">{metric === 'aqi' ? 'Poor or worse' : 'Days above NAAQS'}</dt>
            <dd className="text-base font-medium text-neutral-800 dark:text-neutral-200">{metric === 'aqi' ? fmtPct(district.poor_or_worse_pct) : district.exceed_pct === null ? 'No 24-h limit' : fmtPct(district.exceed_pct)}</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wide text-neutral-500">Days measured</dt>
            <dd className="text-base font-medium text-neutral-800 dark:text-neutral-200">{fmtInt(district.days)}</dd>
          </div>
        </dl>

        {total > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300">AQI category share</p>
            <div className="flex h-3 overflow-hidden rounded-full" role="img" aria-label={CATEGORY_ORDER.map((c) => `${c} ${fmt((100 * district.categories[c]) / total, 0)}%`).join(', ')}>
              {CATEGORY_ORDER.map((c) =>
                district.categories[c] ? (
                  <span key={c} title={`${c}: ${fmt((100 * district.categories[c]) / total, 1)}%`} style={{ width: `${(100 * district.categories[c]) / total}%`, background: CATEGORY_COLOR[c] }} className="border-r-2 border-white last:border-r-0 dark:border-neutral-900" />
                ) : null
              )}
            </div>
            <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-neutral-600 dark:text-neutral-400">
              {CATEGORY_ORDER.filter((c) => district.categories[c]).map((c) => (
                <li key={c}>
                  {c} {fmt((100 * district.categories[c]) / total, 0)}%
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <p className="mb-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300">Stations</p>
          <ul className="space-y-2">
            {stations.map((s) => (
              <li key={s.id} className="rounded-lg border border-neutral-100 px-3 py-2 dark:border-neutral-800">
                <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">{s.short_name}</p>
                <p className="text-[11px] text-neutral-500">{s.agency} · {fmtDate(s.first_date)} – {fmtDate(s.last_date)}</p>
                <p className="mt-1 text-xs text-neutral-700 dark:text-neutral-300">
                  Mean {label} <b>{withUnit(s.mean, metric)}</b> · {fmtInt(s.days)} days · {fmtPct(s.completeness_pct, 0)} complete
                  {s.dominant_pollutant && <> · mostly {pollutantName(s.dominant_pollutant)}</>}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-neutral-100 p-3 dark:border-neutral-800">
        <button
          type="button"
          onClick={onFilter}
          disabled={alreadyFiltered}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-default disabled:bg-neutral-200 disabled:text-neutral-500 dark:disabled:bg-neutral-800"
        >
          {alreadyFiltered ? <Crosshair className="h-4 w-4" aria-hidden /> : <Filter className="h-4 w-4" aria-hidden />}
          {alreadyFiltered ? 'All pages show this location' : `Show only ${district.district} on every page`}
        </button>
      </div>
    </div>
  )
}
