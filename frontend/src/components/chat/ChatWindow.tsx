import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Maximize2, Minimize2, RotateCcw, X } from 'lucide-react'
import { cn } from '@/lib/utils'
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
      className="flex h-8 w-8 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:pointer-events-none disabled:opacity-50 [&_svg]:h-4 [&_svg]:w-4"
    >
      {children}
    </button>
  )
}

interface ChatWindowProps {
  isMaximized: boolean
  isMobile: boolean
  inputRef: RefObject<HTMLTextAreaElement | null>
  onClose: () => void
  onToggleMaximize: () => void
}

export function ChatWindow({ isMaximized, isMobile, inputRef, onClose, onToggleMaximize }: ChatWindowProps) {
  const reduceMotion = useReducedMotion()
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
    <motion.section
      id="airbot-panel"
      role="dialog"
      aria-label="Air quality chat assistant"
      layout={!reduceMotion}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 12 }}
      transition={{
        duration: 0.2,
        ease: 'easeOut',
        layout: { type: 'spring', stiffness: 400, damping: 38 },
      }}
      // borderRadius in style (not a class) so framer keeps it undistorted during layout animation
      style={{ originX: 1, originY: 1, borderRadius: isMobile ? 0 : 16 }}
      className={cn(
        'fixed z-50 flex flex-col overflow-hidden bg-white shadow-2xl shadow-neutral-900/20 dark:bg-neutral-900 dark:shadow-black/50',
        !isMobile && 'border border-neutral-200 dark:border-neutral-800',
        layoutClass
      )}
    >
      <header className="flex shrink-0 items-center gap-3 bg-emerald-700 px-4 py-3 text-white dark:bg-emerald-800">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25">
          <AirBotMark className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold leading-tight">AirBot</h2>
          <p className="flex items-center gap-1.5 truncate text-xs text-emerald-50/90">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-lime-300" aria-hidden />
            <span className="truncate">Bihar air quality data • CPCB</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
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
          <ChatMessage
            key={message.id}
            message={message}
            isMaximized={isMaximized}
            retryDisabled={isSending}
            onRetry={handleRetry}
          />
        ))}
        {isSending && <TypingIndicator />}
      </div>

      <div className="shrink-0 border-t border-neutral-200 pb-2 dark:border-neutral-800">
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
              className="bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              Clear chat
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.section>
  )
}
