const LAGOS_TZ = 'Africa/Lagos';
const DAY_MS = 86_400_000;

export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Returns YYYY-MM-DD in Nigeria time (Africa/Lagos). */
export function todayKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: LAGOS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
}

/** Returns HH:MM (24-hour) in Nigeria time (Africa/Lagos). */
export function nowTimeHHMM(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(date);
  const hour = parts.find(p => p.type === 'hour')?.value || '00';
  const minute = parts.find(p => p.type === 'minute')?.value || '00';
  return `${hour}:${minute}`;
}

function parseUTC(key) {
  const [y, m, d] = String(key || '').split('-').map(Number);
  return new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1));
}

function formatUTC(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToKey(key, days) {
  const dt = parseUTC(key);
  dt.setUTCDate(dt.getUTCDate() + Number(days || 0));
  return formatUTC(dt);
}

export function shiftKey(days) {
  return addDaysToKey(todayKey(), days);
}

/** Whole days from fromKey to toKey (positive when toKey is later). */
export function daysBetween(fromKey, toKey) {
  return Math.round((parseUTC(toKey).getTime() - parseUTC(fromKey).getTime()) / DAY_MS);
}

/** Monday = 0 ... Sunday = 6 (in Africa/Lagos time). */
export function weekdayIndex(key = todayKey()) {
  const day = parseUTC(key).getUTCDay();
  return (day + 6) % 7;
}

export function formatDateLong(key) {
  if (!key) return '';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'short',
    day: 'numeric'
  }).format(parseUTC(key));
}

export function formatDateShort(key) {
  if (!key) return '';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric'
  }).format(parseUTC(key));
}

export function formatRelativeDay(key, today = todayKey()) {
  const diff = daysBetween(today, key);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1) return formatDateShort(key);
  return `${Math.abs(diff)} days ago`;
}

export function formatRelativePast(key, today = todayKey()) {
  if (!key) return '';
  const ago = daysBetween(key, today);
  if (ago <= 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  return `${ago} days ago`;
}

export function formatTime12(value) {
  if (!value) return undefined;
  const [h, m] = String(value).split(':').map(Number);
  if (Number.isNaN(h)) return undefined;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m || 0).padStart(2, '0')} ${suffix}`;
}
