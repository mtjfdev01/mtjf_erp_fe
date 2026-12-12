/**
 * Pin DMS date/time display and calendar helpers to Asia/Karachi (PKT, UTC+5).
 * Backend timestamps are UTC; do not use browser-local toLocale* for business dates.
 */

export const PAKISTAN_TIMEZONE = 'Asia/Karachi';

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

/** YYYY-MM-DD in Asia/Karachi for an instant. */
export function formatYmdPkt(date = new Date()) {
  const d = date instanceof Date ? date : parseBackendUtcDate(date);
  if (!d) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: PAKISTAN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function todayYmdPkt() {
  return formatYmdPkt(new Date());
}

/** Display date e.g. 12/11/2026 in en-PK / Karachi. */
export function formatDatePkt(ts, fallback = '-') {
  const d = parseBackendUtcDate(ts);
  if (!d) return fallback;
  return d.toLocaleDateString('en-PK', { timeZone: PAKISTAN_TIMEZONE });
}

/**
 * Business date column (YYYY-MM-DD) → local calendar label without TZ shift.
 * Timestamps → Asia/Karachi calendar day.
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

/** Display time e.g. 11:15 AM in Karachi. */
export function formatTimePkt(ts, fallback = '-') {
  const d = parseBackendUtcDate(ts);
  if (!d) return fallback;
  return d.toLocaleTimeString('en-PK', {
    timeZone: PAKISTAN_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/** Display date + time in Karachi. */
export function formatDateTimePkt(ts, fallback = '-') {
  const d = parseBackendUtcDate(ts);
  if (!d) return fallback;
  return d.toLocaleString('en-PK', {
    timeZone: PAKISTAN_TIMEZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Calendar Y/M/D parts in Asia/Karachi (for building local date ranges).
 */
export function getPktDateParts(date = new Date()) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: PAKISTAN_TIMEZONE,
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

/** Calendar Y/M/D + H/M/S in Asia/Karachi (for noon/overdue checks). */
export function getPktDateTimeParts(date = new Date()) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: PAKISTAN_TIMEZONE,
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
 * Local Date at Karachi calendar midnight (for day-diff / overdue math).
 * Prefer for "today" comparisons — not browser local midnight.
 */
export function startOfDayPkt(date = new Date()) {
  const { year, month, day } = getPktDateParts(date);
  return new Date(year, month - 1, day, 0, 0, 0, 0);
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
