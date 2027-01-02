export const COMPLAINT_WORKFLOW_STATUSES = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'investigating', label: 'Investigating' },
  { value: 'pending_information', label: 'Pending Information' },
  { value: 'escalated', label: 'Escalated' },
  { value: 'decision_made', label: 'Decision Made' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
  { value: 'closed_rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
];

/** Legacy values stored before workflow upgrade (display-only fallback). */
const LEGACY_STATUS_LABELS = {
  submitted: 'Submitted',
  under_investigation: 'Investigating',
  dismissed: 'Rejected',
  closed: 'Closed',
};

export const BOARD_COLUMNS = COMPLAINT_WORKFLOW_STATUSES.map((status) => ({
  key: status.value,
  label: status.label,
  status: status.value,
}));

export const ACTIVE_WORKFLOW_STATUSES = [
  'acknowledged',
  'under_review',
  'investigating',
  'pending_information',
  'escalated',
  'decision_made',
];

export const COMPLAINT_CATEGORIES = [
  { value: 'harassment', label: 'Harassment' },
  { value: 'misconduct', label: 'Misconduct' },
  { value: 'misuse_of_resources', label: 'Misuse of resources' },
  { value: 'corruption', label: 'Corruption' },
  { value: 'discrimination', label: 'Discrimination' },
  { value: 'negligence', label: 'Negligence' },
  { value: 'service_failure', label: 'Service Failure' },
  { value: 'behavior', label: 'Staff behaviour' },
  { value: 'workplace_safety', label: 'Safety' },
  { value: 'fraud', label: 'Fraud' },
  { value: 'other', label: 'Other (custom)' },
];

export const DEPARTMENT_OPTIONS = [
  { value: 'admin', label: 'Admin' },
  { value: 'program', label: 'Program' },
  { value: 'store', label: 'Store' },
  { value: 'procurements', label: 'Procurements' },
  { value: 'accounts_and_finance', label: 'Accounts & Finance' },
  { value: 'fund_raising', label: 'Fund Raising' },
  { value: 'it', label: 'IT' },
  { value: 'hr', label: 'HR' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'audio_video', label: 'Audio Video' },
  { value: 'meal', label: 'Meal' },
  { value: 'health', label: 'Health' },
  { value: 'executive_office', label: 'Executive Office' },
  { value: 'ceo', label: 'CEO' },
  { value: 'internal_audit', label: 'Internal Audit' },
  { value: 'crd', label: 'CRD' },
  { value: 'aas_lab', label: 'AAS Lab' },
  { value: 'reception', label: 'Reception' },
  { value: 'pathology', label: 'Pathology' },
  { value: 'radiology', label: 'Radiology' },
  { value: 'smd', label: 'SMD' },
  { value: 'call_center', label: 'Call Center' },
  { value: 'operations', label: 'Operations' },
  { value: 'ceo_office', label: 'CEO Office' },
];

export function getCategoryLabel(value, custom) {
  if (!value) return '—';
  if (value === 'other' && custom) return custom;
  return COMPLAINT_CATEGORIES.find((c) => c.value === value)?.label || value;
}

export function getStatusLabel(value) {
  return (
    COMPLAINT_WORKFLOW_STATUSES.find((s) => s.value === value)?.label ||
    LEGACY_STATUS_LABELS[value] ||
    value
  );
}

export function getDepartmentLabel(value) {
  return DEPARTMENT_OPTIONS.find((d) => d.value === value)?.label || value || '—';
}

export function formatComplaintCode(code) {
  return String(code || '').trim().toUpperCase();
}

export function getRequestDisplayNumber(row) {
  const isHelpRequest = row.request_type === 'help' || row.type === 'issue';
  if (!isHelpRequest) return row.complaint_code || '—';
  if (row.ticket_tracking_code) return row.ticket_tracking_code;
  if (row.ticket_number || row.code) return row.ticket_number || row.code;

  const id = Number(row.id);
  if (!Number.isSafeInteger(id) || id < 0) return '—';

  const department = String(row.department || '').trim();
  const normalizedDepartment = department.toLowerCase();
  const prefix =
    normalizedDepartment === 'it'
      ? 'IT'
      : normalizedDepartment === 'admin'
        ? 'ADM'
        : department.replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase() || 'REQ';
  const createdAt = new Date(row.created_at);
  const year = Number.isNaN(createdAt.getTime()) ? '' : `-${createdAt.getFullYear()}`;

  return `${prefix}${year}-${String(id).padStart(4, '0')}`;
}
