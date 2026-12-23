import { useCallback, useEffect, useMemo, useState } from 'react'
import { KeyRound, Loader2, MoreHorizontal, Pencil, Power, RotateCcw, Search, ShieldCheck, UserPlus, Users, X } from 'lucide-react'
import { PageHeader } from '@/components/analytics/PageParts'
import { StatTile } from '@/components/analytics/StatTile'
import { AccessBadge } from '@/components/auth/AccessBadge'
import { PasswordInput } from '@/components/auth/PasswordInput'
import { CredentialsDialog, type IssuedCredentials } from '@/components/admin/CredentialsDialog'
import { UserFormDialog, type UserFormTarget, type UserSaved } from '@/components/admin/UserFormDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { fmtInt } from '@/lib/analytics/format'
import { CAPABILITY_COPY, CAPABILITY_ORDER, fmtDay, fmtMoment, listUsers, resetUserPassword, updateUser, type ManagedUser } from '@/lib/accounts'
import { apiErrorMessage, apiFormErrors } from '@/services/api'
import { useAuthStore, type Capability } from '@/store/authStore'

type RoleFilter = 'all' | 'admin' | 'viewer'
type StatusFilter = 'all' | 'active' | 'inactive'
type Confirm = { kind: 'deactivate' | 'activate' | 'reset'; user: ManagedUser }

const nameOf = (u: ManagedUser) => u.full_name || u.username

function initials(name: string) {
  const parts = name.split(/[\s._-]+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || name.slice(0, 2).toUpperCase()
}

function sortUsers(users: ManagedUser[]) {
  return [...users].sort((a, b) => a.username.localeCompare(b.username, undefined, { sensitivity: 'base' }))
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-neutral-100 p-0.5 ring-1 ring-inset ring-neutral-200/80 dark:bg-white/[0.04] dark:ring-white/[0.06]">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          onClick={() => onChange(key)}
          className={cn(
            'rounded-[10px] px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500',
            value === key
              ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-50'
              : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200'
          )}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

function StatusCell({ user }: { user: ManagedUser }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-[13px]', user.is_active ? 'text-neutral-800 dark:text-neutral-200' : 'text-neutral-500')}>
        <span className={cn('h-1.5 w-1.5 rounded-full', user.is_active ? 'bg-forest-500' : 'bg-neutral-400 dark:bg-neutral-600')} aria-hidden />
        {user.is_active ? 'Active' : 'Deactivated'}
      </span>
      {user.is_active && user.must_change_password && (
        <span className="whitespace-nowrap rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900/50">
          Temporary password
        </span>
      )}
    </div>
  )
}

/** Export / AirBot for one viewer, switched in place; administrators always have both */
function PermissionCell({
  user,
  field,
  pending,
  onToggle,
}: {
  user: ManagedUser
  field: 'can_export' | 'can_use_chatbot'
  pending: boolean
  onToggle: (user: ManagedUser, field: 'can_export' | 'can_use_chatbot', value: boolean) => void
}) {
  const label = field === 'can_export' ? 'Data export' : 'AirBot'
  if (user.role === 'admin') return <span className="text-[12.5px] text-neutral-500 dark:text-neutral-400">Included</span>
  return (
    <div className="flex items-center gap-2">
      <Switch
        checked={user[field]}
        onCheckedChange={(v) => onToggle(user, field, v)}
        disabled={pending || !user.is_active}
        aria-label={`${label} for ${nameOf(user)}`}
      />
      <span className="w-6 text-[12px] text-neutral-500 dark:text-neutral-400" aria-hidden>
        {user[field] ? 'On' : 'Off'}
      </span>
    </div>
  )
}

const MATRIX: Record<Capability, { admin: string; viewer: string }> = {
  view_analytics: { admin: 'Yes', viewer: 'Yes' },
  export_data: { admin: 'Yes', viewer: 'Per account, off by default' },
  use_chatbot: { admin: 'Yes', viewer: 'Per account, on by default' },
  manage_users: { admin: 'Yes', viewer: 'No' },
  admin_site: { admin: 'Yes', viewer: 'No' },
}

function AccessMatrix() {
  return (
    <section data-reveal className="surface mt-4 overflow-hidden" aria-labelledby="matrix-title">
      <header className="px-5 pt-[18px]">
        <h2 id="matrix-title" className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-50">
          What each access level can do
        </h2>
        <p className="mt-1 text-[13px] text-neutral-500 dark:text-neutral-400">Enforced by the server on every request, not only hidden in the interface.</p>
      </header>
      <div className="overflow-x-auto px-2 pb-3 pt-2">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-[12px] text-neutral-500 dark:text-neutral-400">
              <th scope="col" className="px-3 py-2 font-medium">Capability</th>
              <th scope="col" className="px-3 py-2 font-medium">Administrator</th>
              <th scope="col" className="px-3 py-2 font-medium">Ministry Viewer</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 dark:divide-white/[0.05]">
            {CAPABILITY_ORDER.map((cap) => (
              <tr key={cap}>
                <th scope="row" className="px-3 py-2.5 text-left font-normal">
                  <span className="block font-medium text-neutral-900 dark:text-neutral-100">{CAPABILITY_COPY[cap].label}</span>
                  <span className="block text-[12px] text-neutral-500 dark:text-neutral-400">{CAPABILITY_COPY[cap].detail}</span>
                </th>
                <td className="px-3 py-2.5 text-neutral-700 dark:text-neutral-300">{MATRIX[cap].admin}</td>
                <td className={cn('px-3 py-2.5', MATRIX[cap].viewer === 'No' ? 'text-neutral-400 dark:text-neutral-500' : 'text-neutral-700 dark:text-neutral-300')}>
                  {MATRIX[cap].viewer}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function UsersPage() {
  const [users, setUsers] = useState<ManagedUser[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [pending, setPending] = useState<Set<number>>(new Set())
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  const [formTarget, setFormTarget] = useState<UserFormTarget | null>(null)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const [resetManual, setResetManual] = useState(false)
  const [resetPassword, setResetPassword] = useState('')
  const [issued, setIssued] = useState<IssuedCredentials | null>(null)

  const load = useCallback(async () => {
    setLoadError(null)
    try {
      setUsers(sortUsers(await listUsers()))
    } catch (error) {
      setLoadError(apiErrorMessage(error, 'The account list could not be loaded.'))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  /** Put a changed account back into the list; refresh our own session if it was us */
  const replace = (user: ManagedUser) => {
    setUsers((list) => sortUsers([...(list ?? []).filter((u) => u.id !== user.id), user]))
    if (user.is_self) void useAuthStore.getState().refresh()
  }

  const stats = useMemo(() => {
    const list = users ?? []
    const active = list.filter((u) => u.is_active)
    return {
      total: list.length,
      active: active.length,
      inactive: list.length - active.length,
      admins: active.filter((u) => u.role === 'admin').length,
      viewers: active.filter((u) => u.role === 'viewer').length,
      exporters: active.filter((u) => u.role === 'viewer' && u.can_export).length,
      pendingPasswords: active.filter((u) => u.must_change_password).length,
    }
  }, [users])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (users ?? []).filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false
      if (statusFilter === 'active' && !u.is_active) return false
      if (statusFilter === 'inactive' && u.is_active) return false
      if (!q) return true
      return [u.username, u.full_name, u.organisation, u.email].some((v) => v.toLowerCase().includes(q))
    })
  }, [users, query, roleFilter, statusFilter])

  const togglePermission = async (user: ManagedUser, field: 'can_export' | 'can_use_chatbot', value: boolean) => {
    setPending((s) => new Set(s).add(user.id))
    setNotice(null)
    try {
      replace(await updateUser(user.id, { [field]: value }))
      const what = field === 'can_export' ? 'Data export' : 'AirBot'
      setNotice({ tone: 'success', text: `${what} ${value ? 'enabled' : 'disabled'} for ${nameOf(user)}.` })
    } catch (error) {
      setNotice({ tone: 'error', text: apiFormErrors(error).detail ?? 'The change could not be saved.' })
    } finally {
      setPending((s) => {
        const next = new Set(s)
        next.delete(user.id)
        return next
      })
    }
  }

  const onSaved = ({ user, temporaryPassword, created }: UserSaved) => {
    replace(user)
    setFormTarget(null)
    if (created) {
      setIssued({ username: user.username, displayName: nameOf(user), password: temporaryPassword ?? null, reason: 'created' })
    } else {
      setNotice({ tone: 'success', text: `Saved changes to ${nameOf(user)}.` })
    }
  }

  const openConfirm = (next: Confirm) => {
    setConfirmError(null)
    setResetManual(false)
    setResetPassword('')
    setConfirm(next)
  }

  const runConfirm = async () => {
    if (!confirm) return
    const { kind, user } = confirm
    setConfirmBusy(true)
    setConfirmError(null)
    try {
      if (kind === 'reset') {
        if (resetManual && resetPassword.length < 10) {
          setConfirmError('Use at least 10 characters.')
          return
        }
        const result = await resetUserPassword(user.id, resetManual ? resetPassword : undefined)
        replace(result.user)
        setConfirm(null)
        setIssued({ username: user.username, displayName: nameOf(user), password: result.temporary_password, reason: 'reset' })
      } else {
        const updated = await updateUser(user.id, { is_active: kind === 'activate' })
        replace(updated)
        setConfirm(null)
        setNotice({ tone: 'success', text: `${nameOf(user)} ${kind === 'activate' ? 'can sign in again' : 'has been deactivated and signed out'}.` })
      }
    } catch (error) {
      const errors = apiFormErrors(error)
      setConfirmError(errors.detail ?? Object.values(errors.fields).join(' '))
    } finally {
      setConfirmBusy(false)
    }
  }

  const filtersActive = query !== '' || roleFilter !== 'all' || statusFilter !== 'all'

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="User management"
        description="Create accounts, set each person’s access level and permissions, reset passwords and deactivate access. Every change is enforced by the server from the user’s next request."
      >
        <Button
          onClick={() => setFormTarget({ mode: 'create' })}
          className="h-10 rounded-xl bg-forest-700 px-4 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-forest-800 dark:bg-mint-300 dark:text-forest-950 dark:hover:bg-mint-200"
          data-reveal
        >
          <UserPlus className="mr-2 h-4 w-4" aria-hidden />
          New account
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Accounts"
          icon={Users}
          loading={!users && !loadError}
          value={fmtInt(stats.total)}
          detail={`${fmtInt(stats.active)} active · ${fmtInt(stats.inactive)} deactivated`}
        />
        <StatTile label="Administrators" icon={ShieldCheck} loading={!users && !loadError} value={fmtInt(stats.admins)} detail="Active accounts with full access" />
        <StatTile label="Ministry viewers" loading={!users && !loadError} value={fmtInt(stats.viewers)} detail="Active read-only accounts" />
        <StatTile
          label="Export enabled"
          loading={!users && !loadError}
          value={fmtInt(stats.exporters)}
          detail={stats.pendingPasswords ? `${fmtInt(stats.pendingPasswords)} awaiting first password change` : 'Viewers allowed to download CSV'}
        />
      </div>

      <section data-reveal className="surface mt-4 overflow-hidden" aria-labelledby="accounts-title">
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 pt-[18px]">
          <div>
            <h2 id="accounts-title" className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-50">
              Accounts
            </h2>
            <p className="mt-0.5 text-[13px] text-neutral-500 dark:text-neutral-400">
              {users ? `${fmtInt(visible.length)} of ${fmtInt(users.length)} shown` : 'Loading…'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search accounts"
                aria-label="Search accounts"
                className="h-9 w-[min(18rem,80vw)] rounded-xl pl-9"
              />
            </div>
            <Segmented<RoleFilter> label="Access level" value={roleFilter} onChange={setRoleFilter} options={[['all', 'All'], ['admin', 'Admins'], ['viewer', 'Viewers']]} />
            <Segmented<StatusFilter> label="Status" value={statusFilter} onChange={setStatusFilter} options={[['all', 'Any status'], ['active', 'Active'], ['inactive', 'Deactivated']]} />
          </div>
        </header>

        {notice && (
          <div
            role={notice.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'mx-5 mt-4 flex items-start justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[13px] ring-1 ring-inset',
              notice.tone === 'error'
                ? 'bg-red-50 text-red-800 ring-red-100 dark:bg-red-950/30 dark:text-red-200 dark:ring-red-900/50'
                : 'bg-forest-50 text-forest-900 ring-forest-100 dark:bg-forest-900/30 dark:text-forest-100 dark:ring-forest-800/50'
            )}
          >
            {notice.text}
            <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="rounded p-0.5 opacity-70 hover:opacity-100">
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        )}

        {loadError ? (
          <div className="flex items-center justify-between gap-3 px-5 py-6 text-sm text-neutral-600 dark:text-neutral-300" role="alert">
            {loadError}
            <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1 text-forest-700 hover:underline dark:text-forest-300">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Retry
            </button>
          </div>
        ) : !users ? (
          <div className="space-y-2 px-5 py-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-neutral-100 dark:bg-neutral-800/70" />
            ))}
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-y border-neutral-100 bg-neutral-50/70 text-left text-[12px] text-neutral-500 dark:border-white/[0.05] dark:bg-white/[0.02] dark:text-neutral-400">
                  <th scope="col" className="py-2.5 pl-5 pr-3 font-medium">User</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Access level</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Export</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">AirBot</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Created</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Last sign-in</th>
                  <th scope="col" className="py-2.5 pl-3 pr-5 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-white/[0.05]">
                {visible.map((u) => (
                  <tr key={u.id} className={cn('transition-colors hover:bg-neutral-50/60 dark:hover:bg-white/[0.02]', !u.is_active && 'opacity-70')} data-testid={`user-row-${u.username}`}>
                    <td className="py-3 pl-5 pr-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            'grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white',
                            u.role === 'admin' ? 'bg-gradient-to-br from-forest-500 to-forest-700' : 'bg-gradient-to-br from-neutral-400 to-neutral-600'
                          )}
                          aria-hidden
                        >
                          {initials(nameOf(u))}
                        </span>
                        <div className="min-w-0 max-w-[16rem]">
                          <p className="flex items-center gap-1.5 truncate font-medium text-neutral-900 dark:text-neutral-50">
                            {nameOf(u)}
                            {u.is_self && (
                              <span className="rounded-md bg-neutral-100 px-1.5 py-px text-[10.5px] font-medium text-neutral-600 dark:bg-white/[0.06] dark:text-neutral-300">You</span>
                            )}
                          </p>
                          <p className="truncate text-[12.5px] text-neutral-500 dark:text-neutral-400">
                            @{u.username}
                            {u.organisation && ` · ${u.organisation}`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <AccessBadge role={u.role} />
                    </td>
                    <td className="px-3 py-3">
                      <StatusCell user={u} />
                    </td>
                    <td className="px-3 py-3">
                      <PermissionCell user={u} field="can_export" pending={pending.has(u.id)} onToggle={togglePermission} />
                    </td>
                    <td className="px-3 py-3">
                      <PermissionCell user={u} field="can_use_chatbot" pending={pending.has(u.id)} onToggle={togglePermission} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[13px] text-neutral-700 dark:text-neutral-300">
                      {fmtDay(u.date_joined)}
                      <span className="block text-[12px] text-neutral-500 dark:text-neutral-400">{u.created_by ? `by @${u.created_by}` : 'Before access control'}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[13px] text-neutral-700 dark:text-neutral-300">{u.last_login ? fmtMoment(u.last_login) : <span className="text-neutral-400">Never</span>}</td>
                    <td className="py-3 pl-3 pr-5 text-right">
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger
                          className="inline-grid h-8 w-8 place-items-center rounded-lg text-neutral-500 outline-none transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-forest-500 data-[state=open]:bg-neutral-100 dark:hover:bg-white/[0.06] dark:hover:text-neutral-100 dark:data-[state=open]:bg-white/[0.06]"
                          aria-label={`Actions for ${nameOf(u)}`}
                        >
                          {pending.has(u.id) ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <MoreHorizontal className="h-4 w-4" aria-hidden />}
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56 rounded-xl p-1.5">
                          <DropdownMenuLabel className="truncate px-2.5 text-xs font-normal text-neutral-500">@{u.username}</DropdownMenuLabel>
                          <DropdownMenuItem className="cursor-pointer rounded-lg px-2.5 py-2" onSelect={() => setFormTarget({ mode: 'edit', user: u })}>
                            <Pencil aria-hidden /> Edit details & access
                          </DropdownMenuItem>
                          <DropdownMenuItem className="cursor-pointer rounded-lg px-2.5 py-2" disabled={u.is_self} onSelect={() => openConfirm({ kind: 'reset', user: u })}>
                            <KeyRound aria-hidden /> Reset password
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {u.is_active ? (
                            <DropdownMenuItem
                              className="cursor-pointer rounded-lg px-2.5 py-2 text-red-700 focus:bg-red-50 focus:text-red-800 dark:text-red-300 dark:focus:bg-red-950/40"
                              disabled={u.is_self}
                              onSelect={() => openConfirm({ kind: 'deactivate', user: u })}
                            >
                              <Power aria-hidden /> Deactivate account
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem className="cursor-pointer rounded-lg px-2.5 py-2" onSelect={() => openConfirm({ kind: 'activate', user: u })}>
                              <Power aria-hidden /> Reactivate account
                            </DropdownMenuItem>
                          )}
                          {u.is_self && <p className="px-2.5 pb-1 pt-1.5 text-[11.5px] leading-snug text-neutral-500">Use the Account page for your own password.</p>}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visible.length === 0 && (
              <div className="px-5 py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
                No accounts match.
                {filtersActive && (
                  <button
                    type="button"
                    className="ml-1.5 font-medium text-forest-700 hover:underline dark:text-forest-300"
                    onClick={() => {
                      setQuery('')
                      setRoleFilter('all')
                      setStatusFilter('all')
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <AccessMatrix />

      <UserFormDialog target={formTarget} onClose={() => setFormTarget(null)} onSaved={onSaved} />
      <CredentialsDialog issued={issued} onClose={() => setIssued(null)} />

      <AlertDialog open={Boolean(confirm)} onOpenChange={(open) => !open && !confirmBusy && setConfirm(null)}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
          {confirm && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {confirm.kind === 'deactivate' && `Deactivate ${nameOf(confirm.user)}?`}
                  {confirm.kind === 'activate' && `Reactivate ${nameOf(confirm.user)}?`}
                  {confirm.kind === 'reset' && `Reset the password for ${nameOf(confirm.user)}?`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {confirm.kind === 'deactivate' &&
                    'They are signed out at their next request and cannot sign in until the account is reactivated. The account and its history are kept.'}
                  {confirm.kind === 'activate' && `They can sign in again with their existing password, with the ${confirm.user.role_label} access level.`}
                  {confirm.kind === 'reset' &&
                    'Their current password stops working and any session they have open ends. They must choose a new password the next time they sign in.'}
                </AlertDialogDescription>
              </AlertDialogHeader>

              {confirm.kind === 'reset' && (
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                    <input type="checkbox" checked={resetManual} onChange={(e) => setResetManual(e.target.checked)} className="accent-forest-600" />
                    Set the temporary password myself
                  </label>
                  {resetManual && (
                    <div className="space-y-1.5">
                      <Label htmlFor="reset-password">Temporary password</Label>
                      <PasswordInput id="reset-password" autoComplete="new-password" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} />
                    </div>
                  )}
                </div>
              )}

              {confirmError && (
                <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-800 ring-1 ring-inset ring-red-100 dark:bg-red-950/30 dark:text-red-200 dark:ring-red-900/50">
                  {confirmError}
                </p>
              )}

              <AlertDialogFooter>
                <AlertDialogCancel disabled={confirmBusy}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(event) => {
                    event.preventDefault()
                    void runConfirm()
                  }}
                  disabled={confirmBusy}
                  className={cn(
                    'text-white',
                    confirm.kind === 'deactivate' ? 'bg-red-600 hover:bg-red-700' : 'bg-forest-700 hover:bg-forest-800 dark:bg-mint-300 dark:text-forest-950 dark:hover:bg-mint-200'
                  )}
                >
                  {confirmBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
                  {confirm.kind === 'deactivate' && 'Deactivate'}
                  {confirm.kind === 'activate' && 'Reactivate'}
                  {confirm.kind === 'reset' && 'Reset password'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
