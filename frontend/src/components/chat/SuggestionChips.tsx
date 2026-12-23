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
          className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 transition-colors hover:border-emerald-300 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
        >
          {suggestion}
        </button>
      ))}
    </div>
  )
}
