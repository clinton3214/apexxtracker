export type View = 'goals' | 'tasks' | 'reminders' | 'settings' | 'assistant'

export type Theme = 'dark' | 'light'

export type Priority = 'high' | 'med' | 'low'

export type GoalStatus = 'on-track' | 'behind' | 'due-today'

export interface PlanTask {
  title: string
  minutes: number
}

/** Seven days, Monday first. An empty array is a free (rest) day. */
export type WeekPlan = PlanTask[][]

export interface GoalActivity {
  id: string
  label: string
  date: string
}

export interface Goal {
  id: string
  title: string
  description: string
  totalDays: number
  completedDays: number
  streak: number
  status: GoalStatus
  weeklyPlan: WeekPlan
  createdAt: string
  recentActivity: GoalActivity[]
}

export interface HistoryGoal {
  id: string
  title: string
  totalDays: number
  completedOn: string
}

export interface Task {
  id: string
  title: string
  priority: Priority
  /** Date key, YYYY-MM-DD */
  due: string
  minutes: number
  timeSpent: number
  done: boolean
  completedOn?: string
  createdAt: number
}

export interface GoalTask {
  id: string
  goalId: string
  title: string
  minutes: number
  done: boolean
}

export interface Reminder {
  id: string
  text: string
  /** 24h "HH:MM", optional */
  time?: string
  done: boolean
  completedOn?: string
}

export type ProposalPayload =
  | { kind: 'add-task'; title: string; due: string; priority: Priority; minutes: number }
  | { kind: 'add-reminder'; title: string; time?: string }
  | { kind: 'move-task'; taskId: string; title: string; fromDue: string }

export type ProposalStatus = 'pending' | 'saved' | 'canceled'

export interface ChatProposal {
  id: string
  payload: ProposalPayload
  status: ProposalStatus
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  proposal?: ChatProposal
}

export interface AppState {
  theme: Theme
  notifications: boolean
  goals: Goal[]
  goalTasks: GoalTask[]
  history: HistoryGoal[]
  tasks: Task[]
  reminders: Reminder[]
  /** Completed-count for the six days before today, oldest first. */
  weekHistory: number[]
  chat: ChatMessage[]
}

export interface NewTaskInput {
  title: string
  priority: Priority
  due: string
  minutes: number
}

export interface NewGoalInput {
  title: string
  description: string
  totalDays: number
  weeklyPlan: WeekPlan
}

export interface NewReminderInput {
  text: string
  time?: string
}
