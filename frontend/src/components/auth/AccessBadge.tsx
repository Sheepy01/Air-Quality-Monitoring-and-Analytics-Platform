import { Eye, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Role } from '@/store/authStore'
import { ROLE_LABEL } from '@/lib/accounts'

const STYLE: Record<Role, string> = {
  admin: 'bg-forest-50 text-forest-800 ring-forest-200/80 dark:bg-forest-900/40 dark:text-forest-200 dark:ring-forest-800/60',
  viewer: 'bg-neutral-100 text-neutral-700 ring-neutral-200 dark:bg-white/[0.05] dark:text-neutral-300 dark:ring-white/[0.08]',
}

/** The account's access level, as granted by the server. `prefix` adds "Access level:" */
export function AccessBadge({ role, prefix = false, className }: { role: Role; prefix?: boolean; className?: string }) {
  const Icon = role === 'admin' ? ShieldCheck : Eye
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset',
        STYLE[role],
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
      {prefix && <span className="font-normal opacity-75">Access level:</span>}
      {ROLE_LABEL[role]}
    </span>
  )
}
