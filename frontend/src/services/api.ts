import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { APP_CONFIG } from '@/app/config'
import { authUtils } from '@/lib/utils/auth'

const api = axios.create({
  baseURL: APP_CONFIG.apiUrl,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = authUtils.getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Access tokens live 15 minutes: on a 401, swap the refresh token for a new
// access token once and replay the request. Concurrent 401s share one refresh.
let refreshing: Promise<string> | null = null

function refreshAccessToken(): Promise<string> {
  const refresh = authUtils.getRefreshToken()
  if (!refresh) return Promise.reject(new Error('No refresh token'))
  refreshing ??= axios
    .post<{ access: string }>(`${APP_CONFIG.apiUrl}/auth/refresh/`, { refresh })
    .then((response) => {
      authUtils.setTokens(response.data.access, refresh)
      return response.data.access
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

const AUTH_PATHS = ['/auth/login/', '/auth/register/', '/auth/refresh/']

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined
    const isAuthCall = AUTH_PATHS.some((path) => original?.url?.includes(path))

    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true
      try {
        const access = await refreshAccessToken()
        original.headers.Authorization = `Bearer ${access}`
        return api(original)
      } catch {
        authUtils.clearTokens()
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export { api }
