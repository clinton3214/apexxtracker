'use client'

import { CheckToggle } from '@/components/ui/check-toggle'
import { useApp } from '@/lib/store'
import type { GoalTask } from '@/lib/types'
import { cn } from '@/lib/utils'

export function GoalTaskRow({ task }: { task: GoalTask }) {
  const { state, dispatch } = useApp()
  const goal = state.goals.find((item) => item.id === task.goalId)

  return (
    <li className={cn('glass rounded-[22px] p-3.5', task.done ? 'glass-quiet' : 'glass-mint glow-left')}>
      <div className="flex items-start gap-3">
        <CheckToggle
          checked={task.done}
          onChange={() => dispatch({ type: 'TOGGLE_GOAL_TASK', id: task.id })}
          label={
            task.done
              ? `Mark goal task “${task.title}” as not done`
              : `Mark goal task “${task.title}” as done`
          }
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
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
            <span className="font-medium text-ember">{goal?.title ?? 'Goal'}</span>
            <span aria-hidden>·</span>
            <span>{task.minutes} min</span>
            <span aria-hidden>·</span>
            <span>Goal task</span>
          </p>
        </div>
      </div>
    </li>
  )
}
