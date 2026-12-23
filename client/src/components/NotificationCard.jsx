import React from 'react';
import { Bell, Check, Clock, Target, X } from 'lucide-react';
import { GlassButton, GlassCard } from './ui/Glass';

/**
 * Stylish in-app notification card using the exact Apexx glass theme.
 * Shown alongside native Browser Notifications whenever alerts fire.
 */
export function NotificationCard({ item, onDismiss, onAction, onOpen }) {
  if (!item) return null;

  const isGoal = item.kind === 'goal';
  const Icon = isGoal ? Target : item.kind === 'reminder' ? Bell : Clock;
  const glow = item.tone === 'mint' ? 'mint' : 'ember';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[max(0.9rem,env(safe-area-inset-top))] z-[60] flex justify-center px-3 sm:px-4"
    >
      <GlassCard
        glow={glow}
        pos="left"
        className="toast-enter pointer-events-auto w-full max-w-md rounded-[26px] p-4 shadow-[0_28px_60px_-20px_rgba(0,0,0,0.65)]"
      >
        <div className="flex items-start gap-3">
          <span
            className={`glass glow-bottom mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full border ${
              glow === 'mint'
                ? 'glass-mint border-accent/35 text-accent'
                : 'glass-ember border-primary/35 text-ember'
            }`}
          >
            <Icon className="size-4.5" aria-hidden />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-ember">
                {item.eyebrow || 'Apexx Reminder'}
              </p>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={onDismiss}
                className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition hover:bg-foreground/10 hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </div>

            <p className="mt-1 font-serif text-xl italic leading-tight text-foreground">
              {item.title}
            </p>
            {item.body ? (
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.body}</p>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {item.actionLabel && onAction ? (
                <GlassButton
                  variant="primary"
                  size="sm"
                  onClick={() => onAction(item)}
                >
                  <Check className="size-3.5" aria-hidden />
                  {item.actionLabel}
                </GlassButton>
              ) : null}
              {item.openLabel && onOpen ? (
                <GlassButton variant="glass" size="sm" onClick={() => onOpen(item)}>
                  {item.openLabel}
                </GlassButton>
              ) : null}
              <GlassButton variant="ghost" size="sm" onClick={onDismiss}>
                Dismiss
              </GlassButton>
            </div>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
