/**
 * TEMP — frontend-only dummy timesheets for UI preview.
 * Set USE_DUMMY_TIMESHEETS = false (or delete this file + imports) to remove.
 */
export const USE_DUMMY_TIMESHEETS = true;

const pad = (n) => String(n).padStart(2, '0');

const atLocal = (daysAgo, hour, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

const dateKeyFromIso = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const REPORTEES = [
  { id: 901, first_name: 'Ayesha', last_name: 'Khan', email: 'ayesha.khan@example.com' },
  { id: 902, first_name: 'Bilal', last_name: 'Ahmed', email: 'bilal.ahmed@example.com' },
  { id: 903, first_name: 'Sana', last_name: 'Malik', email: 'sana.malik@example.com' },
  { id: 904, first_name: 'Omar', last_name: 'Raza', email: 'omar.raza@example.com' },
];

/** 10 dummy work logs across recent days / reportees */
export const DUMMY_TIMESHEET_ENTRIES = [
  {
    id: -1,
    user_id: 901,
    user: REPORTEES[0],
    task_id: 101,
    task: { id: 101, title: 'Donor follow-up calls' },
    description: 'Called 8 pending website donors',
    started_at: atLocal(0, 9, 0),
    ended_at: atLocal(0, 11, 15),
    duration_seconds: 8100,
  },
  {
    id: -2,
    user_id: 901,
    user: REPORTEES[0],
    task_id: null,
    task: null,
    description: 'Team standup + daily planning',
    started_at: atLocal(0, 11, 30),
    ended_at: atLocal(0, 12, 0),
    duration_seconds: 1800,
  },
  {
    id: -3,
    user_id: 902,
    user: REPORTEES[1],
    task_id: 102,
    task: { id: 102, title: 'CSR box collections' },
    description: 'Logged 3 collection visits',
    started_at: atLocal(0, 10, 0),
    ended_at: atLocal(0, 13, 30),
    duration_seconds: 12600,
  },
  {
    id: -4,
    user_id: 903,
    user: REPORTEES[2],
    task_id: 103,
    task: { id: 103, title: 'In-kind donation intake' },
    description: 'Verified 2 in-kind receipts',
    started_at: atLocal(1, 9, 30),
    ended_at: atLocal(1, 12, 0),
    duration_seconds: 9000,
  },
  {
    id: -5,
    user_id: 904,
    user: REPORTEES[3],
    task_id: null,
    task: null,
    description: 'Reconciler queue review',
    started_at: atLocal(1, 14, 0),
    ended_at: atLocal(1, 16, 45),
    duration_seconds: 9900,
  },
  {
    id: -6,
    user_id: 902,
    user: REPORTEES[1],
    task_id: 104,
    task: { id: 104, title: 'Recurring installment reminders' },
    description: 'WhatsApp reminders batch',
    started_at: atLocal(2, 9, 0),
    ended_at: atLocal(2, 10, 40),
    duration_seconds: 6000,
  },
  {
    id: -7,
    user_id: 903,
    user: REPORTEES[2],
    task_id: 105,
    task: { id: 105, title: 'Offline donation entry' },
    description: 'Entered 5 bank transfer slips',
    started_at: atLocal(2, 11, 0),
    ended_at: atLocal(2, 14, 20),
    duration_seconds: 12000,
  },
  {
    id: -8,
    user_id: 901,
    user: REPORTEES[0],
    task_id: 106,
    task: { id: 106, title: 'Campaign pledge updates' },
    description: null,
    started_at: atLocal(3, 10, 15),
    ended_at: atLocal(3, 12, 45),
    duration_seconds: 9000,
  },
  {
    id: -9,
    user_id: 904,
    user: REPORTEES[3],
    task_id: null,
    task: null,
    description: 'Training: reconciliation workbench',
    started_at: atLocal(4, 9, 0),
    ended_at: atLocal(4, 11, 0),
    duration_seconds: 7200,
  },
  {
    id: -10,
    user_id: 902,
    user: REPORTEES[1],
    task_id: 107,
    task: { id: 107, title: 'Field route planning' },
    description: 'Prepared Friday collection routes',
    started_at: atLocal(5, 13, 0),
    ended_at: atLocal(5, 15, 30),
    duration_seconds: 9000,
  },
];

export function buildDummyListPayload(entries = DUMMY_TIMESHEET_ENTRIES) {
  const duration_seconds = entries.reduce(
    (sum, e) => sum + Number(e.duration_seconds || 0),
    0,
  );
  const dayMap = {};
  entries.forEach((e) => {
    const key = dateKeyFromIso(e.started_at);
    if (!dayMap[key]) {
      dayMap[key] = { date: key, entry_count: 0, duration_seconds: 0 };
    }
    dayMap[key].entry_count += 1;
    dayMap[key].duration_seconds += Number(e.duration_seconds || 0);
  });

  return {
    data: entries,
    totals: {
      duration_seconds,
      entry_count: entries.length,
    },
    days: Object.values(dayMap).sort((a, b) => (a.date < b.date ? -1 : 1)),
  };
}

export function buildDummyDashboardPayload(entries = DUMMY_TIMESHEET_ENTRIES) {
  const byUser = new Map();
  entries.forEach((e) => {
    const id = Number(e.user_id);
    if (!byUser.has(id)) {
      const u = e.user || {};
      byUser.set(id, {
        user_id: id,
        full_name:
          `${u.first_name || ''} ${u.last_name || ''}`.trim() ||
          u.email ||
          `User #${id}`,
        email: u.email || null,
        entry_count: 0,
        duration_seconds: 0,
      });
    }
    const row = byUser.get(id);
    row.entry_count += 1;
    row.duration_seconds += Number(e.duration_seconds || 0);
  });

  const by_reportee = Array.from(byUser.values()).sort(
    (a, b) => b.duration_seconds - a.duration_seconds,
  );
  const duration_seconds = entries.reduce(
    (sum, e) => sum + Number(e.duration_seconds || 0),
    0,
  );

  return {
    filters: {
      start_date: null,
      end_date: null,
      team_filter: 'entire',
      team_filter_user_id: null,
      reportee_count: by_reportee.length,
    },
    totals: {
      duration_seconds,
      entry_count: entries.length,
      reportee_count_with_logs: by_reportee.length,
    },
    by_reportee,
    data: entries,
    pagination: {
      page: 1,
      pageSize: 25,
      total: entries.length,
      totalPages: 1,
    },
  };
}
