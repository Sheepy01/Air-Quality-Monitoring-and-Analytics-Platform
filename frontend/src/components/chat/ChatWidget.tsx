import { useEffect, useRef, useSyncExternalStore } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useChatStore } from '@/store/chatStore'
import { ChatLauncher } from './ChatLauncher'
import { ChatWindow } from './ChatWindow'

// Below Tailwind's `sm` breakpoint the open chat is always full screen
const MOBILE_QUERY = '(max-width: 639px)'

function subscribeToMobile(onChange: () => void) {
  const query = window.matchMedia(MOBILE_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

const getIsMobile = () => window.matchMedia(MOBILE_QUERY).matches

export function ChatWidget() {
  const isOpen = useChatStore((state) => state.isOpen)
  const isMaximized = useChatStore((state) => state.isMaximized)
  const toggle = useChatStore((state) => state.toggle)
  const close = useChatStore((state) => state.close)
  const toggleMaximize = useChatStore((state) => state.toggleMaximize)
  const setMaximized = useChatStore((state) => state.setMaximized)

  const isMobile = useSyncExternalStore(subscribeToMobile, getIsMobile, () => false)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const wasOpen = useRef(isOpen)

  const showMaximized = isOpen && isMaximized && !isMobile
  // The launcher would cover the full-screen / maximized panel's input
  const showLauncher = !isOpen || (!isMobile && !isMaximized)

  // Focus the input on open, return focus to the launcher on close
  useEffect(() => {
    if (isOpen) inputRef.current?.focus()
    else if (wasOpen.current) launcherRef.current?.focus()
    wasOpen.current = isOpen
  }, [isOpen])

  // Esc: maximized → compact → closed
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      // Let an open confirmation dialog handle its own Esc
      if (document.querySelector('[role="alertdialog"]')) return

      if (useChatStore.getState().isMaximized && !isMobile) {
        setMaximized(false)
      } else {
        close()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isMobile, close, setMaximized])

  return (
    <>
      <AnimatePresence>
        {showMaximized && (
          <motion.div
            key="airbot-backdrop"
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMaximized(false)}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <ChatWindow
            key="airbot-window"
            isMaximized={showMaximized}
            isMobile={isMobile}
            inputRef={inputRef}
            onClose={close}
            onToggleMaximize={toggleMaximize}
          />
        )}
      </AnimatePresence>

      {showLauncher && <ChatLauncher ref={launcherRef} isOpen={isOpen} onToggle={toggle} />}
    </>
  )
}
