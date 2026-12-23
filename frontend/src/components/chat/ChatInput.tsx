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
          className="block w-full resize-none overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-base leading-5 text-neutral-900 placeholder:text-neutral-400 focus-visible:border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:placeholder:text-neutral-500"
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
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:shadow-none dark:focus-visible:ring-offset-neutral-900 dark:disabled:bg-neutral-700"
      >
        <SendHorizontal className="h-4 w-4" aria-hidden />
      </button>
    </form>
  )
}
