import { useMemo, useSyncExternalStore } from 'react'
import { useFilterStore } from '@/store/filterStore'
import { filtersToQuery, type Query } from './api'
import type { Meta, MetricKey } from './types'
import { useAnalytics } from './useAnalytics'

function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

const isDarkNow = () => document.documentElement.classList.contains('dark')

/** Follows the `dark` class the navbar toggle sets on <html> */
export function useIsDark() {
  return useSyncExternalStore(subscribeTheme, isDarkNow, () => false)
}

/** Dataset metadata: date range, locations, metrics (cached for the session) */
export function useMeta() {
  return useAnalytics<Meta>('meta', {})
}

/** Current filters as an API query, plus the selected metric */
export function useFilterQuery(): { query: Query; metric: MetricKey } {
  const filters = useFilterStore((s) => s.filters)
  const metric = useFilterStore((s) => s.metric)
  const query = useMemo(() => filtersToQuery(filters), [filters])
  return { query, metric }
}
