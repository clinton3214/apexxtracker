'use client'

import { useState } from 'react'
import { ArrowUp, Clock, Minus, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { CheckToggle } from '@/components/ui/check-toggle'
import { GlassButton } from '@/components/ui/glass'
import { formatRelativeDay } from '@/lib/dates'
import { useApp } from '@/lib/store'
import type { Priority, Task } from '@/lib/types'
import { cn } from '@/lib/utils'

const PRIORITY_META: Record<Priority, { label: string; tone: string; dot: string }> = {
  high: { label: 'High', tone: 'text-ember', dot: 'bg-ember' },
  med: { label: 'Medium', tone: 'text-muted-foreground', dot: 'bg-foreground/50' },
  low: { label: 'Low', tone: 'text-accent', dot: 'bg-accent' },
}

export type TaskRowMode = 'today' | 'upcoming' | 'completed'

export function TaskRow({ task, mode }: { task: Task; mode: TaskRowMode }) {
  const { dispatch } = useApp()
  const [editingTime, setEditingTime] = useState(false)
  const meta = PRIORITY_META[task.priority]

  return (
    <li className={cn('glass rounded-[22px] p-3.5', task.done ? 'glass-quiet' : 'glass-ember glow-left')}>
      <div className="flex items-start gap-3">
        <CheckToggle
          checked={task.done}
          onChange={() => dispatch({ type: 'TOGGLE_TASK', id: task.id })}
          label={task.done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`}
          className="mt-0.5"
        />

        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'text-sm font-medium leading-snug text-foreground',
              task.done && 'text-muted-foreground line-through decoration-muted-foreground/60',
            )}
          >
            {task.title}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11px] text-muted-foreground">
            <span className={cn('inline-flex items-center gap-1 font-medium', meta.tone)}>
              <span aria-hidden className={cn('size-1.5 rounded-full', meta.dot)} />
              {meta.label}
            </span>
            <span aria-hidden className="h-3 w-px bg-foreground/15" />
            <span>Est. {task.minutes} min</span>
            {mode === 'upcoming' ? (
              <span className="rounded-full border border-foreground/12 px-2 py-0.5 text-foreground/85">
                {formatRelativeDay(task.due)}
              </span>
            ) : null}
            {mode === 'completed' ? <span>Done today</span> : null}
            {mode !== 'upcoming' ? (
              <button
                type="button"
                onClick={() => setEditingTime((value) => !value)}
                aria-expanded={editingTime}
                className="inline-flex items-center gap-1 rounded-full border border-foreground/12 px-2 py-0.5 text-foreground/85 transition hover:border-foreground/25 hover:text-foreground"
              >
                <Clock className="size-3" aria-hidden />
                {task.timeSpent} min spent
              </button>
            ) : null}
          </div>

          {mode === 'upcoming' ? (
            <GlassButton
              variant="glass"
              size="sm"
              className="mt-2.5"
              onClick={() => dispatch({ type: 'MOVE_TASK_TO_TODAY', id: task.id })}
              aria-label={`Pull “${task.title}” to today`}
            >
              <ArrowUp className="size-3.5" aria-hidden />
              Pull to Today
            </GlassButton>
          ) : null}

          {editingTime ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-2xl border border-foreground/10 bg-foreground/[0.04] px-2.5 py-2">
              <span className="text-[11px] font-medium text-muted-foreground">Time spent</span>
              <div className="ml-auto flex items-center gap-1.5">
                <GlassButton
                  variant="glass"
                  size="icon-sm"
                  aria-label="Subtract 5 minutes"
                  onClick={() =>
                    dispatch({ type: 'SET_TIME_SPENT', id: task.id, minutes: task.timeSpent - 5 })
                  }
                >
                  <Minus className="size-3.5" aria-hidden />
                </GlassButton>
                <span className="w-14 text-center text-sm font-medium tabular-nums" aria-live="polite">
                  {task.timeSpent} min
                </span>
                <GlassButton
                  variant="glass"
                  size="icon-sm"
                  aria-label="Add 5 minutes"
                  onClick={() =>
                    dispatch({ type: 'SET_TIME_SPENT', id: task.id, minutes: task.timeSpent + 5 })
                  }
                >
                  <Plus className="size-3.5" aria-hidden />
                </GlassButton>
                <GlassButton variant="primary" size="sm" onClick={() => setEditingTime(false)}>
                  Done
                </GlassButton>
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-col items-center gap-1">
          {mode === 'completed' ? (
            <GlassButton
              variant="glass"
              size="icon-sm"
              onClick={() => dispatch({ type: 'TOGGLE_TASK', id: task.id })}
              aria-label={`Restore “${task.title}” to today`}
            >
              <RotateCcw className="size-3.5" aria-hidden />
            </GlassButton>
          ) : null}
          <GlassButton
            variant="ghost"
            size="icon-sm"
            onClick={() => dispatch({ type: 'DELETE_TASK', id: task.id })}
            aria-label={`Delete “${task.title}”`}
            className="hover:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden />
          </GlassButton>
        </div>
      </div>
    </li>
  )
}
