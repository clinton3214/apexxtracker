const crypto = require('crypto');
const webpush = require('web-push');
const { pool } = require('../database');
const actions = require('./actions');
const { lagosTodayKey, lagosTimeHHMM, formatTime12 } = require('./lagosDates');

const COOLDOWN_MS = 50 * 60 * 1000; // 50 minutes (prevents double-sending hourly digests)
const LAST_PUSH_META_KEY = 'last_web_push_sent';

let configuredSignature = '';

function getVapidConfig() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:admin@apexxtracker.app').trim();
  return { publicKey, privateKey, subject };
}

function isWebPushConfigured() {
  const { publicKey, privateKey } = getVapidConfig();
  return Boolean(publicKey && privateKey);
}

function ensureVapidConfigured() {
  const { publicKey, privateKey, subject } = getVapidConfig();
  if (!publicKey || !privateKey) return false;
  const sig = `${subject}|${publicKey}|${privateKey}`;
  if (sig !== configuredSignature) {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    configuredSignature = sig;
  }
  return true;
}

function verifyPushSecret(provided) {
  const expected = (process.env.PUSH_SECRET || '').trim();
  if (!expected || typeof provided !== 'string' || !provided.trim()) return false;
  const a = crypto.createHash('sha256').update(expected).digest();
  const b = crypto.createHash('sha256').update(provided.trim()).digest();
  return crypto.timingSafeEqual(a, b);
}

async function getSubscriptionCount() {
  const res = await pool.query('SELECT COUNT(*)::int AS count FROM push_subscriptions');
  return res.rows[0]?.count || 0;
}

async function getLastPushSentAt() {
  const res = await pool.query('SELECT value FROM reminder_meta WHERE key = $1', [LAST_PUSH_META_KEY]);
  if (res.rows.length === 0) return null;
  const num = Number(res.rows[0].value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

async function saveLastPushSentAt(ts = Date.now()) {
  await pool.query(
    `INSERT INTO reminder_meta (key, value)
     VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [LAST_PUSH_META_KEY, String(ts)]
  );
}

function validateSubscription(sub) {
  if (!sub || typeof sub !== 'object') {
    throw new Error('Invalid push subscription payload.');
  }
  const endpoint = typeof sub.endpoint === 'string' ? sub.endpoint.trim() : '';
  const p256dh = typeof sub.keys?.p256dh === 'string' ? sub.keys.p256dh.trim() : '';
  const auth = typeof sub.keys?.auth === 'string' ? sub.keys.auth.trim() : '';

  if (!endpoint || !endpoint.startsWith('https://')) {
    throw new Error('Push subscription endpoint must be a valid https URL.');
  }
  if (!p256dh || !auth) {
    throw new Error('Push subscription is missing encryption keys.');
  }
  if (endpoint.length > 2000 || p256dh.length > 500 || auth.length > 500) {
    throw new Error('Push subscription payload is too large.');
  }
  return { endpoint, p256dh, auth };
}

async function saveSubscription(sub, userAgent = '') {
  const { endpoint, p256dh, auth } = validateSubscription(sub);
  const now = Date.now();
  const safeUA = String(userAgent || '').slice(0, 300);

  await pool.query(
    `INSERT INTO push_subscriptions (endpoint, p256dh, auth, useragent, createdat, updatedat)
     VALUES ($1, $2, $3, $4, $5, $5)
     ON CONFLICT (endpoint) DO UPDATE SET
       p256dh = EXCLUDED.p256dh,
       auth = EXCLUDED.auth,
       useragent = EXCLUDED.useragent,
       updatedat = EXCLUDED.updatedat`,
    [endpoint, p256dh, auth, safeUA, now]
  );

  return { saved: true, count: await getSubscriptionCount() };
}

async function removeSubscription(endpoint) {
  if (typeof endpoint !== 'string' || !endpoint.trim()) {
    throw new Error('Endpoint is required.');
  }
  await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [endpoint.trim()]);
  return { removed: true, count: await getSubscriptionCount() };
}

async function listSubscriptions() {
  const res = await pool.query('SELECT endpoint, p256dh, auth FROM push_subscriptions');
  return res.rows.map(r => ({
    endpoint: r.endpoint,
    keys: {
      p256dh: r.p256dh,
      auth: r.auth
    }
  }));
}

async function sendPayloadToAll(payload) {
  if (!ensureVapidConfigured()) {
    const err = new Error('Web Push VAPID keys are not configured on the server.');
    err.code = 'NOT_CONFIGURED';
    throw err;
  }

  const subs = await listSubscriptions();
  if (subs.length === 0) {
    return { sent: 0, failed: 0, removed: 0, total: 0 };
  }

  const body = JSON.stringify(payload);
  let sent = 0;
  let failed = 0;
  let removed = 0;

  await Promise.all(
    subs.map(async sub => {
      try {
        await webpush.sendNotification(sub, body, { TTL: 3600 });
        sent += 1;
      } catch (err) {
        const statusCode = err?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [sub.endpoint]);
          removed += 1;
        } else {
          failed += 1;
          console.error('[WebPush] Delivery error:', statusCode || err?.message);
        }
      }
    })
  );

  return { sent, failed, removed, total: subs.length };
}

async function buildHourlyPayload() {
  const today = lagosTodayKey();
  const nowHHMM = lagosTimeHHMM();
  const [{ goals }, tasks, goalTasks, reminders] = await Promise.all([
    actions.listGoals(),
    actions.listTasks(),
    actions.listGoalTasksForDate(today),
    actions.listReminders()
  ]);

  const openTasks = tasks.filter(t => !t.done && t.due === today);
  const openGoalTasks = goalTasks.filter(gt => !gt.done);
  const pendingRems = reminders.filter(r => !r.done);
  const behindGoals = goals.filter(g => g.paceStatus === 'behind');

  // Prefer exact-time reminders falling within the current hour? Still mention top reminder clearly
  const totalOpen = openTasks.length + openGoalTasks.length + pendingRems.length;
  if (totalOpen === 0 && behindGoals.length === 0) {
    return null;
  }

  const summaryParts = [];
  if (openTasks.length > 0) summaryParts.push(`${openTasks.length} task${openTasks.length === 1 ? '' : 's'}`);
  if (openGoalTasks.length > 0) summaryParts.push(`${openGoalTasks.length} goal task${openGoalTasks.length === 1 ? '' : 's'}`);
  if (pendingRems.length > 0) summaryParts.push(`${pendingRems.length} reminder${pendingRems.length === 1 ? '' : 's'}`);

  const title =
    pendingRems.length > 0 && openTasks.length === 0
      ? `Reminder: ${pendingRems[0].text}`
      : `Apexx · ${summaryParts.join(', ')} left`;

  const bodyLines = [];
  if (openTasks.length > 0) bodyLines.push(`Next: ${openTasks[0].title}.`);
  if (behindGoals.length > 0) bodyLines.push(`Behind on: ${behindGoals.map(g => g.title).join(', ')}.`);
  if (bodyLines.length === 0 && pendingRems.length > 0) {
    bodyLines.push(`${pendingRems.length} pending reminder${pendingRems.length === 1 ? '' : 's'} waiting.`);
  }

  const timeLabel = formatTime12(nowHHMM) || nowHHMM;

  return {
    title,
    body: `${bodyLines.join(' ')} (${timeLabel} Lagos)`.trim(),
    tag: `apexx-hourly-${today}-${nowHHMM.slice(0, 2)}`,
    url: '/',
    icon: '/icon-192.png',
    badge: '/favicon.png'
  };
}

async function runHourlyPushCheck({ source = 'cron', force = false } = {}) {
  const prefix = `[WebPush:${source}]`;

  if (!isWebPushConfigured()) {
    return { status: 'skipped', reason: 'VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY is missing on the server.' };
  }

  const settings = await actions.getSettings();
  if (!settings.notifications && !force) {
    return { status: 'skipped', reason: 'Notifications are turned off in Settings.' };
  }

  const subCount = await getSubscriptionCount();
  if (subCount === 0) {
    return { status: 'skipped', reason: 'No subscribed devices yet.' };
  }

  if (!force) {
    const lastSent = await getLastPushSentAt();
    if (lastSent && Date.now() - lastSent < COOLDOWN_MS) {
      const minsAgo = Math.round((Date.now() - lastSent) / 60000);
      return { status: 'throttled', reason: `Already sent ${minsAgo}m ago (cooldown 50m).`, lastSentAt: lastSent };
    }
  }

  const payload = await buildHourlyPayload();
  if (!payload) {
    return { status: 'skipped', reason: 'Nothing pending right now — no push sent.' };
  }

  const result = await sendPayloadToAll(payload);
  if (result.sent > 0) {
    await saveLastPushSentAt(Date.now());
  }

  console.log(`${prefix} sent=${result.sent} failed=${result.failed} removed=${result.removed}`);
  return {
    status: result.sent > 0 ? 'sent' : 'failed',
    payload,
    ...result
  };
}

async function sendTestPush() {
  const nowHHMM = lagosTimeHHMM();
  const timeLabel = formatTime12(nowHHMM) || nowHHMM;
  const payload = (await buildHourlyPayload()) || {
    title: 'Apexx Tracker · Push Connected',
    body: `You'll get hourly check-ins like this even when the app is closed. (${timeLabel} Lagos)`,
    tag: 'apexx-test-push',
    url: '/',
    icon: '/icon-192.png',
    badge: '/favicon.png'
  };

  const result = await sendPayloadToAll(payload);
  if (result.sent > 0) {
    await saveLastPushSentAt(Date.now());
  }
  return {
    status: result.sent > 0 ? 'sent' : result.total === 0 ? 'no_devices' : 'failed',
    payload,
    ...result
  };
}

module.exports = {
  getVapidConfig,
  isWebPushConfigured,
  verifyPushSecret,
  getSubscriptionCount,
  getLastPushSentAt,
  saveSubscription,
  removeSubscription,
  runHourlyPushCheck,
  sendTestPush
};
