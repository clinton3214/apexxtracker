const API_URL = import.meta.env.DEV ? 'http://localhost:3000/api' : '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    },
    ...options
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// --- AUTH ---
export const checkAuthStatus = () => request('/auth/status');
export const loginWithPasscode = (passcode) =>
  request('/auth/login', { method: 'POST', body: JSON.stringify({ passcode }) });
export const logout = () => request('/auth/logout', { method: 'POST' });

// --- BOOTSTRAP ---
export const fetchBootstrap = () => request('/bootstrap');

// --- GOALS ---
export const fetchGoals = () => request('/goals');
export const createGoal = (goalData) =>
  request('/goals', { method: 'POST', body: JSON.stringify(goalData) });
export const updateGoal = (id, updates) =>
  request(`/goals/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(updates) });
export const restoreGoal = (id) =>
  request(`/goals/${encodeURIComponent(id)}/restore`, { method: 'POST' });
export const checkInGoal = (id, undo = false) =>
  request(`/goals/${encodeURIComponent(id)}/checkin`, {
    method: 'POST',
    body: JSON.stringify({ undo })
  });
export const deleteGoal = (id) =>
  request(`/goals/${encodeURIComponent(id)}`, { method: 'DELETE' });

// --- GOAL TASKS ---
export const toggleGoalTask = (id) =>
  request(`/goal-tasks/${encodeURIComponent(id)}/toggle`, { method: 'POST' });

// --- TASKS ---
export const fetchTasks = () => request('/tasks');
export const createTask = (taskData) =>
  request('/tasks', { method: 'POST', body: JSON.stringify(taskData) });
export const updateTask = (id, updates) =>
  request(`/tasks/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(updates) });
export const deleteTask = (id) =>
  request(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });

// --- REMINDERS ---
export const fetchReminders = () => request('/reminders');
export const createReminder = (reminderData) =>
  request('/reminders', { method: 'POST', body: JSON.stringify(reminderData) });
export const updateReminder = (id, updates) =>
  request(`/reminders/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(updates) });
export const deleteReminder = (id) =>
  request(`/reminders/${encodeURIComponent(id)}`, { method: 'DELETE' });

// --- SETTINGS ---
export const updateSettings = (updates) =>
  request('/settings', { method: 'PUT', body: JSON.stringify(updates) });

// --- WEB PUSH ---
export const fetchPushStatus = () => request('/push/status');
export const subscribePushDevice = (subscription) =>
  request('/push/subscribe', { method: 'POST', body: JSON.stringify({ subscription }) });
export const unsubscribePushDevice = (endpoint) =>
  request('/push/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint }) });
export const sendTestPushNotification = () =>
  request('/push/test', { method: 'POST' });

// --- ASSISTANT ---
export const sendAssistantMessage = (message) =>
  request('/assistant/chat', { method: 'POST', body: JSON.stringify({ message }) });
export const resolveProposal = (proposalId, decision) =>
  request(`/assistant/proposals/${encodeURIComponent(proposalId)}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ decision })
  });
export const undoAssistantAction = (undoId) =>
  request(`/assistant/undo/${encodeURIComponent(undoId)}`, { method: 'POST' });
export const clearAssistantChat = () =>
  request('/assistant/messages', { method: 'DELETE' });
