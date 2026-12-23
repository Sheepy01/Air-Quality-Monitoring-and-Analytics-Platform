import { useMemo, useState } from 'react'
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useMeta } from '@/lib/analytics/hooks'
import {
  CATEGORY_COLOR,
  CATEGORY_ORDER,
  CATEGORY_RANGE,
  METRICS,
  METRIC_LABEL,
  SEASON_LABEL,
  SEASON_MONTHS,
  fmtDate,
} from '@/lib/analytics/format'
import type { CategoryName, Meta, MetricKey, SeasonKey } from '@/lib/analytics/types'
import { activeFilterCount, useFilterStore } from '@/store/filterStore'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CheckRow, FilterPopover } from './Popover'

const SEASONS: SeasonKey[] = ['winter', 'summer', 'monsoon', 'post_monsoon']

interface FilterBarProps {
  /** Hide the pollutant selector on pages where it has no effect */
  showMetric?: boolean
}

export function FilterBar({ showMetric = true }: FilterBarProps) {
  const meta = useMeta()
  const filters = useFilterStore((s) => s.filters)
  const metric = useFilterStore((s) => s.metric)
  const setMetric = useFilterStore((s) => s.setMetric)
  const reset = useFilterStore((s) => s.reset)
  const active = activeFilterCount(filters)

  return (
    <div data-reveal className="glass-bar sticky top-16 z-20 -mx-4 border-b px-4 py-2.5 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Data filters">
        <span className="mr-1 hidden items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500 xl:inline-flex dark:text-neutral-400">
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          Filters
          {active > 0 && (
            <span className="grid h-4 min-w-4 place-items-center rounded-full bg-forest-600 px-1 text-[10px] font-semibold tracking-normal text-white dark:bg-forest-400 dark:text-neutral-950">
              {active}
            </span>
          )}
        </span>
        <DateRangeFilter meta={meta.data} />
        <LocationFilter meta={meta.data} />
        <SeasonFilter />
        <CategoryFilter />
        {showMetric && (
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-neutral-500 sm:inline dark:text-neutral-400">Show</span>
            <Select value={metric} onValueChange={(value) => setMetric(value as MetricKey)}>
              <SelectTrigger aria-label="Pollutant to display" className="h-9 w-[124px] rounded-lg border-neutral-200 bg-white shadow-control dark:border-white/[0.08] dark:bg-neutral-900">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METRICS.map((key) => (
                  <SelectItem key={key} value={key}>
                    {METRIC_LABEL[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {active > 0 && (
          <button
            type="button"
            onClick={reset}
            className="group inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-neutral-600 transition-colors hover:bg-neutral-200/60 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 dark:text-neutral-300 dark:hover:bg-white/[0.06]"
          >
            <RotateCcw className="h-3.5 w-3.5 transition-transform duration-slow ease-out group-hover:-rotate-[120deg]" aria-hidden />
            Reset filters
          </button>
        )}
      </div>
      {meta.error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">Filter options unavailable: {meta.error}</p>}
    </div>
  )
}

// ------------------------------------------------------------ date range

function DateRangeFilter({ meta }: { meta?: Meta }) {
  const { start, end } = useFilterStore((s) => s.filters)
  const setRange = useFilterStore((s) => s.setRange)
  const years = meta?.years ?? []

  const summary =
    !start && !end
      ? 'All dates'
      : start?.endsWith('-01-01') && end?.endsWith('-12-31') && start.slice(0, 4) === end.slice(0, 4)
        ? start.slice(0, 4)
        : `${start ? fmtDate(start) : 'Start'} – ${end ? fmtDate(end) : 'End'}`

  return (
    <FilterPopover label="Dates" summary={summary} active={Boolean(start || end)} width={300}>
      {(close) => (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1.5">
            <PresetButton
              selected={!start && !end}
              onClick={() => {
                setRange(null, null)
                close()
              }}
            >
              All
            </PresetButton>
            {years.map((year) => (
              <PresetButton
                key={year}
                selected={start === `${year}-01-01` && end === `${year}-12-31`}
                onClick={() => {
                  setRange(`${year}-01-01`, `${year}-12-31`)
                  close()
                }}
              >
                {year}
              </PresetButton>
            ))}
          </div>
          <RangeForm
            start={start}
            end={end}
            min={meta?.date_range.min}
            max={meta?.date_range.max}
            onApply={(from, to) => {
              setRange(from, to)
              close()
            }}
          />
        </div>
      )}
    </FilterPopover>
  )
}

/** Mounted each time the popover opens, so it starts from the applied range */
function RangeForm({
  start,
  end,
  min,
  max,
  onApply,
}: {
  start: string | null
  end: string | null
  min?: string
  max?: string
  onApply: (start: string | null, end: string | null) => void
}) {
  const [draft, setDraft] = useState({ start: start ?? '', end: end ?? '' })
  const invalid = Boolean(draft.start && draft.end && draft.start > draft.end)

  return (
      <form
        className="space-y-2 border-t border-neutral-200 pt-3 dark:border-neutral-700"
        onSubmit={(event) => {
          event.preventDefault()
          if (invalid) return
          onApply(draft.start || null, draft.end || null)
        }}
      >
        <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Custom range</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-neutral-600 dark:text-neutral-300">
            From
            <input
              type="date"
              value={draft.start}
              min={min}
              max={max}
              onChange={(event) => setDraft((d) => ({ ...d, start: event.target.value }))}
              className="mt-1 block h-9 w-full rounded-lg border border-neutral-200 bg-white px-2 text-sm shadow-control focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20 dark:border-white/[0.08] dark:bg-neutral-800 dark:[color-scheme:dark]"
            />
          </label>
          <label className="text-xs text-neutral-600 dark:text-neutral-300">
            To
            <input
              type="date"
              value={draft.end}
              min={min}
              max={max}
              onChange={(event) => setDraft((d) => ({ ...d, end: event.target.value }))}
              className="mt-1 block h-9 w-full rounded-lg border border-neutral-200 bg-white px-2 text-sm shadow-control focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20 dark:border-white/[0.08] dark:bg-neutral-800 dark:[color-scheme:dark]"
            />
          </label>
        </div>
        {invalid && <p className="text-xs text-red-600">The start date must be before the end date.</p>}
        {min && max && (
          <p className="text-[11px] text-neutral-500">
            Data available {fmtDate(min)} – {fmtDate(max)}
          </p>
        )}
        <button
          type="submit"
          disabled={invalid}
          className="h-9 w-full rounded-lg bg-forest-700 text-sm font-medium text-white shadow-control transition-colors hover:bg-forest-800 disabled:opacity-50 dark:bg-forest-400 dark:text-neutral-950 dark:hover:bg-forest-300"
        >
          Apply range
        </button>
      </form>
  )
}

function PresetButton({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'h-8 rounded-lg border text-sm tabular-nums transition-colors duration-fast',
        selected
          ? 'border-forest-700 bg-forest-700 font-medium text-white dark:border-forest-400 dark:bg-forest-400 dark:text-neutral-950'
          : 'border-neutral-200 text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50 dark:border-white/[0.08] dark:text-neutral-200 dark:hover:bg-white/[0.04]'
      )}
    >
      {children}
    </button>
  )
}

// ------------------------------------------------------------ locations

function LocationFilter({ meta }: { meta?: Meta }) {
  const selected = useFilterStore((s) => s.filters.stations)
  const setStations = useFilterStore((s) => s.setStations)
  const [query, setQuery] = useState('')

  const allStations = useMemo(
    () =>
      meta?.states.flatMap((state) =>
        state.districts.flatMap((district) =>
          district.stations.map((station) => ({ ...station, district: district.name, state: state.name }))
        )
      ) ?? [],
    [meta]
  )
  const selectedSet = new Set(selected)

  const summary = useMemo(() => {
    if (!selected.length) return 'All stations'
    const picked = allStations.filter((s) => selectedSet.has(s.id))
    const districts = new Set(picked.map((s) => s.district))
    if (picked.length === 1) return picked[0].short_name.split(',')[0]
    if (districts.size === 1) return `${[...districts][0]} (${picked.length})`
    return `${picked.length} stations`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, allStations])

  const toggle = (ids: number[], on: boolean) => {
    const next = new Set(selected)
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)))
    // selecting every station is the same as no filter
    setStations(next.size === allStations.length ? [] : [...next])
  }

  const q = query.trim().toLowerCase()
  const visible = (text: string) => !q || text.toLowerCase().includes(q)

  return (
    <FilterPopover label="Locations" summary={summary} active={selected.length > 0} width={360}>
      {() => (
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search district or station"
              aria-label="Search district or station"
              className="h-9 w-full rounded-lg border border-neutral-200 bg-white pl-8 pr-2 text-sm shadow-control focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20 dark:border-white/[0.08] dark:bg-neutral-800"
            />
          </div>
          <div className="max-h-80 overflow-y-auto pr-1">
            {!meta && <p className="px-2 py-3 text-sm text-neutral-500">Loading locations…</p>}
            {meta?.states.map((state) => {
              const stateIds = state.districts.flatMap((d) => d.stations.map((s) => s.id))
              const stateOn = stateIds.filter((id) => selectedSet.has(id)).length
              const districts = state.districts.filter(
                (d) => visible(d.name) || d.stations.some((s) => visible(s.name))
              )
              if (!districts.length) return null
              return (
                <div key={state.name} className="mb-2">
                  <CheckRow
                    checked={stateOn === stateIds.length}
                    indeterminate={stateOn > 0}
                    onChange={(on) => toggle(stateIds, on)}
                    className="font-semibold"
                  >
                    {state.name}
                    <span className="ml-auto text-xs font-normal text-neutral-400">{stateIds.length}</span>
                  </CheckRow>
                  {districts.map((district) => {
                    const ids = district.stations.map((s) => s.id)
                    const on = ids.filter((id) => selectedSet.has(id)).length
                    const stations = district.stations.filter((s) => visible(s.name) || visible(district.name))
                    return (
                      <div key={district.id} className="ml-4">
                        <CheckRow checked={on === ids.length} indeterminate={on > 0} onChange={(v) => toggle(ids, v)}>
                          {district.name}
                          {ids.length > 1 && <span className="ml-auto text-xs text-neutral-400">{ids.length}</span>}
                        </CheckRow>
                        {ids.length > 1 &&
                          stations.map((station) => (
                            <CheckRow
                              key={station.id}
                              checked={selectedSet.has(station.id)}
                              onChange={(v) => toggle([station.id], v)}
                              className="ml-5 text-[13px] text-neutral-600 dark:text-neutral-300"
                            >
                              <span className="truncate">{station.short_name.split(',')[0]}</span>
                            </CheckRow>
                          ))}
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => setStations([])}
              className="w-full rounded-lg py-1.5 text-sm text-forest-700 hover:bg-forest-50 dark:text-forest-300 dark:hover:bg-forest-950/40"
            >
              Clear location filter
            </button>
          )}
        </div>
      )}
    </FilterPopover>
  )
}

// ------------------------------------------------------------ season & category

function SeasonFilter() {
  const seasons = useFilterStore((s) => s.filters.seasons)
  const setSeasons = useFilterStore((s) => s.setSeasons)
  const summary = !seasons.length ? 'All year' : seasons.length === 1 ? SEASON_LABEL[seasons[0]] : `${seasons.length} seasons`

  return (
    <FilterPopover label="Season" summary={summary} active={seasons.length > 0} width={260}>
      {() => (
        <div>
          {SEASONS.map((key) => (
            <CheckRow
              key={key}
              checked={seasons.includes(key)}
              onChange={(on) => setSeasons(on ? [...seasons, key] : seasons.filter((s) => s !== key))}
            >
              {SEASON_LABEL[key]}
              <span className="ml-auto text-xs text-neutral-400">{SEASON_MONTHS[key]}</span>
            </CheckRow>
          ))}
          <p className="mt-2 px-2 text-[11px] leading-snug text-neutral-500">India Meteorological Department seasons.</p>
        </div>
      )}
    </FilterPopover>
  )
}

function CategoryFilter() {
  const categories = useFilterStore((s) => s.filters.categories)
  const setCategories = useFilterStore((s) => s.setCategories)
  const summary = !categories.length ? 'All days' : categories.length === 1 ? categories[0] : `${categories.length} categories`

  return (
    <FilterPopover label="AQI" summary={summary} active={categories.length > 0} width={280}>
      {() => (
        <div>
          {CATEGORY_ORDER.map((name: CategoryName) => (
            <CheckRow
              key={name}
              checked={categories.includes(name)}
              onChange={(on) => setCategories(on ? [...categories, name] : categories.filter((c) => c !== name))}
            >
              <span className="h-3 w-3 shrink-0 rounded-[4px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]" style={{ background: CATEGORY_COLOR[name] }} aria-hidden />
              {name}
              <span className="ml-auto text-xs tabular-nums text-neutral-400">{CATEGORY_RANGE[name]}</span>
            </CheckRow>
          ))}
          <p className="mt-2 px-2 text-[11px] leading-snug text-neutral-500">
            Keeps only station-days in the chosen CPCB categories. Days without an AQI are excluded.
          </p>
        </div>
      )}
    </FilterPopover>
  )
}
