import React, { useState } from 'react';
import { PageHeader } from '../PageHeader';
import { GlassCard, SegmentedControl } from '../ui/Glass';
import { formatDateLong, todayKey } from '../../lib/dates';
import { AddTaskBar } from './AddTaskBar';
import { GoalTaskRow } from './GoalTaskRow';
import { TaskRow } from './TaskRow';
import { WeekChart } from './WeekChart';

const PRIORITY_RANK = { high: 0, med: 1, low: 2 };

const EMPTY_COPY = {
  today: 'Nothing left for today. Add a task above or enjoy the quiet.',
  upcoming: 'Nothing upcoming. Tasks dated tomorrow or later land here.',
  completed: 'Nothing completed today yet. Tick a task and it shows up here.'
};

export function TasksView({
  goals,
  goalTasks,
  tasks,
  weekChart,
  onAddTask,
  onToggleTask,
  onUpdateTask,
  onDeleteTask,
  onToggleGoalTask
}) {
  const [filter, setFilter] = useState('today');
  const today = todayKey();

  const ownToday = tasks.filter(task => task.due === today);
  const openToday = ownToday
    .filter(task => !task.done)
    .sort((a, b) => (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1) || (a.createdAt || 0) - (b.createdAt || 0));

  const upcoming = tasks
    .filter(task => !task.done && task.due > today)
    .sort(
      (a, b) =>
        a.due.localeCompare(b.due) ||
        (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1) ||
        (a.createdAt || 0) - (b.createdAt || 0)
    );

  const completedToday = tasks
    .filter(task => task.done && task.completedOn === today)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const doneGoalTasks = goalTasks.filter(task => task.done).length;
  const doneToday = completedToday.length + doneGoalTasks;
  const totalToday = ownToday.length + goalTasks.length;

  const chartData = (weekChart || []).map(day =>
    day.isToday ? { ...day, count: doneToday } : day
  );

  const visible = filter === 'today' ? openToday : filter === 'upcoming' ? upcoming : completedToday;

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

      {goals.length > 0 ? (
        <section aria-label="Today's goal tasks" className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-3 px-1">
            <h2 className="text-sm font-semibold text-foreground">Today&apos;s goal tasks</h2>
            <span className="text-xs text-muted-foreground">
              {doneGoalTasks}/{goalTasks.length} done
            </span>
          </div>
          {goalTasks.length === 0 ? (
            <GlassCard glow="mint" pos="left" className="rounded-[22px] p-4 text-sm text-muted-foreground">
              Today is a rest day for your goals. Your streaks stay safe.
            </GlassCard>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {goalTasks.map(task => (
                <GoalTaskRow key={task.id} task={task} onToggle={onToggleGoalTask} />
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

        <AddTaskBar onAdd={onAddTask} />

        <SegmentedControl
          label="Filter tasks"
          value={filter}
          onChange={setFilter}
          className="w-full"
          options={[
            { value: 'today', label: `Today · ${openToday.length}` },
            { value: 'upcoming', label: `Upcoming · ${upcoming.length}` },
            { value: 'completed', label: `Done · ${completedToday.length}` }
          ]}
        />

        {visible.length === 0 ? (
          <p className="glass glass-quiet rounded-[22px] px-4 py-6 text-center text-xs leading-relaxed text-muted-foreground">
            {EMPTY_COPY[filter]}
          </p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {visible.map(task => (
              <TaskRow
                key={task.id}
                task={task}
                mode={filter}
                onToggle={onToggleTask}
                onUpdate={onUpdateTask}
                onDelete={onDeleteTask}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
