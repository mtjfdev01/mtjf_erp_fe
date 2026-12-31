export const INITIATIVE_ENTITIES = [
  'MTJF',
  'AAS Lab',
  'AAS Clinics',
  'Alhasanain College',
];

export const TYPE_NEW = 'new_initiative';
export const TYPE_ONGOING = 'ongoing_system';

export const NEW_STATUSES = [
  'Not started',
  'In progress',
  'Done',
  'Blocked',
  'On hold',
];

export const ONGOING_STATUSES = ['Running', 'Has issues', 'Down', 'Retired'];

export const typeLabel = (type) =>
  type === TYPE_ONGOING ? 'Ongoing system' : 'New initiative';

export const statusClass = (status) =>
  `init-chip init-chip--${String(status || '')
    .toLowerCase()
    .replace(/\s+/g, '')}`;

export const entityLabel = (entities) => {
  const list = Array.isArray(entities) ? entities : [];
  if (list.length === INITIATIVE_ENTITIES.length) return 'All entities';
  return list.join(', ') || '—';
};

export const formatDay = (value) => {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const formatHours = (hours) => {
  const n = Number(hours);
  if (!Number.isFinite(n) || n <= 0) return '0h';
  const rounded = Math.round(n * 10) / 10;
  return `${rounded}h`;
};
