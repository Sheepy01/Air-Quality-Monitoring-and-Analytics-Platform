import { cn } from '@/lib/utils'

interface AirBotMarkProps {
  className?: string
  /** Animate the streamlines (hover state of the launcher) */
  flowing?: boolean
}

/**
 * AirBot glyph: a speech bubble (conversation) holding two air streamlines
 * (the platform mark) and a small sensor dot (measurement). Drawn in
 * currentColor so it works on the emerald launcher and the chat header.
 */
export function AirBotMark({ className, flowing }: AirBotMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn('shrink-0', className)}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {/* bubble: circle r=12 open at the lower left, closed by a short tail */}
      <path d="M10 26.39A12 12 0 1 0 5.61 22 L4.25 27.75 Z" strokeWidth="2" />
      <g strokeWidth="2" className={cn(flowing && 'airbot-flow')}>
        <path d="M9.5 13.5h8.25a2.75 2.75 0 1 0-2.75-2.75" pathLength={1} />
        <path d="M9.5 18.5h11a2.75 2.75 0 1 1-2.75 2.75" pathLength={1} />
      </g>
      <circle cx="22.75" cy="13.5" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  )
}
