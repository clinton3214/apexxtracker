import { addDays, dateKey, weekdayIndex } from './dates'
import type { AppState, Goal, GoalTask, HistoryGoal, Reminder, Task } from './types'

export function createInitialState(): AppState {
  const now = new Date()
  const today = dateKey(now)
  const day = (offset: number) => dateKey(addDays(now, offset))
  const todayIdx = weekdayIndex(now)

  const goals: Goal[] = [
    {
      id: 'g1',
      title: 'Morning Mobility',
      description: 'Ten minutes of stretching and mobility before the day properly starts.',
      totalDays: 30,
      completedDays: 12,
      streak: 9,
      status: 'on-track',
      createdAt: day(-12),
      weeklyPlan: [
        [{ title: '10 min hip openers', minutes: 10 }],
        [{ title: 'Spine flow + stretch', minutes: 10 }],
        [{ title: '10 min hip openers', minutes: 10 }],
        [],
        [{ title: 'Shoulder mobility', minutes: 10 }],
        [{ title: '20 min walk + stretch', minutes: 20 }],
        [],
      ],
      recentActivity: [
        { id: 'a1', label: 'Mobility flow completed', date: day(-1) },
        { id: 'a2', label: '9-day streak reached', date: day(-2) },
        { id: 'a3', label: 'Rest day · streak kept', date: day(-4) },
      ],
    },
    {
      id: 'g2',
      title: 'Deep Work Sprint',
      description: 'Two focused blocks every weekday with notifications off and the door shut.',
      totalDays: 21,
      completedDays: 8,
      streak: 3,
      status: 'behind',
      createdAt: day(-8),
      weeklyPlan: [
        [{ title: '90 min focus block', minutes: 90 }],
        [{ title: '90 min focus block', minutes: 90 }],
        [{ title: '90 min focus block', minutes: 90 }],
        [{ title: '90 min focus block', minutes: 90 }],
        [{ title: '90 min focus block', minutes: 90 }],
        [],
        [],
      ],
      recentActivity: [
        { id: 'a4', label: 'Focus block completed', date: day(-2) },
        { id: 'a5', label: 'Missed a focus block', date: day(-1) },
      ],
    },
    {
      id: 'g3',
      title: 'No-Sugar Reset',
      description: 'Two weeks without added sugar to reset cravings and steady the afternoons.',
      totalDays: 14,
      completedDays: 13,
      streak: 12,
      status: 'due-today',
      createdAt: day(-13),
      weeklyPlan: Array.from({ length: 7 }, () => [{ title: 'Log a sugar-free day', minutes: 5 }]),
      recentActivity: [
        { id: 'a6', label: 'Sugar-free day logged', date: day(-1) },
        { id: 'a7', label: '12-day streak reached', date: day(-1) },
      ],
    },
  ]

  const goalTasks: GoalTask[] = goals.flatMap((goal) =>
    (goal.weeklyPlan[todayIdx] ?? []).map((task, index) => ({
      id: `gt-${goal.id}-${index}`,
      goalId: goal.id,
      title: task.title,
      minutes: task.minutes,
      done: false,
    })),
  )

  const history: HistoryGoal[] = [
    { id: 'h1', title: 'Hydration Habit', totalDays: 7, completedOn: day(-5) },
    { id: 'h2', title: '5AM Club', totalDays: 14, completedOn: day(-16) },
    { id: 'h3', title: 'Digital Sunset', totalDays: 10, completedOn: day(-23) },
    { id: 'h4', title: 'Clean Desk Month', totalDays: 30, completedOn: day(-29) },
  ]

  const tasks: Task[] = [
    {
      id: 't1',
      title: 'Pay electricity bill',
      priority: 'high',
      due: today,
      minutes: 10,
      timeSpent: 0,
      done: false,
      createdAt: 1,
    },
    {
      id: 't2',
      title: 'Reply to Priya about the trip',
      priority: 'med',
      due: today,
      minutes: 10,
      timeSpent: 0,
      done: false,
      createdAt: 2,
    },
    {
      id: 't3',
      title: 'Book dentist appointment',
      priority: 'low',
      due: today,
      minutes: 15,
      timeSpent: 0,
      done: false,
      createdAt: 3,
    },
    {
      id: 't4',
      title: 'Pick up dry cleaning',
      priority: 'low',
      due: today,
      minutes: 20,
      timeSpent: 15,
      done: true,
      completedOn: today,
      createdAt: 4,
    },
    {
      id: 't5',
      title: 'Send rent receipt',
      priority: 'med',
      due: today,
      minutes: 5,
      timeSpent: 5,
      done: true,
      completedOn: today,
      createdAt: 5,
    },
    {
      id: 'u1',
      title: 'Renew gym membership',
      priority: 'med',
      due: day(1),
      minutes: 15,
      timeSpent: 0,
      done: false,
      createdAt: 6,
    },
    {
      id: 'u2',
      title: 'Return library books',
      priority: 'low',
      due: day(1),
      minutes: 15,
      timeSpent: 0,
      done: false,
      createdAt: 7,
    },
    {
      id: 'u3',
      title: 'Draft Q1 budget',
      priority: 'high',
      due: day(3),
      minutes: 45,
      timeSpent: 0,
      done: false,
      createdAt: 8,
    },
  ]

  const reminders: Reminder[] = [
    { id: 'r1', text: 'Take vitamin D', time: '09:00', done: false },
    { id: 'r2', text: 'Call Mom', time: '19:30', done: false },
    { id: 'r3', text: 'Stretch before bed', done: false },
    { id: 'r4', text: 'Submit timesheet', time: '17:00', done: true, completedOn: today },
    { id: 'r5', text: 'Drink 2L of water', time: '14:00', done: true, completedOn: today },
  ]

  return {
    theme: 'dark',
    notifications: true,
    goals,
    goalTasks,
    history,
    tasks,
    reminders,
    weekHistory: [5, 7, 4, 6, 8, 5],
    chat: [
      {
        id: 'm-welcome',
        role: 'assistant',
        text: "Hi, I'm your Apexx assistant. Ask me to add a task, set a reminder, or move something to today — I'll show a preview before anything changes.",
      },
    ],
  }
}
