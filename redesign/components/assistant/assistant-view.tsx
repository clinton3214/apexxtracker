'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Bell, Check, CheckCircle2, ListChecks, Plus, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { GlassButton, GlassCard } from '@/components/ui/glass'
import { formatRelativeDay, formatTime12 } from '@/lib/dates'
import { useApp } from '@/lib/store'
import type { ChatMessage, ChatProposal } from '@/lib/types'
import { cn } from '@/lib/utils'

const SUGGESTIONS = [
  { label: "What's on my plate?", prompt: "What's on my plate today?", icon: ListChecks },
  { label: 'Add a task', prompt: 'Add a task to call the bank tomorrow', icon: Plus },
  { label: 'Set a reminder', prompt: 'Remind me to drink water at 3pm', icon: Bell },
  { label: 'Pull to today', prompt: 'Move the gym membership task to today', icon: ArrowUp },
]

export function AssistantView() {
  const { state, dispatch } = useApp()
  const [input, setInput] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  const didMount = useRef(false)

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true
      return
    }
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [state.chat.length])

  function send(text: string) {
    const trimmed = text.trim()
    if (!trimmed) return
    dispatch({ type: 'SEND_CHAT', text: trimmed })
    setInput('')
  }

  return (
    <section className="flex min-h-[calc(100dvh-10rem)] flex-1 flex-col">
      <PageHeader eyebrow="Apexx Tracker" title="Assistant" />

      <div className="mt-5 flex flex-1 flex-col gap-3">
        {state.chat.map((message) => (
          <ChatBubble
            key={message.id}
            message={message}
            onResolve={(proposalId, decision) =>
              dispatch({ type: 'RESOLVE_PROPOSAL', proposalId, decision })
            }
          />
        ))}
        <div ref={endRef} className="scroll-mb-60" />
      </div>

      <div className="sticky bottom-[calc(5.9rem+env(safe-area-inset-bottom))] z-20 mt-5 flex flex-col gap-2.5 before:pointer-events-none before:absolute before:-inset-x-4 before:-top-10 before:bottom-0 before:-z-10 before:bg-gradient-to-t before:from-background before:via-background/90 before:to-transparent">
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((suggestion) => {
            const Icon = suggestion.icon
            return (
              <GlassButton
                key={suggestion.label}
                variant="glass"
                size="sm"
                className="font-normal"
                onClick={() => send(suggestion.prompt)}
              >
                <Icon className="size-3.5 text-ember" aria-hidden />
                <span className="text-xs">{suggestion.label}</span>
              </GlassButton>
            )
          })}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            send(input)
          }}
          className="glass glass-ember glow-bottom flex items-center gap-2 rounded-full p-1.5 pl-4"
        >
          <Sparkles className="size-4 shrink-0 text-ember" aria-hidden />
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
              ) {
                event.preventDefault()
              }
            }}
            placeholder="Ask me anything…"
            aria-label="Message the assistant"
            className="min-w-0 flex-1 bg-transparent py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <GlassButton
            type="submit"
            variant="primary"
            size="icon"
            aria-label="Send message"
            disabled={!input.trim()}
          >
            <ArrowUp className="size-4.5" aria-hidden />
          </GlassButton>
        </form>
      </div>
    </section>
  )
}

function ChatBubble({
  message,
  onResolve,
}: {
  message: ChatMessage
  onResolve: (proposalId: string, decision: 'save' | 'cancel') => void
}) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <p className="glass-primary max-w-[85%] rounded-[22px] rounded-br-md px-4 py-2.5 text-sm leading-relaxed">
          {message.text}
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <p className="glass glass-ember glow-left max-w-[90%] rounded-[22px] rounded-bl-md px-4 py-3 text-sm leading-relaxed text-foreground">
        {message.text}
      </p>
      {message.proposal ? <ProposalCard proposal={message.proposal} onResolve={onResolve} /> : null}
    </div>
  )
}

function ProposalCard({
  proposal,
  onResolve,
}: {
  proposal: ChatProposal
  onResolve: (proposalId: string, decision: 'save' | 'cancel') => void
}) {
  const { payload, status } = proposal
  const heading =
    payload.kind === 'add-task'
      ? 'New task'
      : payload.kind === 'add-reminder'
        ? 'New reminder'
        : 'Move to today'
  const Icon = payload.kind === 'add-task' ? Plus : payload.kind === 'add-reminder' ? Bell : ArrowUp

  const rows: { label: string; value: string }[] = []
  if (payload.kind === 'add-task') {
    rows.push({ label: 'Due', value: formatRelativeDay(payload.due) })
    rows.push({
      label: 'Priority',
      value: payload.priority === 'high' ? 'High' : payload.priority === 'med' ? 'Medium' : 'Low',
    })
    rows.push({ label: 'Estimate', value: `${payload.minutes} min` })
  } else if (payload.kind === 'add-reminder') {
    rows.push({ label: 'Time', value: payload.time ? (formatTime12(payload.time) ?? payload.time) : 'Anytime' })
  } else {
    rows.push({ label: 'From', value: formatRelativeDay(payload.fromDue) })
    rows.push({ label: 'To', value: 'Today' })
  }

  return (
    <GlassCard glow="ember" pos="bottom" className="w-full max-w-[92%] rounded-[24px] p-4">
      <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-ember">
        <Icon className="size-3.5" aria-hidden />
        Preview · {heading}
      </p>
      <p className="mt-2 text-base font-medium leading-snug text-foreground">{payload.title}</p>

      <dl className="mt-3 flex flex-col gap-1.5 text-xs">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="font-medium text-foreground">{row.value}</dd>
          </div>
        ))}
      </dl>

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
            Save
          </GlassButton>
        </div>
      ) : (
        <p
          className={cn(
            'mt-4 flex items-center gap-1.5 text-xs font-medium',
            status === 'saved' ? 'text-accent' : 'text-muted-foreground',
          )}
        >
          {status === 'saved' ? (
            <>
              <CheckCircle2 className="size-4" aria-hidden />
              Saved to your tracker
            </>
          ) : (
            'Dismissed — nothing changed'
          )}
        </p>
      )}
    </GlassCard>
  )
}
