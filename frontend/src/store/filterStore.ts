import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { CategoryName, Filters, MetricKey, SeasonKey } from '@/lib/analytics/types'

export const EMPTY_FILTERS: Filters = {
  start: null,
  end: null,
  stations: [],
  seasons: [],
  categories: [],
}

interface FilterState {
  filters: Filters
  /** Pollutant (or AQI) the charts, maps and rankings display */
  metric: MetricKey
  setRange: (start: string | null, end: string | null) => void
  setStations: (stations: number[]) => void
  setSeasons: (seasons: SeasonKey[]) => void
  setCategories: (categories: CategoryName[]) => void
  setMetric: (metric: MetricKey) => void
  reset: () => void
}

export const useFilterStore = create<FilterState>()(
  persist(
    (set) => ({
      filters: EMPTY_FILTERS,
      metric: 'aqi',
      setRange: (start, end) => set((state) => ({ filters: { ...state.filters, start, end } })),
      setStations: (stations) => set((state) => ({ filters: { ...state.filters, stations } })),
      setSeasons: (seasons) => set((state) => ({ filters: { ...state.filters, seasons } })),
      setCategories: (categories) => set((state) => ({ filters: { ...state.filters, categories } })),
      setMetric: (metric) => set({ metric }),
      reset: () => set({ filters: EMPTY_FILTERS }),
    }),
    {
      name: 'aq-filters',
      storage: createJSONStorage(() => sessionStorage),
    }
  )
)

export function activeFilterCount(filters: Filters) {
  return (
    (filters.start || filters.end ? 1 : 0) +
    (filters.stations.length ? 1 : 0) +
    (filters.seasons.length ? 1 : 0) +
    (filters.categories.length ? 1 : 0)
  )
}
