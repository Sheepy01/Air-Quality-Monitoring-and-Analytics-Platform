interface AuthCardProps {
  title: string
  description?: string
  children: React.ReactNode
}

/** The form surface on the sign-in and registration pages */
export function AuthCard({ title, description, children }: AuthCardProps) {
  return (
    <div className="surface relative rounded-[20px] p-7 shadow-float sm:p-8">
      <h2 className="font-display text-[28px] font-medium leading-tight tracking-[-0.015em] text-neutral-900 dark:text-neutral-50">
        {title}
      </h2>
      {description && <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">{description}</p>}
      <div className="mt-6">{children}</div>
    </div>
  )
}

/** Hairline with a centred word, between the form and the Google button */
export function AuthDivider({ label = 'or' }: { label?: string }) {
  return (
    <div className="my-6 flex items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400" role="separator">
      <span className="h-px flex-1 bg-neutral-200 dark:bg-white/[0.08]" />
      {label}
      <span className="h-px flex-1 bg-neutral-200 dark:bg-white/[0.08]" />
    </div>
  )
}
