import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Maximize2, Minimize2, RotateCcw, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { EASE, Flip, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'
import { useChatStore } from '@/store/chatStore'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ChatMessage } from './ChatMessage'
import { ChatInput } from './ChatInput'
import { SuggestionChips } from './SuggestionChips'
import { TypingIndicator } from './TypingIndicator'
import { AirBotMark } from './AirBotMark'

// Distance from the bottom (px) within which new messages keep the list pinned
const STICK_THRESHOLD = 80

function HeaderButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-[background-color,color,transform] duration-fast hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95 disabled:pointer-events-none disabled:opacity-40 [&_svg]:h-4 [&_svg]:w-4"
    >
      {children}
    </button>
  )
}

/** New messages rise in; the ones already there when the window opened don't */
function MessageEnter({ animate, children }: { animate: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (!animate || !ref.current || prefersReducedMotion()) return
    gsap.from(ref.current, { y: 10, autoAlpha: 0, duration: 0.38, ease: EASE.out, clearProps: 'transform,opacity,visibility' })
  })
  return <div ref={ref}>{children}</div>
}

interface ChatWindowProps {
  /** True while the closing animation plays; onExited fires when it ends */
  closing: boolean
  onExited: () => void
  isMaximized: boolean
  isMobile: boolean
  inputRef: RefObject<HTMLTextAreaElement | null>
  onClose: () => void
  onToggleMaximize: () => void
}

export function ChatWindow({ closing, onExited, isMaximized, isMobile, inputRef, onClose, onToggleMaximize }: ChatWindowProps) {
  const [reduceMotion] = useState(prefersReducedMotion)
  const panelRef = useRef<HTMLElement>(null)
  const flipState = useRef<Flip.FlipState | null>(null)
  const firstLayout = useRef(true)
  const messages = useChatStore((state) => state.messages)
  const isSending = useChatStore((state) => state.isSending)
  const send = useChatStore((state) => state.send)
  const retry = useChatStore((state) => state.retry)
  const clear = useChatStore((state) => state.clear)

  const [confirmClear, setConfirmClear] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)
  const hasScrolled = useRef(false)

  const hasUserMessages = messages.some((message) => message.role === 'user')
  const [initialIds] = useState(() => new Set(messages.map((m) => m.id)))

  const remember = () => {
    if (panelRef.current) flipState.current = Flip.getState(panelRef.current)
  }

  // Open: grows from the launcher corner, then the inner parts settle in turn.
  // Close: shrinks back toward the launcher; unmounts when done.
  useGSAP(
    () => {
      const el = panelRef.current
      if (!el) return
      if (reduceMotion) {
        if (closing) onExited()
        else remember()
        return
      }
      if (!closing) {
        const parts = el.querySelectorAll('[data-chat-part]')
        const chips = el.querySelectorAll('[data-chat-chip]')
        const tl = gsap
          .timeline({ onComplete: remember })
          .fromTo(el, { autoAlpha: 0, scale: 0.92, y: 14 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.34, ease: EASE.out, overwrite: true })
        if (parts.length) tl.from(parts, { autoAlpha: 0, y: 6, duration: 0.3, stagger: 0.05, ease: EASE.outSoft, clearProps: 'transform,opacity,visibility' }, 0.08)
        if (chips.length) tl.from(chips, { autoAlpha: 0, y: 4, duration: 0.26, stagger: 0.04, clearProps: 'transform,opacity,visibility' }, 0.16)
      } else {
        gsap.to(el, { autoAlpha: 0, scale: 0.94, y: 10, duration: 0.2, ease: 'power2.in', overwrite: true, onComplete: onExited })
      }
    },
    { dependencies: [closing] }
  )

  // Maximize / restore morphs between the two layouts (GSAP Flip)
  useLayoutEffect(() => {
    if (firstLayout.current) {
      firstLayout.current = false
      return
    }
    const el = panelRef.current
    if (!el || !flipState.current || reduceMotion) {
      remember()
      return
    }
    const tween = Flip.from(flipState.current, { duration: 0.42, ease: 'power3.inOut', scale: false, onComplete: remember })
    return () => {
      tween.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs only when the layout mode changes
  }, [isMaximized, isMobile])

  // Follow new messages unless the user has scrolled up to read older ones
  useEffect(() => {
    const list = listRef.current
    if (!list || !stickToBottom.current) return
    const behavior = hasScrolled.current && !reduceMotion ? 'smooth' : 'auto'
    list.scrollTo({ top: list.scrollHeight, behavior })
    hasScrolled.current = true
  }, [messages, isSending, reduceMotion])

  const handleScroll = () => {
    const list = listRef.current
    if (!list) return
    stickToBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < STICK_THRESHOLD
  }

  const handleSend = (text: string) => {
    stickToBottom.current = true
    void send(text)
  }

  const handleRetry = (messageId: string) => {
    stickToBottom.current = true
    void retry(messageId)
  }

  const handleClear = () => {
    stickToBottom.current = true
    clear()
    inputRef.current?.focus()
  }

  const layoutClass = isMobile
    ? 'inset-0'
    : isMaximized
      ? 'inset-4 mx-auto max-w-[960px] md:inset-10'
      : 'bottom-24 right-6 h-[560px] max-h-[calc(100vh-8rem)] w-[380px]'

  return (
    <section
      ref={panelRef}
      id="airbot-panel"
      role="dialog"
      aria-label="Air quality chat assistant"
      style={{ transformOrigin: 'bottom right', visibility: reduceMotion ? undefined : 'hidden' }}
      className={cn(
        'fixed z-50 flex flex-col overflow-hidden bg-white shadow-float dark:bg-[#141a17]',
        isMobile ? 'rounded-none' : 'rounded-[22px] border border-neutral-200/90 dark:border-white/[0.08]',
        closing && 'pointer-events-none',
        layoutClass
      )}
    >
      <header className="relative flex shrink-0 items-center gap-3 overflow-hidden bg-[linear-gradient(135deg,#134734_0%,#1d6f50_100%)] px-4 py-3 text-white dark:bg-[linear-gradient(135deg,#0f3a2b_0%,#175941_100%)]">
        <div data-chat-part className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-white/[0.14] ring-1 ring-inset ring-white/25 shadow-[inset_0_1px_0_rgb(255_255_255/0.2)]">
          <AirBotMark className="h-6 w-6" />
        </div>
        <div data-chat-part className="relative min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold leading-tight tracking-[-0.005em]">AirBot</h2>
          <p className="flex items-center gap-1.5 truncate text-xs text-forest-50/80">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-mint-300 shadow-[0_0_0_3px_rgb(142_220_187/0.18)]" aria-hidden />
            <span className="truncate">Bihar air quality data • CPCB</span>
          </p>
        </div>
        <div data-chat-part className="relative flex shrink-0 items-center gap-0.5">
          <HeaderButton label="Clear chat" onClick={() => setConfirmClear(true)} disabled={!hasUserMessages}>
            <RotateCcw />
          </HeaderButton>
          {!isMobile && (
            <HeaderButton label={isMaximized ? 'Restore chat size' : 'Maximize chat'} onClick={onToggleMaximize}>
              {isMaximized ? <Minimize2 /> : <Maximize2 />}
            </HeaderButton>
          )}
          <HeaderButton label="Close chat" onClick={onClose}>
            <X />
          </HeaderButton>
        </div>
      </header>

      <div
        ref={listRef}
        onScroll={handleScroll}
        role="log"
        aria-live="polite"
        aria-label="Conversation"
        className={cn(
          'min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-4 leading-relaxed',
          isMaximized ? 'text-[15px] md:px-8' : 'text-sm'
        )}
      >
        {messages.map((message) => (
          <MessageEnter key={message.id} animate={!initialIds.has(message.id)}>
            <ChatMessage message={message} isMaximized={isMaximized} retryDisabled={isSending} onRetry={handleRetry} />
          </MessageEnter>
        ))}
        {isSending && (
          <MessageEnter animate>
            <TypingIndicator />
          </MessageEnter>
        )}
      </div>

      <div data-chat-part className="shrink-0 border-t border-neutral-200/80 bg-white/60 pb-2 dark:border-white/[0.06] dark:bg-transparent">
        {!hasUserMessages && (
          <div className="pt-3">
            <SuggestionChips disabled={isSending} onSelect={handleSend} />
          </div>
        )}
        <ChatInput textareaRef={inputRef} isSending={isSending} onSend={handleSend} />
        <p className="mt-2 px-4 text-center text-[11px] text-neutral-400 dark:text-neutral-500">
          Answers are based on CPCB monitoring data.
        </p>
      </div>

      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Clear this conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              All messages in this chat will be removed. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleClear}
              className="bg-forest-700 text-white hover:bg-forest-800 focus-visible:ring-2 focus-visible:ring-forest-500"
            >
              Clear chat
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
