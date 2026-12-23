'use client'

import { useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { GlassCard, SegmentedControl } from '@/components/ui/glass'
import { formatDateLong, lastSevenDays, todayKey } from '@/lib/dates'
import { useApp } from '@/lib/store'
import type { Priority, Task } from '@/lib/types'
import { AddTaskBar } from './add-task-bar'
import { GoalTaskRow } from './goal-task-row'
import { TaskRow } from './task-row'
import { WeekChart } from './week-chart'

type TaskFilter = 'today' | 'upcoming' | 'completed'

const PRIORITY_RANK: Record<Priority, number> = { high: 0, med: 1, low: 2 }

const EMPTY_COPY: Record<TaskFilter, string> = {
  today: 'Nothing left for today. Add a task above or enjoy the quiet.',
  upcoming: 'Nothing upcoming. Tasks dated tomorrow or later land here.',
  completed: 'Nothing completed today yet. Tick a task and it shows up here.',
}

export function TasksView() {
  const { state } = useApp()
  const [filter, setFilter] = useState<TaskFilter>('today')
  const today = todayKey()

  const ownToday = state.tasks.filter((task) => task.due === today)
  const openToday = ownToday
    .filter((task) => !task.done)
    .sort(
      (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.createdAt - b.createdAt,
    )
  const upcoming = state.tasks
    .filter((task) => !task.done && task.due > today)
    .sort(
      (a, b) =>
        a.due.localeCompare(b.due) ||
        PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
        a.createdAt - b.createdAt,
    )
  const completedToday = state.tasks
    .filter((task) => task.done && task.completedOn === today)
    .sort((a, b) => b.createdAt - a.createdAt)

  const doneGoalTasks = state.goalTasks.filter((task) => task.done).length
  const doneToday = completedToday.length + doneGoalTasks
  const totalToday = ownToday.length + state.goalTasks.length

  const chartData = lastSevenDays().map((day, index) => ({
    ...day,
    count: day.key === today ? doneToday : (state.weekHistory[index] ?? 0),
    isToday: day.key === today,
  }))

  const visible: Task[] =
    filter === 'today' ? openToday : filter === 'upcoming' ? upcoming : completedToday

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow={formatDateLong(today)} title="Tasks" />

      <GlassCard glow="ember" pos="right" className="rounded-[26px] p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Done today
            </p>
            <p className="mt-1.5 font-serif text-4xl italic leading-none text-foreground">
              {doneToday}
              <span className="text-xl not-italic text-muted-foreground"> / {totalToday}</span>
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Goal tasks and your own, combined.
            </p>
          </div>
          <WeekChart data={chartData} />
        </div>
      </GlassCard>

      {state.goals.length > 0 ? (
        <section aria-label="Today’s goal tasks" className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-3 px-1">
            <h2 className="text-sm font-semibold text-foreground">Today&apos;s goal tasks</h2>
            <span className="text-xs text-muted-foreground">
              {doneGoalTasks}/{state.goalTasks.length} done
            </span>
          </div>
          {state.goalTasks.length === 0 ? (
            <GlassCard glow="mint" pos="left" className="rounded-[22px] p-4 text-sm text-muted-foreground">
              Today is a rest day for your goals. Your streaks stay safe.
            </GlassCard>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {state.goalTasks.map((task) => (
                <GoalTaskRow key={task.id} task={task} />
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <section aria-label="My tasks" className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between gap-3 px-1">
          <h2 className="text-sm font-semibold text-foreground">My tasks</h2>
          <span className="text-xs text-muted-foreground">{openToday.length} open today</span>
        </div>

        <AddTaskBar />

        <SegmentedControl<TaskFilter>
          label="Filter tasks"
          value={filter}
          onChange={setFilter}
          className="w-full"
          options={[
            { value: 'today', label: `Today · ${openToday.length}` },
            { value: 'upcoming', label: `Upcoming · ${upcoming.length}` },
            { value: 'completed', label: `Done · ${completedToday.length}` },
          ]}
        />

        {visible.length === 0 ? (
          <p className="glass glass-quiet rounded-[22px] px-4 py-6 text-center text-xs leading-relaxed text-muted-foreground">
            {EMPTY_COPY[filter]}
          </p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {visible.map((task) => (
              <TaskRow key={task.id} task={task} mode={filter} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
