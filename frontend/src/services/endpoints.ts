export const ENDPOINTS = {
  AUTH: {
    SESSION: '/auth/me/',
    LOGIN: '/auth/login/',
    LOGOUT: '/auth/logout/',
    PASSWORD: '/auth/password/',
    USERS: '/auth/users/',
    user: (id: number) => `/auth/users/${id}/`,
    resetPassword: (id: number) => `/auth/users/${id}/reset-password/`,
  },
  PUBLIC: {
    SUMMARY: '/public/summary/',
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
