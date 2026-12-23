'use client'

import { useState } from 'react'
import { Check, Flame, Trash2, X } from 'lucide-react'
import { GlassButton, GlassCard, ProgressBar, Sheet } from '@/components/ui/glass'
import { WEEKDAY_LONG, WEEKDAY_SHORT, formatRelativePast, weekdayIndex } from '@/lib/dates'
import { GOAL_STATUS_META } from '@/lib/goal-meta'
import type { Goal } from '@/lib/types'
import { cn } from '@/lib/utils'

interface GoalDetailSheetProps {
  goal: Goal | null
  onOpenChange: (open: boolean) => void
  onDelete: (id: string) => void
}

export function GoalDetailSheet({ goal, onOpenChange, onDelete }: GoalDetailSheetProps) {
  return (
    <Sheet open={Boolean(goal)} onOpenChange={onOpenChange} eyebrow="Goal details" title={goal?.title ?? 'Goal'}>
      {goal ? (
        <GoalDetailContent
          key={goal.id}
          goal={goal}
          onDelete={() => onDelete(goal.id)}
          onClose={() => onOpenChange(false)}
        />
      ) : null}
    </Sheet>
  )
}

function GoalDetailContent({
  goal,
  onDelete,
  onClose,
}: {
  goal: Goal
  onDelete: () => void
  onClose: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const meta = GOAL_STATUS_META[goal.status]
  const pct = goal.totalDays > 0 ? Math.min(100, Math.round((goal.completedDays / goal.totalDays) * 100)) : 0
  const daysLeft = Math.max(0, goal.totalDays - goal.completedDays)
  const daysLabel = daysLeft === 0 ? 'Final day' : daysLeft === 1 ? '1 day left' : `${daysLeft} days left`
  const streakLabel = goal.streak === 0 ? 'No streak yet' : `${goal.streak} day streak`
  const todayIdx = weekdayIndex()

  return (
    <div className="flex flex-col gap-5 pb-1">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border bg-foreground/[0.04] px-2.5 py-1 text-[11px] font-medium',
            meta.chip,
          )}
        >
          <span aria-hidden className={cn('size-1.5 rounded-full', meta.dot)} />
          {meta.label}
        </span>
        <span className="glass glass-quiet inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-foreground/90">
          <Flame className="size-3.5 text-ember" aria-hidden />
          {streakLabel}
        </span>
      </div>

      <p className="text-sm leading-relaxed text-muted-foreground">{goal.description}</p>

      <GlassCard glow={meta.glow} pos="right" className="rounded-[24px] p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground">Progress</p>
          <p className="font-serif text-2xl italic leading-none text-foreground">{pct}%</p>
        </div>
        <ProgressBar className="mt-3" value={pct} tone={meta.tone} label={`${goal.title} progress`} />
        <div className="mt-2.5 flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>
            {goal.completedDays} of {goal.totalDays} days
          </span>
          <span>{daysLabel}</span>
        </div>
      </GlassCard>

      <section aria-label="This week’s plan" className="flex flex-col gap-2">
        <h3 className="px-1 text-sm font-semibold text-foreground">This week&apos;s plan</h3>
        <ul className="flex flex-col gap-1.5">
          {WEEKDAY_LONG.map((dayName, index) => {
            const plan = goal.weeklyPlan[index] ?? []
            const isToday = index === todayIdx
            return (
              <li
                key={dayName}
                className={cn(
                  'flex items-start gap-3 rounded-2xl px-3 py-2.5',
                  isToday && 'glass glass-ember glow-left',
                )}
              >
                <span
                  className={cn(
                    'w-9 shrink-0 pt-0.5 text-[11px] font-semibold uppercase tracking-wider',
                    isToday ? 'text-ember' : 'text-muted-foreground',
                  )}
                >
                  {WEEKDAY_SHORT[index]}
                </span>
                <div className="min-w-0 flex-1">
                  {isToday ? (
                    <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.18em] text-ember">
                      Today
                    </span>
                  ) : null}
                  {plan.length > 0 ? (
                    <div className="flex flex-col gap-0.5">
                      {plan.map((item) => (
                        <p key={item.title} className="text-sm leading-snug text-foreground">
                          {item.title}{' '}
                          <span className="text-xs text-muted-foreground">· {item.minutes} min</span>
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm italic text-muted-foreground">Free day — streak stays safe</p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-label="Recent activity" className="flex flex-col gap-2">
        <h3 className="px-1 text-sm font-semibold text-foreground">Recent activity</h3>
        <ul className="flex flex-col gap-2">
          {goal.recentActivity.map((item) => {
            const missed = item.label.toLowerCase().startsWith('missed')
            return (
              <li key={item.id} className="flex items-center gap-3 px-1 text-sm">
                <span
                  className={cn(
                    'glass glow-bottom inline-flex size-7 shrink-0 items-center justify-center rounded-full border',
                    missed
                      ? 'glass-danger border-destructive/30 text-destructive'
                      : 'glass-mint border-accent/30 text-accent',
                  )}
                >
                  {missed ? (
                    <X className="size-3.5" aria-hidden />
                  ) : (
                    <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
                  )}
                </span>
                <span className="min-w-0 flex-1 text-foreground/90">{item.label}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatRelativePast(item.date)}
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      {confirming ? (
        <div role="alert" className="glass glass-danger glow-bottom flex flex-col gap-3 rounded-[22px] p-4">
          <p className="text-sm leading-relaxed text-foreground">
            Delete “{goal.title}”? Today&apos;s goal tasks for it will be removed too.
          </p>
          <div className="flex gap-2">
            <GlassButton variant="glass" className="flex-1" onClick={() => setConfirming(false)}>
              Keep it
            </GlassButton>
            <GlassButton
              variant="glass"
              className="flex-1 border-destructive/60 bg-destructive text-background hover:border-destructive"
              onClick={() => {
                onDelete()
                onClose()
              }}
            >
              Confirm delete
            </GlassButton>
          </div>
        </div>
      ) : (
        <GlassButton variant="danger" className="w-full" onClick={() => setConfirming(true)}>
          <Trash2 className="size-4" aria-hidden />
          Delete goal
        </GlassButton>
      )}
    </div>
  )
}
