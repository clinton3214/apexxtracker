'use client'

import { Flame } from 'lucide-react'
import { ProgressBar } from '@/components/ui/glass'
import { GOAL_STATUS_META } from '@/lib/goal-meta'
import type { Goal } from '@/lib/types'
import { cn } from '@/lib/utils'

export function GoalCard({ goal, onOpen }: { goal: Goal; onOpen: () => void }) {
  const meta = GOAL_STATUS_META[goal.status]
  const pct = goal.totalDays > 0 ? Math.min(100, Math.round((goal.completedDays / goal.totalDays) * 100)) : 0
  const daysLeft = Math.max(0, goal.totalDays - goal.completedDays)
  const daysLabel = daysLeft === 0 ? 'Final day' : daysLeft === 1 ? '1 day left' : `${daysLeft} days left`
  const streakLabel = goal.streak === 0 ? 'No streak yet' : `${goal.streak} day streak`

  return (
    <article
      className={cn(
        'glass group relative rounded-[26px] p-5 transition-colors duration-200 focus-within:border-foreground/25',
        meta.glow === 'mint' ? 'glass-mint glow-left' : 'glass-ember glow-left',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold leading-tight text-foreground">{goal.title}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {goal.completedDays} of {goal.totalDays} days logged
          </p>
        </div>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-foreground/[0.04] px-2.5 py-1 text-[11px] font-medium',
            meta.chip,
          )}
        >
          <span aria-hidden className={cn('size-1.5 rounded-full', meta.dot)} />
          {meta.label}
        </span>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <ProgressBar value={pct} tone={meta.tone} label={`${goal.title} progress`} />
        <span className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums text-foreground">
          {pct}%
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>{daysLabel}</span>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border border-foreground/10 px-2.5 py-1 font-medium',
            goal.streak > 0 ? 'text-foreground/90' : 'text-muted-foreground',
          )}
        >
          <Flame
            className={cn(
              'size-3.5',
              goal.streak > 0 ? (meta.glow === 'mint' ? 'text-accent' : 'text-ember') : 'text-muted-foreground',
            )}
            aria-hidden
          />
          {streakLabel}
        </span>
      </div>

      <button
        type="button"
        onClick={onOpen}
        className="absolute inset-0 rounded-[26px] transition-colors hover:bg-foreground/[0.035] active:bg-foreground/[0.06]"
      >
        <span className="sr-only">
          Open details for {goal.title}: {meta.label}, {pct}% complete, {daysLabel}, {streakLabel}.
        </span>
      </button>
    </article>
  )
}
