'use client'

import { useState } from 'react'
import { CalendarDays, Check, Minus, Plus, Repeat } from 'lucide-react'
import { GlassButton, GlassInput, SegmentedControl, Sheet } from '@/components/ui/glass'
import { WEEKDAY_LONG, WEEKDAY_SHORT, addDays, dateKey, formatDateShort } from '@/lib/dates'
import type { NewGoalInput, WeekPlan } from '@/lib/types'
import { cn } from '@/lib/utils'

const STEPS = ['Name', 'Length', 'Plan'] as const

type LengthUnit = 'days' | 'months'
type PlanMode = 'same' | 'custom'

interface NewGoalSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreate: (input: NewGoalInput) => void
}

export function NewGoalSheet({ open, onOpenChange, onCreate }: NewGoalSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} eyebrow="Apexx Tracker" title="New Goal">
      <NewGoalForm onCreate={onCreate} onClose={() => onOpenChange(false)} />
    </Sheet>
  )
}

function NewGoalForm({
  onCreate,
  onClose,
}: {
  onCreate: (input: NewGoalInput) => void
  onClose: () => void
}) {
  const [step, setStep] = useState(0)
  const [title, setTitle] = useState('')
  const [unit, setUnit] = useState<LengthUnit>('days')
  const [amountText, setAmountText] = useState('14')
  const [mode, setMode] = useState<PlanMode>('same')
  const [dailyTask, setDailyTask] = useState('')
  const [dailyMinutes, setDailyMinutes] = useState('20')
  const [customDays, setCustomDays] = useState<string[]>(() => Array.from({ length: 7 }, () => ''))

  const limit = unit === 'days' ? 365 : 24
  const parsed = Number.parseInt(amountText, 10)
  const amount = Number.isFinite(parsed) ? Math.min(limit, Math.max(1, parsed)) : 1
  const totalDays = unit === 'days' ? amount : amount * 30
  const endDate = dateKey(addDays(new Date(), totalDays - 1))

  const canContinue = step === 0 ? title.trim().length > 0 : true
  const canCreate =
    mode === 'same' ? dailyTask.trim().length > 0 : customDays.some((day) => day.trim().length > 0)

  function setAmount(next: number) {
    setAmountText(String(Math.min(limit, Math.max(1, next))))
  }

  function goBack() {
    if (step === 0) onClose()
    else setStep((value) => value - 1)
  }

  function handleNext() {
    if (step < 2) {
      if (step === 0 && !canContinue) return
      setStep((value) => value + 1)
      return
    }
    if (!canCreate) return

    const minutes = Math.min(240, Math.max(5, Number(dailyMinutes) || 20))
    const plan: WeekPlan =
      mode === 'same'
        ? Array.from({ length: 7 }, () => [{ title: dailyTask.trim(), minutes }])
        : customDays.map((day) => (day.trim() ? [{ title: day.trim(), minutes: 15 }] : []))
    const description =
      mode === 'same'
        ? `One task every day for ${totalDays} day${totalDays === 1 ? '' : 's'}: ${dailyTask.trim()}.`
        : `A ${totalDays}-day goal planned day by day. Empty days are free.`

    onCreate({ title: title.trim(), description, totalDays, weeklyPlan: plan })
    onClose()
  }

  return (
    <div className="pb-1">
      <div className="mb-5 flex items-center gap-2">
        {STEPS.map((label, index) => (
          <div key={label} className="flex flex-1 flex-col gap-1.5">
            <span
              className={cn(
                'h-1 rounded-full transition-colors duration-300',
                index <= step ? 'bg-primary' : 'bg-foreground/15',
              )}
            />
            <span
              className={cn(
                'text-[10px] font-semibold uppercase tracking-[0.16em]',
                index === step ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {label}
            </span>
          </div>
        ))}
      </div>

      <div className="min-h-[248px]">
        {step === 0 ? (
          <div className="flex flex-col gap-3">
            <label htmlFor="goal-name" className="text-sm font-medium text-foreground">
              What are you calling it?
            </label>
            <GlassInput
              id="goal-name"
              autoFocus
              value={title}
              maxLength={48}
              onChange={(event) => setTitle(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' &&
                  !event.nativeEvent.isComposing &&
                  event.nativeEvent.keyCode !== 229
                ) {
                  event.preventDefault()
                  if (canContinue) setStep(1)
                }
              }}
              placeholder="e.g. Morning Mobility"
              className="h-12"
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              A short, specific name works best — it shows on your goal cards and in today&apos;s task
              list.
            </p>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="flex flex-col items-center gap-5 pt-1">
            <SegmentedControl<LengthUnit>
              label="Goal length unit"
              value={unit}
              onChange={(next) => {
                setUnit(next)
                setAmountText(next === 'days' ? '14' : '2')
              }}
              options={[
                { value: 'days', label: 'Days' },
                { value: 'months', label: 'Months' },
              ]}
              className="w-52"
            />

            <div className="flex items-center justify-center gap-5">
              <GlassButton
                variant="glass"
                size="icon-lg"
                aria-label={`Decrease by one ${unit === 'days' ? 'day' : 'month'}`}
                onClick={() => setAmount(amount - 1)}
              >
                <Minus className="size-5" aria-hidden />
              </GlassButton>
              <div className="text-center">
                <input
                  inputMode="numeric"
                  value={amountText}
                  onChange={(event) =>
                    setAmountText(event.target.value.replace(/[^0-9]/g, '').slice(0, 3))
                  }
                  onBlur={() => setAmountText(String(amount))}
                  aria-label={`Goal length in ${unit}`}
                  className="w-24 rounded-2xl bg-transparent text-center font-serif text-6xl italic leading-none text-foreground focus:outline-none"
                />
                <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  {unit}
                </p>
              </div>
              <GlassButton
                variant="glass"
                size="icon-lg"
                aria-label={`Increase by one ${unit === 'days' ? 'day' : 'month'}`}
                onClick={() => setAmount(amount + 1)}
              >
                <Plus className="size-5" aria-hidden />
              </GlassButton>
            </div>

            <p className="text-center text-sm text-muted-foreground">
              {totalDays} day{totalDays === 1 ? '' : 's'} · ends {formatDateShort(endDate)}
            </p>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="flex flex-col gap-3">
            <div role="radiogroup" aria-label="Weekly plan style" className="grid gap-2.5">
              <PlanOption
                selected={mode === 'same'}
                onSelect={() => setMode('same')}
                icon={<Repeat className="size-4" aria-hidden />}
                title="Same every day"
                description="One task, repeated every day until the goal ends."
              />
              <PlanOption
                selected={mode === 'custom'}
                onSelect={() => setMode('custom')}
                icon={<CalendarDays className="size-4" aria-hidden />}
                title="Customize"
                description="Fill Day 1 to Day 7. Empty days are free and the week repeats."
              />
            </div>

            {mode === 'same' ? (
              <div className="flex flex-col gap-2.5 pt-1">
                <label htmlFor="daily-task" className="text-sm font-medium text-foreground">
                  Daily task
                </label>
                <GlassInput
                  id="daily-task"
                  value={dailyTask}
                  maxLength={60}
                  onChange={(event) => setDailyTask(event.target.value)}
                  placeholder="e.g. 10 min morning stretch"
                  className="h-11"
                />
                <label className="glass-input inline-flex h-11 items-center gap-2 self-start rounded-full px-4 text-xs text-muted-foreground focus-within:border-primary">
                  <span>Minutes each day</span>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    step={5}
                    value={dailyMinutes}
                    onChange={(event) => setDailyMinutes(event.target.value)}
                    aria-label="Minutes each day"
                    className="w-10 bg-transparent text-center text-sm font-semibold text-foreground focus:outline-none"
                  />
                </label>
              </div>
            ) : (
              <div className="flex flex-col gap-2 pt-1">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Leave a day empty for a free day. The week repeats until the goal ends.
                </p>
                {WEEKDAY_LONG.map((dayName, index) => (
                  <div key={dayName} className="flex items-center gap-2.5">
                    <label htmlFor={`goal-day-${index}`} className="flex w-11 shrink-0 flex-col leading-tight">
                      <span className="text-xs font-medium text-foreground">Day {index + 1}</span>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {WEEKDAY_SHORT[index]}
                      </span>
                    </label>
                    <GlassInput
                      id={`goal-day-${index}`}
                      value={customDays[index]}
                      maxLength={60}
                      onChange={(event) =>
                        setCustomDays((previous) =>
                          previous.map((value, dayIndex) =>
                            dayIndex === index ? event.target.value : value,
                          ),
                        )
                      }
                      placeholder="Free day"
                      className="h-10"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>

      <div className="mt-5 flex items-center gap-2.5">
        <GlassButton variant="glass" onClick={goBack} className="flex-none px-5">
          {step === 0 ? 'Cancel' : 'Back'}
        </GlassButton>
        <GlassButton
          variant="primary"
          onClick={handleNext}
          disabled={step === 0 ? !canContinue : step === 2 ? !canCreate : false}
          className="flex-1"
        >
          {step < 2 ? 'Next' : 'Create Goal'}
        </GlassButton>
      </div>
    </div>
  )
}

function PlanOption({
  selected,
  onSelect,
  icon,
  title,
  description,
}: {
  selected: boolean
  onSelect: () => void
  icon: React.ReactNode
  title: string
  description: string
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex items-start gap-3 rounded-[22px] border p-3.5 text-left transition-all duration-200 active:scale-[0.99]',
        selected ? 'glass-primary' : 'glass glass-quiet hover:border-foreground/25',
      )}
    >
      <span
        className={cn(
          'mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-transparent',
          selected ? 'bg-background/20' : 'bg-foreground/[0.05]',
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">{title}</span>
          {selected ? <Check className="size-4 shrink-0" aria-hidden /> : null}
        </span>
        <span
          className={cn(
            'mt-0.5 block text-xs leading-relaxed',
            selected ? 'opacity-80' : 'text-muted-foreground',
          )}
        >
          {description}
        </span>
      </span>
    </button>
  )
}
