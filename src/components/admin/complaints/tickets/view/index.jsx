import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axiosInstance from '../../../../../utils/axios';
import { toast } from 'react-toastify';
import Navbar from '../../../../Navbar';
import Loader from '../../../../common/loader/Loader';
import SearchableMultiSelect from '../../../../common/SearchableMultiSelect';
import { useAuth } from '../../../../../context/AuthContext';
import {
  getComplaintPermissions,
  isSuperAdmin,
} from '../../../../../utils/permissions';
import { splitDescriptionAndMov } from '../../../../../utils/movEncoding';
import {
  calculateWorkingMinutes,
  formatWorkingDuration,
  parseWorkingDuration,
  parseHelpRequestDescription,
  REQUEST_IMPACT,
  REQUEST_QUEUES,
} from '../../cases/shared/helpRequestConfig';
import { getRequestDisplayNumber } from '../../cases/shared/complaintCaseConfig';
import '../../../../../styles/variables.css';
import './index.css';

const TASK_PROGRESS_STEPS = [
  { label: 'New', statuses: ['draft', 'registered', 'open'] },
  { label: 'Assigned', statuses: ['assigned'] },
  { label: 'In Progress', statuses: ['in_progress'] },
  { label: 'Waiting on User / Vendor', statuses: ['pending', 'pending_approval', 'blocked'] },
  { label: 'Resolved', statuses: ['completed', 'approved', 'rejected', 'failed'] },
  { label: 'Closed', statuses: ['closed', 'cancelled'] },
];

const TASK_STATUS_GROUPS = [
  ...TASK_PROGRESS_STEPS.slice(0, -1),
  { label: 'Closed', statuses: ['closed'] },
  { label: 'Cancelled', statuses: ['cancelled'] },
];

const TASK_STATUS_TRANSITIONS = {
  standard: {
    draft: ['open'],
    open: ['in_progress', 'cancelled'],
    in_progress: ['completed', 'blocked', 'cancelled'],
    blocked: ['in_progress', 'completed', 'cancelled'],
    pending: ['in_progress', 'completed', 'cancelled'],
    completed: ['closed', 'in_progress'],
    closed: [],
    cancelled: [],
  },
  approval: {
    draft: ['open'],
    open: ['in_progress', 'cancelled'],
    in_progress: ['pending_approval', 'blocked', 'cancelled'],
    blocked: ['in_progress', 'cancelled'],
    pending: ['in_progress', 'cancelled'],
    pending_approval: ['approved', 'rejected', 'closed', 'in_progress'],
    rejected: ['in_progress', 'cancelled'],
    approved: ['closed'],
    completed: ['pending_approval', 'in_progress'],
    closed: [],
    cancelled: [],
  },
};

const getTicketProgressStatus = (status, hasAssignee) => {
  const normalizedStatus = String(status || '').toLowerCase();
  return normalizedStatus === 'open' && hasAssignee ? 'assigned' : normalizedStatus;
};

const getTicketProgressLabel = (status, hasAssignee = false) => {
  const progressStatus = getTicketProgressStatus(status, hasAssignee);
  const step = TASK_PROGRESS_STEPS.find((item) =>
    item.statuses.includes(progressStatus),
  );
  return (
    (progressStatus === 'cancelled' ? 'Cancelled' : step?.label) ||
    String(status || '')
      .split('_')
      .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ''))
      .join(' ')
  );
};

const getTicketStatusOptionLabel = (status, currentStatus) => {
  if (status === currentStatus) return 'Current status';
  return {
    open: 'Reopen ticket',
    in_progress: 'Start work',
    blocked: 'Wait on user/vendor',
    pending_approval: 'Submit for approval',
    approved: 'Approve',
    rejected: 'Reject',
    completed: 'Resolve ticket',
    closed: 'Close ticket',
    cancelled: 'Cancel ticket',
  }[status] || 'Update status';
};

const WAITING_TICKET_STATUSES = new Set(['pending', 'blocked']);

const getTicketStatusEvents = (ticket) =>
  (Array.isArray(ticket?.activities) ? ticket.activities : [])
    .map((activity) => {
      const details =
        activity?.details && typeof activity.details === 'object'
          ? activity.details
          : {};
      const status =
        details.to_status || details.new_status || details.status || '';
      const createdAt = activity?.created_at ? new Date(activity.created_at) : null;
      return {
        status: String(status).toLowerCase().replace(/\s+/g, '_'),
        createdAt,
      };
    })
    .filter(
      (event) =>
        event.status &&
        event.createdAt &&
        !Number.isNaN(event.createdAt.getTime()),
    )
    .sort((left, right) => left.createdAt - right.createdAt);

const getTicketSlaElapsedMinutes = (ticket, start, end, statusEvents) => {
  const startDate = new Date(start);
  const endDate = new Date(end);
  let elapsed = calculateWorkingMinutes(startDate, endDate);
  let waitingSince = null;

  statusEvents.forEach((event) => {
    const isWaiting = WAITING_TICKET_STATUSES.has(event.status);
    if (isWaiting && !waitingSince) {
      waitingSince = event.createdAt;
    } else if (!isWaiting && waitingSince) {
      const pauseStart = new Date(
        Math.max(startDate.getTime(), waitingSince.getTime()),
      );
      const pauseEnd = new Date(
        Math.min(endDate.getTime(), event.createdAt.getTime()),
      );
      elapsed -= calculateWorkingMinutes(pauseStart, pauseEnd);
      waitingSince = null;
    }
  });

  const status = String(ticket?.status || '').toLowerCase();
  if (waitingSince && WAITING_TICKET_STATUSES.has(status)) {
    const pauseStart = new Date(
      Math.max(startDate.getTime(), waitingSince.getTime()),
    );
    elapsed -= calculateWorkingMinutes(pauseStart, endDate);
  }

  return Math.max(0, elapsed);
};

const ViewTask = ({
  taskId: taskIdProp,
  isModal = false,
  onClose,
  onOpenRelatedTask,
} = {}) => {
  const { id: routeId } = useParams();
  const id = taskIdProp ?? routeId;
  const navigate = useNavigate();
  const { user, permissions } = useAuth();
  const [task, setTask] = useState(null);

  const [usersById, setUsersById] = useState({});
  const [usersFetchInProgress, setUsersFetchInProgress] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [attachment, setAttachment] = useState({ file: null, name: '' });
  const [comment, setComment] = useState({ content: '', mentioned_user_ids: [] });
  const [commentIsInternal, setCommentIsInternal] = useState(false);
  const [savingAttachment, setSavingAttachment] = useState(false);
  const [savingComment, setSavingComment] = useState(false);
  const [relatedTasks, setRelatedTasks] = useState([]);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const [approvalState, setApprovalState] = useState(null);
  const [approvalLoaded, setApprovalLoaded] = useState(false);
  const [approvalLoading, setApprovalLoading] = useState(true);
  const [assignmentUsers, setAssignmentUsers] = useState([]);
  const [assignmentDirty, setAssignmentDirty] = useState(false);
  const [assignmentSaving, setAssignmentSaving] = useState(false);
  const [escalationSaving, setEscalationSaving] = useState(false);

  const getAttachmentHref = (urlStr) => {
    if (!urlStr) return '#';
    if (urlStr.startsWith('http://') || urlStr.startsWith('https://')) {
      return urlStr;
    }
    const base = axiosInstance.defaults.baseURL || '';
    const normalizedBase = base.replace(/\/$/, '');
    return `${normalizedBase}${urlStr}`;
  };

  useEffect(() => setCommentIsInternal(false), [task?.id]);

  useEffect(() => {
    let cancelled = false;
    const fetch = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await axiosInstance.get(`/tickets/${id}`);
        const t = res.data.data;
        if (!cancelled) {
          setTask(t);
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

  // Optimized user resolution - CONDITIONAL API CALL
  // The /users/by-ids API is ONLY called when:
  // 1. Complaint has assigned users (assigned_user_ids)
  // 2. Approval data is loaded AND task has approvers
  // 3. Complaint has reassignment activities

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

      // NOTE: created_by_id and reported_by_id are NOT included here because
      // the backend already returns task.created_by and task.reported_by as full user objects
      // via leftJoinAndSelect in the findOne method

      const allNeededIds = Array.from(
        new Set([
          ...idsFromAssigned,
          ...idsFromMeta,
          ...idsFromApprovers,
          ...approvalMetaIds,
          ...reassignmentIds,
        ]),
      ).filter((n) => n != null && Number.isInteger(n) && n > 0);

      // Only fetch if there are missing IDs that we don't already have cached
      const missingIds = allNeededIds.filter(id => !usersById[id]);

      if (missingIds.length > 0 && !usersFetchInProgress) {
        setUsersFetchInProgress(true);
        try {
          const query = missingIds.map((idVal) => `ids=${encodeURIComponent(idVal)}`).join('&');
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
      const approvalRes = await axiosInstance.get(`/tickets/${id}/approval`);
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

  useEffect(() => {
    if (assignmentDirty) return;
    setAssignmentUsers(
      assignedUsers.map((assignedUser) => ({
        ...assignedUser,
        full_name: assignedUser.full_name || getUserDisplayName(assignedUser),
      })),
    );
  }, [assignedUsers, assignmentDirty]);

  const capitalize = (s) => {
    if (!s) return '';
    return String(s).split('_').map(w => w[0] ? w[0].toUpperCase() + w.slice(1) : '').join(' ');
  };
  const formatDate = (d) => d ? new Date(d).toLocaleString() : '-';

  const taskPerms = useMemo(
    () => getComplaintPermissions(permissions || {}, user?.department, user?.role),
    [permissions, user?.department, user?.role],
  );
  const assigneeSearchParams = useMemo(() => ({ active: true }), []);

  const handleBack = useCallback(() => {
    if (isModal && onClose) {
      onClose();
      return;
    }
    navigate(-1);
  }, [navigate, isModal, onClose]);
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
  const getStatusBadge = (sVal, hasAssignee = false) => {
    const statusStr = String(sVal || '').toLowerCase();
    const statusClassMap = {
      pending: 'issue-view-pill--warnp',
      pending_approval: 'issue-view-pill--warnp',
      blocked: 'issue-view-pill--warnp',
      draft: 'issue-view-pill--info',
      failed: 'issue-view-pill--bad',
      rejected: 'issue-view-pill--bad',
      completed: 'issue-view-pill--good',
      approved: 'issue-view-pill--good',
      registered: 'issue-view-pill--info',
      open: 'issue-view-pill--info',
      in_progress: 'issue-view-pill--warnp',
      cancelled: 'issue-view-pill--bad',
      closed: 'issue-view-pill--muted',
    };
    const cls = statusClassMap[statusStr] || 'issue-view-pill--info';
    const label = getTicketProgressLabel(statusStr, hasAssignee);
    return <span className={`issue-view-pill ${cls}`}>{label}</span>;
  };

  const isApprovalWorkflow =
    String(task?.workflow_type || '').toLowerCase() === 'approval_required';
  const statusLower = String(task?.status || '').toLowerCase();
  const taskStatusEvents = getTicketStatusEvents(task);
  const hasTicketAssignee =
    (Array.isArray(task?.assigned_user_ids) && task.assigned_user_ids.length > 0) ||
    (Array.isArray(task?.assigned_users_meta) && task.assigned_users_meta.length > 0);
  const ticketStatusLabel = getTicketProgressLabel(statusLower, hasTicketAssignee);
  const progressStatus = getTicketProgressStatus(statusLower, hasTicketAssignee);
  const currentProgressStep = Math.max(
    0,
    TASK_PROGRESS_STEPS.findIndex((step) => step.statuses.includes(progressStatus)),
  );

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
  const currentUserRole = String(user?.role || '').toLowerCase();
  const isTicketManager =
    isSuperAdmin(permissions) ||
    currentUserRole === 'admin' ||
    currentUserRole === 'super_admin' ||
    currentUserRole === 'ceo';
  const isCurrentUserTicketReporter = [
    task?.created_by_id,
    task?.reported_by_id,
    task?.created_by?.id,
    task?.reported_by?.id,
  ].some((reporterId) => Number(reporterId) === currentUserId);
  const isCurrentUserApprover =
    currentUserId > 0 && approvalRequiredIds.includes(currentUserId);
  const isApproverView = isApprovalWorkflow && isCurrentUserApprover;
  const canCloseTicket =
    isSuperAdmin(permissions) ||
    currentUserRole === 'admin' ||
    currentUserRole === 'super_admin' ||
    taskPerms.canUpdate === true ||
    taskPerms.canApprove === true ||
    isCurrentUserTicketReporter ||
    isCurrentUserApprover;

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

  const canCreate = taskPerms.canCreate === true;
  const canUpdate = taskPerms.canUpdate === true;
  const canView = taskPerms.canView === true;
  const canInteractWithNotes = canUpdate || canCreate || canView;
  const canDeleteAttachment = canUpdate || canCreate;
  const canAssignTicket = taskPerms.canAssign === true;

  useEffect(() => {
    setAssignmentUsers([]);
    setAssignmentDirty(false);
  }, [task?.id]);

  const primaryAssigneeName =
    assignedUsers && assignedUsers.length > 0
      ? getUserDisplayName(assignedUsers[0])
      : '';

  const isCurrentUserAssignee = useMemo(() => {
    const currentUserId = Number(user?.id);
    if (!Number.isInteger(currentUserId) || currentUserId <= 0) return false;
    const assignedIds = Array.isArray(task?.assigned_user_ids)
      ? task.assigned_user_ids
      : [];
    const assignedMetaIds = Array.isArray(task?.assigned_users_meta)
      ? task.assigned_users_meta.map((item) => item?.user_id)
      : [];
    return [...assignedIds, ...assignedMetaIds].some(
      (assignedId) => Number(assignedId) === currentUserId,
    );
  }, [task?.assigned_user_ids, task?.assigned_users_meta, user?.id]);
  const canManageTicketAssignees =
    isTicketManager && !isCurrentUserTicketReporter;
  const canUseInternalNotes =
    taskPerms.canUpdate === true ||
    taskPerms.canAssign === true ||
    taskPerms.canApprove === true ||
    taskPerms.canComplete === true ||
    isCurrentUserAssignee;
  const canManageTicketStatus =
    (
      isTicketManager ||
      isCurrentUserAssignee ||
      isCurrentUserApprover ||
      taskPerms.canUpdate === true ||
      taskPerms.canApprove === true
    ) &&
    !isCurrentUserTicketReporter;
  const taskStatusTransitions =
    isApprovalWorkflow
      ? TASK_STATUS_TRANSITIONS.approval
      : TASK_STATUS_TRANSITIONS.standard;
  const allowedNextStatuses = (taskStatusTransitions[statusLower] || []).filter(
    (nextStatus) =>
      (nextStatus !== 'closed' || canCloseTicket) &&
      (nextStatus !== 'in_progress' || hasTicketAssignee),
  );
  const inlineStatusOptions = Array.from(
    new Set([statusLower, ...allowedNextStatuses].filter(Boolean)),
  ).map((status) => ({
    value: status,
    label: getTicketProgressLabel(status, hasTicketAssignee),
  }));
  const inlineStatusGroups = TASK_STATUS_GROUPS.map((step) => ({
    ...step,
    options: inlineStatusOptions.filter((option) =>
      step.statuses.includes(
        getTicketProgressStatus(option.value, hasTicketAssignee),
      ),
    ),
  }));

  const handleInlineStatusChange = async (nextStatus) => {
    if (!task || !canManageTicketStatus || statusUpdating || nextStatus === statusLower) {
      return;
    }

    setStatusUpdating(true);
    try {
      const response = await axiosInstance.post(`/tickets/${task.id}/status-transition`, {
        status: nextStatus,
        notes: '',
      });
      const updatedTask = response.data?.data;
      if (updatedTask) {
        setTask((current) => ({ ...current, ...updatedTask }));
      } else {
        setTask((current) => ({ ...current, status: nextStatus }));
      }
      toast.success('Status updated.');
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Failed to update status.');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleAssignmentChange = (items) => {
    if (!canManageTicketAssignees) return;
    setAssignmentUsers(items);
    setAssignmentDirty(true);
  };

  const handleSaveAssignment = async (usersToSave = assignmentUsers) => {
    if (!task || !canManageTicketAssignees || assignmentSaving) return;
    const ids = usersToSave
      .map((assignedUser) => Number(assignedUser.id))
      .filter((assignedUserId) => Number.isInteger(assignedUserId) && assignedUserId > 0);

    const primary = usersToSave[0];
    const assigneeName = primary
      ? primary.full_name ||
        `${primary.first_name || ''} ${primary.last_name || ''}`.trim() ||
        primary.email ||
        `User #${primary.id}`
      : 'Unassigned';

    setAssignmentSaving(true);
    try {
      const response = await axiosInstance.post(`/tickets/${task.id}/reassign`, {
        assignee_name: assigneeName,
        assigned_users: ids,
        assigned_users_meta: usersToSave.map((assignedUser) => ({
          user_id: Number(assignedUser.id),
          department: assignedUser.department || task.department || '',
        })),
      });
      const updatedTask = response.data?.data;
      if (!updatedTask) {
        throw new Error('The reassignment response did not include the updated ticket.');
      }

      setTask((current) => ({ ...current, ...updatedTask }));
      setUsersById((current) => ({
        ...current,
        ...Object.fromEntries(
          usersToSave.map((assignedUser) => [
            Number(assignedUser.id),
            assignedUser,
          ]),
        ),
      }));
      setAssignmentDirty(false);
      toast.success(ids.length ? 'Ticket reassigned.' : 'Ticket assignment removed.');
    } catch (requestError) {
      toast.error(
        requestError.response?.data?.message ||
          requestError.message ||
          'Failed to reassign ticket.',
      );
    } finally {
      setAssignmentSaving(false);
    }
  };

  const handleEscalate = async () => {
    if (!task || !canAssignTicket || escalationSaving) return;
    setEscalationSaving(true);
    try {
      const response = await axiosInstance.post(`/tickets/${task.id}/comments`, {
        content: 'Escalation requested.',
        is_internal: true,
      });
      const newComment = response.data?.data;
      if (!newComment) {
        throw new Error('The escalation request was not returned by the server.');
      }
      setTask((current) => ({
        ...current,
        comments: [...(current.comments || []), newComment],
      }));
      toast.success('Escalation request recorded as an internal note.');
    } catch (requestError) {
      toast.error(
        requestError.response?.data?.message ||
          requestError.message ||
          'Failed to request escalation.',
      );
    } finally {
      setEscalationSaving(false);
    }
  };

  const handleAttachmentChange = (e) => {
    const file = e.target.files && e.target.files[0];
    setAttachment((prev) => ({ ...prev, file: file || null }));
  };

  const handleAttachmentNameChange = (e) => {
    setAttachment((prev) => ({ ...prev, name: e.target.value }));
  };

  const handleCommentChange = (e) => {
    const { name, value } = e.target;
    setComment((prev) => ({ ...prev, [name]: value }));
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
        `/tickets/${id}/attachments/upload`,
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
      const res = await axiosInstance.post(`/tickets/${id}/comments`, {
        content: comment.content,
        mentioned_user_ids: commentIsInternal ? [] : comment.mentioned_user_ids || [],
        is_internal: commentIsInternal,
      });
      setTask((prev) => ({ ...prev, comments: [...(prev.comments || []), res.data.data] }));
      setComment({ content: '', mentioned_user_ids: [] });
      setCommentIsInternal(false);
      toast.success(commentIsInternal ? 'Internal note saved.' : 'Reply sent.');
    } catch (e2) {
      setError(e2.response?.data?.message || 'Failed to add comment.');
      toast.error(e2.response?.data?.message || 'Failed to add comment.');
    } finally {
      setSavingComment(false);
    }
  };

  const handleRemoveAttachment = async (attachmentId) => {
    if (!canDeleteAttachment) return;
    if (!window.confirm('Are you sure you want to remove this attachment?')) {
      return;
    }
    setError('');
    try {
      await axiosInstance.delete(`/tickets/${id}/attachments/${attachmentId}`);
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
        const res = await axiosInstance.post('/tickets/search', payload);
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

  const allAttachments = useMemo(() => task?.attachments || [], [task?.attachments]);

  const initialAttachments = useMemo(() => {
    return allAttachments.filter((a) => a.is_initial === true);
  }, [allAttachments]);

  const activityAttachments = useMemo(() => {
    return allAttachments.filter((a) => a.is_initial !== true);
  }, [allAttachments]);

  if (!task && !loading) {
    const notFoundContent = (
      <div className={`issue-view-root${isModal ? ' issue-view--modal' : ''}`}>
        {isModal ? (
          <div className="issue-view-modal-head">
            <h2 className="issue-view-modal-title">View Ticket</h2>
            <button type="button" className="issue-view-close" onClick={handleBack} aria-label="Close">
              ×
            </button>
          </div>
        ) : (
          <div className="issue-view-topbar">
            <button type="button" className="issue-view-back" onClick={handleBack}>
              <span aria-hidden="true">←</span> Back to tickets
            </button>
            <h1 className="issue-view-title">Ticket not found</h1>
          </div>
        )}
        <div className="issue-view-content">
          <div className="issue-view-alert issue-view-alert--error">
            {error || 'Ticket not found'}
          </div>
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

  const { baseDescription } = splitDescriptionAndMov(task?.description || '');
  const rawDescription = String(baseDescription || '').trim();
  const parsedHelpRequest = parseHelpRequestDescription(rawDescription);
  const helpRequestFields = {
    ...parsedHelpRequest,
    userDescription: parsedHelpRequest.description.trim(),
  };
  const firstResponseTargetMinutes = parseWorkingDuration(
    helpRequestFields.firstResponseTarget,
  );
  const resolutionTargetMinutes = parseWorkingDuration(
    helpRequestFields.resolutionTarget,
  );
  const now = new Date();
  const reporterId = Number(task.reported_by?.id || task.created_by?.id);
  const firstAgentResponse = (Array.isArray(task.comments) ? task.comments : [])
    .filter((ticketComment) => {
      if (ticketComment.is_internal) return false;
      const authorId = Number(
        ticketComment.author?.id || ticketComment.user_id || ticketComment.author_id,
      );
      return !reporterId || !authorId || authorId !== reporterId;
    })
    .sort(
      (left, right) =>
        new Date(left.created_at).getTime() - new Date(right.created_at).getTime(),
    )[0];
  const resolutionEvent = [...taskStatusEvents]
    .reverse()
    .find((event) =>
      ['completed', 'closed', 'approved', 'rejected'].includes(event.status),
    );
  const isResolvedTicket = [
    'completed',
    'closed',
    'approved',
    'rejected',
  ].includes(statusLower);
  const resolutionEndedAt = isResolvedTicket
    ? task.completed_at ||
      task.closed_at ||
      resolutionEvent?.createdAt ||
      task.updated_at ||
      now
    : now;
  const firstResponseElapsedMinutes = getTicketSlaElapsedMinutes(
    task,
    task.created_at,
    firstAgentResponse?.created_at || now,
    taskStatusEvents,
  );
  const resolutionElapsedMinutes = getTicketSlaElapsedMinutes(
    task,
    task.created_at,
    resolutionEndedAt,
    taskStatusEvents,
  );
  const resolutionRemainingMinutes =
    resolutionTargetMinutes - resolutionElapsedMinutes;
  const resolutionSlaLabel =
    resolutionRemainingMinutes >= 0
      ? `${formatWorkingDuration(resolutionRemainingMinutes)} left`
      : `${formatWorkingDuration(Math.abs(resolutionRemainingMinutes))} overdue`;
  const resolutionSlaPillClass = isResolvedTicket
    ? resolutionRemainingMinutes >= 0
      ? 'issue-view-pill--good'
      : 'issue-view-pill--bad'
    : resolutionRemainingMinutes >= 0
      ? 'issue-view-pill--info'
      : 'issue-view-pill--bad';
  const resolutionSlaPillLabel = isResolvedTicket
    ? resolutionRemainingMinutes >= 0
      ? 'SLA met'
      : 'SLA missed'
    : resolutionSlaLabel;
  const resolutionProgressPercent =
    resolutionTargetMinutes > 0
    ? Math.min(
        100,
        Math.round((resolutionElapsedMinutes / resolutionTargetMinutes) * 100),
      )
    : 0;
  const affectsLabel =
    { me: 'One person', dept: 'Department', site: 'Whole site' }[
      helpRequestFields.impact
    ] ||
    REQUEST_IMPACT.find((item) => item.value === helpRequestFields.impact)?.label ||
    helpRequestFields.impact;
  const priorityPillClass = (priority) => {
    const p = String(priority || '').toLowerCase();
    if (p === 'critical') return 'issue-view-pill--bad';
    if (p === 'high') return 'issue-view-pill--warnp';
    if (p === 'low') return 'issue-view-pill--muted';
    return 'issue-view-pill--info';
  };

  return (
    <>
      {!isModal && <Navbar />}
      <Loader loading={loading} />
      <div className={`issue-view-root${isModal ? ' issue-view--modal' : ''}`}>
        {error && <div className="issue-view-alert issue-view-alert--error">{error}</div>}
        {!loading && task && (
          <>
            <div className="issue-view-head">
              <div>
                <button className="issue-view-back" type="button" onClick={handleBack}>
                  Back to tickets
                </button>
                <h1 style={{ marginTop: 6, overflowWrap: 'anywhere' }}>
                  {task.title || 'Ticket'}
                </h1>
                <p>
                  {getRequestDisplayNumber({ ...task, request_type: 'help' })}, from{' '}
                  {getUserDisplayName(task.reported_by || task.created_by)},{' '}
                  {task.created_at ? new Date(task.created_at).toLocaleString() : '?'}
                </p>
              </div>
              <div className="issue-view-head__actions">
                <div className="issue-view-tags">
                  <span className={`issue-view-pill ${priorityPillClass(task.priority)}`}>
                    {capitalize(task.priority) || 'Medium'}
                  </span>
                  {resolutionTargetMinutes > 0 ? (
                    <span className={`issue-view-pill ${resolutionSlaPillClass}`}>
                      {resolutionSlaPillLabel}
                    </span>
                  ) : (
                    <span className={`issue-view-pill ${statusLower === 'completed' || statusLower === 'closed' || statusLower === 'approved' ? 'issue-view-pill--good' : statusLower === 'cancelled' ? 'issue-view-pill--bad' : 'issue-view-pill--info'}`}>
                      {ticketStatusLabel}
                    </span>
                  )}
                </div>
                {canUpdate && (
                  <button
                    type="button"
                    className="issue-view-btn issue-view-edit"
                    onClick={() =>
                      navigate(`/complaints/update/${task.id}?request=help`)
                    }
                  >
                    Edit ticket
                  </button>
                )}
              </div>
            </div>

            <ol
              className="issue-view-steps"
              aria-label={`Ticket progress: ${ticketStatusLabel}`}
            >
              {TASK_PROGRESS_STEPS.map((step, index) => {
                const stepLabel =
                  progressStatus === 'cancelled' &&
                  step.statuses.includes('cancelled')
                    ? 'Cancelled'
                    : step.label;
                const isCurrent = index === currentProgressStep;
                const isComplete = index < currentProgressStep;
                return (
                  <li
                    key={step.label}
                    className={
                      isComplete
                        ? 'issue-view-step--done'
                        : isCurrent
                          ? 'issue-view-step--now'
                          : ''
                    }
                    aria-label={`${stepLabel}${isCurrent ? ' (current status)' : ''}`}
                    aria-current={isCurrent ? 'step' : undefined}
                    title={`${stepLabel}${isCurrent ? ' — Current status' : ''}`}
                  >
                    {(isComplete || isCurrent) && <span>{stepLabel}</span>}
                  </li>
                );
              })}
            </ol>

            <div className="issue-view-det">
              <div className="issue-view-stack">
                <section className="issue-view-card">
                  <h2>Conversation</h2>
                  <article className="issue-view-msg">
                    <header>
                      <b>{getUserDisplayName(task.reported_by || task.created_by)}</b>
                      <span className="issue-view-muted issue-view-sm">{formatDate(task.created_at)}</span>
                    </header>
                    <p>{helpRequestFields.userDescription || 'No description provided.'}</p>
                  </article>

                  {initialAttachments.length > 0 && (
                    <p className="issue-view-sm issue-view-muted" style={{ margin: '0 0 12px' }}>
                      Attached:{' '}
                      {initialAttachments.map((file, idx) => (
                        <span key={file.id}>
                          {idx > 0 ? ', ' : ''}
                          <a
                            href={getAttachmentHref(file.file_url)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {file.description || file.file_name}
                          </a>
                          {canDeleteAttachment && (
                            <button
                              type="button"
                              className="issue-view-attach-remove"
                              onClick={() => handleRemoveAttachment(file.id)}
                              aria-label={`Remove ${file.description || file.file_name}`}
                              style={{ marginLeft: 4 }}
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))}
                    </p>
                  )}

                  {(!task.comments || task.comments.length === 0) ? null : (
                    <div>
                      {[...(task.comments || [])]
                        .sort((left, right) =>
                          new Date(left.created_at).getTime() - new Date(right.created_at).getTime(),
                        )
                        .map((comment) => {
                          const hasAuthor = !!comment.author;
                          const authorName = hasAuthor ? getUserDisplayName(comment.author) : 'System';
                          return (
                            <article
                              key={comment.id}
                              className={`issue-view-msg${comment.is_internal ? ' issue-view-msg--int' : ''}`}
                            >
                              <header>
                                <b>{authorName}</b>
                                <span className="issue-view-muted issue-view-sm">{formatDate(comment.created_at)}</span>
                                {comment.is_internal && <span className="issue-view-pill issue-view-pill--warnp">Internal note</span>}
                              </header>
                              <p>{comment.content}</p>
                            </article>
                          );
                        })}
                    </div>
                  )}

                  {['closed', 'cancelled'].includes(statusLower) ? (
                    <p className="issue-view-muted">This ticket is closed.</p>
                  ) : !isApproverView && (
                    <form onSubmit={addComment} style={{ marginTop: 16 }}>
                      {canUseInternalNotes && (
                        <div className="issue-view-seg" role="group" aria-label="Message type" style={{ marginBottom: 10 }}>
                          <button
                            type="button"
                            aria-pressed={!commentIsInternal}
                            onClick={() => setCommentIsInternal(false)}
                          >
                            Reply to user
                          </button>
                          <button
                            type="button"
                            aria-pressed={commentIsInternal}
                            onClick={() => setCommentIsInternal(true)}
                          >
                            Internal note
                          </button>
                        </div>
                      )}
                      <div className="issue-view-field">
                        <label htmlFor="issue-view-reply" className="issue-view-sr-only">Message</label>
                        <textarea
                          id="issue-view-reply"
                          name="content"
                          rows={3}
                          value={comment.content}
                          onChange={handleCommentChange}
                          disabled={!canInteractWithNotes}
                          placeholder={
                            commentIsInternal
                              ? 'Only ticket handlers can see this note'
                              : 'Write a reply...'
                          }
                        />
                        <div className="issue-view-acts">
                          <button
                            type="submit"
                            className="issue-view-btn issue-view-btn--pri"
                            disabled={savingComment || !canInteractWithNotes}
                          >
                            {savingComment ? 'Posting...' : commentIsInternal ? 'Save note' : 'Send reply'}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </section>

                <section className="issue-view-card">
                  <h2 className="issue-view-activity-title">
                    Activity log
                    <span className="issue-view-activity-count">
                      {Array.isArray(task.activities) ? task.activities.length : 0}
                    </span>
                  </h2>
                  {Array.isArray(task.activities) && task.activities.length > 0 ? (
                    <div
                      className="issue-view-activity-scroll"
                      role="region"
                      aria-label="Activity history"
                      tabIndex={0}
                    >
                      <ul className="issue-view-log">
                        {[...task.activities]
                          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                          .map((activity, idx) => {
                            const details = activity?.details && typeof activity.details === 'object'
                              ? activity.details
                              : {};
                            const action = String(activity?.action || '').toLowerCase();
                            let title = capitalize(action.replace(/_/g, ' ')) || 'Activity';
                            if (action.includes('status') || details.status || details.to_status || details.new_status) {
                              const next = details.status || details.to_status || details.new_status;
                              title = next ? `Status updated to ${capitalize(String(next))}` : 'Status updated';
                            } else if (action === 'created' || action === 'ticket_created') {
                              title = 'Ticket created';
                            } else if (action === 'reassigned') {
                              title = 'Ticket reassigned';
                            } else if (action.includes('comment') || action === 'note_added') {
                              title = details.is_internal ? 'Internal note added' : 'Reply added';
                            }
                            const body = typeof details.notes === 'string' && details.notes.trim()
                              ? details.notes.trim()
                              : typeof activity?.notes === 'string' && activity.notes.trim()
                                ? activity.notes.trim()
                                : '';
                            const performer = activity?.performed_by
                              ? getUserDisplayName(activity.performed_by)
                              : 'System';
                            return (
                              <li key={activity.id || `${action}-${idx}`} className="issue-view-log-item">
                                <div className="issue-view-log-head">
                                  <b>{title}</b>
                                  <span className="issue-view-muted issue-view-sm">{formatDate(activity.created_at)}</span>
                                </div>
                                {body && <p className="issue-view-log-body">{body}</p>}
                                <div className="issue-view-muted issue-view-sm">{performer}</div>
                              </li>
                            );
                          })}
                      </ul>
                    </div>
                  ) : (
                    <p className="issue-view-muted">No activity yet.</p>
                  )}
                </section>

                {activityAttachments.length > 0 && (
                  <section className="issue-view-card">
                    <h2>Activity attachments</h2>
                    <ul className="issue-view-attach-list">
                      {activityAttachments.map((a) => {
                        const rawType = a.file_type || '';
                        const shortType = rawType.includes('/') ? rawType.split('/')[1] : rawType;
                        const displayName = a.description || a.file_name;
                        return (
                          <li key={a.id} className="issue-view-attach-row">
                            <span>
                              <span className="issue-view-pill" style={{ marginRight: 8 }}>{shortType ? shortType.toUpperCase() : 'FILE'}</span>
                              <a href={getAttachmentHref(a.file_url)} target="_blank" rel="noreferrer">{displayName}</a>
                            </span>
                            {canDeleteAttachment && (
                              <button type="button" className="issue-view-attach-remove" onClick={() => handleRemoveAttachment(a.id)}>Remove</button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}

                {canDeleteAttachment && (
                  <section className="issue-view-card">
                    <details className="issue-view-collapsible">
                      <summary>Add attachment</summary>
                      <form onSubmit={addAttachment} className="issue-view-field">
                        <label>Attach file</label>
                        <input
                          type="file"
                          onChange={handleAttachmentChange}
                          disabled={savingAttachment}
                        />
                        <label style={{ marginTop: 10 }}>Name</label>
                        <input
                          type="text"
                          placeholder="Attachment name"
                          value={attachment.name}
                          onChange={handleAttachmentNameChange}
                          disabled={savingAttachment}
                        />
                        <div className="issue-view-acts">
                          <button type="submit" className="issue-view-btn" disabled={savingAttachment || !attachment.file}>
                            {savingAttachment ? 'Uploading...' : 'Upload'}
                          </button>
                        </div>
                      </form>
                    </details>
                  </section>
                )}
              </div>

              <aside className="issue-view-stack issue-view-side">
                {canManageTicketStatus && (
                  <section className="issue-view-card">
                    <h2>Manage</h2>
                    {canManageTicketStatus && (
                      <div className="issue-view-field">
                        <label htmlFor="issue-view-status">Status</label>
                        <select
                          id="issue-view-status"
                          value={statusLower}
                          onChange={(event) => handleInlineStatusChange(event.target.value)}
                          disabled={statusUpdating}
                        >
                          {inlineStatusGroups.map((step) => (
                            <optgroup key={step.label} label={step.label}>
                              {step.options.length > 0 ? (
                                step.options.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {getTicketStatusOptionLabel(option.value, statusLower)}
                                  </option>
                                ))
                              ) : (
                                <option
                                  value={`unavailable-${step.label}`}
                                  disabled
                                >
                                  {step.label === 'Assigned'
                                    ? 'Set an assignee above'
                                    : 'Not available from this status'}
                                </option>
                              )}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                    )}
                    {canManageTicketAssignees && (
                      <>
                        <SearchableMultiSelect
                          label="Assigned to"
                          value={assignmentUsers}
                          onSelect={handleAssignmentChange}
                          apiEndpoint="/users/options"
                          apiParams={assigneeSearchParams}
                          valueKey="id"
                          displayKey="full_name"
                          placeholder="Search assignees"
                          minSearchLength={1}
                          disabled={assignmentSaving}
                          className="issue-view-assignee-select"
                        />
                        {assignmentDirty && (
                          <button
                            type="button"
                            className="issue-view-btn issue-view-btn--pri issue-view-assignee-save"
                            onClick={() => handleSaveAssignment()}
                            disabled={assignmentSaving}
                          >
                            {assignmentSaving
                              ? assignmentUsers.length === 0
                                ? 'Removing...'
                                : 'Saving...'
                              : assignmentUsers.length === 0
                                ? 'Remove assignment'
                                : 'Save assignment'}
                          </button>
                        )}
                        {!assignmentDirty && assignmentUsers.length > 0 && (
                          <button
                            type="button"
                            className="issue-view-btn issue-view-btn--warn issue-view-assignee-remove"
                            onClick={() => handleSaveAssignment([])}
                            disabled={assignmentSaving}
                          >
                            {assignmentSaving ? 'Removing...' : 'Remove assignment'}
                          </button>
                        )}
                      </>
                    )}
                    {isTicketManager &&
                      !isCurrentUserTicketReporter &&
                      !['completed', 'closed', 'cancelled'].includes(statusLower) && (
                        <button
                          type="button"
                          className="issue-view-btn issue-view-btn--warn issue-view-escalate"
                          onClick={handleEscalate}
                          disabled={escalationSaving}
                        >
                          {escalationSaving ? 'Requesting...' : 'Escalate'}
                        </button>
                      )}
                  </section>
                )}
                {(firstResponseTargetMinutes > 0 || resolutionTargetMinutes > 0) && (
                  <section className="issue-view-card">
                    <h2>Time targets</h2>
                    <dl>
                      {firstResponseTargetMinutes > 0 && (
                        <>
                          <dt>First response</dt>
                          <dd>
                            {formatWorkingDuration(firstResponseElapsedMinutes)} of{' '}
                            {helpRequestFields.firstResponseTarget}
                          </dd>
                        </>
                      )}
                      {resolutionTargetMinutes > 0 && (
                        <>
                          <dt>Resolution</dt>
                          <dd>
                            {formatWorkingDuration(resolutionElapsedMinutes)} of{' '}
                            {helpRequestFields.resolutionTarget}
                          </dd>
                        </>
                      )}
                    </dl>
                    {resolutionTargetMinutes > 0 && (
                      <div
                        className={`issue-view-track${resolutionRemainingMinutes < 0 ? ' issue-view-track--late' : ''}`}
                        role="progressbar"
                        aria-label="Resolution target progress"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={resolutionProgressPercent}
                      >
                        <span
                          style={{
                            width: `${resolutionProgressPercent}%`,
                          }}
                        />
                      </div>
                    )}
                    <p className="issue-view-sm issue-view-muted issue-view-sla-note">
                      {WAITING_TICKET_STATUSES.has(statusLower)
                        ? 'Paused while waiting on the user or vendor'
                        : 'Counted in working hours'}
                    </p>
                  </section>
                )}

                <section className="issue-view-card">
                  <h2>Details</h2>
                  <dl>
                    <dt>Department</dt>
                    <dd>{REQUEST_QUEUES[task.department]?.label || capitalize(task.department) || '?'}</dd>
                    {helpRequestFields.category && (<><dt>Category</dt><dd>{helpRequestFields.category}</dd></>)}
                    {helpRequestFields.problem && (<><dt>Problem</dt><dd>{helpRequestFields.problem}</dd></>)}
                    {helpRequestFields.location && (<><dt>Location</dt><dd>{helpRequestFields.location}</dd></>)}
                    {helpRequestFields.hasMetadata && affectsLabel && (
                      <>
                        <dt>Affects</dt>
                        <dd>{affectsLabel}</dd>
                      </>
                    )}
                    {!canManageTicketAssignees && (
                      <>
                        <dt>Assigned to</dt>
                        <dd>{primaryAssigneeName || 'Unassigned'}</dd>
                      </>
                    )}
                  </dl>
                </section>

                {hasApprovalPanel && (
                  <section className="issue-view-card">
                    <h2>Approval</h2>
                    <ul className="issue-view-attach-list">
                      {approvalRows.map((row) => (
                        <li key={row.id} className="issue-view-attach-row">
                          <span>{row.name}</span>
                          <span className={`issue-view-pill ${row.decision === 'approved' ? 'issue-view-pill--good' : row.decision === 'rejected' ? 'issue-view-pill--bad' : 'issue-view-pill--warnp'}`}>
                            {row.decisionLabel}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {!isApproverView && (relatedLoading || relatedTasks.length > 0) && (
                  <section className="issue-view-card">
                    <h2>Related tickets</h2>
                    {relatedLoading && <p className="issue-view-muted">Loading related tickets...</p>}
                    {!relatedLoading && relatedTasks.length > 0 && (
                      <ul className="issue-view-attach-list">
                        {relatedTasks.map((t) => (
                          <li key={t.id}>
                            <button
                              type="button"
                              className="issue-view-link"
                              onClick={() => {
                                if (isModal && onOpenRelatedTask) { onOpenRelatedTask(t.id); return; }
                                navigate(`/complaints/view/${t.id}?request=help`);
                              }}
                            >
                              {t.title}
                            </button>
                            <div className="issue-view-sm issue-view-muted">{getStatusBadge(t.status, (t.assigned_user_ids || []).length > 0 || (t.assigned_users_meta || []).length > 0)} {capitalize(t.department)}</div>
                          </li>
                        ))}
                      </ul>
                    )}
                    {!relatedLoading && relatedTasks.length === 0 && <p className="issue-view-muted">No related tickets</p>}
                  </section>
                )}
              </aside>
            </div>
          </>
        )}
      </div>
    </>
  );
};

export default ViewTask;
