const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDB } = require('./database');
const auth = require('./lib/auth');
const actions = require('./lib/actions');
const assistant = require('./lib/geminiAssistant');
const webPush = require('./lib/webPush');
const { lagosTodayKey, lagosTimeHHMM } = require('./lib/lagosDates');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);

const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000'
]);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin) || (process.env.APP_URL && origin === process.env.APP_URL)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true
  })
);

app.use(express.json({ limit: '256kb' }));

// Serve built frontend static assets
app.use(express.static(path.join(__dirname, 'client/dist')));

// --- AUTH ROUTES (PUBLIC) ---
app.get('/api/auth/status', (req, res) => {
  res.json({
    configured: auth.isPasscodeConfigured(),
    authenticated: auth.isPasscodeConfigured() && auth.isRequestAuthenticated(req)
  });
});

app.post('/api/auth/login', (req, res) => {
  if (!auth.isPasscodeConfigured()) {
    return res.status(503).json({
      error: 'APP_PASSCODE is not configured on the server yet.'
    });
  }

  const rate = auth.checkLoginRateLimit(req);
  if (rate.blocked) {
    return res.status(429).json({
      error: `Too many wrong attempts. Try again in ${Math.ceil(rate.retryAfterSec / 60)} min.`
    });
  }

  const passcode = req.body?.passcode;
  if (!auth.verifyPasscode(passcode)) {
    auth.recordFailedLogin(req);
    return res.status(401).json({ error: 'Wrong passcode. Please try again.' });
  }

  auth.clearFailedLogins(req);
  const token = auth.createSessionToken();
  auth.setSessionCookie(req, res, token);
  res.json({ authenticated: true });
});

app.post('/api/auth/logout', (req, res) => {
  auth.clearSessionCookie(res);
  res.json({ authenticated: false });
});

// --- WEB PUSH CRON TRIGGER (PUBLIC, SECRET-PROTECTED FOR cron-job.org) ---
app.get('/api/cron/push', async (req, res) => {
  const providedKey = String(req.query.key || req.headers['x-push-secret'] || '');
  if (!webPush.verifyPushSecret(providedKey)) {
    return res.status(401).json({ error: 'Unauthorized: invalid or missing PUSH_SECRET.' });
  }
  try {
    const force = req.query.force === '1' || req.query.force === 'true';
    const result = await webPush.runHourlyPushCheck({ source: 'cron', force });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- PROTECT ALL REMAINING /api ROUTES ---
app.use('/api', auth.requireAuth);

// --- FULL BOOTSTRAP ---
app.get('/api/bootstrap', async (req, res) => {
  try {
    const today = lagosTodayKey();
    const [{ goals, history }, tasks, goalTasks, reminders, settings, weekChart, chat, workload] =
      await Promise.all([
        actions.listGoals(),
        actions.listTasks(),
        actions.listGoalTasksForDate(today),
        actions.listReminders(),
        actions.getSettings(),
        actions.getWeekHistory(today),
        assistant.listChatMessages(),
        actions.analyzeWorkload(today)
      ]);

    res.json({
      today,
      lagosTime: lagosTimeHHMM(),
      goals,
      history,
      tasks,
      goalTasks,
      reminders,
      settings,
      weekChart,
      chat,
      workload
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- GOALS ---
app.get('/api/goals', async (req, res) => {
  try {
    const data = await actions.listGoals();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/goals', async (req, res) => {
  try {
    const created = await actions.createGoal(req.body || {});
    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/goals/:id', async (req, res) => {
  try {
    const updated = await actions.updateGoal(req.params.id, req.body || {});
    res.json(updated);
  } catch (error) {
    const status = error.message === 'Goal not found.' ? 404 : 400;
    res.status(status).json({ error: error.message });
  }
});

app.post('/api/goals/:id/restore', async (req, res) => {
  try {
    const restored = await actions.updateGoal(req.params.id, { status: 'active' });
    res.json(restored);
  } catch (error) {
    const status = error.message === 'Goal not found.' ? 404 : 400;
    res.status(status).json({ error: error.message });
  }
});

app.post('/api/goals/:id/checkin', async (req, res) => {
  try {
    const undo = Boolean(req.body?.undo);
    const updated = await actions.checkInGoal(req.params.id, { undo });
    res.json(updated);
  } catch (error) {
    const status = error.message === 'Goal not found.' ? 404 : 400;
    res.status(status).json({ error: error.message });
  }
});

app.delete('/api/goals/:id', async (req, res) => {
  try {
    const result = await actions.deleteGoal(req.params.id);
    res.json(result);
  } catch (error) {
    const status = error.message === 'Goal not found.' ? 404 : 400;
    res.status(status).json({ error: error.message });
  }
});

// --- DAILY GOAL TASKS ---
app.get('/api/goal-tasks', async (req, res) => {
  try {
    const date = req.query.date || lagosTodayKey();
    const list = await actions.listGoalTasksForDate(String(date));
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/goal-tasks/:id/toggle', async (req, res) => {
  try {
    const updated = await actions.toggleGoalTask(req.params.id);
    res.json(updated);
  } catch (error) {
    const status = error.message === 'Goal task not found.' ? 404 : 400;
    res.status(status).json({ error: error.message });
  }
});

// --- TASKS ---
app.get('/api/tasks', async (req, res) => {
  try {
    const list = await actions.listTasks();
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/tasks', async (req, res) => {
  try {
    const created = await actions.createTask(req.body || {});
    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/tasks/:id', async (req, res) => {
  try {
    const updated = await actions.updateTask(req.params.id, req.body || {});
    res.json(updated);
  } catch (error) {
    const status = error.message === 'Task not found.' ? 404 : 400;
    res.status(status).json({ error: error.message });
  }
});

app.delete('/api/tasks/:id', async (req, res) => {
  try {
    const result = await actions.deleteTask(req.params.id);
    res.json(result);
  } catch (error) {
    const status = error.message === 'Task not found.' ? 404 : 400;
    res.status(status).json({ error: error.message });
  }
});

// --- REMINDERS ---
app.get('/api/reminders', async (req, res) => {
  try {
    const list = await actions.listReminders();
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/reminders', async (req, res) => {
  try {
    const created = await actions.createReminder(req.body || {});
    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/reminders/:id', async (req, res) => {
  try {
    const updated = await actions.updateReminder(req.params.id, req.body || {});
    res.json(updated);
  } catch (error) {
    const status = error.message === 'Reminder not found.' ? 404 : 400;
    res.status(status).json({ error: error.message });
  }
});

app.delete('/api/reminders/:id', async (req, res) => {
  try {
    const result = await actions.deleteReminder(req.params.id);
    res.json(result);
  } catch (error) {
    const status = error.message === 'Reminder not found.' ? 404 : 400;
    res.status(status).json({ error: error.message });
  }
});

// --- SETTINGS ---
app.get('/api/settings', async (req, res) => {
  try {
    const settings = await actions.getSettings();
    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/settings', async (req, res) => {
  try {
    const settings = await actions.updateSettings(req.body || {});
    res.json(settings);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// --- ASSISTANT ---
app.get('/api/assistant/messages', async (req, res) => {
  try {
    const messages = await assistant.listChatMessages();
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/assistant/chat', async (req, res) => {
  try {
    const result = await assistant.handleUserMessage(req.body?.message || '');
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/assistant/proposals/:id/resolve', async (req, res) => {
  try {
    const decision = req.body?.decision === 'save' ? 'save' : 'cancel';
    const result = await assistant.resolvePendingProposal(req.params.id, decision);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/assistant/undo/:id', async (req, res) => {
  try {
    const result = await assistant.applyUndo(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/assistant/messages', async (req, res) => {
  try {
    const messages = await assistant.clearChatMessages();
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- WEB PUSH ---
app.get('/api/push/status', async (req, res) => {
  try {
    const { publicKey } = webPush.getVapidConfig();
    const [deviceCount, lastSentAt] = await Promise.all([
      webPush.getSubscriptionCount(),
      webPush.getLastPushSentAt()
    ]);
    res.json({
      configured: webPush.isWebPushConfigured(),
      publicKey: webPush.isWebPushConfigured() ? publicKey : '',
      deviceCount,
      lastSentAt
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/push/subscribe', async (req, res) => {
  try {
    const result = await webPush.saveSubscription(req.body?.subscription, req.headers['user-agent'] || '');
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/push/unsubscribe', async (req, res) => {
  try {
    const result = await webPush.removeSubscription(req.body?.endpoint);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/push/test', async (req, res) => {
  try {
    const result = await webPush.sendTestPush();
    res.json(result);
  } catch (error) {
    const status = error.code === 'NOT_CONFIGURED' ? 503 : 500;
    res.status(status).json({ error: error.message });
  }
});

// Catch-all for SPA frontend routes
app.get(/.*/, (req, res) => {
  res.sendFile(path.join(__dirname, 'client/dist/index.html'));
});

initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Apexx Tracker server listening on port ${PORT} (Web Push + browser notifications; Africa/Lagos time).`);

    // Backup internal hourly timer (cron-job.org hitting /api/cron/push wakes free-tier Render)
    const HOURLY_MS = 60 * 60 * 1000;
    setInterval(() => {
      webPush.runHourlyPushCheck({ source: 'timer' }).catch(err => {
        console.error('[WebPush:timer] Error:', err.message);
      });
    }, HOURLY_MS);
  });
});
