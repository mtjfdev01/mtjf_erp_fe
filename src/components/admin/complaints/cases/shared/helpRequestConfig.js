const createGenericQueue = (label) => ({
  label,
  description: `General requests for ${label}`,
  categories: {
    'General assistance': ['Information or guidance', 'Service request', 'Other'],
    'Access or account': ['Request access', 'Change access', 'Remove access'],
    'Equipment and supplies': ['Request item', 'Repair or replacement', 'Other'],
  },
});

export const REQUEST_QUEUES = {
  it: {
    label: 'IT',
    description: 'Computers, internet, ERP, LIMS, email, CCTV',
    categories: {
      Hardware: ['Computer / laptop', 'Printer', 'Other device'],
      Network: ['Internet down', 'Slow internet', 'Phone / PABX'],
      'ERP / LIMS': ['Cannot log in', 'Error or bug', 'Report needed'],
      Email: ['Password reset', 'New account', 'Not receiving mail'],
      CCTV: ['Camera offline', 'Recording needed'],
      Access: ['New user', 'Change permission', 'Remove user'],
    },
  },
  admin: {
    label: 'Admin',
    description: 'Maintenance, electrical, transport, supplies',
    categories: {
      Maintenance: ['AC repair', 'Plumbing', 'Furniture'],
      Electrical: ['Power failure', 'Generator / UPS', 'Lights or sockets'],
      Transport: ['Vehicle request', 'Vehicle problem'],
      Supplies: ['Stationery', 'Other items'],
      Housekeeping: ['Cleaning', 'Waste'],
    },
  },
};

export const REQUEST_LOCATIONS = [
  'Head Office, Mian Channu',
  'Multan Office',
  'Lahore Office',
  'Karachi Office',
  'AAS Lab Head Office',
  'AAS Collection Center',
  'Alhasanain College',
  'Alhasanain School',
];

export const REQUEST_IMPACT = [
  { value: 'me', label: 'Only me' },
  { value: 'dept', label: 'My department' },
  { value: 'site', label: 'The whole site' },
];

export const REQUEST_SLA_MINUTES = {
  critical: { first: 30, resolution: 240 },
  high: { first: 120, resolution: 480 },
  medium: { first: 240, resolution: 1440 },
  low: { first: 480, resolution: 2400 },
};

const CORE_REQUEST_CATEGORIES = ['Network', 'ERP / LIMS', 'Electrical'];

export function getRequestPriority(impact, category) {
  const impactLevel = { me: 0, dept: 1, site: 2 }[impact] || 0;
  const coreAdjustment = CORE_REQUEST_CATEGORIES.includes(category) ? 1 : 0;
  return ['low', 'medium', 'high', 'critical'][
    Math.min(impactLevel + coreAdjustment, 3)
  ];
}

export function formatWorkingDuration(minutes) {
  const days = Math.floor(minutes / 480);
  const hours = Math.floor((minutes % 480) / 60);
  const remainder = minutes % 60;
  if (days) return `${days}d${hours ? ` ${hours}h` : ''}`;
  if (hours) return `${hours}h${remainder ? ` ${remainder}m` : ''}`;
  return `${remainder}m`;
}

export function parseWorkingDuration(value = '') {
  const duration = String(value);
  const tokenPattern = /(\d+(?:\.\d+)?)\s*(d|h|m)\b/gi;
  let totalMinutes = 0;
  let match;

  while ((match = tokenPattern.exec(duration)) !== null) {
    const amount = Number(match[1]);
    const unit = match[2].toLowerCase();
    totalMinutes += amount * (unit === 'd' ? 480 : unit === 'h' ? 60 : 1);
  }

  return Math.floor(totalMinutes);
}

export function calculateWorkingMinutes(start, end) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime()) ||
    endDate <= startDate
  ) {
    return 0;
  }

  let totalMinutes = 0;
  const day = new Date(startDate);
  day.setHours(0, 0, 0, 0);

  while (day <= endDate) {
    if (day.getDay() !== 0) {
      const opening = new Date(day);
      opening.setHours(9, 0, 0, 0);
      const closing = new Date(day);
      closing.setHours(17, 0, 0, 0);
      const intervalStart = Math.max(startDate.getTime(), opening.getTime());
      const intervalEnd = Math.min(endDate.getTime(), closing.getTime());
      totalMinutes += Math.max(0, (intervalEnd - intervalStart) / 60000);
    }

    day.setDate(day.getDate() + 1);
  }

  return Math.floor(totalMinutes);
}

export function addWorkingMinutes(start, minutes) {
  const result = new Date(start);
  let remaining = minutes;

  while (remaining > 0) {
    if (result.getDay() === 0) {
      result.setDate(result.getDate() + 1);
      result.setHours(9, 0, 0, 0);
      continue;
    }

    const opening = new Date(result);
    opening.setHours(9, 0, 0, 0);
    const closing = new Date(result);
    closing.setHours(17, 0, 0, 0);

    if (result < opening) {
      result.setTime(opening.getTime());
    } else if (result >= closing) {
      result.setDate(result.getDate() + 1);
      result.setHours(9, 0, 0, 0);
      continue;
    }

    const available = (closing.getTime() - result.getTime()) / 60000;
    const used = Math.min(remaining, available);
    result.setTime(result.getTime() + used * 60000);
    remaining -= used;
    if (remaining > 0) {
      result.setDate(result.getDate() + 1);
      result.setHours(9, 0, 0, 0);
    }
  }

  return result;
}

export function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseHelpRequestDescription(description = '') {
  const lines = String(description).split(/\r?\n/);
  const fields = {};
  const metadataLines = [
    ['Category', 'category'],
    ['Problem', 'problem'],
    ['Location', 'location'],
    ['Impact', 'impactLabel'],
  ];

  for (let index = 0; index < metadataLines.length; index += 1) {
    const [label, key] = metadataLines[index];
    const match = lines[index]?.match(new RegExp(`^${label}:\\s*(.*)$`, 'i'));
    if (!match) {
      return {
        category: '',
        problem: '',
        location: '',
        impact: 'me',
        firstResponseTarget: '',
        resolutionTarget: '',
        description: String(description),
        hasMetadata: false,
      };
    }
    fields[key] = match[1].trim();
  }

  const impact = REQUEST_IMPACT.find(
    (item) => item.label.toLowerCase() === fields.impactLabel.toLowerCase(),
  )?.value || fields.impactLabel;
  if (!REQUEST_IMPACT.some((item) => item.value === impact)) {
    return {
      category: '',
      problem: '',
      location: '',
      impact: 'me',
      firstResponseTarget: '',
      resolutionTarget: '',
      description: String(description),
      hasMetadata: false,
    };
  }

  const bodyLines = lines.slice(metadataLines.length);
  const firstResponseTarget = bodyLines
    .find((line) => /^First response target:/i.test(line))
    ?.replace(/^First response target:\s*/i, '')
    .trim() || '';
  const resolutionTarget = bodyLines
    .find((line) => /^Resolution target:/i.test(line))
    ?.replace(/^Resolution target:\s*/i, '')
    .trim() || '';
  const descriptionLines = bodyLines.filter(
    (line) => !/^(First response target|Resolution target):\s*/i.test(line),
  );
  if (descriptionLines[0] === '') descriptionLines.shift();

  return {
    category: fields.category,
    problem: fields.problem,
    location: fields.location,
    impact,
    firstResponseTarget,
    resolutionTarget,
    description: descriptionLines.join('\n'),
    hasMetadata: true,
  };
}
