import { useCallback, useEffect, useState } from 'react'
import { analyticsClient, errorMessage, toSearch, type Query } from './api'

const cache = new Map<string, unknown>()
const inflight = new Map<string, Promise<unknown>>()
const MAX_ENTRIES = 120

/** Forget every cached result (on sign-in and sign-out). */
export function clearAnalyticsCache() {
  cache.clear()
  inflight.clear()
}

function load<T>(url: string): Promise<T> {
  if (cache.has(url)) return Promise.resolve(cache.get(url) as T)
  const pending = inflight.get(url)
  if (pending) return pending as Promise<T>

  const request = analyticsClient
    .get<T>(url)
    .then((response) => {
      if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string)
      cache.set(url, response.data)
      return response.data
    })
    .finally(() => inflight.delete(url))
  inflight.set(url, request)
  return request
}

export interface AnalyticsState<T> {
  data: T | undefined
  /** true on the first load, when there is nothing to show yet */
  loading: boolean
  /** true while new data loads and the previous result is still shown */
  refreshing: boolean
  error: string | null
  retry: () => void
}

/**
 * Fetch /analytics/<endpoint>/ with the given query. Results are cached per URL;
 * while a new query loads, the previous data stays on screen (no skeleton flash).
 * Pass `enabled: false` to skip the request.
 */
export function useAnalytics<T>(endpoint: string, query: Query, enabled = true): AnalyticsState<T> {
  const search = toSearch(query)
  const url = `/analytics/${endpoint}/${search ? `?${search}` : ''}`

  const [result, setResult] = useState<{ url: string; data: T } | undefined>()
  const [failure, setFailure] = useState<{ url: string; attempt: number; message: string } | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled || cache.has(url)) return
    let active = true
    load<T>(url)
      .then((data) => {
        if (active) setResult({ url, data })
      })
      .catch((err) => {
        if (active) setFailure({ url, attempt, message: errorMessage(err) })
      })
    return () => {
      active = false
    }
  }, [url, enabled, attempt])

  const retry = useCallback(() => {
    cache.delete(url)
    setAttempt((n) => n + 1)
  }, [url])

  // Everything below is derived: the cache answers for the current URL,
  // the last result stands in while a different URL is loading.
  const fresh = (cache.get(url) as T | undefined) ?? (result?.url === url ? result.data : undefined)
  const error = failure && failure.url === url && failure.attempt === attempt ? failure.message : null
  const data = fresh ?? result?.data
  const isPending = enabled && fresh === undefined && error === null

  return {
    data,
    loading: isPending && data === undefined,
    refreshing: isPending && data !== undefined,
    error,
    retry,
  }
}
