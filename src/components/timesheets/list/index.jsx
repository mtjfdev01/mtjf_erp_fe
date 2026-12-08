import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FiCalendar,
  FiChevronDown,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiEdit2,
  FiInfo,
  FiLink,
  FiPlus,
  FiTrash2,
} from 'react-icons/fi';
import axiosInstance from '../../../utils/axios';
import { useAuth } from '../../../context/AuthContext';
import {
  getModuleDataScope,
  isSuperAdmin,
} from '../../../utils/permissions';
import Navbar from '../../Navbar';
import PageHeader from '../../common/PageHeader';
import Modal from '../../common/Modal';
import ConfirmationModal from '../../common/ConfirmationModal';
import {
  TeamFilter,
  defaultTeamFilterState,
  appendTeamFilterParams,
} from '../../common/filters';
import LogTimeForm from '../LogTimeForm';
import {
  USE_TIMESHEET_DUMMY_DATA,
  buildDummyTimesheetEntries,
  buildDummyTimesheetSummary,
  filterDummyEntriesByRange,
} from '../dummyData';
import './index.css';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const startOfWeek = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

const addDays = (date, n) => {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
};

const toDateKey = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formatDuration = (totalSeconds) => {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

const formatTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
};

const formatWeekRangeLabel = (weekStart) => {
  const end = addDays(weekStart, 6);
  const sameMonth = weekStart.getMonth() === end.getMonth();
  const sameYear = weekStart.getFullYear() === end.getFullYear();
  const left = weekStart.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
  const right = end.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  if (sameMonth && sameYear) {
    return `${weekStart.getDate()} – ${right}`;
  }
  return `${left} – ${right}`;
};

const formatDayLong = (dateKey) => {
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return date.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const formatDayHeading = (dateKey) => {
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return date.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
};

const formatDayStrip = (date) => {
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'short' });
  return `${weekday} ${date.getDate()}`;
};

const formatDayName = (dateKey) => {
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return date.toLocaleDateString('en-GB', { weekday: 'long' });
};

const formatDayDate = (dateKey) => {
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const entryTitle = (entry) =>
  entry?.task?.title || entry?.description || 'Work log';

const hasOverlappingEntries = (dayEntries) => {
  if (!dayEntries?.length || dayEntries.length < 2) return false;
  const sorted = [...dayEntries].sort(
    (a, b) => new Date(a.started_at) - new Date(b.started_at),
  );
  for (let i = 1; i < sorted.length; i += 1) {
    if (new Date(sorted[i].started_at) < new Date(sorted[i - 1].ended_at)) {
      return true;
    }
  }
  return false;
};

/** Pack overlapping intervals into lanes (0..n). */
const assignLanes = (dayEntries) => {
  const sorted = [...dayEntries].sort(
    (a, b) => new Date(a.started_at) - new Date(b.started_at),
  );
  const laneEnds = [];
  return sorted.map((entry) => {
    const start = new Date(entry.started_at).getTime();
    const end = new Date(entry.ended_at).getTime();
    let lane = laneEnds.findIndex((t) => t <= start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(end);
    } else {
      laneEnds[lane] = end;
    }
    return { entry, lane, start, end };
  });
};

const TimesheetsPage = () => {
  const { user, permissions } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [entries, setEntries] = useState([]);
  const [dayTotals, setDayTotals] = useState({});
  const [rangeTotals, setRangeTotals] = useState({
    duration_seconds: 0,
    entry_count: 0,
  });
  const [teamFilters, setTeamFilters] = useState(() => defaultTeamFilterState());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [logOpen, setLogOpen] = useState(false);
  const [editEntry, setEditEntry] = useState(null);
  const [initialTask, setInitialTask] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [viewEntry, setViewEntry] = useState(null);

  const accessScope = useMemo(() => {
    if (isSuperAdmin(permissions) || user?.role === 'super_admin') return 'org';
    const timesheetsScope = getModuleDataScope(
      permissions,
      'tasking',
      'timesheets',
    );
    const tasksScope = getModuleDataScope(permissions, 'tasking', 'tasks');
    const rank = {
      self: 1,
      team_direct: 2,
      team: 3,
      team_all: 3,
      department: 4,
      org: 5,
    };
    return (rank[timesheetsScope] || 1) >= (rank[tasksScope] || 1)
      ? timesheetsScope
      : tasksScope;
  }, [permissions, user?.role]);

  const canFilterTeam = accessScope !== 'self';
  const currentUserId = Number(user?.id) || null;

  const weekEnd = useMemo(() => addDays(weekStart, 6), [weekStart]);
  const weekStartKey = toDateKey(weekStart);
  const weekEndKey = toDateKey(weekEnd);
  const thisWeekStartKey = toDateKey(startOfWeek(new Date()));
  const isThisWeek = weekStartKey === thisWeekStartKey;

  const weekDays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = addDays(weekStart, i);
        return { date: d, dateKey: toDateKey(d) };
      }),
    [weekStart],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (USE_TIMESHEET_DUMMY_DATA) {
        let dummy = buildDummyTimesheetEntries({
          anchorDate: weekStart,
          currentUserId: currentUserId || 1,
          currentUser: user,
        });
        dummy = filterDummyEntriesByRange(dummy, weekStartKey, weekEndKey);
        if (teamFilters.team_filter === 'me' && currentUserId) {
          dummy = dummy.filter((e) => Number(e.user_id) === currentUserId);
        } else if (
          teamFilters.team_filter === 'user' &&
          teamFilters.team_filter_user_id
        ) {
          const uid = Number(teamFilters.team_filter_user_id);
          dummy = dummy.filter((e) => Number(e.user_id) === uid);
        }
        const summary = buildDummyTimesheetSummary(dummy);
        setEntries(dummy);
        setRangeTotals({
          duration_seconds: Number(summary.totals.duration_seconds || 0),
          entry_count: Number(summary.totals.entry_count || 0),
        });
        const map = {};
        summary.days.forEach((day) => {
          map[day.date] = {
            duration_seconds: Number(day.duration_seconds || 0),
            entry_count: Number(day.entry_count || 0),
          };
        });
        setDayTotals(map);
        return;
      }

      const params = {
        start_date: weekStartKey,
        end_date: weekEndKey,
        pageSize: 500,
      };
      appendTeamFilterParams(params, teamFilters);

      const summaryParams = {
        start_date: weekStartKey,
        end_date: weekEndKey,
      };
      appendTeamFilterParams(summaryParams, teamFilters);

      const [listRes, summaryRes] = await Promise.all([
        axiosInstance.get('/timesheets', { params }),
        axiosInstance.get('/timesheets/summary', { params: summaryParams }),
      ]);

      setEntries(listRes.data?.data || []);
      const totals = listRes.data?.totals || summaryRes.data?.data?.totals || {};
      setRangeTotals({
        duration_seconds: Number(totals.duration_seconds || 0),
        entry_count: Number(totals.entry_count || 0),
      });

      const map = {};
      (summaryRes.data?.data?.days || []).forEach((day) => {
        const key = String(day.date).slice(0, 10);
        map[key] = {
          duration_seconds: Number(day.duration_seconds || 0),
          entry_count: Number(day.entry_count || 0),
        };
      });
      setDayTotals(map);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load timesheet');
      setEntries([]);
      setDayTotals({});
      setRangeTotals({ duration_seconds: 0, entry_count: 0 });
    } finally {
      setLoading(false);
    }
  }, [weekStart, weekStartKey, weekEndKey, teamFilters, currentUserId, user]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const shouldLog = searchParams.get('log') === '1';
    const taskId = searchParams.get('task_id');
    if (!shouldLog && !taskId) return;

    const openWithTask = async () => {
      let task = null;
      if (taskId) {
        try {
          const res = await axiosInstance.get(`/tasks/${taskId}`);
          const t = res.data?.data;
          if (t?.id) {
            task = {
              id: t.id,
              label: t.title || `#${t.id}`,
              name: t.title || `#${t.id}`,
            };
          } else {
            task = {
              id: Number(taskId),
              label: `Task #${taskId}`,
              name: `Task #${taskId}`,
            };
          }
        } catch {
          task = {
            id: Number(taskId),
            label: `Task #${taskId}`,
            name: `Task #${taskId}`,
          };
        }
      }
      setInitialTask(task);
      setEditEntry(null);
      setLogOpen(true);
      setSearchParams({}, { replace: true });
    };

    openWithTask();
  }, [searchParams, setSearchParams]);

  const entriesByDay = useMemo(() => {
    const map = {};
    weekDays.forEach(({ dateKey }) => {
      map[dateKey] = [];
    });
    entries.forEach((entry) => {
      const key = toDateKey(entry.started_at);
      if (!map[key]) map[key] = [];
      map[key].push(entry);
    });
    Object.keys(map).forEach((key) => {
      map[key].sort(
        (a, b) => new Date(a.started_at) - new Date(b.started_at),
      );
    });
    return map;
  }, [entries, weekDays]);

  /** Prefer days with logs for the timeline; fall back to full week if empty. */
  const visibleDays = useMemo(() => {
    const withLogs = weekDays.filter(
      (d) => (entriesByDay[d.dateKey] || []).length > 0,
    );
    return withLogs.length > 0 ? withLogs : weekDays;
  }, [weekDays, entriesByDay]);

  useEffect(() => {
    if (!weekDays.length) return;
    const stillInWeek = weekDays.some((d) => d.dateKey === selectedDate);
    if (!stillInWeek) {
      const todayKey = toDateKey(new Date());
      const todayInWeek = weekDays.some((d) => d.dateKey === todayKey);
      setSelectedDate(todayInWeek ? todayKey : weekDays[0].dateKey);
    }
  }, [weekDays, selectedDate]);

  const hourBounds = useMemo(() => {
    let minH = 9;
    let maxH = 17;
    entries.forEach((entry) => {
      const s = new Date(entry.started_at);
      const e = new Date(entry.ended_at);
      if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return;
      minH = Math.min(minH, s.getHours());
      const endHour = e.getMinutes() > 0 || e.getSeconds() > 0
        ? e.getHours() + 1
        : e.getHours();
      maxH = Math.max(maxH, endHour);
    });
    if (maxH <= minH) maxH = minH + 8;
    return { minH, maxH };
  }, [entries]);

  const hourMarks = useMemo(() => {
    const marks = [];
    for (let h = hourBounds.minH; h <= hourBounds.maxH; h += 1) {
      marks.push(h);
    }
    return marks;
  }, [hourBounds]);

  const dayLayouts = useMemo(() => {
    const spanMs = (hourBounds.maxH - hourBounds.minH) * HOUR_MS || DAY_MS;
    const layout = {};
    visibleDays.forEach(({ dateKey }) => {
      const dayEntries = entriesByDay[dateKey] || [];
      const packed = assignLanes(dayEntries);
      const laneCount = Math.max(1, ...packed.map((p) => p.lane + 1), 1);
      const dayStart = new Date(`${dateKey}T00:00:00`);
      dayStart.setHours(hourBounds.minH, 0, 0, 0);
      const origin = dayStart.getTime();

      layout[dateKey] = {
        laneCount,
        blocks: packed.map(({ entry, lane, start, end }) => {
          const leftPct = Math.max(0, ((start - origin) / spanMs) * 100);
          const widthPct = Math.max(
            2.5,
            ((Math.max(end, start + 15 * 60 * 1000) - start) / spanMs) * 100,
          );
          return {
            entry,
            lane,
            leftPct: Math.min(leftPct, 97),
            widthPct: Math.min(widthPct, 100 - leftPct),
          };
        }),
      };
    });
    return layout;
  }, [visibleDays, entriesByDay, hourBounds]);

  const selectedEntries = entriesByDay[selectedDate] || [];
  const selectedTotals = dayTotals[selectedDate] || {
    duration_seconds: selectedEntries.reduce(
      (sum, e) => sum + Number(e.duration_seconds || 0),
      0,
    ),
    entry_count: selectedEntries.length,
  };
  const selectedHasOverlap = hasOverlappingEntries(selectedEntries);

  const shiftWeek = (delta) => {
    const next = addDays(weekStart, delta * 7);
    setWeekStart(next);
    const todayKey = toDateKey(new Date());
    const nextStartKey = toDateKey(next);
    const nextEndKey = toDateKey(addDays(next, 6));
    if (todayKey >= nextStartKey && todayKey <= nextEndKey) {
      setSelectedDate(todayKey);
    } else {
      setSelectedDate(nextStartKey);
    }
  };

  const goThisWeek = () => {
    const start = startOfWeek(new Date());
    setWeekStart(start);
    setSelectedDate(toDateKey(new Date()));
  };

  const isOwnEntry = (entry) =>
    currentUserId != null && Number(entry?.user_id) === currentUserId;

  const openCreate = (task = null) => {
    setInitialTask(task);
    setEditEntry(null);
    setLogOpen(true);
  };

  const openEdit = (entry) => {
    if (!isOwnEntry(entry)) return;
    setInitialTask(null);
    setEditEntry(entry);
    setLogOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;
    if (USE_TIMESHEET_DUMMY_DATA || deleteTarget._dummy) {
      setEntries((prev) => prev.filter((e) => e.id !== deleteTarget.id));
      setDeleteTarget(null);
      return;
    }
    try {
      await axiosInstance.delete(`/timesheets/${deleteTarget.id}`);
      setDeleteTarget(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete entry');
      setDeleteTarget(null);
    }
  };

  const laneHeight = 58;
  const laneGap = 8;

  return (
    <>
      <Navbar />
      <div className="list-wrapper timesheet-wrapper">
        <PageHeader
          className="ts-page-header"
          title="Timesheets"
          showAdd
          addTitle="Log Time"
          onAddClick={() => openCreate(null)}
          showBackButton={false}
          onRefresh={load}
          refreshing={loading}
          rightElement={
            <Link to="/timesheets/dashboard" className="secondary_btn ts-desktop-only">
              Team dashboard
            </Link>
          }
        />

        <div className="list-content timesheet-page">
          {error ? (
            <div
              className="status-message status-message--error"
              style={{ marginBottom: 12 }}
            >
              {error}
            </div>
          ) : null}

          <div className="ts-weekbar">
            <div className="ts-weekbar__nav">
              <button
                type="button"
                className="ts-weekbar__arrow"
                onClick={() => shiftWeek(-1)}
                aria-label="Previous week"
              >
                <FiChevronLeft />
              </button>
              <button type="button" className="ts-weekbar__range" onClick={goThisWeek}>
                <span>{formatWeekRangeLabel(weekStart)}</span>
                <FiChevronDown />
              </button>
              <button
                type="button"
                className="ts-weekbar__arrow"
                onClick={() => shiftWeek(1)}
                aria-label="Next week"
              >
                <FiChevronRight />
              </button>
            </div>
            <div className="ts-weekbar__meta">
              {isThisWeek ? (
                <span className="ts-weekbar__badge">This week</span>
              ) : (
                <button
                  type="button"
                  className="ts-weekbar__badge ts-weekbar__badge--btn"
                  onClick={goThisWeek}
                >
                  Jump to this week
                </button>
              )}
              <div className="ts-weekbar__totals">
                {formatDuration(rangeTotals.duration_seconds)}
                <span className="ts-weekbar__dot">•</span>
                {rangeTotals.entry_count} entr
                {rangeTotals.entry_count === 1 ? 'y' : 'ies'}
              </div>
            </div>
            {canFilterTeam ? (
              <div className="ts-weekbar__team">
                <TeamFilter
                  filters={teamFilters}
                  onFilterChange={(key, value) =>
                    setTeamFilters((prev) => ({ ...prev, [key]: value }))
                  }
                  label="Team member / Report"
                  personLabel="Specific person"
                />
              </div>
            ) : null}
          </div>

          {loading ? (
            <div className="loading">Loading timesheet…</div>
          ) : (
            <>
              <div className="ts-daystrip" role="tablist" aria-label="Week days">
                {weekDays.map(({ date, dateKey }) => {
                  const selected = selectedDate === dateKey;
                  const count = (entriesByDay[dateKey] || []).length;
                  return (
                    <button
                      key={dateKey}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      className={`ts-daystrip__day${selected ? ' ts-daystrip__day--selected' : ''}${count ? ' ts-daystrip__day--has-entries' : ''}`}
                      onClick={() => setSelectedDate(dateKey)}
                    >
                      {formatDayStrip(date)}
                    </button>
                  );
                })}
              </div>

              <div className="ts-timeline card ts-desktop-only">
                <div className="ts-timeline__head">
                  <div className="ts-timeline__daycol-spacer" />
                  <div className="ts-timeline__hours">
                    {hourMarks.map((h) => (
                      <span key={h} className="ts-timeline__hour">
                        {String(h).padStart(2, '0')}:00
                      </span>
                    ))}
                  </div>
                </div>

                <div className="ts-timeline__body">
                  {visibleDays.map(({ dateKey }) => {
                    const dayEntries = entriesByDay[dateKey] || [];
                    const totals = dayTotals[dateKey] || {
                      duration_seconds: dayEntries.reduce(
                        (sum, e) => sum + Number(e.duration_seconds || 0),
                        0,
                      ),
                      entry_count: dayEntries.length,
                    };
                    const layout = dayLayouts[dateKey] || {
                      laneCount: 1,
                      blocks: [],
                    };
                    const selected = selectedDate === dateKey;
                    const trackHeight =
                      layout.laneCount * laneHeight +
                      Math.max(0, layout.laneCount - 1) * laneGap;

                    return (
                      <div
                        key={dateKey}
                        role="button"
                        tabIndex={0}
                        className={`ts-dayrow${selected ? ' ts-dayrow--selected' : ''}`}
                        onClick={() => setSelectedDate(dateKey)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedDate(dateKey);
                          }
                        }}
                      >
                        <div className="ts-dayrow__meta">
                          <strong>{formatDayName(dateKey)}</strong>
                          <span>{formatDayDate(dateKey)}</span>
                          <em>
                            {dayEntries.length
                              ? formatDuration(totals.duration_seconds)
                              : '0h'}
                          </em>
                        </div>
                        <div
                          className="ts-dayrow__track"
                          style={{
                            minHeight: Math.max(64, trackHeight),
                            '--ts-hour-count': Math.max(1, hourMarks.length - 1),
                          }}
                        >
                          {layout.blocks.map(({ entry, lane, leftPct, widthPct }) => (
                            <button
                              type="button"
                              key={entry.id}
                              className="ts-block"
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`,
                                top: lane * (laneHeight + laneGap),
                                height: laneHeight,
                              }}
                              title={`${entryTitle(entry)} · ${formatTime(entry.started_at)} – ${formatTime(entry.ended_at)}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDate(dateKey);
                                setViewEntry(entry);
                              }}
                            >
                              <strong className="ts-block__title">
                                {entryTitle(entry)}
                              </strong>
                              <span className="ts-block__time">
                                {formatTime(entry.started_at)} –{' '}
                                {formatTime(entry.ended_at)}
                              </span>
                              <span className="ts-block__dur">
                                {formatDuration(entry.duration_seconds)}
                                {entry.task?.id ? ` · #${entry.task.id}` : ''}
                              </span>
                            </button>
                          ))}
                          {!layout.blocks.length ? (
                            <span className="ts-dayrow__empty">No entries</span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <section className="ts-mobile-day ts-mobile-only">
                <header className="ts-mobile-day__header">
                  <h3>{formatDayHeading(selectedDate)}</h3>
                  <span className="ts-mobile-day__total">
                    {formatDuration(selectedTotals.duration_seconds)}
                  </span>
                </header>

                {selectedHasOverlap ? (
                  <div className="ts-overlap-hint">
                    <FiInfo aria-hidden />
                    <span>Overlapping entries</span>
                  </div>
                ) : null}

                {selectedEntries.length === 0 ? (
                  <div className="ts-mobile-day__empty">
                    No time logged for this day.
                  </div>
                ) : (
                  <div className="ts-mobile-timeline">
                    {selectedEntries.map((entry) => (
                      <div key={entry.id} className="ts-mobile-entry">
                        <span className="ts-mobile-entry__rail" aria-hidden>
                          <span className="ts-mobile-entry__node" />
                        </span>
                        <div
                          className="ts-mobile-entry__card"
                          role="button"
                          tabIndex={0}
                          onClick={() => setViewEntry(entry)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setViewEntry(entry);
                            }
                          }}
                        >
                          <div className="ts-mobile-entry__main">
                            <strong title={entryTitle(entry)}>
                              {entryTitle(entry)}
                            </strong>
                            <span>
                              {formatTime(entry.started_at)} –{' '}
                              {formatTime(entry.ended_at)}
                              <span className="ts-mobile-entry__dot">•</span>
                              {formatDuration(entry.duration_seconds)}
                            </span>
                          </div>
                          {entry.task?.id ? (
                            <Link
                              to={`/tasks/view/${entry.task.id}`}
                              className="ts-mobile-entry__task"
                              onClick={(e) => e.stopPropagation()}
                            >
                              Task #{entry.task.id}
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="ts-daydetail card ts-desktop-only">
                <header className="ts-daydetail__header">
                  <h3>
                    {formatDayLong(selectedDate)} — Activities (
                    {selectedTotals.entry_count || selectedEntries.length})
                  </h3>
                  <button
                    type="button"
                    className="primary_btn"
                    onClick={() => openCreate(null)}
                  >
                    <FiPlus /> Log Time
                  </button>
                </header>

                {selectedEntries.length === 0 ? (
                  <div className="ts-daydetail__empty">
                    No time logged for this day.
                  </div>
                ) : (
                  <div className="table-container">
                    <table className="data-table ts-daydetail__table">
                      <thead>
                        <tr>
                          <th>Activity</th>
                          <th>Time</th>
                          <th>Duration</th>
                          <th>Task</th>
                          <th className="table-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedEntries.map((entry) => (
                          <tr key={entry.id}>
                            <td>
                              <div className="ts-daydetail__activity">
                                <strong title={entryTitle(entry)}>
                                  {entryTitle(entry)}
                                </strong>
                                {entry.task?.title && entry.description ? (
                                  <span title={entry.description}>
                                    {entry.description}
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            <td className="ts-daydetail__nowrap">
                              {formatTime(entry.started_at)} –{' '}
                              {formatTime(entry.ended_at)}
                            </td>
                            <td className="ts-daydetail__nowrap">
                              {formatDuration(entry.duration_seconds)}
                            </td>
                            <td>
                              {entry.task?.id ? (
                                <Link
                                  to={`/tasks/view/${entry.task.id}`}
                                  className="ts-daydetail__task"
                                >
                                  #{entry.task.id}
                                </Link>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="table-actions">
                              {isOwnEntry(entry) ? (
                                <div className="ts-daydetail__actions">
                                  <button
                                    type="button"
                                    className="timesheet-icon-btn"
                                    onClick={() => openEdit(entry)}
                                    title="Edit"
                                  >
                                    <FiEdit2 />
                                  </button>
                                  <button
                                    type="button"
                                    className="timesheet-icon-btn timesheet-icon-btn--danger"
                                    onClick={() => setDeleteTarget(entry)}
                                    title="Delete"
                                  >
                                    <FiTrash2 />
                                  </button>
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <div className="ts-mobile-cta ts-mobile-only">
                <button
                  type="button"
                  className="ts-mobile-cta__btn"
                  onClick={() => openCreate(null)}
                >
                  <FiPlus /> Log time
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <Modal
        open={!!viewEntry}
        onClose={() => setViewEntry(null)}
        title=""
        panelClassName="ts-entry-modal"
      >
        {viewEntry ? (
          <div className="ts-entry-popup">
            <div className="ts-entry-popup__hero">
              <div className="ts-entry-popup__hero-top">
                <span className="ts-entry-popup__eyebrow">Time entry</span>
                <span className="ts-entry-popup__duration-pill">
                  <FiClock />
                  {formatDuration(viewEntry.duration_seconds)}
                </span>
              </div>
              <h3
                className="ts-entry-popup__title"
                title={entryTitle(viewEntry)}
              >
                {entryTitle(viewEntry)}
              </h3>
              {viewEntry.description &&
              viewEntry.task?.title &&
              viewEntry.description !== viewEntry.task.title ? (
                <p
                  className="ts-entry-popup__notes"
                  title={viewEntry.description}
                >
                  {viewEntry.description}
                </p>
              ) : !viewEntry.task?.title && viewEntry.description ? (
                <p
                  className="ts-entry-popup__notes"
                  title={viewEntry.description}
                >
                  {viewEntry.description}
                </p>
              ) : null}
            </div>

            <div className="ts-entry-popup__cards">
              <div className="ts-entry-popup__card">
                <span className="ts-entry-popup__card-icon" aria-hidden>
                  <FiCalendar />
                </span>
                <div>
                  <span className="ts-entry-popup__card-label">Date</span>
                  <strong>{formatDayLong(toDateKey(viewEntry.started_at))}</strong>
                </div>
              </div>
              <div className="ts-entry-popup__card">
                <span className="ts-entry-popup__card-icon" aria-hidden>
                  <FiClock />
                </span>
                <div>
                  <span className="ts-entry-popup__card-label">Time</span>
                  <strong>
                    {formatTime(viewEntry.started_at)} –{' '}
                    {formatTime(viewEntry.ended_at)}
                  </strong>
                </div>
              </div>
              <div className="ts-entry-popup__card ts-entry-popup__card--wide">
                <span className="ts-entry-popup__card-icon" aria-hidden>
                  <FiLink />
                </span>
                <div>
                  <span className="ts-entry-popup__card-label">Task</span>
                  {viewEntry.task?.id ? (
                    <Link
                      to={`/tasks/view/${viewEntry.task.id}`}
                      className="ts-entry-popup__task-link"
                      title={
                        viewEntry.task.title
                          ? `#${viewEntry.task.id} — ${viewEntry.task.title}`
                          : `#${viewEntry.task.id}`
                      }
                      onClick={() => setViewEntry(null)}
                    >
                      #{viewEntry.task.id}
                      {viewEntry.task.title ? ` — ${viewEntry.task.title}` : ''}
                    </Link>
                  ) : (
                    <strong className="ts-entry-popup__muted">No linked task</strong>
                  )}
                </div>
              </div>
            </div>

            <div className="ts-entry-popup__actions">
              {isOwnEntry(viewEntry) ? (
                <>
                  <button
                    type="button"
                    className="ts-entry-popup__btn ts-entry-popup__btn--ghost"
                    onClick={() => {
                      const entry = viewEntry;
                      setViewEntry(null);
                      openEdit(entry);
                    }}
                  >
                    <FiEdit2 /> Edit
                  </button>
                  <button
                    type="button"
                    className="ts-entry-popup__btn ts-entry-popup__btn--danger"
                    onClick={() => {
                      const entry = viewEntry;
                      setViewEntry(null);
                      setDeleteTarget(entry);
                    }}
                  >
                    <FiTrash2 /> Delete
                  </button>
                </>
              ) : null}
              <button
                type="button"
                className="ts-entry-popup__btn ts-entry-popup__btn--primary"
                onClick={() => setViewEntry(null)}
              >
                Close
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      <LogTimeForm
        open={logOpen}
        onClose={() => {
          setLogOpen(false);
          setEditEntry(null);
          setInitialTask(null);
        }}
        onSaved={load}
        initialTask={initialTask}
        editEntry={editEntry}
      />

      <ConfirmationModal
        isOpen={!!deleteTarget}
        text="Delete this time entry?"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
};

export default TimesheetsPage;
