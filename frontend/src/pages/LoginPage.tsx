import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Info } from 'lucide-react'
import { AuthCard } from '@/components/auth/AuthCard'
import { AuthShell } from '@/components/auth/AuthShell'
import { LoginForm } from '@/components/auth/LoginForm'
import { ROUTES } from '@/app/config'
import { useAuthStore, type SessionUser } from '@/store/authStore'
import { isServerPath, safeNextPath } from '@/lib/redirect'

const NOTICE = {
  expired: 'Your session has ended. Sign in again to continue.',
  signed_out: 'You have signed out.',
} as const

export function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const status = useAuthStore((s) => s.status)
  const user = useAuthStore((s) => s.user)
  const endReason = useAuthStore((s) => s.endReason)
  const next = safeNextPath(params.get('next'))

  const proceed = (signedIn: SessionUser) => {
    // A temporary password is replaced before anything else opens
    if (signedIn.must_change_password) return navigate(ROUTES.ACCOUNT, { replace: true })
    if (isServerPath(next)) {
      // Django admin is not part of the SPA: a full page load, and only for those allowed in
      if (signedIn.permissions.admin_site) return window.location.assign(next)
      return navigate(ROUTES.DASHBOARD, { replace: true })
    }
    navigate(next, { replace: true })
  }

  // Already signed in (another tab, or a bookmarked sign-in page)
  useEffect(() => {
    if (status === 'authenticated' && user) proceed(user)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  return (
    <AuthShell
      eyebrow="Research & analytics"
      heading="Measured air quality across Bihar"
      intro="Sign in to explore AQI and pollutant trends, seasonal patterns, health-category exposure and station comparisons, all computed from the daily monitoring record."
    >
      <AuthCard title="Sign in" description="Use the account issued to you by the platform administrator.">
        {endReason && (
          <p
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-xl bg-neutral-100 px-3.5 py-3 text-[13.5px] leading-snug text-neutral-700 ring-1 ring-inset ring-neutral-200 dark:bg-white/[0.04] dark:text-neutral-300 dark:ring-white/[0.07]"
          >
            <Info className="mt-px h-4 w-4 shrink-0 text-neutral-500" aria-hidden />
            {NOTICE[endReason]}
          </p>
        )}
        <LoginForm onSignedIn={proceed} />
        <div className="mt-6 border-t border-neutral-200 pt-5 text-[13px] leading-relaxed text-neutral-500 dark:border-white/[0.07] dark:text-neutral-400">
          <p>
            <span className="font-medium text-neutral-700 dark:text-neutral-300">Need access?</span> Accounts are issued by the platform
            administrator; there is no self-registration.
          </p>
          <p className="mt-1.5">Forgotten your password? Ask the administrator to reset it.</p>
        </div>
      </AuthCard>
    </AuthShell>
  )
}
