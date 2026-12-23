const LAGOS_TZ = 'Africa/Lagos';
const DAY_MS = 86_400_000;
const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Returns YYYY-MM-DD in Africa/Lagos timezone. */
function lagosTodayKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: LAGOS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
}

/** Returns HH:MM (24-hour) in Africa/Lagos timezone. */
function lagosTimeHHMM(date = new Date()) {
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

function parseDateKeyUTC(key) {
  const [y, m, d] = String(key || '').split('-').map(Number);
  return new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1));
}

function formatUTCKey(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysToKey(key, days) {
  const dt = parseDateKeyUTC(key);
  dt.setUTCDate(dt.getUTCDate() + Number(days || 0));
  return formatUTCKey(dt);
}

function lagosShiftKey(days) {
  return addDaysToKey(lagosTodayKey(), days);
}

/** Whole days from fromKey to toKey (positive when toKey is later). */
function daysBetween(fromKey, toKey) {
  if (!isValidDateKey(fromKey) || !isValidDateKey(toKey)) return 0;
  return Math.round((parseDateKeyUTC(toKey).getTime() - parseDateKeyUTC(fromKey).getTime()) / DAY_MS);
}

/** Monday = 0 ... Sunday = 6 */
function weekdayIndex(key = lagosTodayKey()) {
  const day = parseDateKeyUTC(key).getUTCDay();
  return (day + 6) % 7;
}

function isValidDateKey(value) {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isValidTimeHHMM(value) {
  if (typeof value !== 'string') return false;
  if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(value)) return false;
  return true;
}

function formatDateLong(key) {
  if (!isValidDateKey(key)) return key || '';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'short',
    day: 'numeric'
  }).format(parseDateKeyUTC(key));
}

function formatDateShort(key) {
  if (!isValidDateKey(key)) return key || '';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric'
  }).format(parseDateKeyUTC(key));
}

function formatTime12(value) {
  if (!value || !isValidTimeHHMM(value)) return '';
  const [h, m] = value.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

function lastSevenDayKeys(today = lagosTodayKey()) {
  return Array.from({ length: 7 }, (_, i) => {
    const key = addDaysToKey(today, i - 6);
    return {
      key,
      letter: WEEKDAY_SHORT[weekdayIndex(key)].slice(0, 1)
    };
  });
}

module.exports = {
  LAGOS_TZ,
  WEEKDAY_SHORT,
  WEEKDAY_LONG,
  lagosTodayKey,
  lagosTimeHHMM,
  addDaysToKey,
  lagosShiftKey,
  daysBetween,
  weekdayIndex,
  isValidDateKey,
  isValidTimeHHMM,
  formatDateLong,
  formatDateShort,
  formatTime12,
  lastSevenDayKeys
};
