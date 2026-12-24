import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Flame, Pencil, Save, Trash2, X } from 'lucide-react';
import { GlassButton, GlassCard, GlassInput, ProgressBar, Sheet } from '../ui/Glass';
import { WEEKDAY_LONG, WEEKDAY_SHORT, formatRelativePast, weekdayIndex } from '../../lib/dates';
import { GOAL_STATUS_META } from '../../lib/goalMeta';
import { cn } from '../../lib/cn';

export function GoalDetailSheet({ goal, onOpenChange, onUpdate, onCheckIn, onComplete, onDelete }) {
  return (
    <Sheet
      open={Boolean(goal)}
      onOpenChange={onOpenChange}
      eyebrow="Goal details"
      title={goal?.title ?? 'Goal'}
    >
      {goal ? (
        <GoalDetailContent
          key={goal.id}
          goal={goal}
          onUpdate={onUpdate}
          onCheckIn={onCheckIn}
          onComplete={() => onComplete(goal.id)}
          onDelete={() => onDelete(goal.id)}
          onClose={() => onOpenChange(false)}
        />
      ) : null}
    </Sheet>
  );
}

function GoalDetailContent({ goal, onUpdate, onCheckIn, onComplete, onDelete, onClose }) {
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [sliderValue, setSliderValue] = useState(Number(goal.progressPercent) || 0);
  const [savingPct, setSavingPct] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);

  const [editTitle, setEditTitle] = useState(goal.title);
  const [editDesc, setEditDesc] = useState(goal.description || '');
  const [editDays, setEditDays] = useState(String(goal.totalDays));
  const [editPlan, setEditPlan] = useState(() =>
    Array.from({ length: 7 }, (_, i) => (goal.weeklyPlan?.[i] || []).map(item => item.title).join(', '))
  );

  useEffect(() => {
    setSliderValue(Number(goal.progressPercent) || 0);
  }, [goal.progressPercent]);

  const meta = GOAL_STATUS_META[goal.paceStatus || 'on-track'] || GOAL_STATUS_META['on-track'];
  const currentPct = Math.min(100, Math.max(0, Number(goal.progressPercent) || 0));
  const daysLeft = Math.max(0, Number(goal.daysLeft ?? (goal.totalDays - goal.completedDays)) || 0);
  const daysLabel = daysLeft === 0 ? 'Final day' : daysLeft === 1 ? '1 day left' : `${daysLeft} days left`;
  const streakLabel = goal.streak > 0 ? `${goal.streak} day streak` : 'No streak yet';
  const todayIdx = weekdayIndex();
  const sliderChanged = sliderValue !== currentPct;
  const nextPct = Math.min(
    100,
    Number(goal.nextProgressPercent ?? Math.round((Math.min(goal.totalDays, goal.completedDays + 1) / Math.max(1, goal.totalDays)) * 100)) || 0
  );
  const stepPct = Math.max(0, nextPct - currentPct);

  async function handleSaveSlider() {
    setSavingPct(true);
    try {
      await onUpdate(goal.id, { progressPercent: sliderValue });
    } finally {
      setSavingPct(false);
    }
  }

  async function handleCheckIn() {
    if (!onCheckIn || checkingIn) return;
    setCheckingIn(true);
    try {
      await onCheckIn(goal.id, Boolean(goal.checkedInToday));
    } finally {
      setCheckingIn(false);
    }
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editTitle.trim()) return;
    const weeklyPlan = editPlan.map(line =>
      line
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
        .map(title => ({ title }))
    );
    await onUpdate(goal.id, {
      title: editTitle.trim(),
      description: editDesc.trim(),
      totalDays: Math.max(1, Number.parseInt(editDays, 10) || goal.totalDays),
      weeklyPlan
    });
    setEditing(false);
  }

  return (
    <div className="flex flex-col gap-5 pb-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border bg-foreground/[0.04] px-2.5 py-1 text-[11px] font-medium',
              meta.chip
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

        <GlassButton
          variant="glass"
          size="sm"
          onClick={() => setEditing(v => !v)}
        >
          <Pencil className="size-3.5" aria-hidden />
          {editing ? 'Cancel edit' : 'Edit'}
        </GlassButton>
      </div>

      {!editing ? (
        <>
          {goal.description ? (
            <p className="text-sm leading-relaxed text-muted-foreground">{goal.description}</p>
          ) : null}

          {/* Progress Slider Card (replaces minutes completely) */}
          <GlassCard glow={meta.glow} pos="right" className="rounded-[24px] p-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
                How far you&apos;ve gone
              </p>
              <p className="font-serif text-3xl italic leading-none text-foreground tabular-nums">
                {sliderValue}%
              </p>
            </div>

            <ProgressBar className="mt-3" value={sliderValue} tone={meta.tone} label={`${goal.title} progress`} />

            <div className="mt-4 flex flex-col gap-2">
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={sliderValue}
                onChange={e => setSliderValue(Number(e.target.value))}
                aria-label="Adjust goal progress percentage"
                className="apexx-slider"
              />
              <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>0%</span>
                <span>
                  {Math.round((sliderValue / 100) * goal.totalDays)} of {goal.totalDays} days · {daysLabel}
                </span>
                <span>100%</span>
              </div>
            </div>

            {sliderChanged ? (
              <div className="mt-3 flex gap-2">
                <GlassButton
                  variant="glass"
                  size="sm"
                  className="flex-1"
                  onClick={() => setSliderValue(currentPct)}
                >
                  Reset
                </GlassButton>
                <GlassButton
                  variant="primary"
                  size="sm"
                  className="flex-1"
                  disabled={savingPct}
                  onClick={handleSaveSlider}
                >
                  <Save className="size-3.5" aria-hidden />
                  {savingPct ? 'Saving…' : `Save ${sliderValue}%`}
                </GlassButton>
              </div>
            ) : goal.status !== 'completed' && onCheckIn && (goal.checkedInToday || currentPct < 100) ? (
              <div className="mt-4 flex flex-col gap-1.5 border-t border-foreground/10 pt-3">
                <GlassButton
                  variant={goal.checkedInToday ? 'mint' : 'primary'}
                  className="w-full"
                  disabled={checkingIn}
                  onClick={handleCheckIn}
                >
                  <Check className="size-4" strokeWidth={2.5} aria-hidden />
                  {checkingIn
                    ? 'Updating…'
                    : goal.checkedInToday
                      ? 'Marked for today · Tap to undo'
                      : `Mark goal for the day${stepPct > 0 ? ` (${currentPct}% → ${nextPct}%)` : ''}`}
                </GlassButton>
                <p className="text-center text-[11px] text-muted-foreground">
                  {goal.checkedInToday
                    ? 'Today is logged. Slider moved forward automatically.'
                    : `Adds 1 day of ${goal.totalDays} and moves the slider forward automatically.`}
                </p>
              </div>
            ) : null}
          </GlassCard>

          <section aria-label="This week's plan" className="flex flex-col gap-2">
            <h3 className="px-1 text-sm font-semibold text-foreground">This week&apos;s plan</h3>
            <ul className="flex flex-col gap-1.5">
              {WEEKDAY_LONG.map((dayName, index) => {
                const plan = goal.weeklyPlan?.[index] || [];
                const isToday = index === todayIdx;
                return (
                  <li
                    key={dayName}
                    className={cn(
                      'flex items-start gap-3 rounded-2xl px-3 py-2.5',
                      isToday && 'glass glass-ember glow-left'
                    )}
                  >
                    <span
                      className={cn(
                        'w-9 shrink-0 pt-0.5 text-[11px] font-semibold uppercase tracking-wider',
                        isToday ? 'text-ember' : 'text-muted-foreground'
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
                          {plan.map((item, idx) => (
                            <p key={`${item.title}-${idx}`} className="text-sm leading-snug text-foreground">
                              {item.title}
                            </p>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm italic text-muted-foreground">Free day — streak stays safe</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {goal.recentActivity?.length > 0 ? (
            <section aria-label="Recent activity" className="flex flex-col gap-2">
              <h3 className="px-1 text-sm font-semibold text-foreground">Recent activity</h3>
              <ul className="flex flex-col gap-2">
                {goal.recentActivity.slice(0, 8).map(item => {
                  const missed = String(item.label || '').toLowerCase().startsWith('missed');
                  return (
                    <li key={item.id} className="flex items-center gap-3 px-1 text-sm">
                      <span
                        className={cn(
                          'glass glow-bottom inline-flex size-7 shrink-0 items-center justify-center rounded-full border',
                          missed
                            ? 'glass-danger border-destructive/30 text-destructive'
                            : 'glass-mint border-accent/30 text-accent'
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
                  );
                })}
              </ul>
            </section>
          ) : null}

          <div className="flex flex-col gap-2.5">
            {goal.status !== 'completed' ? (
              <GlassButton
                variant="mint"
                className="w-full"
                onClick={() => {
                  onComplete();
                  onClose();
                }}
              >
                <CheckCircle2 className="size-4" aria-hidden />
                Mark goal completed
              </GlassButton>
            ) : null}

            {confirming ? (
              <div role="alert" className="glass glass-danger glow-bottom flex flex-col gap-3 rounded-[22px] p-4">
                <p className="text-sm leading-relaxed text-foreground">
                  Delete &ldquo;{goal.title}&rdquo;? Today&apos;s goal tasks for it will be removed too.
                </p>
                <div className="flex gap-2">
                  <GlassButton variant="glass" className="flex-1" onClick={() => setConfirming(false)}>
                    Keep it
                  </GlassButton>
                  <GlassButton
                    variant="glass"
                    className="flex-1 border-destructive/60 bg-destructive text-background hover:border-destructive"
                    onClick={() => {
                      onDelete();
                      onClose();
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
        </>
      ) : (
        <form onSubmit={handleSaveEdit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-goal-title" className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Goal name
            </label>
            <GlassInput
              id="edit-goal-title"
              value={editTitle}
              maxLength={80}
              onChange={e => setEditTitle(e.target.value)}
              className="h-11"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-goal-desc" className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Description
            </label>
            <GlassInput
              id="edit-goal-desc"
              value={editDesc}
              maxLength={240}
              onChange={e => setEditDesc(e.target.value)}
              placeholder="Optional note about this goal"
              className="h-11"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-goal-days" className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Total length (days)
            </label>
            <GlassInput
              id="edit-goal-days"
              type="number"
              min={1}
              max={730}
              value={editDays}
              onChange={e => setEditDays(e.target.value)}
              className="h-11"
            />
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Weekly plan (comma-separate multiple tasks, blank = free day)
            </p>
            {WEEKDAY_LONG.map((dayName, idx) => (
              <div key={dayName} className="flex items-center gap-2.5">
                <span className="w-10 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {WEEKDAY_SHORT[idx]}
                </span>
                <GlassInput
                  value={editPlan[idx]}
                  onChange={e =>
                    setEditPlan(prev => prev.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                  placeholder="Free day"
                  className="h-10"
                />
              </div>
            ))}
          </div>

          <div className="sticky bottom-0 -mx-5 flex gap-2 border-t border-foreground/10 bg-[var(--sheet-bg)] px-5 pb-1 pt-3 backdrop-blur-xl sm:-mx-6 sm:px-6">
            <GlassButton variant="glass" className="flex-1" onClick={() => setEditing(false)}>
              Cancel
            </GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1">
              <Save className="size-4" aria-hidden />
              Save changes
            </GlassButton>
          </div>
        </form>
      )}
    </div>
  );
}
