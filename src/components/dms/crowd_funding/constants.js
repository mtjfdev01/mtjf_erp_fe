export const CAMPAIGN_STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'ended', label: 'Ended' },
  { value: 'archived', label: 'Archived' },
];

export const FUNDRAISER_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending approval' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'ended', label: 'Ended' },
];

export const formatAmount = (value, currency = 'PKR') => {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return `${num.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency || 'PKR'}`;
};

export const formatDate = (dateString) => {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const progressPct = (raised, goal) => {
  const g = Number(goal);
  const r = Number(raised);
  if (!Number.isFinite(g) || g <= 0 || !Number.isFinite(r)) return 0;
  return Math.min(100, Math.round((r / g) * 100));
};
