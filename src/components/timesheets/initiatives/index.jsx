import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiAlertCircle,
  FiCalendar,
  FiCheck,
  FiClock,
  FiExternalLink,
  FiFlag,
  FiMessageSquare,
  FiServer,
} from 'react-icons/fi';
import axiosInstance from '../../../utils/axios';
import { useAuth } from '../../../context/AuthContext';
import Navbar from '../../Navbar';
import PageHeader from '../../common/PageHeader';
import { todayYmdPkt } from '../../../utils/pakistanTime';
import InitiativeFormModal from './InitiativeFormModal';
import {
  INITIATIVE_ENTITIES,
  NEW_STATUSES,
  ONGOING_STATUSES,
  TYPE_NEW,
  TYPE_ONGOING,
  entityLabel,
  formatDay,
  formatHours,
  statusClass,
  typeLabel,
} from './constants';
import './index.css';

const isOverdue = (row, today) =>
  row.type === TYPE_NEW &&
  row.target_date &&
  row.status !== 'Done' &&
  row.target_date < today;

const queryStats = (queries) => {
  const q = queries || {};
  if (!q.rec) return <span className="init-muted">No queries</span>;
  return (
    <span className="init-qstats">
      <b>{q.rec}</b> received · {q.res} resolved · <b>{q.open}</b> open
      {q.vendor ? (
        <>
          {' '}
          · <span className="init-vendor">{q.vendor} with vendor</span>
        </>
      ) : null}
    </span>
  );
};

const InitiativesPage = () => {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [month, setMonth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [entity, setEntity] = useState('');
  const [status, setStatus] = useState('');
  const [owner, setOwner] = useState('');
  const [tab, setTab] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const today = todayYmdPkt();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axiosInstance.get('/initiatives');
      const payload = res.data?.data || {};
      setRows(Array.isArray(payload.data) ? payload.data : []);
      setMonth(payload.month || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load initiatives');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const owners = useMemo(
    () => [...new Set(rows.map((row) => row.owner).filter(Boolean))].sort(),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const hay = [row.title, row.outcome, row.remarks].join(' ').toLowerCase();
      return (
        (!q || hay.includes(q)) &&
        (!entity || (row.entities || []).includes(entity)) &&
        (!status || row.status === status) &&
        (!owner || row.owner === owner)
      );
    });
  }, [rows, search, entity, status, owner]);

  const visible = useMemo(
    () => filtered.filter((row) => !tab || row.type === tab),
    [filtered, tab],
  );

  const newOnes = rows.filter((row) => row.type === TYPE_NEW);
  const systems = rows.filter((row) => row.type === TYPE_ONGOING);
  const ongoingTab = tab === TYPE_ONGOING;

  const kpis = ongoingTab
    ? [
        {
          label: 'Ongoing systems',
          value: systems.length,
          icon: <FiServer />,
        },
        {
          label: 'Running',
          value: systems.filter((row) => row.status === 'Running').length,
          icon: <FiCheck />,
        },
        {
          label: 'Has issues / down',
          value: systems.filter(
            (row) => row.status === 'Has issues' || row.status === 'Down',
          ).length,
          icon: <FiAlertCircle />,
          tone: 'warn',
        },
        {
          label: 'Queries this month',
          value: `${systems.reduce((n, row) => n + Number(row.queries?.rec || 0), 0)} · ${systems.reduce((n, row) => n + Number(row.queries?.open || 0), 0)} open`,
          icon: <FiMessageSquare />,
        },
        {
          label: 'Waiting on vendor',
          value: systems.reduce(
            (n, row) => n + Number(row.queries?.vendor || 0),
            0,
          ),
          icon: <FiExternalLink />,
          tone: 'bad',
        },
      ]
    : [
        { label: 'New initiatives', value: newOnes.length, icon: <FiFlag /> },
        {
          label: 'In progress',
          value: newOnes.filter((row) => row.status === 'In progress').length,
          icon: <FiClock />,
        },
        {
          label: 'Overdue',
          value: newOnes.filter((row) => isOverdue(row, today)).length,
          icon: <FiAlertCircle />,
          tone: 'bad',
        },
        {
          label: 'Without target date',
          value: newOnes.filter((row) => !row.target_date).length,
          icon: <FiCalendar />,
          tone: 'warn',
        },
        {
          label: 'Systems with issues',
          value: systems.filter(
            (row) => row.status === 'Has issues' || row.status === 'Down',
          ).length,
          icon: <FiServer />,
          tone: 'warn',
        },
      ];

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setModalOpen(true);
  };

  const save = async (payload) => {
    setSaving(true);
    try {
      if (editing?.id) {
        await axiosInstance.patch(`/initiatives/${editing.id}`, payload);
      } else {
        await axiosInstance.post('/initiatives', payload);
      }
      setModalOpen(false);
      setEditing(null);
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="list-wrapper">
        <PageHeader
          title="Initiatives"
          showBackButton={false}
          showAdd
          addTitle="New initiative"
          onAddClick={openCreate}
          onRefresh={load}
          refreshing={loading}
          rightElement={
            <Link to="/initiatives/dashboard" className="secondary_btn">
              Initiatives dashboard
            </Link>
          }
        />

        <div className="list-content init-page">
          {error ? (
            <div className="status-message status-message--error">{error}</div>
          ) : null}

          <div className="init-kpis">
            {kpis.map((kpi) => (
              <div
                key={kpi.label}
                className={`init-kpi${kpi.tone ? ` init-kpi--${kpi.tone}` : ''}`}
              >
                <span className="init-kpi__icon">{kpi.icon}</span>
                <div>
                  <div className="init-kpi__label">{kpi.label}</div>
                  <div className="init-kpi__value">{kpi.value}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="init-card">
            <div className="init-filters">
              <label>
                Search
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Initiative, outcome, remarks…"
                />
              </label>
              <label>
                Entity
                <select
                  value={entity}
                  onChange={(e) => setEntity(e.target.value)}
                >
                  <option value="">All entities</option>
                  {INITIATIVE_ENTITIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Status / health
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="">All</option>
                  <optgroup label="Initiatives">
                    {NEW_STATUSES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Ongoing systems">
                    {ONGOING_STATUSES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>
              <label>
                Owner
                <select value={owner} onChange={(e) => setOwner(e.target.value)}>
                  <option value="">All owners</option>
                  {owners.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="init-tabs" role="tablist">
              <button
                type="button"
                className={tab === '' ? 'is-active' : ''}
                onClick={() => setTab('')}
              >
                All <span>{filtered.length}</span>
              </button>
              <button
                type="button"
                className={tab === TYPE_NEW ? 'is-active' : ''}
                onClick={() => setTab(TYPE_NEW)}
              >
                New initiatives{' '}
                <span>
                  {filtered.filter((row) => row.type === TYPE_NEW).length}
                </span>
              </button>
              <button
                type="button"
                className={tab === TYPE_ONGOING ? 'is-active' : ''}
                onClick={() => setTab(TYPE_ONGOING)}
              >
                Ongoing systems{' '}
                <span>
                  {filtered.filter((row) => row.type === TYPE_ONGOING).length}
                </span>
              </button>
              {ongoingTab ? (
                <span className="init-month-note">
                  Figures for {month?.label || 'this month'}, from Operational
                  Queries and Log Time
                </span>
              ) : null}
            </div>

            <div className="init-table-wrap">
              {ongoingTab ? (
                <table className="init-table">
                  <thead>
                    <tr>
                      <th>No.</th>
                      <th>System</th>
                      <th>Entity</th>
                      <th>Owner</th>
                      <th>Vendor / built by</th>
                      <th>Health</th>
                      <th>Queries this month</th>
                      <th>Avg days to resolve</th>
                      <th>Hours this month</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.length ? (
                      visible.map((row) => (
                        <tr key={row.id}>
                          <td>{row.id}</td>
                          <td className="init-title-cell">
                            <div className="init-title">{row.title}</div>
                            <div className="init-sub">
                              {row.remarks || row.measure}
                            </div>
                          </td>
                          <td>{entityLabel(row.entities)}</td>
                          <td>{row.owner}</td>
                          <td>
                            {row.vendor || (
                              <span className="init-muted">—</span>
                            )}
                          </td>
                          <td>
                            <span className={statusClass(row.status)}>
                              {row.status}
                            </span>
                          </td>
                          <td>{queryStats(row.queries)}</td>
                          <td>
                            {row.queries?.avg == null ? (
                              <span className="init-muted">—</span>
                            ) : (
                              Number(row.queries.avg).toFixed(1)
                            )}
                          </td>
                          <td>{formatHours(row.hours_this_month)}</td>
                          <td className="init-actions">
                            <Link
                              className="init-btn"
                              to={`/dms/operational-queries/list?system=${row.id}`}
                            >
                              Queries
                            </Link>
                            <button
                              type="button"
                              className="init-btn"
                              onClick={() => openEdit(row)}
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={10} className="init-empty">
                          {loading
                            ? 'Loading…'
                            : 'No systems match these filters.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="init-table">
                  <thead>
                    <tr>
                      <th>No.</th>
                      <th>Initiative</th>
                      <th>Type</th>
                      <th>Entity</th>
                      <th>Owner</th>
                      <th>Target date</th>
                      <th>Status / health</th>
                      <th>Progress</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.length ? (
                      visible.map((row) => {
                        const ongoing = row.type === TYPE_ONGOING;
                        const overdue = isOverdue(row, today);
                        return (
                          <tr key={row.id}>
                            <td>{row.id}</td>
                            <td className="init-title-cell">
                              <div className="init-title">{row.title}</div>
                              <div className="init-sub">
                                {row.remarks || row.outcome}
                              </div>
                            </td>
                            <td>
                              <span
                                className={`init-chip init-chip--type${
                                  ongoing ? ' init-chip--ongoing' : ''
                                }`}
                              >
                                {typeLabel(row.type)}
                              </span>
                            </td>
                            <td>{entityLabel(row.entities)}</td>
                            <td>{row.owner}</td>
                            <td>
                              {ongoing ? (
                                <span className="init-muted">
                                  Ongoing · reviewed monthly
                                </span>
                              ) : !row.target_date ? (
                                <span className="init-missing">Not set</span>
                              ) : (
                                <span className={overdue ? 'init-overdue' : ''}>
                                  {formatDay(row.target_date)}
                                  {overdue ? (
                                    <>
                                      <br />
                                      <small>Overdue</small>
                                    </>
                                  ) : null}
                                </span>
                              )}
                            </td>
                            <td>
                              <span className={statusClass(row.status)}>
                                {row.status}
                              </span>
                            </td>
                            <td>
                              {ongoing
                                ? queryStats(row.queries)
                                : row.pct == null
                                  ? (
                                    <span className="init-muted">—</span>
                                  )
                                  : (
                                    <>
                                      {row.pct}%
                                      <div className="init-progress">
                                        <div style={{ width: `${row.pct}%` }} />
                                      </div>
                                    </>
                                  )}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="init-btn"
                                onClick={() => openEdit(row)}
                              >
                                Edit
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={9} className="init-empty">
                          {loading
                            ? 'Loading…'
                            : 'No initiatives match these filters.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>

      <InitiativeFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSave={save}
        editing={editing}
        defaultOwnerUser={user}
        defaultType={tab === TYPE_ONGOING ? TYPE_ONGOING : TYPE_NEW}
        saving={saving}
      />
    </>
  );
};

export default InitiativesPage;
