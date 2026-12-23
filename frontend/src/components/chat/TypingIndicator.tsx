import { motion, useReducedMotion } from 'framer-motion'
import { BotAvatar } from './ChatMessage'

export function TypingIndicator() {
  const reduceMotion = useReducedMotion()

  return (
    <div className="flex items-start gap-2">
      <BotAvatar className="mt-0.5" />
      <div className="rounded-2xl rounded-tl-sm bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
        <span className="sr-only">AirBot is typing</span>
        <div className="flex items-center gap-1" aria-hidden>
          {[0, 1, 2].map((dot) => (
            <motion.span
              key={dot}
              className="h-2 w-2 rounded-full bg-neutral-400 dark:bg-neutral-500"
              animate={reduceMotion ? { opacity: [0.4, 1, 0.4] } : { y: [0, -4, 0] }}
              transition={{ duration: 0.9, repeat: Infinity, delay: dot * 0.15, ease: 'easeInOut' }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
