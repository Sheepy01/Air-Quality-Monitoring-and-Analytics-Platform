import { useEffect, type ReactNode } from 'react'
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { ArrowLeft, LockKeyhole } from 'lucide-react'
import { BrandMark } from '@/components/layout/BrandMark'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/app/config'
import { useAuthStore, useCan, type Capability } from '@/store/authStore'

/** Shown for the moment it takes to ask the server who is signed in */
export function SessionSplash() {
  return (
    <div className="grid min-h-screen place-items-center bg-background" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-4">
        <BrandMark className="h-10 w-10 animate-pulse motion-reduce:animate-none" />
        <span className="text-sm text-neutral-500 dark:text-neutral-400">Checking your session…</span>
      </div>
    </div>
  )
}

/**
 * Pages behind sign-in. The decision uses the session the server reported;
 * the server enforces the same rules on every API call regardless.
 */
export function RequireAuth() {
  const status = useAuthStore((s) => s.status)
  const user = useAuthStore((s) => s.user)
  const location = useLocation()

  if (status === 'loading') return <SessionSplash />
  if (status !== 'authenticated' || !user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  // A temporary password must be replaced before anything else
  if (user.must_change_password && location.pathname !== ROUTES.ACCOUNT) {
    return <Navigate to={ROUTES.ACCOUNT} replace />
  }
  return <Outlet />
}

const DENIED: Record<Capability, { title: string; body: string }> = {
  view_analytics: {
    title: 'The dashboard is not part of your access',
    body: 'Your account does not include the analytics dashboard. Contact the platform administrator.',
  },
  export_data: {
    title: 'Data export is not enabled for your account',
    body: 'Every chart, map and table remains available to explore. The platform administrator can enable CSV export for your account if you need the underlying records.',
  },
  use_chatbot: {
    title: 'AirBot is not enabled for your account',
    body: 'The platform administrator can enable AirBot for your account.',
  },
  manage_users: {
    title: 'User management is for administrators',
    body: 'Accounts and access levels are managed by the platform administrator.',
  },
  admin_site: {
    title: 'Platform administration is for administrators',
    body: 'Datasets and system settings are managed by the platform administrator.',
  },
}

export function AccessDenied({ capability }: { capability: Capability }) {
  const copy = DENIED[capability]
  // Access may have been granted since the session was read: check once with the server
  useEffect(() => {
    void useAuthStore.getState().refresh()
  }, [])
  return (
    <div className="mx-auto max-w-xl py-16 text-center" data-reveal>
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-neutral-100 text-neutral-500 ring-1 ring-inset ring-neutral-200 dark:bg-white/[0.04] dark:text-neutral-400 dark:ring-white/[0.08]">
        <LockKeyhole className="h-5 w-5" aria-hidden />
      </span>
      <p className="eyebrow mt-6">Access level</p>
      <h1 className="mt-2 font-display text-[28px] font-medium leading-tight tracking-[-0.015em] text-neutral-900 dark:text-neutral-50">
        {copy.title}
      </h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">{copy.body}</p>
      <Button asChild variant="outline" className="mt-7 rounded-xl">
        <Link to={ROUTES.DASHBOARD}>
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden />
          Back to the overview
        </Link>
      </Button>
    </div>
  )
}

/** Renders the page only when the server granted the capability. */
export function RequirePermission({ capability, children }: { capability: Capability; children: ReactNode }) {
  const allowed = useCan(capability)
  return allowed ? <>{children}</> : <AccessDenied capability={capability} />
}
