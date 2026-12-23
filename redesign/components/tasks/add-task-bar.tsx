'use client'

import { useState } from 'react'
import { ArrowUp, CalendarDays, Clock } from 'lucide-react'
import { Chip, GlassButton, GlassCard, GlassInput } from '@/components/ui/glass'
import { formatDateShort, shiftKey, todayKey } from '@/lib/dates'
import { useApp } from '@/lib/store'
import type { Priority } from '@/lib/types'
import { cn } from '@/lib/utils'

const PRIORITIES: { value: Priority; label: string; dot: string }[] = [
  { value: 'high', label: 'High', dot: 'bg-ember' },
  { value: 'med', label: 'Med', dot: 'bg-foreground/55' },
  { value: 'low', label: 'Low', dot: 'bg-accent' },
]

type DueChoice = 'today' | 'tomorrow' | 'custom'

export function AddTaskBar() {
  const { dispatch } = useApp()
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState<Priority>('med')
  const [dueChoice, setDueChoice] = useState<DueChoice>('today')
  const [customDate, setCustomDate] = useState('')
  const [minutes, setMinutes] = useState('20')

  const today = todayKey()
  const tomorrow = shiftKey(1)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return
    const due = dueChoice === 'today' ? today : dueChoice === 'tomorrow' ? tomorrow : customDate || today
    dispatch({
      type: 'ADD_TASK',
      input: { title: trimmed, priority, due, minutes: Number(minutes) || 20 },
    })
    setTitle('')
    setPriority('med')
    setDueChoice('today')
    setCustomDate('')
    setMinutes('20')
  }

  return (
    <GlassCard glow="ember" pos="bottom" className="rounded-[26px] p-3">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <GlassInput
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Add a task…"
            aria-label="Task title"
            className="h-11"
          />
          <GlassButton
            type="submit"
            variant="primary"
            size="icon"
            aria-label="Add task"
            disabled={!title.trim()}
          >
            <ArrowUp className="size-4.5" aria-hidden />
          </GlassButton>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRIORITIES.map((option) => (
            <Chip
              key={option.value}
              selected={priority === option.value}
              onClick={() => setPriority(option.value)}
              aria-label={`Priority: ${option.label}`}
            >
              <span aria-hidden className={cn('size-1.5 rounded-full', option.dot)} />
              {option.label}
            </Chip>
          ))}

          <span aria-hidden className="mx-0.5 h-4 w-px bg-foreground/15" />

          <Chip selected={dueChoice === 'today'} onClick={() => setDueChoice('today')}>
            Today
          </Chip>
          <Chip selected={dueChoice === 'tomorrow'} onClick={() => setDueChoice('tomorrow')}>
            Tomorrow
          </Chip>
          <label
            className={cn(
              'glass-input relative inline-flex h-8 cursor-pointer items-center gap-1.5 overflow-hidden rounded-full px-2.5 text-[11px] font-medium transition focus-within:border-primary',
              dueChoice === 'custom' ? 'border-primary text-foreground' : 'text-muted-foreground',
            )}
          >
            <CalendarDays className="size-3.5 shrink-0" aria-hidden />
            <span>{dueChoice === 'custom' && customDate ? formatDateShort(customDate) : 'Pick date'}</span>
            <input
              type="date"
              value={customDate}
              min={today}
              onChange={(event) => {
                setCustomDate(event.target.value)
                setDueChoice(event.target.value ? 'custom' : 'today')
              }}
              onFocus={() => {
                if (customDate) setDueChoice('custom')
              }}
              aria-label="Pick a due date"
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
          <label className="glass-input inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] text-muted-foreground focus-within:border-primary">
            <Clock className="size-3.5 shrink-0" aria-hidden />
            <input
              type="number"
              min={5}
              max={480}
              step={5}
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
              aria-label="Estimated minutes"
              className="w-8 bg-transparent text-center text-[11px] font-semibold text-foreground focus:outline-none"
            />
            <span>min</span>
          </label>
        </div>
      </form>
    </GlassCard>
  )
}
