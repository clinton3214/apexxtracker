'use client'

import { useState } from 'react'
import { AmbientBackdrop } from '@/components/ambient-backdrop'
import { AssistantView } from '@/components/assistant/assistant-view'
import { BottomNav } from '@/components/bottom-nav'
import { GoalsView } from '@/components/goals/goals-view'
import { RemindersView } from '@/components/reminders/reminders-view'
import { SettingsView } from '@/components/settings/settings-view'
import { TasksView } from '@/components/tasks/tasks-view'
import { AppProvider } from '@/lib/store'
import type { View } from '@/lib/types'

export function AppShell() {
  const [view, setView] = useState<View>('tasks')

  function handleViewChange(next: View) {
    setView(next)
    window.scrollTo({ top: 0 })
  }

  return (
    <AppProvider>
      <AmbientBackdrop />
      <main className="relative mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 pb-36 pt-7 sm:px-6 sm:pt-10 md:max-w-xl">
        <div key={view} className="page-enter flex flex-1 flex-col">
          {view === 'tasks' ? <TasksView /> : null}
          {view === 'goals' ? <GoalsView /> : null}
          {view === 'reminders' ? <RemindersView /> : null}
          {view === 'settings' ? <SettingsView /> : null}
          {view === 'assistant' ? <AssistantView /> : null}
        </div>
      </main>
      <BottomNav view={view} onView={handleViewChange} />
    </AppProvider>
  )
}
