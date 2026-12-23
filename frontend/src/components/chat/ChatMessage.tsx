import type { ReactNode } from 'react'
import { AlertCircle, Lightbulb, RotateCw, TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ChatMessage as ChatMessageType } from '@/components/types/chat'
import { AirBotMark } from './AirBotMark'

const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

// CPCB AQI category colours; light backgrounds get dark text for contrast
const AQI_CATEGORIES: Record<string, { label: string; bg: string; fg: string }> = {
  good: { label: 'Good', bg: '#00B050', fg: '#ffffff' },
  satisfactory: { label: 'Satisfactory', bg: '#92D050', fg: '#1a2e05' },
  moderate: { label: 'Moderate', bg: '#FFFF00', fg: '#262626' },
  poor: { label: 'Poor', bg: '#FF9900', fg: '#262626' },
  'very poor': { label: 'Very Poor', bg: '#FF0000', fg: '#ffffff' },
  severe: { label: 'Severe', bg: '#C00000', fg: '#ffffff' },
}

const POLLUTANT_LABELS: Record<string, string> = {
  PM25: 'PM2.5',
  NO2: 'NO₂',
  SO2: 'SO₂',
  O3: 'O₃',
  NH3: 'NH₃',
}

// "Very Poor" must come before "Poor" so the longer name wins
const AQI_PATTERN = /(AQI category:\s*)(Very Poor|Satisfactory|Moderate|Severe|Good|Poor)/i
const SOURCE_CAPTION = /^\(Based on .*\)$/
const LIST_ITEM = /^\s*(?:•|-\s)\s*/
const INSIGHT_PREFIX = /^(Trend Insight|Insight):\s*/

type Block =
  | { kind: 'insight'; label: string; body: string }
  | { kind: 'caption'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'text'; text: string }

function parseReply(text: string): Block[] {
  const blocks: Block[] = []

  for (const paragraph of text.split(/\n{2,}/)) {
    const trimmed = paragraph.trim()
    if (!trimmed) continue

    const insight = INSIGHT_PREFIX.exec(trimmed)
    if (insight) {
      blocks.push({ kind: 'insight', label: insight[1], body: trimmed.slice(insight[0].length) })
      continue
    }

    let textLines: string[] = []
    let listItems: string[] = []
    const flushText = () => {
      if (textLines.length) blocks.push({ kind: 'text', text: textLines.join('\n') })
      textLines = []
    }
    const flushList = () => {
      if (listItems.length) blocks.push({ kind: 'list', items: listItems })
      listItems = []
    }

    for (const line of trimmed.split('\n')) {
      if (LIST_ITEM.test(line)) {
        flushText()
        listItems.push(line.replace(LIST_ITEM, ''))
      } else if (SOURCE_CAPTION.test(line.trim())) {
        flushText()
        flushList()
        blocks.push({ kind: 'caption', text: line.trim() })
      } else {
        flushList()
        textLines.push(line)
      }
    }
    flushText()
    flushList()
  }

  return blocks
}

function AqiBadge({ category }: { category: string }) {
  const info = AQI_CATEGORIES[category.toLowerCase()]
  return (
    <span
      className="mx-0.5 inline-flex items-center rounded-full px-2 py-px text-xs font-semibold ring-1 ring-inset ring-black/10"
      style={{ backgroundColor: info.bg, color: info.fg }}
    >
      {info.label}
    </span>
  )
}

function withAqiBadge(text: string): ReactNode {
  const match = AQI_PATTERN.exec(text)
  if (!match) return text
  const end = match.index + match[0].length
  return (
    <>
      {text.slice(0, match.index)}
      {match[1]}
      <AqiBadge category={match[2]} />
      {text.slice(end)}
    </>
  )
}

function InsightCallout({ label, body }: { label: string; body: string }) {
  let Icon = Lightbulb
  if (label === 'Trend Insight') {
    if (/improved/i.test(body)) Icon = TrendingDown
    else if (/increased/i.test(body)) Icon = TrendingUp
  }

  return (
    <div className="flex gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50 px-3 py-2 text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-50">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
      <p className="min-w-0">
        <span className="font-semibold">{label}:</span> {body}
      </p>
    </div>
  )
}

function ReplyBody({ text }: { text: string }) {
  return (
    <div className="space-y-2">
      {parseReply(text).map((block, index) => {
        switch (block.kind) {
          case 'insight':
            return <InsightCallout key={index} label={block.label} body={block.body} />
          case 'caption':
            return (
              <p key={index} className="text-xs text-neutral-500 dark:text-neutral-400">
                {block.text}
              </p>
            )
          case 'list':
            return (
              <ul key={index} className="list-disc space-y-0.5 pl-5 marker:text-emerald-600 dark:marker:text-emerald-400">
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>{item}</li>
                ))}
              </ul>
            )
          case 'text':
            return (
              <p key={index} className="whitespace-pre-line">
                {withAqiBadge(block.text)}
              </p>
            )
        }
      })}
    </div>
  )
}

function PollutantGrid({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data).filter(
    ([, value]) => typeof value === 'number' && Number.isFinite(value)
  )
  if (!entries.length) return null

  return (
    <dl className="mt-2.5 grid grid-cols-2 gap-1.5">
      {entries.map(([key, value]) => {
        const code = key.toUpperCase()
        return (
          <div
            key={key}
            className="min-w-0 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-700"
          >
            <dt className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              {POLLUTANT_LABELS[code] ?? code}
            </dt>
            <dd className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-50">
              {value}{' '}
              <span className="text-[11px] font-normal text-neutral-500 dark:text-neutral-400">
                {code === 'CO' ? 'mg/m³' : 'µg/m³'}
              </span>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

export function BotAvatar({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300',
        className
      )}
      aria-hidden
    >
      <AirBotMark className="h-5 w-5" />
    </div>
  )
}

function Timestamp({ createdAt }: { createdAt: number }) {
  return (
    <time
      dateTime={new Date(createdAt).toISOString()}
      className="mt-1 px-1 text-[11px] text-neutral-400 dark:text-neutral-500"
    >
      {timeFormatter.format(createdAt)}
    </time>
  )
}

interface ChatMessageProps {
  message: ChatMessageType
  isMaximized: boolean
  retryDisabled: boolean
  onRetry: (messageId: string) => void
}

export function ChatMessage({ message, isMaximized, retryDisabled, onRetry }: ChatMessageProps) {
  const widthClass = isMaximized ? 'max-w-[70%]' : 'max-w-[85%]'

  if (message.role === 'user') {
    return (
      <div className="flex flex-col items-end">
        <div
          className={cn(
            'whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-emerald-600 px-3.5 py-2 text-white shadow-sm',
            widthClass
          )}
        >
          {message.text}
        </div>
        <Timestamp createdAt={message.createdAt} />
      </div>
    )
  }

  const isError = message.status === 'error'

  return (
    <div className="flex items-start gap-2">
      <BotAvatar className="mt-0.5" />
      <div className={cn('flex min-w-0 flex-col items-start', widthClass)}>
        <div
          className={cn(
            'min-w-0 max-w-full break-words rounded-2xl rounded-tl-sm px-3.5 py-2.5',
            isError
              ? 'border border-red-200 bg-red-50 text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200'
              : 'bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-100'
          )}
        >
          {isError ? (
            <>
              <p className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>{message.text}</span>
              </p>
              {message.retryOf && (
                <button
                  type="button"
                  onClick={() => onRetry(message.id)}
                  disabled={retryDisabled}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-800 dark:bg-transparent dark:text-red-200 dark:hover:bg-red-900/40"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden />
                  Retry
                </button>
              )}
            </>
          ) : (
            <ReplyBody text={message.text} />
          )}
          {!isError && message.data && <PollutantGrid data={message.data} />}
        </div>
        <Timestamp createdAt={message.createdAt} />
      </div>
    </div>
  )
}
