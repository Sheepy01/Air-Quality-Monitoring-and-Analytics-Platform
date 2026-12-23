import { create } from 'zustand'
import { api } from '@/services/api'
import { ENDPOINTS } from '@/services/endpoints'
import { clearAnalyticsCache } from '@/lib/analytics/useAnalytics'
import { useChatStore } from '@/store/chatStore'

export type Role = 'admin' | 'viewer'
export type Capability = 'view_analytics' | 'export_data' | 'use_chatbot' | 'manage_users' | 'admin_site'

/** What the server says about the signed-in user. Held in memory only, never persisted. */
export interface SessionUser {
  id: number
  username: string
  full_name: string
  organisation: string
  email: string
  role: Role
  role_label: string
  permissions: Record<Capability, boolean>
  must_change_password: boolean
  last_login: string | null
}

type Status = 'loading' | 'authenticated' | 'anonymous'
type EndReason = 'expired' | 'signed_out' | null

interface SessionResponse {
  authenticated: boolean
  user?: SessionUser
}

interface AuthState {
  status: Status
  user: SessionUser | null
  /** Why the last session ended, for the sign-in page */
  endReason: EndReason
  /** Ask the server who is signed in (also issues the CSRF cookie) */
  refresh: () => Promise<void>
  signIn: (username: string, password: string) => Promise<SessionUser>
  signOut: () => Promise<void>
  setUser: (user: SessionUser) => void
  /** The server rejected the session (expired, signed out elsewhere, deactivated) */
  expire: () => void
}

/** Nothing from one account may linger for the next one on a shared computer */
function forgetSessionData() {
  clearAnalyticsCache()
  const chat = useChatStore.getState()
  chat.close()
  chat.clear()
}

function hasCsrfCookie() {
  return document.cookie.split(';').some((c) => c.trim().startsWith('csrftoken='))
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  status: 'loading',
  user: null,
  endReason: null,

  refresh: async () => {
    try {
      const { data } = await api.get<SessionResponse>(ENDPOINTS.AUTH.SESSION)
      if (data.authenticated && data.user) {
        // Unchanged account: keep the same object so nothing re-renders
        if (get().status === 'authenticated' && JSON.stringify(get().user) === JSON.stringify(data.user)) return
        set({ status: 'authenticated', user: data.user })
      } else if (get().status === 'authenticated') {
        // The server ended the session (expired, deactivated, signed out elsewhere)
        forgetSessionData()
        set({ status: 'anonymous', user: null, endReason: 'expired' })
      } else {
        set({ status: 'anonymous', user: null })
      }
    } catch {
      // Server unreachable. On first load, treat as signed out (protected pages then
      // offer sign-in); mid-session, keep the current state rather than signing out on a blip
      if (get().status === 'loading') set({ status: 'anonymous', user: null })
    }
  },

  signIn: async (username, password) => {
    if (!hasCsrfCookie()) await api.get(ENDPOINTS.AUTH.SESSION)
    const { data } = await api.post<SessionResponse>(ENDPOINTS.AUTH.LOGIN, { username, password })
    if (!data.user) throw new Error('Sign-in response had no user')
    forgetSessionData()
    set({ status: 'authenticated', user: data.user, endReason: null })
    return data.user
  },

  signOut: async () => {
    try {
      await api.post(ENDPOINTS.AUTH.LOGOUT)
    } catch {
      // the server session may already be gone; sign out locally regardless
    }
    forgetSessionData()
    set({ status: 'anonymous', user: null, endReason: 'signed_out' })
  },

  setUser: (user) => set({ status: 'authenticated', user }),

  expire: () => {
    if (get().status !== 'authenticated') return
    forgetSessionData()
    set({ status: 'anonymous', user: null, endReason: 'expired' })
  },
}))

/** Whether the signed-in user holds a capability (as reported by the server). */
export function useCan(capability: Capability) {
  return useAuthStore((state) => Boolean(state.user?.permissions[capability]))
}
