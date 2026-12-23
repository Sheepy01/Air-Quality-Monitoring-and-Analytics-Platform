import { cn } from '@/lib/utils'

/**
 * Platform mark: two air streamlines curling off a measured point,
 * on a forest-green tile. Shares its streamline geometry with the AirBot mark.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('shrink-0', className)} role="img" aria-label="Bihar Air Quality">
      <rect width="32" height="32" rx="8" className="fill-forest-700 dark:fill-forest-600" />
      <g fill="none" stroke="#fff" strokeLinecap="round" strokeWidth="2.2">
        <path d="M7.5 13h11.25a3.25 3.25 0 1 0-3.25-3.25" />
        <path d="M7.5 19h14.5a3.25 3.25 0 1 1-3.25 3.25" />
      </g>
      <circle cx="24.5" cy="13" r="1.6" fill="#bbecd6" />
    </svg>
  )
}
