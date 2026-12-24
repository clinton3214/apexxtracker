import React from 'react';
import { Bell, ListTodo, Settings, Sparkles, Target } from 'lucide-react';
import { cn } from '../lib/cn';

const ITEMS = [
  { view: 'goals', label: 'Goals', icon: Target },
  { view: 'tasks', label: 'Tasks', icon: ListTodo },
  { view: 'reminders', label: 'Reminders', icon: Bell },
  { view: 'settings', label: 'Settings', icon: Settings }
];

export function BottomNav({ view, onView, pendingBadge = 0, hidden = false }) {
  const assistantActive = view === 'assistant';

  return (
    <nav
      aria-label="Primary"
      aria-hidden={hidden}
      className={cn(
        'pointer-events-none fixed inset-x-0 bottom-[max(0.9rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-3 transition-all duration-200',
        hidden && 'translate-y-28 opacity-0'
      )}
    >
      <div className={cn('flex items-center gap-2.5', hidden ? 'pointer-events-none' : 'pointer-events-auto')}>
        <div className="glass glass-nav glass-ember glow-bottom flex items-center gap-0.5 rounded-full p-1.5">
          {ITEMS.map(item => {
            const active = view === item.view;
            const Icon = item.icon;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onView(item.view)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex h-[52px] w-[58px] flex-col items-center justify-center gap-1 rounded-full text-[10px] font-medium leading-none transition-all duration-200 active:scale-95',
                  active
                    ? 'bg-foreground/10 text-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_10px_22px_-12px_rgb(var(--glow-ember)/0.7)]'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className={cn('size-[18px]', active && 'text-ember')} strokeWidth={1.8} aria-hidden />
                <span>{item.label}</span>
                {item.view === 'reminders' && pendingBadge > 0 && !active ? (
                  <span
                    aria-hidden
                    className="absolute right-3 top-2 size-1.5 rounded-full bg-primary shadow-[0_0_8px_rgb(var(--glow-ember)/0.9)]"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => onView('assistant')}
          aria-label="Open assistant"
          aria-current={assistantActive ? 'page' : undefined}
          className={cn(
            'glass-primary flex size-[52px] items-center justify-center rounded-full transition-transform duration-200 active:scale-95',
            assistantActive && 'ring-2 ring-primary ring-offset-2 ring-offset-background'
          )}
        >
          <Sparkles className="size-5" aria-hidden />
        </button>
      </div>
    </nav>
  );
}
