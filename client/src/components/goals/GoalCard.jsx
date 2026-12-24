import React, { useState } from 'react';
import { Check, Flame } from 'lucide-react';
import { ProgressBar } from '../ui/Glass';
import { GOAL_STATUS_META } from '../../lib/goalMeta';
import { cn } from '../../lib/cn';

export function GoalCard({ goal, onOpen, onCheckIn }) {
  const [busy, setBusy] = useState(false);
  const statusKey = goal.paceStatus || 'on-track';
  const meta = GOAL_STATUS_META[statusKey] || GOAL_STATUS_META['on-track'];
  const pct = Math.min(100, Math.max(0, Number(goal.progressPercent) || 0));
  const daysLeft = Math.max(0, Number(goal.daysLeft ?? (goal.totalDays - goal.completedDays)) || 0);
  const daysLabel = daysLeft === 0 ? 'Final day' : daysLeft === 1 ? '1 day left' : `${daysLeft} days left`;
  const streakLabel = goal.streak > 0 ? `${goal.streak} day streak` : 'No streak yet';
  const stepPct = Math.max(0, Number(goal.dailyStepPercent ?? Math.round(100 / Math.max(1, goal.totalDays))) || 0);
  const canCheckIn = goal.status !== 'completed' && (goal.checkedInToday || pct < 100);

  async function handleCheckInClick(e) {
    e.stopPropagation();
    if (!onCheckIn || busy) return;
    setBusy(true);
    try {
      await onCheckIn(goal.id, Boolean(goal.checkedInToday));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      className={cn(
        'glass group relative rounded-[26px] p-5 transition-colors duration-200 focus-within:border-foreground/25',
        meta.glow === 'mint' ? 'glass-mint glow-left' : 'glass-ember glow-left'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold leading-tight text-foreground">{goal.title}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {goal.completedDays} of {goal.totalDays} days · {pct}% done
          </p>
        </div>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-foreground/[0.04] px-2.5 py-1 text-[11px] font-medium',
            meta.chip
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

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <span>{daysLabel}</span>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border border-foreground/10 px-2 py-0.5 font-medium',
              goal.streak > 0 ? 'text-foreground/90' : 'text-muted-foreground'
            )}
          >
            <Flame
              className={cn(
                'size-3.5',
                goal.streak > 0 ? (meta.glow === 'mint' ? 'text-accent' : 'text-ember') : 'text-muted-foreground'
              )}
              aria-hidden
            />
            {streakLabel}
          </span>
        </div>

        {canCheckIn && onCheckIn ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleCheckInClick}
            aria-label={
              goal.checkedInToday
                ? `Unmark “${goal.title}” for today`
                : `Mark “${goal.title}” for the day (+${stepPct}%)`
            }
            className={cn(
              'relative z-10 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium transition-all duration-200 active:scale-[0.96] disabled:opacity-50',
              goal.checkedInToday
                ? 'glass-mint border-accent/35 bg-accent/15 text-accent hover:brightness-110'
                : 'glass-primary hover:brightness-110'
            )}
          >
            <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
            {goal.checkedInToday
              ? 'Marked today'
              : `Mark today${stepPct > 0 ? ` (+${stepPct}%)` : ''}`}
          </button>
        ) : null}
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
  );
}
