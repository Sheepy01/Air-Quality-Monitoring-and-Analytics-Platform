import { useState } from 'react'
import { Check, Copy, KeyRound } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

export interface IssuedCredentials {
  username: string
  displayName: string
  /** Null when the administrator typed the password themselves */
  password: string | null
  reason: 'created' | 'reset'
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard unavailable (permissions, insecure context): the value stays selectable on screen
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-forest-700 transition-colors hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 dark:text-forest-300 dark:hover:bg-forest-900/40"
    >
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      {copied ? 'Copied' : label}
    </button>
  )
}

/**
 * Shows a temporary password exactly once. It is not stored anywhere in the
 * browser; closing this dialog discards it.
 */
export function CredentialsDialog({ issued, onClose }: { issued: IssuedCredentials | null; onClose: () => void }) {
  const signInUrl = `${window.location.origin}/login`
  const details = issued?.password ? `Username: ${issued.username}\nTemporary password: ${issued.password}\nSign in at: ${signInUrl}` : ''

  return (
    <AlertDialog open={Boolean(issued)} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
        {issued && (
          <>
            <AlertDialogHeader>
              <span className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-forest-50 text-forest-700 ring-1 ring-inset ring-forest-100 dark:bg-forest-900/40 dark:text-forest-300 dark:ring-forest-800/50">
                <KeyRound className="h-5 w-5" aria-hidden />
              </span>
              <AlertDialogTitle>{issued.reason === 'created' ? `Account created for ${issued.displayName}` : `Password reset for ${issued.displayName}`}</AlertDialogTitle>
              <AlertDialogDescription>
                {issued.password
                  ? 'Share these details with the user through a secure channel. The password is shown only now and is not stored in the browser.'
                  : 'The password you entered is now their temporary password. Share it through a secure channel.'}{' '}
                They must choose their own password when they first sign in.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <dl className="space-y-2 rounded-xl bg-neutral-50 p-3 ring-1 ring-inset ring-neutral-200 dark:bg-white/[0.03] dark:ring-white/[0.07]">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <dt className="text-[11.5px] text-neutral-500 dark:text-neutral-400">Username</dt>
                  <dd className="truncate font-mono text-sm text-neutral-900 dark:text-neutral-50">{issued.username}</dd>
                </div>
                <CopyButton text={issued.username} label="Copy" />
              </div>
              {issued.password && (
                <div className="flex items-center justify-between gap-3 border-t border-neutral-200 pt-2 dark:border-white/[0.07]">
                  <div className="min-w-0">
                    <dt className="text-[11.5px] text-neutral-500 dark:text-neutral-400">Temporary password</dt>
                    <dd className="select-all break-all font-mono text-[15px] tracking-wide text-neutral-900 dark:text-neutral-50" data-testid="temporary-password">
                      {issued.password}
                    </dd>
                  </div>
                  <CopyButton text={issued.password} label="Copy" />
                </div>
              )}
            </dl>

            <AlertDialogFooter className="items-center gap-2 sm:justify-between">
              {issued.password ? <CopyButton text={details} label="Copy sign-in details" /> : <span />}
              <AlertDialogAction className="rounded-xl bg-forest-700 text-white hover:bg-forest-800 dark:bg-mint-300 dark:text-forest-950 dark:hover:bg-mint-200">
                Done
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
