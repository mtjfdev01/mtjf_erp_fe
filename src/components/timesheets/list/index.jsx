import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FiClock,
  FiEdit2,
  FiPlus,
  FiTrash2,
} from 'react-icons/fi';
import axiosInstance from '../../../utils/axios';
import Navbar from '../../Navbar';
import PageHeader from '../../common/PageHeader';
import ConfirmationModal from '../../common/ConfirmationModal';
import { DateFilter, DateRangeFilter } from '../../common/filters';
import LogTimeForm from '../LogTimeForm';
import {
  USE_DUMMY_TIMESHEETS,
  buildDummyListPayload,
} from '../dummyTimesheets';
import './index.css';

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
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
};

const formatTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const formatDayLabel = (dateKey) => {
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const defaultRangeFilters = () => {
  const start = startOfWeek(new Date());
  const end = addDays(start, 6);
  return {
    date: '',
    start_date: toDateKey(start),
    end_date: toDateKey(end),
  };
};

const TimesheetsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState(defaultRangeFilters);
  const [entries, setEntries] = useState([]);
  const [dayTotals, setDayTotals] = useState({});
  const [rangeTotals, setRangeTotals] = useState({ duration_seconds: 0, entry_count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [logOpen, setLogOpen] = useState(false);
  const [editEntry, setEditEntry] = useState(null);
  const [initialTask, setInitialTask] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const rangeParams = useMemo(() => {
    if (filters.date) {
      return { start_date: filters.date, end_date: filters.date };
    }
    const fallback = defaultRangeFilters();
    return {
      start_date: filters.start_date || fallback.start_date,
      end_date: filters.end_date || filters.start_date || fallback.end_date,
    };
  }, [filters]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // TEMP: frontend-only dummy data (toggle in dummyTimesheets.js)
      if (USE_DUMMY_TIMESHEETS) {
        const dummy = buildDummyListPayload();
        setEntries(dummy.data);
        setRangeTotals(dummy.totals);
        const map = {};
        dummy.days.forEach((day) => {
          map[day.date] = {
            duration_seconds: day.duration_seconds,
            entry_count: day.entry_count,
          };
        });
        setDayTotals(map);
        return;
      }

      const params = {
        ...rangeParams,
        pageSize: 200,
      };
      const [listRes, summaryRes] = await Promise.all([
        axiosInstance.get('/timesheets', { params }),
        axiosInstance.get('/timesheets/summary', {
          params: {
            start_date: rangeParams.start_date,
            end_date: rangeParams.end_date,
          },
        }),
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
  }, [rangeParams]);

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
            task = { id: Number(taskId), label: `Task #${taskId}`, name: `Task #${taskId}` };
          }
        } catch {
          task = { id: Number(taskId), label: `Task #${taskId}`, name: `Task #${taskId}` };
        }
      }
      setInitialTask(task);
      setEditEntry(null);
      setLogOpen(true);
      setSearchParams({}, { replace: true });
    };

    openWithTask();
  }, [searchParams, setSearchParams]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      // Single date clears conflicting range when set
      if (key === 'date' && value) {
        next.start_date = value;
        next.end_date = value;
      }
      if ((key === 'start_date' || key === 'end_date') && value) {
        next.date = '';
      }
      return next;
    });
  };

  // Only days that have at least one log
  const daysWithLogs = useMemo(() => {
    const map = {};
    entries.forEach((entry) => {
      const key = toDateKey(entry.started_at);
      if (!key) return;
      if (!map[key]) map[key] = [];
      map[key].push(entry);
    });
    return Object.keys(map)
      .sort((a, b) => (a < b ? 1 : -1))
      .map((key) => ({
        dateKey: key,
        entries: map[key],
        totals: dayTotals[key] || {
          duration_seconds: map[key].reduce(
            (sum, e) => sum + Number(e.duration_seconds || 0),
            0,
          ),
          entry_count: map[key].length,
        },
      }));
  }, [entries, dayTotals]);

  const openCreate = (task = null) => {
    setInitialTask(task);
    setEditEntry(null);
    setLogOpen(true);
  };

  const openEdit = (entry) => {
    setInitialTask(null);
    setEditEntry(entry);
    setLogOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;
    try {
      await axiosInstance.delete(`/timesheets/${deleteTarget.id}`);
      setDeleteTarget(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete entry');
      setDeleteTarget(null);
    }
  };

  const rangeLabel = filters.date
    ? formatDayLabel(filters.date)
    : `${filters.start_date || '…'} – ${filters.end_date || '…'}`;

  return (
    <>
      <Navbar />
      <div className="list-wrapper">
        <PageHeader
          title="Timesheets"
          showAdd
          addTitle="Log Time"
          onAddClick={() => openCreate(null)}
          showBackButton={false}
          onRefresh={load}
          refreshing={loading}
          rightElement={
            <Link to="/timesheets/dashboard" className="secondary_btn">
              Team dashboard
            </Link>
          }
        />

        <div className="list-content timesheet-page">
          {error ? (
            <div className="status-message status-message--error" style={{ marginBottom: 12 }}>
              {error}
            </div>
          ) : null}

          <div className="timesheet-filters">
            <DateFilter
              filterKey="date"
              label="Date"
              filters={filters}
              onFilterChange={handleFilterChange}
            />
            <DateRangeFilter
              startKey="start_date"
              endKey="end_date"
              label="Date range"
              filters={filters}
              onFilterChange={handleFilterChange}
              startPlaceholder="From"
              endPlaceholder="To"
            />
            <div className="timesheet-filters__presets">
              <button
                type="button"
                className="secondary_btn"
                onClick={() => {
                  const today = toDateKey(new Date());
                  setFilters({ date: today, start_date: today, end_date: today });
                }}
              >
                Today
              </button>
              <button
                type="button"
                className="secondary_btn"
                onClick={() => setFilters(defaultRangeFilters())}
              >
                This week
              </button>
            </div>
          </div>

          <div className="timesheet-toolbar">
            <div className="timesheet-toolbar__label">
              <FiClock />
              <span>{rangeLabel}</span>
            </div>
            <div className="timesheet-toolbar__totals">
              <span>
                {rangeTotals.entry_count} entr
                {rangeTotals.entry_count === 1 ? 'y' : 'ies'}
              </span>
              <strong>{formatDuration(rangeTotals.duration_seconds)}</strong>
              <button type="button" className="primary_btn" onClick={() => openCreate(null)}>
                <FiPlus /> Log Time
              </button>
            </div>
          </div>

          {loading ? (
            <div className="loading">Loading timesheet…</div>
          ) : daysWithLogs.length === 0 ? (
            <div className="timesheet-empty-range">
              <p>No time logged for this date range.</p>
              <button type="button" className="primary_btn" onClick={() => openCreate(null)}>
                <FiPlus /> Log Time
              </button>
            </div>
          ) : (
            <div className="timesheet-week">
              {daysWithLogs.map(({ dateKey, entries: dayEntries, totals }) => {
                const isToday = dateKey === toDateKey(new Date());
                return (
                  <section
                    key={dateKey}
                    className={`timesheet-day${isToday ? ' timesheet-day--today' : ''}`}
                  >
                    <header className="timesheet-day__header">
                      <div>
                        <h3>{formatDayLabel(dateKey)}</h3>
                        <p>
                          {totals.entry_count || dayEntries.length} entr
                          {(totals.entry_count || dayEntries.length) === 1 ? 'y' : 'ies'} ·{' '}
                          {formatDuration(totals.duration_seconds)}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="timesheet-day__add"
                        onClick={() => openCreate(null)}
                        title="Log time"
                      >
                        <FiPlus />
                      </button>
                    </header>

                    <ul className="timesheet-day__list">
                      {dayEntries.map((entry) => (
                        <li key={entry.id} className="timesheet-entry">
                          <div className="timesheet-entry__main">
                            <strong>
                              {entry.task?.title || entry.description || 'Work log'}
                            </strong>
                            {entry.task?.title && entry.description ? (
                              <span className="timesheet-entry__note">
                                {entry.description}
                              </span>
                            ) : null}
                            <span className="timesheet-entry__meta">
                              {formatTime(entry.started_at)} – {formatTime(entry.ended_at)} ·{' '}
                              {formatDuration(entry.duration_seconds)}
                              {entry.task?.id ? ` · Task #${entry.task.id}` : ''}
                            </span>
                          </div>
                          {!USE_DUMMY_TIMESHEETS ? (
                            <div className="timesheet-entry__actions">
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
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>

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
