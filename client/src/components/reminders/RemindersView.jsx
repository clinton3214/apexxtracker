import React, { useState } from 'react';
import { Check, ChevronDown, Clock, Pencil, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { PageHeader } from '../PageHeader';
import { CheckToggle } from '../ui/CheckToggle';
import { GlassButton, GlassCard, GlassInput } from '../ui/Glass';
import { formatDateLong, formatTime12, todayKey } from '../../lib/dates';
import { cn } from '../../lib/cn';

export function RemindersView({ reminders, onCreate, onUpdate, onDelete }) {
  const [text, setText] = useState('');
  const [time, setTime] = useState('');
  const [completedOpen, setCompletedOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [editTime, setEditTime] = useState('');

  const today = todayKey();
  const pending = reminders
    .filter(r => !r.done)
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  const completed = reminders.filter(r => r.done);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    await onCreate({ text: trimmed, time: time || '' });
    setText('');
    setTime('');
  }

  function startEdit(rem) {
    setEditingId(rem.id);
    setEditText(rem.text);
    setEditTime(rem.time || '');
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editText.trim()) return;
    await onUpdate(editingId, { text: editText.trim(), time: editTime || '' });
    setEditingId(null);
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow={formatDateLong(today)} title="Reminders" />

      <GlassCard glow="ember" pos="bottom" className="rounded-[26px] p-3.5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
          <GlassInput
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Remind me to…"
            aria-label="Reminder text"
            className="h-11"
          />
          <div className="flex items-center gap-2">
            <label className="glass-input inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[11px] text-muted-foreground focus-within:border-primary">
              <Clock className="size-3.5 shrink-0" aria-hidden />
              <input
                type="time"
                value={time}
                onChange={e => setTime(e.target.value)}
                aria-label="Reminder time (optional)"
                className="w-[5.6rem] bg-transparent text-xs font-medium text-foreground focus:outline-none"
              />
            </label>
            <span className="hidden text-[11px] text-muted-foreground sm:inline">
              Lagos time · optional
            </span>
            <GlassButton
              type="submit"
              variant="primary"
              size="sm"
              className="ml-auto"
              disabled={!text.trim()}
            >
              <Plus className="size-4" aria-hidden />
              Add reminder
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      <section aria-label="Pending reminders" className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between gap-3 px-1">
          <h2 className="text-sm font-semibold text-foreground">Pending</h2>
          <span className="text-xs text-muted-foreground">{pending.length} waiting</span>
        </div>

        {pending.length === 0 ? (
          <p className="glass glass-quiet rounded-[22px] px-4 py-6 text-center text-xs leading-relaxed text-muted-foreground">
            Nothing pending. Add a reminder above and it will wait here.
          </p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {pending.map(reminder => (
              <li key={reminder.id} className="glass glass-ember glow-left rounded-[22px] p-3.5">
                {editingId === reminder.id ? (
                  <form onSubmit={handleSaveEdit} className="flex flex-col gap-2.5">
                    <GlassInput
                      value={editText}
                      onChange={e => setEditText(e.target.value)}
                      className="h-10"
                      aria-label="Edit reminder text"
                      required
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="glass-input inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[11px] text-muted-foreground">
                        <Clock className="size-3.5" aria-hidden />
                        <input
                          type="time"
                          value={editTime}
                          onChange={e => setEditTime(e.target.value)}
                          className="w-[5.6rem] bg-transparent text-xs font-medium text-foreground focus:outline-none"
                        />
                      </label>
                      <GlassButton variant="glass" size="sm" onClick={() => setEditingId(null)}>
                        Cancel
                      </GlassButton>
                      <GlassButton type="submit" variant="primary" size="sm">
                        <Save className="size-3.5" aria-hidden />
                        Save
                      </GlassButton>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-start gap-3">
                    <CheckToggle
                      checked={false}
                      onChange={() => onUpdate(reminder.id, { done: true })}
                      label={`Complete reminder “${reminder.text}”`}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-snug text-foreground">{reminder.text}</p>
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <Clock className="size-3" aria-hidden />
                        {reminder.time ? formatTime12(reminder.time) : 'Anytime'}
                      </p>
                    </div>
                    <GlassButton
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit reminder “${reminder.text}”`}
                      onClick={() => startEdit(reminder)}
                    >
                      <Pencil className="size-3.5" aria-hidden />
                    </GlassButton>
                    <GlassButton
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete reminder “${reminder.text}”`}
                      className="hover:text-destructive"
                      onClick={() => onDelete(reminder.id)}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </GlassButton>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Completed reminders" className="flex flex-col gap-2.5">
        <button
          type="button"
          aria-expanded={completedOpen}
          aria-controls="completed-reminders"
          onClick={() => setCompletedOpen(value => !value)}
          className="glass glass-mint glow-left flex w-full items-center justify-between gap-3 rounded-full px-4 py-3 text-left transition-colors duration-200 hover:border-foreground/25 active:scale-[0.99]"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
            Completed
            <span className="glass glass-quiet inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {completed.length}
            </span>
          </span>
          <ChevronDown
            className={cn(
              'size-4 shrink-0 text-muted-foreground transition-transform duration-200',
              completedOpen && 'rotate-180'
            )}
            aria-hidden
          />
        </button>

        {completedOpen ? (
          <div id="completed-reminders">
            {completed.length === 0 ? (
              <p className="glass glass-quiet rounded-[20px] px-4 py-5 text-center text-xs text-muted-foreground">
                Nothing completed yet. Tick a pending reminder and it moves here.
              </p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {completed.map(reminder => (
                  <li key={reminder.id} className="glass glass-quiet rounded-[22px] p-3.5">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                        <Check className="size-3.5" strokeWidth={3} aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium leading-snug text-muted-foreground line-through decoration-muted-foreground/50">
                          {reminder.text}
                        </p>
                        <p className="mt-1.5 text-[11px] text-muted-foreground">
                          {reminder.time ? formatTime12(reminder.time) : 'Anytime'}
                          {reminder.completedOn === today ? ' · done today' : ''}
                        </p>
                      </div>
                      <GlassButton
                        variant="glass"
                        size="icon-sm"
                        aria-label={`Restore reminder “${reminder.text}”`}
                        onClick={() => onUpdate(reminder.id, { done: false })}
                      >
                        <RotateCcw className="size-3.5" aria-hidden />
                      </GlassButton>
                      <GlassButton
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete reminder “${reminder.text}”`}
                        className="hover:text-destructive"
                        onClick={() => onDelete(reminder.id)}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </GlassButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
