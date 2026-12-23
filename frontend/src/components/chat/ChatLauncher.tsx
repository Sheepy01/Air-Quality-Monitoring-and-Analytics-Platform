import { useEffect, useState, type Ref } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'
import { AirBotMark } from './AirBotMark'

const OPENED_KEY = 'airbot-opened'
const PULSE_DURATION_MS = 8000

function hasOpenedBefore() {
  try {
    return localStorage.getItem(OPENED_KEY) === '1'
  } catch {
    return false
  }
}

function rememberOpened() {
  try {
    localStorage.setItem(OPENED_KEY, '1')
  } catch {
    // storage unavailable: the pulse simply shows again next visit
  }
}

interface ChatLauncherProps {
  isOpen: boolean
  onToggle: () => void
  ref?: Ref<HTMLButtonElement>
}

export function ChatLauncher({ isOpen, onToggle, ref }: ChatLauncherProps) {
  const reduceMotion = useReducedMotion()
  const [unseen, setUnseen] = useState(() => !hasOpenedBefore())
  const [pulseActive, setPulseActive] = useState(unseen)
  const [showLabel, setShowLabel] = useState(false)
  const [hovered, setHovered] = useState(false)

  // Attention cue only for the first few seconds after load
  useEffect(() => {
    if (!pulseActive) return
    const timer = window.setTimeout(() => setPulseActive(false), PULSE_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [pulseActive])

  const handleClick = () => {
    if (!isOpen) {
      rememberOpened()
      setPulseActive(false)
      setUnseen(false)
    }
    setShowLabel(false)
    onToggle()
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      {pulseActive && !isOpen && !reduceMotion && (
        <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/40 [animation-duration:2s]" aria-hidden />
      )}

      <AnimatePresence>
        {showLabel && !isOpen && (
          <motion.span
            initial={{ opacity: 0, x: reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: reduceMotion ? 0 : 8 }}
            transition={{ duration: 0.15 }}
            style={{ y: '-50%' }}
            className="pointer-events-none absolute right-full top-1/2 mr-3 hidden whitespace-nowrap rounded-full bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white shadow-lg sm:block dark:bg-white dark:text-neutral-900"
            aria-hidden
          >
            Ask AirBot about air quality
          </motion.span>
        )}
      </AnimatePresence>

      <motion.button
        ref={ref}
        type="button"
        onClick={handleClick}
        onMouseEnter={() => {
          setShowLabel(true)
          setHovered(true)
        }}
        onMouseLeave={() => {
          setShowLabel(false)
          setHovered(false)
        }}
        onFocus={(event) => setShowLabel(event.currentTarget.matches(':focus-visible'))}
        onBlur={() => setShowLabel(false)}
        aria-label={isOpen ? 'Close AirBot chat assistant' : 'Open AirBot chat assistant'}
        aria-expanded={isOpen}
        aria-controls={isOpen ? 'airbot-panel' : undefined}
        initial={reduceMotion ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={reduceMotion ? undefined : { y: -2 }}
        whileTap={reduceMotion ? undefined : { scale: 0.94 }}
        transition={{ type: 'spring', stiffness: 420, damping: 22 }}
        className="relative flex h-14 w-14 items-center justify-center rounded-full bg-emerald-700 text-white shadow-[0_8px_24px_-6px_rgba(4,120,87,0.55),0_2px_6px_rgba(0,0,0,0.12)] ring-1 ring-inset ring-white/15 transition-[background-color,box-shadow] duration-200 hover:bg-emerald-600 hover:shadow-[0_12px_28px_-6px_rgba(4,120,87,0.6),0_3px_8px_rgba(0,0,0,0.14)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 dark:bg-emerald-600 dark:hover:bg-emerald-500 dark:focus-visible:ring-offset-neutral-950"
      >
        {/* soft top highlight for depth */}
        <span className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-b from-white/15 to-transparent" aria-hidden />
        <AnimatePresence initial={false} mode="wait">
          <motion.span
            key={isOpen ? 'close' : 'open'}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -90, scale: 0.8 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.8 }}
            transition={{ duration: 0.15 }}
            className="relative flex"
          >
            {isOpen ? <X className="h-6 w-6" aria-hidden /> : <AirBotMark className="h-8 w-8" flowing={hovered && !reduceMotion} />}
          </motion.span>
        </AnimatePresence>

        {unseen && !isOpen && (
          <span className="absolute right-0.5 top-0.5 h-3 w-3 rounded-full border-2 border-white bg-amber-400 dark:border-neutral-950" aria-hidden />
        )}
      </motion.button>
    </div>
  )
}
