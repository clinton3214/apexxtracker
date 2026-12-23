'use client'

import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export function CheckToggle({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean
  onChange: () => void
  label: string
  className?: string
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        'relative inline-flex size-7 shrink-0 items-center justify-center rounded-full border transition-all duration-200 active:scale-90 after:absolute after:-inset-2 after:content-[""]',
        checked
          ? 'border-primary bg-primary text-primary-foreground shadow-[0_0_18px_-2px_rgb(var(--glow-ember)/0.75)]'
          : 'glass glass-quiet border-foreground/20 text-transparent hover:border-foreground/35 hover:text-foreground/50',
        className,
      )}
    >
      <Check className="size-3.5" strokeWidth={3} aria-hidden />
    </button>
  )
}
