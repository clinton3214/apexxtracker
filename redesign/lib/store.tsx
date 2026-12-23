'use client'

import * as React from 'react'
import { respondToMessage } from './assistant'
import { formatDateShort, formatTime12, shiftKey, todayKey, weekdayIndex } from './dates'
import { uid } from './id'
import { createInitialState } from './sample-data'
import type {
  AppState,
  Goal,
  NewGoalInput,
  NewReminderInput,
  NewTaskInput,
  ProposalPayload,
  Reminder,
  Task,
  Theme,
} from './types'

export type AppAction =
  | { type: 'SET_THEME'; theme: Theme }
  | { type: 'SET_NOTIFICATIONS'; enabled: boolean }
  | { type: 'ADD_TASK'; input: NewTaskInput }
  | { type: 'TOGGLE_TASK'; id: string }
  | { type: 'DELETE_TASK'; id: string }
  | { type: 'MOVE_TASK_TO_TODAY'; id: string }
  | { type: 'SET_TIME_SPENT'; id: string; minutes: number }
  | { type: 'TOGGLE_GOAL_TASK'; id: string }
  | { type: 'DELETE_GOAL'; id: string }
  | { type: 'ADD_GOAL'; input: NewGoalInput }
  | { type: 'ADD_REMINDER'; input: NewReminderInput }
  | { type: 'TOGGLE_REMINDER'; id: string }
  | { type: 'DELETE_REMINDER'; id: string }
  | { type: 'SEND_CHAT'; text: string }
  | { type: 'RESOLVE_PROPOSAL'; proposalId: string; decision: 'save' | 'cancel' }

function clampMinutes(value: number, min = 5, max = 480): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

function makeTask(input: NewTaskInput): Task {
  return {
    id: uid('t'),
    title: input.title.trim(),
    priority: input.priority,
    due: input.due,
    minutes: clampMinutes(input.minutes),
    timeSpent: 0,
    done: false,
    createdAt: Date.now(),
  }
}

function makeReminder(input: NewReminderInput): Reminder {
  return {
    id: uid('r'),
    text: input.text.trim(),
    time: input.time ? input.time : undefined,
    done: false,
  }
}

function applyPayload(state: AppState, payload: ProposalPayload): { state: AppState; confirmation: string } {
  const today = todayKey()

  if (payload.kind === 'add-task') {
    const task = makeTask({
      title: payload.title,
      priority: payload.priority,
      due: payload.due,
      minutes: payload.minutes,
    })
    const when =
      payload.due === today
        ? 'for today'
        : payload.due === shiftKey(1)
          ? 'for tomorrow'
          : `for ${formatDateShort(payload.due)}`
    return {
      state: { ...state, tasks: [...state.tasks, task] },
      confirmation: `Added “${payload.title}” ${when}. It's on your Tasks screen now.`,
    }
  }

  if (payload.kind === 'add-reminder') {
    const reminder = makeReminder({ text: payload.title, time: payload.time })
    return {
      state: { ...state, reminders: [reminder, ...state.reminders] },
      confirmation: `Reminder set: “${payload.title}”${payload.time ? ` at ${formatTime12(payload.time)}` : ''}.`,
    }
  }

  const exists = state.tasks.some((task) => task.id === payload.taskId && !task.done)
  if (!exists) {
    return {
      state,
      confirmation: `“${payload.title}” is no longer in Upcoming, so I left everything as it was.`,
    }
  }
  return {
    state: {
      ...state,
      tasks: state.tasks.map((task) => (task.id === payload.taskId ? { ...task, due: today } : task)),
    },
    confirmation: `Moved “${payload.title}” to Today.`,
  }
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_THEME':
      return { ...state, theme: action.theme }

    case 'SET_NOTIFICATIONS':
      return { ...state, notifications: action.enabled }

    case 'ADD_TASK': {
      if (!action.input.title.trim()) return state
      return { ...state, tasks: [...state.tasks, makeTask(action.input)] }
    }

    case 'TOGGLE_TASK': {
      const today = todayKey()
      return {
        ...state,
        tasks: state.tasks.map((task) => {
          if (task.id !== action.id) return task
          if (task.done) return { ...task, done: false, completedOn: undefined }
          return {
            ...task,
            done: true,
            completedOn: today,
            timeSpent: task.timeSpent > 0 ? task.timeSpent : task.minutes,
          }
        }),
      }
    }

    case 'DELETE_TASK':
      return { ...state, tasks: state.tasks.filter((task) => task.id !== action.id) }

    case 'MOVE_TASK_TO_TODAY':
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.id ? { ...task, due: todayKey() } : task,
        ),
      }

    case 'SET_TIME_SPENT':
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.id
            ? { ...task, timeSpent: Math.min(1440, Math.max(0, Math.round(action.minutes))) }
            : task,
        ),
      }

    case 'TOGGLE_GOAL_TASK':
      return {
        ...state,
        goalTasks: state.goalTasks.map((task) =>
          task.id === action.id ? { ...task, done: !task.done } : task,
        ),
      }

    case 'DELETE_GOAL':
      return {
        ...state,
        goals: state.goals.filter((goal) => goal.id !== action.id),
        goalTasks: state.goalTasks.filter((task) => task.goalId !== action.id),
      }

    case 'ADD_GOAL': {
      const today = todayKey()
      const goal: Goal = {
        id: uid('g'),
        title: action.input.title.trim(),
        description: action.input.description,
        totalDays: Math.max(1, Math.round(action.input.totalDays)),
        completedDays: 0,
        streak: 0,
        status: action.input.totalDays <= 1 ? 'due-today' : 'on-track',
        weeklyPlan: action.input.weeklyPlan,
        createdAt: today,
        recentActivity: [{ id: uid('a'), label: 'Goal created', date: today }],
      }
      const todaysTasks = (goal.weeklyPlan[weekdayIndex()] ?? []).map((planTask) => ({
        id: uid('gt'),
        goalId: goal.id,
        title: planTask.title,
        minutes: planTask.minutes,
        done: false,
      }))
      return {
        ...state,
        goals: [goal, ...state.goals],
        goalTasks: [...todaysTasks, ...state.goalTasks],
      }
    }

    case 'ADD_REMINDER': {
      if (!action.input.text.trim()) return state
      return { ...state, reminders: [makeReminder(action.input), ...state.reminders] }
    }

    case 'TOGGLE_REMINDER':
      return {
        ...state,
        reminders: state.reminders.map((reminder) =>
          reminder.id === action.id
            ? {
                ...reminder,
                done: !reminder.done,
                completedOn: reminder.done ? undefined : todayKey(),
              }
            : reminder,
        ),
      }

    case 'DELETE_REMINDER':
      return { ...state, reminders: state.reminders.filter((reminder) => reminder.id !== action.id) }

    case 'SEND_CHAT': {
      const text = action.text.trim()
      if (!text) return state
      const response = respondToMessage(text, state)
      return {
        ...state,
        chat: [
          ...state.chat,
          { id: uid('m'), role: 'user', text },
          {
            id: uid('m'),
            role: 'assistant',
            text: response.reply,
            proposal: response.payload
              ? { id: uid('p'), payload: response.payload, status: 'pending' }
              : undefined,
          },
        ],
      }
    }

    case 'RESOLVE_PROPOSAL': {
      const message = state.chat.find((item) => item.proposal?.id === action.proposalId)
      const proposal = message?.proposal
      if (!message || !proposal || proposal.status !== 'pending') return state

      if (action.decision === 'cancel') {
        const chat = state.chat.map((item) =>
          item.id === message.id ? { ...item, proposal: { ...proposal, status: 'canceled' as const } } : item,
        )
        return {
          ...state,
          chat: [...chat, { id: uid('m'), role: 'assistant', text: 'No problem — I left everything as it was.' }],
        }
      }

      const { state: applied, confirmation } = applyPayload(state, proposal.payload)
      return {
        ...applied,
        chat: [
          ...applied.chat.map((item) =>
            item.id === message.id ? { ...item, proposal: { ...proposal, status: 'saved' as const } } : item,
          ),
          { id: uid('m'), role: 'assistant', text: confirmation },
        ],
      }
    }

    default:
      return state
  }
}

interface AppContextValue {
  state: AppState
  dispatch: React.Dispatch<AppAction>
}

const AppContext = React.createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = React.useReducer(appReducer, null, () => createInitialState())

  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark')
  }, [state.theme])

  const value = React.useMemo(() => ({ state, dispatch }), [state])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = React.useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
