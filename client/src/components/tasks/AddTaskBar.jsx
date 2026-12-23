import React, { useState } from 'react';
import { ArrowUp, CalendarDays } from 'lucide-react';
import { Chip, GlassButton, GlassCard, GlassInput } from '../ui/Glass';
import { formatDateShort, shiftKey, todayKey } from '../../lib/dates';
import { cn } from '../../lib/cn';

const PRIORITIES = [
  { value: 'high', label: 'High', dot: 'bg-ember' },
  { value: 'med', label: 'Med', dot: 'bg-foreground/55' },
  { value: 'low', label: 'Low', dot: 'bg-accent' }
];

export function AddTaskBar({ onAdd }) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('med');
  const [dueChoice, setDueChoice] = useState('today');
  const [customDate, setCustomDate] = useState('');

  const today = todayKey();
  const tomorrow = shiftKey(1);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const due = dueChoice === 'today' ? today : dueChoice === 'tomorrow' ? tomorrow : customDate || today;
    await onAdd({ title: trimmed, priority, due });
    setTitle('');
    setPriority('med');
    setDueChoice('today');
    setCustomDate('');
  }

  return (
    <GlassCard glow="ember" pos="bottom" className="rounded-[26px] p-3">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <GlassInput
            value={title}
            onChange={e => setTitle(e.target.value)}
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
          {PRIORITIES.map(option => (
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
              dueChoice === 'custom' ? 'border-primary text-foreground' : 'text-muted-foreground'
            )}
          >
            <CalendarDays className="size-3.5 shrink-0" aria-hidden />
            <span>{dueChoice === 'custom' && customDate ? formatDateShort(customDate) : 'Pick date'}</span>
            <input
              type="date"
              value={customDate}
              min={today}
              onChange={e => {
                setCustomDate(e.target.value);
                setDueChoice(e.target.value ? 'custom' : 'today');
              }}
              onFocus={() => {
                if (customDate) setDueChoice('custom');
              }}
              aria-label="Pick a due date"
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
        </div>
      </form>
    </GlassCard>
  );
}
