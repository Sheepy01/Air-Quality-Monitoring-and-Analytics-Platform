import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { APP_CONFIG } from '@/app/config'

/**
 * The app's single API client.
 *
 * Authentication is the server's session cookie: it is httpOnly, so no script
 * (ours or an injected one) can read it, and nothing about the session or the
 * user's permissions is kept in browser storage. Unsafe requests echo the
 * CSRF cookie in the X-CSRFToken header, as Django requires.
 */
export const api = axios.create({
  baseURL: APP_CONFIG.apiUrl,
  timeout: 60000,
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: 'csrftoken',
  xsrfHeaderName: 'X-CSRFToken',
  headers: { 'Content-Type': 'application/json' },
})

export type SessionEvent = 'expired' | 'password_change_required' | 'permissions_changed'

const listeners = new Set<(event: SessionEvent) => void>()

/** The auth store listens here, so any 401 anywhere signs the app out cleanly. */
export function onSessionEvent(listener: (event: SessionEvent) => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// Calls whose 401 means "wrong password" or "not signed in yet", not "session expired"
const AUTH_CALLS = ['/auth/login/', '/auth/me/', '/auth/logout/']

/** The API's machine-readable error code (also from blob responses, e.g. the CSV export). */
export async function apiErrorCode(error: unknown): Promise<string | undefined> {
  if (!axios.isAxiosError(error)) return undefined
  const data = error.response?.data as unknown
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text())?.code
    } catch {
      return undefined
    }
  }
  return (data as { code?: string } | undefined)?.code
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as (InternalAxiosRequestConfig & { _csrfRetried?: boolean }) | undefined
    const status = error.response?.status
    const isAuthCall = AUTH_CALLS.some((path) => config?.url?.includes(path))
    const code = status === 401 || status === 403 ? await apiErrorCode(error) : undefined

    // A stale CSRF token (e.g. after signing in in another tab): refresh it once and replay
    if (status === 403 && code === 'csrf_failed' && config && !config._csrfRetried) {
      config._csrfRetried = true
      await api.get('/auth/me/')
      return api(config)
    }
    if (status === 401 && !isAuthCall) listeners.forEach((listener) => listener('expired'))
    if (status === 403 && code === 'password_change_required') listeners.forEach((listener) => listener('password_change_required'))
    // The administrator may have changed this account's access since the page loaded:
    // re-read it so the interface matches what the server now allows
    if (status === 403 && code === 'permission_denied' && !isAuthCall) listeners.forEach((listener) => listener('permissions_changed'))
    return Promise.reject(error)
  }
)

/** Human-readable message from a failed request. */
export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!axios.isAxiosError(error)) return fallback
  if (!error.response) return 'Could not reach the server. Check your connection and try again.'
  const data = error.response.data as { detail?: unknown } | undefined
  return typeof data?.detail === 'string' ? data.detail : fallback
}

export interface FormErrors {
  /** Problem with the request as a whole */
  detail?: string
  /** First message(s) per field, as the server's validation reported them */
  fields: Record<string, string>
}

/** Split a failed form submission into an overall message and per-field messages. */
export function apiFormErrors(error: unknown): FormErrors {
  const fields: Record<string, string> = {}
  let detail: string | undefined
  const data = axios.isAxiosError(error) ? (error.response?.data as unknown) : undefined
  if (data && typeof data === 'object' && !(data instanceof Blob)) {
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      if (key === 'code') continue
      const text = Array.isArray(value) ? value.map(String).join(' ') : typeof value === 'string' ? value : ''
      if (!text) continue
      if (key === 'detail' || key === 'non_field_errors') detail = text
      else fields[key] = text
    }
  }
  if (!detail && Object.keys(fields).length === 0) detail = apiErrorMessage(error)
  return { detail, fields }
}
