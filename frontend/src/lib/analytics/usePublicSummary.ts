import { useEffect, useState } from 'react'
import { api } from '@/services/api'
import { ENDPOINTS } from '@/services/endpoints'
import { errorMessage } from './api'
import type { PublicSummary } from './types'

// One copy per page load: the landing and sign-in pages share it
let cached: PublicSummary | undefined
let pending: Promise<PublicSummary> | null = null

function fetchSummary() {
  pending ??= api
    .get<PublicSummary>(ENDPOINTS.PUBLIC.SUMMARY)
    .then((response) => (cached = response.data))
    .finally(() => {
      pending = null
    })
  return pending
}

/** Headline figures for the public pages (full record, no filters, no account needed). */
export function usePublicSummary() {
  const [result, setResult] = useState<{ data?: PublicSummary; error: string | null }>({ data: cached, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (cached) return
    let active = true
    fetchSummary()
      .then((data) => active && setResult({ data, error: null }))
      .catch((err) => active && setResult({ error: errorMessage(err) }))
    return () => {
      active = false
    }
  }, [attempt])

  const data = result.data ?? cached
  return {
    data,
    loading: !data && !result.error,
    error: data ? null : result.error,
    retry: () => {
      setResult({ error: null })
      setAttempt((n) => n + 1)
    },
  }
}
