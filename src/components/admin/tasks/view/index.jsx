import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axiosInstance from '../../../../utils/axios';
import { toast } from 'react-toastify';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';
import Loader from '../../../common/loader/Loader';
import MentionCommentInput from './MentionCommentInput';
import TaskDueRemindersPanel from './TaskDueRemindersPanel';
import { useAuth } from '../../../../context/AuthContext';
import { getTaskPermissions } from '../../../../utils/permissions';
import { tasksBasePath } from '../../../../utils/admin';
import { splitDescriptionAndMov } from '../../../../utils/movEncoding';
import PrimaryButton from '../../../common/buttons/primary';
import TaskActionBar from './TaskActionBar';
import TimeTracker from './TimeTracker';
import ProgressUpdate from './ProgressUpdate';
import TaskSubtasksList from './TaskSubtasksList';
import StatusUpdateModal from './StatusUpdateModal';
import QuickActionModal from './QuickActionModal';
import {
  STATUS_TRANSITION_MAP,
  QUICK_ACTION_LABEL_MAP,
  QUICK_ACTIONS,
  isQuickActionAvailable,
} from './taskStatusConfig';
import '../../../../styles/variables.css';
import './index.css';
import './TaskViewModal.css';
import { FaExclamationTriangle } from 'react-icons/fa';
import {
  FiArrowLeft,
  FiCalendar,
  FiExternalLink,
  FiFileText,
  FiFlag,
  FiPaperclip,
  FiRepeat,
  FiUserPlus,
  FiX,
} from 'react-icons/fi';
import TaskActivityTimeline from './TaskActivityTimeline';
import './taskViewV2.css';

const QUICK_ACTION_ICON_MAP = {
  REASSIGN: FiUserPlus,
  CHANGE_DUE_DATE: FiCalendar,
  CHANGE_PRIORITY: FiFlag,
  MOVE_PROJECT: FiRepeat,
  GENERATE_REPORT: FiFileText,
};

// Stepper shown in the header
const STANDARD_STEP_DEFS = [
  { key: 'open', label: 'Assigned' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'closed', label: 'Closed' },
];

const APPROVAL_STEP_DEFS = [
  { key: 'open', label: 'Assigned' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'pending_approval', label: 'Pending Approval' },
  { key: 'approved', label: 'Approved' },
  { key: 'completed', label: 'Completed' },
  { key: 'closed', label: 'Closed' },
];

const getCancelledStepIndex = (task, isApprovalWorkflow) => {
  if (!task) return 0;
  if (Array.isArray(task.activities) && task.activities.length > 0) {
    const cancelActivity = [...task.activities].reverse().find((a) => {
      const toStatus = String(
        a.metadata?.to_status || a.details?.to_status || a.to_status || a.status || ''
      ).toLowerCase();
      const actType = String(a.activity_type || a.action || a.event || '').toLowerCase();
      return toStatus === 'cancelled' || actType.includes('cancel');
    });
    if (cancelActivity) {
      const fromStatus = String(
        cancelActivity.metadata?.from_status ||
        cancelActivity.details?.from_status ||
        cancelActivity.from_status ||
        ''
      ).toLowerCase();
      if (fromStatus && fromStatus !== 'cancelled') {
        return getStepIndex(fromStatus, isApprovalWorkflow, null);
      }
    }
  }
  if (isApprovalWorkflow) {
    if (task.completed_date || task.status === 'completed') return 4;
    if (task.approved_date || task.approved_by) return 3;
    if (task.submitted_for_approval_at) return 2;
    if (Number(task.progress) > 0 || task.start_date) return 1;
    return 0;
  } else {
    if (task.completed_date || task.status === 'completed') return 2;
    if (Number(task.progress) > 0 || task.start_date) return 1;
    return 0;
  }
};

const getStepIndex = (statusLowerVal, isApprovalWorkflow, task = null) => {
  const normStatus = String(statusLowerVal || '').toLowerCase().trim().replace(/[\s-]+/g, '_');
  if (isApprovalWorkflow) {
    switch (normStatus) {
      case 'in_progress':
      case 'inprogress':
      case 'blocked':
      case 'paused':
      case 'on_hold':
      case 'hold':
        return 1;
      case 'pending_approval':
      case 'under_review':
      case 'rejected':
        return 2;
      case 'approved':
        return 3;
      case 'completed':
        return 4;
      case 'closed':
        return 5;
      case 'cancelled':
      case 'canceled':
        return getCancelledStepIndex(task, true);
      default:
        return 0;
    }
  } else {
    switch (normStatus) {
      case 'in_progress':
      case 'inprogress':
      case 'blocked':
      case 'paused':
      case 'on_hold':
      case 'hold':
      case 'rejected':
        return 1;
      case 'completed':
        return 2;
      case 'closed':
        return 3;
      case 'cancelled':
      case 'canceled':
        return getCancelledStepIndex(task, false);
      default:
        return 0;
    }
  }
};

const getDynamicStepState = (step, idx, activeStepIdx, statusLowerVal) => {
  const isCurrentActive = idx === activeStepIdx;
  const isDone = idx < activeStepIdx;

  if (!isCurrentActive) {
    return {
      isActive: false,
      isDone,
      label: step.label,
      originalStepLabel: step.label,
      modifierClass: isDone ? 'tv2-step--done' : '',
      icon: null,
      statusType: isDone ? 'completed' : 'pending',
    };
  }

  const normStatus = String(statusLowerVal || '').toLowerCase().trim().replace(/[\s-]+/g, '_');

  // Active step: dynamically determine label and visual styling based on actual task status
  switch (normStatus) {
    case 'blocked':
      return {
        isActive: true,
        isDone: false,
        label: 'Blocked',
        originalStepLabel: step.label,
        modifierClass: 'tv2-step--active tv2-step--blocked',
        icon: null,
        statusType: 'blocked',
      };
    case 'paused':
      return {
        isActive: true,
        isDone: false,
        label: 'Paused',
        originalStepLabel: step.label,
        modifierClass: 'tv2-step--active tv2-step--paused',
        icon: null,
        statusType: 'paused',
      };
    case 'on_hold':
    case 'hold':
      return {
        isActive: true,
        isDone: false,
        label: 'On Hold',
        originalStepLabel: step.label,
        modifierClass: 'tv2-step--active tv2-step--paused',
        icon: null,
        statusType: 'paused',
      };
    case 'rejected':
      return {
        isActive: true,
        isDone: false,
        label: 'Rejected',
        originalStepLabel: step.label,
        modifierClass: 'tv2-step--active tv2-step--rejected',
        icon: null,
        statusType: 'rejected',
      };
    case 'cancelled':
    case 'canceled':
      return {
        isActive: true,
        isDone: false,
        label: 'Cancelled',
        originalStepLabel: step.label,
        modifierClass: 'tv2-step--active tv2-step--cancelled',
        icon: null,
        statusType: 'cancelled',
      };
    case 'draft':
      return {
        isActive: true,
        isDone: false,
        label: 'Draft',
        originalStepLabel: step.label,
        modifierClass: 'tv2-step--active tv2-step--draft',
        icon: null,
        statusType: 'draft',
      };
    case 'in_progress':
    case 'inprogress':
      return {
        isActive: true,
        isDone: false,
        label: 'In progress',
        originalStepLabel: step.label,
        modifierClass: 'tv2-step--active',
        icon: null,
        statusType: 'in_progress',
      };
    case 'pending_approval':
    case 'under_review':
      return {
        isActive: true,
        isDone: false,
        label: 'Pending Approval',
        originalStepLabel: step.label,
        modifierClass: 'tv2-step--active',
        icon: null,
        statusType: 'pending_approval',
      };
    case 'approved':
      return {
        isActive: true,
        isDone: false,
        label: 'Approved',
        originalStepLabel: step.label,
        modifierClass: 'tv2-step--active tv2-step--approved',
        icon: null,
        statusType: 'approved',
      };
    case 'completed':
      return {
        isActive: true,
        isDone: false,
        label: 'Completed',
        originalStepLabel: step.label,
        modifierClass: 'tv2-step--active tv2-step--completed',
        icon: null,
        statusType: 'completed',
      };
    case 'closed':
      return {
        isActive: true,
        isDone: true,
        label: 'Closed',
        originalStepLabel: step.label,
        modifierClass: 'tv2-step--active tv2-step--closed tv2-step--done',
        icon: null,
        statusType: 'closed',
      };
    default:
      return {
        isActive: true,
        isDone: false,
        label: step.label,
        originalStepLabel: step.label,
        modifierClass: 'tv2-step--active',
        icon: null,
        statusType: 'active',
      };
  }
};

const DESCRIPTION_LIMIT = 150;

const ViewTask = ({
  taskId: taskIdProp,
  isModal = false,
  onClose,
  onTaskUpdated,
  onOpenRelatedTask,
} = {}) => {
  const { id: routeId } = useParams();
  const id = taskIdProp ?? routeId;
  const navigate = useNavigate();
  const { user, permissions } = useAuth();
  const [task, setTask] = useState(null);

  const [assignedUsersMeta, setAssignedUsersMeta] = useState([]);
  const [usersById, setUsersById] = useState({});
  const [usersFetchInProgress, setUsersFetchInProgress] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attachment, setAttachment] = useState({ file: null, name: '' });
  const [comment, setComment] = useState({ content: '', mentioned_user_ids: [] });
  const [commentFormKey, setCommentFormKey] = useState(0);
  const [savingAttachment, setSavingAttachment] = useState(false);
  const [savingComment, setSavingComment] = useState(false);
  const [relatedTasks, setRelatedTasks] = useState([]);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [showProgressHistory, setShowProgressHistory] = useState(false);
  const [approvalState, setApprovalState] = useState(null);
  const [approvalLoaded, setApprovalLoaded] = useState(false);
  const [approvalLoading, setApprovalLoading] = useState(true);
  const [showMovCompletionPrompt, setShowMovCompletionPrompt] = useState(false);
  const [commentsTab, setCommentsTab] = useState('comments');
  const [totalTimeSeconds, setTotalTimeSeconds] = useState(null);
  // New view state (UI only)
  const [activeTab, setActiveTab] = useState('overview');
  const [dropActive, setDropActive] = useState(false);

  // Subtasks state
  const [subtasksTree, setSubtasksTree] = useState([]);
  const [allSubtasks, setAllSubtasks] = useState([]);
  const [subtasksTotal, setSubtasksTotal] = useState(0);
  const [subtasksCompleted, setSubtasksCompleted] = useState(0);
  const [subtasksLoading, setSubtasksLoading] = useState(false);
  // Subtasks popup modal state
  const [isSubtasksModalOpen, setIsSubtasksModalOpen] = useState(false);

  const fetchSubtasks = useCallback(async (taskId) => {
    if (!taskId) return;
    try {
      setSubtasksLoading(true);
      const res = await axiosInstance.get(`/tasks/${taskId}/subtasks`);
      const data = res.data?.data;
      if (data) {
        setSubtasksTree(Array.isArray(data.tree) ? data.tree : []);
        setAllSubtasks(Array.isArray(data.subtasks) ? data.subtasks : []);
        setSubtasksTotal(Number(data.total_count) || 0);
        setSubtasksCompleted(Number(data.completed_count) || 0);
      }
    } catch (err) {
      console.error('Failed to load subtasks:', err);
    } finally {
      setSubtasksLoading(false);
    }
  }, []);

  const getAttachmentHref = (urlStr) => {
    if (!urlStr) return '#';
    if (urlStr.startsWith('http://') || urlStr.startsWith('https://')) {
      return urlStr;
    }
    const base = axiosInstance.defaults.baseURL || '';
    const normalizedBase = base.replace(/\/$/, '');
    return `${normalizedBase}${urlStr}`;
  };

  useEffect(() => {
    setShowFullDescription(false);
  }, [task?.id]);

  useEffect(() => {
    let cancelled = false;
    const fetch = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await axiosInstance.get(`/tasks/${id}`);
        const t = res.data.data;
        if (!cancelled) {
          setTask(t);
          setAssignedUsersMeta(Array.isArray(t.assigned_users_meta) ? t.assigned_users_meta : []);
          fetchSubtasks(t.id);
          // If it's not an approval workflow, immediately set approval loading to false
          const isApproval = String(t.workflow_type).toLowerCase() === 'approval_required';
          if (!isApproval) {
            setApprovalLoading(false);
          }
        }
      } catch (e) {
        if (!cancelled) {
          setError(e.response?.data?.message || 'Failed to load task.');
          setApprovalLoading(false);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    fetch();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!task || String(task.task_type || '').toLowerCase() !== 'recurring') {
      return undefined;
    }

    let cancelled = false;
    const refreshRecurringTask = async () => {
      try {
        const res = await axiosInstance.get(`/tasks/${id}`);
        if (!cancelled && res.data?.data) {
          const updatedTask = res.data.data;
          setTask(updatedTask);
          setAssignedUsersMeta(
            Array.isArray(updatedTask.assigned_users_meta)
              ? updatedTask.assigned_users_meta
              : [],
          );
        }
      } catch {
        // Keep the current view if a background refresh fails.
      }
    };
    const timer = window.setInterval(refreshRecurringTask, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [id, task?.id, task?.task_type]);

  // Optimized user resolution - CONDITIONAL API CALL
  // The /users/by-ids API is ONLY called when:
  // 1. Task has assigned users (assigned_user_ids)
  // 2. Approval data is loaded AND task has approvers
  // 3. Task has reassignment activities

  useEffect(() => {
    if (!task) return;

    const resolveUsers = async () => {
      // Collect all user IDs that need to be resolved
      const idsFromAssigned = Array.isArray(task.assigned_user_ids)
        ? task.assigned_user_ids.filter((n) => Number.isInteger(n) && n > 0)
        : [];
      const idsFromMeta = Array.isArray(task.assigned_users_meta)
        ? task.assigned_users_meta
          .map((m) => m?.user_id)
          .filter((n) => Number.isInteger(n) && n > 0)
        : [];

      const idsFromApprovers = Array.isArray(task.approval_required_user_ids)
        ? task.approval_required_user_ids
          .map((n) => Number(n))
          .filter((n) => Number.isInteger(n) && n > 0)
        : [];

      const approvalsMetaRaw = Array.isArray(approvalState?.approvals_meta)
        ? approvalState.approvals_meta
        : [];
      const approvalMetaIds = approvalsMetaRaw
        .map((m) => (m && m.user_id ? Number(m.user_id) : null))
        .filter((n) => Number.isInteger(n) && n > 0);

      // Only include reassignment IDs if there are activities
      const reassignmentIds = [];
      if (Array.isArray(task.activities) && task.activities.length > 0) {
        task.activities.forEach((a) => {
          if (!a || a.action !== 'reassigned') return;
          const details = a.details;
          if (Array.isArray(details)) {
            details.forEach((d) => {
              if (!d || d.user_id == null) return;
              const num = Number(d.user_id);
              if (Number.isInteger(num) && num > 0) reassignmentIds.push(num);
            });
          } else if (details && typeof details === 'object') {
            const fromIds = Array.isArray(details.from_assigned_user_ids) ? details.from_assigned_user_ids : [];
            const toIds = Array.isArray(details.to_assigned_user_ids) ? details.to_assigned_user_ids : [];
            [...fromIds, ...toIds].forEach((idVal) => {
              const num = Number(idVal);
              if (Number.isInteger(num) && num > 0) reassignmentIds.push(num);
            });
          }
        });
      }

      // Extract all reporting manager IDs (supports multiple managers from reported_to_ids / reported_to arrays)
      const reportedIds = Array.isArray(task.reported_to_ids)
        ? task.reported_to_ids.map((idVal) => Number(idVal)).filter((n) => Number.isInteger(n) && n > 0)
        : Array.isArray(task.reported_to)
          ? task.reported_to.map((idVal) => Number(idVal)).filter((n) => Number.isInteger(n) && n > 0)
          : (task.reported_to_id ? [Number(task.reported_to_id)] : []);

      const allNeededIds = Array.from(
        new Set([
          ...idsFromAssigned,
          ...idsFromMeta,
          ...idsFromApprovers,
          ...approvalMetaIds,
          ...reassignmentIds,
          ...reportedIds,
        ]),
      ).filter((n) => n != null && Number.isInteger(n) && n > 0);

      // Always refresh user records so department changes are reflected immediately.
      if (allNeededIds.length > 0 && !usersFetchInProgress) {
        setUsersFetchInProgress(true);
        try {
          const query = allNeededIds.map((idVal) => `ids=${encodeURIComponent(idVal)}`).join('&');
          const res = await axiosInstance.get(`/users/by-ids?${query}`);
          const usersArray = Array.isArray(res.data) ? res.data : [];
          setUsersById(prev => {
            const next = { ...prev };
            usersArray.forEach(u => {
              if (u && u.id) next[Number(u.id)] = u;
            });
            return next;
          });
        } catch (err) {
          console.error('Failed to resolve users', err);
        } finally {
          setUsersFetchInProgress(false);
        }
      }
    };

    resolveUsers();
  }, [task?.id, approvalState]); // Only re-run when task ID changes or approval state is loaded

  // Lazy load approval data only when needed (with force option)
  const loadApprovalData = useCallback(async (force = false) => {
    if (!force && (approvalLoaded || approvalLoading)) return;

    setApprovalLoading(true);
    try {
      const approvalRes = await axiosInstance.get(`/tasks/${id}/approval`);
      setApprovalState(approvalRes.data?.data || null);
      setApprovalLoaded(true);
    } catch {
      setApprovalState(null);
      setApprovalLoaded(true);
    } finally {
      setApprovalLoading(false);
    }
  }, [id, approvalLoading]);

  const assignedUsers = useMemo(() => {
    if (!task || !Array.isArray(task.assigned_user_ids)) return [];
    return task.assigned_user_ids
      .map(id => usersById[Number(id)])
      .filter(Boolean);
  }, [task?.assigned_user_ids, usersById]);

  const capitalize = (s) => {
    if (!s) return '';
    return String(s).split('_').map(w => w[0] ? w[0].toUpperCase() + w.slice(1) : '').join(' ');
  };
  const formatDate = (d) => d ? new Date(d).toLocaleString() : '-';

  const parseAsLocal = (dateInput) => {
    if (!dateInput) return new Date(NaN);
    if (dateInput instanceof Date) return new Date(dateInput);

    // If it's a date string from backend (YYYY-MM-DD), parse as local midnight
    if (typeof dateInput === 'string' && dateInput.includes('-') && !dateInput.includes('T') && !dateInput.includes(':')) {
      const [year, month, day] = dateInput.split('-').map(Number);
      return new Date(year, month - 1, day);
    }
    return new Date(dateInput);
  };

  const formatDateOnly = (date) => {
    if (!date) return 'N/A';
    // Use string parsing to avoid timezone shift for "YYYY-MM-DD" dates
    const d = parseAsLocal(date);
    if (Number.isNaN(d.getTime())) return 'N/A';

    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  // "5 Oct, 1:00 AM"
  const formatDayTime = (date) => {
    if (!date) return '—';
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return '—';
    const day = d.getDate();
    const month = d.toLocaleString('en-GB', { month: 'short' });
    const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return `${day} ${month}, ${time}`;
  };

  const getInitials = (nameLabel) => {
    const parts = String(nameLabel || '').split(' ').filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  };

  const formatTaskId = (t) => {
    if (!t) return '-';
    if (t.code) return `#${t.code}`;
    const rawId = t.id != null ? String(t.id) : '';
    if (!rawId) return '-';
    if (rawId.startsWith('subtask-')) {
      const num = rawId.replace('subtask-', '');
      return `#SUB-${num.padStart(4, '0')}`;
    }
    const padded = rawId.padStart(4, '0');
    return `#ID-${padded}`;
  };

  const formatTimeShort = (totalSeconds) => {
    const seconds = Math.max(0, Math.floor(totalSeconds || 0));
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    const parts = [];
    if (h > 0) parts.push(`${h}h`);
    if (m > 0 || h > 0) parts.push(`${m}m`);
    parts.push(`${s}s`);
    return parts.join(' ');
  };

  const getDueInfo = (rawDate, statusRaw) => {
    if (!rawDate) return null;
    const dueObj = parseAsLocal(rawDate);
    if (Number.isNaN(dueObj.getTime())) return null;
    const now = new Date();
    const sLower = String(statusRaw || '').toLowerCase();
    if (['completed', 'closed', 'cancelled'].includes(sLower)) return null;

    // A task becomes overdue ONLY after 12:00 PM (noon) on the due date.
    const dueNoon = new Date(dueObj);
    dueNoon.setHours(12, 0, 0, 0);

    const startOfDueDay = new Date(dueObj);
    startOfDueDay.setHours(0, 0, 0, 0);
    const startOfNowDay = new Date(now);
    startOfNowDay.setHours(0, 0, 0, 0);

    if (now > dueNoon) {
      const diffMs = startOfNowDay.getTime() - startOfDueDay.getTime();
      const overdueDays = Math.round(diffMs / 86400000);

      if (overdueDays === 0) {
        return { label: 'Overdue today', variant: 'warning' };
      }
      return { label: `Overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}`, variant: 'danger' };
    } else {
      const diffMs = startOfDueDay.getTime() - startOfNowDay.getTime();
      const diffDays = Math.round(diffMs / 86400000);

      if (diffDays === 0) {
        return { label: 'Due today', variant: 'warning' };
      }
      return { label: `Due in ${diffDays} day${diffDays === 1 ? '' : 's'}`, variant: 'normal' };
    }
  };

  const taskRouteBase = useMemo(() => tasksBasePath(), []);

  const taskPerms = useMemo(
    () => getTaskPermissions(permissions || {}, user?.department, user?.role),
    [permissions, user?.department, user?.role],
  );

  const handleBack = useCallback(() => {
    if (isModal && onClose) {
      onClose();
      return;
    }
    if (task?.is_subtask && (task.parent_task_id || task.parent_task?.id)) {
      navigate(`/tasks/view/${task.parent_task_id || task.parent_task?.id}`);
      return;
    }
    navigate(-1);
  }, [navigate, isModal, onClose, task]);
  const getUserDisplayName = (u) => {
    if (!u) return '-';
    const full = `${u.first_name || ''} ${u.last_name || ''}`.trim();
    if (full) return full;
    if (u.email) return u.email;
    if (u.id) return `User #${u.id}`;
    return '-';
  };
  const getUserNameFromId = (idVal) => {
    const num = Number(idVal);
    if (!Number.isFinite(num) || num <= 0) return '-';
    const userObj = usersById[num];
    if (userObj) return getUserDisplayName(userObj);
    return `User #${num}`;
  };
  const getStatusBadge = (sVal) => {
    const statusStr = String(sVal || '').toLowerCase();
    const statusClassMap = {
      pending: 'status-pending',
      pending_approval: 'status-pink',
      draft: 'status-pending',
      failed: 'status-failed',
      rejected: 'status-failed',
      completed: 'status-completed',
      approved: 'status-approved',
      registered: 'status-registered',
      open: 'status-registered',
      in_progress: 'status-pending',
      cancelled: 'status-failed',
      closed: 'status-closed',
    };
    const cls = statusClassMap[statusStr] || 'status-registered';
    const normalized = statusStr ? statusStr.replace(/_/g, ' ') : 'pending';
    const label = normalized.toUpperCase();
    return <span className={`task-view-status-badge ${cls}`}>{label}</span>;
  };

  const getTaskTypeValue = (t) => {
    if (!t) return 'one_time';
    const hasRecurrence = t.recurrence_rule || t.recurrence_next_date;
    const hasProject = t.project_id || t.project_name;
    if (hasRecurrence) return 'recurring';
    if (hasProject) return 'project_linked';
    return 'one_time';
  };

  const taskTypeValueFromBackend = String(task?.task_type || '').toLowerCase();
  const inferredTaskTypeValue = getTaskTypeValue(task);
  const taskTypeValueFinal = taskTypeValueFromBackend || inferredTaskTypeValue;
  const isRecurringTask = taskTypeValueFinal === 'recurring';
  const taskTypeShortLabel =
    taskTypeValueFinal === 'recurring'
      ? 'Recurring'
      : taskTypeValueFinal === 'project_linked'
        ? 'Project-linked'
        : 'One-time';

  const isApprovalWorkflow =
    String(task?.workflow_type || '').toLowerCase() === 'approval_required';
  const statusLower = String(task?.status || '').toLowerCase();

  const approvalRequiredIds = Array.isArray(task?.approval_required_user_ids)
    ? task.approval_required_user_ids
      .map((n) => Number(n))
      .filter((n) => Number.isInteger(n) && n > 0)
    : [];

  const approvalsMetaRaw = Array.isArray(approvalState?.approvals_meta)
    ? approvalState.approvals_meta
    : [];
  const approvalsMeta = approvalsMetaRaw;

  const currentUserId = Number(user?.id) || 0;
  const isCurrentUserApprover =
    currentUserId > 0 && approvalRequiredIds.includes(currentUserId);
  const isApproverView = isApprovalWorkflow && isCurrentUserApprover;

  const approvalRows = approvalRequiredIds.map((idVal) => {
    const meta = approvalsMeta.find(
      (m) => m && Number(m.user_id) === Number(idVal),
    );
    const decisionRaw = meta?.decision || 'pending';
    let decision = String(decisionRaw || 'pending').toLowerCase();
    if (
      isApprovalWorkflow &&
      (statusLower === 'approved' || statusLower === 'closed') &&
      (!meta || decision === 'pending')
    ) {
      decision = 'approved';
    }
    let decisionLabel = 'Pending';
    if (decision === 'approved') decisionLabel = 'Approved';
    else if (decision === 'rejected') decisionLabel = 'Rejected';
    return {
      id: idVal,
      name: getUserNameFromId(idVal),
      decision,
      decisionLabel,
    };
  });

  const hasApprovalPanel =
    isApprovalWorkflow && approvalRequiredIds && approvalRequiredIds.length > 0;

  // Auto-load approval data whenever task is loaded and workflow is approval_required
  useEffect(() => {
    if (task) {
      const isApproval = String(task.workflow_type).toLowerCase() === 'approval_required';
      if (isApproval) {
        loadApprovalData(true);
      } else {
        setApprovalLoading(false);
      }
    }
  }, [task?.id]);

  const showCompletedDate =
    !!task?.completed_date &&
    ((!isApprovalWorkflow &&
      ['completed', 'closed', 'cancelled'].includes(statusLower)) ||
      (isApprovalWorkflow &&
        [
          'completed',
          'pending_approval',
          'approved',
          'rejected',
          'closed',
          'cancelled',
        ].includes(statusLower)));

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusModalAction, setStatusModalAction] = useState(null);
  const [statusActionLoading, setStatusActionLoading] = useState(false);

  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [quickActionsDropdownOpen, setQuickActionsDropdownOpen] = useState(false);
  const [quickActionOpen, setQuickActionOpen] = useState(false);
  const [quickActionKey, setQuickActionKey] = useState(null);
  const [extensionReviewLoading, setExtensionReviewLoading] = useState(false);
  const [reviewExtensionModal, setReviewExtensionModal] = useState({
    isOpen: false,
    extension: null,
    decision: 'approved',
    note: '',
  });
  const [currentUserHasActedOnApproval, setCurrentUserHasActedOnApproval] =
    useState(false);

  const isTaskOverdueAfterToday = () => {
    if (!task || !task.due_date) return false;
    const dueVal = parseAsLocal(task.due_date);
    if (Number.isNaN(dueVal.getTime())) return false;
    const now = new Date();
    const statusVal = String(task.status || '').toLowerCase();
    if (['completed', 'closed', 'cancelled'].includes(statusVal)) return false;

    // Red banner should only appear AFTER the due date (next day onwards)
    const startOfNextDay = new Date(dueVal);
    startOfNextDay.setDate(startOfNextDay.getDate() + 1);
    startOfNextDay.setHours(0, 0, 0, 0);

    return now.getTime() >= startOfNextDay.getTime();
  };

  const isTaskOverdueToday = () => {
    if (!task || !task.due_date) return false;
    const dueVal = parseAsLocal(task.due_date);
    if (Number.isNaN(dueVal.getTime())) return false;
    const now = new Date();
    const statusVal = String(task.status || '').toLowerCase();
    if (['completed', 'closed', 'cancelled'].includes(statusVal)) return false;

    // Amber warning if it's past 12 PM on the due date today.
    const dueNoon = new Date(dueVal);
    dueNoon.setHours(12, 0, 0, 0);

    const startOfDueDay = new Date(dueVal);
    startOfDueDay.setHours(0, 0, 0, 0);
    const startOfNowDay = new Date(now);
    startOfNowDay.setHours(0, 0, 0, 0);

    return (
      startOfDueDay.getTime() === startOfNowDay.getTime() &&
      now.getTime() > dueNoon.getTime()
    );
  };

  const isTaskDueTodayBeforeNoon = () => {
    if (!task || !task.due_date) return false;
    const dueVal = parseAsLocal(task.due_date);
    if (Number.isNaN(dueVal.getTime())) return false;
    const now = new Date();
    const statusVal = String(task.status || '').toLowerCase();
    if (['completed', 'closed', 'cancelled'].includes(statusVal)) return false;

    const dueNoon = new Date(dueVal);
    dueNoon.setHours(12, 0, 0, 0);

    const startOfDueDay = new Date(dueVal);
    startOfDueDay.setHours(0, 0, 0, 0);
    const startOfNowDay = new Date(now);
    startOfNowDay.setHours(0, 0, 0, 0);

    return (
      startOfDueDay.getTime() === startOfNowDay.getTime() &&
      now.getTime() <= dueNoon.getTime()
    );
  };

  const getOverdueDays = () => {
    if (!task?.due_date) return 0;
    const dueVal = parseAsLocal(task.due_date);
    if (Number.isNaN(dueVal.getTime())) return 0;
    const startOfDueDay = new Date(dueVal);
    startOfDueDay.setHours(0, 0, 0, 0);
    const startOfNowDay = new Date();
    startOfNowDay.setHours(0, 0, 0, 0);
    return Math.max(0, Math.round((startOfNowDay.getTime() - startOfDueDay.getTime()) / 86400000));
  };

  // Escalation activity (if the backend logged one) — used for the header card and the feed.
  const escalationActivity = useMemo(() => {
    if (!task || !Array.isArray(task.activities)) return null;
    const matches = task.activities.filter((a) => {
      const action = String(a?.action || '').toLowerCase();
      return action.includes('escalat') || action.includes('overdue');
    });
    if (matches.length === 0) return null;
    return matches.sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime(),
    )[0];
  }, [task?.activities]);

  const canApprove = taskPerms.canApprove === true;

  const renderRecurrenceInfo = () => {
    if (task?.task_type !== 'recurring' || !task?.recurrence_rule) return null;

    const info = task.recurrence_info;
    if (!info) return null;

    const { upcomingDates, lastDate, remainingCount } = info;
    const rule = task.recurrence_rule;

    return (
      <div className="recurrence-card-container">
        <div className="recurrence-card">
          <div className="recurrence-card-body">
            <div className="recurrence-icon-box">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                <path d="M16 16h5v5" />
              </svg>
            </div>
            <div className="recurrence-content">
              <div className="recurrence-main-info">
                <h4 className="recurrence-title-text">
                  Recurring Task <span className="recurrence-dot-separator"></span><strong>{rule}</strong>
                </h4>
                <div className="recurrence-status-row">
                  {task.recurrence_end_type === 'on_date' && (
                    <span className="recurrence-end-info">
                      Ends on <strong>{formatDateOnly(lastDate)}</strong>
                    </span>
                  )}
                  {task.recurrence_end_type === 'after_occurrences' && (
                    <span className="recurrence-end-info">
                      Ends after <strong>{task.recurrence_end_occurrences}</strong> total occurrences
                    </span>
                  )}
                  {task.recurrence_end_type === 'never' && (
                    <span className="recurrence-end-info">
                      Repeats Indefinitely
                    </span>
                  )}
                  {remainingCount !== null && (
                    <span className="recurrence-count-badge">
                      {remainingCount} Remaining
                    </span>
                  )}
                </div>
              </div>

              {upcomingDates && upcomingDates.length > 0 && (
                <div className="recurrence-upcoming">
                  <span className="upcoming-title">Upcoming Dates</span>
                  <div className="upcoming-pills">
                    {upcomingDates.map((d, i) => (
                      <span key={i} className="upcoming-pill">
                        {formatDateOnly(d)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };
  const canCreate = taskPerms.canCreate === true;
  const canUpdate = taskPerms.canUpdate === true;

  const isCurrentUserAssignee = useMemo(() => {
    if (!user || !task) return false;
    const currentUid = Number(user.id || user.user_id || 0);
    if (!currentUid) return false;

    const assignedIds = Array.isArray(task.assigned_user_ids)
      ? task.assigned_user_ids.map(Number)
      : Array.isArray(task.assigned_users)
      ? task.assigned_users.map((u) => Number(typeof u === 'object' ? u.id : u))
      : task.assigned_user_id
      ? [Number(task.assigned_user_id)]
      : task.assignee_id
      ? [Number(task.assignee_id)]
      : [];

    const metaIds = Array.isArray(task.assigned_users_meta)
      ? task.assigned_users_meta
          .map((m) => Number(m?.user_id || m?.id))
          .filter((n) => Number.isInteger(n) && n > 0)
      : [];

    const allIds = [...assignedIds, ...metaIds].filter((n) => Number.isInteger(n) && n > 0);
    return allIds.includes(currentUid);
  }, [user, task]);

  const canEditTaskByCurrentUser =
    canUpdate && !(isCurrentUserAssignee && Number(task?.created_by_id) !== Number(user?.id));
  const canView = taskPerms.canView === true;
  const canInteractWithNotes = canUpdate || canCreate || canView;
  const hasAttachmentDeletePermission = canUpdate || canCreate;

  const primaryAssigneeName =
    assignedUsers && assignedUsers.length > 0
      ? getUserDisplayName(assignedUsers[0])
      : '';

  const reminderAssigneeName = useMemo(() => {
    if (!assignedUsers || assignedUsers.length === 0) return '';
    if (assignedUsers.length === 1) {
      return getUserDisplayName(assignedUsers[0]);
    }
    if (isCurrentUserAssignee) {
      const currentAssignee = assignedUsers.find(
        (u) => u && Number(u.id) === Number(user?.id),
      );
      return getUserDisplayName(currentAssignee || assignedUsers[0]);
    }
    return getUserDisplayName(assignedUsers[0]);
  }, [assignedUsers, isCurrentUserAssignee, user?.id]);

  const isCurrentUserCreator = useMemo(() => {
    if (!user || !task) return false;
    const taskCreatorId = Number(task.created_by_id ?? task.created_by?.id ?? task.createdBy);
    const uid = Number(user.id || user.user_id);
    const isDirectCreator = taskCreatorId > 0 && taskCreatorId === uid;
    const isParentCreator = Boolean(
      task.is_subtask &&
      (task.parent_task?.created_by_id || task.parent_task?.created_by?.id) &&
      Number(task.parent_task?.created_by_id || task.parent_task?.created_by?.id) === uid,
    );
    return isDirectCreator || isParentCreator;
  }, [user, task]);

  const isSuperAdmin = useMemo(
    () => String(user?.role || '').toLowerCase() === 'super_admin',
    [user?.role],
  );

  const isAdmin = useMemo(
    () => isSuperAdmin || String(user?.role || '').toLowerCase() === 'admin',
    [isSuperAdmin, user?.role],
  );

  const canDeleteAttachment = (attachment) => {
    if (!hasAttachmentDeletePermission) return false;
    const taskCreatorId = Number(task?.created_by_id);
    const uploadedById = Number(
      attachment?.uploaded_by?.id ?? attachment?.uploaded_by_id ?? attachment?.uploaded_by,
    );
    return !(
      isCurrentUserAssignee &&
      !isCurrentUserCreator &&
      uploadedById === taskCreatorId
    );
  };

  const assignmentUsersForDisplay = assignedUsers || [];

  /**
   * Resolves reporting managers for UI display.
   * Checks runtime-hydrated `task.reported_to_users` first, then maps manager IDs
   * from `task.reported_to_ids` / `task.reported_to` using loaded `usersById`.
   * Note: `reported_to_users_meta` has been removed; display relies solely on manager IDs.
   */
  const reportingManagersForDisplay = useMemo(() => {
    if (!task) return [];
    if (Array.isArray(task.reported_to_users) && task.reported_to_users.length > 0) {
      return task.reported_to_users;
    }
    const reporterIds = Array.isArray(task.reported_to_ids) && task.reported_to_ids.length > 0
      ? task.reported_to_ids
      : Array.isArray(task.reported_to) && task.reported_to.length > 0
        ? task.reported_to
        : task.reported_to_id
          ? [task.reported_to_id]
          : [];

    if (reporterIds.length > 0) {
      return reporterIds.map((idVal) => {
        const id = Number(idVal);
        return (
          usersById[id] || {
            id,
            first_name: `User #${id}`,
            department: '',
          }
        );
      });
    }
    if (task.reported_to && typeof task.reported_to === 'object') {
      return [task.reported_to];
    }
    return [];
  }, [task, usersById]);

  const canEditMovChecklist = useMemo(() => {
    if (!task || !user) return false;

    // Check if task is in a terminal or approval state where MOV cannot be edited
    // MOV editing is blocked when task is:
    // - Completed/Closed/Cancelled/Rejected (terminal states)
    // - Pending Approval/Approved (approval workflow states, should be read-only)
    const sVal = String(task.status || '').toLowerCase();
    if (['completed', 'closed', 'cancelled', 'rejected', 'pending_approval', 'approved'].includes(sVal)) return false;

    const isTaskCreator = Number(task.created_by_id) === Number(user?.id);

    // Check if user is assignee
    const isAssignee =
      Array.isArray(task.assigned_user_ids) &&
      task.assigned_user_ids.some(id => Number(id) === Number(user?.id));
    const canInteract = taskPerms?.canView === true || isSuperAdmin;

    // Creators can see all MOVs, but can interact only when also assigned.
    if (isTaskCreator) return isAssignee && canInteract;

    // Other users can interact only with their assigned MOVs.
    return isAssignee && canInteract;
  }, [task, user, taskPerms, isSuperAdmin]);

  const canChangeStatusInline = useMemo(() => {
    if (!task || !user || !isCurrentUserAssignee) return false;
    const sVal = String(task.status || '').toLowerCase();
    return !['pending_approval', 'completed', 'closed', 'cancelled'].includes(sVal);
  }, [task, user, isCurrentUserAssignee]);

  const handleInlineStatusChange = async (nextStatus) => {
    if (!canChangeStatusInline) return;
    const normalizedNext = String(nextStatus || '').toLowerCase();
    const current = String(task?.status || '').toLowerCase();
    if (!normalizedNext || normalizedNext === current) {
      setStatusDropdownOpen(false);
      return;
    }
    setStatusActionLoading(true);
    setError('');
    try {
      const payload = { status: normalizedNext, notes: '' };
      await axiosInstance.post(`/tasks/${id}/status-transition`, payload);
      const refreshed = await axiosInstance.get(`/tasks/${id}`);
      const updatedTask = refreshed.data?.data || null;
      if (updatedTask) {
        setTask(updatedTask);
        onTaskUpdated?.(updatedTask);
      }
      toast.success('Status updated.');
    } catch (e) {
      const msg = e.response?.data?.message || 'Failed to update status.';
      setError(msg);
      toast.error(msg);
    } finally {
      setStatusActionLoading(false);
      setStatusDropdownOpen(false);
    }
  };

  const handleAttachmentChange = (e) => {
    const file = e.target.files && e.target.files[0];
    // Pre-fill the required name with the file name so uploading is one click.
    setAttachment((prev) => ({
      ...prev,
      file: file || null,
      name: prev.name || (file ? file.name : ''),
    }));
  };

  const handleAttachmentDrop = (e) => {
    e.preventDefault();
    setDropActive(false);
    if (!canInteractWithNotes || savingAttachment) return;
    const file = e.dataTransfer?.files && e.dataTransfer.files[0];
    if (!file) return;
    setAttachment((prev) => ({ ...prev, file, name: prev.name || file.name }));
  };

  const handleAttachmentNameChange = (e) => {
    setAttachment((prev) => ({ ...prev, name: e.target.value }));
  };

  const handleCommentChange = (e) => {
    const { name, value } = e.target;
    setComment((prev) => ({ ...prev, [name]: value }));
  };

  const handleMentionedUsersChange = (mentionedUserIds) => {
    setComment((prev) => ({ ...prev, mentioned_user_ids: mentionedUserIds }));
  };

  const addAttachment = async (e) => {
    e.preventDefault();
    setSavingAttachment(true);
    setError('');
    try {
      const trimmedName = String(attachment.name || '').trim();
      if (!trimmedName) {
        setSavingAttachment(false);
        setError('Attachment name is required.');
        toast.error('Attachment name is required.');
        return;
      }
      if (!attachment.file) {
        setSavingAttachment(false);
        setError('Please select a file to upload.');
        toast.error('Please select a file to upload.');
        return;
      }
      const formData = new FormData();
      formData.append('file', attachment.file);
      formData.append('description', trimmedName);
      formData.append('name', trimmedName);
      const res = await axiosInstance.post(
        `/tasks/${id}/attachments/upload`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        }
      );
      setTask((prev) => ({ ...prev, attachments: [...(prev.attachments || []), res.data.data] }));
      setAttachment({ file: null, name: '' });
      toast.success('Attachment added.');
    } catch (e2) {
      setError(e2.response?.data?.message || 'Failed to add attachment.');
      toast.error(e2.response?.data?.message || 'Failed to add attachment.');
    } finally {
      setSavingAttachment(false);
    }
  };

  const addComment = async (e) => {
    e.preventDefault();
    setSavingComment(true);
    setError('');
    try {
      const res = await axiosInstance.post(`/tasks/${id}/comments`, {
        content: comment.content,
        mentioned_user_ids: comment.mentioned_user_ids || [],
      });
      setTask((prev) => ({ ...prev, comments: [...(prev.comments || []), res.data.data] }));
      setComment({ content: '', mentioned_user_ids: [] });
      setCommentFormKey((k) => k + 1);
      toast.success('Comment added.');
    } catch (e2) {
      setError(e2.response?.data?.message || 'Failed to add comment.');
      toast.error(e2.response?.data?.message || 'Failed to add comment.');
    } finally {
      setSavingComment(false);
    }
  };

  const handleStatusActionClick = (action) => {
    setStatusModalAction(action);
    setStatusModalOpen(true);
  };

  const handleStatusUpdated = async (updated) => {
    let latestTask = updated && Array.isArray(updated.activities) ? updated : null;
    if (latestTask) {
      setTask(latestTask);
    } else {
      try {
        const res = await axiosInstance.get(`/tasks/${id}`);
        const fullTask = res.data?.data;
        if (fullTask) {
          setTask(fullTask);
          latestTask = fullTask;
        }
      } catch (e) {
        console.error('Failed to re-fetch task after status update', e);
        if (updated) {
          setTask(updated);
          latestTask = updated;
        } else {
          const action = statusModalAction;
          const nextStatus = STATUS_TRANSITION_MAP[action];
          if (nextStatus) {
            setTask((prev) => {
              const next = { ...prev, status: nextStatus };
              latestTask = next;
              return next;
            });
          }
        }
      }
    }
    if (statusModalAction === 'APPROVE' || statusModalAction === 'REJECT' || statusModalAction === 'SUBMIT_APPROVAL') {
      if (statusModalAction === 'APPROVE' || statusModalAction === 'REJECT') {
        setCurrentUserHasActedOnApproval(true);
      }
      setApprovalLoaded(false);
      await loadApprovalData(true);
    }
    if (onTaskUpdated && latestTask) {
      onTaskUpdated(latestTask);
    }
  };

  const handleQuickAction = (key) => {
    setQuickActionsDropdownOpen(false);
    if (key === 'SUBTASK') {
      setIsSubtasksModalOpen(true);
      return;
    }
    setQuickActionKey(key);
    setQuickActionOpen(true);
  };

  const handleRemoveAttachment = async (attachmentId) => {
    const targetAttachment = (task?.attachments || []).find(
      (item) => Number(item.id) === Number(attachmentId),
    );
    if (!canDeleteAttachment(targetAttachment)) return;
    if (!window.confirm('Are you sure you want to remove this attachment?')) {
      return;
    }
    setError('');
    try {
      await axiosInstance.delete(`/tasks/${id}/attachments/${attachmentId}`);
      setTask((prev) => ({
        ...prev,
        attachments: (prev.attachments || []).filter(
          (att) => att.id !== attachmentId
        ),
      }));
      toast.success('Attachment removed.');
    } catch (e2) {
      const msg =
        e2.response?.data?.message || 'Failed to remove attachment.';
      setError(msg);
      toast.error(msg);
    }
  };

  useEffect(() => {
    if (!task || !task.project_id) {
      setRelatedTasks([]);
      return;
    }
    const fetchRelated = async () => {
      setRelatedLoading(true);
      try {
        const payload = {
          pagination: {
            page: 1,
            pageSize: 5,
            sortField: 'created_at',
            sortOrder: 'DESC',
          },
          filters: {
            project_id: task.project_id,
          },
        };
        const res = await axiosInstance.post('/tasks/search', payload);
        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        const filtered = list.filter(
          (t) => t && t.id !== task.id && t.project_id === task.project_id
        );
        setRelatedTasks(filtered);
      } catch {
        setRelatedTasks([]);
      } finally {
        setRelatedLoading(false);
      }
    };
    fetchRelated();
  }, [task]);

  const dependencies = Array.isArray(task?.dependencies) ? task.dependencies : [];

  const allAttachments = useMemo(() => task?.attachments || [], [task?.attachments]);

  const initialAttachments = useMemo(() => {
    return allAttachments.filter((a) => a.is_initial === true);
  }, [allAttachments]);

  const activityAttachments = useMemo(() => {
    return allAttachments.filter((a) => a.is_initial !== true);
  }, [allAttachments]);

  const statusLabel = String(task?.status || '')
    .toUpperCase()
    .replace(/_/g, ' ');

  const inlineStatusOptions = useMemo(() => {
    const currentStatus = String(task?.status || '').toLowerCase();
    if (currentStatus === 'closed') {
      return [{ value: 'closed', label: 'Closed' }];
    }
    if (isApprovalWorkflow) {
      if (['open', 'draft', 'assigned'].includes(currentStatus)) {
        return [
          { value: 'open', label: 'Assigned' },
          { value: 'in_progress', label: 'In Progress' },
        ];
      }
      if (currentStatus === 'in_progress') {
        return [
          { value: 'in_progress', label: 'In Progress' },
          { value: 'pending_approval', label: 'Submit for Approval' },
        ];
      }
      if (currentStatus === 'approved') {
        const canComplete = isCurrentUserAssignee || String(user?.role || '').toLowerCase() === 'super_admin' || String(user?.role || '').toLowerCase() === 'admin';
        return canComplete
          ? [
              { value: 'approved', label: 'Approved' },
              { value: 'completed', label: 'Mark Completed' },
            ]
          : [{ value: 'approved', label: 'Approved' }];
      }
      if (currentStatus === 'completed') {
        const canClose = isCurrentUserCreator || String(user?.role || '').toLowerCase() === 'super_admin' || String(user?.role || '').toLowerCase() === 'admin';
        return canClose
          ? [
              { value: 'completed', label: 'Completed' },
              { value: 'closed', label: 'Close Task' },
            ]
          : [{ value: 'completed', label: 'Completed' }];
      }
      return [{ value: currentStatus, label: currentStatus }];
    } else {
      if (['open', 'draft', 'assigned'].includes(currentStatus)) {
        return [
          { value: 'open', label: 'Assigned' },
          { value: 'in_progress', label: 'In Progress' },
        ];
      }
      if (currentStatus === 'in_progress') {
        return [
          { value: 'in_progress', label: 'In Progress' },
          { value: 'completed', label: 'Mark Completed' },
        ];
      }
      if (currentStatus === 'completed') {
        const canClose = isCurrentUserCreator || String(user?.role || '').toLowerCase() === 'super_admin' || String(user?.role || '').toLowerCase() === 'admin';
        return canClose
          ? [
              { value: 'completed', label: 'Completed' },
              { value: 'closed', label: 'Close Task' },
            ]
          : [{ value: 'completed', label: 'Completed' }];
      }
      return [{ value: currentStatus, label: currentStatus }];
    }
  }, [task?.status, isApprovalWorkflow, isCurrentUserCreator, user?.role]);

  const availableQuickActions = useMemo(() => {
    if (!task || approvalLoading) return [];

    const availabilityContext = {
      permissions: taskPerms,
      userDepartment: user?.department,
      taskDepartment: task?.department,
      userRole: user?.role,
      isAssignee: isCurrentUserAssignee,
      workflowType: String(task?.workflow_type || '').toUpperCase(),
      currentStatus: String(task?.status || '').toLowerCase(),
      currentUserId: user?.id,
      createdByUserId: task?.created_by_id ?? task?.created_by?.id ?? task?.createdBy,
      reportedById: task?.reported_to_id,
      // Array of all reporting manager IDs for multi-manager action authorization
      reportedByIds: task?.reported_to_ids || task?.reported_to,
      approvalRequiredUserIds: task?.approval_required_user_ids,
      approvalsMeta: approvalState?.approvals_meta,
      currentUserHasActedOnApproval,
    };

    return QUICK_ACTIONS.filter((q) =>
      isQuickActionAvailable(q.key, availabilityContext),
    ).map((q) => q.key);
  }, [
    task,
    approvalLoading,
    taskPerms,
    user?.department,
    user?.role,
    user?.id,
    isCurrentUserAssignee,
    approvalState?.approvals_meta,
    currentUserHasActedOnApproval,
  ]);

  const pendingExtension = useMemo(() => {
    if (!task || !Array.isArray(task.due_date_extensions)) return null;
    return task.due_date_extensions.find((e) => e && e.status === 'pending') || null;
  }, [task?.due_date_extensions]);

  const canReviewExtension = useMemo(() => {
    if (!user || !task) return false;
    return isCurrentUserCreator || isAdmin;
  }, [user, task, isCurrentUserCreator, isAdmin]);

  const showPendingExtensionBanner = useMemo(() => {
    if (!pendingExtension) return false;
    // Show ONLY to the Task Creator (Assigner), Administrator, or the Assignee themselves.
    // The assignee's reporting manager and third parties MUST NOT see this.
    return isCurrentUserCreator || isAdmin || isCurrentUserAssignee;
  }, [pendingExtension, isCurrentUserCreator, isAdmin, isCurrentUserAssignee]);

  const handleOpenReviewExtensionModal = (extension, decision) => {
    setReviewExtensionModal({
      isOpen: true,
      extension: extension || pendingExtension,
      decision,
      note: '',
    });
  };

  const handleConfirmReviewExtension = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!task || !reviewExtensionModal.extension) return;

    const { extension, decision, note } = reviewExtensionModal;
    if (decision === 'rejected' && (!note || note.trim().length < 5)) {
      toast.error('A mandatory rejection reason (at least 5 characters) is required.');
      return;
    }

    setExtensionReviewLoading(true);
    try {
      await axiosInstance.post(`/tasks/${task.id}/review-extension`, {
        extension_id: extension.id,
        decision,
        note: note ? note.trim() : undefined,
      });
      toast.success(
        decision === 'approved'
          ? 'Deadline extension approved and new due date applied'
          : 'Deadline extension rejected'
      );
      setReviewExtensionModal({ isOpen: false, extension: null, decision: 'approved', note: '' });
      const refreshed = await axiosInstance.get(`/tasks/${task.id}`);
      if (refreshed.data?.data) {
        setTask(refreshed.data.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to review extension request');
    } finally {
      setExtensionReviewLoading(false);
    }
  };

  const handleReviewExtension = async (extensionId, decision) => {
    const ext = (task?.due_date_extensions || []).find((e) => e && e.id === extensionId) || pendingExtension;
    handleOpenReviewExtensionModal(ext, decision);
  };

  const dueInfo = getDueInfo(task?.due_date, task?.status);

  const reassignmentActivities = useMemo(() => {
    if (!task || !Array.isArray(task.activities)) return [];
    return [...task.activities]
      .filter((a) => a && a.action === 'reassigned')
      .sort((a, b) => {
        const ad = a.created_at ? new Date(a.created_at).getTime() : 0;
        const bd = b.created_at ? new Date(b.created_at).getTime() : 0;
        return ad - bd;
      });
  }, [task?.activities]);

  const progressActivities = useMemo(() => {
    if (!task || !Array.isArray(task.activities)) return [];

    const currentTaskProgress = Number(task.progress) || 0;

    // 1. Filter and identify progress-related activities
    const progressRelated = task.activities.filter((a) => {
      if (!a) return false;
      const actionStr = String(a.action || '').toLowerCase();
      const detailObj = a.details && typeof a.details === 'object' ? a.details : {};

      const isProgressAction =
        actionStr === 'progress_updated' ||
        actionStr === 'progress_update' ||
        actionStr === 'update_progress' ||
        actionStr.includes('progress');

      const hasProgressValue = detailObj && detailObj.progress != null;
      const notesMatch = typeof detailObj.notes === 'string' &&
        detailObj.notes.toLowerCase().includes('checklist items completed');

      return isProgressAction || hasProgressValue || notesMatch;
    });

    // 2. Apply business rules:
    const uniqueProgressMap = new Map();
    const resets = [];

    progressRelated.forEach((a) => {
      const detailObj = a.details || {};
      const progValue = Number(detailObj.progress);
      const isReset = String(detailObj.notes || '').toLowerCase().includes('reset');

      if (isReset) {
        resets.push(a);
        return;
      }

      // Rule: Hide entries higher than current progress
      if (progValue > currentTaskProgress) return;

      // Rule: Keep only the latest entry for this progress level
      const existing = uniqueProgressMap.get(progValue);
      if (!existing || (Number(a.id) > Number(existing.id))) {
        uniqueProgressMap.set(progValue, a);
      }
    });

    const listToReturn = [...Array.from(uniqueProgressMap.values()), ...resets];

    // 3. Sort by ID descending (latest first)
    return listToReturn.sort((a, b) => {
      const aid = Number(a.id) || 0;
      const bid = Number(b.id) || 0;
      return bid - aid;
    });
  }, [task?.activities, task?.progress]);

  useEffect(() => {
    if (
      !task ||
      !user ||
      !Array.isArray(approvalState?.approvals_meta)
    ) {
      setCurrentUserHasActedOnApproval(false);
      return;
    }
    const myMeta = approvalState.approvals_meta.find(
      (m) => m && Number(m.user_id) === Number(user.id),
    );
    const decision = myMeta
      ? String(myMeta.decision || 'pending').toLowerCase()
      : 'pending';
    setCurrentUserHasActedOnApproval(
      decision === 'approved' || decision === 'rejected',
    );
  }, [task, user?.id, approvalState]);

  useEffect(() => {
    if (progressActivities.length > 0) {
      setShowProgressHistory(true);
    }
  }, [progressActivities.length]);

  useEffect(() => {
    if (!task?.id) {
      setTotalTimeSeconds(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await axiosInstance.get(`/tasks/${task.id}/work-history`);
        if (!cancelled) {
          setTotalTimeSeconds(Number(res.data?.data?.total_seconds) || 0);
        }
      } catch {
        if (!cancelled) setTotalTimeSeconds(0);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [task?.id]);

  const primaryAssigneeChip = useMemo(() => {
    if (!assignedUsers?.length) return null;
    const u = assignedUsers[0];
    const meta = assignedUsersMeta.find((m) => m?.user_id === u.id);
    const deptLabel = meta?.department
      ? meta.department
          .split('_')
          .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
          .join(' ')
      : '';
    const nameLabel = getUserDisplayName(u);
    const parts = nameLabel.split(' ').filter(Boolean);
    const initials =
      parts.length === 0
        ? '?'
        : parts.length === 1
          ? parts[0][0].toUpperCase()
          : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    return {
      label: deptLabel ? `${nameLabel} — ${deptLabel}` : nameLabel,
      initials,
    };
  }, [assignedUsers, assignedUsersMeta]);

  // Merged feed for the Activity section: comments + "created" + "overdue escalated"
  const feedItems = useMemo(() => {
    if (!task) return [];
    const items = [];

    (task.comments || []).forEach((c) => {
      const hasAuthor = !!c.author;
      items.push({
        key: `comment-${c.id}`,
        kind: hasAuthor ? 'comment' : 'system',
        date: c.created_at,
        author: hasAuthor ? getUserDisplayName(c.author) : 'System',
        text: c.content,
      });
    });

    if (isTaskOverdueAfterToday()) {
      const detailsObj =
        escalationActivity?.details && typeof escalationActivity.details === 'object'
          ? escalationActivity.details
          : {};
      const sub =
        (typeof detailsObj.notes === 'string' && detailsObj.notes) ||
        (typeof detailsObj.message === 'string' && detailsObj.message) ||
        '';
      items.push({
        key: 'overdue',
        kind: 'overdue',
        date: escalationActivity?.created_at || task.due_date,
        title: escalationActivity ? 'Overdue escalated' : 'Marked overdue',
        sub,
      });
    }

    items.push({
      key: 'created',
      kind: 'created',
      date: task.created_at,
      author: getUserDisplayName(task.created_by),
      assignees: (assignedUsers || []).map((u) => getUserDisplayName(u)).join(', '),
    });

    return items.sort(
      (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime(),
    );
  }, [task, assignedUsers, escalationActivity]);

  const blockedReason = useMemo(() => {
    if (task?.blocked_reason) return task.blocked_reason;
    if (task?.reason && statusLower === 'blocked') return task.reason;
    if (Array.isArray(task?.activities)) {
      const act = [...task.activities].reverse().find((a) => {
        const toSt = String(
          a.details?.to_status ||
          a.metadata?.to_status ||
          a.to_status ||
          a.details?.status ||
          a.metadata?.status ||
          ''
        ).toLowerCase();
        const actType = String(a.activity_type || a.action || a.event || '').toLowerCase();
        return (toSt === 'blocked' || actType.includes('block')) &&
          (a.details?.reason || a.details?.notes || a.metadata?.reason || a.metadata?.notes);
      });
      if (act) {
        return act.details?.reason || act.details?.notes || act.metadata?.reason || act.metadata?.notes;
      }
    }
    return null;
  }, [task, statusLower]);

  const backDeptForLoading = user?.department || (task && task.department);

  if (!task && !loading) {
    const notFoundContent = (
      <div className={isModal ? 'task-view-wrapper' : 'view-wrapper task-view-wrapper'}>
        {isModal ? (
          <div className="task-view-modal-header">
            <h2 className="task-view-modal-header-title">View Task</h2>
            <button type="button" className="task-view-modal-close" onClick={handleBack} aria-label="Close">
              ×
            </button>
          </div>
        ) : (
          <PageHeader
            title="View Task"
            showBackButton={true}
            onBackClick={handleBack}
          />
        )}
        <div className="view-content">
          <div className="status-message status-message--error">{error || 'Task not found'}</div>
        </div>
      </div>
    );
    return (
      <>
        {!isModal && <Navbar />}
        {notFoundContent}
      </>
    );
  }

  if (loading && !task) {
    return <Loader loading={loading} />;
  }

  const { baseDescription, movItems: movFromDescription } = splitDescriptionAndMov(
    task?.description || '',
  );
  const rawDescription = String(baseDescription || '').trim();
  const movLinesFromField = Array.isArray(task?.mov_items)
    ? task.mov_items
      .map((t) => String(t || '').trim())
      .filter((t) => t.length > 0)
    : [];
  const movLines =
    movLinesFromField.length > 0
      ? movLinesFromField
      : movFromDescription && movFromDescription.length > 0
        ? movFromDescription
        : [];
  const movChecklistLines = movLines.map((text, index) => {
    const movIndex = Array.isArray(task?.mov_item_indices)
      ? task.mov_item_indices[index]
      : index;
    return {
    text,
    mov_index: movIndex,
    assigned_user_id:
      Array.isArray(task?.mov_assignments)
        ? task.mov_assignments.find((item) => Number(item.mov_index) === Number(movIndex))?.user_id ?? null
        : null,
    };
  });
  const hasMovItems = movLines.length > 0 || Number(task?.mov_item_count) > 0;
  const shouldTruncateDescription = rawDescription.length > DESCRIPTION_LIMIT;

  // ---- Derived values for the new layout ----
  const stepDefinitions = isApprovalWorkflow ? APPROVAL_STEP_DEFS : STANDARD_STEP_DEFS;
  const stepIdx = getStepIndex(statusLower, isApprovalWorkflow, task);
  const showExtraStatusChip = ['pending_approval', 'approved', 'rejected', 'cancelled'].includes(statusLower);
  const showStartWork = canChangeStatusInline && stepIdx === 0;
  const canRequestNewDate = availableQuickActions.includes('CHANGE_DUE_DATE');
  const moreQuickActions = availableQuickActions.filter((k) => k !== 'CHANGE_DUE_DATE');

  const overdueAfterToday = isTaskOverdueAfterToday();
  const overdueToday = isTaskOverdueToday();
  const dueTodayBeforeNoon = isTaskDueTodayBeforeNoon();
  const overdueDays = getOverdueDays();
  const reminderHint = isCurrentUserAssignee
    ? 'Please review and complete it as soon as possible.'
    : 'Please follow up with the assignee.';

  const movTotal = movChecklistLines.length;
  const movDone = Math.min(
    movTotal,
    Math.round(((Number(task.progress) || 0) / 100) * movTotal),
  );

  const attachmentCount = allAttachments.length;
  const activityCount = (task.activities || []).length + (task.comments || []).length;
  const myDisplayName = getUserDisplayName(user);

  const showChecklist = activeTab === 'overview' || activeTab === 'checklist';
  const showFiles = activeTab === 'overview' || activeTab === 'files';
  const showActivity = activeTab === 'overview' || activeTab === 'activity';
  const showExtras = activeTab === 'overview';

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'checklist', label: `Checklist ${movDone}/${movTotal}` },
    { key: 'files', label: `Files ${attachmentCount}` },
    { key: 'activity', label: `Activity ${activityCount}` },
    {
      key: 'subtasks',
      label: subtasksTotal > 0 ? `Subtasks ${subtasksCompleted}/${subtasksTotal}` : 'Subtasks',
    },
  ];

  const renderFileRow = (a, isInitial) => {
    const rawType = a.file_type || '';
    const shortType = rawType.includes('/') ? rawType.split('/')[1] : rawType;
    const shortUpper = shortType ? shortType.toUpperCase().slice(0, 4) : 'FILE';
    const displayName = a.description || a.file_name;
    return (
      <li key={a.id} className="tv2-file">
        <div className="tv2-file-main">
          <div className="tv2-file-icon">{shortUpper}</div>
          <div className="tv2-file-text">
            <div className="tv2-file-name">{displayName}</div>
            <div className="tv2-file-meta">
              {isInitial ? 'Initial attachment' : 'Activity attachment'}
              {a.description && a.file_name && a.description !== a.file_name
                ? ` · ${a.file_name}`
                : ''}
            </div>
          </div>
        </div>
        <div className="tv2-file-actions">
          <a
            href={getAttachmentHref(a.file_url)}
            target="_blank"
            rel="noreferrer"
            className="tv2-file-view"
          >
            View
          </a>
          {canDeleteAttachment(a) && (
            <button
              type="button"
              className="tv2-file-remove"
              onClick={() => handleRemoveAttachment(a.id)}
              aria-label="Remove attachment"
            >
              ×
            </button>
          )}
        </div>
      </li>
    );
  };

  const formatDept = (dept) => {
    if (!dept) return '';
    return String(dept)
      .split('_')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' ');
  };

  return (
    <>
      {!isModal && <Navbar />}
      <Loader loading={loading} />
      <div className={isModal ? 'task-view-wrapper' : 'view-wrapper task-view-wrapper'}>
        {!loading && task && (
          <div className="view-content2">
            {error && <div className="status-message status-message--error">{error}</div>}

            <div className="tv2">
              {/* ============================== HEADER ============================== */}
              <header className="tv2-header">
                <div className="tv2-crumb">
                  <button type="button" onClick={handleBack}>
                    <FiArrowLeft aria-hidden="true" /> Back
                  </button>
                  {task.is_subtask && task.parent_task && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#94a3b8', fontSize: '13px' }}>
                      <span>/</span>
                      <button
                        type="button"
                        onClick={() => navigate(`/tasks/view/${task.parent_task_id || task.parent_task.id}`)}
                        style={{ background: 'none', border: 'none', color: '#60a5fa', cursor: 'pointer', padding: 0, fontSize: '13px', textDecoration: 'underline' }}
                        title={`Go to root task #${task.parent_task.id}`}
                      >
                        Parent Task #{task.parent_task.id}
                      </button>
                      {task.parent_subtask && (
                        <>
                          <span>&gt;</span>
                          <button
                            type="button"
                            onClick={() => navigate(`/tasks/view/subtask-${task.parent_subtask.id}`)}
                            style={{ background: 'none', border: 'none', color: '#93c5fd', cursor: 'pointer', padding: 0, fontSize: '13px', textDecoration: 'underline' }}
                            title={`Go to parent subtask #${task.parent_subtask.id}`}
                          >
                            Subtask #{task.parent_subtask.id}
                          </button>
                        </>
                      )}
                      <span>/</span>
                    </span>
                  )}
                  <strong>{formatTaskId(task).replace(/^#/, '')}</strong>
                </div>

                {task.is_subtask && task.parent_task && (
                  <div
                    style={{
                      background: 'rgba(59, 130, 246, 0.15)',
                      border: '1px solid rgba(59, 130, 246, 0.3)',
                      borderRadius: '8px',
                      padding: '8px 14px',
                      marginTop: '10px',
                      marginBottom: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '13px' }}>
                      <span style={{ color: '#93c5fd', fontWeight: 600 }}>Hierarchy:</span>
                      <button
                        type="button"
                        onClick={() => navigate(`/tasks/view/${task.parent_task_id || task.parent_task.id}`)}
                        style={{
                          background: 'rgba(59, 130, 246, 0.3)',
                          color: '#ffffff',
                          border: '1px solid rgba(147, 197, 253, 0.4)',
                          borderRadius: '4px',
                          padding: '2px 8px',
                          fontSize: '12px',
                          cursor: 'pointer',
                          fontWeight: 500,
                        }}
                      >
                        Root Task #{task.parent_task.id}: {task.parent_task.title}
                      </button>
                      {task.parent_subtask && (
                        <>
                          <span style={{ color: '#94a3b8' }}>&gt;</span>
                          <button
                            type="button"
                            onClick={() => navigate(`/tasks/view/subtask-${task.parent_subtask.id}`)}
                            style={{
                              background: 'rgba(99, 102, 241, 0.3)',
                              color: '#ffffff',
                              border: '1px solid rgba(165, 180, 252, 0.4)',
                              borderRadius: '4px',
                              padding: '2px 8px',
                              fontSize: '12px',
                              cursor: 'pointer',
                              fontWeight: 500,
                            }}
                          >
                            Parent Subtask #{task.parent_subtask.id}: {task.parent_subtask.title}
                          </button>
                        </>
                      )}
                      <span style={{ color: '#94a3b8' }}>&gt;</span>
                      <span style={{ color: '#ffffff', fontWeight: 600 }}>
                        Current Subtask #{task.raw_subtask_id || task.id}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/tasks/view/${task.parent_task_id || task.parent_task.id}`)}
                      style={{
                        background: 'rgba(255, 255, 255, 0.12)',
                        border: '1px solid rgba(255, 255, 255, 0.25)',
                        borderRadius: '6px',
                        padding: '4px 10px',
                        fontSize: '12px',
                        color: '#ffffff',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <FiExternalLink aria-hidden /> Open Root Task
                    </button>
                  </div>
                )}

                <div className="tv2-header-main">
                  <div className="tv2-header-title">
                    <h1 className="tv2-title">{task.title || 'Task Title'}</h1>
                    <div className="tv2-chips">
                      {task.is_subtask && (
                        <span className="tv2-chip" style={{ background: '#2563eb', color: '#ffffff', fontWeight: 600 }}>
                          Subtask (Level {task.depth ? task.depth + 1 : 2})
                        </span>
                      )}
                      <span className={`tv2-chip tv2-chip--status tv2-chip--status-${statusLower}`}>
                        {statusLower === 'blocked'
                          ? '🚫 Blocked'
                          : ['paused', 'on_hold', 'hold'].includes(statusLower)
                          ? '⏸ Paused'
                          : statusLower === 'rejected'
                          ? '✕ Rejected'
                          : statusLower === 'cancelled'
                          ? '⊘ Cancelled'
                          : statusLower === 'pending_approval'
                          ? '⏳ Pending Approval'
                          : statusLower === 'approved'
                          ? '✓ Approved'
                          : statusLower === 'completed'
                          ? '✓ Completed'
                          : statusLower === 'closed'
                          ? '✓ Closed'
                          : statusLower === 'in_progress'
                          ? '● In Progress'
                          : '● Assigned'}
                      </span>
                      <span className={`tv2-chip tv2-chip--priority-${String(task.priority || 'medium').toLowerCase()}`}>
                        {capitalize(task.priority || 'medium')} priority
                      </span>
                      {task.department && (
                        <span className="tv2-chip">{capitalize(task.department)} Department</span>
                      )}
                      <span className="tv2-chip">{taskTypeShortLabel}</span>
                      <span className="tv2-chip">
                        {capitalize(task.workflow_type || 'standard')} workflow
                      </span>
                    </div>
                  </div>

                  {overdueAfterToday ? (
                    <div className="tv2-alert" role="status">
                      <div className="tv2-alert-big">{overdueDays}</div>
                      <div className="tv2-alert-text">
                        <span className="tv2-alert-label">
                          {overdueDays === 1 ? 'day overdue' : 'days overdue'}
                        </span>
                        <span className="tv2-alert-sub">
                          Due {formatDateOnly(task.due_date)}
                          {escalationActivity?.created_at
                            ? ` · escalated ${new Date(escalationActivity.created_at).getDate()} ${new Date(escalationActivity.created_at).toLocaleString('en-GB', { month: 'short' })}`
                            : ''}
                        </span>
                      </div>
                    </div>
                  ) : overdueToday ? (
                    <div className="tv2-alert tv2-alert--warning" role="status">
                      <div className="tv2-alert-big"><FaExclamationTriangle aria-hidden="true" /></div>
                      <div className="tv2-alert-text">
                        <span className="tv2-alert-label">Overdue today</span>
                        <span className="tv2-alert-sub">
                          This task became overdue at 12:00 PM. {reminderHint}
                        </span>
                      </div>
                    </div>
                  ) : dueTodayBeforeNoon ? (
                    <div className="tv2-alert tv2-alert--warning" role="status">
                      <div className="tv2-alert-big"><FaExclamationTriangle aria-hidden="true" /></div>
                      <div className="tv2-alert-text">
                        <span className="tv2-alert-label">Due today</span>
                        <span className="tv2-alert-sub">{reminderHint}</span>
                      </div>
                    </div>
                  ) : null}

                  {statusLower === 'in_progress' && Array.isArray(approvalState?.rejected_note) && approvalState.rejected_note.length > 0 && (
                    <div className="tv2-alert tv2-alert--warning" role="status" style={{ borderLeft: '4px solid #e11d48', background: '#fff1f2', color: '#9f1239' }}>
                      <div className="tv2-alert-big"><FaExclamationTriangle aria-hidden="true" /></div>
                      <div className="tv2-alert-text">
                        <span className="tv2-alert-label">Deliverables Rejected / Revisions Requested</span>
                        <span className="tv2-alert-sub">
                          {approvalState.rejected_note[approvalState.rejected_note.length - 1]?.note || approvalState.rejected_note[approvalState.rejected_note.length - 1]?.reason}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="tv2-header-bar">
                  {statusLower === 'blocked' && (
                    <div
                      className="tv2-alert tv2-alert--danger"
                      role="alert"
                      style={{
                        marginBottom: '12px',
                        borderLeft: '4px solid #ea580c',
                        background: '#fff7ed',
                        color: '#9a3412',
                      }}
                    >
                      <div className="tv2-alert-big" style={{ color: '#ea580c' }}>
                        <FaExclamationTriangle aria-hidden="true" />
                      </div>
                      <div className="tv2-alert-text">
                        <span className="tv2-alert-label" style={{ color: '#9a3412', fontWeight: 700 }}>
                          {isCurrentUserCreator && !isCurrentUserAssignee
                            ? `Task Blocked by ${primaryAssigneeName || 'Assignee'}`
                            : 'Task is Blocked'}
                        </span>
                        <span className="tv2-alert-sub" style={{ color: '#c2410c', marginTop: '2px', display: 'block' }}>
                          {isCurrentUserCreator && !isCurrentUserAssignee ? (
                            <>
                              <span>
                                {primaryAssigneeName
                                  ? `${primaryAssigneeName} has marked this task as blocked.`
                                  : 'The assignee has marked this task as blocked.'}
                              </span>
                              {blockedReason && (
                                <span style={{ display: 'block', marginTop: '3px' }}>
                                  <strong>Reason:</strong> {blockedReason}
                                </span>
                              )}
                              <span style={{ display: 'block', marginTop: '3px', fontSize: '11px', opacity: 0.9 }}>
                                Please coordinate with the assignee or provide required assistance so work can resume.
                              </span>
                            </>
                          ) : isCurrentUserAssignee ? (
                            <>
                              <span>
                                Work on this task is currently blocked.
                              </span>
                              {blockedReason && (
                                <span style={{ display: 'block', marginTop: '3px' }}>
                                  <strong>Reason:</strong> {blockedReason}
                                </span>
                              )}
                              <span style={{ display: 'block', marginTop: '3px' }}>
                                Click <strong>"Unblock Task (In Progress)"</strong> below when you are ready to resume work.
                              </span>
                            </>
                          ) : (
                            <>
                              <span>
                                {primaryAssigneeName
                                  ? `${primaryAssigneeName} has marked this task as blocked.`
                                  : 'This task is currently marked as blocked by the assignee.'}
                              </span>
                              {blockedReason && (
                                <span style={{ display: 'block', marginTop: '3px' }}>
                                  <strong>Reason:</strong> {blockedReason}
                                </span>
                              )}
                              <span style={{ display: 'block', marginTop: '3px', fontSize: '11px', opacity: 0.9 }}>
                                {isSuperAdmin
                                  ? 'Click "Unblock Task (In Progress)" below or coordinate with the assignee to resume work.'
                                  : 'Work on this task is paused until the blocker is resolved.'}
                              </span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  )}

                  {['paused', 'on_hold', 'hold'].includes(statusLower) && (
                    <div
                      className="tv2-alert tv2-alert--warning"
                      role="alert"
                      style={{
                        marginBottom: '12px',
                        borderLeft: '4px solid #d97706',
                        background: '#fefce8',
                        color: '#854d0e',
                      }}
                    >
                      <div className="tv2-alert-big" style={{ color: '#ca8a04' }}>
                        <FaExclamationTriangle aria-hidden="true" />
                      </div>
                      <div className="tv2-alert-text">
                        <span className="tv2-alert-label" style={{ color: '#854d0e', fontWeight: 700 }}>
                          {isCurrentUserCreator && !isCurrentUserAssignee
                            ? `Task Paused by ${primaryAssigneeName || 'Assignee'}`
                            : 'Task is Paused'}
                        </span>
                        <span className="tv2-alert-sub" style={{ color: '#a16207', marginTop: '2px', display: 'block' }}>
                          {isCurrentUserCreator && !isCurrentUserAssignee ? (
                            <>
                              <span>
                                {primaryAssigneeName
                                  ? `${primaryAssigneeName} has paused work on this task.`
                                  : 'The assignee has paused work on this task.'}
                              </span>
                              {task.reason && (
                                <span style={{ display: 'block', marginTop: '3px' }}>
                                  <strong>Reason:</strong> {task.reason}
                                </span>
                              )}
                              <span style={{ display: 'block', marginTop: '3px', fontSize: '11px', opacity: 0.9 }}>
                                Work will resume once the assignee continues progress.
                              </span>
                            </>
                          ) : isCurrentUserAssignee ? (
                            <>
                              <span>Work on this task is paused.</span>
                              {task.reason && (
                                <span style={{ display: 'block', marginTop: '3px' }}>
                                  <strong>Reason:</strong> {task.reason}
                                </span>
                              )}
                              <span style={{ display: 'block', marginTop: '3px' }}>
                                Click <strong>"Resume Work (In Progress)"</strong> when ready to proceed.
                              </span>
                            </>
                          ) : (
                            <>
                              <span>Work on this task is paused.</span>
                              {task.reason && (
                                <span style={{ display: 'block', marginTop: '3px' }}>
                                  <strong>Reason:</strong> {task.reason}
                                </span>
                              )}
                              <span style={{ display: 'block', marginTop: '3px', fontSize: '11px', opacity: 0.9 }}>
                                Work will resume once progress continues.
                              </span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  )}

                  {statusLower === 'rejected' && (
                    <div
                      className="tv2-alert tv2-alert--danger"
                      role="alert"
                      style={{
                        marginBottom: '12px',
                        borderLeft: '4px solid #dc2626',
                        background: '#fef2f2',
                        color: '#991b1b',
                      }}
                    >
                      <div className="tv2-alert-big" style={{ color: '#dc2626' }}>
                        <FaExclamationTriangle aria-hidden="true" />
                      </div>
                      <div className="tv2-alert-text">
                        <span className="tv2-alert-label" style={{ color: '#991b1b', fontWeight: 700 }}>Deliverables Rejected</span>
                        <span className="tv2-alert-sub" style={{ color: '#b91c1c', marginTop: '2px', display: 'block' }}>
                          {task.reject_reason ||
                            task.reason ||
                            (Array.isArray(approvalState?.rejected_note) &&
                              approvalState.rejected_note[approvalState.rejected_note.length - 1]?.note) ||
                            'Task deliverables were rejected and require revisions before proceeding.'}
                        </span>
                      </div>
                    </div>
                  )}

                  {statusLower === 'cancelled' && (
                    <div
                      className="tv2-alert"
                      role="alert"
                      style={{
                        marginBottom: '12px',
                        borderLeft: '4px solid #64748b',
                        background: '#f8fafc',
                        color: '#334155',
                      }}
                    >
                      <div className="tv2-alert-big" style={{ color: '#64748b' }}>
                        <FaExclamationTriangle aria-hidden="true" />
                      </div>
                      <div className="tv2-alert-text">
                        <span className="tv2-alert-label" style={{ color: '#334155', fontWeight: 700 }}>Task Cancelled</span>
                        <span className="tv2-alert-sub" style={{ color: '#64748b', marginTop: '2px', display: 'block' }}>
                          {task.cancellation_reason ||
                            task.reason ||
                            'This task has been cancelled and is no longer active.'}
                        </span>
                      </div>
                    </div>
                  )}

                  <ol className="tv2-stepper" aria-label="Task workflow progress">
                    {stepDefinitions.map((step, idx) => {
                      const stepState = getDynamicStepState(step, idx, stepIdx, statusLower);
                      const { isActive, label, modifierClass, icon } = stepState;
                      const clickable =
                        canChangeStatusInline &&
                        !isActive &&
                        inlineStatusOptions.some((o) => o.value === step.key);
                      return (
                        <li
                          key={step.key}
                          className={`tv2-step ${modifierClass}`.trim()}
                        >
                          <button
                            type="button"
                            className="tv2-step-btn"
                            data-clickable={clickable ? 'true' : 'false'}
                            disabled={!clickable || statusActionLoading}
                            aria-current={isActive ? 'step' : undefined}
                            title={stepState.originalStepLabel ? `Workflow: ${stepState.originalStepLabel} · Current Status: ${label}` : undefined}
                            onClick={() => clickable && handleInlineStatusChange(step.key)}
                          >
                            <span className="tv2-step-num">{idx + 1}</span>
                            {icon && <span className="tv2-step-icon" aria-hidden="true">{icon}</span>}
                            <span className="tv2-step-label">{label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>

                  <div className="tv2-actions">
                    <TaskActionBar
                      taskId={task.id}
                      currentStatus={task.status}
                      permissions={taskPerms}
                      userDepartment={user?.department}
                      taskDepartment={task.department}
                      workflowType={task.workflow_type}
                      userRole={user?.role}
                      isAssignee={isCurrentUserAssignee}
                      currentUserId={user?.id}
                      createdByUserId={task?.created_by_id ?? task?.created_by?.id ?? task?.createdBy}
                      reportedById={task.reported_to_id}
                      reportedByIds={
                        // Pass array of all reporting manager IDs for multi-manager action controls
                        task.reported_to_ids || task.reported_to
                      }
                      approvalRequiredUserIds={task.approval_required_user_ids}
                      approvalsMeta={approvalState?.approvals_meta}
                      currentUserHasActedOnApproval={currentUserHasActedOnApproval}
                      approvalLoading={approvalLoading}
                      onStatusAction={handleStatusActionClick}
                      onQuickAction={handleQuickAction}
                      hasIncompleteSubtasks={subtasksTotal > 0 && subtasksCompleted < subtasksTotal}
                      incompleteSubtasksCount={subtasksTotal - subtasksCompleted}
                      disabled={statusActionLoading}
                      align="top"
                      hideQuickActions
                    />
                    {isModal && (
                      <button type="button" className="tv2-icon-btn" onClick={handleBack} aria-label="Close">
                        <FiX />
                      </button>
                    )}
                  </div>
                </div>
              </header>

              {/* ================================ TABS BAR ================================ */}
              <div className="tv2-tabs-bar">
                <nav className="tv2-tabs" role="tablist" aria-label="Task sections">
                  {tabs.map((t) => {
                    const isSelected = activeTab === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        className={`tv2-tab${isSelected ? ' tv2-tab--active' : ''}`}
                        onClick={() => {
                          setActiveTab(t.key);
                        }}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </nav>

                <div className="tv2-tabs-actions">
                  <TaskActionBar
                    taskId={task.id}
                    currentStatus={task.status}
                    permissions={taskPerms}
                    userDepartment={user?.department}
                    taskDepartment={task.department}
                    workflowType={task.workflow_type}
                    userRole={user?.role}
                    isAssignee={isCurrentUserAssignee}
                    currentUserId={user?.id}
                    createdByUserId={task?.created_by_id ?? task?.created_by?.id ?? task?.createdBy}
                    reportedById={task.reported_to_id}
                    reportedByIds={
                      task.reported_to_ids || task.reported_to
                    }
                    approvalRequiredUserIds={task.approval_required_user_ids}
                    approvalsMeta={approvalState?.approvals_meta}
                    currentUserHasActedOnApproval={currentUserHasActedOnApproval}
                    approvalLoading={approvalLoading}
                    onQuickAction={handleQuickAction}
                    disabled={statusActionLoading}
                    onlyQuickActions
                  />
                </div>
              </div>

              {/* ================================ BODY ================================ */}
              <div className="tv2-body">
                <div className="tv2-main">
                  {/* ---- Pending Extension Request Banner ---- */}
                  {showPendingExtensionBanner && (
                    <div
                      style={{
                        marginBottom: '20px',
                        padding: '16px 20px',
                        background: '#fffbeb',
                        border: '1px solid #fde68a',
                        borderRadius: '10px',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '12px',
                          marginBottom: '8px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '18px' }}>⏳</span>
                          <strong style={{ color: '#92400e', fontSize: '15px' }}>
                            Deadline Extension Requested
                          </strong>
                        </div>
                        <span
                          style={{
                            fontSize: '12px',
                            color: '#b45309',
                            background: '#fef3c7',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontWeight: 600,
                          }}
                        >
                          Pending Review
                        </span>
                      </div>

                      <p style={{ margin: '4px 0 10px 0', fontSize: '13px', color: '#78350f' }}>
                        <strong>
                          {pendingExtension.requested_by
                            ? getUserDisplayName(pendingExtension.requested_by)
                            : 'Assignee'}
                        </strong>{' '}
                        has requested to extend the task deadline from{' '}
                        <strong style={{ textDecoration: 'line-through' }}>
                          {formatDateOnly(pendingExtension.current_due_date || task.due_date)}
                        </strong>{' '}
                        to{' '}
                        <strong style={{ color: '#b45309', fontSize: '14px' }}>
                          {formatDateOnly(pendingExtension.proposed_due_date)}
                        </strong>
                        .
                      </p>

                      <div
                        style={{
                          background: '#ffffff',
                          border: '1px solid #fef3c7',
                          padding: '10px 14px',
                          borderRadius: '6px',
                          fontSize: '13px',
                          color: '#451a03',
                          marginBottom: canReviewExtension ? '14px' : '0',
                        }}
                      >
                        <strong>Reason for Extension:</strong> {pendingExtension.reason}
                      </div>

                      {!canReviewExtension && isCurrentUserAssignee && (
                        <div style={{ fontSize: '13px', color: '#b45309', fontWeight: 500, background: '#fef3c7', padding: '8px 12px', borderRadius: '6px' }}>
                          ⏳ Your extension request has been submitted and is currently awaiting review by the Task Creator.
                        </div>
                      )}

                      {canReviewExtension && (
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                          <button
                            type="button"
                            disabled={extensionReviewLoading}
                            style={{
                              backgroundColor: '#16a34a',
                              color: '#ffffff',
                              border: 'none',
                              padding: '8px 18px',
                              borderRadius: '6px',
                              fontWeight: 600,
                              cursor: extensionReviewLoading ? 'not-allowed' : 'pointer',
                              fontSize: '13px',
                            }}
                            onClick={() => handleOpenReviewExtensionModal(pendingExtension, 'approved')}
                          >
                            Approve Extension
                          </button>
                          <button
                            type="button"
                            disabled={extensionReviewLoading}
                            style={{
                              backgroundColor: '#dc2626',
                              color: '#ffffff',
                              border: 'none',
                              padding: '8px 18px',
                              borderRadius: '6px',
                              fontWeight: 600,
                              cursor: extensionReviewLoading ? 'not-allowed' : 'pointer',
                              fontSize: '13px',
                            }}
                            onClick={() => handleOpenReviewExtensionModal(pendingExtension, 'rejected')}
                          >
                            Reject Extension
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ---- Brief ---- */}
                  {activeTab === 'overview' && (
                    <section>
                      <span className="tv2-label">Brief</span>
                      <p className="tv2-brief">
                        {rawDescription ? (
                          shouldTruncateDescription && !showFullDescription ? (
                            <>
                              {rawDescription.slice(0, DESCRIPTION_LIMIT).trimEnd()}…{' '}
                              <button
                                type="button"
                                className="tv2-link-btn"
                                onClick={() => setShowFullDescription(true)}
                              >
                                Show more
                              </button>
                            </>
                          ) : (
                            <>
                              {rawDescription}
                              {shouldTruncateDescription && (
                                <>
                                  {' '}
                                  <button
                                    type="button"
                                    className="tv2-link-btn"
                                    onClick={() => setShowFullDescription(false)}
                                  >
                                    Show less
                                  </button>
                                </>
                              )}
                            </>
                          )
                        ) : (
                          '—'
                        )}
                      </p>
                    </section>
                  )}

                  {/* ---- Done when (existing ProgressUpdate / MOV checklist) ---- */}
                  {showChecklist && (
                    <section className="tv2-done">
                      <div className="tv2-done-head">
                        <h3 className="tv2-done-title">
                          {isApproverView ? 'Progress & verification' : 'Done when…'}
                        </h3>
                        <span className="tv2-done-count">
                          {movDone} / {movTotal}
                        </span>
                      </div>
                      {movChecklistLines.length > 0 ? (
                        <ProgressUpdate
                          taskId={task.id}
                          currentProgress={task.progress || 0}
                          lastProgressNotes={task.last_progress_notes}
                          movLines={movChecklistLines}
                          assignedUsers={assignedUsers}
                          isTaskCreator={isCurrentUserCreator}
                          canEdit={canEditMovChecklist}
                          currentUser={user}
                          progressActivities={task.activities || []}
                          taskStatus={task.status}
                          onShowMovCompletionPrompt={() => {
                            if (isCurrentUserAssignee || isSuperAdmin) {
                              setShowMovCompletionPrompt(true);
                            }
                          }}
                          onUpdate={(progress, notes, updatedTask) => {
                            if (updatedTask) {
                              setTask(updatedTask);
                            } else {
                              setTask((prev) => ({
                                ...prev,
                                progress,
                                last_progress_notes: notes,
                              }));
                            }
                            setShowProgressHistory(true);
                          }}
                        />
                      ) : (
                        <div className="tv2-done-empty">
                          {hasMovItems
                            ? 'No MOV items are assigned to your user.'
                            : 'No Means of Verification (MOV) checklist items have been defined for this task.'}
                        </div>
                      )}
                      {movChecklistLines.length > 0 && (
                        <p className="tv2-done-note">
                          {isApprovalWorkflow
                            ? '“Submit for Approval” unlocks when every condition is ticked.'
                            : '“Mark complete” unlocks when every condition is ticked.'}
                        </p>
                      )}
                      {isApprovalWorkflow && statusLower === 'in_progress' && isCurrentUserAssignee && (
                        <div style={{ marginTop: '12px' }}>
                          <button
                            type="button"
                            className="tv2-btn tv2-btn--primary"
                            style={{
                              background: '#0d9488',
                              color: '#ffffff',
                              padding: '8px 16px',
                              borderRadius: '8px',
                              fontWeight: 600,
                              fontSize: '13px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              cursor: 'pointer',
                              border: 'none',
                            }}
                            onClick={() => handleStatusActionClick('SUBMIT_APPROVAL')}
                            disabled={statusActionLoading}
                          >
                            <span>Submit for Approval</span>
                          </button>
                        </div>
                      )}
                    </section>
                  )}

                  {/* ---- Files ---- */}
                  {showFiles && (
                    <section>
                      {attachmentCount > 0 && (
                        <ul className="tv2-file-list">
                          {initialAttachments.map((a) => renderFileRow(a, true))}
                          {activityAttachments.map((a) => renderFileRow(a, false))}
                        </ul>
                      )}

                      {!isApproverView && (
                        <form
                          onSubmit={addAttachment}
                          className={`tv2-dropzone${dropActive ? ' tv2-dropzone--active' : ''}`}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDropActive(true);
                          }}
                          onDragLeave={() => setDropActive(false)}
                          onDrop={handleAttachmentDrop}
                        >
                          <FiPaperclip aria-hidden="true" />
                          <input
                            key={attachment.file ? 'has-file' : 'no-file'}
                            id="tv2-file-input"
                            type="file"
                            className="tv2-sr-only"
                            onChange={handleAttachmentChange}
                            disabled={!canInteractWithNotes || savingAttachment}
                          />
                          {attachment.file ? (
                            <div className="tv2-upload-row">
                              <input
                                type="text"
                                className="tv2-input"
                                value={attachment.name}
                                onChange={handleAttachmentNameChange}
                                placeholder="Attachment name (e.g. Progress photo)"
                                disabled={!canInteractWithNotes || savingAttachment}
                                required
                                aria-label="Attachment name"
                              />
                              <button
                                type="submit"
                                className="tv2-btn tv2-btn--primary"
                                disabled={savingAttachment || !canInteractWithNotes}
                              >
                                {savingAttachment ? 'Adding...' : 'Upload'}
                              </button>
                              <button
                                type="button"
                                className="tv2-btn tv2-btn--plain"
                                disabled={savingAttachment}
                                onClick={() => setAttachment({ file: null, name: '' })}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <span>
                              {attachmentCount === 0 ? 'No files yet. ' : ''}
                              Drop progress photos or signed forms, or{' '}
                              <label htmlFor="tv2-file-input" className="tv2-browse">
                                browse
                              </label>
                            </span>
                          )}
                        </form>
                      )}
                    </section>
                  )}

                  {/* ---- Activity ---- */}
                  {showActivity && (
                    <section>
                      <span className="tv2-label">Activity</span>

                      {!isApproverView && (
                        <form onSubmit={addComment} className="tv2-composer">
                          <span className="tv2-avatar">{getInitials(myDisplayName)}</span>
                          <div className="tv2-composer-box">
                            <MentionCommentInput
                              key={commentFormKey}
                              name="content"
                              value={comment.content}
                              mentionedUserIds={comment.mentioned_user_ids}
                              onChange={handleCommentChange}
                              onMentionedUsersChange={handleMentionedUsersChange}
                              disabled={!canInteractWithNotes}
                              placeholder="Post an update… @ to notify"
                            />
                            <button
                              type="submit"
                              className="tv2-post-btn"
                              disabled={savingComment || !canInteractWithNotes}
                            >
                              {savingComment ? 'Posting…' : 'Post'}
                            </button>
                          </div>
                        </form>
                      )}

                      {feedItems.length === 0 ? (
                        <div className="tv2-empty">No activity yet</div>
                      ) : (
                        <ul className="tv2-feed">
                          {feedItems.map((item) => (
                            <li key={item.key} className="tv2-feed-item">
                              <span
                                className={`tv2-feed-dot${
                                  item.kind === 'overdue'
                                    ? ' tv2-feed-dot--danger'
                                    : item.kind === 'system'
                                      ? ' tv2-feed-dot--muted'
                                      : ''
                                }`}
                              />
                              {item.kind === 'overdue' && (
                                <>
                                  <div>
                                    <strong>{item.title}</strong> · System · {formatDateOnly(item.date)}
                                  </div>
                                  {item.sub && <div className="tv2-feed-sub">{item.sub}</div>}
                                </>
                              )}
                              {item.kind === 'created' && (
                                <div>
                                  <strong>{item.author}</strong> created this task
                                  {item.assignees ? ` for ${item.assignees}` : ''} · {formatDateOnly(item.date)}
                                </div>
                              )}
                              {(item.kind === 'comment' || item.kind === 'system') && (
                                <>
                                  <div>
                                    <strong>{item.author}</strong> · {formatDateOnly(item.date)}
                                  </div>
                                  <div className="tv2-feed-text">{item.text}</div>
                                </>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}

                      {/* Full audit timeline — still gated by the same permission as before. */}
                      {activeTab === 'activity' && taskPerms.canViewProgressHistory && (
                        <div style={{ marginTop: 20 }}>
                          <TaskActivityTimeline activities={task.activities || []} />
                        </div>
                      )}
                    </section>
                  )}

                  {/* ---- Subtasks Tab Pane ---- */}
                  {activeTab === 'subtasks' && (
                    <section className="tv2-subtasks-tab-pane" style={{ marginBottom: 20 }}>
                      <TaskSubtasksList
                        isOpen={true}
                        embedded={true}
                        taskId={task.id}
                        taskTitle={task.title}
                        subtasksTree={subtasksTree}
                        allSubtasks={allSubtasks}
                        totalCount={subtasksTotal}
                        completedCount={subtasksCompleted}
                        canManage={isCurrentUserCreator || isSuperAdmin}
                        isCurrentUserCreator={isCurrentUserCreator || isSuperAdmin}
                        isCurrentUserAssignee={isCurrentUserAssignee}
                        currentUser={user}
                        onSubtasksChanged={() => fetchSubtasks(task.id)}
                      />
                    </section>
                  )}

                  {/* ---- Extras (overview only) ---- */}
                  {showExtras && renderRecurrenceInfo()}

                  {showExtras && hasApprovalPanel && (
                    <section className="tv2-card">
                      <span className="tv2-label">Approval</span>
                      <ul className="tv2-approvers">
                        {approvalRows.map((row) => (
                          <li key={row.id} className="tv2-row">
                            <span>{row.name}</span>
                            <span className={`tv2-pill tv2-pill--${row.decision}`}>
                              {row.decisionLabel}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {Array.isArray(approvalState?.rejected_note) && approvalState.rejected_note.length > 0 && (
                        <div style={{ marginTop: '10px', padding: '8px', background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: '6px', fontSize: '12px', color: '#9f1239' }}>
                          <strong>Rejection Feedback:</strong>
                          <ul style={{ margin: '4px 0 0 0', paddingLeft: '16px' }}>
                            {approvalState.rejected_note.map((rn, idx) => (
                              <li key={idx}>
                                {rn.note || rn.reason} {rn.decided_at && <span style={{ opacity: 0.7, fontSize: '10px' }}>({new Date(rn.decided_at).toLocaleString()})</span>}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>
                  )}

                  {showExtras && !isApproverView && dependencies.length > 0 && (
                    <section className="tv2-card">
                      <span className="tv2-label">Dependencies</span>
                      <ul className="tv2-deps">
                        {dependencies.map((dep) => {
                          const key = dep.id || dep.task_id || dep;
                          const title = dep.title || dep.name || `Task #${key}`;
                          const depStatusLabel = dep.status ? capitalize(dep.status) : '';
                          return (
                            <li key={key} className="tv2-row">
                              <span>{title}</span>
                              {depStatusLabel && <span className="tv2-pill">{depStatusLabel}</span>}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}

                  {showExtras && Array.isArray(task.due_date_extensions) && task.due_date_extensions.length > 0 && (
                    <section className="tv2-card" style={{ marginBottom: '20px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                        <span className="tv2-label" style={{ marginBottom: 0 }}>Deadline Extension History</span>
                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                          {task.due_date_extensions.length} {task.due_date_extensions.length === 1 ? 'request' : 'requests'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {task.due_date_extensions.map((ext) => {
                          const isAppr = ext.status === 'approved';
                          const isRej = ext.status === 'rejected';
                          const isPend = ext.status === 'pending';
                          return (
                            <div
                              key={ext.id}
                              style={{
                                padding: '12px 14px',
                                borderRadius: '8px',
                                border: `1px solid ${isAppr ? '#bbf7d0' : isRej ? '#fecaca' : '#fde68a'}`,
                                background: isAppr ? '#f0fdf4' : isRej ? '#fef2f2' : '#fffbeb',
                                fontSize: '13px',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span
                                    style={{
                                      display: 'inline-block',
                                      padding: '2px 8px',
                                      borderRadius: '4px',
                                      fontWeight: 700,
                                      fontSize: '11px',
                                      textTransform: 'uppercase',
                                      color: isAppr ? '#15803d' : isRej ? '#b91c1c' : '#b45309',
                                      background: isAppr ? '#dcfce7' : isRej ? '#fee2e2' : '#fef3c7',
                                    }}
                                  >
                                    {ext.status}
                                  </span>
                                  <span style={{ color: '#475569' }}>
                                    Requested by <strong>{getUserDisplayName(ext.requested_by)}</strong>
                                  </span>
                                </div>
                                <span style={{ fontSize: '11px', color: '#64748b' }}>
                                  {ext.created_at ? new Date(ext.created_at).toLocaleString() : ''}
                                </span>
                              </div>

                              <div style={{ margin: '4px 0 8px 0', color: '#334155' }}>
                                <span style={{ color: '#64748b' }}>Proposed Due Date: </span>
                                <strong style={{ color: '#0f172a' }}>{formatDateOnly(ext.proposed_due_date)}</strong>
                                {ext.current_due_date && (
                                  <span style={{ color: '#94a3b8', marginLeft: '6px' }}>
                                    (Current was: {formatDateOnly(ext.current_due_date)})
                                  </span>
                                )}
                              </div>

                              <div style={{ background: 'rgba(255,255,255,0.85)', padding: '6px 10px', borderRadius: '4px', marginBottom: ext.reviewed_at ? '6px' : '0' }}>
                                <strong style={{ color: '#475569' }}>Reason: </strong>
                                <span style={{ color: '#1e293b' }}>{ext.reason}</span>
                              </div>

                              {ext.reviewed_at && (
                                <div style={{ borderTop: '1px dashed rgba(0,0,0,0.1)', paddingTop: '6px', marginTop: '4px', fontSize: '12px', color: '#475569' }}>
                                  <div>
                                    <strong>{isAppr ? 'Approved' : 'Rejected'} by: </strong>
                                    {getUserDisplayName(ext.reviewed_by)} on {new Date(ext.reviewed_at).toLocaleString()}
                                  </div>
                                  {ext.review_note && (
                                    <div style={{ marginTop: '2px', color: isRej ? '#991b1b' : '#166534' }}>
                                      <strong>{isRej ? 'Rejection Reason: ' : 'Note: '}</strong>
                                      {ext.review_note}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {showExtras && !isApproverView && reassignmentActivities.length > 0 && (
                    <section className="tv2-card">
                      <span className="tv2-label">Reassignment history</span>
                      <div className="reassignment-list">
                        {reassignmentActivities.map((act, index) => {
                          const rawDetails = act.details;
                          let fromItems = [];
                          let toItems = [];

                          if (Array.isArray(rawDetails)) {
                            fromItems = rawDetails.filter((d) => d && d.type === 'from');
                            toItems = rawDetails.filter((d) => d && d.type === 'to');
                          } else if (rawDetails && typeof rawDetails === 'object') {
                            const fromIds = Array.isArray(rawDetails.from_assigned_user_ids)
                              ? rawDetails.from_assigned_user_ids
                              : [];
                            const fromMeta = Array.isArray(rawDetails.from_assigned_users_meta)
                              ? rawDetails.from_assigned_users_meta
                              : [];
                            const toIds = Array.isArray(rawDetails.to_assigned_user_ids)
                              ? rawDetails.to_assigned_user_ids
                              : [];
                            const toMeta = Array.isArray(rawDetails.to_assigned_users_meta)
                              ? rawDetails.to_assigned_users_meta
                              : [];

                            fromItems = fromIds.map((fromId) => {
                              const meta = fromMeta.find((m) => m && Number(m.user_id) === Number(fromId));
                              return {
                                type: 'from',
                                user_id: fromId,
                                department: meta?.department || null,
                              };
                            });

                            toItems = toIds.map((toId) => {
                              const meta = toMeta.find((m) => m && Number(m.user_id) === Number(toId));
                              return {
                                type: 'to',
                                user_id: toId,
                                department: meta?.department || null,
                              };
                            });
                          }

                          const fromLabel =
                            fromItems.length > 0
                              ? fromItems
                                .map((i) => {
                                  const deptLabel = formatDept(i.department);
                                  const nameLabel = getUserNameFromId(i.user_id);
                                  return `${nameLabel}${deptLabel ? ` • ${deptLabel}` : ''}`;
                                })
                                .join(', ')
                              : '-';

                          const toLabel =
                            toItems.length > 0
                              ? toItems
                                .map((i) => {
                                  const deptLabel = formatDept(i.department);
                                  const nameLabel = getUserNameFromId(i.user_id);
                                  return `${nameLabel}${deptLabel ? ` • ${deptLabel}` : ''}`;
                                })
                                .join(', ')
                              : '-';

                          const performer = act && act.performed_by ? act.performed_by : null;
                          const byLabel =
                            (performer &&
                              (performer.name ||
                                performer.full_name ||
                                performer.username ||
                                performer.email)) ||
                            '-';

                          const when = act.created_at ? formatDateOnly(act.created_at) : '-';

                          return (
                            <div key={act.id || index} className="reassignment-row">
                              <div className="reassignment-timestamp">{when}</div>
                              <div className="reassignment-details">
                                <div className="reassignment-line">
                                  <span className="reassignment-label">From:</span>
                                  <span className="reassignment-value">{fromLabel}</span>
                                </div>
                                <div className="reassignment-line">
                                  <span className="reassignment-label">To:</span>
                                  <span className="reassignment-value">{toLabel}</span>
                                </div>
                                <div className="reassignment-line">
                                  <span className="reassignment-label">By:</span>
                                  <span className="reassignment-value">{byLabel}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {showExtras && !isApproverView && (relatedLoading || relatedTasks.length > 0) && (
                    <section className="tv2-card">
                      <span className="tv2-label">Related tasks</span>
                      {relatedLoading && <div className="tv2-empty">Loading related tasks...</div>}
                      {!relatedLoading && relatedTasks.length > 0 && (
                        <ul className="tv2-related">
                          {relatedTasks.map((t) => (
                            <li
                              key={t.id}
                              className="tv2-row tv2-row--click"
                              onClick={() => {
                                if (isModal && onOpenRelatedTask) {
                                  onOpenRelatedTask(t.id);
                                  return;
                                }
                                navigate(`${taskRouteBase}/view/${t.id}`);
                              }}
                            >
                              <span>{t.title}</span>
                              <span className="tv2-pill">{capitalize(t.status)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  )}
                </div>

                {/* ============================ SIDE RAIL ============================ */}
                <aside className="tv2-side">
                  <div className="tv2-card">
                    <div className="tv2-people">
                      {assignmentUsersForDisplay.length > 0 ? (
                        assignmentUsersForDisplay.map((u) => (
                          <div key={u.id} className="tv2-person">
                            <span className="tv2-avatar tv2-avatar--lg">
                              {getInitials(getUserDisplayName(u))}
                            </span>
                            <span className="tv2-person-text">
                              <span className="tv2-person-role">Assignee</span>
                              <span className="tv2-person-name">{getUserDisplayName(u)}</span>
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="tv2-person">
                          <span className="tv2-avatar tv2-avatar--lg">?</span>
                          <span className="tv2-person-text">
                            <span className="tv2-person-role">Assignee</span>
                            <span className="tv2-person-name">—</span>
                          </span>
                        </div>
                      )}
                      <div className="tv2-person">
                        <span className="tv2-avatar tv2-avatar--lg tv2-avatar--mint">
                          {getInitials(getUserDisplayName(task.created_by))}
                        </span>
                        <span className="tv2-person-text">
                          <span className="tv2-person-role">Created by</span>
                          <span className="tv2-person-name">{getUserDisplayName(task.created_by)}</span>
                        </span>
                      </div>
                      {/* {reportingManagersForDisplay.map((m) => (
                        <div key={m.id || m.user_id} className="tv2-person">
                          <span className="tv2-avatar tv2-avatar--lg">
                            {getInitials(getUserDisplayName(m))}
                          </span>
                          <span className="tv2-person-text">
                            <span className="tv2-person-role">Reporting Manager</span>
                            <span className="tv2-person-name">{getUserDisplayName(m)}</span>
                          </span>
                        </div>
                      ))} */}
                    </div>

                    <dl className="tv2-meta">
                      <dt>Project</dt>
                      <dd className={task.project_name ? '' : 'is-muted'}>{task.project_name || '—'}</dd>
                      <dt>Start Date</dt>
                      <dd className={task.start_date ? '' : 'is-muted'}>
                        {task.start_date ? formatDateOnly(task.start_date) : 'Not set'}
                      </dd>
                      {task.original_due_date && formatDateOnly(task.original_due_date) !== formatDateOnly(task.due_date) && (
                        <>
                          <dt>Original Due Date</dt>
                          <dd style={{ textDecoration: 'line-through', color: '#64748b' }}>
                            {formatDateOnly(task.original_due_date)}
                          </dd>
                        </>
                      )}
                      <dt>
                        Due Date
                        {task.original_due_date && formatDateOnly(task.original_due_date) !== formatDateOnly(task.due_date) && (
                          <span style={{ fontSize: '11px', color: '#0284c7', marginLeft: '4px' }}>(Extended)</span>
                        )}
                      </dt>
                      <dd className={overdueAfterToday ? 'is-danger' : ''}>
                        {formatDateOnly(task.due_date)}
                        {isCurrentUserAssignee && !isCurrentUserCreator && !pendingExtension && !['completed', 'closed', 'cancelled'].includes(statusLower) && (
                          <button
                            type="button"
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#0284c7',
                              fontSize: '11px',
                              cursor: 'pointer',
                              padding: '0 0 0 8px',
                              textDecoration: 'underline',
                              fontWeight: 500,
                            }}
                            onClick={() => {
                              setQuickActionKey('CHANGE_DUE_DATE');
                              setQuickActionOpen(true);
                            }}
                          >
                            Request Extension
                          </button>
                        )}
                      </dd>
                      {isApprovalWorkflow && task.approval_due_date && (
                        <>
                          <dt>Approval Due Date</dt>
                          <dd>{formatDateOnly(task.approval_due_date)}</dd>
                        </>
                      )}
                      <dt>Created Date</dt>
                      <dd>{formatDateOnly(task.created_at)}</dd>
                      <dt>Updated Date</dt>
                      <dd>{formatDayTime(task.updated_at || task.created_at)}</dd>
                      {showCompletedDate && (
                        <>
                          <dt>Completed Date</dt>
                          <dd>{formatDateOnly(task.completed_date)}</dd>
                        </>
                      )}
                      {isApprovalWorkflow &&
                        ['approved', 'rejected'].includes(statusLower) &&
                        task?.approved_by && (
                          <>
                            <dt>{statusLower === 'rejected' ? 'Rejected by' : 'Approved by'}</dt>
                            <dd>{getUserDisplayName(task.approved_by)}</dd>
                          </>
                        )}
                      {isRecurringTask && (
                        <>
                          <dt>Repeats</dt>
                          <dd>
                            {task.recurrence_rule
                              ? task.recurrence_rule.includes(' days')
                                ? `Every ${task.recurrence_rule}`
                                : task.recurrence_rule[0].toUpperCase() + task.recurrence_rule.slice(1)
                              : '—'}
                          </dd>
                          <dt>Next</dt>
                          <dd>{formatDateOnly(task.recurrence_next_date)}</dd>
                        </>
                      )}
                    </dl>
                  </div>

                  {!isApproverView && (
                    <div className="tv2-time">
                      <div className="tv2-time-head">
                        <span className="tv2-label">Time logged</span>
                        {totalTimeSeconds > 0 && (
                          <span className="tv2-time-total">Total {formatTimeShort(totalTimeSeconds)}</span>
                        )}
                      </div>
                      <TimeTracker taskId={task.id} taskStatus={task.status} />
                    </div>
                  )}

                  <div className="tv2-card tv2-reminder">
                    <TaskDueRemindersPanel
                      taskId={task.id}
                      dueDate={task.due_date}
                      isAssignee={isCurrentUserAssignee}
                      disabled={!canInteractWithNotes}
                    />
                  </div>
                </aside>
              </div>

              <div className="tv2-footer">
                <span>MTJ Foundation • Task Management System</span>
                <span>Department: {capitalize(task.department)}</span>
                <span>Last updated: {formatDate(task.updated_at || task.created_at)}</span>
              </div>
            </div>

            <StatusUpdateModal
              isOpen={statusModalOpen}
              taskId={task.id}
              action={statusModalAction}
              onClose={() => {
                setStatusModalOpen(false);
                setStatusModalAction(null);
              }}
              onUpdated={(updated) => {
                if (
                  statusModalAction === 'APPROVE' ||
                  statusModalAction === 'REJECT'
                ) {
                  setCurrentUserHasActedOnApproval(true);
                }
                handleStatusUpdated(updated);
                setStatusActionLoading(false);
              }}
            />

            {/* MOV Completion Prompt */}
            {showMovCompletionPrompt && (
              <div className="status-modal-backdrop" role="dialog" aria-modal="true">
                <div className="status-modal">
                  <div className="status-modal-header">
                    <h3 className="status-modal-title">All Deliverables / MOVs Completed</h3>
                  </div>
                  <div className="status-modal-body">
                    <p className="status-modal-text">
                      {isApprovalWorkflow
                        ? 'All verification points (MOVs) are completed. Do you want to submit this task for formal approval?'
                        : 'All verification points (MOVs) are completed. Do you want to mark this task as Completed?'}
                    </p>
                  </div>
                  <div className="status-modal-footer">
                    <button
                      type="button"
                      className="task-status-modal-cancel"
                      onClick={() => setShowMovCompletionPrompt(false)}
                    >
                      No, Keep In Progress
                    </button>
                    <PrimaryButton
                      style={{ color: '#ffffff' }}
                      type="button"
                      onClick={async () => {
                        try {
                          const targetStatus = isApprovalWorkflow ? 'pending_approval' : 'completed';
                          const transitionNote = isApprovalWorkflow
                            ? 'All deliverables/MOVs completed. Submitted for approval.'
                            : 'All deliverables/MOVs completed.';
                          const payload = {
                            status: targetStatus,
                            notes: transitionNote,
                            reason: transitionNote,
                          };
                          await axiosInstance.post(`/tasks/${task.id}/status-transition`, payload);
                          const refreshed = await axiosInstance.get(`/tasks/${task.id}`);
                          const updatedTask = refreshed.data?.data || null;
                          if (updatedTask) {
                            setTask(updatedTask);
                          }
                          toast.success(
                            isApprovalWorkflow
                              ? 'Task submitted for approval'
                              : 'Task marked as Completed',
                          );
                          setShowMovCompletionPrompt(false);
                        } catch (e) {
                          const msg = e.response?.data?.message || 'Failed to update status.';
                          setError(msg);
                          toast.error(msg);
                        }
                      }}
                    >
                      {isApprovalWorkflow ? 'Submit for Approval' : 'Mark Completed'}
                    </PrimaryButton>
                  </div>
                </div>
              </div>
            )}

            {/* ---- Extension Review Decision Modal ---- */}
            {reviewExtensionModal.isOpen && (
              <div className="status-modal-backdrop" role="dialog" aria-modal="true">
                <div className="status-modal" style={{ maxWidth: '500px' }}>
                  <div
                    className="status-modal-header"
                    style={{
                      background: reviewExtensionModal.decision === 'approved' ? '#f0fdf4' : '#fef2f2',
                      borderBottom: `1px solid ${reviewExtensionModal.decision === 'approved' ? '#bbf7d0' : '#fecaca'}`,
                    }}
                  >
                    <h3
                      className="status-modal-title"
                      style={{
                        color: reviewExtensionModal.decision === 'approved' ? '#166534' : '#991b1b',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      {reviewExtensionModal.decision === 'approved'
                        ? '✓ Approve Deadline Extension'
                        : '✕ Reject Deadline Extension'}
                    </h3>
                  </div>
                  <form onSubmit={handleConfirmReviewExtension}>
                    <div className="status-modal-body" style={{ padding: '20px' }}>
                      <div
                        style={{
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '8px',
                          padding: '12px 16px',
                          marginBottom: '16px',
                          fontSize: '13px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                          <span style={{ color: '#64748b' }}>Requested by:</span>
                          <strong>{getUserDisplayName(reviewExtensionModal.extension?.requested_by) || 'Assignee'}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                          <span style={{ color: '#64748b' }}>Current Due Date:</span>
                          <span style={{ textDecoration: 'line-through', color: '#64748b' }}>
                            {formatDateOnly(reviewExtensionModal.extension?.current_due_date || task.due_date)}
                          </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <span style={{ color: '#64748b' }}>Proposed New Date:</span>
                          <strong style={{ color: '#0284c7' }}>
                            {formatDateOnly(reviewExtensionModal.extension?.proposed_due_date)}
                          </strong>
                        </div>
                        <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '8px', marginTop: '4px' }}>
                          <span style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>Reason:</span>
                          <div
                            style={{
                              color: '#1e293b',
                              fontStyle: 'italic',
                              background: '#ffffff',
                              padding: '6px 10px',
                              borderRadius: '4px',
                              border: '1px solid #cbd5e1',
                            }}
                          >
                            "{reviewExtensionModal.extension?.reason}"
                          </div>
                        </div>
                      </div>

                      <div className="form-group">
                        <label
                          className="form-label"
                          style={{ fontWeight: 600, fontSize: '13px', color: '#334155' }}
                        >
                          {reviewExtensionModal.decision === 'approved'
                            ? 'Approval instructions / note (optional)'
                            : 'Reason for rejection *'}
                        </label>
                        <textarea
                          className="form-textarea"
                          rows={3}
                          value={reviewExtensionModal.note}
                          onChange={(e) =>
                            setReviewExtensionModal((prev) => ({ ...prev, note: e.target.value }))
                          }
                          placeholder={
                            reviewExtensionModal.decision === 'approved'
                              ? 'Add any comments or instructions for the assignee...'
                              : 'Provide the mandatory reason why this extension cannot be granted...'
                          }
                          required={reviewExtensionModal.decision === 'rejected'}
                          style={{
                            width: '100%',
                            borderRadius: '6px',
                            padding: '8px 12px',
                            border: '1px solid #cbd5e1',
                            fontSize: '13px',
                          }}
                        />
                        {reviewExtensionModal.decision === 'rejected' && (
                          <small style={{ color: '#dc2626', fontSize: '11px', display: 'block', marginTop: '4px' }}>
                            The rejection reason will be permanently recorded in the task history and communicated to the assignee.
                          </small>
                        )}
                      </div>
                    </div>

                    <div
                      className="status-modal-footer"
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        gap: '10px',
                        padding: '12px 20px',
                        borderTop: '1px solid #e2e8f0',
                      }}
                    >
                      <button
                        type="button"
                        className="task-status-modal-cancel"
                        onClick={() =>
                          setReviewExtensionModal({
                            isOpen: false,
                            extension: null,
                            decision: 'approved',
                            note: '',
                          })
                        }
                        disabled={extensionReviewLoading}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={extensionReviewLoading}
                        style={{
                          backgroundColor:
                            reviewExtensionModal.decision === 'approved' ? '#16a34a' : '#dc2626',
                          color: '#ffffff',
                          border: 'none',
                          padding: '8px 20px',
                          borderRadius: '6px',
                          fontWeight: 600,
                          cursor: extensionReviewLoading ? 'not-allowed' : 'pointer',
                          fontSize: '13px',
                        }}
                      >
                        {extensionReviewLoading
                          ? 'Submitting...'
                          : reviewExtensionModal.decision === 'approved'
                            ? 'Confirm Approval'
                            : 'Confirm Rejection'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ---- Subtasks Popup Modal ---- */}
            <TaskSubtasksList
              isOpen={isSubtasksModalOpen}
              onClose={() => setIsSubtasksModalOpen(false)}
              taskId={task.id}
              taskTitle={task.title}
              subtasksTree={subtasksTree}
              allSubtasks={allSubtasks}
              totalCount={subtasksTotal}
              completedCount={subtasksCompleted}
              canManage={isCurrentUserCreator || isSuperAdmin}
              isCurrentUserCreator={isCurrentUserCreator || isSuperAdmin}
              isCurrentUserAssignee={isCurrentUserAssignee}
              currentUser={user}
              onSubtasksChanged={() => fetchSubtasks(task.id)}
            />

            <QuickActionModal
              isOpen={quickActionOpen}
              taskId={task.id}
              task={task}
              actionKey={quickActionKey}
              userDepartment={user?.department}
              taskRouteBase={taskRouteBase}
              isAssignee={isCurrentUserAssignee}
              isCreator={isCurrentUserCreator}
              isAdmin={isAdmin}
              onClose={() => {
                setQuickActionOpen(false);
                setQuickActionKey(null);
              }}
              onCompleted={(actionKey, updatedTask) => {
                if (updatedTask) {
                  setTask(updatedTask);
                }
              }}
            />
          </div>
        )}
      </div>
    </>
  );
};

export default ViewTask;
