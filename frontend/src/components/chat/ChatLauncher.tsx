import { useEffect, useRef, useState, type Ref } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { EASE, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'
import { Magnet } from '@/components/reactbits/Magnet'
import { AirBotMark } from './AirBotMark'

const OPENED_KEY = 'airbot-opened'
const PULSE_DURATION_MS = 8000
let introduced = false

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

/**
 * Floating AirBot button: a raised squircle (same proportions as the brand
 * tile) with a top highlight and a soft tinted shadow for depth. GSAP brings
 * it in once; the magnet pull and hover lift respond to the pointer.
 */
export function ChatLauncher({ isOpen, onToggle, ref }: ChatLauncherProps) {
  const [unseen, setUnseen] = useState(() => !hasOpenedBefore())
  const [pulseActive, setPulseActive] = useState(unseen)
  const [showLabel, setShowLabel] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [reduceMotion] = useState(prefersReducedMotion)
  const rootRef = useRef<HTMLDivElement>(null)

  // Attention cue only for the first few seconds after load
  useEffect(() => {
    if (!pulseActive) return
    const timer = window.setTimeout(() => setPulseActive(false), PULSE_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [pulseActive])

  // First arrival waits for the page to settle; later remounts (after the maximized view) are quick
  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      const first = !introduced
      introduced = true
      gsap.from('[data-launcher]', {
        scale: first ? 0.6 : 0.85,
        autoAlpha: 0,
        y: first ? 12 : 4,
        duration: first ? 0.6 : 0.3,
        ease: EASE.spring,
        delay: first ? 0.5 : 0,
        clearProps: 'transform,opacity,visibility',
      })
    },
    { scope: rootRef }
  )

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
    <div ref={rootRef} className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      <span
        className={cn(
          'pointer-events-none absolute right-full top-1/2 mr-3 hidden -translate-y-1/2 whitespace-nowrap rounded-full border border-white/10 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white shadow-float transition-[opacity,transform] duration-base ease-out sm:block dark:border-neutral-200 dark:bg-white dark:text-neutral-900',
          showLabel && !isOpen ? 'translate-x-0 opacity-100' : 'translate-x-2 opacity-0'
        )}
        aria-hidden
      >
        Ask AirBot about air quality
      </span>

      <Magnet padding={40} strength={5} maxOffset={6} disabled={isOpen}>
        <div data-launcher className="relative">
          {pulseActive && !isOpen && !reduceMotion && (
            <span className="absolute inset-0 animate-ping rounded-[18px] bg-forest-500/35 [animation-duration:2s]" aria-hidden />
          )}
          <button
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
            className="group relative flex h-14 w-14 items-center justify-center rounded-[18px] bg-gradient-to-b from-forest-600 to-forest-800 text-white shadow-[0_14px_28px_-10px_rgb(19_71_52/0.75),0_3px_8px_-2px_rgb(13_17_16/0.25),inset_0_1px_0_rgb(255_255_255/0.22),inset_0_-2px_0_rgb(0_0_0/0.18)] ring-1 ring-inset ring-white/10 transition-[transform,box-shadow] duration-base ease-out hover:-translate-y-0.5 hover:shadow-[0_20px_36px_-12px_rgb(19_71_52/0.8),0_4px_10px_-2px_rgb(13_17_16/0.25),inset_0_1px_0_rgb(255_255_255/0.25),inset_0_-2px_0_rgb(0_0_0/0.18)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-400 focus-visible:ring-offset-2 active:translate-y-0 active:scale-95 dark:from-forest-500 dark:to-forest-700 dark:focus-visible:ring-offset-neutral-950"
          >
            {/* glass highlight on the upper half for a raised, lit surface */}
            <span className="pointer-events-none absolute inset-x-1 top-1 h-1/2 rounded-[14px] bg-gradient-to-b from-white/20 to-transparent" aria-hidden />
            <span className="relative grid place-items-center">
              <AirBotMark
                className={cn(
                  'col-start-1 row-start-1 h-8 w-8 transition-[transform,opacity] duration-base ease-out',
                  isOpen ? 'rotate-90 scale-75 opacity-0' : 'rotate-0 scale-100 opacity-100'
                )}
                flowing={hovered && !reduceMotion && !isOpen}
              />
              <X
                className={cn(
                  'col-start-1 row-start-1 h-6 w-6 transition-[transform,opacity] duration-base ease-out',
                  isOpen ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-75 opacity-0'
                )}
                aria-hidden
              />
            </span>

            {unseen && !isOpen && (
              <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-amber-400 dark:border-neutral-950" aria-hidden />
            )}
          </button>
        </div>
      </Magnet>
    </div>
  )
}
