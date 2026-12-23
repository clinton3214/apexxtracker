import React, { useState } from 'react';
import { ArrowUp, Pencil, RotateCcw, Save, Trash2 } from 'lucide-react';
import { CheckToggle } from '../ui/CheckToggle';
import { Chip, GlassButton, GlassInput } from '../ui/Glass';
import { formatRelativeDay, todayKey } from '../../lib/dates';
import { cn } from '../../lib/cn';

const PRIORITY_META = {
  high: { label: 'High', tone: 'text-ember', dot: 'bg-ember' },
  med: { label: 'Medium', tone: 'text-muted-foreground', dot: 'bg-foreground/50' },
  low: { label: 'Low', tone: 'text-accent', dot: 'bg-accent' }
};

export function TaskRow({ task, mode, onToggle, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(task.title);
  const [editPriority, setEditPriority] = useState(task.priority || 'med');
  const [editDue, setEditDue] = useState(task.due || todayKey());

  const meta = PRIORITY_META[task.priority] || PRIORITY_META.med;

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editTitle.trim()) return;
    await onUpdate(task.id, {
      title: editTitle.trim(),
      priority: editPriority,
      due: editDue
    });
    setEditing(false);
  }

  return (
    <li className={cn('glass rounded-[22px] p-3.5', task.done ? 'glass-quiet' : 'glass-ember glow-left')}>
      <div className="flex items-start gap-3">
        <CheckToggle
          checked={task.done}
          onChange={() => onToggle(task)}
          label={task.done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`}
          className="mt-0.5"
        />

        <div className="min-w-0 flex-1">
          {!editing ? (
            <>
              <p
                className={cn(
                  'text-sm font-medium leading-snug text-foreground',
                  task.done && 'text-muted-foreground line-through decoration-muted-foreground/60'
                )}
              >
                {task.title}
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11px] text-muted-foreground">
                <span className={cn('inline-flex items-center gap-1 font-medium', meta.tone)}>
                  <span aria-hidden className={cn('size-1.5 rounded-full', meta.dot)} />
                  {meta.label}
                </span>
                {mode === 'upcoming' ? (
                  <>
                    <span aria-hidden className="h-3 w-px bg-foreground/15" />
                    <span className="rounded-full border border-foreground/12 px-2 py-0.5 text-foreground/85">
                      {formatRelativeDay(task.due)}
                    </span>
                  </>
                ) : null}
                {mode === 'completed' ? (
                  <>
                    <span aria-hidden className="h-3 w-px bg-foreground/15" />
                    <span>Done today</span>
                  </>
                ) : null}
              </div>

              {mode === 'upcoming' ? (
                <GlassButton
                  variant="glass"
                  size="sm"
                  className="mt-2.5"
                  onClick={() => onUpdate(task.id, { due: todayKey() })}
                  aria-label={`Pull “${task.title}” to today`}
                >
                  <ArrowUp className="size-3.5" aria-hidden />
                  Pull to Today
                </GlassButton>
              ) : null}
            </>
          ) : (
            <form onSubmit={handleSaveEdit} className="flex flex-col gap-2.5">
              <GlassInput
                value={editTitle}
                onChange={e => setEditTitle(e.target.value)}
                className="h-9"
                aria-label="Edit task title"
                required
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {['high', 'med', 'low'].map(p => (
                  <Chip
                    key={p}
                    selected={editPriority === p}
                    onClick={() => setEditPriority(p)}
                  >
                    {p === 'high' ? 'High' : p === 'med' ? 'Med' : 'Low'}
                  </Chip>
                ))}
                <input
                  type="date"
                  value={editDue}
                  onChange={e => setEditDue(e.target.value)}
                  className="glass-input h-8 rounded-full px-3 text-[11px]"
                  aria-label="Edit due date"
                />
              </div>
              <div className="flex gap-2">
                <GlassButton variant="glass" size="sm" onClick={() => setEditing(false)}>
                  Cancel
                </GlassButton>
                <GlassButton type="submit" variant="primary" size="sm">
                  <Save className="size-3.5" aria-hidden />
                  Save
                </GlassButton>
              </div>
            </form>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-center gap-1">
          {mode === 'completed' ? (
            <GlassButton
              variant="glass"
              size="icon-sm"
              onClick={() => onToggle(task)}
              aria-label={`Restore “${task.title}” to today`}
            >
              <RotateCcw className="size-3.5" aria-hidden />
            </GlassButton>
          ) : (
            <GlassButton
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                setEditTitle(task.title);
                setEditPriority(task.priority || 'med');
                setEditDue(task.due || todayKey());
                setEditing(v => !v);
              }}
              aria-label={`Edit “${task.title}”`}
            >
              <Pencil className="size-3.5" aria-hidden />
            </GlassButton>
          )}
          <GlassButton
            variant="ghost"
            size="icon-sm"
            onClick={() => onDelete(task.id)}
            aria-label={`Delete “${task.title}”`}
            className="hover:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden />
          </GlassButton>
        </div>
      </div>
    </li>
  );
}
