const { pool } = require('../database');
const actions = require('./actions');
const {
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
  lagosTodayKey,
  lagosTimeHHMM,
  lagosShiftKey,
  weekdayIndex,
  formatDateLong,
  formatDateShort,
  formatTime12
} = require('./lagosDates');

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

function getGeminiConfig() {
  return {
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL
  };
}

// --- TOOL DECLARATIONS (GEMINI FUNCTION CALLING) ---
const TOOL_DECLARATIONS = [
  {
    name: 'get_overview',
    description: 'Get a fresh snapshot of all active goals, 25-day goal history, today\'s goal tasks, tasks, reminders, settings, and workload warnings.',
    parameters: { type: 'OBJECT', properties: {} }
  },
  {
    name: 'check_workload',
    description: 'Analyze whether a specific date (YYYY-MM-DD, defaults to today in Africa/Lagos) or weekly plan looks too heavy.',
    parameters: {
      type: 'OBJECT',
      properties: {
        date: { type: 'STRING', description: 'YYYY-MM-DD date to check.' }
      }
    }
  },
  {
    name: 'create_goal',
    description: 'Create a new goal. Goals use days and a 0-100% progress slider (no minutes). weeklyPlan has 7 arrays (Monday=0 through Sunday=6) of task titles.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING', description: 'Short goal name.' },
        description: { type: 'STRING', description: 'Optional description.' },
        totalDays: { type: 'INTEGER', description: 'Goal duration in days (1-730).' },
        weeklyPlan: {
          type: 'ARRAY',
          description: '7 arrays (Mon..Sun). Each inner array holds task title strings for that day. Empty array means free/rest day.',
          items: { type: 'ARRAY', items: { type: 'STRING' } }
        }
      },
      required: ['title', 'totalDays']
    }
  },
  {
    name: 'update_goal',
    description: 'Edit an existing goal: title, description, totalDays, progressPercent (0-100 slider), weeklyPlan (7 arrays Mon..Sun), or mark completed.',
    parameters: {
      type: 'OBJECT',
      properties: {
        goalId: { type: 'STRING', description: 'Exact goal ID from the snapshot.' },
        title: { type: 'STRING' },
        description: { type: 'STRING' },
        totalDays: { type: 'INTEGER' },
        progressPercent: { type: 'INTEGER', description: '0 to 100 slider percentage.' },
        weeklyPlan: {
          type: 'ARRAY',
          description: '7 arrays (Mon..Sun) of task title strings.',
          items: { type: 'ARRAY', items: { type: 'STRING' } }
        },
        status: { type: 'STRING', enum: ['active', 'completed'] }
      },
      required: ['goalId']
    }
  },
  {
    name: 'check_in_goal',
    description: 'Mark a goal done for today (automatically advances completedDays by 1 and moves the progress slider forward based on totalDays). Pass undo=true to unmark today.',
    parameters: {
      type: 'OBJECT',
      properties: {
        goalId: { type: 'STRING', description: 'Exact goal ID from the snapshot.' },
        undo: { type: 'BOOLEAN', description: 'Optional: true to undo today\'s check-in.' }
      },
      required: ['goalId']
    }
  },
  {
    name: 'restore_goal',
    description: 'Restore a completed goal from history back to active.',
    parameters: {
      type: 'OBJECT',
      properties: {
        goalId: { type: 'STRING', description: 'Exact goal ID from history.' }
      },
      required: ['goalId']
    }
  },
  {
    name: 'delete_goal',
    description: 'Delete a goal (always requires user confirmation).',
    parameters: {
      type: 'OBJECT',
      properties: {
        goalId: { type: 'STRING', description: 'Exact goal ID.' }
      },
      required: ['goalId']
    }
  },
  {
    name: 'create_task',
    description: 'Add a new personal task. Use Africa/Lagos YYYY-MM-DD dates for due.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' },
        priority: { type: 'STRING', enum: ['high', 'med', 'low'] },
        due: { type: 'STRING', description: 'YYYY-MM-DD date ("today" or "tomorrow" also allowed).' },
        estimatedMinutes: { type: 'INTEGER', description: 'Optional estimate in minutes (0-480).' }
      },
      required: ['title']
    }
  },
  {
    name: 'update_task',
    description: 'Edit, complete, restore, move to another day, change priority, or update time spent on an existing task.',
    parameters: {
      type: 'OBJECT',
      properties: {
        taskId: { type: 'STRING', description: 'Exact task ID from snapshot.' },
        title: { type: 'STRING' },
        priority: { type: 'STRING', enum: ['high', 'med', 'low'] },
        due: { type: 'STRING', description: 'YYYY-MM-DD date.' },
        done: { type: 'BOOLEAN' },
        timeSpent: { type: 'INTEGER', description: 'Time spent in minutes (0-1440).' },
        estimatedMinutes: { type: 'INTEGER' }
      },
      required: ['taskId']
    }
  },
  {
    name: 'delete_task',
    description: 'Delete a task (always requires user confirmation).',
    parameters: {
      type: 'OBJECT',
      properties: {
        taskId: { type: 'STRING', description: 'Exact task ID.' }
      },
      required: ['taskId']
    }
  },
  {
    name: 'create_reminder',
    description: 'Add a new reminder with optional 24-hour HH:MM time (Africa/Lagos).',
    parameters: {
      type: 'OBJECT',
      properties: {
        text: { type: 'STRING' },
        time: { type: 'STRING', description: 'Optional 24-hour HH:MM format, e.g. 15:00.' }
      },
      required: ['text']
    }
  },
  {
    name: 'update_reminder',
    description: 'Edit, complete, or restore an existing reminder.',
    parameters: {
      type: 'OBJECT',
      properties: {
        reminderId: { type: 'STRING', description: 'Exact reminder ID.' },
        text: { type: 'STRING' },
        time: { type: 'STRING', description: 'Optional 24-hour HH:MM format, or empty string to clear.' },
        done: { type: 'BOOLEAN' }
      },
      required: ['reminderId']
    }
  },
  {
    name: 'delete_reminder',
    description: 'Delete a reminder (always requires user confirmation).',
    parameters: {
      type: 'OBJECT',
      properties: {
        reminderId: { type: 'STRING', description: 'Exact reminder ID.' }
      },
      required: ['reminderId']
    }
  },
  {
    name: 'update_settings',
    description: 'Change app appearance (dark or light theme), browser notifications on/off, or auto-lock mode.',
    parameters: {
      type: 'OBJECT',
      properties: {
        theme: { type: 'STRING', enum: ['dark', 'light'] },
        notifications: { type: 'BOOLEAN' },
        lockMode: { type: 'STRING', enum: ['immediately', '1min', '5min', 'never'] }
      }
    }
  }
];

const READ_TOOLS = new Set(['get_overview', 'check_workload']);
const DELETE_TOOLS = new Set(['delete_goal', 'delete_task', 'delete_reminder']);

// --- BUILD COMPACT SNAPSHOT FOR SYSTEM PROMPT ---
async function buildContextSnapshot() {
  const today = lagosTodayKey();
  const tomorrow = lagosShiftKey(1);
  const nowTime = lagosTimeHHMM();
  const [{ goals, history }, tasks, goalTasks, reminders, settings, workload] = await Promise.all([
    actions.listGoals(),
    actions.listTasks(),
    actions.listGoalTasksForDate(today),
    actions.listReminders(),
    actions.getSettings(),
    actions.analyzeWorkload(today)
  ]);

  return {
    today,
    todayLong: formatDateLong(today),
    tomorrow,
    currentTimeLagos: nowTime,
    todayWeekday: WEEKDAY_LONG[weekdayIndex(today)],
    todayWeekdayIndexMon0: weekdayIndex(today),
    settings,
    workloadWarnings: workload.warnings,
    activeGoals: goals.map(g => ({
      id: g.id,
      title: g.title,
      description: g.description,
      progressPercent: g.progressPercent,
      completedDays: g.completedDays,
      totalDays: g.totalDays,
      daysLeft: g.daysLeft,
      streak: g.streak,
      paceStatus: g.paceStatus,
      deadline: g.deadline,
      weeklyPlan: g.weeklyPlan.map((arr, i) => ({
        day: WEEKDAY_SHORT[i],
        tasks: arr.map(t => t.title)
      }))
    })),
    historyGoalsLast25Days: history.map(g => ({
      id: g.id,
      title: g.title,
      totalDays: g.totalDays,
      completedOn: g.completedOn
    })),
    todaysGoalTasks: goalTasks.map(gt => ({
      id: gt.id,
      goalId: gt.goalId,
      goalTitle: gt.goalTitle,
      title: gt.title,
      done: gt.done
    })),
    tasks: tasks.map(t => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      due: t.due,
      done: t.done,
      timeSpent: t.timeSpent,
      completedOn: t.completedOn || null
    })),
    reminders: reminders.map(r => ({
      id: r.id,
      text: r.text,
      time: r.time || null,
      done: r.done
    }))
  };
}

function buildSystemInstruction(snapshot) {
  return [
    'You are the Apexx Tracker AI Assistant. You help the user manage their personal goals, tasks, reminders, and settings inside the app.',
    `Current Nigeria time (Africa/Lagos): ${snapshot.todayLong} (${snapshot.today}), ${snapshot.currentTimeLagos}. Tomorrow is ${snapshot.tomorrow}. Weekday index (Mon=0..Sun=6) is ${snapshot.todayWeekdayIndexMon0} (${snapshot.todayWeekday}).`,
    'RULES:',
    '1. Always use Africa/Lagos dates for "today", "tomorrow", and weekdays.',
    '2. Goals use days and a 0-100% progress slider — NEVER mention or ask for minutes for goals.',
    '3. Only refer to items that exist in the snapshot below. Use exact IDs when calling tools.',
    '4. If a user request is unclear, ambiguous, or matches more than one item (e.g. "delete my task" when multiple exist), DO NOT call a write tool. Instead, ask a short, friendly clarifying question listing the matching items.',
    '5. When answering questions ("what\'s left today?", "which goal am I behind on?"), give a concise, warm, accurate summary from the real data.',
    '6. If the user\'s day or a requested plan looks too heavy (check workloadWarnings or count items), kindly warn them and suggest lightening it or spreading tasks out.',
    '7. Never claim a delete or multi-item change has already happened — those go through a confirmation preview card first.',
    '8. Keep replies brief, friendly, and plain-spoken.',
    '',
    'CURRENT APP DATA (JSON):',
    JSON.stringify(snapshot)
  ].join('\n');
}

// --- FORMAT HUMAN-READABLE PREVIEW FOR ONE WRITE CALL ---
async function describeWriteCall(call) {
  const args = call.args || {};
  switch (call.name) {
    case 'create_goal':
      return {
        heading: 'New goal',
        title: String(args.title || 'Goal'),
        details: [
          { label: 'Length', value: `${args.totalDays || 14} days` },
          ...(args.description ? [{ label: 'Note', value: String(args.description) }] : [])
        ]
      };
    case 'update_goal': {
      const g = await actions.getGoalById(args.goalId);
      const details = [];
      if (args.title) details.push({ label: 'New name', value: String(args.title) });
      if (args.totalDays !== undefined) details.push({ label: 'Length', value: `${args.totalDays} days` });
      if (args.progressPercent !== undefined) details.push({ label: 'Progress', value: `${args.progressPercent}%` });
      if (args.weeklyPlan) details.push({ label: 'Weekly plan', value: 'Updated 7-day plan' });
      if (args.status) details.push({ label: 'Status', value: args.status });
      return {
        heading: 'Update goal',
        title: g?.title || args.title || 'Goal',
        details
      };
    }
    case 'check_in_goal': {
      const g = await actions.getGoalById(args.goalId);
      return {
        heading: args.undo ? 'Undo today check-in' : 'Mark goal for today',
        title: g?.title || 'Goal',
        details: g
          ? [{ label: 'Progress', value: `${g.progressPercent}% → ${args.undo ? 'previous' : `${g.nextProgressPercent}%`}` }]
          : []
      };
    }
    case 'restore_goal': {
      const g = await actions.getGoalById(args.goalId);
      return {
        heading: 'Restore goal',
        title: g?.title || 'Goal',
        details: [{ label: 'Status', value: 'Back to active' }]
      };
    }
    case 'delete_goal': {
      const g = await actions.getGoalById(args.goalId);
      return {
        heading: 'Delete goal',
        title: g?.title || 'Goal',
        details: [{ label: 'Warning', value: 'Removes this goal and its daily tasks' }]
      };
    }
    case 'create_task':
      return {
        heading: 'New task',
        title: String(args.title || 'Task'),
        details: [
          { label: 'Due', value: args.due ? formatDateShort(args.due) : 'Today' },
          { label: 'Priority', value: args.priority === 'high' ? 'High' : args.priority === 'low' ? 'Low' : 'Medium' }
        ]
      };
    case 'update_task': {
      const row = await actions.getRawTaskRow(args.taskId);
      const details = [];
      if (args.title) details.push({ label: 'Title', value: String(args.title) });
      if (args.priority) details.push({ label: 'Priority', value: args.priority });
      if (args.due) details.push({ label: 'Due', value: formatDateShort(args.due) });
      if (args.done !== undefined) details.push({ label: 'Status', value: args.done ? 'Done' : 'Not done' });
      if (args.timeSpent !== undefined) details.push({ label: 'Time spent', value: `${args.timeSpent} min` });
      return {
        heading: 'Update task',
        title: row?.title || args.title || 'Task',
        details
      };
    }
    case 'delete_task': {
      const row = await actions.getRawTaskRow(args.taskId);
      return {
        heading: 'Delete task',
        title: row?.title || 'Task',
        details: [{ label: 'Action', value: 'Permanently delete' }]
      };
    }
    case 'create_reminder':
      return {
        heading: 'New reminder',
        title: String(args.text || 'Reminder'),
        details: [{ label: 'Time', value: args.time ? formatTime12(args.time) || args.time : 'Anytime' }]
      };
    case 'update_reminder': {
      const row = await actions.getRawReminderRow(args.reminderId);
      const details = [];
      if (args.text) details.push({ label: 'Text', value: String(args.text) });
      if (args.time !== undefined) details.push({ label: 'Time', value: args.time ? formatTime12(args.time) || args.time : 'Anytime' });
      if (args.done !== undefined) details.push({ label: 'Status', value: args.done ? 'Completed' : 'Pending' });
      return {
        heading: 'Update reminder',
        title: row?.text || args.text || 'Reminder',
        details
      };
    }
    case 'delete_reminder': {
      const row = await actions.getRawReminderRow(args.reminderId);
      return {
        heading: 'Delete reminder',
        title: row?.text || 'Reminder',
        details: [{ label: 'Action', value: 'Permanently delete' }]
      };
    }
    case 'update_settings': {
      const details = [];
      if (args.theme) details.push({ label: 'Theme', value: args.theme === 'dark' ? 'Dark' : 'Light' });
      if (args.notifications !== undefined) details.push({ label: 'Notifications', value: args.notifications ? 'On' : 'Off' });
      if (args.lockMode !== undefined) details.push({ label: 'Auto-lock', value: args.lockMode });
      return {
        heading: 'Update settings',
        title: 'App settings',
        details
      };
    }
    default:
      return { heading: 'Change', title: call.name, details: [] };
  }
}

// --- EXECUTE ONE VALIDATED WRITE CALL + CAPTURE UNDO ---
async function executeWriteCall(call) {
  const args = call.args || {};

  switch (call.name) {
    case 'create_goal': {
      const created = await actions.createGoal(args);
      return {
        summary: `Created goal “${created.title}” (${created.totalDays} days).`,
        inverseOps: [{ type: 'delete_goal', id: created.id }],
        result: created
      };
    }
    case 'update_goal': {
      const before = await actions.getRawGoalRow(args.goalId);
      if (!before) throw new Error('Goal not found.');
      const updated = await actions.updateGoal(args.goalId, args);
      const parts = [];
      if (args.title) parts.push(`renamed to “${updated.title}”`);
      if (args.progressPercent !== undefined) parts.push(`progress set to ${updated.progressPercent}%`);
      if (args.totalDays !== undefined) parts.push(`length set to ${updated.totalDays} days`);
      if (args.weeklyPlan) parts.push('weekly plan updated');
      if (args.status === 'completed') parts.push('marked completed');
      if (args.status === 'active') parts.push('moved to active');
      return {
        summary: `Updated “${updated.title}”${parts.length ? `: ${parts.join(', ')}` : ''}.`,
        inverseOps: [{ type: 'restore_goal_row', row: before }],
        result: updated
      };
    }
    case 'check_in_goal': {
      const before = await actions.getRawGoalRow(args.goalId);
      if (!before) throw new Error('Goal not found.');
      const updated = await actions.checkInGoal(args.goalId, { undo: Boolean(args.undo) });
      return {
        summary: args.undo
          ? `Unmarked today for “${updated.title}” (now ${updated.progressPercent}%).`
          : `Marked “${updated.title}” for today! Now at day ${updated.completedDays}/${updated.totalDays} (${updated.progressPercent}%).`,
        inverseOps: [{ type: 'restore_goal_row', row: before }],
        result: updated
      };
    }
    case 'restore_goal': {
      const before = await actions.getRawGoalRow(args.goalId);
      if (!before) throw new Error('Goal not found.');
      const updated = await actions.updateGoal(args.goalId, { status: 'active' });
      return {
        summary: `Restored “${updated.title}” from history.`,
        inverseOps: [{ type: 'restore_goal_row', row: before }],
        result: updated
      };
    }
    case 'delete_goal': {
      const before = await actions.getRawGoalRow(args.goalId);
      if (!before) throw new Error('Goal not found.');
      await actions.deleteGoal(args.goalId);
      return {
        summary: `Deleted goal “${before.name}”.`,
        inverseOps: [{ type: 'restore_goal_row', row: before }],
        result: { deletedId: args.goalId }
      };
    }
    case 'create_task': {
      const created = await actions.createTask(args);
      const today = lagosTodayKey();
      const tomorrow = lagosShiftKey(1);
      const when = created.due === today ? 'today' : created.due === tomorrow ? 'tomorrow' : formatDateShort(created.due);
      return {
        summary: `Added task “${created.title}” for ${when} (${created.priority} priority).`,
        inverseOps: [{ type: 'delete_task', id: created.id }],
        result: created
      };
    }
    case 'update_task': {
      const before = await actions.getRawTaskRow(args.taskId);
      if (!before) throw new Error('Task not found.');
      const updated = await actions.updateTask(args.taskId, args);
      const parts = [];
      if (args.title) parts.push(`renamed to “${updated.title}”`);
      if (args.priority) parts.push(`${updated.priority} priority`);
      if (args.due) parts.push(`moved to ${formatDateShort(updated.due)}`);
      if (args.done === true) parts.push('marked done');
      if (args.done === false) parts.push('reopened');
      if (args.timeSpent !== undefined) parts.push(`time spent set to ${updated.timeSpent} min`);
      return {
        summary: `Updated task “${updated.title}”${parts.length ? `: ${parts.join(', ')}` : ''}.`,
        inverseOps: [{ type: 'restore_task_row', row: before }],
        result: updated
      };
    }
    case 'delete_task': {
      const before = await actions.getRawTaskRow(args.taskId);
      if (!before) throw new Error('Task not found.');
      await actions.deleteTask(args.taskId);
      return {
        summary: `Deleted task “${before.title}”.`,
        inverseOps: [{ type: 'restore_task_row', row: before }],
        result: { deletedId: args.taskId }
      };
    }
    case 'create_reminder': {
      const created = await actions.createReminder(args);
      return {
        summary: `Added reminder “${created.text}”${created.time ? ` at ${formatTime12(created.time)}` : ''}.`,
        inverseOps: [{ type: 'delete_reminder', id: created.id }],
        result: created
      };
    }
    case 'update_reminder': {
      const before = await actions.getRawReminderRow(args.reminderId);
      if (!before) throw new Error('Reminder not found.');
      const updated = await actions.updateReminder(args.reminderId, args);
      const parts = [];
      if (args.text) parts.push(`text updated`);
      if (args.time !== undefined) parts.push(updated.time ? `time set to ${formatTime12(updated.time)}` : 'time cleared');
      if (args.done === true) parts.push('marked completed');
      if (args.done === false) parts.push('restored to pending');
      return {
        summary: `Updated reminder “${updated.text}”${parts.length ? `: ${parts.join(', ')}` : ''}.`,
        inverseOps: [{ type: 'restore_reminder_row', row: before }],
        result: updated
      };
    }
    case 'delete_reminder': {
      const before = await actions.getRawReminderRow(args.reminderId);
      if (!before) throw new Error('Reminder not found.');
      await actions.deleteReminder(args.reminderId);
      return {
        summary: `Deleted reminder “${before.text}”.`,
        inverseOps: [{ type: 'restore_reminder_row', row: before }],
        result: { deletedId: args.reminderId }
      };
    }
    case 'update_settings': {
      const before = await actions.getSettings();
      const updated = await actions.updateSettings(args);
      const parts = [];
      if (args.theme !== undefined) parts.push(`theme set to ${updated.theme}`);
      if (args.notifications !== undefined) parts.push(`notifications turned ${updated.notifications ? 'on' : 'off'}`);
      if (args.lockMode !== undefined) parts.push(`auto-lock set to ${updated.lockMode}`);
      return {
        summary: `Updated settings: ${parts.join(', ')}.`,
        inverseOps: [{ type: 'restore_settings', settings: before }],
        result: updated
      };
    }
    default:
      throw new Error(`Unknown action: ${call.name}`);
  }
}

// --- CALL GEMINI REST API ---
async function callGemini(contents, systemText) {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is missing on the server.');
    err.code = 'MISSING_KEY';
    throw err;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = {
    system_instruction: { parts: [{ text: systemText }] },
    contents,
    tools: [{ function_declarations: TOOL_DECLARATIONS }],
    generationConfig: { temperature: 0.3 }
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify(body)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = data?.error?.message || `Gemini API error (${res.status})`;
    const err = new Error(errMsg);
    if (res.status === 429 || data?.error?.status === 'RESOURCE_EXHAUSTED') {
      err.code = 'RATE_LIMIT';
    } else if (res.status === 401 || res.status === 403) {
      err.code = 'AUTH_ERROR';
    }
    throw err;
  }
  return data;
}

// --- CHAT PERSISTENCE ---
async function listChatMessages() {
  const res = await pool.query('SELECT * FROM chat_messages ORDER BY createdat ASC LIMIT 80');
  if (res.rows.length === 0) {
    return [
      {
        id: 'welcome',
        role: 'assistant',
        text: "Hey! I'm connected to your Apexx Tracker. Ask what's left today, add or update goals, tasks, and reminders, or change settings — I'll ask before deleting or making big changes."
      }
    ];
  }
  return res.rows.map(r => ({
    id: r.id,
    role: r.role,
    text: r.text,
    proposal: r.proposal || undefined,
    undoAction: r.undoaction || undefined,
    createdAt: Number(r.createdat)
  }));
}

async function saveChatMessage(msg) {
  const id = msg.id || actions.makeId('m');
  const createdAt = msg.createdAt || Date.now();
  await pool.query(
    `INSERT INTO chat_messages (id, role, text, proposal, undoaction, createdat)
     VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6)`,
    [
      id,
      msg.role,
      msg.text,
      msg.proposal ? JSON.stringify(msg.proposal) : null,
      msg.undoAction ? JSON.stringify(msg.undoAction) : null,
      createdAt
    ]
  );
  return { ...msg, id, createdAt };
}

async function clearChatMessages() {
  await pool.query('DELETE FROM chat_messages');
  return listChatMessages();
}

// --- MAIN ASSISTANT TURN ---
async function handleUserMessage(rawText) {
  const text = actions.cleanString(rawText, 'Message', { required: true, max: 1000 });
  const userMsg = await saveChatMessage({ role: 'user', text });

  const recentRows = await pool.query('SELECT role, text FROM chat_messages ORDER BY createdat DESC LIMIT 12');
  const rawHistory = recentRows.rows.reverse().map(r => ({
    role: r.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: r.text }]
  }));
  // Ensure history starts with a user turn and strictly alternates roles for Gemini
  const history = [];
  for (const turn of rawHistory) {
    if (history.length === 0 && turn.role !== 'user') continue;
    if (history.length > 0 && history[history.length - 1].role === turn.role) {
      history[history.length - 1].parts[0].text += `\n${turn.parts[0].text}`;
    } else {
      history.push(turn);
    }
  }

  const snapshot = await buildContextSnapshot();
  const systemText = buildSystemInstruction(snapshot);

  try {
    let contents = history;
    let modelData = await callGemini(contents, systemText);
    let candidate = modelData.candidates?.[0]?.content;
    let parts = candidate?.parts || [];
    let fnCalls = parts.filter(p => p.functionCall).map(p => p.functionCall);

    // Handle read-only tool calls in up to 2 rounds
    for (let round = 0; round < 2 && fnCalls.length > 0; round++) {
      const onlyReads = fnCalls.every(c => READ_TOOLS.has(c.name));
      if (!onlyReads) break;

      const responses = [];
      for (const call of fnCalls) {
        if (call.name === 'get_overview') {
          const fresh = await buildContextSnapshot();
          responses.push({
            functionResponse: {
              ...(call.id ? { id: call.id } : {}),
              name: call.name,
              response: { result: fresh }
            }
          });
        } else if (call.name === 'check_workload') {
          const result = await actions.analyzeWorkload(call.args?.date || lagosTodayKey());
          responses.push({
            functionResponse: {
              ...(call.id ? { id: call.id } : {}),
              name: call.name,
              response: { result }
            }
          });
        }
      }
      contents = [...contents, { role: 'model', parts }, { role: 'user', parts: responses }];
      modelData = await callGemini(contents, systemText);
      candidate = modelData.candidates?.[0]?.content;
      parts = candidate?.parts || [];
      fnCalls = parts.filter(p => p.functionCall).map(p => p.functionCall);
    }

    const writeCalls = fnCalls.filter(c => !READ_TOOLS.has(c.name));
    const modelText = parts.filter(p => p.text).map(p => p.text).join('\n').trim();

    // Case 1: Pure answer / clarifying question (no write calls)
    if (writeCalls.length === 0) {
      const assistantMsg = await saveChatMessage({
        role: 'assistant',
        text: modelText || "I'm not sure what you'd like to change. Could you tell me a bit more?"
      });
      return { userMessage: userMsg, assistantMessage: assistantMsg, changed: false };
    }

    // Case 2: Delete OR multiple changes -> Preview & Wait for Confirm!
    const hasDelete = writeCalls.some(c => DELETE_TOOLS.has(c.name));
    if (hasDelete || writeCalls.length > 1) {
      const previews = [];
      for (const call of writeCalls) {
        previews.push(await describeWriteCall(call));
      }

      const pendingId = actions.makeId('p');
      const heading =
        writeCalls.length > 1
          ? `${writeCalls.length} changes`
          : previews[0]?.heading || 'Confirm change';
      const title =
        writeCalls.length > 1
          ? previews.map(p => `${p.heading}: ${p.title}`).slice(0, 3).join(' · ')
          : previews[0]?.title || 'Confirm action';
      const details =
        writeCalls.length > 1
          ? previews.map((p, i) => ({ label: `${i + 1}. ${p.heading}`, value: p.title }))
          : previews[0]?.details || [];

      await pool.query(
        `INSERT INTO assistant_pending (id, heading, title, details, actions, status, createdat)
         VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,'pending',$6)`,
        [pendingId, heading, title, JSON.stringify(details), JSON.stringify(writeCalls), Date.now()]
      );

      const proposal = { id: pendingId, heading, title, details, status: 'pending' };
      const replyText =
        modelText ||
        (hasDelete
          ? 'Please confirm below before I delete anything.'
          : `I've lined up ${writeCalls.length} changes. Tap Confirm below to apply them.`);

      const assistantMsg = await saveChatMessage({
        role: 'assistant',
        text: replyText,
        proposal
      });
      return { userMessage: userMsg, assistantMessage: assistantMsg, changed: false };
    }

    // Case 3: Single small non-delete change -> execute now + attach Undo!
    const singleCall = writeCalls[0];
    let execResult;
    try {
      execResult = await executeWriteCall(singleCall);
    } catch (validationErr) {
      const assistantMsg = await saveChatMessage({
        role: 'assistant',
        text: `I couldn't do that: ${validationErr.message}`
      });
      return { userMessage: userMsg, assistantMessage: assistantMsg, changed: false };
    }

    const undoId = actions.makeId('u');
    await pool.query(
      `INSERT INTO assistant_undos (id, description, inverseops, used, createdat)
       VALUES ($1,$2,$3::jsonb,false,$4)`,
      [undoId, execResult.summary, JSON.stringify(execResult.inverseOps), Date.now()]
    );

    // Check workload warning if a task/goal was added or moved
    let warningText = '';
    if (['create_task', 'update_task', 'create_goal', 'update_goal'].includes(singleCall.name)) {
      const check = await actions.analyzeWorkload(singleCall.args?.due || lagosTodayKey());
      if (check.warnings.length > 0 && (singleCall.name === 'create_task' || singleCall.name === 'create_goal' || singleCall.args?.weeklyPlan)) {
        warningText = `\n\nHeads up: ${check.warnings[0]}`;
      }
    }

    const assistantMsg = await saveChatMessage({
      role: 'assistant',
      text: `${execResult.summary}${warningText}`,
      undoAction: { id: undoId, used: false }
    });

    return { userMessage: userMsg, assistantMessage: assistantMsg, changed: true };
  } catch (err) {
    let friendly = 'Sorry, the assistant hit a snag. Everything else in Apexx Tracker still works normally.';
    if (err.code === 'MISSING_KEY') {
      friendly = 'The AI assistant isn’t set up yet (missing GEMINI_API_KEY on the server). The rest of your app works normally.';
    } else if (err.code === 'RATE_LIMIT') {
      friendly = 'We hit the Gemini free-tier limit for now. Give it a little bit and try again — the rest of your app keeps working normally.';
    } else if (err.code === 'AUTH_ERROR') {
      friendly = 'The Gemini API key was rejected by Google. Double-check GEMINI_API_KEY on the server.';
    } else {
      console.error('[Assistant Error]', err.message);
    }
    const assistantMsg = await saveChatMessage({ role: 'assistant', text: friendly });
    return { userMessage: userMsg, assistantMessage: assistantMsg, changed: false, errorCode: err.code || 'ERROR' };
  }
}

async function resolvePendingProposal(proposalId, decision) {
  const res = await pool.query('SELECT * FROM assistant_pending WHERE id = $1', [proposalId]);
  if (res.rows.length === 0) throw new Error('Proposal not found.');
  const pending = res.rows[0];
  if (pending.status !== 'pending') throw new Error('This confirmation was already handled.');

  const msgRes = await pool.query(
    `SELECT id, proposal FROM chat_messages WHERE proposal->>'id' = $1 LIMIT 1`,
    [proposalId]
  );

  if (decision === 'cancel') {
    await pool.query("UPDATE assistant_pending SET status = 'canceled' WHERE id = $1", [proposalId]);
    if (msgRes.rows.length > 0) {
      const updatedProp = { ...msgRes.rows[0].proposal, status: 'canceled' };
      await pool.query('UPDATE chat_messages SET proposal = $1::jsonb WHERE id = $2', [
        JSON.stringify(updatedProp),
        msgRes.rows[0].id
      ]);
    }
    const followUp = await saveChatMessage({
      role: 'assistant',
      text: 'No problem — I left everything as it was.'
    });
    return { status: 'canceled', assistantMessage: followUp, changed: false };
  }

  // Execute all approved actions and capture combined undo!
  const actionList = Array.isArray(pending.actions) ? pending.actions : JSON.parse(pending.actions || '[]');
  const summaries = [];
  const inverseOps = [];

  for (const call of actionList) {
    const out = await executeWriteCall(call);
    summaries.push(out.summary);
    // Reverse order for clean multi-step undo
    inverseOps.unshift(...out.inverseOps);
  }

  await pool.query("UPDATE assistant_pending SET status = 'saved' WHERE id = $1", [proposalId]);
  if (msgRes.rows.length > 0) {
    const updatedProp = { ...msgRes.rows[0].proposal, status: 'saved' };
    await pool.query('UPDATE chat_messages SET proposal = $1::jsonb WHERE id = $2', [
      JSON.stringify(updatedProp),
      msgRes.rows[0].id
    ]);
  }

  const undoId = actions.makeId('u');
  await pool.query(
    `INSERT INTO assistant_undos (id, description, inverseops, used, createdat)
     VALUES ($1,$2,$3::jsonb,false,$4)`,
    [undoId, summaries.join(' '), JSON.stringify(inverseOps), Date.now()]
  );

  const followUp = await saveChatMessage({
    role: 'assistant',
    text: `Done! ${summaries.join(' ')}`,
    undoAction: { id: undoId, used: false }
  });

  return { status: 'saved', assistantMessage: followUp, changed: true };
}

async function applyUndo(undoId) {
  const res = await pool.query('SELECT * FROM assistant_undos WHERE id = $1', [undoId]);
  if (res.rows.length === 0) throw new Error('Undo action not found.');
  const undo = res.rows[0];
  if (undo.used) throw new Error('This change was already undone.');

  const ops = Array.isArray(undo.inverseops) ? undo.inverseops : JSON.parse(undo.inverseops || '[]');
  await actions.applyInverseOps(ops);
  await pool.query('UPDATE assistant_undos SET used = true WHERE id = $1', [undoId]);

  const msgRes = await pool.query(
    `SELECT id, undoaction FROM chat_messages WHERE undoaction->>'id' = $1 LIMIT 1`,
    [undoId]
  );
  if (msgRes.rows.length > 0) {
    const updatedUndo = { ...msgRes.rows[0].undoaction, used: true };
    await pool.query('UPDATE chat_messages SET undoaction = $1::jsonb WHERE id = $2', [
      JSON.stringify(updatedUndo),
      msgRes.rows[0].id
    ]);
  }

  const followUp = await saveChatMessage({
    role: 'assistant',
    text: `Undone: ${undo.description}`
  });

  return { undone: true, assistantMessage: followUp };
}

module.exports = {
  listChatMessages,
  clearChatMessages,
  handleUserMessage,
  resolvePendingProposal,
  applyUndo
};
