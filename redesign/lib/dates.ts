export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const WEEKDAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const DAY_MS = 86_400_000

export function dateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  next.setDate(next.getDate() + days)
  return next
}

export function todayKey(): string {
  return dateKey(new Date())
}

export function shiftKey(days: number): string {
  return dateKey(addDays(new Date(), days))
}

/** Whole days from `fromKey` to `toKey` (positive when `toKey` is later). */
export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((parseDateKey(toKey).getTime() - parseDateKey(fromKey).getTime()) / DAY_MS)
}

/** Monday = 0 … Sunday = 6 */
export function weekdayIndex(date: Date = new Date()): number {
  return (date.getDay() + 6) % 7
}

export function formatDateLong(key: string): string {
  return parseDateKey(key).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
}

export function formatDateShort(key: string): string {
  return parseDateKey(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** "Today", "Tomorrow", "Yesterday", "Dec 27" or "3 days ago" */
export function formatRelativeDay(key: string, today = todayKey()): string {
  const diff = daysBetween(today, key)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  if (diff > 1) return formatDateShort(key)
  return `${Math.abs(diff)} days ago`
}

/** "Today", "Yesterday", "5 days ago" */
export function formatRelativePast(key: string, today = todayKey()): string {
  const ago = daysBetween(key, today)
  if (ago <= 0) return 'Today'
  if (ago === 1) return 'Yesterday'
  return `${ago} days ago`
}

export function formatTime12(value?: string): string | undefined {
  if (!value) return undefined
  const [h, m] = value.split(':').map(Number)
  if (Number.isNaN(h)) return undefined
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}:${String(m || 0).padStart(2, '0')} ${suffix}`
}

export function lastSevenDays(): { key: string; letter: string }[] {
  const now = new Date()
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(now, i - 6)
    return { key: dateKey(d), letter: WEEKDAY_SHORT[weekdayIndex(d)].slice(0, 1) }
  })
}
