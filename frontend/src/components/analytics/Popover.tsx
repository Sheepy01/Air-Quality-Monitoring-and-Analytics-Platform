import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { EASE, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'

interface FilterPopoverProps {
  label: string
  summary: string
  active?: boolean
  width?: number
  align?: 'left' | 'right'
  children: (close: () => void) => ReactNode
}

/** Button + anchored panel. Closes on outside click and Escape, returns focus to the button. */
export function FilterPopover({ label, summary, active, width = 320, align = 'left', children }: FilterPopoverProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const buttonId = useId()
  // Looked up by id (not a ref) because `close` is handed to children during render
  const focusButton = () => document.getElementById(buttonId)?.focus()

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        document.getElementById(buttonId)?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, buttonId])

  const close = () => {
    setOpen(false)
    focusButton()
  }

  return (
    <div ref={root} className="relative">
      <button
        id={buttonId}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'inline-flex h-9 max-w-[16rem] items-center gap-2 rounded-lg border px-3 text-sm shadow-control transition-[background-color,border-color,color] duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500',
          active
            ? 'border-forest-600/35 bg-forest-50 text-forest-900 dark:border-forest-400/30 dark:bg-forest-950/50 dark:text-forest-100'
            : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50 dark:border-white/[0.08] dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800',
          open && 'ring-2 ring-forest-500/25'
        )}
      >
        <span className={cn(active ? 'text-forest-700/80 dark:text-forest-200/70' : 'text-neutral-500 dark:text-neutral-400')}>{label}</span>
        <span className="truncate font-medium">{summary}</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 opacity-60 transition-transform duration-base ease-out', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <PopoverPanel id={panelId} label={label} width={width} align={align}>
          {children(close)}
        </PopoverPanel>
      )}
    </div>
  )
}

/** The floating panel; eases in from just under its button each time it opens */
function PopoverPanel({ id, label, width, align, children }: { id: string; label: string; width: number; align: 'left' | 'right'; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (!ref.current || prefersReducedMotion()) return
    gsap.from(ref.current, { autoAlpha: 0, y: -6, scale: 0.98, duration: 0.22, ease: EASE.out, clearProps: 'transform,opacity,visibility' })
  })
  return (
    <div
      ref={ref}
      id={id}
      role="dialog"
      aria-label={label}
      style={{ width, transformOrigin: align === 'right' ? 'top right' : 'top left' }}
      className={cn(
        'absolute top-full z-40 mt-2 max-w-[calc(100vw-2rem)] rounded-2xl border border-neutral-200/90 bg-white p-3 shadow-float dark:border-white/[0.08] dark:bg-[#1a201d]',
        align === 'right' ? 'right-0' : 'left-0'
      )}
    >
      {children}
    </div>
  )
}

export function CheckRow({
  checked,
  indeterminate,
  onChange,
  children,
  className,
}: {
  checked: boolean
  indeterminate?: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = Boolean(indeterminate) && !checked
  }, [indeterminate, checked])
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-neutral-800 transition-colors duration-fast hover:bg-neutral-50 dark:text-neutral-200 dark:hover:bg-white/[0.04]',
        className
      )}
    >
      <input
        ref={ref}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 shrink-0 rounded border-neutral-300 accent-forest-700 dark:accent-forest-400"
      />
      {children}
    </label>
  )
}
