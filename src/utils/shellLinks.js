import axiosInstance from './axios';

const SHELL_FROM_CHAT_KEY = 'mtjf_shell_from_chattask';
const HANDOFF_HASH_KEY = 'shell_handoff';

/**
 * ChatTask PWA URL for "Back to Chat" shell swap.
 */
export function getChatTaskAppUrl() {
  const raw =
    import.meta.env.VITE_CHATTASK_URL ||
    import.meta.env.VITE_CHAT_APP_URL ||
    'http://localhost:3002';
  return String(raw).replace(/\/$/, '');
}

/** Remember that the user entered DMS from ChatTask (survives in-app navigation). */
export function markEnteredFromChatTask() {
  try {
    sessionStorage.setItem(SHELL_FROM_CHAT_KEY, '1');
  } catch {
    /* ignore */
  }
}

export function clearEnteredFromChatTask() {
  try {
    sessionStorage.removeItem(SHELL_FROM_CHAT_KEY);
  } catch {
    /* ignore */
  }
}

export function cameFromChatTask() {
  try {
    if (sessionStorage.getItem(SHELL_FROM_CHAT_KEY) === '1') return true;
  } catch {
    /* ignore */
  }
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('from') === 'chattask';
  } catch {
    return false;
  }
}

function readHandoffTokenFromHash() {
  try {
    const hash = String(window.location.hash || '').replace(/^#/, '');
    if (!hash) return null;
    const params = new URLSearchParams(hash);
    const token = params.get(HANDOFF_HASH_KEY);
    return token ? String(token).trim() : null;
  } catch {
    return null;
  }
}

function clearHandoffHash() {
  try {
    const { pathname, search } = window.location;
    window.history.replaceState(null, '', `${pathname}${search}`);
  } catch {
    /* ignore */
  }
}

/**
 * Capture ?from=chattask and optional #shell_handoff=JWT.
 * Establishes DMS cookie session via /auth/shell-handoff when a token is present.
 */
export async function syncShellEntryFromQuery() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('from') === 'chattask') {
      markEnteredFromChatTask();
    }
  } catch {
    /* ignore */
  }

  const token = readHandoffTokenFromHash();
  if (!token) return false;

  clearHandoffHash();
  markEnteredFromChatTask();

  try {
    const response = await axiosInstance.post('/auth/shell-handoff', { token });
    const data = response?.data || {};
    if (data.user) {
      localStorage.setItem('user_data', JSON.stringify(data.user));
    }
    if (data.permissions) {
      localStorage.setItem('user_permissions', JSON.stringify(data.permissions));
    }
    if (data.token) {
      localStorage.setItem('jwt_token', data.token);
    } else {
      localStorage.setItem('jwt_token', token);
    }
    return true;
  } catch (error) {
    console.warn('[shell] handoff failed:', error?.message || error);
    // Still stash token for WS; cookie may be missing if API rejected it
    try {
      localStorage.setItem('jwt_token', token);
    } catch {
      /* ignore */
    }
    return false;
  }
}

export function openChatTaskShell() {
  const token =
    localStorage.getItem('jwt_token') ||
    '';
  clearEnteredFromChatTask();
  const url = new URL(getChatTaskAppUrl());
  if (token) {
    url.hash = `${HANDOFF_HASH_KEY}=${encodeURIComponent(token)}`;
  }
  window.location.assign(url.toString());
}
