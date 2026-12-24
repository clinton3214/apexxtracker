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
import { useMobileViewport } from './lib/useViewport';
import {
  getExistingPushSubscription,
  isPushSupported,
  subscribeBrowserToPush,
  unsubscribeBrowserFromPush
} from './lib/webPush';

const HOURLY_INTERVAL_MS = 60 * 60 * 1000; // 1 hour
const LOCK_MODE_KEY = 'apexx_lock_mode';
const LAST_HIDDEN_KEY = 'apexx_last_hidden_at';
const LAST_HOURLY_ALERT_KEY = 'apexx_last_hourly_alert';

const LOCK_DELAY_MS = {
  immediately: 0,
  '1min': 60 * 1000,
  '5min': 5 * 60 * 1000,
  never: Infinity
};

function getStoredLockMode() {
  try {
    const val = localStorage.getItem(LOCK_MODE_KEY);
    if (val && val in LOCK_DELAY_MS) return val;
  } catch {
    // ignore
  }
  return 'immediately';
}

function getLastHourlyAlert() {
  try {
    const n = Number(localStorage.getItem(LAST_HOURLY_ALERT_KEY) || 0);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

function formatSentTime(ts) {
  if (!ts) return '';
  try {
    return new Intl.DateTimeFormat('en-NG', {
      timeZone: 'Africa/Lagos',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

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
    localStorage.setItem('apexx_fired_notifications', JSON.stringify([...set].slice(-120)));
  } catch {
    // ignore storage errors
  }
}

async function sendSystemNotification(title, body, tag = 'apexx-alert') {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const options = {
    body,
    icon: '/icon-192.png',
    badge: '/favicon.png',
    tag,
    renotify: true,
    data: { url: '/' }
  };

  // Prefer Service Worker showNotification (required on Android Chrome & iOS PWAs)
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    } catch {
      // fall through to window Notification fallback
    }
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

export default function App() {
  const { keyboardOpen } = useMobileViewport();

  const [authState, setAuthState] = useState({ checking: true, configured: true, authenticated: false });
  const [view, setView] = useState('tasks');
  const [loadingData, setLoadingData] = useState(false);

  const [goals, setGoals] = useState([]);
  const [history, setHistory] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [goalTasks, setGoalTasks] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [settings, setSettings] = useState(() => ({
    theme: 'dark',
    notifications: false,
    lockMode: getStoredLockMode()
  }));
  const [weekChart, setWeekChart] = useState([]);
  const [chat, setChat] = useState([]);
  const [sendingChat, setSendingChat] = useState(false);

  const [permissionState, setPermissionState] = useState(getNotificationPermission);
  const [pushState, setPushState] = useState({
    configured: false,
    publicKey: '',
    subscribed: false,
    deviceCount: 0,
    lastSentAt: null,
    supported: isPushSupported()
  });
  const [activeNotification, setActiveNotification] = useState(null);
  const [lastSentTs, setLastSentTs] = useState(getLastHourlyAlert);
  const toastTimerRef = useRef(null);
  const lockModeRef = useRef(settings.lockMode || 'immediately');
  const authRef = useRef(false);

  useEffect(() => {
    lockModeRef.current = settings.lockMode || 'immediately';
    try {
      localStorage.setItem(LOCK_MODE_KEY, lockModeRef.current);
    } catch {
      // ignore
    }
  }, [settings.lockMode]);

  useEffect(() => {
    authRef.current = authState.authenticated;
  }, [authState.authenticated]);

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
    async (item) => {
      showInAppNotification(item);
      await sendSystemNotification(item.title, item.body || item.eyebrow || 'Apexx Tracker', item.id || 'apexx');
    },
    [showInAppNotification]
  );

  const buildHourlyDigest = useCallback(() => {
    const today = todayKey();
    const openTasks = tasks.filter(t => !t.done && t.due === today);
    const openGoalTasks = goalTasks.filter(gt => !gt.done);
    const pendingRems = reminders.filter(r => !r.done);
    const behindGoals = goals.filter(g => g.paceStatus === 'behind');

    const totalOpen = openTasks.length + openGoalTasks.length + pendingRems.length;
    if (totalOpen === 0 && behindGoals.length === 0) return null;

    const parts = [];
    if (openTasks.length > 0) parts.push(`${openTasks.length} task${openTasks.length === 1 ? '' : 's'}`);
    if (openGoalTasks.length > 0) parts.push(`${openGoalTasks.length} goal task${openGoalTasks.length === 1 ? '' : 's'}`);
    if (pendingRems.length > 0) parts.push(`${pendingRems.length} reminder${pendingRems.length === 1 ? '' : 's'}`);

    const title =
      pendingRems.length > 0 && openTasks.length === 0
        ? pendingRems[0].text
        : `Hourly check-in: ${parts.join(', ')} left`;

    const bodyLines = [];
    if (openTasks.length > 0) bodyLines.push(`Next task: “${openTasks[0].title}”.`);
    if (behindGoals.length > 0) bodyLines.push(`Behind on: ${behindGoals.map(g => g.title).join(', ')}.`);
    if (bodyLines.length === 0 && pendingRems.length > 0) {
      bodyLines.push(`${pendingRems.length} pending reminder${pendingRems.length === 1 ? '' : 's'} waiting.`);
    }

    return {
      id: `hourly_${today}_${nowTimeHHMM()}`,
      kind: behindGoals.length > 0 && openTasks.length === 0 ? 'goal' : 'reminder',
      tone: behindGoals.length > 0 ? 'ember' : 'mint',
      eyebrow: `Hourly Check-In · ${formatTime12(nowTimeHHMM())}`,
      title,
      body: bodyLines.join(' '),
      openLabel: openTasks.length > 0 ? 'Open tasks' : 'Open reminders',
      targetView: openTasks.length > 0 ? 'tasks' : 'reminders'
    };
  }, [tasks, goalTasks, reminders, goals]);

  const forceLock = useCallback(async (clearServer = true) => {
    setAuthState(prev => ({ ...prev, authenticated: false }));
    setGoals([]);
    setHistory([]);
    setTasks([]);
    setGoalTasks([]);
    setReminders([]);
    setChat([]);
    setActiveNotification(null);
    if (clearServer) {
      api.logout().catch(() => {});
    }
  }, []);

  const syncPushStatus = useCallback(async (notificationsEnabled) => {
    try {
      const status = await api.fetchPushStatus();
      const existingSub = await getExistingPushSubscription();
      let isSubscribed = Boolean(existingSub);

      // Re-sync existing browser subscription to server if notifications are ON
      if (notificationsEnabled && status.configured && status.publicKey && !existingSub && Notification.permission === 'granted' && isPushSupported()) {
        try {
          const freshSub = await subscribeBrowserToPush(status.publicKey);
          await api.subscribePushDevice(freshSub);
          isSubscribed = true;
        } catch {
          // ignore silent background sync failure
        }
      } else if (existingSub && notificationsEnabled) {
        try {
          await api.subscribePushDevice(existingSub.toJSON ? existingSub.toJSON() : existingSub);
        } catch {
          // ignore
        }
      }

      setPushState({
        configured: Boolean(status.configured),
        publicKey: status.publicKey || '',
        subscribed: isSubscribed,
        deviceCount: Number(status.deviceCount) || 0,
        lastSentAt: status.lastSentAt || null,
        supported: isPushSupported()
      });
    } catch {
      // ignore if push status endpoint fails transiently
    }
  }, []);

  const refreshData = useCallback(async () => {
    const data = await api.fetchBootstrap();
    setGoals(data.goals || []);
    setHistory(data.history || []);
    setTasks(data.tasks || []);
    setGoalTasks(data.goalTasks || []);
    setReminders(data.reminders || []);
    const nextSettings = {
      theme: data.settings?.theme || 'dark',
      notifications: Boolean(data.settings?.notifications),
      lockMode: data.settings?.lockMode || 'immediately'
    };
    setSettings(nextSettings);
    setWeekChart(data.weekChart || []);
    setChat(data.chat || []);
    await syncPushStatus(nextSettings.notifications);
  }, [syncPushStatus]);

  // Check authentication on initial mount (honoring auto-lock setting)
  useEffect(() => {
    let mounted = true;
    const storedMode = getStoredLockMode();
    const shouldLockOnFreshLoad = storedMode === 'immediately';

    let hiddenAt = 0;
    try {
      hiddenAt = Number(localStorage.getItem(LAST_HIDDEN_KEY) || 0);
    } catch {
      hiddenAt = 0;
    }
    const elapsedAway = hiddenAt > 0 ? Date.now() - hiddenAt : Infinity;
    const exceededGrace =
      shouldLockOnFreshLoad || (storedMode !== 'never' && elapsedAway >= LOCK_DELAY_MS[storedMode]);

    api
      .checkAuthStatus()
      .then(async status => {
        if (!mounted) return;
        if (status.authenticated && exceededGrace) {
          await api.logout().catch(() => {});
          setAuthState({ checking: false, configured: status.configured, authenticated: false });
          return;
        }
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

  // Auto-lock when leaving the PWA/tab and coming back
  useEffect(() => {
    const onHidden = () => {
      try {
        localStorage.setItem(LAST_HIDDEN_KEY, String(Date.now()));
      } catch {
        // ignore
      }
      if (authRef.current && lockModeRef.current === 'immediately') {
        forceLock(true);
      }
    };

    const onVisible = () => {
      const mode = lockModeRef.current || 'immediately';
      if (!authRef.current || mode === 'never') return;
      let hiddenAt = 0;
      try {
        hiddenAt = Number(localStorage.getItem(LAST_HIDDEN_KEY) || 0);
      } catch {
        hiddenAt = 0;
      }
      if (hiddenAt > 0 && Date.now() - hiddenAt >= (LOCK_DELAY_MS[mode] ?? 0)) {
        forceLock(true);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') onHidden();
      else if (document.visibilityState === 'visible') onVisible();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', onHidden);
    window.addEventListener('pageshow', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', onHidden);
      window.removeEventListener('pageshow', onVisible);
    };
  }, [forceLock]);

  // Hourly + exact-time browser notification engine (uses Service Worker for mobile PWAs)
  useEffect(() => {
    if (!authState.authenticated || !settings.notifications) return undefined;

    const runCheck = () => {
      const today = todayKey();
      const nowHHMM = nowTimeHHMM();
      const fired = getFiredSet();

      // 1. Check timed reminders matching current Lagos HH:MM
      let firedTimed = false;
      reminders.forEach(rem => {
        if (rem.done || !rem.time) return;
        if (rem.time !== nowHHMM) return;
        const key = `${rem.id}_${today}_${nowHHMM}`;
        if (fired.has(key)) return;
        saveFiredKey(key);
        firedTimed = true;
        triggerBrowserAndInApp({
          id: key,
          kind: 'reminder',
          reminderId: rem.id,
          tone: 'ember',
          eyebrow: `Reminder · ${formatTime12(rem.time)}`,
          title: rem.text,
          body: 'Scheduled for right now (Lagos time).',
          actionLabel: 'Mark done',
          openLabel: 'Open reminders',
          targetView: 'reminders'
        });
      });

      // 2. Hourly digest notification (every 60 minutes)
      if (!firedTimed) {
        const lastSent = getLastHourlyAlert();
        const now = Date.now();
        if (now - lastSent >= HOURLY_INTERVAL_MS) {
          const digest = buildHourlyDigest();
          if (digest) {
            try {
              localStorage.setItem(LAST_HOURLY_ALERT_KEY, String(now));
            } catch {
              // ignore
            }
            setLastSentTs(now);
            triggerBrowserAndInApp(digest);
          }
        }
      }
    };

    runCheck();
    const interval = setInterval(runCheck, 30000);
    return () => clearInterval(interval);
  }, [authState.authenticated, settings.notifications, reminders, buildHourlyDigest, triggerBrowserAndInApp]);

  function handleViewChange(next) {
    setView(next);
    window.scrollTo({ top: 0 });
  }

  async function handleUnlock(passcode) {
    await api.loginWithPasscode(passcode);
    try {
      localStorage.setItem(LAST_HIDDEN_KEY, String(Date.now()));
    } catch {
      // ignore
    }
    setAuthState(prev => ({ ...prev, authenticated: true }));
    setLoadingData(true);
    try {
      await refreshData();
    } finally {
      setLoadingData(false);
    }
  }

  async function handleLogout() {
    await forceLock(true);
  }

  async function runSafely(fn) {
    try {
      return await fn();
    } catch (err) {
      if (err.status === 401) {
        await forceLock(false);
        return null;
      }
      showInAppNotification(
        {
          id: `err_${Date.now()}`,
          kind: 'reminder',
          tone: 'ember',
          eyebrow: 'Something went wrong',
          title: err.message || 'Could not save that change'
        },
        6000
      );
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

  const handleCheckInGoal = (id, undo = false) =>
    runSafely(async () => {
      const updated = await api.checkInGoal(id, undo);
      await refreshData();
      if (updated && !undo) {
        const isFinal = updated.progressPercent >= 100;
        showInAppNotification(
          {
            id: `checkin_${id}_${Date.now()}`,
            kind: 'goal',
            tone: 'mint',
            eyebrow: isFinal ? 'Goal reached 100%!' : 'Marked for the day',
            title: isFinal
              ? `“${updated.title}” is ready to complete`
              : `Day ${updated.completedDays} of ${updated.totalDays} logged`,
            body: `Progress moved to ${updated.progressPercent}%${updated.streak > 0 ? ` · ${updated.streak} day streak` : ''}.`,
            openLabel: 'Open goals',
            targetView: 'goals'
          },
          4500
        );
      }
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
    if (updates.notifications === true) {
      if (typeof window !== 'undefined' && 'Notification' in window) {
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

      // Subscribe this device for true background Web Push
      if (pushState.configured && pushState.publicKey && isPushSupported()) {
        try {
          const sub = await subscribeBrowserToPush(pushState.publicKey);
          const saved = await api.subscribePushDevice(sub);
          setPushState(prev => ({ ...prev, subscribed: true, deviceCount: saved.count || prev.deviceCount }));
        } catch (err) {
          showInAppNotification(
            {
              id: `push_err_${Date.now()}`,
              kind: 'reminder',
              tone: 'ember',
              eyebrow: 'Web Push',
              title: 'In-app alerts on, push needs permission',
              body: err.message || 'Enable notifications in your browser settings for closed-app alerts.'
            },
            7000
          );
        }
      }

      // Reset hourly timer so enabling immediately sends a check-in if items are pending
      try {
        localStorage.removeItem(LAST_HOURLY_ALERT_KEY);
      } catch {
        // ignore
      }
      setLastSentTs(0);
    } else if (updates.notifications === false) {
      const endpoint = await unsubscribeBrowserFromPush();
      if (endpoint) {
        await api.unsubscribePushDevice(endpoint).catch(() => {});
      }
      setPushState(prev => ({ ...prev, subscribed: false }));
    }

    await runSafely(async () => {
      const updated = await api.updateSettings(updates);
      setSettings(updated);
      await syncPushStatus(updated.notifications);
    });
  };

  async function handleTestNotification() {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      try {
        const result = await Notification.requestPermission();
        setPermissionState(result);
      } catch {
        // ignore
      }
    }

    // If Web Push is configured, ensure this device is subscribed and send a real server push
    let serverPushInfo = '';
    if (pushState.configured && isPushSupported() && Notification.permission === 'granted') {
      try {
        const sub = await subscribeBrowserToPush(pushState.publicKey);
        await api.subscribePushDevice(sub);
        const pushRes = await api.sendTestPushNotification();
        if (pushRes.status === 'sent') {
          serverPushInfo = `Real Web Push sent to ${pushRes.sent} device${pushRes.sent === 1 ? '' : 's'}!`;
          await syncPushStatus(settings.notifications);
        }
      } catch (err) {
        serverPushInfo = `In-app card shown (server push: ${err.message}).`;
      }
    }

    const digest = buildHourlyDigest();
    const item = digest
      ? { ...digest, body: serverPushInfo ? `${digest.body} ${serverPushInfo}` : digest.body }
      : {
          id: `test_${Date.now()}`,
          kind: 'reminder',
          tone: 'mint',
          eyebrow: 'Notification Preview · Lagos',
          title: serverPushInfo ? 'Server Web Push sent' : 'Hourly alerts are working',
          body:
            serverPushInfo ||
            'Glass card notifications match your theme in both dark and light mode.',
          openLabel: 'Open reminders',
          targetView: 'reminders'
        };
    await showInAppNotification(item);
    if (!serverPushInfo) {
      await sendSystemNotification(item.title, item.body, item.id);
    }
    const now = Date.now();
    try {
      localStorage.setItem(LAST_HOURLY_ALERT_KEY, String(now));
    } catch {
      // ignore
    }
    setLastSentTs(now);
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
        await forceLock(false);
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
          handleViewChange(item.targetView || (item.kind === 'goal' ? 'goals' : 'reminders'));
          setActiveNotification(null);
        }}
      />

      <main
        className={`relative mx-auto flex w-full max-w-lg flex-col px-4 pt-6 sm:px-6 sm:pt-10 md:max-w-xl ${
          keyboardOpen ? 'pb-6' : 'pb-36'
        }`}
        style={{ minHeight: 'var(--vvh, 100dvh)' }}
      >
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
              onCheckInGoal={handleCheckInGoal}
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
              pushState={pushState}
              notificationMeta={{
                lastSentLabel:
                  pushState.lastSentAt || lastSentTs
                    ? formatSentTime(pushState.lastSentAt || lastSentTs)
                    : ''
              }}
              onUpdateSettings={handleUpdateSettings}
              onTestNotification={handleTestNotification}
              onLogout={handleLogout}
            />
          ) : null}

          {view === 'assistant' ? (
            <AssistantView
              messages={chat}
              sending={sendingChat}
              keyboardOpen={keyboardOpen}
              onSend={handleSendChat}
              onResolveProposal={handleResolveProposal}
              onUndo={handleUndoAction}
              onClearChat={handleClearChat}
            />
          ) : null}
        </div>
      </main>

      <BottomNav
        view={view}
        onView={handleViewChange}
        pendingBadge={pendingRemindersCount}
        hidden={keyboardOpen}
      />
    </>
  );
}
