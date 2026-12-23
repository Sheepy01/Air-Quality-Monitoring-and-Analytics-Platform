import { useLayoutEffect, useState, type FormEvent, type KeyboardEvent, type RefObject } from 'react'
import { SendHorizontal } from 'lucide-react'
import { MAX_MESSAGE_LENGTH } from '@/store/chatStore'

const MAX_TEXTAREA_HEIGHT = 96 // about 4 rows
const COUNTER_THRESHOLD = 400

interface ChatInputProps {
  isSending: boolean
  onSend: (text: string) => void
  textareaRef: RefObject<HTMLTextAreaElement | null>
}

export function ChatInput({ isSending, onSend, textareaRef }: ChatInputProps) {
  const [draft, setDraft] = useState('')
  const canSend = draft.trim().length > 0 && !isSending

  // Grow with the content between 1 and 4 rows
  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`
  }, [draft, textareaRef])

  const submit = () => {
    if (!canSend) return
    onSend(draft)
    setDraft('')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-end gap-2 px-3 pt-3">
      <div className="relative min-w-0 flex-1">
        <textarea
          ref={textareaRef}
          rows={1}
          value={draft}
          maxLength={MAX_MESSAGE_LENGTH}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about AQI, PM2.5, districts…"
          aria-label="Message AirBot"
          className="block w-full resize-none overflow-y-auto rounded-2xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-base leading-5 text-neutral-900 shadow-[inset_0_1px_2px_rgb(22_27_25/0.05)] transition-[border-color,box-shadow,background-color] duration-fast placeholder:text-neutral-400 focus-visible:border-forest-500 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-forest-500/15 sm:text-sm dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus-visible:bg-white/[0.06]"
        />
        {draft.length > COUNTER_THRESHOLD && (
          <span className="pointer-events-none absolute -top-5 right-1 text-[11px] tabular-nums text-neutral-400">
            {draft.length}/{MAX_MESSAGE_LENGTH}
          </span>
        )}
      </div>
      <button
        type="submit"
        disabled={!canSend}
        aria-label="Send message"
        className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-b from-forest-600 to-forest-700 text-white shadow-[0_6px_14px_-6px_rgb(23_89_65/0.7),inset_0_1px_0_rgb(255_255_255/0.15)] transition-[transform,box-shadow,opacity] duration-fast hover:-translate-y-px hover:shadow-[0_10px_20px_-8px_rgb(23_89_65/0.8),inset_0_1px_0_rgb(255_255_255/0.15)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 active:translate-y-0 active:scale-95 disabled:cursor-not-allowed disabled:from-neutral-300 disabled:to-neutral-300 disabled:shadow-none dark:focus-visible:ring-offset-neutral-900 dark:disabled:from-neutral-700 dark:disabled:to-neutral-700"
      >
        <SendHorizontal className="h-4 w-4 transition-transform duration-base ease-out group-enabled:group-hover:translate-x-0.5" aria-hidden />
      </button>
    </form>
  )
}
