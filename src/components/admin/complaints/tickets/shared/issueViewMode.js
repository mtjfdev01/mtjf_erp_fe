const ISSUE_VIEW_MODE_KEY = 'issue-view-mode-v1';

export function loadIssueViewMode() {
  try {
    const value = localStorage.getItem(ISSUE_VIEW_MODE_KEY);
    return value === 'list' || value === 'kanban' ? value : 'kanban';
  } catch {
    return 'kanban';
  }
}

export function saveIssueViewMode(mode) {
  if (mode !== 'list' && mode !== 'kanban') return;
  try {
    localStorage.setItem(ISSUE_VIEW_MODE_KEY, mode);
  } catch {
    // Storage may be unavailable in restricted browser contexts.
  }
}
