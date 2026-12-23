import type { GoalStatus } from './types'

export const GOAL_STATUS_META: Record<
  GoalStatus,
  { label: string; chip: string; dot: string; glow: 'ember' | 'mint'; tone: 'ember' | 'mint' }
> = {
  'on-track': {
    label: 'On Track',
    chip: 'border-accent/35 text-accent',
    dot: 'bg-accent',
    glow: 'mint',
    tone: 'mint',
  },
  behind: {
    label: 'Behind',
    chip: 'border-ember/40 text-ember',
    dot: 'bg-ember',
    glow: 'ember',
    tone: 'ember',
  },
  'due-today': {
    label: 'Due Today',
    chip: 'border-foreground/25 text-foreground',
    dot: 'bg-primary',
    glow: 'ember',
    tone: 'ember',
  },
}
