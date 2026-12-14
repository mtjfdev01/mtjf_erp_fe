import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Chart, registerables } from 'chart.js';
import axiosInstance from '../../../../utils/axios';
import { useAuth } from '../../../../context/AuthContext';
import { hasPermission } from '../../../../utils/permissions';
import Modal from '../../../common/Modal';
import Pagination from '../../../common/Pagination';
import { FiKey, FiSearch, FiUser } from 'react-icons/fi';
import '../../../../styles/variables.css';
import '../../../../styles/components.css';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';
import { GEO_TYPE_LABELS } from '../../../../utils/geographicAssignment';
import '../GeographicAssignmentPicker/GeographicAssignmentPicker.css';
import './UserPerformance.css';

Chart.register(...registerables);

const formatLabel = (value) => {
  if (!value) return '—';
  return String(value)
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const formatDate = (dateString) => {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString();
};

const formatManager = (manager) => {
  if (!manager) return '—';
  const name = [manager.first_name, manager.last_name].filter(Boolean).join(' ');
  return name || manager.email || `User #${manager.id}`;
};

const formatManagers = (managers, fallbackManager) => {
  const list = Array.isArray(managers) && managers.length
    ? managers
    : fallbackManager
      ? [fallbackManager]
      : [];
  if (!list.length) return '—';
  return list.map(formatManager).join(', ');
};

const formatAmount = (amount) => {
  if (amount == null || Number.isNaN(Number(amount))) return '—';
  return `Rs. ${Number(amount).toLocaleString()}`;
};

const formatDuration = (totalSeconds) => {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

const DmsPeriodMetrics = ({ title, stats }) => {
  if (!stats) return null;

  return (
    <div style={{ marginTop: '1rem' }}>
      <h4 className="perf-subtitle">{title}</h4>
      <div className="perf-metrics-grid perf-metrics-grid--dms">
        <MetricCard label="Donation Boxes Assigned" value={stats.donation_boxes_assigned ?? 0} accent="blue" />
        <MetricCard label="Donation Box Collection" value={formatAmount(stats.donations_box_collection)} accent="indigo" />
        <MetricCard label="Donations Added" value={stats.donations_added ?? 0} accent="violet" />
        <MetricCard label="Donor Registered" value={stats.donor_registered ?? 0} accent="green" />
        <MetricCard label="Donation Boxes Registered" value={stats.donation_boxes_registered ?? 0} accent="amber" />
        <MetricCard label="Follow-ups" value={stats.followups ?? 0} accent="blue" />
        <MetricCard label="Follow-ups Completed" value={stats.followups_completed ?? 0} accent="green" />
        <MetricCard label="Overdue Follow-ups" value={stats.followups_overdue ?? 0} accent="red" />
        <MetricCard label="Interactions" value={stats.interactions ?? 0} accent="violet" />
        <MetricCard label="Interaction Donors" value={stats.interaction_donors ?? 0} accent="indigo" />
      </div>
    </div>
  );
};

const MetricCard = ({ label, value, accent = 'blue' }) => (
  <div className={`perf-metric-card perf-metric-card--${accent}`}>
    <span className="perf-metric-card__label">{label}</span>
    <strong className="perf-metric-card__value">{value}</strong>
  </div>
);

const StatusBadge = ({ status }) => (
  <span className={`perf-status-badge perf-status-badge--${String(status || 'open').replace(/_/g, '-')}`}>
    {formatLabel(status)}
  </span>
);

const CHART_COLORS = [
  '#009966',
  '#3b82f6',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#64748b',
];

const TaskTrendChart = ({ monthlyTrend }) => {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) chartRef.current.destroy();

    const labels = (monthlyTrend || []).map((r) => r.month);
    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Completed',
            data: (monthlyTrend || []).map((r) => r.completed),
            backgroundColor: '#22c55e',
          },
          {
            label: 'Pending',
            data: (monthlyTrend || []).map((r) => r.pending),
            backgroundColor: '#f59e0b',
          },
          {
            label: 'Overdue',
            data: (monthlyTrend || []).map((r) => r.overdue),
            backgroundColor: '#ef4444',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
        scales: {
          x: { stacked: true },
          y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } },
        },
      },
    });

    return () => {
      if (chartRef.current) chartRef.current.destroy();
    };
  }, [monthlyTrend]);

  return (
    <div className="perf-chart-wrap">
      <canvas ref={canvasRef} />
    </div>
  );
};

const BarChart = ({ labels, datasets, stacked = false }) => {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) chartRef.current.destroy();

    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: { labels: labels || [], datasets: datasets || [] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
        scales: {
          x: { stacked },
          y: { stacked, beginAtZero: true, ticks: { precision: 0 } },
        },
      },
    });

    return () => {
      if (chartRef.current) chartRef.current.destroy();
    };
  }, [labels, datasets, stacked]);

  return (
    <div className="perf-chart-wrap">
      <canvas ref={canvasRef} />
    </div>
  );
};

const PieChart = ({ rows, emptyText = 'No data yet' }) => {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const dataRows = (rows || []).filter((r) => Number(r.count) > 0);
  const chartKey = JSON.stringify(dataRows);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) chartRef.current.destroy();
    if (!dataRows.length) return;

    chartRef.current = new Chart(canvasRef.current, {
      type: 'pie',
      data: {
        labels: dataRows.map((r) => formatLabel(r.label)),
        datasets: [
          {
            data: dataRows.map((r) => Number(r.count || 0)),
            backgroundColor: dataRows.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]),
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
      },
    });

    return () => {
      if (chartRef.current) chartRef.current.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartKey]);

  if (!dataRows.length) {
    return <p className="perf-muted">{emptyText}</p>;
  }

  return (
    <div className="perf-chart-wrap perf-chart-wrap--pie">
      <canvas ref={canvasRef} />
    </div>
  );
};

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'interactions', label: 'Interactions' },
  { id: 'collections', label: 'Collections' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'timesheet', label: 'Timesheet' },
  { id: 'oq', label: 'Operational Queries' },
];

const TeamMemberCard = ({ person, selected, onClick }) => (
  <button
    type="button"
    className={`perf-team-card${selected ? ' is-selected' : ''}`}
    onClick={onClick}
  >
    <div className="perf-team-card__head">
      <span className="perf-team-card__avatar" aria-hidden="true">
        <FiUser />
      </span>
      <div className="perf-team-card__identity">
        <strong>{person.name}</strong>
        <span>{person.email}</span>
      </div>
    </div>
    <div className="perf-team-card__meta-line">
      <span>{formatLabel(person.department)}</span>
      <span>{formatLabel(person.role)}</span>
    </div>
  </button>
);

const UserPerformance = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: authUser, permissions } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [primaryTab, setPrimaryTab] = useState('mine'); // mine | team
  const [activeTab, setActiveTab] = useState('overview');
  const [showDetails, setShowDetails] = useState(false);
  const [revealModalOpen, setRevealModalOpen] = useState(false);
  const [revealedPassword, setRevealedPassword] = useState('');
  const [revealError, setRevealError] = useState('');
  const [revealLoading, setRevealLoading] = useState(false);

  const [teamCards, setTeamCards] = useState([]);
  const [hasDirectReports, setHasDirectReports] = useState(false);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamSearchInput, setTeamSearchInput] = useState('');
  const [teamSearch, setTeamSearch] = useState('');
  const [teamPage, setTeamPage] = useState(1);
  const [teamPageSize, setTeamPageSize] = useState(20);
  const [teamTotalItems, setTeamTotalItems] = useState(0);
  const [teamTotalPages, setTeamTotalPages] = useState(1);
  const [teamTotalReports, setTeamTotalReports] = useState(0);

  const isOwnProfile = authUser?.id && Number(authUser.id) === Number(id);
  const backPath = '/welcome';

  const canRevealPassword =
    permissions?.super_admin === true ||
    permissions?.read_only_super_admin === true ||
    hasPermission(permissions, 'admin', 'users', 'update');

  const viewingTeamMember = useMemo(
    () => Boolean(authUser?.id && Number(authUser.id) !== Number(id)),
    [authUser?.id, id],
  );

  const showTeamList = primaryTab === 'team' && !viewingTeamMember;
  const showDetail = primaryTab === 'mine' || (primaryTab === 'team' && viewingTeamMember);

  useEffect(() => {
    setPrimaryTab(viewingTeamMember ? 'team' : 'mine');
  }, [viewingTeamMember, id]);

  useEffect(() => {
    if (showTeamList) return;
    fetchDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, showTeamList]);

  useEffect(() => {
    if (!authUser?.id) return undefined;
    const timer = setTimeout(() => {
      setTeamSearch(teamSearchInput.trim());
      setTeamPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [teamSearchInput, authUser?.id]);

  useEffect(() => {
    if (!authUser?.id) return;
    fetchTeamCards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser?.id, teamPage, teamPageSize, teamSearch]);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const response = await axiosInstance.get(`/users/${id}/performance-dashboard`);
      setDashboard(response.data?.data || null);
      setError('');
      setActiveTab('overview');
    } catch (err) {
      setDashboard(null);
      setError(err.response?.data?.message || 'Failed to load performance dashboard.');
    } finally {
      setLoading(false);
    }
  };

  const fetchTeamCards = async () => {
    try {
      setTeamLoading(true);
      const response = await axiosInstance.get('/users/my-team/performance-cards', {
        params: {
          page: teamPage,
          pageSize: teamPageSize,
          search: teamSearch || undefined,
        },
      });
      const payload = response.data?.data || {};
      setTeamCards(Array.isArray(payload.data) ? payload.data : []);
      setHasDirectReports(Boolean(payload.has_direct_reports));
      setTeamTotalReports(Number(payload.total_reports || 0));
      setTeamTotalItems(payload.pagination?.totalItems || 0);
      setTeamTotalPages(payload.pagination?.totalPages || 1);
    } catch {
      setTeamCards([]);
      setHasDirectReports(false);
      setTeamTotalReports(0);
    } finally {
      setTeamLoading(false);
    }
  };

  const goToMyPerformance = () => {
    setPrimaryTab('mine');
    if (authUser?.id && Number(authUser.id) !== Number(id)) {
      navigate(`/users/${authUser.id}/performance`);
    }
  };

  const goToTeamList = () => {
    setPrimaryTab('team');
    if (authUser?.id && Number(authUser.id) !== Number(id)) {
      navigate(`/users/${authUser.id}/performance`);
    }
  };

  const openTeamMember = (userId) => {
    if (!userId) return;
    setPrimaryTab('team');
    navigate(`/users/${userId}/performance`);
  };

  const handleRevealPassword = async () => {
    try {
      setRevealError('');
      setRevealLoading(true);
      setRevealModalOpen(true);
      const res = await axiosInstance.get(`/users/${id}/reveal-password`);
      const password = res?.data?.data?.password || '';
      setRevealedPassword(password);
      if (!password) setRevealError(res?.data?.message || 'No password returned.');
    } catch (err) {
      setRevealError(err.response?.data?.message || 'Failed to reveal password');
    } finally {
      setRevealLoading(false);
    }
  };

  const profile = dashboard?.profile;
  const overview = dashboard?.overview;
  const tasks = dashboard?.tasks;
  const dms = dashboard?.dms;
  const oq = dashboard?.operational_queries;
  const timesheet = dashboard?.timesheet;
  const charts = dms?.charts || {};
  const recentInteractions = dms?.recent_interactions || [];

  return (
    <>
      <Navbar />
      <div className="view-wrapper user-perf-dashboard">
        <PageHeader
          title={
            primaryTab === 'team' && viewingTeamMember && profile
              ? `${profile.name} — Performance`
              : 'My Performance'
          }
          backPath={backPath}
          showEdit={viewingTeamMember && !!profile}
          editPath={profile ? `/admin/users/edit/${profile.id}` : ''}
        />

        <div className="view-content">
          <div className="perf-primary-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={primaryTab === 'mine'}
              className={`perf-primary-tab${primaryTab === 'mine' ? ' is-active' : ''}`}
              onClick={goToMyPerformance}
            >
              My Performance
            </button>
            {(hasDirectReports || primaryTab === 'team') && (
              <button
                type="button"
                role="tab"
                aria-selected={primaryTab === 'team'}
                className={`perf-primary-tab${primaryTab === 'team' ? ' is-active' : ''}`}
                onClick={goToTeamList}
              >
                Team
                {teamTotalReports > 0 ? (
                  <span className="perf-tab-count">{teamTotalReports}</span>
                ) : null}
              </button>
            )}
          </div>

          {showTeamList && (
            <section className="perf-section perf-team-section">
              <div className="perf-team-header">
                <div>
                  <h3 className="view-section-title" style={{ marginBottom: 4 }}>
                    People who report to you
                  </h3>
                  <p className="perf-muted" style={{ margin: 0 }}>
                    Click a name to load their full performance details.
                  </p>
                </div>
                <label className="perf-team-search">
                  <FiSearch aria-hidden="true" />
                  <input
                    type="search"
                    value={teamSearchInput}
                    onChange={(e) => setTeamSearchInput(e.target.value)}
                    placeholder="Search team members…"
                  />
                </label>
              </div>

              <div className="perf-team-grid">
                {teamLoading && teamCards.length === 0 ? (
                  <div className="perf-team-empty">Loading team…</div>
                ) : null}
                {teamCards.map((person) => (
                  <TeamMemberCard
                    key={person.id}
                    person={person}
                    selected={Number(person.id) === Number(id) && viewingTeamMember}
                    onClick={() => openTeamMember(person.id)}
                  />
                ))}
                {!teamLoading && teamCards.length === 0 ? (
                  <div className="perf-team-empty">
                    {hasDirectReports
                      ? 'No matching team members.'
                      : 'No direct reports found.'}
                  </div>
                ) : null}
              </div>

              {teamTotalItems > 0 && (
                <Pagination
                  currentPage={teamPage}
                  totalPages={teamTotalPages}
                  totalItems={teamTotalItems}
                  pageSize={teamPageSize}
                  onPageChange={setTeamPage}
                  onPageSizeChange={(size) => {
                    setTeamPageSize(size);
                    setTeamPage(1);
                  }}
                />
              )}
            </section>
          )}

          {showDetail && loading && (
            <div className="status-message">Loading dashboard…</div>
          )}

          {showDetail && !loading && (error || !dashboard) && (
            <div className="status-message status-message--error">
              {error || 'Dashboard unavailable'}
            </div>
          )}

          {showDetail && !loading && dashboard && (
            <>
              {viewingTeamMember && (
                <div className="perf-team-detail-bar">
                  <button type="button" className="secondary_btn" onClick={goToTeamList}>
                    ← Back to team
                  </button>
                  <span className="perf-muted">Viewing direct report performance</span>
                </div>
              )}

              <section className="perf-profile-card">
                <div className="perf-profile-card__main">
                  <h2 className="perf-profile-card__name">
                    {isOwnProfile ? 'My performance' : profile.name}
                  </h2>
                  <p className="perf-profile-card__email">{profile.email}</p>
                  <div className="perf-profile-card__chips">
                    {isOwnProfile && (
                      <span className="user-view-badge user-view-badge--active">You</span>
                    )}
                    {!isOwnProfile && (
                      <span className="user-view-badge user-view-badge--role">Direct report</span>
                    )}
                    {profile.user_code && (
                      <span className="user-view-badge user-view-badge--code">{profile.user_code}</span>
                    )}
                    <span className="user-view-badge user-view-badge--department">
                      {formatLabel(profile.department)}
                    </span>
                    <span className="user-view-badge user-view-badge--role">
                      {formatLabel(profile.role)}
                    </span>
                    <span
                      className={`user-view-badge ${
                        profile.is_active ? 'user-view-badge--active' : 'user-view-badge--inactive'
                      }`}
                    >
                      {profile.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
                <div className="perf-profile-card__meta view-grid">
                  <div className="view-item">
                    <span className="view-item-label">Branch / Location</span>
                    <span className="view-item-value">{profile.branch_location || '—'}</span>
                  </div>
                  <div className="view-item">
                    <span className="view-item-label">Reporting Managers</span>
                    <span className="view-item-value">
                      {formatManagers(profile.managers, profile.manager)}
                    </span>
                  </div>
                  <div className="view-item">
                    <span className="view-item-label">Joined</span>
                    <span className="view-item-value">{formatDate(profile.joining_date)}</span>
                  </div>
                </div>
              </section>

              <div className="perf-tabs" role="tablist">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`perf-tab${activeTab === tab.id ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
                {tab.id === 'interactions' && overview.interactions != null ? (
                  <span className="perf-tab-count">{overview.interactions}</span>
                ) : null}
                {tab.id === 'timesheet' ? (
                  <span className="perf-tab-count">{timesheet?.entry_count ?? 0}</span>
                ) : null}
                {tab.id === 'oq' ? (
                  <span className="perf-tab-count">{oq?.pending ?? 0}</span>
                ) : null}
              </button>
            ))}
          </div>

          {activeTab === 'overview' && (
            <>
              <section className="perf-section">
                <h3 className="view-section-title">At a glance</h3>
                <div className="perf-metrics-grid">
                  <MetricCard label="Interactions" value={overview.interactions ?? 0} accent="violet" />
                  <MetricCard label="Donors Added" value={overview.donors_added ?? 0} accent="green" />
                  <MetricCard label="Donations Processed" value={overview.donations_processed} accent="indigo" />
                  <MetricCard label="Box Collections" value={overview.box_collections ?? 0} accent="blue" />
                  <MetricCard label="Completed Tasks" value={overview.completed_tasks} accent="green" />
                  <MetricCard label="Pending Tasks" value={overview.pending_tasks} accent="amber" />
                  <MetricCard label="Timesheet Hours" value={formatDuration(timesheet?.duration_seconds)} accent="indigo" />
                  <MetricCard label="Timesheet Entries" value={overview.timesheet_entries ?? 0} accent="blue" />
                  <MetricCard label="OQ Completed" value={overview.oq_completed ?? 0} accent="green" />
                  <MetricCard label="OQ Pending" value={overview.oq_pending ?? 0} accent="amber" />
                  <MetricCard label="Performance Score" value={`${overview.performance_score}%`} accent="score" />
                </div>
              </section>

              {dms?.available ? (
                <section className="perf-section view-section">
                  <h3 className="view-section-title">DMS snapshot</h3>
                  <div className="perf-metrics-grid perf-metrics-grid--dms">
                    <MetricCard label="Donors Assigned" value={dms.donors_assigned} />
                    <MetricCard label="Donations Entered" value={dms.donations_entered} />
                    <MetricCard label="Donation Amount Handled" value={formatAmount(dms.donation_amount_handled)} accent="indigo" />
                    <MetricCard label="Box Collection Amount" value={formatAmount(dms.box_collection_amount)} accent="indigo" />
                    <MetricCard label="Boxes Managed" value={dms.donation_boxes_managed} />
                    <MetricCard label="Follow-ups Completed" value={dms.followups_completed} accent="green" />
                    <MetricCard label="Pending Follow-ups" value={dms.pending_followups} accent="amber" />
                  </div>
                  <DmsPeriodMetrics title="Total View" stats={dms.period_summary?.total} />
                  <DmsPeriodMetrics title="Last Month View" stats={dms.period_summary?.last_month} />
                </section>
              ) : (
                <section className="perf-section view-section">
                  <p className="perf-muted">DMS metrics are available for Fund Raising department users.</p>
                </section>
              )}
            </>
          )}

          {activeTab === 'interactions' && (
            <section className="perf-section view-section">
              <h3 className="view-section-title">Interactions</h3>
              <div className="perf-metrics-grid">
                <MetricCard label="Interactions Logged" value={dms?.donor_interactions_logged ?? 0} accent="violet" />
                <MetricCard
                  label="Interaction Donors"
                  value={dms?.period_summary?.total?.interaction_donors ?? 0}
                  accent="indigo"
                />
                <MetricCard
                  label="Last Month"
                  value={dms?.period_summary?.last_month?.interactions ?? 0}
                  accent="blue"
                />
              </div>
              <div className="perf-two-col" style={{ marginTop: '1rem' }}>
                <div>
                  <h4 className="perf-subtitle">By activity type</h4>
                  <PieChart rows={charts.interactions_by_type} emptyText="No interactions logged yet." />
                </div>
                <div>
                  <h4 className="perf-subtitle">Recent interactions</h4>
                  {(recentInteractions || []).length === 0 ? (
                    <p className="perf-muted">No interactions yet.</p>
                  ) : (
                    <div className="table-container">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>When</th>
                            <th>Type</th>
                            <th>Donor / CSR</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {recentInteractions.map((row) => (
                            <tr key={row.id}>
                              <td>{formatDate(row.activity_datetime)}</td>
                              <td>{formatLabel(row.custom_activity_title || row.activity_type)}</td>
                              <td>{row.donor_name || (row.donor_id ? `#${row.donor_id}` : '—')}</td>
                              <td><StatusBadge status={row.status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'collections' && (
            <section className="perf-section view-section">
              <h3 className="view-section-title">Donations & box collections</h3>
              <div className="perf-metrics-grid">
                <MetricCard label="Donations Entered" value={dms?.donations_entered ?? 0} accent="indigo" />
                <MetricCard label="Donations Completed" value={dms?.donations_completed ?? 0} accent="green" />
                <MetricCard label="Amount Handled" value={formatAmount(dms?.donation_amount_handled)} accent="indigo" />
                <MetricCard label="Box Collections" value={dms?.box_collections_submitted ?? 0} accent="blue" />
                <MetricCard label="Box Collection Amount" value={formatAmount(dms?.box_collection_amount)} accent="blue" />
                <MetricCard label="Donors Added" value={dms?.donors_added ?? 0} accent="green" />
              </div>

              <div className="perf-two-col" style={{ marginTop: '1.25rem' }}>
                <div>
                  <h4 className="perf-subtitle">Donations by month (count)</h4>
                  <BarChart
                    labels={(charts.donations_monthly || []).map((r) => r.month)}
                    datasets={[
                      {
                        label: 'Donations',
                        data: (charts.donations_monthly || []).map((r) => r.count),
                        backgroundColor: '#3b82f6',
                      },
                    ]}
                  />
                </div>
                <div>
                  <h4 className="perf-subtitle">Box collections by month (count)</h4>
                  <BarChart
                    labels={(charts.box_collections_monthly || []).map((r) => r.month)}
                    datasets={[
                      {
                        label: 'Collections',
                        data: (charts.box_collections_monthly || []).map((r) => r.count),
                        backgroundColor: '#009966',
                      },
                    ]}
                  />
                </div>
              </div>

              <div className="perf-two-col" style={{ marginTop: '1.25rem' }}>
                <div>
                  <h4 className="perf-subtitle">Donations by status</h4>
                  <PieChart rows={charts.donations_by_status} />
                </div>
                <div>
                  <h4 className="perf-subtitle">Donations by method / source</h4>
                  <PieChart rows={charts.donations_by_method} />
                </div>
              </div>

              <div className="perf-two-col" style={{ marginTop: '1.25rem' }}>
                <div>
                  <h4 className="perf-subtitle">Donation amount by month</h4>
                  <BarChart
                    labels={(charts.donations_monthly || []).map((r) => r.month)}
                    datasets={[
                      {
                        label: 'Amount (Rs)',
                        data: (charts.donations_monthly || []).map((r) => r.amount),
                        backgroundColor: '#6366f1',
                      },
                    ]}
                  />
                </div>
                <div>
                  <h4 className="perf-subtitle">Box collection amount by month</h4>
                  <BarChart
                    labels={(charts.box_collections_monthly || []).map((r) => r.month)}
                    datasets={[
                      {
                        label: 'Amount (Rs)',
                        data: (charts.box_collections_monthly || []).map((r) => r.amount),
                        backgroundColor: '#0ea5e9',
                      },
                    ]}
                  />
                </div>
              </div>
            </section>
          )}

          {activeTab === 'tasks' && (
            <section className="perf-section view-section">
              <h3 className="view-section-title">Tasking Performance</h3>
              <div className="perf-metrics-grid">
                <MetricCard label="Completed" value={overview.completed_tasks} accent="green" />
                <MetricCard label="Pending" value={overview.pending_tasks} accent="amber" />
                <MetricCard label="Overdue" value={overview.overdue_tasks} accent="red" />
                <MetricCard label="Total Assigned" value={overview.total_assigned_tasks} accent="blue" />
              </div>
              <div className="perf-task-summary" style={{ marginTop: '1rem' }}>
                <div className="perf-progress-block">
                  <div className="perf-progress-header">
                    <span>Task completion</span>
                    <strong>{tasks.completion_rate}%</strong>
                  </div>
                  <div className="perf-progress-bar">
                    <div className="perf-progress-bar__fill" style={{ width: `${tasks.completion_rate}%` }} />
                  </div>
                  {tasks.avg_completion_days != null && (
                    <p className="perf-muted">Avg completion time: {tasks.avg_completion_days} day(s)</p>
                  )}
                </div>
                <div className="perf-breakdown-grid">
                  {Object.entries(tasks.by_status || {}).map(([status, count]) => (
                    <div key={status} className="perf-breakdown-item">
                      <StatusBadge status={status} />
                      <span>{count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="perf-two-col">
                <div>
                  <h4 className="perf-subtitle">Monthly task trend</h4>
                  <TaskTrendChart monthlyTrend={tasks.monthly_trend} />
                </div>
                <div>
                  <h4 className="perf-subtitle">Priority breakdown</h4>
                  <div className="perf-priority-list">
                    {Object.entries(tasks.by_priority || {}).map(([priority, count]) => (
                      <div key={priority} className="perf-priority-row">
                        <span>{formatLabel(priority)}</span>
                        <strong>{count}</strong>
                      </div>
                    ))}
                  </div>
                  <h4 className="perf-subtitle" style={{ marginTop: '1rem' }}>Priority pie</h4>
                  <PieChart
                    rows={Object.entries(tasks.by_priority || {}).map(([label, count]) => ({
                      label,
                      count,
                    }))}
                  />
                </div>
              </div>
            </section>
          )}

          {activeTab === 'timesheet' && (
            <section className="perf-section view-section">
              <h3 className="view-section-title">Timesheet</h3>
              <div className="perf-metrics-grid">
                <MetricCard
                  label="Total Hours"
                  value={formatDuration(timesheet?.duration_seconds)}
                  accent="indigo"
                />
                <MetricCard
                  label="Total Entries"
                  value={timesheet?.entry_count ?? 0}
                  accent="blue"
                />
                <MetricCard
                  label="This Month"
                  value={formatDuration(timesheet?.this_month?.duration_seconds)}
                  accent="green"
                />
                <MetricCard
                  label="Last Month"
                  value={formatDuration(timesheet?.last_month?.duration_seconds)}
                  accent="amber"
                />
                <MetricCard
                  label="Task-linked"
                  value={timesheet?.task_linked_entries ?? 0}
                  accent="violet"
                />
                <MetricCard
                  label="Free-text"
                  value={timesheet?.free_text_entries ?? 0}
                  accent="blue"
                />
              </div>

              <div className="perf-two-col" style={{ marginTop: '1.25rem' }}>
                <div>
                  <h4 className="perf-subtitle">Hours by month</h4>
                  <BarChart
                    labels={(timesheet?.monthly_trend || []).map((r) => r.month)}
                    datasets={[
                      {
                        label: 'Hours',
                        data: (timesheet?.monthly_trend || []).map((r) => r.hours),
                        backgroundColor: '#6366f1',
                      },
                    ]}
                  />
                </div>
                <div>
                  <h4 className="perf-subtitle">Entries by month</h4>
                  <BarChart
                    labels={(timesheet?.monthly_trend || []).map((r) => r.month)}
                    datasets={[
                      {
                        label: 'Entries',
                        data: (timesheet?.monthly_trend || []).map((r) => r.entry_count),
                        backgroundColor: '#009966',
                      },
                    ]}
                  />
                </div>
              </div>

              <div style={{ marginTop: '1.25rem' }}>
                <h4 className="perf-subtitle">Recent work logs</h4>
                {(timesheet?.recent || []).length === 0 ? (
                  <p className="perf-muted">No timesheet entries yet.</p>
                ) : (
                  <div className="table-container">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Started</th>
                          <th>Ended</th>
                          <th>Duration</th>
                          <th>Task / Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        {timesheet.recent.map((row) => (
                          <tr key={row.id}>
                            <td>{formatDateTime(row.started_at)}</td>
                            <td>{formatDateTime(row.ended_at)}</td>
                            <td>{formatDuration(row.duration_seconds)}</td>
                            <td>
                              {row.task_title
                                ? row.task_title
                                : row.description || (row.task_id ? `Task #${row.task_id}` : '—')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === 'oq' && (
            <section className="perf-section view-section">
              <h3 className="view-section-title">Operational Queries</h3>
              <div className="perf-metrics-grid">
                <MetricCard label="Completed" value={oq?.completed ?? 0} accent="green" />
                <MetricCard label="Pending" value={oq?.pending ?? 0} accent="amber" />
                <MetricCard label="Decided by me" value={oq?.decided_by_me ?? 0} accent="indigo" />
                <MetricCard label="Requested by me" value={oq?.requested_by_me ?? 0} accent="blue" />
              </div>
              <div className="perf-two-col" style={{ marginTop: '1rem' }}>
                <div>
                  <h4 className="perf-subtitle">By status</h4>
                  <PieChart
                    rows={Object.entries(oq?.by_status || {}).map(([label, count]) => ({
                      label,
                      count,
                    }))}
                  />
                </div>
                <div>
                  <h4 className="perf-subtitle">Recent queries</h4>
                  {(oq?.recent || []).length === 0 ? (
                    <p className="perf-muted">No operational queries yet.</p>
                  ) : (
                    <div className="table-container">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Title</th>
                            <th>Status</th>
                            <th>Updated</th>
                          </tr>
                        </thead>
                        <tbody>
                          {oq.recent.map((row) => (
                            <tr key={row.id}>
                              <td>{row.title}</td>
                              <td><StatusBadge status={row.status} /></td>
                              <td>{formatDate(row.updated_at || row.created_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          <section className="view-section">
            <button type="button" className="perf-details-toggle" onClick={() => setShowDetails((v) => !v)}>
              {showDetails ? 'Hide' : 'Show'} full profile details
            </button>
            {showDetails && profile.geographic_assignments?.length > 0 && (
              <div className="user-view-geo-panel" style={{ marginTop: '1rem' }}>
                <h4 className="perf-subtitle">Geographic assignment</h4>
                <div className="geo-assignment-chips user-view-geo-chips">
                  {profile.geographic_assignments.map((item) => (
                    <span key={`${item.type}:${item.id}`} className="geo-assignment-chip user-view-geo-chip">
                      <span className="geo-assignment-chip-type">{GEO_TYPE_LABELS[item.type] || item.type}</span>
                      <span>{item.name}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {canRevealPassword && !isOwnProfile && (
            <div className="form-actions" style={{ marginTop: '24px' }}>
              <button
                type="button"
                className="primary_btn"
                onClick={handleRevealPassword}
                style={{ backgroundColor: '#111827', color: '#ffffff' }}
              >
                <FiKey style={{ marginRight: '8px', color: '#ffffff' }} />
                Reveal Password
              </button>
            </div>
          )}
            </>
          )}
        </div>
      </div>

      <Modal
        open={revealModalOpen}
        onClose={() => setRevealModalOpen(false)}
        title={`User Password — ${profile?.name || 'User'}`}
        details={{
          Status: revealLoading ? 'Loading...' : revealError ? 'Error' : 'Success',
          ...(revealError ? { Message: revealError } : {}),
          ...(revealedPassword ? { Password: revealedPassword } : {}),
        }}
      />
    </>
  );
};

export default UserPerformance;
