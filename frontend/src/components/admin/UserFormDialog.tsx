import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Eye, Loader2, ShieldCheck } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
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
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { PasswordInput } from '@/components/auth/PasswordInput'
import { cn } from '@/lib/utils'
import { PASSWORD_RULES, ROLE_LABEL, createUser, updateUser, type ManagedUser, type UserFields } from '@/lib/accounts'
import { apiFormErrors, type FormErrors } from '@/services/api'
import type { Role } from '@/store/authStore'

export type UserFormTarget = { mode: 'create' } | { mode: 'edit'; user: ManagedUser }

export interface UserSaved {
  user: ManagedUser
  /** Set after creating an account: the generated password, or null if the admin typed one */
  temporaryPassword?: string | null
  created: boolean
}

interface FormState {
  username: string
  full_name: string
  organisation: string
  email: string
  role: Role
  can_export: boolean
  can_use_chatbot: boolean
  passwordMode: 'generate' | 'manual'
  password: string
}

const ROLE_OPTIONS: { role: Role; icon: typeof Eye; summary: string }[] = [
  { role: 'viewer', icon: Eye, summary: 'Read-only analytics: overview, AQI, pollutants, health, map. Export and AirBot per account.' },
  { role: 'admin', icon: ShieldCheck, summary: 'Everything, including user management, export and data administration.' },
]

function initialState(target: UserFormTarget | null): FormState {
  const u = target?.mode === 'edit' ? target.user : null
  return {
    username: u?.username ?? '',
    full_name: u?.full_name ?? '',
    organisation: u?.organisation ?? '',
    email: u?.email ?? '',
    role: u?.role ?? 'viewer',
    can_export: u?.can_export ?? false, // export is off unless the administrator enables it
    can_use_chatbot: u?.can_use_chatbot ?? true,
    passwordMode: 'generate',
    password: '',
  }
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !error && <p className="text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="text-[12.5px] leading-snug text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  )
}

function ToggleRow({ id, label, detail, checked, onChange }: { id: string; label: string; detail: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <div>
        <p id={`${id}-label`} className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
          {label}
        </p>
        <p className="text-[12.5px] text-neutral-500 dark:text-neutral-400">{detail}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-labelledby={`${id}-label`} className="mt-0.5" />
    </div>
  )
}

/** Create an account, or edit one (details, access level and viewer permissions) */
export function UserFormDialog({ target, onClose, onSaved }: { target: UserFormTarget | null; onClose: () => void; onSaved: (saved: UserSaved) => void }) {
  const [form, setForm] = useState<FormState>(() => initialState(target))
  const [errors, setErrors] = useState<FormErrors>({ fields: {} })
  const [saving, setSaving] = useState(false)
  const [confirmRole, setConfirmRole] = useState(false)

  const editing = target?.mode === 'edit' ? target.user : null
  const isSelf = Boolean(editing?.is_self)
  const roleChanged = Boolean(editing && editing.role !== form.role)

  useEffect(() => {
    if (target) {
      setForm(initialState(target))
      setErrors({ fields: {} })
      setConfirmRole(false)
    }
  }, [target])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))

  const save = async () => {
    setSaving(true)
    setErrors({ fields: {} })
    const fields: UserFields = {
      username: form.username.trim(),
      full_name: form.full_name.trim(),
      organisation: form.organisation.trim(),
      email: form.email.trim(),
      can_export: form.can_export,
      can_use_chatbot: form.can_use_chatbot,
    }
    if (!isSelf) fields.role = form.role
    try {
      if (editing) {
        const user = await updateUser(editing.id, fields)
        onSaved({ user, created: false })
      } else {
        const manual = form.passwordMode === 'manual'
        const result = await createUser({ ...fields, username: form.username.trim(), role: form.role, password: manual ? form.password : '' })
        onSaved({ user: result.user, temporaryPassword: result.temporary_password, created: true })
      }
    } catch (error) {
      setErrors(apiFormErrors(error))
    } finally {
      setSaving(false)
      setConfirmRole(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const local: Record<string, string> = {}
    if (!/^[A-Za-z0-9_.@+-]{3,150}$/.test(form.username.trim())) local.username = 'Use 3–150 characters: letters, digits and . _ @ + -'
    if (!editing && form.passwordMode === 'manual' && form.password.length < 10) local.password = 'Use at least 10 characters.'
    if (Object.keys(local).length) return setErrors({ fields: local })
    if (roleChanged) return setConfirmRole(true) // access-level changes are confirmed first
    void save()
  }

  return (
    <>
      <Dialog open={Boolean(target)} onOpenChange={(open) => !open && !saving && onClose()}>
        <DialogContent className="max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl p-0">
          <form onSubmit={submit} noValidate>
            <DialogHeader className="border-b border-neutral-100 px-6 pb-4 pt-6 text-left dark:border-white/[0.06]">
              <DialogTitle className="font-display text-[22px] font-medium tracking-[-0.01em]">
                {editing ? `Edit ${editing.full_name || editing.username}` : 'New account'}
              </DialogTitle>
              <DialogDescription>
                {editing
                  ? 'Changes apply from the user’s next request; they do not need to sign in again.'
                  : 'There is no self-registration: accounts exist only when an administrator creates them.'}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 px-6 py-5">
              {errors.detail && (
                <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-800 ring-1 ring-inset ring-red-100 dark:bg-red-950/30 dark:text-red-200 dark:ring-red-900/50">
                  {errors.detail}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="user-username" label="Username" error={errors.fields.username} hint={editing ? undefined : 'Used to sign in. Letters, digits and . _ @ + -'}>
                  <Input
                    id="user-username"
                    value={form.username}
                    onChange={(e) => set('username', e.target.value)}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="h-10 rounded-xl"
                    aria-invalid={Boolean(errors.fields.username)}
                    required
                  />
                </Field>
                <Field id="user-full-name" label="Full name" error={errors.fields.full_name}>
                  <Input id="user-full-name" value={form.full_name} onChange={(e) => set('full_name', e.target.value)} autoComplete="off" className="h-10 rounded-xl" />
                </Field>
                <Field id="user-organisation" label="Organisation" error={errors.fields.organisation}>
                  <Input
                    id="user-organisation"
                    value={form.organisation}
                    onChange={(e) => set('organisation', e.target.value)}
                    placeholder="e.g. Department of Environment"
                    autoComplete="off"
                    className="h-10 rounded-xl"
                  />
                </Field>
                <Field id="user-email" label="Email (optional)" error={errors.fields.email}>
                  <Input id="user-email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} autoComplete="off" className="h-10 rounded-xl" />
                </Field>
              </div>

              <fieldset>
                <legend className="text-sm font-medium">Access level</legend>
                {isSelf && <p className="mt-1 text-[12.5px] text-neutral-500 dark:text-neutral-400">You can’t change your own access level.</p>}
                <div role="radiogroup" aria-label="Access level" className="mt-2 grid gap-2 sm:grid-cols-2">
                  {ROLE_OPTIONS.map((option) => {
                    const selected = form.role === option.role
                    const Icon = option.icon
                    return (
                      <button
                        key={option.role}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={isSelf}
                        onClick={() => set('role', option.role)}
                        className={cn(
                          'rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 disabled:cursor-not-allowed disabled:opacity-60',
                          selected
                            ? 'border-forest-500 bg-forest-50/70 ring-1 ring-forest-500 dark:border-forest-400 dark:bg-forest-900/30 dark:ring-forest-400'
                            : 'border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50 dark:border-white/[0.08] dark:hover:bg-white/[0.03]'
                        )}
                      >
                        <span className="flex items-center gap-2 text-sm font-medium text-neutral-900 dark:text-neutral-50">
                          <Icon className={cn('h-4 w-4', selected ? 'text-forest-700 dark:text-forest-300' : 'text-neutral-400')} aria-hidden />
                          {ROLE_LABEL[option.role]}
                        </span>
                        <span className="mt-1 block text-[12.5px] leading-snug text-neutral-500 dark:text-neutral-400">{option.summary}</span>
                      </button>
                    )
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="text-sm font-medium">Permissions</legend>
                {form.role === 'admin' ? (
                  <p className="mt-1.5 text-[13px] text-neutral-500 dark:text-neutral-400">
                    Administrators have every permission: export, AirBot, user management and data administration.
                  </p>
                ) : (
                  <div className="mt-1 divide-y divide-neutral-100 dark:divide-white/[0.06]">
                    <ToggleRow
                      id="perm-export"
                      label="Data export (CSV)"
                      detail="Off by default. Allows downloading filtered daily records."
                      checked={form.can_export}
                      onChange={(v) => set('can_export', v)}
                    />
                    <ToggleRow
                      id="perm-chatbot"
                      label="AirBot assistant"
                      detail="Ask questions about the monitoring data in plain language."
                      checked={form.can_use_chatbot}
                      onChange={(v) => set('can_use_chatbot', v)}
                    />
                  </div>
                )}
              </fieldset>

              {!editing && (
                <fieldset>
                  <legend className="text-sm font-medium">Temporary password</legend>
                  <div role="radiogroup" aria-label="Temporary password" className="mt-2 space-y-2">
                    {(
                      [
                        ['generate', 'Generate a strong password (recommended)', 'Shown once after the account is created.'],
                        ['manual', 'Set it myself', PASSWORD_RULES],
                      ] as const
                    ).map(([mode, label, detail]) => (
                      <label
                        key={mode}
                        className={cn(
                          'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                          form.passwordMode === mode ? 'border-forest-500 bg-forest-50/50 dark:border-forest-400 dark:bg-forest-900/20' : 'border-neutral-200 dark:border-white/[0.08]'
                        )}
                      >
                        <input
                          type="radio"
                          name="password-mode"
                          value={mode}
                          checked={form.passwordMode === mode}
                          onChange={() => set('passwordMode', mode)}
                          className="mt-1 accent-forest-600"
                        />
                        <span>
                          <span className="block text-sm font-medium text-neutral-900 dark:text-neutral-100">{label}</span>
                          <span className="block text-[12.5px] leading-snug text-neutral-500 dark:text-neutral-400">{detail}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  {form.passwordMode === 'manual' && (
                    <div className="mt-3">
                      <Field id="user-password" label="Temporary password" error={errors.fields.password}>
                        <PasswordInput id="user-password" autoComplete="new-password" value={form.password} onChange={(e) => set('password', e.target.value)} />
                      </Field>
                    </div>
                  )}
                  {form.passwordMode === 'generate' && errors.fields.password && <p className="mt-2 text-[12.5px] text-red-600 dark:text-red-400">{errors.fields.password}</p>}
                  <p className="mt-2 text-[12.5px] text-neutral-500 dark:text-neutral-400">The user must replace it with their own password at first sign-in.</p>
                </fieldset>
              )}
            </div>

            <DialogFooter className="gap-2 border-t border-neutral-100 px-6 py-4 dark:border-white/[0.06]">
              <Button type="button" variant="outline" className="rounded-xl" onClick={onClose} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="rounded-xl bg-forest-700 text-white hover:bg-forest-800 dark:bg-mint-300 dark:text-forest-950 dark:hover:bg-mint-200">
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
                {editing ? 'Save changes' : 'Create account'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmRole} onOpenChange={(open) => !saving && setConfirmRole(open)}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Change access level to {ROLE_LABEL[form.role]}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {form.role === 'admin'
                ? `${editing?.full_name || editing?.username} will be able to manage every account (including yours), export data and change datasets in data administration.`
                : `${editing?.full_name || editing?.username} will lose user management and data administration, and keep read-only analytics with the permissions set below.`}{' '}
              The change applies from their next request.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                void save()
              }}
              disabled={saving}
              className={cn(form.role === 'admin' ? 'bg-amber-600 text-white hover:bg-amber-700' : 'bg-forest-700 text-white hover:bg-forest-800')}
            >
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
              Change access level
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
