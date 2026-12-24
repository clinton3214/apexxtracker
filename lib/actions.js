const crypto = require('crypto');
const { pool } = require('../database');
const {
  WEEKDAY_SHORT,
  lagosTodayKey,
  addDaysToKey,
  daysBetween,
  weekdayIndex,
  isValidDateKey,
  isValidTimeHHMM,
  formatDateShort,
  lastSevenDayKeys
} = require('./lagosDates');

function makeId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

// --- VALIDATION HELPERS ---
function cleanString(value, field, { required = false, max = 200 } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new Error(`${field} is required.`);
    return undefined;
  }
  if (typeof value !== 'string') throw new Error(`${field} must be text.`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new Error(`${field} cannot be empty.`);
  if (trimmed.length > max) throw new Error(`${field} must be ${max} characters or fewer.`);
  return trimmed;
}

function cleanPriority(value, fallback = 'med') {
  if (value === undefined || value === null || value === '') return fallback;
  const v = String(value).toLowerCase().trim();
  if (v === 'medium') return 'med';
  if (v === 'high' || v === 'med' || v === 'low') return v;
  throw new Error('Priority must be high, med, or low.');
}

function cleanDate(value, field, { required = false, fallback } = {}) {
  if (value === undefined || value === null || value === '') {
    if (fallback !== undefined) return fallback;
    if (required) throw new Error(`${field} is required.`);
    return undefined;
  }
  const v = String(value).trim();
  if (v.toLowerCase() === 'today') return lagosTodayKey();
  if (v.toLowerCase() === 'tomorrow') return addDaysToKey(lagosTodayKey(), 1);
  if (!isValidDateKey(v)) throw new Error(`${field} must be a valid YYYY-MM-DD date.`);
  return v;
}

function cleanTime(value) {
  if (value === undefined || value === null || value === '') return '';
  const v = String(value).trim();
  if (!isValidTimeHHMM(v)) throw new Error('Time must be in 24-hour HH:MM format.');
  return v;
}

function cleanInt(value, field, { min = 0, max = 10000, fallback } = {}) {
  if (value === undefined || value === null || value === '') {
    if (fallback !== undefined) return fallback;
    throw new Error(`${field} is required.`);
  }
  const num = Number(value);
  if (!Number.isFinite(num)) throw new Error(`${field} must be a number.`);
  return Math.min(max, Math.max(min, Math.round(num)));
}

function emptyWeeklyPlan() {
  return Array.from({ length: 7 }, () => []);
}

function normalizeWeeklyPlan(plan) {
  if (!plan) return emptyWeeklyPlan();
  let arr = plan;
  if (typeof arr === 'string') {
    try {
      arr = JSON.parse(arr);
    } catch {
      return emptyWeeklyPlan();
    }
  }
  if (!Array.isArray(arr)) return emptyWeeklyPlan();
  return Array.from({ length: 7 }, (_, i) => {
    const dayItems = Array.isArray(arr[i]) ? arr[i] : [];
    return dayItems
      .map(item => {
        if (typeof item === 'string') {
          const title = item.trim().slice(0, 120);
          return title ? { title } : null;
        }
        if (item && typeof item === 'object' && typeof item.title === 'string') {
          const title = item.title.trim().slice(0, 120);
          return title ? { title } : null;
        }
        return null;
      })
      .filter(Boolean)
      .slice(0, 8);
  });
}

function parseJsonArray(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

// --- MAPPERS ---
function mapRawGoal(row) {
  const today = lagosTodayKey();
  const startDate = row.startdate || row.startDate || today;
  const deadline = row.deadline || today;
  const derivedTotalDays = Math.max(1, daysBetween(startDate, deadline) + 1);
  const totalDays = row.totaldays || row.totalDays || derivedTotalDays;
  const weeklyPlan = normalizeWeeklyPlan(row.weeklyplan || row.weeklyPlan);
  const recentActivity = parseJsonArray(row.recentactivity || row.recentActivity);
  const rawProgress = row.progresspercent ?? row.progressPercent;
  const rawCompletedDays = row.completeddays ?? row.completedDays;

  return {
    id: row.id,
    title: row.name,
    name: row.name,
    description: row.description || '',
    startDate,
    deadline,
    totalDays: Math.max(1, Number(totalDays) || 1),
    progressPercent: rawProgress !== null && rawProgress !== undefined ? Math.min(100, Math.max(0, Number(rawProgress))) : null,
    completedDays: rawCompletedDays !== null && rawCompletedDays !== undefined ? Math.max(0, Number(rawCompletedDays)) : 0,
    streak: Math.max(0, Number(row.streak) || 0),
    weeklyPlan,
    recentActivity,
    totalPlannedMinutes: Number(row.totalplannedminutes ?? row.totalPlannedMinutes) || 100,
    status: row.status || 'active',
    completedAt: row.completedat || row.completedAt || null,
    createdAt: row.createdat || row.createdAt || startDate
  };
}

function enrichGoal(raw, legacyLogs = [], completions = [], today = lagosTodayKey()) {
  let progressPercent = raw.progressPercent;

  // Backwards compatibility for old goals that only had minutes logs
  if (progressPercent === null || progressPercent === undefined) {
    const goalLogs = legacyLogs.filter(l => l.goalId === raw.id);
    const totalLogged = Math.max(0, goalLogs.reduce((sum, l) => sum + (Number(l.minutesLogged) || 0), 0));
    const planned = raw.totalPlannedMinutes || 100;
    if (totalLogged > 0 && planned > 0) {
      progressPercent = Math.min(100, Math.max(0, Math.round((totalLogged / planned) * 100)));
    } else if (raw.status === 'completed') {
      progressPercent = 100;
    } else {
      progressPercent = 0;
    }
  }

  const completedDays =
    raw.completedDays > 0
      ? Math.min(raw.totalDays, raw.completedDays)
      : Math.min(raw.totalDays, Math.round((progressPercent / 100) * raw.totalDays));

  // Calculate streak from goal_task_completions + actual check-ins/finished activity dates
  const doneDatesSet = new Set();
  completions
    .filter(c => c.goalId === raw.id && c.done)
    .forEach(c => doneDatesSet.add(c.date));
  raw.recentActivity
    .filter(a => {
      if (!a || !a.date) return false;
      const lbl = String(a.label || '').toLowerCase();
      if (lbl.startsWith('missed')) return false;
      return a.type === 'checkin' || lbl.startsWith('finished:') || lbl.startsWith('marked day ');
    })
    .forEach(a => doneDatesSet.add(a.date));

  let streak = raw.streak || 0;
  if (doneDatesSet.size > 0) {
    let calc = 0;
    let cursor = today;
    if (!doneDatesSet.has(cursor)) {
      cursor = addDaysToKey(today, -1);
    }
    while (doneDatesSet.has(cursor)) {
      calc += 1;
      cursor = addDaysToKey(cursor, -1);
    }
    streak = Math.max(streak, calc);
  }

  // Pace status: compare actual progress % vs expected time elapsed %
  const elapsedDays = Math.max(0, daysBetween(raw.startDate, today));
  const daysLeft = Math.max(0, daysBetween(today, raw.deadline));
  const expectedPct = raw.totalDays > 1 ? Math.min(100, Math.round((elapsedDays / raw.totalDays) * 100)) : 100;

  let paceStatus = 'on-track';
  if (raw.status === 'completed' || progressPercent >= 100) {
    paceStatus = 'on-track';
  } else if (daysLeft === 0 || raw.deadline === today) {
    paceStatus = 'due-today';
  } else if (raw.deadline < today) {
    paceStatus = 'behind';
  } else if (elapsedDays >= 1 && progressPercent + 12 < expectedPct) {
    paceStatus = 'behind';
  } else {
    paceStatus = 'on-track';
  }

  const completedOn = raw.completedAt ? raw.completedAt.slice(0, 10) : null;
  const checkedInToday = raw.recentActivity.some(
    a => a && a.date === today && a.type === 'checkin'
  );
  const nextCompletedDays = Math.min(raw.totalDays, completedDays + 1);
  const nextProgressPercent = Math.min(100, Math.round((nextCompletedDays / raw.totalDays) * 100));
  const dailyStepPercent = Math.max(0, nextProgressPercent - progressPercent);

  return {
    id: raw.id,
    title: raw.title,
    name: raw.title,
    description: raw.description,
    startDate: raw.startDate,
    deadline: raw.deadline,
    totalDays: raw.totalDays,
    completedDays,
    daysLeft,
    progressPercent,
    checkedInToday,
    nextProgressPercent,
    dailyStepPercent,
    streak,
    status: raw.status, // 'active' | 'completed'
    paceStatus, // 'on-track' | 'behind' | 'due-today'
    weeklyPlan: raw.weeklyPlan,
    recentActivity: raw.recentActivity,
    completedAt: raw.completedAt,
    completedOn,
    createdAt: raw.createdAt
  };
}

function mapTask(row) {
  const rawTarget = row.targetday || row.targetDay || lagosTodayKey();
  const due = rawTarget === 'today' ? lagosTodayKey() : rawTarget;
  const status = row.status || 'todo';
  const done = status === 'done';
  const priorityRaw = String(row.priority || 'med').toLowerCase();
  const priority = priorityRaw === 'medium' ? 'med' : priorityRaw === 'high' ? 'high' : 'low';
  const createdAtRaw = row.createdat || row.createdAt;
  const parsedIdTime = Number(String(row.id || '').split('_')[0]);

  return {
    id: row.id,
    goalId: row.goalid || row.goalId || null,
    title: row.title,
    priority,
    due,
    targetDay: due,
    minutes: Number(row.estimatedminutes ?? row.estimatedMinutes) || 0,
    estimatedMinutes: Number(row.estimatedminutes ?? row.estimatedMinutes) || 0,
    timeSpent: Number(row.spentminutes ?? row.spentMinutes) || 0,
    spentMinutes: Number(row.spentminutes ?? row.spentMinutes) || 0,
    done,
    status,
    completedOn: row.completedon || row.completedOn || (done ? lagosTodayKey() : undefined),
    createdAt: createdAtRaw ? Number(createdAtRaw) : Number.isFinite(parsedIdTime) && parsedIdTime > 1000000000000 ? parsedIdTime : Date.now()
  };
}

function mapReminder(row) {
  const done = row.completed === true || row.completed === 'true';
  return {
    id: row.id,
    text: row.text,
    time: row.time || '',
    done,
    completed: done,
    completedOn: row.completedon || row.completedOn || undefined,
    createdAt: row.createdat || row.createdAt
  };
}

// --- SNAPSHOT HELPERS (FOR UNDO) ---
async function getRawGoalRow(id) {
  const res = await pool.query('SELECT * FROM goals WHERE id = $1', [id]);
  return res.rows[0] || null;
}

async function getRawTaskRow(id) {
  const res = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
  return res.rows[0] || null;
}

async function getRawReminderRow(id) {
  const res = await pool.query('SELECT * FROM reminders WHERE id = $1', [id]);
  return res.rows[0] || null;
}

// --- GOALS ---
async function listGoals() {
  const today = lagosTodayKey();
  const [goalsRes, logsRes, compRes] = await Promise.all([
    pool.query('SELECT * FROM goals ORDER BY createdat DESC'),
    pool.query('SELECT * FROM logs'),
    pool.query('SELECT * FROM goal_task_completions')
  ]);

  const legacyLogs = logsRes.rows.map(r => ({
    goalId: r.goalid || r.goalId,
    minutesLogged: r.minuteslogged ?? r.minutesLogged
  }));
  const completions = compRes.rows.map(r => ({
    id: r.id,
    goalId: r.goalid || r.goalId,
    date: r.date,
    taskIndex: r.taskindex ?? r.taskIndex,
    title: r.title,
    done: Boolean(r.done)
  }));

  const all = goalsRes.rows.map(r => enrichGoal(mapRawGoal(r), legacyLogs, completions, today));

  // Filter history to last 25 days (without permanently deleting until explicitly deleted or >25 days old)
  const active = all.filter(g => g.status !== 'completed');
  const history = all.filter(g => {
    if (g.status !== 'completed') return false;
    if (!g.completedOn) return true;
    return daysBetween(g.completedOn, today) <= 25;
  });

  return { goals: active, history, all };
}

async function getGoalById(id) {
  const { all } = await listGoals();
  return all.find(g => g.id === id) || null;
}

async function createGoal(input) {
  const today = lagosTodayKey();
  const title = cleanString(input.title || input.name, 'Goal name', { required: true, max: 80 });
  const description = cleanString(input.description, 'Description', { max: 400 }) || '';
  const weeklyPlan = normalizeWeeklyPlan(input.weeklyPlan);

  let startDate = cleanDate(input.startDate, 'Start date', { fallback: today });
  let totalDays;
  let deadline;

  if (input.totalDays !== undefined && input.totalDays !== null && input.totalDays !== '') {
    totalDays = cleanInt(input.totalDays, 'Total days', { min: 1, max: 730 });
    deadline = addDaysToKey(startDate, totalDays - 1);
  } else if (input.deadline) {
    deadline = cleanDate(input.deadline, 'Deadline', { required: true });
    totalDays = Math.max(1, daysBetween(startDate, deadline) + 1);
  } else {
    totalDays = 14;
    deadline = addDaysToKey(startDate, totalDays - 1);
  }

  const progressPercent =
    input.progressPercent !== undefined && input.progressPercent !== null
      ? cleanInt(input.progressPercent, 'Progress percentage', { min: 0, max: 100 })
      : 0;
  const completedDays = Math.round((progressPercent / 100) * totalDays);

  const id = input.id && typeof input.id === 'string' ? input.id : makeId('g');
  const createdAt = input.createdAt || new Date().toISOString();
  const recentActivity = [{ id: makeId('act'), label: 'Goal created', date: today }];

  await pool.query(
    `INSERT INTO goals (
      id, name, description, startdate, deadline, totalplannedminutes, currentdailycapacitymin,
      createdat, status, completedat, totaldays, progresspercent, weeklyplan, completeddays, streak, recentactivity
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15,$16::jsonb)`,
    [
      id,
      title,
      description,
      startDate,
      deadline,
      100,
      100,
      createdAt,
      'active',
      null,
      totalDays,
      progressPercent,
      JSON.stringify(weeklyPlan),
      completedDays,
      0,
      JSON.stringify(recentActivity)
    ]
  );

  // Also ensure today's goal tasks are ready
  await syncGoalTasksForDate(today);
  return getGoalById(id);
}

async function updateGoal(id, updates) {
  const existingRow = await getRawGoalRow(id);
  if (!existingRow) throw new Error('Goal not found.');
  const existing = mapRawGoal(existingRow);
  const today = lagosTodayKey();

  const fields = [];
  const values = [];
  let idx = 1;
  let activity = [...existing.recentActivity];

  const push = (col, val, isJson = false) => {
    fields.push(`${col} = $${idx++}${isJson ? '::jsonb' : ''}`);
    values.push(isJson ? JSON.stringify(val) : val);
  };

  if (updates.title !== undefined || updates.name !== undefined) {
    push('name', cleanString(updates.title ?? updates.name, 'Goal name', { required: true, max: 80 }));
  }

  if (updates.description !== undefined) {
    push('description', cleanString(updates.description, 'Description', { max: 400 }) || '');
  }

  let nextTotalDays = existing.totalDays;
  if (updates.totalDays !== undefined) {
    nextTotalDays = cleanInt(updates.totalDays, 'Total days', { min: 1, max: 730 });
    push('totaldays', nextTotalDays);
    push('deadline', addDaysToKey(existing.startDate, nextTotalDays - 1));
  } else if (updates.deadline !== undefined) {
    const nextDeadline = cleanDate(updates.deadline, 'Deadline', { required: true });
    push('deadline', nextDeadline);
    nextTotalDays = Math.max(1, daysBetween(existing.startDate, nextDeadline) + 1);
    push('totaldays', nextTotalDays);
  }

  if (updates.weeklyPlan !== undefined) {
    const nextPlan = normalizeWeeklyPlan(updates.weeklyPlan);
    push('weeklyplan', nextPlan, true);
    activity = [
      { id: makeId('act'), label: 'Updated weekly plan', date: today },
      ...activity
    ].slice(0, 20);
  }

  if (updates.progressPercent !== undefined) {
    const nextPct = cleanInt(updates.progressPercent, 'Progress percentage', { min: 0, max: 100 });
    const nextCompletedDays = Math.round((nextPct / 100) * nextTotalDays);
    push('progresspercent', nextPct);
    push('completeddays', nextCompletedDays);
    activity = [
      { id: makeId('act'), label: `Progress set to ${nextPct}%`, date: today },
      ...activity
    ].slice(0, 20);
  }

  if (updates.status !== undefined) {
    const status = String(updates.status).toLowerCase();
    if (status !== 'active' && status !== 'completed') {
      throw new Error('Status must be active or completed.');
    }
    push('status', status);
    if (status === 'completed') {
      push('completedat', updates.completedAt || new Date().toISOString());
      push('progresspercent', 100);
      push('completeddays', nextTotalDays);
      activity = [
        { id: makeId('act'), label: 'Goal completed', date: today },
        ...activity
      ].slice(0, 20);
    } else {
      push('completedat', null);
      activity = [
        { id: makeId('act'), label: 'Restored from history', date: today },
        ...activity
      ].slice(0, 20);
    }
  } else if (updates.completedAt !== undefined) {
    push('completedat', updates.completedAt);
  }

  push('recentactivity', activity, true);

  if (fields.length === 0) return getGoalById(id);

  values.push(id);
  await pool.query(`UPDATE goals SET ${fields.join(', ')} WHERE id = $${idx}`, values);

  // Sync today's goal tasks if weekly plan or status changed
  if (updates.weeklyPlan !== undefined || updates.status !== undefined) {
    await pool.query('DELETE FROM goal_task_completions WHERE goalid = $1 AND date = $2 AND done = false', [id, today]);
    await syncGoalTasksForDate(today);
  }

  return getGoalById(id);
}

async function deleteGoal(id) {
  const existing = await getRawGoalRow(id);
  if (!existing) throw new Error('Goal not found.');
  await pool.query('DELETE FROM goals WHERE id = $1', [id]);
  return { success: true, deletedId: id };
}

/**
 * Mark a goal as done for today (or undo today's check-in).
 * Automatically advances completedDays by 1 and moves progressPercent forward
 * proportionally to totalDays (using Africa/Lagos today).
 */
async function checkInGoal(id, { undo = false } = {}) {
  const existingRow = await getRawGoalRow(id);
  if (!existingRow) throw new Error('Goal not found.');
  const today = lagosTodayKey();
  const current = await getGoalById(id);
  if (!current) throw new Error('Goal not found.');

  const existingActivity = Array.isArray(current.recentActivity) ? [...current.recentActivity] : [];
  const todayEntry = existingActivity.find(a => a && a.date === today && a.type === 'checkin');

  if (undo || todayEntry) {
    if (!todayEntry) {
      return current;
    }
    const prevDays =
      typeof todayEntry.prevCompletedDays === 'number'
        ? Math.max(0, todayEntry.prevCompletedDays)
        : Math.max(0, current.completedDays - 1);
    const prevPct =
      typeof todayEntry.prevProgressPercent === 'number'
        ? Math.min(100, Math.max(0, todayEntry.prevProgressPercent))
        : Math.min(100, Math.max(0, Math.round((prevDays / current.totalDays) * 100)));
    const prevStreak =
      typeof todayEntry.prevStreak === 'number' ? Math.max(0, todayEntry.prevStreak) : Math.max(0, current.streak - 1);
    const nextActivity = existingActivity.filter(a => a.id !== todayEntry.id);

    await pool.query(
      'UPDATE goals SET completeddays = $1, progresspercent = $2, streak = $3, recentactivity = $4::jsonb WHERE id = $5',
      [prevDays, prevPct, prevStreak, JSON.stringify(nextActivity), id]
    );
    return getGoalById(id);
  }

  // Mark today done: advance 1 day and move slider proportionally
  const nextCompletedDays = Math.min(current.totalDays, current.completedDays + 1);
  const nextPct = Math.min(100, Math.round((nextCompletedDays / current.totalDays) * 100));
  const nextStreak = current.streak + 1;
  const entry = {
    id: makeId('act'),
    type: 'checkin',
    label: `Marked day ${nextCompletedDays} of ${current.totalDays} (${nextPct}%)`,
    date: today,
    prevCompletedDays: current.completedDays,
    prevProgressPercent: current.progressPercent,
    prevStreak: current.streak
  };
  const nextActivity = [entry, ...existingActivity].slice(0, 30);

  await pool.query(
    'UPDATE goals SET completeddays = $1, progresspercent = $2, streak = $3, recentactivity = $4::jsonb WHERE id = $5',
    [nextCompletedDays, nextPct, nextStreak, JSON.stringify(nextActivity), id]
  );

  return getGoalById(id);
}

async function syncGoalTasksForDate(date = lagosTodayKey()) {
  const goalsRes = await pool.query("SELECT * FROM goals WHERE status != 'completed'");
  const dayIdx = weekdayIndex(date);

  for (const row of goalsRes.rows) {
    const goal = mapRawGoal(row);
    const items = goal.weeklyPlan[dayIdx] || [];
    for (let i = 0; i < items.length; i++) {
      const id = `gt_${goal.id}_${date}_${i}`;
      await pool.query(
        `INSERT INTO goal_task_completions (id, goalid, date, taskindex, title, done)
         VALUES ($1, $2, $3, $4, $5, false)
         ON CONFLICT (goalid, date, taskindex) DO UPDATE SET title = EXCLUDED.title`,
        [id, goal.id, date, i, items[i].title]
      );
    }
  }
}

async function listGoalTasksForDate(date = lagosTodayKey()) {
  await syncGoalTasksForDate(date);
  const res = await pool.query(
    `SELECT c.*, g.name AS goal_title, g.status AS goal_status
     FROM goal_task_completions c
     JOIN goals g ON g.id = c.goalid
     WHERE c.date = $1 AND g.status != 'completed'
     ORDER BY g.createdat DESC, c.taskindex ASC`,
    [date]
  );

  return res.rows.map(r => ({
    id: r.id,
    goalId: r.goalid,
    goalTitle: r.goal_title,
    date: r.date,
    taskIndex: r.taskindex,
    title: r.title,
    done: Boolean(r.done)
  }));
}

async function toggleGoalTask(id) {
  const existing = await pool.query('SELECT * FROM goal_task_completions WHERE id = $1', [id]);
  if (existing.rows.length === 0) throw new Error('Goal task not found.');
  const row = existing.rows[0];
  const nextDone = !row.done;

  await pool.query('UPDATE goal_task_completions SET done = $1 WHERE id = $2', [nextDone, id]);

  // Add subtle activity record on goal when completed
  const goalRow = await getRawGoalRow(row.goalid);
  if (goalRow && nextDone) {
    const goal = mapRawGoal(goalRow);
    const today = lagosTodayKey();
    const label = `Finished: ${row.title}`;
    const alreadyLogged = goal.recentActivity.some(a => a.date === today && a.label === label);
    if (!alreadyLogged) {
      const nextActivity = [{ id: makeId('act'), label, date: today }, ...goal.recentActivity].slice(0, 20);
      await pool.query('UPDATE goals SET recentactivity = $1::jsonb WHERE id = $2', [
        JSON.stringify(nextActivity),
        goal.id
      ]);
    }
  }

  const list = await listGoalTasksForDate(row.date);
  return list.find(item => item.id === id) || null;
}

// --- TASKS ---
async function autoPullDueTasks() {
  const today = lagosTodayKey();
  await pool.query(
    `UPDATE tasks SET targetday = $1
     WHERE status != 'done' AND (targetday = 'today' OR (targetday ~ '^\\d{4}-\\d{2}-\\d{2}$' AND targetday < $1))`,
    [today]
  );
}

async function listTasks() {
  await autoPullDueTasks();
  const res = await pool.query('SELECT * FROM tasks');
  return res.rows.map(mapTask);
}

async function createTask(input) {
  const title = cleanString(input.title, 'Task title', { required: true, max: 140 });
  const priority = cleanPriority(input.priority, 'med');
  const due = cleanDate(input.due || input.targetDay, 'Due date', { fallback: lagosTodayKey() });
  const estimatedMinutes = cleanInt(input.estimatedMinutes ?? input.minutes, 'Estimated minutes', {
    min: 0,
    max: 480,
    fallback: 0
  });
  const spentMinutes = cleanInt(input.spentMinutes ?? input.timeSpent, 'Time spent', {
    min: 0,
    max: 1440,
    fallback: 0
  });
  const goalId = input.goalId ? cleanString(input.goalId, 'Goal ID', { max: 255 }) : null;
  const id = input.id && typeof input.id === 'string' ? input.id : makeId('t');
  const status = input.done || input.status === 'done' ? 'done' : 'todo';
  const completedOn = status === 'done' ? lagosTodayKey() : null;
  const createdAt = Date.now();

  const res = await pool.query(
    `INSERT INTO tasks (id, goalid, title, priority, targetday, estimatedminutes, spentminutes, status, completedon, createdat)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [id, goalId, title, priority, due, estimatedMinutes, spentMinutes, status, completedOn, createdAt]
  );
  return mapTask(res.rows[0]);
}

async function updateTask(id, updates) {
  const existingRow = await getRawTaskRow(id);
  if (!existingRow) throw new Error('Task not found.');
  const existing = mapTask(existingRow);

  const fields = [];
  const values = [];
  let idx = 1;
  const push = (col, val) => {
    fields.push(`${col} = $${idx++}`);
    values.push(val);
  };

  if (updates.title !== undefined) {
    push('title', cleanString(updates.title, 'Task title', { required: true, max: 140 }));
  }
  if (updates.priority !== undefined) {
    push('priority', cleanPriority(updates.priority, existing.priority));
  }
  if (updates.due !== undefined || updates.targetDay !== undefined) {
    push('targetday', cleanDate(updates.due ?? updates.targetDay, 'Due date', { required: true }));
  }
  if (updates.estimatedMinutes !== undefined || updates.minutes !== undefined) {
    push(
      'estimatedminutes',
      cleanInt(updates.estimatedMinutes ?? updates.minutes, 'Estimated minutes', { min: 0, max: 480 })
    );
  }
  if (updates.spentMinutes !== undefined || updates.timeSpent !== undefined) {
    push(
      'spentminutes',
      cleanInt(updates.spentMinutes ?? updates.timeSpent, 'Time spent', { min: 0, max: 1440 })
    );
  }
  if (updates.done !== undefined || updates.status !== undefined) {
    const nextDone = updates.done !== undefined ? Boolean(updates.done) : String(updates.status).toLowerCase() === 'done';
    push('status', nextDone ? 'done' : 'todo');
    push('completedon', nextDone ? updates.completedOn || lagosTodayKey() : null);
  }

  if (fields.length === 0) return existing;
  values.push(id);
  const res = await pool.query(`UPDATE tasks SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`, values);
  return mapTask(res.rows[0]);
}

async function deleteTask(id) {
  const existing = await getRawTaskRow(id);
  if (!existing) throw new Error('Task not found.');
  await pool.query('DELETE FROM tasks WHERE id = $1', [id]);
  return { success: true, deletedId: id };
}

// --- REMINDERS ---
async function listReminders() {
  const res = await pool.query('SELECT * FROM reminders ORDER BY createdat DESC');
  return res.rows.map(mapReminder);
}

async function createReminder(input) {
  const text = cleanString(input.text || input.title, 'Reminder text', { required: true, max: 200 });
  const time = cleanTime(input.time);
  const id = input.id && typeof input.id === 'string' ? input.id : makeId('r');
  const createdAt = input.createdAt || new Date().toISOString();
  const completed = Boolean(input.done || input.completed);
  const completedOn = completed ? lagosTodayKey() : null;

  const res = await pool.query(
    `INSERT INTO reminders (id, text, time, completed, completedon, createdat)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [id, text, time, completed, completedOn, createdAt]
  );
  return mapReminder(res.rows[0]);
}

async function updateReminder(id, updates) {
  const existingRow = await getRawReminderRow(id);
  if (!existingRow) throw new Error('Reminder not found.');
  const existing = mapReminder(existingRow);

  const fields = [];
  const values = [];
  let idx = 1;
  const push = (col, val) => {
    fields.push(`${col} = $${idx++}`);
    values.push(val);
  };

  if (updates.text !== undefined || updates.title !== undefined) {
    push('text', cleanString(updates.text ?? updates.title, 'Reminder text', { required: true, max: 200 }));
  }
  if (updates.time !== undefined) {
    push('time', cleanTime(updates.time));
  }
  if (updates.done !== undefined || updates.completed !== undefined) {
    const nextDone = updates.done !== undefined ? Boolean(updates.done) : Boolean(updates.completed);
    push('completed', nextDone);
    push('completedon', nextDone ? lagosTodayKey() : null);
  }

  if (fields.length === 0) return existing;
  values.push(id);
  const res = await pool.query(`UPDATE reminders SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`, values);
  return mapReminder(res.rows[0]);
}

async function deleteReminder(id) {
  const existing = await getRawReminderRow(id);
  if (!existing) throw new Error('Reminder not found.');
  await pool.query('DELETE FROM reminders WHERE id = $1', [id]);
  return { success: true, deletedId: id };
}

// --- SETTINGS ---
const ALLOWED_LOCK_MODES = new Set(['immediately', '1min', '5min', 'never']);

async function getSettings() {
  const res = await pool.query('SELECT key, value FROM app_settings');
  const map = {};
  res.rows.forEach(r => {
    map[r.key] = r.value;
  });
  return {
    theme: map.theme === 'light' ? 'light' : 'dark',
    notifications: map.notifications === 'true',
    lockMode: ALLOWED_LOCK_MODES.has(map.lockMode) ? map.lockMode : 'immediately'
  };
}

async function updateSettings(updates) {
  if (updates.theme !== undefined) {
    const t = String(updates.theme).toLowerCase();
    if (t !== 'dark' && t !== 'light') throw new Error('Theme must be dark or light.');
    await pool.query(
      `INSERT INTO app_settings (key, value) VALUES ('theme', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [t]
    );
  }
  if (updates.notifications !== undefined) {
    const n = Boolean(updates.notifications);
    await pool.query(
      `INSERT INTO app_settings (key, value) VALUES ('notifications', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [String(n)]
    );
  }
  if (updates.lockMode !== undefined) {
    const lm = String(updates.lockMode).trim();
    if (!ALLOWED_LOCK_MODES.has(lm)) {
      throw new Error('lockMode must be immediately, 1min, 5min, or never.');
    }
    await pool.query(
      `INSERT INTO app_settings (key, value) VALUES ('lockMode', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [lm]
    );
  }
  return getSettings();
}

// --- COMBINED STATE & WORKLOAD CHECK ---
async function getWeekHistory(today = lagosTodayKey()) {
  const [tasksRes, compRes] = await Promise.all([
    pool.query("SELECT completedon FROM tasks WHERE status = 'done' AND completedon IS NOT NULL"),
    pool.query('SELECT date FROM goal_task_completions WHERE done = true')
  ]);

  const counts = {};
  tasksRes.rows.forEach(r => {
    const d = r.completedon;
    counts[d] = (counts[d] || 0) + 1;
  });
  compRes.rows.forEach(r => {
    const d = r.date;
    counts[d] = (counts[d] || 0) + 1;
  });

  return lastSevenDayKeys(today).map(day => ({
    ...day,
    count: counts[day.key] || 0,
    isToday: day.key === today
  }));
}

async function analyzeWorkload(targetDate = lagosTodayKey()) {
  const [{ goals }, tasks, goalTasks] = await Promise.all([
    listGoals(),
    listTasks(),
    listGoalTasksForDate(targetDate)
  ]);

  const openOnDate = tasks.filter(t => !t.done && t.due === targetDate);
  const highPriority = openOnDate.filter(t => t.priority === 'high');
  const openGoalTasks = goalTasks.filter(gt => !gt.done);
  const totalOpenItems = openOnDate.length + openGoalTasks.length;

  const warnings = [];
  if (totalOpenItems >= 8) {
    warnings.push(`${formatDateShort(targetDate)} looks heavy: ${totalOpenItems} open items (${openOnDate.length} tasks + ${openGoalTasks.length} goal tasks).`);
  }
  if (highPriority.length >= 4) {
    warnings.push(`You have ${highPriority.length} high-priority tasks scheduled for ${formatDateShort(targetDate)}.`);
  }
  const behindGoals = goals.filter(g => g.paceStatus === 'behind');
  if (behindGoals.length > 0) {
    warnings.push(`${behindGoals.length} goal${behindGoals.length === 1 ? ' is' : 's are'} behind pace: ${behindGoals.map(g => g.title).join(', ')}.`);
  }

  // Check if any weekday in any goal's weekly plan looks crowded
  WEEKDAY_SHORT.forEach((dayName, idx) => {
    let count = 0;
    goals.forEach(g => {
      count += (g.weeklyPlan[idx] || []).length;
    });
    if (count >= 5) {
      warnings.push(`${dayName}s look heavy with ${count} recurring goal tasks across your active goals.`);
    }
  });

  return {
    date: targetDate,
    openTasksCount: openOnDate.length,
    openGoalTasksCount: openGoalTasks.length,
    totalOpenItems,
    highPriorityCount: highPriority.length,
    behindGoals: behindGoals.map(g => ({ id: g.id, title: g.title, progressPercent: g.progressPercent, daysLeft: g.daysLeft })),
    isHeavy: warnings.length > 0,
    warnings
  };
}

// --- INVERSE / UNDO ENGINE ---
async function applyInverseOps(inverseOps = []) {
  for (const op of inverseOps) {
    if (op.type === 'delete_goal') {
      await pool.query('DELETE FROM goals WHERE id = $1', [op.id]);
    } else if (op.type === 'restore_goal_row' && op.row) {
      const r = op.row;
      await pool.query(
        `INSERT INTO goals (
          id, name, description, startdate, deadline, totalplannedminutes, currentdailycapacitymin,
          createdat, status, completedat, totaldays, progresspercent, weeklyplan, completeddays, streak, recentactivity
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15,$16::jsonb)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          startdate = EXCLUDED.startdate,
          deadline = EXCLUDED.deadline,
          status = EXCLUDED.status,
          completedat = EXCLUDED.completedat,
          totaldays = EXCLUDED.totaldays,
          progresspercent = EXCLUDED.progresspercent,
          weeklyplan = EXCLUDED.weeklyplan,
          completeddays = EXCLUDED.completeddays,
          streak = EXCLUDED.streak,
          recentactivity = EXCLUDED.recentactivity`,
        [
          r.id,
          r.name,
          r.description || '',
          r.startdate,
          r.deadline,
          r.totalplannedminutes || 100,
          r.currentdailycapacitymin || 100,
          r.createdat,
          r.status || 'active',
          r.completedat || null,
          r.totaldays || null,
          r.progresspercent ?? null,
          JSON.stringify(normalizeWeeklyPlan(r.weeklyplan)),
          r.completeddays || 0,
          r.streak || 0,
          JSON.stringify(parseJsonArray(r.recentactivity))
        ]
      );
      await syncGoalTasksForDate(lagosTodayKey());
    } else if (op.type === 'delete_task') {
      await pool.query('DELETE FROM tasks WHERE id = $1', [op.id]);
    } else if (op.type === 'restore_task_row' && op.row) {
      const r = op.row;
      await pool.query(
        `INSERT INTO tasks (id, goalid, title, priority, targetday, estimatedminutes, spentminutes, status, completedon, createdat)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO UPDATE SET
           goalid = EXCLUDED.goalid,
           title = EXCLUDED.title,
           priority = EXCLUDED.priority,
           targetday = EXCLUDED.targetday,
           estimatedminutes = EXCLUDED.estimatedminutes,
           spentminutes = EXCLUDED.spentminutes,
           status = EXCLUDED.status,
           completedon = EXCLUDED.completedon`,
        [
          r.id,
          r.goalid || null,
          r.title,
          r.priority,
          r.targetday,
          r.estimatedminutes || 0,
          r.spentminutes || 0,
          r.status,
          r.completedon || null,
          r.createdat || Date.now()
        ]
      );
    } else if (op.type === 'delete_reminder') {
      await pool.query('DELETE FROM reminders WHERE id = $1', [op.id]);
    } else if (op.type === 'restore_reminder_row' && op.row) {
      const r = op.row;
      await pool.query(
        `INSERT INTO reminders (id, text, time, completed, completedon, createdat)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (id) DO UPDATE SET
           text = EXCLUDED.text,
           time = EXCLUDED.time,
           completed = EXCLUDED.completed,
           completedon = EXCLUDED.completedon`,
        [r.id, r.text, r.time || '', Boolean(r.completed), r.completedon || null, r.createdat]
      );
    } else if (op.type === 'restore_settings' && op.settings) {
      await updateSettings(op.settings);
    }
  }
}

module.exports = {
  makeId,
  cleanString,
  cleanPriority,
  cleanDate,
  cleanTime,
  cleanInt,
  normalizeWeeklyPlan,
  getRawGoalRow,
  getRawTaskRow,
  getRawReminderRow,
  listGoals,
  getGoalById,
  createGoal,
  updateGoal,
  checkInGoal,
  deleteGoal,
  listGoalTasksForDate,
  toggleGoalTask,
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  listReminders,
  createReminder,
  updateReminder,
  deleteReminder,
  getSettings,
  updateSettings,
  getWeekHistory,
  analyzeWorkload,
  applyInverseOps
};
