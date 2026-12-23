import { cn } from '@/lib/utils'

export interface WeekDatum {
  key: string
  letter: string
  count: number
  isToday: boolean
}

export function WeekChart({ data }: { data: WeekDatum[] }) {
  const max = Math.max(1, ...data.map((day) => day.count))
  const summary = data.map((day) => `${day.key}: ${day.count}`).join(', ')

  return (
    <div
      role="img"
      aria-label={`Tasks completed over the last 7 days — ${summary}`}
      className="flex shrink-0 items-end gap-1.5"
    >
      {data.map((day) => (
        <div key={day.key} className="flex w-4 flex-col items-center gap-1.5" title={`${day.key}: ${day.count} done`}>
          <div className="flex h-14 w-full items-end justify-center">
            <div
              className={cn(
                'w-2 rounded-full transition-[height] duration-500 ease-out',
                day.isToday ? 'bar-ember' : 'bg-foreground/20',
              )}
              style={{ height: `${Math.max(12, Math.round((day.count / max) * 100))}%` }}
            />
          </div>
          <span
            className={cn(
              'text-[10px] font-semibold leading-none',
              day.isToday ? 'text-ember' : 'text-muted-foreground',
            )}
          >
            {day.letter}
          </span>
        </div>
      ))}
    </div>
  )
}
