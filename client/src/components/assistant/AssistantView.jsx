import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Bell,
  Check,
  CheckCircle2,
  ListChecks,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2
} from 'lucide-react';
import { PageHeader } from '../PageHeader';
import { GlassButton, GlassCard } from '../ui/Glass';
import { cn } from '../../lib/cn';

const SUGGESTIONS = [
  { label: "What's left today?", prompt: "What's left for me today?", icon: ListChecks },
  { label: 'Behind goals?', prompt: 'Which goal am I behind on?', icon: Sparkles },
  { label: 'Add a task', prompt: 'Add a high priority task to review my notes tomorrow', icon: Plus },
  { label: 'Set a reminder', prompt: 'Remind me to drink water at 3pm', icon: Bell }
];

export function AssistantView({
  messages,
  sending,
  keyboardOpen = false,
  onSend,
  onResolveProposal,
  onUndo,
  onClearChat
}) {
  const [input, setInput] = useState('');
  const endRef = useRef(null);
  const didMount = useRef(false);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  async function submitText(text) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setInput('');
    await onSend(trimmed);
  }

  return (
    <section
      className="flex flex-1 flex-col"
      style={{
        minHeight: keyboardOpen
          ? 'calc(var(--vvh, 100dvh) - 3.5rem)'
          : 'calc(100dvh - 10rem)'
      }}
    >
      <PageHeader
        eyebrow="Apexx Tracker · Gemini"
        title="Assistant"
        action={
          messages.length > 1 ? (
            <GlassButton
              variant="ghost"
              size="sm"
              onClick={onClearChat}
              aria-label="Clear chat history"
            >
              <Trash2 className="size-3.5" aria-hidden />
              Clear
            </GlassButton>
          ) : null
        }
      />

      <div className="mt-5 flex flex-1 flex-col gap-3">
        {messages.map(message => (
          <ChatBubble
            key={message.id}
            message={message}
            onResolve={onResolveProposal}
            onUndo={onUndo}
          />
        ))}
        {sending ? (
          <div className="flex items-start">
            <div className="glass glass-ember glow-left flex items-center gap-2 rounded-[22px] rounded-bl-md px-4 py-3 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-ember" aria-hidden />
              Thinking…
            </div>
          </div>
        ) : null}
        <div ref={endRef} className={keyboardOpen ? 'scroll-mb-36' : 'scroll-mb-60'} />
      </div>

      <div
        className={cn(
          'sticky z-20 mt-4 flex flex-col gap-2 before:pointer-events-none before:absolute before:-inset-x-4 before:-top-8 before:bottom-0 before:-z-10 before:bg-gradient-to-t before:from-background before:via-background/90 before:to-transparent',
          keyboardOpen
            ? 'bottom-[max(0.5rem,env(safe-area-inset-bottom))] pb-1'
            : 'bottom-[calc(5.9rem+env(safe-area-inset-bottom))]'
        )}
      >
        <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {SUGGESTIONS.map(suggestion => {
            const Icon = suggestion.icon;
            return (
              <GlassButton
                key={suggestion.label}
                variant="glass"
                size="sm"
                className="font-normal"
                disabled={sending}
                onClick={() => submitText(suggestion.prompt)}
              >
                <Icon className="size-3.5 text-ember" aria-hidden />
                <span className="text-xs">{suggestion.label}</span>
              </GlassButton>
            );
          })}
        </div>

        <form
          onSubmit={e => {
            e.preventDefault();
            submitText(input);
          }}
          className="glass glass-ember glow-bottom flex items-center gap-2 rounded-full p-1.5 pl-4"
        >
          <Sparkles className="size-4 shrink-0 text-ember" aria-hidden />
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Ask me anything…"
            aria-label="Message the assistant"
            disabled={sending}
            className="min-w-0 flex-1 bg-transparent py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <GlassButton
            type="submit"
            variant="primary"
            size="icon"
            aria-label="Send message"
            disabled={!input.trim() || sending}
          >
            <ArrowUp className="size-4.5" aria-hidden />
          </GlassButton>
        </form>
      </div>
    </section>
  );
}

function ChatBubble({ message, onResolve, onUndo }) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <p className="glass-primary max-w-[85%] whitespace-pre-wrap rounded-[22px] rounded-br-md px-4 py-2.5 text-sm leading-relaxed">
          {message.text}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="glass glass-ember glow-left max-w-[90%] rounded-[22px] rounded-bl-md px-4 py-3 text-sm leading-relaxed text-foreground">
        <p className="whitespace-pre-wrap">{message.text}</p>
        {message.undoAction ? (
          <div className="mt-2.5 flex items-center">
            {message.undoAction.used ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <CheckCircle2 className="size-3.5 text-accent" aria-hidden />
                Undone
              </span>
            ) : (
              <GlassButton
                variant="glass"
                size="sm"
                onClick={() => onUndo(message.undoAction.id)}
              >
                <RotateCcw className="size-3.5" aria-hidden />
                Undo
              </GlassButton>
            )}
          </div>
        ) : null}
      </div>

      {message.proposal ? (
        <ProposalCard proposal={message.proposal} onResolve={onResolve} />
      ) : null}
    </div>
  );
}

function ProposalCard({ proposal, onResolve }) {
  const { heading, title, details = [], status } = proposal;

  return (
    <GlassCard
      glow={String(heading || '').toLowerCase().includes('delete') ? 'danger' : 'ember'}
      pos="bottom"
      className="w-full max-w-[92%] rounded-[24px] p-4"
    >
      <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-ember">
        <Sparkles className="size-3.5" aria-hidden />
        Preview · {heading}
      </p>
      <p className="mt-2 text-base font-medium leading-snug text-foreground">{title}</p>

      {details.length > 0 ? (
        <dl className="mt-3 flex flex-col gap-1.5 text-xs">
          {details.map((row, idx) => (
            <div key={`${row.label}-${idx}`} className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="text-right font-medium text-foreground">{row.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {status === 'pending' ? (
        <div className="mt-4 flex gap-2">
          <GlassButton
            variant="glass"
            size="sm"
            className="flex-1"
            onClick={() => onResolve(proposal.id, 'cancel')}
          >
            Cancel
          </GlassButton>
          <GlassButton
            variant="primary"
            size="sm"
            className="flex-1"
            onClick={() => onResolve(proposal.id, 'save')}
          >
            <Check className="size-3.5" aria-hidden />
            Confirm
          </GlassButton>
        </div>
      ) : (
        <p
          className={cn(
            'mt-4 flex items-center gap-1.5 text-xs font-medium',
            status === 'saved' ? 'text-accent' : 'text-muted-foreground'
          )}
        >
          {status === 'saved' ? (
            <>
              <CheckCircle2 className="size-4" aria-hidden />
              Confirmed &amp; applied
            </>
          ) : (
            'Canceled — nothing changed'
          )}
        </p>
      )}
    </GlassCard>
  );
}
