/**
 * Single business timezone for the whole ERP frontend.
 *
 * Change APP_TIMEZONE (or Vite env VITE_APP_TIMEZONE) to retarget all date
 * display, “today”, and week/range helpers. Backend timestamps are UTC.
 */

export const APP_TIMEZONE =
  (typeof import.meta !== 'undefined' &&
    import.meta.env &&
    String(import.meta.env.VITE_APP_TIMEZONE || '').trim()) ||
  'Asia/Karachi';

/**
 * Fixed UTC offset hours for APP_TIMEZONE (Karachi has no DST).
 * Update together with APP_TIMEZONE if you retarget the org timezone.
 */
export const APP_TIMEZONE_UTC_OFFSET_HOURS = Number(
  (typeof import.meta !== 'undefined' &&
    import.meta.env &&
    import.meta.env.VITE_APP_TIMEZONE_UTC_OFFSET) ||
    5,
);

/** @deprecated Prefer APP_TIMEZONE — kept for existing imports. */
export const PAKISTAN_TIMEZONE = APP_TIMEZONE;

/**
 * Parse backend timestamps as UTC.
 * Supports "2026-01-22 06:15:48.28107" and ISO with Z.
 */
export function parseBackendUtcDate(ts) {
  if (ts == null || ts === '') return null;
  if (ts instanceof Date) {
    return Number.isNaN(ts.getTime()) ? null : ts;
  }

  let normalized = String(ts).trim();
  if (!normalized) return null;

  if (!(normalized.includes('Z') || /[+-]\d{2}:\d{2}$/.test(normalized))) {
    normalized = normalized.replace(' ', 'T');
    normalized = normalized.replace(/(\.\d{3})\d+$/, '$1');
    if (!normalized.endsWith('Z')) normalized = `${normalized}Z`;
  }

  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** YYYY-MM-DD in APP_TIMEZONE for an instant. */
export function formatYmdPkt(date = new Date()) {
  const d = date instanceof Date ? date : parseBackendUtcDate(date);
  if (!d) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function todayYmdPkt() {
  return formatYmdPkt(new Date());
}

/** Display date e.g. 12/11/2026 in en-PK / APP_TIMEZONE. */
export function formatDatePkt(ts, fallback = '-') {
  const d = parseBackendUtcDate(ts);
  if (!d) return fallback;
  return d.toLocaleDateString('en-PK', { timeZone: APP_TIMEZONE });
}

/**
 * Business date column (YYYY-MM-DD) → calendar label without TZ shift.
 * Timestamps → APP_TIMEZONE calendar day.
 */
export function formatBusinessDate(value, fallback = '-') {
  if (value == null || value === '') return fallback;
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-');
    return `${Number(m)}/${Number(d)}/${y}`;
  }
  return formatDatePkt(value, fallback);
}

/** Display time e.g. 11:15 AM in APP_TIMEZONE. */
export function formatTimePkt(ts, fallback = '-') {
  const d = parseBackendUtcDate(ts);
  if (!d) return fallback;
  return d.toLocaleTimeString('en-PK', {
    timeZone: APP_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/** 24h HH:mm in APP_TIMEZONE (timesheet timeline). */
export function formatTime24Pkt(ts, fallback = '—') {
  const d = parseBackendUtcDate(ts);
  if (!d) return fallback;
  return d.toLocaleTimeString('en-GB', {
    timeZone: APP_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/** Display date + time in APP_TIMEZONE. */
export function formatDateTimePkt(ts, fallback = '-') {
  const d = parseBackendUtcDate(ts);
  if (!d) return fallback;
  return d.toLocaleString('en-PK', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Calendar Y/M/D parts in APP_TIMEZONE (for building date ranges).
 */
export function getPktDateParts(date = new Date()) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const map = {};
  for (const part of dtf.formatToParts(date)) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
  };
}

/** Calendar Y/M/D + H/M/S in APP_TIMEZONE (for noon/overdue checks). */
export function getPktDateTimeParts(date = new Date()) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const map = {};
  for (const part of dtf.formatToParts(date)) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

/**
 * Local Date at APP_TIMEZONE calendar midnight (for day-diff / overdue math).
 * Prefer for "today" comparisons — not browser local midnight.
 */
export function startOfDayPkt(date = new Date()) {
  const { year, month, day } = getPktDateParts(date);
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

/** Monday 00:00 of the APP_TIMEZONE week containing `date`. */
export function startOfWeekPkt(date = new Date()) {
  const { year, month, day } = getPktDateParts(date);
  const localMidnight = new Date(year, month - 1, day, 0, 0, 0, 0);
  const dow = localMidnight.getDay(); // 0=Sun … matches calendar Y/M/D wall
  const diff = dow === 0 ? -6 : 1 - dow;
  localMidnight.setDate(localMidnight.getDate() + diff);
  return localMidnight;
}

/** Add calendar days to a YYYY-MM-DD (or Date) and return YYYY-MM-DD. */
export function addDaysYmdPkt(ymdOrDate, days) {
  const ymd =
    typeof ymdOrDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(ymdOrDate)
      ? ymdOrDate.slice(0, 10)
      : formatYmdPkt(ymdOrDate);
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + Number(days || 0), 12, 0, 0));
  return formatYmdPkt(dt);
}

/** Format a calendar Date (Y/M/D wall) as YYYY-MM-DD without TZ shift. */
export function toCalendarYmd(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Build an ISO instant from APP_TIMEZONE wall date + HH:mm
 * e.g. 2025-12-06 + 10:30 → 2025-12-06T10:30:00+05:00
 */
export function appTzWallToIso(dateKey, timeValue) {
  if (!dateKey || !timeValue) return null;
  const ymd = String(dateKey).slice(0, 10);
  const [hRaw, mRaw] = String(timeValue).split(':');
  const h = Number(hRaw);
  const m = Number(mRaw);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd) || !Number.isFinite(h) || !Number.isFinite(m)) {
    return null;
  }
  const sign = APP_TIMEZONE_UTC_OFFSET_HOURS >= 0 ? '+' : '-';
  const abs = Math.abs(APP_TIMEZONE_UTC_OFFSET_HOURS);
  const offH = String(Math.floor(abs)).padStart(2, '0');
  const offM = String(Math.round((abs % 1) * 60)).padStart(2, '0');
  return `${ymd}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00${sign}${offH}:${offM}`;
}
