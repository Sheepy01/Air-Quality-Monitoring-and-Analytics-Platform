import axios from 'axios'
import { api } from '@/services/api'
import type { Filters } from './types'

// Analytics need a signed-in session; the shared client sends the session
// cookie and signs the app out if the server reports the session expired.
export const analyticsClient = api

export type QueryValue = string | number | null | undefined | (string | number)[]
export type Query = Record<string, QueryValue>

export function filtersToQuery(filters: Filters): Query {
  return {
    start: filters.start,
    end: filters.end,
    stations: filters.stations,
    seasons: filters.seasons,
    categories: filters.categories,
  }
}

/** Stable query string: arrays comma-joined, empty values dropped, keys sorted (cache-friendly). */
export function toSearch(query: Query): string {
  const params = new URLSearchParams()
  for (const key of Object.keys(query).sort()) {
    const value = query[key]
    if (value === null || value === undefined || value === '') continue
    if (Array.isArray(value)) {
      if (value.length) params.set(key, [...value].sort().join(','))
    } else {
      params.set(key, String(value))
    }
  }
  return params.toString()
}

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return 'Could not reach the analytics service. Check your connection and try again.'
    const detail = (error.response.data as { detail?: string } | undefined)?.detail
    if (detail) return detail
    if (error.response.status === 429) return 'Too many requests. Please wait a moment and try again.'
    return `The analytics service returned an error (${error.response.status}).`
  }
  return 'Something went wrong while loading this data.'
}
