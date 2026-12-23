import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, KeyRound, Loader2, LockKeyhole, ShieldAlert } from 'lucide-react'
import { PageHeader } from '@/components/analytics/PageParts'
import { AccessBadge } from '@/components/auth/AccessBadge'
import { PasswordInput } from '@/components/auth/PasswordInput'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { ROUTES } from '@/app/config'
import { cn } from '@/lib/utils'
import { CAPABILITY_COPY, CAPABILITY_ORDER, PASSWORD_RULES, changeOwnPassword, fmtMoment } from '@/lib/accounts'
import { apiFormErrors, type FormErrors } from '@/services/api'
import { useAuthStore } from '@/store/authStore'

const NO_ERRORS: FormErrors = { fields: {} }

function FieldError({ message, id }: { message?: string; id: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-[13px] leading-snug text-red-600 dark:text-red-400">
      {message}
    </p>
  )
}

function ChangePasswordForm({ required, username }: { required: boolean; username: string }) {
  const setUser = useAuthStore((s) => s.setUser)
  const navigate = useNavigate()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setDone(false)
    const local: Record<string, string> = {}
    if (!current) local.current_password = 'Enter your current password.'
    if (next.length < 10) local.new_password = 'Use at least 10 characters.'
    if (next && confirm !== next) local.confirm = 'The two new passwords do not match.'
    if (Object.keys(local).length) return setErrors({ fields: local })

    setSaving(true)
    setErrors(NO_ERRORS)
    try {
      const user = await changeOwnPassword(current, next)
      setUser(user)
      setCurrent('')
      setNext('')
      setConfirm('')
      setDone(true)
      // A first sign-in with a temporary password continues to the dashboard
      if (required) navigate(ROUTES.DASHBOARD, { replace: true })
    } catch (error) {
      setErrors(apiFormErrors(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {errors.detail && (
        <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-800 ring-1 ring-inset ring-red-100 dark:bg-red-950/30 dark:text-red-200 dark:ring-red-900/50">
          {errors.detail}
        </p>
      )}
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      <div className="space-y-2">
        <Label htmlFor="current-password">{required ? 'Temporary password' : 'Current password'}</Label>
        <PasswordInput
          id="current-password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          aria-invalid={Boolean(errors.fields.current_password)}
          aria-describedby="current-password-error"
        />
        <FieldError id="current-password-error" message={errors.fields.current_password} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-password">New password</Label>
        <PasswordInput
          id="new-password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          aria-invalid={Boolean(errors.fields.new_password)}
          aria-describedby="new-password-help new-password-error"
        />
        <p id="new-password-help" className="text-[12.5px] leading-snug text-neutral-500 dark:text-neutral-400">
          {PASSWORD_RULES}
        </p>
        <FieldError id="new-password-error" message={errors.fields.new_password} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm-password">Confirm new password</Label>
        <PasswordInput
          id="confirm-password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={Boolean(errors.fields.confirm)}
          aria-describedby="confirm-password-error"
        />
        <FieldError id="confirm-password-error" message={errors.fields.confirm} />
      </div>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button type="submit" disabled={saving} className="h-10 rounded-xl bg-forest-700 px-4 text-white hover:bg-forest-800 dark:bg-mint-300 dark:text-forest-950 dark:hover:bg-mint-200">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <KeyRound className="mr-2 h-4 w-4" aria-hidden />}
          {saving ? 'Saving…' : required ? 'Set my password' : 'Change password'}
        </Button>
        {done && (
          <p role="status" className="flex items-center gap-1.5 text-sm text-forest-700 dark:text-forest-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            Password changed. Other signed-in sessions have been ended.
          </p>
        )}
      </div>
    </form>
  )
}

export function AccountPage() {
  const user = useAuthStore((s) => s.user)
  if (!user) return null
  const required = user.must_change_password

  const details: { label: string; value: string }[] = [
    { label: 'Name', value: user.full_name || '—' },
    { label: 'Username', value: user.username },
    { label: 'Organisation', value: user.organisation || '—' },
    { label: 'Email', value: user.email || '—' },
    { label: 'Last sign-in', value: fmtMoment(user.last_login) },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Account"
        title="Your account"
        description="Your profile, what your access level includes, and your password. Profile details and access are managed by the platform administrator."
      />

      {required && (
        <div
          role="alert"
          className="mb-4 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3.5 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
          <div className="text-sm leading-relaxed">
            <p className="font-medium">Choose your own password to continue</p>
            <p className="mt-0.5 text-amber-800/90 dark:text-amber-200/80">
              Your current password was set by the administrator and is temporary. Enter it below with a new password only you know. The dashboard opens as soon as it is saved.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <section data-reveal className="surface p-5 sm:p-6" aria-labelledby="profile-title">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 id="profile-title" className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-50">
                Profile
              </h2>
              <AccessBadge role={user.role} prefix />
            </div>
            <dl className="mt-4 divide-y divide-neutral-100 text-sm dark:divide-white/[0.06]">
              {details.map((d) => (
                <div key={d.label} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 py-2.5">
                  <dt className="text-neutral-500 dark:text-neutral-400">{d.label}</dt>
                  <dd className="truncate text-neutral-900 dark:text-neutral-100">{d.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section data-reveal className="surface p-5 sm:p-6" aria-labelledby="access-title">
            <h2 id="access-title" className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-50">
              What your access includes
            </h2>
            <p className="mt-1 text-[13px] text-neutral-500 dark:text-neutral-400">
              Granted by the server for the {user.role_label} access level{user.role === 'viewer' ? ' and the options the administrator enabled for you' : ''}.
            </p>
            <ul className="mt-4 space-y-1">
              {CAPABILITY_ORDER.map((cap) => {
                const allowed = user.permissions[cap]
                const Icon = allowed ? CheckCircle2 : LockKeyhole
                return (
                  <li key={cap} className="flex items-start gap-3 rounded-xl px-1 py-2">
                    <Icon
                      className={cn('mt-0.5 h-4 w-4 shrink-0', allowed ? 'text-forest-600 dark:text-forest-300' : 'text-neutral-400 dark:text-neutral-500')}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <p className={cn('text-sm font-medium', allowed ? 'text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 dark:text-neutral-400')}>
                        {CAPABILITY_COPY[cap].label}
                        <span className="sr-only">{allowed ? ': included' : ': not included'}</span>
                      </p>
                      <p className="text-[12.5px] text-neutral-500 dark:text-neutral-400">{CAPABILITY_COPY[cap].detail}</p>
                    </div>
                    {!allowed && <span className="ml-auto shrink-0 pt-0.5 text-[11.5px] text-neutral-400 dark:text-neutral-500">Not included</span>}
                  </li>
                )
              })}
            </ul>
          </section>
        </div>

        <section data-reveal className="surface h-fit p-5 sm:p-6" aria-labelledby="password-title">
          <h2 id="password-title" className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-50">
            {required ? 'Set your password' : 'Change password'}
          </h2>
          <p className="mb-5 mt-1 text-[13px] text-neutral-500 dark:text-neutral-400">
            Changing your password signs out your other sessions. This session stays signed in.
          </p>
          <ChangePasswordForm required={required} username={user.username} />
        </section>
      </div>
    </div>
  )
}
