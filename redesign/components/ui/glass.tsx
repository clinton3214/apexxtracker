'use client'

import * as React from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export type Glow = 'ember' | 'mint' | 'quiet'
export type GlowPos = 'bottom' | 'left' | 'right'

const glowTone: Record<Glow, string> = {
  ember: 'glass-ember',
  mint: 'glass-mint',
  quiet: 'glass-quiet',
}

const glowPosition: Record<GlowPos, string> = {
  bottom: 'glow-bottom',
  left: 'glow-left',
  right: 'glow-right',
}

interface GlassSurfaceProps extends React.ComponentProps<'div'> {
  glow?: Glow
  pos?: GlowPos
}

export function GlassCard({ glow = 'ember', pos = 'left', className, children, ...props }: GlassSurfaceProps) {
  return (
    <div className={cn('glass', glowTone[glow], glowPosition[pos], className)} {...props}>
      {children}
    </div>
  )
}

type ButtonVariant = 'glass' | 'primary' | 'ghost' | 'danger' | 'mint'
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm' | 'icon-lg'

const buttonBase =
  'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-medium transition-[filter,transform,border-color,background-color,color] duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 [&_svg]:shrink-0'

const buttonVariants: Record<ButtonVariant, string> = {
  glass:
    'glass glass-ember glow-bottom rounded-full text-foreground hover:border-foreground/25 hover:brightness-110',
  primary: 'glass-primary rounded-full hover:brightness-[1.07]',
  ghost:
    'rounded-full border border-transparent text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground',
  danger:
    'glass glass-danger glow-bottom rounded-full border-destructive/40 text-destructive hover:brightness-110',
  mint: 'glass glass-mint glow-bottom rounded-full text-accent hover:brightness-110',
}

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 px-3.5 text-xs',
  md: 'h-11 gap-2 px-5 text-sm',
  lg: 'h-12 gap-2 px-6 text-sm',
  icon: 'size-11',
  'icon-sm': 'size-9',
  'icon-lg': 'size-13',
}

interface GlassButtonProps extends React.ComponentProps<'button'> {
  variant?: ButtonVariant
  size?: ButtonSize
}

export function GlassButton({
  variant = 'glass',
  size = 'md',
  type = 'button',
  className,
  ...props
}: GlassButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
      {...props}
    />
  )
}

export function GlassInput({ className, ...props }: React.ComponentProps<'input'>) {
  return <input className={cn('glass-input w-full rounded-full px-4 text-sm', className)} {...props} />
}

interface ChipProps extends React.ComponentProps<'button'> {
  selected?: boolean
}

export function Chip({ selected = false, className, type = 'button', ...props }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-all duration-200 active:scale-[0.97]',
        selected
          ? 'glass-primary'
          : 'glass glass-quiet text-muted-foreground hover:text-foreground',
        className,
      )}
      {...props}
    />
  )
}

interface SegmentedControlProps<T extends string> {
  label: string
  value: T
  options: { value: T; label: string; icon?: React.ReactNode }[]
  onChange: (value: T) => void
  className?: string
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('glass glass-quiet inline-flex items-center gap-1 rounded-full p-1', className)}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11px] font-medium transition-all duration-200 active:scale-[0.97]',
              selected
                ? 'bg-primary text-primary-foreground shadow-[0_8px_20px_-8px_rgb(var(--glow-ember)/0.8)]'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option.icon}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-8 w-13 shrink-0 rounded-full border transition-all duration-300 active:scale-95',
        checked
          ? 'border-primary/50 bg-primary shadow-[0_8px_22px_-8px_rgb(var(--glow-ember)/0.85)]'
          : 'glass glass-quiet',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'absolute left-1.5 top-1/2 size-5 -translate-y-1/2 rounded-full transition-all duration-300',
          checked ? 'translate-x-5 bg-primary-foreground' : 'bg-foreground/60',
        )}
      />
    </button>
  )
}

export function ProgressBar({
  value,
  tone = 'ember',
  className,
  label,
}: {
  value: number
  tone?: 'ember' | 'mint'
  className?: string
  label?: string
}) {
  const pct = Math.min(100, Math.max(0, value))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn(
        'h-2 w-full overflow-hidden rounded-full border border-foreground/10 bg-foreground/[0.06]',
        className,
      )}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500 ease-out', tone === 'mint' ? 'bar-mint' : 'bar-ember')}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  eyebrow?: string
  children: React.ReactNode
}

export function Sheet({ open, onOpenChange, title, eyebrow, children }: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="sheet-backdrop fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
        <Dialog.Popup className="sheet-popup fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-[30px] border border-b-0 border-[var(--sheet-edge)] bg-[var(--sheet-bg)] shadow-[0_-30px_80px_-24px_rgba(0,0,0,0.65)] outline-none backdrop-blur-2xl">
          <div aria-hidden className="mx-auto mt-3 h-1.5 w-11 shrink-0 rounded-full bg-foreground/20" />
          <header className="flex shrink-0 items-start justify-between gap-4 px-5 pb-3 pt-4 sm:px-6">
            <div className="min-w-0">
              {eyebrow ? (
                <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
                  {eyebrow}
                </p>
              ) : null}
              <Dialog.Title className="mt-0.5 font-serif text-3xl italic leading-tight text-foreground">
                {title}
              </Dialog.Title>
            </div>
            <Dialog.Close
              aria-label="Close"
              className="glass glass-quiet inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:text-foreground active:scale-95"
            >
              <X className="size-4" aria-hidden />
            </Dialog.Close>
          </header>
          <Dialog.Description className="sr-only">{title}</Dialog.Description>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
            {children}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
