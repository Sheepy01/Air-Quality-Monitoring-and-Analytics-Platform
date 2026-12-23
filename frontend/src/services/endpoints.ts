// Paths relative to VITE_API_BASE_URL (…/api/v1). Every entry exists in backend/air/*urls.py.
export const ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login/',
    REGISTER: '/auth/register/',
    REFRESH: '/auth/refresh/',
    LOGOUT: '/auth/logout/',
    PROFILE: '/auth/me/',
  },
  ANALYTICS: {
    META: '/analytics/meta/',
    OVERVIEW: '/analytics/overview/',
    TREND: '/analytics/trend/',
    STATIONS: '/analytics/stations/',
    HEATMAPS: '/analytics/heatmaps/',
    DISTRIBUTION: '/analytics/distribution/',
    CORRELATION: '/analytics/correlation/',
    INSIGHTS: '/analytics/insights/',
    EXPORT: '/analytics/export/',
  },
  CHAT: {
    MESSAGE: '/chat/',
  },
} as const
