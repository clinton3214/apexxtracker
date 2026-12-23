import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import * as api from './api';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { AssistantView } from './components/assistant/AssistantView';
import { BottomNav } from './components/BottomNav';
import { GoalsView } from './components/goals/GoalsView';
import { LockScreen } from './components/LockScreen';
import { NotificationCard } from './components/NotificationCard';
import { RemindersView } from './components/reminders/RemindersView';
import { SettingsView } from './components/settings/SettingsView';
import { TasksView } from './components/tasks/TasksView';
import { formatTime12, nowTimeHHMM, todayKey } from './lib/dates';

function getNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

function getFiredSet() {
  try {
    const raw = localStorage.getItem('apexx_fired_notifications');
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveFiredKey(key) {
  try {
    const set = getFiredSet();
    set.add(key);
    const trimmed = [...set].slice(-100);
    localStorage.setItem('apexx_fired_notifications', JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [authState, setAuthState] = useState({ checking: true, configured: true, authenticated: false });
  const [view, setView] = useState('tasks');
  const [loadingData, setLoadingData] = useState(false);

  const [goals, setGoals] = useState([]);
  const [history, setHistory] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [goalTasks, setGoalTasks] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [settings, setSettings] = useState({ theme: 'dark', notifications: false });
  const [weekChart, setWeekChart] = useState([]);
  const [chat, setChat] = useState([]);
  const [sendingChat, setSendingChat] = useState(false);

  const [permissionState, setPermissionState] = useState(getNotificationPermission);
  const [activeNotification, setActiveNotification] = useState(null);
  const toastTimerRef = useRef(null);

  // Sync theme class with settings.theme
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme !== 'light');
  }, [settings.theme]);

  const showInAppNotification = useCallback((item, autoHideMs = 12000) => {
    setActiveNotification(item);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    if (autoHideMs > 0) {
      toastTimerRef.current = setTimeout(() => {
        setActiveNotification(null);
      }, autoHideMs);
    }
  }, []);

  const triggerBrowserAndInApp = useCallback(
    (item) => {
      showInAppNotification(item);
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(item.title, {
            body: item.body || item.eyebrow || 'Apexx Tracker',
            icon: '/icon-192.png'
          });
        } catch {
          // ignore if blocked in mobile webview
        }
      }
    },
    [showInAppNotification]
  );

  const refreshData = useCallback(async () => {
    const data = await api.fetchBootstrap();
    setGoals(data.goals || []);
    setHistory(data.history || []);
    setTasks(data.tasks || []);
    setGoalTasks(data.goalTasks || []);
    setReminders(data.reminders || []);
    setSettings(data.settings || { theme: 'dark', notifications: false });
    setWeekChart(data.weekChart || []);
    setChat(data.chat || []);
  }, []);

  // Check authentication on initial mount
  useEffect(() => {
    let mounted = true;
    api
      .checkAuthStatus()
      .then(async status => {
        if (!mounted) return;
        setAuthState({
          checking: false,
          configured: status.configured,
          authenticated: status.authenticated
        });
        if (status.authenticated) {
          setLoadingData(true);
          try {
            await refreshData();
          } catch (err) {
            if (err.status === 401) {
              setAuthState(prev => ({ ...prev, authenticated: false }));
            }
          } finally {
            if (mounted) setLoadingData(false);
          }
        }
      })
      .catch(() => {
        if (mounted) {
          setAuthState({ checking: false, configured: true, authenticated: false });
        }
      });
    return () => {
      mounted = false;
    };
  }, [refreshData]);

  // Browser notification scheduler (Africa/Lagos time — zero Telegram)
  useEffect(() => {
    if (!authState.authenticated || !settings.notifications) return;

    function checkDueReminders() {
      const today = todayKey();
      const nowHHMM = nowTimeHHMM();
      const fired = getFiredSet();

      reminders.forEach(rem => {
        if (rem.done || !rem.time) return;
        if (rem.time !== nowHHMM) return;
        const key = `${rem.id}_${today}_${nowHHMM}`;
        if (fired.has(key)) return;
        saveFiredKey(key);
        triggerBrowserAndInApp({
          id: key,
          kind: 'reminder',
          reminderId: rem.id,
          tone: 'ember',
          eyebrow: `Reminder · ${formatTime12(rem.time)}`,
          title: rem.text,
          body: 'Scheduled for right now (Lagos time).',
          actionLabel: 'Mark done',
          openLabel: 'Open reminders'
        });
      });
    }

    checkDueReminders();
    const interval = setInterval(checkDueReminders, 30000);
    return () => clearInterval(interval);
  }, [authState.authenticated, settings.notifications, reminders, triggerBrowserAndInApp]);

  function handleViewChange(next) {
    setView(next);
    window.scrollTo({ top: 0 });
  }

  async function handleUnlock(passcode) {
    await api.loginWithPasscode(passcode);
    setAuthState(prev => ({ ...prev, authenticated: true }));
    setLoadingData(true);
    try {
      await refreshData();
    } finally {
      setLoadingData(false);
    }
  }

  async function handleLogout() {
    await api.logout();
    setAuthState(prev => ({ ...prev, authenticated: false }));
    setGoals([]);
    setHistory([]);
    setTasks([]);
    setGoalTasks([]);
    setReminders([]);
    setChat([]);
  }

  async function runSafely(fn) {
    try {
      return await fn();
    } catch (err) {
      if (err.status === 401) {
        setAuthState(prev => ({ ...prev, authenticated: false }));
        return null;
      }
      showInAppNotification({
        id: `err_${Date.now()}`,
        kind: 'reminder',
        tone: 'ember',
        eyebrow: 'Something went wrong',
        title: err.message || 'Could not save that change'
      }, 6000);
      return null;
    }
  }

  // --- GOALS ---
  const handleCreateGoal = input =>
    runSafely(async () => {
      await api.createGoal(input);
      await refreshData();
    });

  const handleUpdateGoal = (id, updates) =>
    runSafely(async () => {
      await api.updateGoal(id, updates);
      await refreshData();
    });

  const handleCompleteGoal = id =>
    runSafely(async () => {
      await api.updateGoal(id, { status: 'completed' });
      await refreshData();
    });

  const handleRestoreGoal = id =>
    runSafely(async () => {
      await api.restoreGoal(id);
      await refreshData();
    });

  const handleDeleteGoal = id =>
    runSafely(async () => {
      await api.deleteGoal(id);
      await refreshData();
    });

  // --- GOAL TASKS ---
  const handleToggleGoalTask = id =>
    runSafely(async () => {
      await api.toggleGoalTask(id);
      await refreshData();
    });

  // --- TASKS ---
  const handleAddTask = input =>
    runSafely(async () => {
      await api.createTask(input);
      await refreshData();
    });

  const handleToggleTask = task =>
    runSafely(async () => {
      await api.updateTask(task.id, { done: !task.done });
      await refreshData();
    });

  const handleUpdateTask = (id, updates) =>
    runSafely(async () => {
      await api.updateTask(id, updates);
      await refreshData();
    });

  const handleDeleteTask = id =>
    runSafely(async () => {
      await api.deleteTask(id);
      await refreshData();
    });

  // --- REMINDERS ---
  const handleCreateReminder = input =>
    runSafely(async () => {
      await api.createReminder(input);
      await refreshData();
    });

  const handleUpdateReminder = (id, updates) =>
    runSafely(async () => {
      await api.updateReminder(id, updates);
      await refreshData();
    });

  const handleDeleteReminder = id =>
    runSafely(async () => {
      await api.deleteReminder(id);
      await refreshData();
    });

  // --- SETTINGS ---
  const handleUpdateSettings = async updates => {
    if (updates.notifications === true && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          const result = await Notification.requestPermission();
          setPermissionState(result);
        } catch {
          // ignore
        }
      } else {
        setPermissionState(Notification.permission);
      }
    }

    await runSafely(async () => {
      const updated = await api.updateSettings(updates);
      setSettings(updated);
    });
  };

  function handleTestNotification() {
    const behindGoal = goals.find(g => g.paceStatus === 'behind');
    triggerBrowserAndInApp({
      id: `test_${Date.now()}`,
      kind: behindGoal ? 'goal' : 'reminder',
      tone: 'mint',
      eyebrow: 'Notification Preview · Lagos',
      title: behindGoal ? `Check in on “${behindGoal.title}”` : 'Your reminders look like this',
      body: behindGoal
        ? `Currently at ${behindGoal.progressPercent}% with ${behindGoal.daysLeft} days left.`
        : 'Glass card notifications match your theme in both dark and light mode.',
      openLabel: behindGoal ? 'View goals' : 'Open reminders'
    });
  }

  // --- ASSISTANT ---
  async function handleSendChat(message) {
    setSendingChat(true);
    const optimisticId = `tmp_${Date.now()}`;
    setChat(prev => [...prev, { id: optimisticId, role: 'user', text: message }]);
    try {
      const res = await api.sendAssistantMessage(message);
      setChat(prev => [
        ...prev.filter(m => m.id !== optimisticId),
        res.userMessage,
        res.assistantMessage
      ]);
      if (res.changed) await refreshData();
    } catch (err) {
      if (err.status === 401) {
        setAuthState(prev => ({ ...prev, authenticated: false }));
        return;
      }
      setChat(prev => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: err.message || 'Could not reach the assistant right now. The rest of your app still works.'
        }
      ]);
    } finally {
      setSendingChat(false);
    }
  }

  const handleResolveProposal = (proposalId, decision) =>
    runSafely(async () => {
      await api.resolveProposal(proposalId, decision);
      await refreshData();
    });

  const handleUndoAction = undoId =>
    runSafely(async () => {
      await api.undoAssistantAction(undoId);
      await refreshData();
    });

  const handleClearChat = () =>
    runSafely(async () => {
      const messages = await api.clearAssistantChat();
      setChat(messages || []);
    });

  // Loading & auth gates
  if (authState.checking) {
    return (
      <main className="relative flex min-h-dvh items-center justify-center">
        <AmbientBackdrop />
        <Loader2 className="size-6 animate-spin text-ember" aria-label="Loading" />
      </main>
    );
  }

  if (!authState.authenticated) {
    return <LockScreen configured={authState.configured} onUnlock={handleUnlock} />;
  }

  if (loadingData) {
    return (
      <main className="relative flex min-h-dvh flex-col items-center justify-center gap-3">
        <AmbientBackdrop />
        <Loader2 className="size-6 animate-spin text-ember" aria-hidden />
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Loading Apexx…</p>
      </main>
    );
  }

  const pendingRemindersCount = reminders.filter(r => !r.done).length;

  return (
    <>
      <AmbientBackdrop />

      <NotificationCard
        item={activeNotification}
        onDismiss={() => setActiveNotification(null)}
        onAction={async item => {
          if (item.reminderId) {
            await handleUpdateReminder(item.reminderId, { done: true });
          }
          setActiveNotification(null);
        }}
        onOpen={item => {
          if (item.kind === 'goal') handleViewChange('goals');
          else handleViewChange('reminders');
          setActiveNotification(null);
        }}
      />

      <main className="relative mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 pb-36 pt-7 sm:px-6 sm:pt-10 md:max-w-xl">
        <div key={view} className="page-enter flex flex-1 flex-col">
          {view === 'tasks' ? (
            <TasksView
              goals={goals}
              goalTasks={goalTasks}
              tasks={tasks}
              weekChart={weekChart}
              onAddTask={handleAddTask}
              onToggleTask={handleToggleTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onToggleGoalTask={handleToggleGoalTask}
            />
          ) : null}

          {view === 'goals' ? (
            <GoalsView
              goals={goals}
              history={history}
              onCreateGoal={handleCreateGoal}
              onUpdateGoal={handleUpdateGoal}
              onCompleteGoal={handleCompleteGoal}
              onRestoreGoal={handleRestoreGoal}
              onDeleteGoal={handleDeleteGoal}
            />
          ) : null}

          {view === 'reminders' ? (
            <RemindersView
              reminders={reminders}
              onCreate={handleCreateReminder}
              onUpdate={handleUpdateReminder}
              onDelete={handleDeleteReminder}
            />
          ) : null}

          {view === 'settings' ? (
            <SettingsView
              settings={settings}
              permissionState={permissionState}
              onUpdateSettings={handleUpdateSettings}
              onTestNotification={handleTestNotification}
              onLogout={handleLogout}
            />
          ) : null}

          {view === 'assistant' ? (
            <AssistantView
              messages={chat}
              sending={sendingChat}
              onSend={handleSendChat}
              onResolveProposal={handleResolveProposal}
              onUndo={handleUndoAction}
              onClearChat={handleClearChat}
            />
          ) : null}
        </div>
      </main>

      <BottomNav view={view} onView={handleViewChange} pendingBadge={pendingRemindersCount} />
    </>
  );
}
