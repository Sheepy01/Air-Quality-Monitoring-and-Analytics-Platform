interface AuthCardProps {
  title: string
  description?: string
  children: React.ReactNode
}

/** The form surface on the sign-in page */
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
