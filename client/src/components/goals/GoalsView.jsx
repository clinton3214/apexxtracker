import React, { useState } from 'react';
import { Check, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { PageHeader } from '../PageHeader';
import { GlassButton } from '../ui/Glass';
import { formatRelativePast } from '../../lib/dates';
import { GoalCard } from './GoalCard';
import { GoalDetailSheet } from './GoalDetailSheet';
import { NewGoalSheet } from './NewGoalSheet';

export function GoalsView({
  goals,
  history,
  onCreateGoal,
  onUpdateGoal,
  onCheckInGoal,
  onCompleteGoal,
  onRestoreGoal,
  onDeleteGoal
}) {
  const [selectedId, setSelectedId] = useState(null);
  const [newGoalOpen, setNewGoalOpen] = useState(false);

  const selectedGoal = goals.find(g => g.id === selectedId) || history.find(g => g.id === selectedId) || null;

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
        Small steps every day. Slide your progress as you move forward.
      </p>

      <section aria-label="Active goals" className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between gap-3 px-1">
          <h2 className="text-sm font-semibold text-foreground">Active</h2>
          <span className="text-xs text-muted-foreground">
            {goals.length} goal{goals.length === 1 ? '' : 's'} in progress
          </span>
        </div>

        {goals.length === 0 ? (
          <div className="glass glass-ember glow-bottom rounded-[24px] p-5 text-sm leading-relaxed text-muted-foreground">
            No active goals yet. Start with something small you can repeat — tap{' '}
            <span className="font-medium text-foreground">New Goal</span> above.
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {goals.map(goal => (
              <li key={goal.id}>
                <GoalCard
                  goal={goal}
                  onOpen={() => setSelectedId(goal.id)}
                  onCheckIn={onCheckInGoal}
                />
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

        {history.length === 0 ? (
          <p className="glass glass-quiet rounded-[22px] px-4 py-6 text-center text-xs leading-relaxed text-muted-foreground">
            No finished goals in the last 25 days. Complete one and it lands here.
          </p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {history.map(goal => (
              <li
                key={goal.id}
                className="glass glass-mint glow-left flex items-center gap-3 rounded-[20px] px-4 py-3"
              >
                <span className="glass glass-mint glow-bottom inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-accent/30 text-accent">
                  <Check className="size-4" strokeWidth={2.5} aria-hidden />
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedId(goal.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate text-sm font-medium text-foreground">
                    {goal.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {goal.totalDays} days · completed {formatRelativePast(goal.completedOn)}
                  </span>
                </button>
                <GlassButton
                  variant="glass"
                  size="icon-sm"
                  aria-label={`Restore “${goal.title}”`}
                  title="Restore to active"
                  onClick={() => onRestoreGoal(goal.id)}
                >
                  <RotateCcw className="size-3.5" aria-hidden />
                </GlassButton>
                <GlassButton
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete “${goal.title}”`}
                  className="hover:text-destructive"
                  onClick={() => onDeleteGoal(goal.id)}
                >
                  <Trash2 className="size-4" aria-hidden />
                </GlassButton>
              </li>
            ))}
          </ul>
        )}
      </section>

      <GoalDetailSheet
        goal={selectedGoal}
        onOpenChange={open => {
          if (!open) setSelectedId(null);
        }}
        onUpdate={onUpdateGoal}
        onCheckIn={onCheckInGoal}
        onComplete={onCompleteGoal}
        onDelete={async id => {
          await onDeleteGoal(id);
          setSelectedId(null);
        }}
      />
      <NewGoalSheet open={newGoalOpen} onOpenChange={setNewGoalOpen} onCreate={onCreateGoal} />
    </div>
  );
}
