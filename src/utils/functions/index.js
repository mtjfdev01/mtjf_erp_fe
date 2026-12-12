/**
 * Utilities for parsing backend timestamp strings like:
 * "2026-01-22 06:15:48.28107"
 *
 * Backend stores timestamps in UTC. Display is pinned to Asia/Karachi (PKT).
 */

import {
  formatDatePkt,
  formatTimePkt,
  parseBackendUtcDate,
} from '../pakistanTime';

function normalizeBackendTimestamp(ts) {
  if (!ts || typeof ts !== 'string') return null;

  let normalized = ts.trim();

  if (normalized.includes('Z') || normalized.match(/[+-]\d{2}:\d{2}$/)) {
    return normalized;
  }

  normalized = normalized.replace(' ', 'T');
  normalized = normalized.replace(/(\.\d{3})\d+$/, '$1');

  return normalized;
}

function parseBackendDate(ts) {
  return parseBackendUtcDate(ts);
}

/**
 * Returns date in Asia/Karachi (e.g. "12/11/2026").
 */
export function getDate(ts) {
  return formatDatePkt(ts, '-');
}

/**
 * Returns time in Asia/Karachi (e.g. "11:15 AM").
 */
export function getTime(ts) {
  return formatTimePkt(ts, '-');
}

export { normalizeBackendTimestamp, parseBackendDate };
