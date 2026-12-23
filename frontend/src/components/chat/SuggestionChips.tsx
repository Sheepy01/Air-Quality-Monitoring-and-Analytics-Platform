import { ArrowUpRight } from 'lucide-react'

// "Why is pollution higher in winter?" is rejected by the backend's location
// check ("Location not recognized"), so the winter question names a district.
const SUGGESTIONS = [
  'PM2.5 Patna 2022',
  'Compare Patna and Gaya',
  'Cleanest district 2023',
  'Why is Patna more polluted in winter?',
]

interface SuggestionChipsProps {
  disabled: boolean
  onSelect: (text: string) => void
}

export function SuggestionChips({ disabled, onSelect }: SuggestionChipsProps) {
  return (
    <div role="group" aria-label="Suggested questions" className="flex flex-wrap gap-2 px-4 pb-3">
      {SUGGESTIONS.map((suggestion) => (
        <button
          key={suggestion}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(suggestion)}
          data-chat-chip
          className="group inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 shadow-control transition-[border-color,color,transform,background-color] duration-fast hover:-translate-y-px hover:border-forest-300 hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.1] dark:bg-white/[0.03] dark:text-neutral-200 dark:hover:border-forest-700 dark:hover:text-forest-200"
        >
          {suggestion}
          <ArrowUpRight className="h-3 w-3 text-neutral-400 transition-colors group-hover:text-forest-600 dark:group-hover:text-forest-300" aria-hidden />
        </button>
      ))}
    </div>
  )
}
