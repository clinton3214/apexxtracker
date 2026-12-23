'use client'

import { Bell, Moon, Sun } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { GlassCard, SegmentedControl, Toggle } from '@/components/ui/glass'
import { useApp } from '@/lib/store'
import type { Theme } from '@/lib/types'

export function SettingsView() {
  const { state, dispatch } = useApp()

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="Apexx Tracker" title="Settings" />

      <section aria-label="Notifications" className="flex flex-col gap-2.5">
        <h2 className="px-1 text-sm font-semibold text-foreground">Notifications</h2>
        <GlassCard glow="ember" pos="left" className="flex items-center justify-between gap-4 rounded-[24px] p-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="glass glass-quiet inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ember">
              <Bell className="size-[18px]" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">Phone notifications</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {state.notifications
                  ? 'On — reminders and goal nudges will ping this device.'
                  : 'Off — reminders only show up inside the app.'}
              </p>
            </div>
          </div>
          <Toggle
            checked={state.notifications}
            onChange={(enabled) => dispatch({ type: 'SET_NOTIFICATIONS', enabled })}
            label="Phone notifications"
          />
        </GlassCard>
      </section>

      <section aria-label="Appearance" className="flex flex-col gap-2.5">
        <h2 className="px-1 text-sm font-semibold text-foreground">Appearance</h2>
        <GlassCard glow="mint" pos="right" className="flex flex-col gap-4 rounded-[24px] p-4">
          <div>
            <p className="text-sm font-medium text-foreground">Light or dark mode</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Dark charcoal is the default. Light keeps the same glass surfaces on warm paper.
            </p>
          </div>
          <SegmentedControl<Theme>
            label="Color mode"
            value={state.theme}
            onChange={(theme) => dispatch({ type: 'SET_THEME', theme })}
            className="w-full"
            options={[
              { value: 'dark', label: 'Dark', icon: <Moon className="size-3.5" aria-hidden /> },
              { value: 'light', label: 'Light', icon: <Sun className="size-3.5" aria-hidden /> },
            ]}
          />
        </GlassCard>
      </section>

      <p className="mt-4 text-center text-[11px] text-muted-foreground">
        Apexx Tracker · UI demo with sample data
      </p>
    </div>
  )
}
