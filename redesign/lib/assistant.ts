import { addDays, dateKey, formatTime12, todayKey } from './dates'
import type { AppState, Priority, ProposalPayload } from './types'

export interface AssistantResponse {
  reply: string
  payload?: ProposalPayload
}

const HINT =
  'I can add tasks, set reminders, or move an upcoming task to today. Try “Add a task to call the bank tomorrow”.'

function tidy(text: string): string {
  const cleaned = text
    .replace(/\s+/g, ' ')
    .replace(/^(?:to)\s+/i, '')
    .replace(/[.,!?\s]+$/, '')
    .trim()
  return cleaned ? cleaned[0].toUpperCase() + cleaned.slice(1) : ''
}

function parsePriority(body: string): { priority: Priority; rest: string } {
  const high = body.match(/\b(?:high(?:est)? priority|urgent|asap)\b/i)
  if (high) return { priority: 'high', rest: body.replace(high[0], ' ') }
  const low = body.match(/\b(?:low(?:est)? priority|whenever)\b/i)
  if (low) return { priority: 'low', rest: body.replace(low[0], ' ') }
  const med = body.match(/\b(?:med(?:ium)? priority)\b/i)
  if (med) return { priority: 'med', rest: body.replace(med[0], ' ') }
  return { priority: 'med', rest: body }
}

function extractTime(body: string): { time?: string; rest: string } {
  const match = body.match(/\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b\.?$/i)
  if (!match) return { rest: body }
  let hour = Number(match[1])
  const minute = Number(match[2] ?? 0)
  const meridiem = match[3]?.toLowerCase()
  if (meridiem === 'pm' && hour < 12) hour += 12
  if (meridiem === 'am' && hour === 12) hour = 0
  if (hour > 23 || minute > 59) return { rest: body }
  return {
    time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    rest: body.slice(0, match.index).trim(),
  }
}

function summarizeToday(state: AppState): string {
  const today = todayKey()
  const rank: Record<Priority, number> = { high: 0, med: 1, low: 2 }
  const ownToday = state.tasks.filter((task) => task.due === today)
  const open = ownToday
    .filter((task) => !task.done)
    .sort((a, b) => rank[a.priority] - rank[b.priority] || a.createdAt - b.createdAt)
  const doneOwn = ownToday.length - open.length
  const goalOpen = state.goalTasks.filter((task) => !task.done).length
  const goalDone = state.goalTasks.length - goalOpen
  const pending = state.reminders.filter((reminder) => !reminder.done)
  const nextReminder = pending
    .filter((reminder) => reminder.time)
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''))[0]

  const goalPart =
    state.goalTasks.length === 0
      ? 'no goal tasks are scheduled for today'
      : goalOpen === 0
        ? `all ${goalDone} goal tasks are done`
        : `${goalOpen} goal task${goalOpen === 1 ? '' : 's'} still open`
  const ownPart =
    ownToday.length === 0
      ? 'nothing of your own is due today'
      : `${doneOwn} of ${ownToday.length} own tasks done`

  let reply = `Here's your day: ${goalPart}, and ${ownPart}.`
  if (open.length > 0) {
    const next = open[0]
    reply += ` Next up: “${next.title}”${next.priority === 'high' ? ' — high priority' : ''}.`
  } else {
    reply += ' Nothing else is waiting on your own list.'
  }
  reply +=
    pending.length === 0
      ? ' No pending reminders.'
      : ` ${pending.length} reminder${pending.length === 1 ? '' : 's'} pending${nextReminder ? `, next at ${formatTime12(nextReminder.time)}` : ''}.`
  return reply
}

export function respondToMessage(raw: string, state: AppState): AssistantResponse {
  const text = raw.trim()
  if (!text) return { reply: HINT }
  const lower = text.toLowerCase()

  if (/\b(what('s| is| do i have)?|show|give|tell)\b.*\b(plate|today|my day|summary)\b/.test(lower)) {
    return { reply: summarizeToday(state) }
  }

  const move = text.match(/^(?:move|pull)\s+(.+?)\s+(?:to|into)\s+today[.!]?$/i)
  if (move) {
    const rawQuery = move[1].trim()
    const query = rawQuery
      .replace(/^(?:the|my|a)\s+/i, '')
      .replace(/\s+task$/i, '')
      .trim()
      .toLowerCase()
    const today = todayKey()
    const target = query
      ? state.tasks.find(
          (task) =>
            !task.done &&
            task.due > today &&
            (task.title.toLowerCase().includes(query) || query.includes(task.title.toLowerCase())),
        )
      : undefined
    if (!target) {
      return {
        reply: `I couldn't find an upcoming task matching “${rawQuery}”. Check the Upcoming list on the Tasks screen.`,
      }
    }
    return {
      reply: `I found “${target.title}” in Upcoming. Move it to today?`,
      payload: { kind: 'move-task', taskId: target.id, title: target.title, fromDue: target.due },
    }
  }

  const remind = text.match(/^remind me\s+(?:to\s+)?(.+)$/i)
  if (remind) {
    const { time, rest } = extractTime(remind[1])
    const title = tidy(rest)
    if (!title) return { reply: 'Sure — what should I remind you about?' }
    return {
      reply: `I'll set a reminder${time ? ` for ${formatTime12(time)}` : ''}. Save it below and it lands on your Reminders list.`,
      payload: { kind: 'add-reminder', title, time },
    }
  }

  const task = text.match(/^(?:add|create|new)\b.*?\btask\b(?:\s*(?:[:\-–]|to|for)\s*|\s+)(.+)$/i)
  if (task) {
    let body = task[1].trim()
    let due = todayKey()
    if (/\btomorrow\b/i.test(body)) {
      due = dateKey(addDays(new Date(), 1))
      body = body.replace(/\s*\btomorrow\b/i, ' ')
    } else if (/\btoday\b/i.test(body)) {
      body = body.replace(/\s*\btoday\b/i, ' ')
    }
    const { priority, rest } = parsePriority(body)
    body = rest
    let minutes = 20
    const minMatch = body.match(/\b(?:for\s+)?(\d{1,3})\s*(?:min|mins|minutes)\b/i)
    if (minMatch) {
      minutes = Math.min(480, Math.max(5, Number(minMatch[1])))
      body = body.replace(minMatch[0], ' ')
    }
    const title = tidy(body)
    if (!title) return { reply: HINT }
    const when = due === todayKey() ? 'today' : 'tomorrow'
    return {
      reply: `I'll add that to your tasks for ${when}. Save it below and it shows up right away.`,
      payload: { kind: 'add-task', title, due, priority, minutes },
    }
  }

  return { reply: HINT }
}
