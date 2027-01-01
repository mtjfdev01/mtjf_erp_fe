import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FiEye, FiEdit2, FiTrash2, FiThumbsUp, FiUserCheck, FiPlus, FiClock, FiList, FiUsers, FiMoreHorizontal, FiCheckCircle, FiArrowUp, FiArrowDown, FiMinus, FiPlay, FiRotateCcw } from 'react-icons/fi';
import { HiOutlineSwitchHorizontal } from 'react-icons/hi';
import { toast } from 'react-toastify';
import axiosInstance from '../../../../../utils/axios';
import Navbar from '../../../../Navbar';
import { RefreshButton, SearchFilter, DropdownFilter, CollapsibleFilters, SearchButton, ClearButton, TeamFilter } from '../../../../common/filters';
import Loader from '../../../../common/loader/Loader';
import Pagination from '../../../../common/Pagination';
import ActionMenu from '../../../../common/ActionMenu';
import SearchableMultiSelect from '../../../../common/SearchableMultiSelect';
import { useAuth } from '../../../../../context/AuthContext';
import { getComplaintPermissions } from '../../../../../utils/permissions';
import { complaintsBasePath } from '../../../../../utils/admin';
import useFiltersPanel from '../../../../../hooks/useFiltersPanel';
import '../../../../../styles/components.css';
import './index.css';
import TicketViewModeSwitch from '../shared/TicketViewModeSwitch';
import TicketAssigneeFilter from '../shared/TicketAssigneeFilter';
import useTicketsServerQuery from '../shared/useTicketsServerQuery';
import {
  ISSUE_DEPARTMENT_OPTIONS as TICKET_DEPARTMENT_OPTIONS,
  ISSUE_PROJECT_PROGRAM_OPTIONS as TICKET_PROJECT_PROGRAM_OPTIONS,
} from '../shared/issueFilterOptions';

const TicketsList = ({ viewMode = 'kanban', onViewModeChange, refreshNonce = 0 }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, permissions } = useAuth();
  const { filtersOpen, toggleFilters } = useFiltersPanel();

  const [assignedUser, setAssignedUser] = useState(null);
  const [myApprovals, setMyApprovals] = useState([]);
  const [activeTab, setActiveTab] = useState('assigned_to_me');
  const [approvalsLoaded, setApprovalsLoaded] = useState(false);

  const {
    tasks,
    setTasks,
    loading,
    error,
    totalItems,
    totalPages,
    categoryCounts,
    currentPage,
    pageSize,
    sortField,
    sortOrder,
    tempFilters,
    handleFilterChange,
    handleApplyFilters,
    handleClearFilters,
    setCurrentPage,
    setPageSize,
    handleSortChange,
    refresh,
  } = useTicketsServerQuery({
    storagePrefix: 'complaints-list',
    defaultPageSize: 30,
    defaultSortField: 'created_at',
    activeTab,
    assignedUser,
    refreshNonce,
  });

  const currentUserId = user?.id ? Number(user.id) : null;

  const isManager = useMemo(() => {
    const role = String(user?.role || '').toLowerCase();
    return [
      'dept_head',
      'manager',
      'assistant_manager',
      'team_lead',
      'coordinator'
    ].includes(role);
  }, [user?.role]);

  // Check if user is Department Head or Manager (for hiding reassign in list)
  const isDeptHeadOrManager = useMemo(() => {
    const role = String(user?.role || '').toLowerCase();
    return ['dept_head', 'manager'].includes(role);
  }, [user?.role]);

  const statusFilterOptions = useMemo(
    () => [
      'open',
      'in_progress',
      'pending_approval',
      'approved',
      'rejected',
      'completed',
      'closed',
      'cancelled',
    ].map((s) => ({
      value: s,
      label: s.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '),
    })),
    [],
  );

  const priorityFilterOptions = useMemo(
    () => ['low', 'medium', 'high', 'critical'].map((p) => ({
      value: p,
      label: p[0].toUpperCase() + p.slice(1),
    })),
    [],
  );

  const typeFilterOptions = useMemo(
    () => [
      { value: 'issue', label: 'Issue' },
      { value: 'complaint', label: 'Complaint' },
    ],
    [],
  );

  const scopeFilterOptions = useMemo(
    () => [
      { value: 'internal', label: 'Internal' },
      { value: 'external', label: 'External' },
    ],
    [],
  );

  const tasksRouteBase = useMemo(() => complaintsBasePath(), []);

  const taskPerms = useMemo(
    () => getComplaintPermissions(permissions || {}, user?.department, user?.role),
    [permissions, user?.department, user?.role],
  );

  const hoverText = (action) => {
    if (action === 'create' && !taskPerms.canCreate) return 'You do not have permission to create tickets';
    if (action === 'view' && !taskPerms.canViewDetail) return 'You do not have permission to view tickets';
    if (action === 'update' && !taskPerms.canUpdate) return 'You do not have permission to edit tickets';
    if (action === 'delete' && !taskPerms.canDelete) return 'You do not have permission to delete tickets';
    if (action === 'assign' && !taskPerms.canAssign) return 'You do not have permission to assign tickets';
    if (action === 'approve' && !taskPerms.canApprove) return 'You do not have permission to approve tickets';
    if (action === 'complete' && !taskPerms.canComplete) return 'You do not have permission to complete tickets';
    if (action === 'edit_completed' && !taskPerms.canEditCompleted) return 'You do not have permission to edit completed tickets';
    return action === 'create' ? 'Add new' : '';
  };

  const multiSelectParams = useMemo(() => ({ active: true }), []);

  const isTaskAssignedToCurrentUser = useCallback(
    (task) => {
      if (!currentUserId || !task) return false;

      // Check if assigned
      const ids = Array.isArray(task.assigned_user_ids) ? task.assigned_user_ids : [];
      const metaIds = Array.isArray(task.assigned_users_meta)
        ? task.assigned_users_meta.map((m) => m?.user_id)
        : [];
      const allIds = [...ids, ...metaIds]
        .map((v) => Number(v))
        .filter((n) => Number.isInteger(n) && n > 0);
      return allIds.includes(currentUserId);
    },
    [currentUserId]
  );

  const fetchApprovals = useCallback(async () => {
    if (!currentUserId) {
      return;
    }

    let cancelled = false;
    try {
      const res = await axiosInstance.get('/tickets/approvals/my');
      const data = Array.isArray(res.data?.data) ? res.data.data : [];
      if (!cancelled) {
        setMyApprovals(data);
        setApprovalsLoaded(true);
      }
    } catch {
      if (!cancelled) {
        setMyApprovals([]);
        setApprovalsLoaded(true);
      }
    }
    return () => {
      cancelled = true;
    };
  }, [currentUserId]);

  const approvalRequestsForUser = useMemo(() => {
    if (!currentUserId) return [];
    if (!Array.isArray(myApprovals) || myApprovals.length === 0) return [];

    const results = [];
    myApprovals.forEach((approval) => {
      const taskIdNum = Number(approval.task_id);
      if (!Number.isInteger(taskIdNum)) {
        return;
      }
      // Use the ticket object attached directly to the approval record
      const task = approval.task;
      if (!task) {
        return;
      }
      const workflow = String(task.workflow_type || '').toLowerCase();
      if (workflow !== 'approval_required') {
        return;
      }
      const approverIds = Array.isArray(approval.approval_required_user_ids)
        ? approval.approval_required_user_ids
          .map((v) => Number(v))
          .filter((v) => Number.isInteger(v) && v > 0)
        : [];
      if (approverIds.length > 0 && !approverIds.includes(currentUserId)) {
        return;
      }
      const approvalsMeta = Array.isArray(approval.approvals_meta)
        ? approval.approvals_meta
        : [];
      const myMeta = approvalsMeta.find(
        (m) => m && Number(m.user_id) === Number(currentUserId),
      );
      const myDecision = myMeta
        ? String(myMeta.decision || 'pending').toLowerCase()
        : 'pending';
      const statusLower = String(approval.approval_status || '').toLowerCase();

      // Check if overall task is already fully approved or closed
      const isTaskFullyApproved = statusLower === 'approved' || statusLower === 'closed';

      // Include complaints where:
      // 1. Complaint is NOT fully approved/closed AND status is pending_approval OR rejected AND user hasn't acted yet
      // 2. User has already made a decision (approved/rejected) - show for visibility
      let isPendingAction = false;
      if (!isTaskFullyApproved && myDecision === 'pending') {
        if (statusLower === 'pending_approval' || statusLower === 'rejected') {
          isPendingAction = true;
        }
      }
      const hasUserActed = myDecision !== 'pending';

      // Only include task if it needs action OR user has already participated
      if (!isPendingAction && !hasUserActed) {
        return;
      }

      // Enrich task with approval status for UI display
      results.push({
        ...task,
        _approvalStatus: statusLower,
        _myDecision: myDecision,
        _isPendingAction: isPendingAction,
        _isTaskFullyApproved: isTaskFullyApproved,
      });
    });

    // Sort: pending actions first, then completed approvals
    return results.sort((a, b) => {
      if (a._isPendingAction && !b._isPendingAction) return -1;
      if (!a._isPendingAction && b._isPendingAction) return 1;
      return 0;
    });
  }, [myApprovals, currentUserId]);

  const approvalTasks = useMemo(() => {
    return Array.isArray(approvalRequestsForUser) ? approvalRequestsForUser : [];
  }, [approvalRequestsForUser]);

  useEffect(() => {
    if (approvalsLoaded && activeTab === 'approval_tasks' && approvalTasks.length === 0) {
      setActiveTab('assigned_to_me');
    }
  }, [approvalTasks.length, activeTab, approvalsLoaded]);

  useEffect(() => {
    fetchApprovals();
  }, [fetchApprovals, refreshNonce]);

  useEffect(() => {
    setApprovalsLoaded(false);
  }, [location.pathname]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const handleClearAll = () => {
    setAssignedUser(null);
    handleClearFilters();
    setActiveTab('assigned_to_me');
  };

  const formatDate = (d) => {
    if (!d) return '-';
    const date = new Date(d);
    return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
  };

  const capitalize = (s) => s ? s.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' ') : '';

  const isTaskOverdue = (task) => {
    if (!task || !task.due_date) return false;
    const due = new Date(task.due_date);
    if (Number.isNaN(due.getTime())) return false;
    const now = new Date();
    const status = String(task.status || '').toLowerCase();
    if (['completed', 'closed', 'cancelled'].includes(status)) return false;

    // A ticket becomes overdue only after 12:00 PM (noon) on the due date.
    const dueNoon = new Date(due);
    dueNoon.setHours(12, 0, 0, 0);

    return now > dueNoon;
  };

  const getDueInfo = (rawDate, statusRaw) => {
    if (!rawDate) return null;
    const due = new Date(rawDate);
    if (Number.isNaN(due.getTime())) return null;
    const now = new Date();
    const status = String(statusRaw || '').toLowerCase();
    if (['completed', 'closed', 'cancelled'].includes(status)) {
      return null;
    }

    // A ticket becomes overdue ONLY after 12:00 PM (noon) on the due date.
    const dueNoon = new Date(due);
    dueNoon.setHours(12, 0, 0, 0);

    const startOfDueDay = new Date(due);
    startOfDueDay.setHours(0, 0, 0, 0);
    const startOfNowDay = new Date(now);
    startOfNowDay.setHours(0, 0, 0, 0);

    if (now > dueNoon) {
      const diffMs = startOfNowDay.getTime() - startOfDueDay.getTime();
      const overdueDays = Math.round(diffMs / 86400000);

      if (overdueDays === 0) {
        return { label: 'Overdue today', variant: 'warning' };
      }
      return {
        label: `-${overdueDays} days`,
        variant: 'danger',
      };
    } else {
      const diffMs = startOfDueDay.getTime() - startOfNowDay.getTime();
      const diffDays = Math.round(diffMs / 86400000);

      if (diffDays === 0) {
        return { label: 'Due today', variant: 'warning' };
      }
      return {
        label: `In ${diffDays} days`,
        variant: 'normal',
      };
    }
  };

  const formatTaskId = (t) => {
    const id = t?.id;
    if (id == null) return '#—';
    return `#${String(id).padStart(5, '0')}`;
  };

  const getTaskDeptLabel = (t) => {
    const assignedMeta = Array.isArray(t.assigned_users_meta)
      ? t.assigned_users_meta
      : [];
    const isTaskCreator =
      currentUserId != null && Number(t.created_by_id) === currentUserId;
    const visibleMeta = isTaskCreator
      ? assignedMeta
      : assignedMeta.filter((m) => Number(m?.user_id) === currentUserId);
    const depts = [...new Set(visibleMeta.map((m) => m?.department).filter(Boolean))];
    if (depts.length > 0) {
      return depts.map((d) => capitalize(d)).join(', ');
    }
    return capitalize(t.department) || '—';
  };

  const getPrimaryAssigneeName = (t) => {
    const meta = Array.isArray(t.assigned_users_meta) ? t.assigned_users_meta : [];
    if (meta.length === 0) return '—';
    const details = assigneeDetailsCache[t.id];
    if (Array.isArray(details) && details[0]?.name) return details[0].name;
    if (meta[0]?.name) return meta[0].name;
    return 'User';
  };


  const getAgeDisplay = (task) => {
    const dueInfo = getDueInfo(task.due_date, task.status);
    if (!dueInfo) return '—';
    if (dueInfo.label === 'Overdue today') return ' Overdue today';
    if (dueInfo.variant === 'danger' && dueInfo.label.startsWith('-')) {
      const days = dueInfo.label.replace('-', '').trim();
      return `${days}`;
    }
    return '—';
  };

  const getStatusSubtext = (t) => {
    const status = String(t.status || '').toLowerCase();
    if (['completed', 'closed', 'approved'].includes(status)) {
      const when = t.completed_date || t.updated_at;
      return when ? `Completed on ${formatDate(when)}` : capitalize(status);
    }
    if (status === 'in_progress') return 'In Progress';
    return capitalize(status);
  };

  const renderStatusIcon = (statusRaw) => {
    const status = String(statusRaw || '').toLowerCase();
    if (['completed', 'closed', 'approved'].includes(status)) {
      return <FiCheckCircle className="issue-list-tasks-list-issue-status-icon issue-list-tasks-list-issue-status-icon--done" aria-hidden />;
    }
    return <FiClock className="issue-list-tasks-list-issue-status-icon issue-list-tasks-list-issue-status-icon--active" aria-hidden />;
  };

  const renderPriorityCell = (priority) => {
    const p = String(priority || 'medium').toLowerCase();
    const Icon = p === 'high' || p === 'critical' ? FiArrowUp : p === 'low' ? FiArrowDown : FiMinus;
    return (
      <span className={`issue-list-tasks-list-issue-priority-pill issue-list-tasks-list-issue-priority-pill--${p === 'critical' ? 'high' : p}`}>
        <Icon aria-hidden />
        {capitalize(p)}
      </span>
    );
  };

  const renderStatusCell = (t) => {
    const status = String(t.status || '').toLowerCase();
    const label = (capitalize(status) || 'Pending').toUpperCase();
    return (
      <div className="issue-list-tasks-list-issue-status-cell">
        <span className={`issue-list-tasks-list-issue-status-pill issue-list-tasks-list-issue-status-pill--${status}`}>
          <span className="issue-list-tasks-list-issue-status-pill-dot" aria-hidden />
          {label}
        </span>
        {/* <span className="issue-list-tasks-list-issue-status-sub">{getStatusSubtext(t)}</span> */}
      </div>
    );
  };

  const renderTableHeader = () => (
    <thead>
      <tr>
        <th>Ticket</th>
        <th className="hide-on-mobile">Assignment</th>
        <th className="issue-list-tasks-col-center issue-list-tasks-col-priority">Priority / Status</th>
        <th className="hide-on-mobile issue-list-tasks-col-center">Dates</th>
        {/* <th className="hide-until-large">Age</th> */}
        <th className="table-actions issue-list-tasks-col-center">Actions</th>
      </tr>
    </thead>
  );

  const renderTasksTable = (rows) => (
    <div className="table-container">
      <table className="data-table issue-list-tasks-data-table">
        {renderTableHeader()}
        <tbody>
          {rows.map((t) => renderTaskCard(t))}
        </tbody>
      </table>
    </div>
  );

  const renderAssignees = (t) => {
    const meta = Array.isArray(t.assigned_users_meta) ? t.assigned_users_meta : [];
    if (meta.length === 0) {
      return <span className="issue-list-person-badge">—</span>;
    }

    const getInitials = (displayName) => {
      if (!displayName) return '?';
      const parts = String(displayName).trim().split(/\s+/).filter(Boolean);
      if (parts.length === 0) return '?';
      if (parts.length === 1) return parts[0][0].toUpperCase();
      const first = parts[0][0] || '';
      const last = parts[parts.length - 1][0] || '';
      return `${first}${last}`.toUpperCase();
    };

    const avatarPalette = [
      '#bfdbfe',
      '#fecaca',
      '#bbf7d0',
      '#fef3c7',
      '#e9d5ff',
      '#bae6fd',
      '#f5d0fe',
      '#fed7aa'
    ];

    const getAvatarColor = (displayName) => {
      const base = String(displayName || '').trim();
      if (!base) return avatarPalette[0];
      let hash = 0;
      for (let i = 0; i < base.length; i += 1) {
        hash = (hash + base.charCodeAt(i) * (i + 1)) >>> 0;
      }
      const idx = hash % avatarPalette.length;
      return avatarPalette[idx];
    };

    const maxAvatars = 3;
    const extraCount = meta.length - maxAvatars;
    const details = assigneeDetailsCache[t.id];

    const getDisplayName = (user, info) => {
      if (info?.name) return info.name;
      if (user?.name) return user.name;
      if (user?.department) return String(user.department).replace(/_/g, ' ');
      if (user?.email) {
        const local = String(user.email).split('@')[0];
        return local || 'User';
      }
      return 'User';
    };

    // Single assignee: show name. Multiple: avatar stack.
    if (meta.length === 1) {
      const user = meta[0];
      const info =
        Array.isArray(details) && details.length > 0
          ? details.find((d) => d.id === user.user_id)
          : null;
      const displayName = getDisplayName(user, info);
      const isOpen = openAssigneeTaskId === t.id && openAssigneeUserId === user.user_id;
      return (
        <div className="issue-list-tasks-list-assignment-cell">
          <div
            className="issue-list-tasks-assignee-trigger"
            onClick={(e) => handleAssigneeClick(e, t, user.user_id)}
          >
            <span className="issue-list-tasks-list-assignment-name" title={displayName}>
              {displayName}
            </span>
            {isOpen && (
              <div className="issue-list-tasks-assignee-popover">
                {info ? (
                  <ul className="issue-list-tasks-assignee-list">
                    <li className="issue-list-tasks-assignee-list-item">
                      <div className="issue-list-tasks-assignee-name">{info.name}</div>
                      {info.department && (
                        <div className="issue-list-tasks-assignee-department">
                          department: {capitalize(info.department)}
                        </div>
                      )}
                    </li>
                  </ul>
                ) : (
                  <div className="issue-list-tasks-assignee-empty">No assignee details</div>
                )}
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="issue-list-tasks-list-assignment-cell">
        <div className="issue-list-issue-card-assignees-group">
          <div className="issue-list-avatar-stack">
            {meta.slice(0, maxAvatars).map((user, idx) => {
              const info =
                Array.isArray(details) && details.length > 0
                  ? details.find((d) => d.id === user.user_id)
                  : null;
              const displayName = getDisplayName(user, info);
              const initials = getInitials(displayName);
              const colorBase = displayName;
              const isOpen = openAssigneeTaskId === t.id && openAssigneeUserId === user.user_id;
              return (
                <div
                  key={user.user_id || idx}
                  className="issue-list-tasks-assignee-trigger"
                  onClick={(e) => handleAssigneeClick(e, t, user.user_id)}
                >
                  <div
                    className="issue-list-avatar-circle"
                    title={displayName || 'User'}
                    style={{ zIndex: meta.length - idx, backgroundColor: getAvatarColor(colorBase) }}
                  >
                    {initials}
                  </div>
                  {isOpen && (
                    <div className="issue-list-tasks-assignee-popover">
                      {info ? (
                        <ul className="issue-list-tasks-assignee-list">
                          <li className="issue-list-tasks-assignee-list-item">
                            <div className="issue-list-tasks-assignee-name">{info.name}</div>
                            {info.department && (
                              <div className="issue-list-tasks-assignee-department">
                                department: {capitalize(info.department)}
                              </div>
                            )}
                          </li>
                        </ul>
                      ) : (
                        <div className="issue-list-tasks-assignee-empty">No assignee details</div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {extraCount > 0 && (
              <div className="issue-list-avatar-circle issue-list-avatar-extra" style={{ zIndex: 0 }}>
                +{extraCount}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const [openAssigneeTaskId, setOpenAssigneeTaskId] = useState(null);
  const [openAssigneeUserId, setOpenAssigneeUserId] = useState(null);
  const [assigneeDetailsCache, setAssigneeDetailsCache] = useState({});
  const [reassignTask, setReassignTask] = useState(null);
  const [reassignUsers, setReassignUsers] = useState([]);
  const [reassignSaving, setReassignSaving] = useState(false);
  const [reassignError, setReassignError] = useState('');

  useEffect(() => {
    const close = () => {
      setOpenAssigneeTaskId(null);
      setOpenAssigneeUserId(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const handleAssigneeClick = async (e, task, userId) => {
    e.preventDefault();
    e.stopPropagation();
    const idsFromAssigned = Array.isArray(task.assigned_user_ids)
      ? task.assigned_user_ids.filter((n) => Number.isInteger(n) && n > 0)
      : [];
    const idsFromMeta = Array.isArray(task.assigned_users_meta)
      ? task.assigned_users_meta.map((m) => m?.user_id).filter((n) => Number.isInteger(n) && n > 0)
      : [];
    const uniqueIds = Array.from(new Set([...(idsFromAssigned || []), ...(idsFromMeta || [])]));
    if (uniqueIds.length === 0) {
      setOpenAssigneeTaskId(task.id);
      setOpenAssigneeUserId(userId || null);
      setAssigneeDetailsCache((prev) => ({ ...prev, [task.id]: [] }));
      return;
    }
    if (!assigneeDetailsCache[task.id]) {
      try {
        const query = uniqueIds.map((id) => `ids=${encodeURIComponent(id)}`).join('&');
        const byIds = await axiosInstance.get(`/users/by-ids${query ? `?${query}` : ''}`);
        const users = Array.isArray(byIds.data) ? byIds.data : [];
        const deptMap = {};
        if (Array.isArray(task.assigned_users_meta)) {
          task.assigned_users_meta.forEach((m) => { if (m?.user_id) deptMap[m.user_id] = m.department; });
        }
        const details = users.map((u) => ({
          id: u.id,
          name: (`${u.first_name || ''} ${u.last_name || ''}`).trim() || u.email || `User #${u.id}`,
          department: deptMap[u.id] || ''
        }));
        setAssigneeDetailsCache((prev) => ({ ...prev, [task.id]: details }));
      } catch {
        setAssigneeDetailsCache((prev) => ({ ...prev, [task.id]: [] }));
      }
    }
    setOpenAssigneeTaskId(task.id);
    setOpenAssigneeUserId(userId || null);
  };

  const handleOpenReassign = (task) => {
    setReassignTask(task);
    setReassignUsers([]);
    setReassignError('');
  };

  const handleCloseReassign = () => {
    if (reassignSaving) return;
    setReassignTask(null);
    setReassignUsers([]);
    setReassignError('');
  };

  const handleReassignSubmit = async () => {
    if (!reassignTask) return;
    if (!Array.isArray(reassignUsers) || reassignUsers.length === 0) {
      setReassignError('Please select at least one user');
      return;
    }
    const ids = reassignUsers
      .map((u) => Number(u.id))
      .filter((n) => Number.isInteger(n) && n > 0);
    if (ids.length === 0) {
      setReassignError('Please select at least one valid user');
      return;
    }
    const meta = reassignUsers.map((u) => ({
      user_id: Number(u.id),
      department: u.department || user?.department || '',
    }));
    const primary = reassignUsers[0];
    const name =
      (`${primary.first_name || ''} ${primary.last_name || ''}`).trim() ||
      primary.email ||
      `User #${primary.id}`;
    setReassignSaving(true);
    setReassignError('');
    try {
      const res = await axiosInstance.post(`/tickets/${reassignTask.id}/reassign`, {
        assignee_name: name,
        assigned_users: ids,
        assigned_users_meta: meta,
      });
      const updated = res.data?.data || null;
      if (updated) {
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)));
      }
      toast.success('Ticket reassigned.');
      setReassignTask(null);
      setReassignUsers([]);
    } catch (e) {
      const msg = e.response?.data?.message || 'Failed to reassign ticket.';
      setReassignError(msg);
      toast.error(msg);
    } finally {
      setReassignSaving(false);
    }
  };

  const deleteTask = async (task) => {
    const ok = window.confirm('Delete this ticket?');
    if (!ok) return;
    try {
      await axiosInstance.delete(`/tickets/${task.id}`);
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      refresh();
      toast.success('Ticket deleted.');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to delete ticket.');
    }
  };

  const getActionMenuItems = (task) => {
    const status = String(task.status).toLowerCase();
    const canViewDetail = taskPerms.canViewDetail === true;
    const canUpdate = taskPerms.canUpdate === true;
    const canDelete = taskPerms.canDelete === true;
    const canEditCompleted = taskPerms.canEditCompleted === true;
    const isAssignee = isTaskAssignedToCurrentUser(task);
    const canChangeAsAssignee =
      isAssignee && (taskPerms.canUpdate === true || taskPerms.canComplete === true);
    const canChangeStatus = canUpdate || canChangeAsAssignee;

    return [
      {
        icon: <FiEye />,
        label: 'View',
        color: '#45cc49ff',
        onClick: canViewDetail ? () => navigate(`${tasksRouteBase}/view/${task.id}`) : undefined,
        visible: true,
        disabled: !canViewDetail,
        title: !canViewDetail ? hoverText('view') : 'View'
      },
      {
        icon: <FiEdit2 />,
        label: 'Edit',
        color: '#1e92f1ff',
        onClick: ((status !== 'completed' || canEditCompleted) && canUpdate) ? () => navigate(`${tasksRouteBase}/update/${task.id}`) : undefined,
        visible: true,
        disabled: (status === 'completed' && !canEditCompleted) || !canUpdate,
        title: !canUpdate ? hoverText('update') : (status === 'completed' && !canEditCompleted ? hoverText('edit_completed') : 'Edit')
      },
      {
        icon: <FiPlay />,
        label: 'Start',
        color: '#2563eb',
        onClick: canChangeStatus ? () => handleQuickStatusChange(task, 'in_progress') : undefined,
        visible: canChangeStatus,
        disabled: !canChangeStatus || statusUpdatingId === task.id,
        title: 'Start'
      },
      {
        icon: <FiCheckCircle />,
        label: 'Complete',
        color: '#16a34a',
        onClick: canChangeStatus ? () => handleQuickStatusChange(task, 'completed') : undefined,
        visible: canChangeStatus,
        disabled: !canChangeStatus || statusUpdatingId === task.id,
        title: 'Complete'
      },
      {
        icon: <FiRotateCcw />,
        label: 'Reopen',
        color: '#ca8a04',
        onClick: canChangeStatus ? () => handleQuickStatusChange(task, 'open') : undefined,
        visible: canChangeStatus,
        disabled: !canChangeStatus || statusUpdatingId === task.id,
        title: 'Reopen'
      },
      {
        icon: <FiTrash2 />,
        label: 'Delete',
        color: '#f4291bff',
        onClick: canDelete ? () => deleteTask(task) : undefined,
        visible: true,
        disabled: !canDelete,
        title: !canDelete ? hoverText('delete') : 'Delete'
      }
    ];
  };

  const renderTaskCard = (t) => {
    const status = String(t.status || '').toLowerCase();
    const canUpdate = taskPerms.canUpdate === true;
    const isAssignee = isTaskAssignedToCurrentUser(t);
    const canChangeAsAssignee =
      isAssignee && (taskPerms.canUpdate === true || taskPerms.canComplete === true);
    const overdue = isTaskOverdue(t);
    const title = String(t.title || '');
    const titleDesktop = title.length > 30 ? `${title.slice(0, 30)}...` : title;
    const titleLarge = title.length > 60 ? `${title.slice(0, 60)}...` : title;

    return (
      <tr
        key={t.id}
        className={`issue-list-tasks-data-row issue-list-issue-card--${status} ${overdue ? 'issue-list-tasks-row--overdue' : ''}`}
      >
        <td>
          <div className="issue-list-tasks-list-col issue-list-tasks-list-col--task">
            {/* {renderStatusIcon(t.status)} */}
            <div className="issue-list-tasks-list-col-issue-body">
              <div className="issue-list-tasks-list-row-title issue-list-tasks-list-row-title--desktop">{titleDesktop}</div>
              <div className="issue-list-tasks-list-row-title issue-list-tasks-list-row-title--large">{titleLarge}</div>
              <span className="issue-list-tasks-list-dept-tag">{getTaskDeptLabel(t)}</span>
            </div>
          </div>
          <div className="issue-list-tasks-list-row-mobile-meta show-on-mobile">
            <div className="issue-list-tasks-list-row-mobile-assignee">{renderAssignees(t)}</div>
            <div className="issue-list-tasks-list-row-mobile-dates">
              <span>Started: {formatDate(t.start_date)}</span>
              <span className={overdue ? 'issue-list-tasks-list-due-overdue' : ''}>Due: {formatDate(t.due_date)}</span>
              {getAgeDisplay(t) !== '—' && (
                <span className="issue-list-tasks-list-age-overdue">{getAgeDisplay(t)}</span>
              )}
            </div>
          </div>
        </td>

        <td className="hide-on-mobile">
          {renderAssignees(t)}
        </td>

        <td className="issue-list-tasks-col-center issue-list-tasks-col-priority">
          <div className="issue-list-tasks-list-issue-priority-status">
            {renderPriorityCell(t.priority)}
            {renderStatusCell(t)}
          </div>
        </td>

        <td className="hide-on-mobile issue-list-tasks-col-center">
          <div className="issue-list-tasks-list-dates">
            <div className="issue-list-tasks-list-dates__row">
              <span className="issue-list-tasks-list-dates__label">
                <FiPlay aria-hidden />
                Start
              </span>
              <span className="issue-list-tasks-list-dates__value">{formatDate(t.start_date)}</span>
            </div>
            <div className={`issue-list-tasks-list-dates__row ${overdue ? 'issue-list-tasks-list-dates__row--overdue' : ''}`}>
              <span className="issue-list-tasks-list-dates__label">
                <FiClock aria-hidden />
                Due
              </span>
              <span className="issue-list-tasks-list-dates__value">{formatDate(t.due_date)}</span>
            </div>
          </div>
        </td>

        {/* <td className={`hide-until-large ${overdue ? 'issue-list-tasks-list-age-overdue' : ''}`}>
          {getAgeDisplay(t)}
        </td> */}

        <td className="table-actions issue-list-tasks-col-center">
          <div className="issue-list-issue-card-actions issue-list-tasks-list-desktop-only">
            <button
              className="issue-list-issue-action-icon issue-list-view"
              title={hoverText('view')}
              onClick={taskPerms.canViewDetail ? () => navigate(`${tasksRouteBase}/view/${t.id}`) : undefined}
              disabled={!taskPerms.canViewDetail}
            >
              <FiEye />
            </button>
            <button
              className="issue-list-issue-action-icon issue-list-edit"
              title={hoverText('update')}
              onClick={((status !== 'completed' || taskPerms.canEditCompleted) && taskPerms.canUpdate) ? () => navigate(`${tasksRouteBase}/update/${t.id}`) : undefined}
              disabled={(status === 'completed' && !taskPerms.canEditCompleted) || !taskPerms.canUpdate}
            >
              <FiEdit2 />
            </button>
            {(canUpdate || canChangeAsAssignee) && (
              <div className="issue-list-tasks-issue-status-menu">
                <button
                  type="button"
                  className="issue-list-issue-action-icon issue-list-status"
                  title="Update status"
                  disabled={statusUpdatingId === t.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenStatusMenuId((id) => (id === t.id ? null : t.id));
                  }}
                >
                  <HiOutlineSwitchHorizontal className={statusUpdatingId === t.id ? 'issue-list-tasks-issue-status-spin' : ''} />
                </button>
                {openStatusMenuId === t.id && (
                  <div className="issue-list-tasks-issue-status-menu__dropdown" role="menu">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenStatusMenuId(null);
                        handleQuickStatusChange(t, 'in_progress');
                      }}
                    >
                      Start
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenStatusMenuId(null);
                        handleQuickStatusChange(t, 'completed');
                      }}
                    >
                      Complete
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenStatusMenuId(null);
                        handleQuickStatusChange(t, 'open');
                      }}
                    >
                      Reopen
                    </button>
                  </div>
                )}
              </div>
            )}
            <button
              className="issue-list-issue-action-icon issue-list-delete"
              title={hoverText('delete')}
              onClick={taskPerms.canDelete ? () => deleteTask(t) : undefined}
              disabled={!taskPerms.canDelete}
            >
              <FiTrash2 />
            </button>
          </div>
          <div className="issue-list-issue-card-actions-mobile issue-list-tasks-list-mobile-only">
            <ActionMenu actions={getActionMenuItems(t)} trigger={<FiMoreHorizontal className="issue-list-more-icon" />} />
          </div>
        </td>
      </tr>
    );
  };

  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);
  const [openStatusMenuId, setOpenStatusMenuId] = useState(null);

  useEffect(() => {
    if (openStatusMenuId == null) return undefined;
    const onDocClick = (e) => {
      if (e.target.closest?.('.issue-list-tasks-issue-status-menu')) return;
      setOpenStatusMenuId(null);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [openStatusMenuId]);

  const isSelected = (id) => selectedTaskIds.includes(id);
  const toggleSelected = (id) => {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };
  const clearSelection = () => setSelectedTaskIds([]);

  const handleSelectAll = (group) => {
    const ids = group.map((t) => t.id);
    const allSelected = ids.every((id) => selectedTaskIds.includes(id));
    if (allSelected) {
      setSelectedTaskIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedTaskIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const handleQuickStatusChange = async (task, nextStatus) => {
    const canUpdate = taskPerms.canUpdate === true;
    const isAssignee = isTaskAssignedToCurrentUser(task);
    const canChangeAsAssignee =
      isAssignee && (taskPerms.canUpdate === true || taskPerms.canComplete === true);
    if (!canUpdate && !canChangeAsAssignee) {
      toast.error(hoverText('update') || 'You do not have permission to update tickets');
      return;
    }
    setStatusUpdatingId(task.id);
    try {
      const payload = { status: nextStatus, notes: '' };
      const res = await axiosInstance.post(
        `/tickets/${task.id}/issue-status-transition`,
        payload
      );
      const updated = res.data?.data || null;
      if (updated) {
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)));
      } else {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id
              ? {
                ...t,
                status: nextStatus,
              }
              : t
          )
        );
      }
      toast.success('Status updated.');
    } catch (e) {
      const msg = e.response?.data?.message || 'Failed to update status.';
      toast.error(msg);
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const handleBulkStatusChange = async (nextStatus) => {
    if (!selectedTaskIds.length) return;
    if (!window.confirm(`Change status of ${selectedTaskIds.length} task(s)?`)) {
      return;
    }
    const canUpdate = taskPerms.canUpdate === true;
    if (!canUpdate) {
      toast.error(hoverText('update'));
      return;
    }
    setBulkUpdating(true);
    try {
      await Promise.all(
        selectedTaskIds.map((id) =>
          axiosInstance
            .post(`/tickets/${id}/issue-status-transition`, { status: nextStatus, notes: '' })
            .catch(() => null)
        )
      );
      setTasks((prev) =>
        prev.map((t) =>
          selectedTaskIds.includes(t.id)
            ? {
              ...t,
              status: nextStatus,
            }
            : t
        )
      );
      toast.success('Statuses updated.');
      clearSelection();
    } catch {
      toast.error('Failed to update some tickets.');
    } finally {
      setBulkUpdating(false);
    }
  };

  const sortOptions = [
    { value: 'title', label: 'Title' },
    { value: 'priority', label: 'Priority' },
    { value: 'status', label: 'Status' },
    { value: 'department', label: 'Department' },
    { value: 'due_date', label: 'Due Date' },
    { value: 'created_at', label: 'Created' }
  ];

  return (
    <>
      <Navbar />
      <Loader loading={loading} />
      <div className="issue-list-wrapper">
        {/* <PageHeader
          title="Tickets List"
          showBackButton={false}
          showAdd={false}
        /> */}
        <div className="issue-list-list-content">
          <div className="issue-list-tasks-filter-container">
            <div className="issue-list-tasks-toolbar-top">
              <div className="issue-list-scope-switch" role="tablist" aria-label="Ticket scope">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'assigned_to_me'}
                  className={`issue-list-scope-switch__btn ${activeTab === 'assigned_to_me' ? 'is-active is-mine' : ''}`}
                  onClick={() => handleTabChange('assigned_to_me')}
                  title="Assigned to me"
                >
                  <FiUserCheck />
                  <span className="issue-list-scope-switch__label">Me</span>
                  <span className="issue-list-scope-switch__count">{categoryCounts.assigned_to_me}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'other_tasks'}
                  className={`issue-list-scope-switch__btn ${activeTab === 'other_tasks' ? 'is-active is-other' : ''}`}
                  onClick={() => handleTabChange('other_tasks')}
                  title="Assigned by me"
                >
                  <FiList />
                  <span className="issue-list-scope-switch__label">Others</span>
                  <span className="issue-list-scope-switch__count">{categoryCounts.other_tasks}</span>
                </button>
                {isManager && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'assigned_to_team'}
                    className={`issue-list-scope-switch__btn ${activeTab === 'assigned_to_team' ? 'is-active is-team' : ''}`}
                    onClick={() => handleTabChange('assigned_to_team')}
                    title="Assigned to team"
                  >
                    <FiUsers />
                    <span className="issue-list-scope-switch__label">Team</span>
                    <span className="issue-list-scope-switch__count">{categoryCounts.assigned_to_team}</span>
                  </button>
                )}
                {approvalTasks.length > 0 && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'approval_tasks'}
                    className={`issue-list-scope-switch__btn ${activeTab === 'approval_tasks' ? 'is-active is-approval' : ''}`}
                    onClick={() => handleTabChange('approval_tasks')}
                    title="Approval tickets"
                  >
                    <FiThumbsUp />
                    <span className="issue-list-scope-switch__label">Approvals</span>
                    <span className="issue-list-scope-switch__count">{approvalTasks.length}</span>
                    {(() => {
                      try {
                        if (!approvalsLoaded || !Array.isArray(approvalRequestsForUser)) return null;
                        const pendingCount = approvalRequestsForUser.filter((t) => t && t._isPendingAction === true).length;
                        if (pendingCount === 0) return null;
                        return (
                          <span className="issue-list-approval-pending-badge" title={`${pendingCount} pending approval`}>
                            {pendingCount}
                          </span>
                        );
                      } catch {
                        return null;
                      }
                    })()}
                  </button>
                )}
              </div>

              <div className="issue-list-tasks-toolbar-assignee">
                <TicketAssigneeFilter
                  value={assignedUser}
                  onSelect={setAssignedUser}
                  onClear={() => setAssignedUser(null)}
                  placeholder="Filter by assignee..."
                />
              </div>

              <div className="issue-list-tasks-toolbar-right">
                <button
                  type="button"
                  className="issue-list-filter-clear-btn"
                  onClick={toggleFilters}
                >
                  {filtersOpen ? 'Hide filters' : 'Show filters'}
                </button>
                <TicketViewModeSwitch value={viewMode} onChange={onViewModeChange} />
                <button
                  className="issue-list-tasks-add-btn"
                  onClick={taskPerms.canCreate ? () => navigate(`${tasksRouteBase}/add`, { state: { defaultDepartment: user?.department } }) : undefined}
                  disabled={!taskPerms.canCreate}
                  title={hoverText('create')}
                >
                  <FiPlus />
                </button>
              </div>
            </div>

            <CollapsibleFilters open={filtersOpen}>
            <div className="filters-section issue-list-tasks-filter-main">
              <SearchFilter
                filterKey="search"
                label="Search"
                filters={tempFilters}
                onFilterChange={handleFilterChange}
                placeholder="Search tickets..."
              />

              <DropdownFilter
                filterKey="department"
                label="Department"
                data={TICKET_DEPARTMENT_OPTIONS}
                filters={tempFilters}
                onFilterChange={handleFilterChange}
                placeholder="All Departments"
              />

              <DropdownFilter
                filterKey="project_name"
                label="Project / Program"
                data={TICKET_PROJECT_PROGRAM_OPTIONS}
                filters={tempFilters}
                onFilterChange={handleFilterChange}
                placeholder="All Projects/Programs"
              />

              <DropdownFilter
                filterKey="status"
                label="Status"
                data={statusFilterOptions}
                filters={tempFilters}
                onFilterChange={handleFilterChange}
                placeholder="All Statuses"
              />

              <DropdownFilter
                filterKey="priority"
                label="Priority"
                data={priorityFilterOptions}
                filters={tempFilters}
                onFilterChange={handleFilterChange}
                placeholder="All Priorities"
              />

              <DropdownFilter
                filterKey="type"
                label="Type"
                data={typeFilterOptions}
                filters={tempFilters}
                onFilterChange={handleFilterChange}
                placeholder="All Types"
              />

              <DropdownFilter
                filterKey="scope"
                label="Scope"
                data={scopeFilterOptions}
                filters={tempFilters}
                onFilterChange={handleFilterChange}
                placeholder="All Scopes"
              />

              <TeamFilter
                filters={tempFilters}
                onFilterChange={handleFilterChange}
                label="Team / Report (assignee)"
              />

              <div className="filters-actions">
                <SearchButton onClick={handleApplyFilters} loading={loading} />
                <ClearButton onClick={handleClearAll} disabled={loading} />
                <RefreshButton onClick={refresh} loading={loading} />
              </div>
            </div>
            </CollapsibleFilters>
          </div>

          {error && <div className="issue-list-issue-status-message issue-list-issue-status-message--error">{error}</div>}

          <div className="issue-list-issue-card-list">
            <div className="issue-list-tab-content-wrapper">
              {tasks.length > 0 ? (
                renderTasksTable(tasks)
              ) : (
                <div className="issue-list-empty-tab-state">
                  {activeTab === 'assigned_to_me' && (
                    <>
                      <FiUserCheck className="issue-list-empty-icon" />
                      <p>No tickets assigned to you at the moment.</p>
                    </>
                  )}
                  {activeTab === 'assigned_to_team' && (
                    <>
                      <FiUsers className="issue-list-empty-icon" />
                      <p>No tickets assigned to your team members.</p>
                    </>
                  )}
                  {activeTab === 'approval_tasks' && (
                    <>
                      <FiThumbsUp className="issue-list-empty-icon" />
                      <p>No approval tickets found.</p>
                    </>
                  )}
                  {activeTab === 'other_tasks' && (
                    <>
                      <FiList className="issue-list-empty-icon" />
                      <p>No tickets assigned by you found.</p>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
          {totalItems > 0 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
              onSortChange={handleSortChange}
              sortField={sortField}
              sortOrder={sortOrder}
              sortOptions={sortOptions}
            />
          )}
        </div>
      </div>
    </>
  );
};

export default TicketsList;