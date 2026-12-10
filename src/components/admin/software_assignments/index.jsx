import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { FiCheck, FiClock, FiSearch, FiXCircle } from 'react-icons/fi';
import Navbar from '../../Navbar';
import PageHeader from '../../common/PageHeader';
import { useAuth } from '../../../context/AuthContext';
import { hasPermission, isSuperAdmin } from '../../../utils/permissions';
import axiosInstance from '../../../utils/axios';
import './softwareAssignments.css';

const SoftwareAssignments = () => {
  const { permissions } = useAuth();
  const canManage = useMemo(() => {
    if (!permissions) return false;
    return (
      isSuperAdmin(permissions) ||
      hasPermission(permissions, 'admin', 'software_assignments', 'update') ||
      hasPermission(permissions, 'admin', 'users', 'update') ||
      permissions.users?.update === true
    );
  }, [permissions]);

  const canView = useMemo(() => {
    if (!permissions) return false;
    return (
      canManage ||
      hasPermission(permissions, 'admin', 'software_assignments', 'list_view') ||
      hasPermission(permissions, 'admin', 'software_assignments', 'view') ||
      hasPermission(permissions, 'admin', 'users', 'list_view') ||
      permissions.users?.list_view === true
    );
  }, [permissions, canManage]);

  const [search, setSearch] = useState('');
  const [userOptions, setUserOptions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [board, setBoard] = useState(null);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState(false);
  const [backfillBusy, setBackfillBusy] = useState(false);

  const searchUsers = useCallback(async () => {
    if (!search.trim()) {
      setUserOptions([]);
      return;
    }
    setSearching(true);
    try {
      const res = await axiosInstance.get('/users', {
        params: {
          page: 1,
          pageSize: 20,
          search: search.trim(),
          sortField: 'first_name',
          sortOrder: 'ASC',
        },
      });
      const rows = res.data?.data || res.data?.users || [];
      setUserOptions(Array.isArray(rows) ? rows : []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'User search failed');
      setUserOptions([]);
    } finally {
      setSearching(false);
    }
  }, [search]);

  const loadBoard = useCallback(async (userId) => {
    if (!userId) return;
    setLoadingBoard(true);
    try {
      const res = await axiosInstance.get(
        `/software-apps/assignments/user/${userId}`,
      );
      if (!res.data?.success) {
        throw new Error(res.data?.message || 'Failed to load assignments');
      }
      const data = res.data.data;
      setBoard(data);
      const next = {};
      (data.apps || []).forEach((app) => {
        next[app.app_key] = {
          is_active: !!app.assigned,
          link_status: app.link_status || 'pending_setup',
        };
      });
      setDraft(next);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message);
      setBoard(null);
    } finally {
      setLoadingBoard(false);
    }
  }, []);

  useEffect(() => {
    if (selectedUserId) loadBoard(selectedUserId);
  }, [selectedUserId, loadBoard]);

  const selectUser = (user) => {
    setSelectedUserId(user.id);
    setSearch(
      `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email,
    );
    setUserOptions([]);
  };

  const saveChanges = async () => {
    if (!selectedUserId || !canManage) return;
    const items = Object.entries(draft).map(([app_key, v]) => ({
      app_key,
      is_active: !!v.is_active,
      link_status: v.link_status || undefined,
    }));
    setSaving(true);
    try {
      const res = await axiosInstance.post(
        `/software-apps/assignments/user/${selectedUserId}/bulk`,
        { items },
      );
      const rows = res.data?.data || [];
      const failed = rows.filter((r) => r.success === false);
      if (failed.length) {
        toast.warning(
          `${failed.length} update(s) failed: ${failed
            .map((f) => f.app_key)
            .join(', ')}`,
        );
      } else {
        toast.success('Assignments saved');
      }
      await loadBoard(selectedUserId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const runBackfill = async (dryRun) => {
    if (!canManage) return;
    setBackfillBusy(true);
    try {
      const res = await axiosInstance.post('/software-apps/backfill', {
        dry_run: dryRun,
        app_keys: ['dms', 'internal_chat'],
      });
      const d = res.data?.data;
      toast.success(
        dryRun
          ? `Dry run: ${d?.to_link?.length || 0} to link, ${d?.already_linked?.length || 0} already linked`
          : `Backfill applied: ${d?.to_link?.length || 0} linked`,
      );
      if (selectedUserId) await loadBoard(selectedUserId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Backfill failed');
    } finally {
      setBackfillBusy(false);
    }
  };

  if (!canView) {
    return (
      <>
        <Navbar />
        <div className="list-wrapper">
          <PageHeader title="Software Assignments" showBackButton={false} />
          <div className="error-message">
            You do not have permission to view software assignments.
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="list-wrapper sa-page">
        <PageHeader
          title="Software Assignments"
          showBackButton={false}
          showAdd={false}
        />

        <div className="sa-toolbar">
          <div className="sa-search">
            <FiSearch />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && searchUsers()}
              placeholder="Search staff by name or email"
            />
            <button type="button" onClick={searchUsers} disabled={searching}>
              {searching ? 'Searching…' : 'Search'}
            </button>
          </div>
          {canManage ? (
            <div className="sa-backfill">
              <button
                type="button"
                className="sa-btn-outline"
                disabled={backfillBusy}
                onClick={() => runBackfill(true)}
              >
                Backfill dry run (DMS + Chat)
              </button>
              <button
                type="button"
                className="sa-btn-primary"
                disabled={backfillBusy}
                onClick={() => runBackfill(false)}
              >
                Apply backfill
              </button>
            </div>
          ) : null}
        </div>

        {userOptions.length > 0 ? (
          <ul className="sa-user-results">
            {userOptions.map((u) => (
              <li key={u.id}>
                <button type="button" onClick={() => selectUser(u)}>
                  <strong>
                    {u.first_name} {u.last_name}
                  </strong>
                  <span>{u.email}</span>
                  <em>
                    {u.department} · {u.role}
                  </em>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {loadingBoard ? <p className="sa-muted">Loading assignments…</p> : null}

        {board ? (
          <div className="sa-board">
            <div className="sa-user-card">
              <h2>
                {board.user.first_name} {board.user.last_name}
              </h2>
              <p>
                {board.user.email} · {board.user.department} · {board.user.role}
              </p>
              {!board.user.isActive || board.user.is_archived ? (
                <p className="sa-warn">Central account inactive/archived</p>
              ) : null}
            </div>

            <div className="sa-app-grid">
              {(board.apps || []).map((app) => {
                const d = draft[app.app_key] || {
                  is_active: false,
                  link_status: 'pending_setup',
                };
                return (
                  <div className="sa-app-card" key={app.app_key}>
                    <div className="sa-app-head">
                      <h3>{app.display_name}</h3>
                      <code>{app.app_key}</code>
                    </div>
                    <p className="sa-muted">
                      {app.launch_url || 'Launch URL not configured'}
                    </p>
                    <p className="sa-status-row">
                      {app.ready_to_launch ? (
                        <span className="sa-pill sa-pill--ready">
                          <FiCheck /> Ready to launch
                        </span>
                      ) : d.is_active ? (
                        <span className="sa-pill sa-pill--pending">
                          <FiClock /> Pending setup
                        </span>
                      ) : (
                        <span className="sa-pill sa-pill--off">
                          <FiXCircle /> Not assigned
                        </span>
                      )}
                    </p>
                    <label className="sa-check">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={!!d.is_active}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            [app.app_key]: {
                              ...prev[app.app_key],
                              is_active: e.target.checked,
                              link_status:
                                e.target.checked &&
                                (app.app_key === 'dms' ||
                                  app.app_key === 'internal_chat')
                                  ? 'ready'
                                  : prev[app.app_key]?.link_status ||
                                    'pending_setup',
                            },
                          }))
                        }
                      />
                      Assigned
                    </label>
                    {d.is_active ? (
                      <label className="sa-select">
                        Link status
                        <select
                          disabled={!canManage}
                          value={d.link_status || 'pending_setup'}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              [app.app_key]: {
                                ...prev[app.app_key],
                                link_status: e.target.value,
                              },
                            }))
                          }
                        >
                          <option value="pending_setup">Pending setup</option>
                          <option value="ready">Ready</option>
                          <option value="failed">Failed</option>
                        </select>
                      </label>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {canManage ? (
              <div className="sa-actions">
                <button
                  type="button"
                  className="sa-btn-primary"
                  disabled={saving}
                  onClick={saveChanges}
                >
                  {saving ? 'Saving…' : 'Save assignments'}
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="sa-muted">
            Search and select a staff user to manage software assignments.
          </p>
        )}
      </div>
    </>
  );
};

export default SoftwareAssignments;
