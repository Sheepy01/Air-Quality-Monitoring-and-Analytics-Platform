import { BotAvatar } from './ChatMessage'

/** Three dots that rise in turn (CSS keyframes; a still fade under reduced motion) */
export function TypingIndicator() {
  return (
    <div className="flex items-start gap-2">
      <BotAvatar className="mt-0.5" />
      <div className="rounded-[18px] rounded-tl-md border border-neutral-200/80 bg-neutral-50 px-4 py-3 dark:border-white/[0.06] dark:bg-white/[0.04]">
        <span className="sr-only">AirBot is typing</span>
        <div className="flex items-center gap-1" aria-hidden>
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="aq-typing-dot h-2 w-2 rounded-full bg-forest-500/70 dark:bg-forest-300/70"
              style={{ animationDelay: `${dot * 0.15}s` }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
