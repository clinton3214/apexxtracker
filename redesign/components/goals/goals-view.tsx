'use client'

import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { GlassButton } from '@/components/ui/glass'
import { daysBetween, formatRelativePast, todayKey } from '@/lib/dates'
import { useApp } from '@/lib/store'
import type { NewGoalInput } from '@/lib/types'
import { GoalCard } from './goal-card'
import { GoalDetailSheet } from './goal-detail-sheet'
import { NewGoalSheet } from './new-goal-sheet'

export function GoalsView() {
  const { state, dispatch } = useApp()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [newGoalOpen, setNewGoalOpen] = useState(false)

  const today = todayKey()
  const selectedGoal = state.goals.find((goal) => goal.id === selectedId) ?? null
  const recentHistory = state.history.filter((goal) => daysBetween(goal.completedOn, today) <= 25)

  function handleCreate(input: NewGoalInput) {
    dispatch({ type: 'ADD_GOAL', input })
  }

  function handleDelete(id: string) {
    dispatch({ type: 'DELETE_GOAL', id })
    setSelectedId(null)
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Apexx Tracker"
        title="Goals"
        action={
          <GlassButton variant="primary" size="sm" onClick={() => setNewGoalOpen(true)}>
            <Plus className="size-4" aria-hidden />
            New Goal
          </GlassButton>
        }
      />

      <p className="-mt-1 text-sm leading-relaxed text-muted-foreground">
        Small steps every day. Big results over time.
      </p>

      <section aria-label="Active goals" className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between gap-3 px-1">
          <h2 className="text-sm font-semibold text-foreground">Active</h2>
          <span className="text-xs text-muted-foreground">
            {state.goals.length} goal{state.goals.length === 1 ? '' : 's'} in progress
          </span>
        </div>

        {state.goals.length === 0 ? (
          <div className="glass glass-ember glow-bottom rounded-[24px] p-5 text-sm leading-relaxed text-muted-foreground">
            No active goals yet. Start with something small you can repeat — tap{' '}
            <span className="font-medium text-foreground">New Goal</span> above.
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {state.goals.map((goal) => (
              <li key={goal.id}>
                <GoalCard goal={goal} onOpen={() => setSelectedId(goal.id)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Goal history" className="mt-2 flex flex-col gap-2.5">
        <div className="px-1">
          <h2 className="font-serif text-2xl italic leading-none text-foreground">History</h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Goals completed in the last 25 days
          </p>
        </div>

        {recentHistory.length === 0 ? (
          <p className="glass glass-quiet rounded-[22px] px-4 py-6 text-center text-xs leading-relaxed text-muted-foreground">
            No finished goals in the last 25 days. Complete one and it lands here.
          </p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {recentHistory.map((goal) => (
              <li
                key={goal.id}
                className="glass glass-mint glow-left flex items-center gap-3 rounded-[20px] px-4 py-3"
              >
                <span className="glass glass-mint glow-bottom inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-accent/30 text-accent">
                  <Check className="size-4" strokeWidth={2.5} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {goal.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {goal.totalDays} days · completed {formatRelativePast(goal.completedOn)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <GoalDetailSheet
        goal={selectedGoal}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null)
        }}
        onDelete={handleDelete}
      />
      <NewGoalSheet open={newGoalOpen} onOpenChange={setNewGoalOpen} onCreate={handleCreate} />
    </div>
  )
}
