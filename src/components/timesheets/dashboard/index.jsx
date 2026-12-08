import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiClock, FiUsers, FiList } from 'react-icons/fi';
import axiosInstance from '../../../utils/axios';
import Navbar from '../../Navbar';
import PageHeader from '../../common/PageHeader';
import Pagination from '../../common/Pagination';
import {
  DateFilter,
  DateRangeFilter,
  SearchFilter,
  SearchButton,
  ClearButton,
  CollapsibleFilters,
  TeamFilter,
  defaultTeamFilterState,
  appendTeamFilterParams,
} from '../../common/filters';
import useFiltersPanel from '../../../hooks/useFiltersPanel';
import { useAuth } from '../../../context/AuthContext';
import {
  USE_TIMESHEET_DUMMY_DATA,
  buildDummyTimesheetDashboard,
} from '../dummyData';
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

const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatUser = (user) => {
  if (!user) return '—';
  const name = `${user.first_name || ''} ${user.last_name || ''}`.trim();
  return name || user.email || `User #${user.id}`;
};

const defaultFilters = () => {
  const start = startOfWeek(new Date());
  const end = addDays(start, 6);
  return {
    search: '',
    date: '',
    start_date: toDateKey(start),
    end_date: toDateKey(end),
    ...defaultTeamFilterState(),
    team_filter: 'entire',
  };
};

const TimesheetsDashboard = () => {
  const { user } = useAuth();
  const { filtersOpen, toggleFilters } = useFiltersPanel();
  const [tempFilters, setTempFilters] = useState(defaultFilters);
  const [appliedFilters, setAppliedFilters] = useState(defaultFilters);
  const [byReportee, setByReportee] = useState([]);
  const [entries, setEntries] = useState([]);
  const [totals, setTotals] = useState({
    duration_seconds: 0,
    entry_count: 0,
    reportee_count_with_logs: 0,
  });
  const [filterMeta, setFilterMeta] = useState({ reportee_count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [activeTab, setActiveTab] = useState('reportees'); // reportees | listing

  const rangeParams = useMemo(() => {
    if (appliedFilters.date) {
      return { start_date: appliedFilters.date, end_date: appliedFilters.date };
    }
    const fallback = defaultFilters();
    return {
      start_date: appliedFilters.start_date || fallback.start_date,
      end_date:
        appliedFilters.end_date ||
        appliedFilters.start_date ||
        fallback.end_date,
    };
  }, [appliedFilters]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (USE_TIMESHEET_DUMMY_DATA) {
        const anchor = rangeParams.start_date
          ? new Date(`${rangeParams.start_date}T00:00:00`)
          : new Date();
        const payload = buildDummyTimesheetDashboard({
          anchorDate: Number.isNaN(anchor.getTime()) ? new Date() : anchor,
          currentUserId: Number(user?.id) || 1,
          currentUser: user,
          page,
          pageSize,
          search: appliedFilters.search || '',
          teamFilter: appliedFilters.team_filter || 'entire',
          teamFilterUserId: appliedFilters.team_filter_user_id || null,
        });
        setByReportee(payload.by_reportee);
        setEntries(payload.data);
        setTotals(payload.totals);
        setFilterMeta({ reportee_count: payload.filters.reportee_count });
        setTotalItems(payload.pagination.total);
        setTotalPages(payload.pagination.totalPages);
        return;
      }

      const params = {
        ...rangeParams,
        page,
        pageSize,
      };
      if (appliedFilters.search?.trim()) {
        params.search = appliedFilters.search.trim();
      }
      appendTeamFilterParams(params, appliedFilters);

      const res = await axiosInstance.get('/timesheets/dashboard', { params });
      const payload = res.data?.data || {};
      setByReportee(Array.isArray(payload.by_reportee) ? payload.by_reportee : []);
      setEntries(Array.isArray(payload.data) ? payload.data : []);
      setTotals({
        duration_seconds: Number(payload.totals?.duration_seconds || 0),
        entry_count: Number(payload.totals?.entry_count || 0),
        reportee_count_with_logs: Number(
          payload.totals?.reportee_count_with_logs || 0,
        ),
      });
      setFilterMeta({
        reportee_count: Number(payload.filters?.reportee_count || 0),
      });
      setTotalItems(Number(payload.pagination?.total || 0));
      setTotalPages(Number(payload.pagination?.totalPages || 1));
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to load timesheets dashboard',
      );
      setByReportee([]);
      setEntries([]);
      setTotals({
        duration_seconds: 0,
        entry_count: 0,
        reportee_count_with_logs: 0,
      });
      setFilterMeta({ reportee_count: 0 });
      setTotalItems(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, rangeParams, page, pageSize, user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleTempFilterChange = (key, value) => {
    setTempFilters((prev) => {
      const next = { ...prev, [key]: value };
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

  const applyFilters = () => {
    setPage(1);
    setAppliedFilters({ ...tempFilters });
  };

  const clearFilters = () => {
    const next = defaultFilters();
    setTempFilters(next);
    setAppliedFilters(next);
    setPage(1);
  };

  const pickReportee = (userId) => {
    setTempFilters((prev) => ({
      ...prev,
      team_filter: 'user',
      team_filter_user_id: String(userId),
    }));
    setAppliedFilters((prev) => ({
      ...prev,
      team_filter: 'user',
      team_filter_user_id: String(userId),
    }));
    setPage(1);
    setActiveTab('listing');
  };

  return (
    <>
      <Navbar />
      <div className="list-wrapper">
        <PageHeader
          title="Timesheets Dashboard"
          showBackButton={false}
          showFilterToggle
          filtersOpen={filtersOpen}
          onFilterToggle={toggleFilters}
          onRefresh={load}
          refreshing={loading}
          rightElement={
            <Link to="/timesheets" className="secondary_btn">
              My timesheets
            </Link>
          }
        />

        <div className="list-content timesheet-dashboard">
          {error ? (
            <div
              className="status-message status-message--error"
              style={{ marginBottom: 12 }}
            >
              {error}
            </div>
          ) : null}

          <CollapsibleFilters open={filtersOpen}>
            <div className="timesheet-dashboard__filters">
              <TeamFilter
                filters={tempFilters}
                onFilterChange={handleTempFilterChange}
                label="Reportees"
                personLabel="Specific reportee"
              />
              <DateFilter
                filterKey="date"
                label="Date"
                filters={tempFilters}
                onFilterChange={handleTempFilterChange}
              />
              <DateRangeFilter
                startKey="start_date"
                endKey="end_date"
                label="Date range"
                filters={tempFilters}
                onFilterChange={handleTempFilterChange}
                startPlaceholder="From"
                endPlaceholder="To"
              />
              <SearchFilter
                filterKey="search"
                label="Search"
                placeholder="Name, task, note…"
                filters={tempFilters}
                onFilterChange={handleTempFilterChange}
              />
              <div className="timesheet-dashboard__filter-actions">
                <SearchButton onClick={applyFilters} />
                <ClearButton onClick={clearFilters} />
                <button
                  type="button"
                  className="secondary_btn"
                  onClick={() => {
                    const today = toDateKey(new Date());
                    const next = {
                      ...tempFilters,
                      date: today,
                      start_date: today,
                      end_date: today,
                    };
                    setTempFilters(next);
                    setAppliedFilters(next);
                    setPage(1);
                  }}
                >
                  Today
                </button>
                <button
                  type="button"
                  className="secondary_btn"
                  onClick={() => {
                    const next = defaultFilters();
                    setTempFilters({
                      ...next,
                      team_filter: tempFilters.team_filter,
                      team_filter_user_id: tempFilters.team_filter_user_id,
                    });
                    setAppliedFilters({
                      ...next,
                      team_filter: tempFilters.team_filter,
                      team_filter_user_id: tempFilters.team_filter_user_id,
                    });
                    setPage(1);
                  }}
                >
                  This week
                </button>
              </div>
            </div>
          </CollapsibleFilters>

          <div className="timesheet-dashboard__kpis">
            <div className="timesheet-dashboard__kpi">
              <FiClock />
              <div>
                <span>Total time</span>
                <strong>{formatDuration(totals.duration_seconds)}</strong>
              </div>
            </div>
            <div className="timesheet-dashboard__kpi">
              <FiList />
              <div>
                <span>Entries</span>
                <strong>{totals.entry_count}</strong>
              </div>
            </div>
            <div className="timesheet-dashboard__kpi">
              <FiUsers />
              <div>
                <span>Reportees with logs</span>
                <strong>
                  {totals.reportee_count_with_logs}
                  <small> / {filterMeta.reportee_count || 0}</small>
                </strong>
              </div>
            </div>
          </div>

          <section className="timesheet-dashboard__section">
            <div
              className="timesheet-dashboard__tabs"
              role="tablist"
              aria-label="Timesheet views"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'reportees'}
                className={`timesheet-dashboard__tab${
                  activeTab === 'reportees' ? ' is-active' : ''
                }`}
                onClick={() => setActiveTab('reportees')}
              >
                <FiUsers />
                Reportee activity
                <span className="timesheet-dashboard__tab-count">
                  {byReportee.length}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'listing'}
                className={`timesheet-dashboard__tab${
                  activeTab === 'listing' ? ' is-active' : ''
                }`}
                onClick={() => setActiveTab('listing')}
              >
                <FiList />
                Timesheet listing
                <span className="timesheet-dashboard__tab-count">
                  {totals.entry_count}
                </span>
              </button>
            </div>

            <div className="timesheet-dashboard__tab-panel" role="tabpanel">
              {activeTab === 'reportees' ? (
                loading ? (
                  <div className="loading">Loading…</div>
                ) : byReportee.length === 0 ? (
                  <p className="timesheet-dashboard__empty">
                    No reportee timesheets for this filter.
                  </p>
                ) : (
                  <div className="table-container">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Reportee</th>
                          <th>Email</th>
                          <th>Entries</th>
                          <th>Total time</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {byReportee.map((row) => (
                          <tr key={row.user_id}>
                            <td>{row.full_name}</td>
                            <td>{row.email || '—'}</td>
                            <td>{row.entry_count}</td>
                            <td>{formatDuration(row.duration_seconds)}</td>
                            <td>
                              <button
                                type="button"
                                className="secondary_btn"
                                onClick={() => pickReportee(row.user_id)}
                              >
                                View logs
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : loading ? (
                <div className="loading">Loading…</div>
              ) : entries.length === 0 ? (
                <p className="timesheet-dashboard__empty">
                  No timesheet entries for this filter.
                </p>
              ) : (
                <>
                  <div className="table-container">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Reportee</th>
                          <th>Work</th>
                          <th>Started</th>
                          <th>Ended</th>
                          <th>Duration</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entries.map((entry) => (
                          <tr key={entry.id}>
                            <td>{formatUser(entry.user)}</td>
                            <td>
                              <div style={{ fontWeight: 600 }}>
                                {entry.task?.title ||
                                  entry.description ||
                                  'Work log'}
                              </div>
                              {entry.task?.title && entry.description ? (
                                <div style={{ fontSize: 12, color: '#64748b' }}>
                                  {entry.description}
                                </div>
                              ) : null}
                              {entry.task?.id ? (
                                <div style={{ fontSize: 12, color: '#64748b' }}>
                                  Task #{entry.task.id}
                                </div>
                              ) : null}
                            </td>
                            <td>{formatDateTime(entry.started_at)}</td>
                            <td>{formatDateTime(entry.ended_at)}</td>
                            <td>{formatDuration(entry.duration_seconds)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    currentPage={page}
                    totalPages={totalPages}
                    pageSize={pageSize}
                    totalItems={totalItems}
                    onPageChange={setPage}
                    onPageSizeChange={(size) => {
                      setPageSize(size);
                      setPage(1);
                    }}
                  />
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  );
};

export default TimesheetsDashboard;
