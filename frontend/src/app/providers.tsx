import React, { useEffect, useRef } from 'react'
import { BrowserRouter, useLocation } from 'react-router-dom'
import { onSessionEvent } from '@/services/api'
import { useAuthStore } from '@/store/authStore'

interface AppProvidersProps {
  children: React.ReactNode
}

/** Asks the server for the session once, and reacts when the server ends it. */
function SessionBootstrap() {
  useEffect(() => {
    const { refresh, expire } = useAuthStore.getState()
    void refresh()
    // Old builds kept JWTs in localStorage; they are no longer used
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('auth-storage')
    const unsubscribe = onSessionEvent((event) => {
      if (event === 'expired') expire()
      // password_change_required / permissions_changed: re-read the account from the server;
      // the route guards and navigation then follow what it now allows
      else void refresh()
    })

    // Returning to the tab re-reads the account (at most every 30 s), so access the
    // administrator granted or removed meanwhile shows without a reload
    let last = Date.now()
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 30_000) return
      if (useAuthStore.getState().status !== 'authenticated') return
      last = Date.now()
      void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [])

  // Each navigation re-validates the session (at most every 5 s): a deactivated account,
  // or one whose access changed, is caught even on pages served from the in-memory cache
  const { pathname } = useLocation()
  const lastCheck = useRef(0)
  useEffect(() => {
    const { status, refresh } = useAuthStore.getState()
    if (status !== 'authenticated' || Date.now() - lastCheck.current < 5_000) return
    lastCheck.current = Date.now()
    void refresh()
  }, [pathname])

  return null
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <BrowserRouter>
      <SessionBootstrap />
      {children}
    </BrowserRouter>
  )
}
