import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../../../../utils/axios';
import { toast } from 'react-toastify';
import {
  FiPlus,
  FiX,
  FiCornerDownRight,
  FiEdit2,
  FiTrash2,
  FiCheckCircle,
  FiCircle,
  FiClock,
  FiAlertCircle,
  FiChevronDown,
  FiChevronRight,
  FiUser,
  FiEye,
  FiPlay,
  FiSend,
  FiCheck,
  FiLock,
  FiRotateCcw,
  FiShield,
  FiTool,
  FiLayers,
  FiCalendar,
  FiList,
} from 'react-icons/fi';
import AddEditSubtaskModal from './AddEditSubtaskModal';
import { startOfDayPkt } from '../../../../utils/pakistanTime';
import './TaskSubtasksList.css';

const PRIORITY_COLORS = {
  low: { bg: '#f1f5f9', color: '#475569', label: 'Low', border: '#cbd5e1' },
  medium: { bg: '#fef3c7', color: '#b45309', label: 'Medium', border: '#fde68a' },
  high: { bg: '#fed7aa', color: '#c2410c', label: 'High', border: '#fdba74' },
  critical: { bg: '#fee2e2', color: '#b91c1c', label: 'Critical', border: '#fca5a5' },
};

const STATUS_CONFIG = {
  open: { label: 'Assigned', color: '#0284c7', bg: '#e0f2fe', border: '#bae6fd' },
  in_progress: { label: 'In Progress', color: '#d97706', bg: '#fef3c7', border: '#fde68a' },
  blocked: { label: 'Blocked', color: '#dc2626', bg: '#fee2e2', border: '#fca5a5' },
  paused: { label: 'Paused', color: '#ea580c', bg: '#ffedd5', border: '#fed7aa' },
  pending_approval: { label: 'Pending Approval', color: '#7c3aed', bg: '#ede9fe', border: '#ddd6fe' },
  approved: { label: 'Approved', color: '#16a34a', bg: '#dcfce7', border: '#bbf7d0' },
  rejected: { label: 'Rejected', color: '#dc2626', bg: '#fee2e2', border: '#fca5a5' },
  cancelled: { label: 'Cancelled', color: '#4b5563', bg: '#f3f4f6', border: '#e5e7eb' },
  completed: { label: 'Completed', color: '#16a34a', bg: '#dcfce7', border: '#bbf7d0' },
  closed: { label: 'Closed', color: '#4b5563', bg: '#f3f4f6', border: '#e5e7eb' },
};

const parseMovProgress = (notes = '') => {
  const indicesMatch = notes.match(/\[indices:([^\]]*)\]/);
  const ownershipMatch = notes.match(/\[ownership:([^\]]*)\]/);
  return {
    indices: new Set(
      (indicesMatch?.[1] || '')
        .split(',')
        .filter(Boolean)
        .map(Number)
        .filter(Number.isInteger),
    ),
    ownership: Object.fromEntries(
      (ownershipMatch?.[1] || '')
        .split(',')
        .filter(Boolean)
        .map((pair) => pair.split('=').map(Number))
        .filter(([index, userId]) => Number.isInteger(index) && Number.isInteger(userId)),
    ),
  };
};

const getMovNoteText = (notes = '') =>
  notes.replace(/\s*\[indices:[^\]]*\](?:\[ownership:[^\]]*\])?/, '').trim();

const formatMovProgress = (noteText, indices, ownership) => {
  const ownershipText = Object.entries(ownership)
    .filter(([index]) => indices.has(Number(index)))
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([index, userId]) => `${index}=${userId}`)
    .join(',');
  const checkedIndices = [...indices].sort((left, right) => left - right).join(',');
  return `${noteText}${noteText ? ' ' : ''}[indices:${checkedIndices}]${
    ownershipText ? `[ownership:${ownershipText}]` : ''
  }`;
};

const TaskSubtasksList = ({
  isOpen = true,
  embedded = false,
  onClose,
  taskId,
  taskTitle = '',
  workflowType = 'standard',
  subtasksTree = [],
  allSubtasks = [],
  totalCount = 0,
  completedCount = 0,
  taskPermissions = {},
  isCurrentUserCreator = false,
  isCurrentUserAssignee = false,
  currentUser = null,
  contextParentSubtask = null,
  onSubtasksChanged,
  onCloseSection,
}) => {
  const navigate = useNavigate();
  const handleClose = onClose || onCloseSection;

  const currentUserId = Number(currentUser?.id);
  const isSuperAdmin =
    String(currentUser?.role || '').toLowerCase() === 'super_admin' ||
    String(currentUser?.role || '').toLowerCase() === 'admin';

  // Role definitions matching main task view
  const isCreatorRole = isCurrentUserCreator || isSuperAdmin;
  const isTaskAssignee = isCurrentUserAssignee;
  const canCreateSubtasks = () =>
    taskPermissions.canCreate === true ||
    (isCreatorRole && taskPermissions.canUpdate === true);
  const isApprovalWorkflow =
    String(workflowType || '').toLowerCase() === 'approval_required';

  // Filter tab state ('all' | 'my' | 'in_progress' | 'blocked')
  const [filterTab, setFilterTab] = useState('all');

  // Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubtask, setEditingSubtask] = useState(null);
  const [assignmentOnly, setAssignmentOnly] = useState(false);
  const [defaultParentId, setDefaultParentId] = useState(null);
  const [collapsedNodes, setCollapsedNodes] = useState({});
  const [expandedDesc, setExpandedDesc] = useState({});
  const [expandedWorkPanel, setExpandedWorkPanel] = useState({});
  const [actionLoadingId, setActionLoadingId] = useState(null);

  // Quick inline notes state for work remarks
  const [quickNotes, setQuickNotes] = useState({});
  const [savingNoteId, setSavingNoteId] = useState(null);

  useEffect(() => {
    if (!isOpen || embedded) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !modalOpen) {
        if (handleClose) handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, embedded, modalOpen, handleClose]);

  // Helper to determine if a subtask is assigned to the current user
  const isSubtaskAssignedToMe = (st) => {
    if (!currentUserId || !st) return false;
    const assignedIds = Array.isArray(st.assigned_user_ids)
      ? st.assigned_user_ids.map(Number)
      : [];
    if (assignedIds.includes(currentUserId)) return true;
    if (Array.isArray(st.assigned_users_meta)) {
      if (st.assigned_users_meta.some((m) => Number(m.user_id) === currentUserId)) {
        return true;
      }
    }
    // If subtask has no specific assignees, all assignees of the main task inherit it!
    const hasSpecificAssignees =
      assignedIds.length > 0 ||
      (Array.isArray(st.assigned_users_meta) && st.assigned_users_meta.length > 0);
    if (!hasSpecificAssignees && isTaskAssignee) {
      return true;
    }
    return false;
  };

  const canAssignSubtask = (subtask = null) => {
    if (taskPermissions.canAssign === true) return true;
    if (taskPermissions.canUpdate !== true) return false;
    if (isTaskAssignee && !isCreatorRole) return false;
    return !subtask || !isSubtaskAssignedToMe(subtask) || isCreatorRole;
  };

  // Subtasks assigned to the logged-in user
  const myAssignedSubtasks = useMemo(() => {
    if (!Array.isArray(allSubtasks)) return [];
    return allSubtasks.filter((st) => isSubtaskAssignedToMe(st));
  }, [allSubtasks, currentUserId, isTaskAssignee]);

  // Overall Metrics
  const percentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const inProgressCount = useMemo(
    () => allSubtasks.filter((s) => s.status === 'in_progress').length,
    [allSubtasks],
  );
  const blockedCount = useMemo(
    () => allSubtasks.filter((s) => s.status === 'blocked').length,
    [allSubtasks],
  );
  const closedCount = useMemo(
    () => allSubtasks.filter((s) => s.status === 'closed').length,
    [allSubtasks],
  );
  const openCount = useMemo(
    () => allSubtasks.filter((s) => s.status === 'open' || !s.status).length,
    [allSubtasks],
  );

  // Personal Assignee Metrics
  const myTotalCount = myAssignedSubtasks.length;
  const myCompletedCount = useMemo(
    () =>
      myAssignedSubtasks.filter(
        (s) => s.status === 'completed' || s.status === 'closed',
      ).length,
    [myAssignedSubtasks],
  );

  // Handlers
  const handleOpenDetail = (subtask) => {
    if (subtask?.id) {
      navigate(`/tasks/view/subtask-${subtask.id}`);
    }
  };

  const handleOpenAddRoot = () => {
    if (!canCreateSubtasks()) return;
    if (contextParentSubtask?.depth >= 3) {
      toast.error('Maximum nesting depth of 4 levels reached. Cannot add deeper subtasks.');
      return;
    }
    setEditingSubtask(null);
    setDefaultParentId(contextParentSubtask?.id || null);
    setModalOpen(true);
  };

  const handleOpenAddChild = (parentSubtask) => {
    if (!canCreateSubtasks()) return;
    if (parentSubtask.depth >= 3) {
      toast.error('Maximum nesting depth of 4 levels reached. Cannot add deeper subtasks.');
      return;
    }
    setEditingSubtask(null);
    setDefaultParentId(parentSubtask.id);
    setModalOpen(true);
  };

  const handleOpenEdit = (subtask) => {
    const assignedToMe = isSubtaskAssignedToMe(subtask);
    if (
      taskPermissions.canUpdate !== true ||
      (assignedToMe && !isCreatorRole)
    ) return;
    setAssignmentOnly(false);
    setEditingSubtask(subtask);
    setDefaultParentId(null);
    setModalOpen(true);
  };

  const handleOpenAssignment = (subtask) => {
    if (!canAssignSubtask(subtask)) return;
    setAssignmentOnly(true);
    setEditingSubtask(subtask);
    setDefaultParentId(null);
    setModalOpen(true);
  };

  const toggleCollapse = (id) => {
    setCollapsedNodes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleDesc = (id) => {
    setExpandedDesc((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleWorkPanel = (id) => {
    setExpandedWorkPanel((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Status transition handler matching main task view rules
  const handleUpdateStatus = async (subtask, nextStatus, forceReason = null) => {
    const assignedToMe = isSubtaskAssignedToMe(subtask);
    const isCreatorOnlyAction =
      nextStatus === 'closed' ||
      ((subtask.status === 'closed' || subtask.status === 'completed') &&
        nextStatus !== subtask.status);
    if (!assignedToMe && !(isCreatorRole && isCreatorOnlyAction)) {
      toast.error('You are not authorized to change this subtask status.');
      return;
    }

    let transitionReason = forceReason;
    if (
      isCreatorOnlyAction &&
      ['in_progress', 'open'].includes(nextStatus) &&
      !transitionReason
    ) {
      transitionReason = window.prompt(
        `Please enter a reason for reopening "${subtask.title}":`,
      );
      if (transitionReason === null) return;
      if (!transitionReason.trim()) {
        toast.error('A reason is required to reopen a subtask.');
        return;
      }
    }

    let forceComplete = false;
    // Restriction: Cannot complete subtask if child subtasks are incomplete
    if (nextStatus === 'completed' || nextStatus === 'closed') {
      const incompleteNested = allSubtasks.filter(
        (s) =>
          s.parent_subtask_id === subtask.id &&
          s.status !== 'completed' &&
          s.status !== 'closed',
      );
      if (incompleteNested.length > 0) {
        if (!isSuperAdmin) {
          toast.error(
            `Cannot complete subtask because ${incompleteNested.length} nested child subtask(s) are incomplete.`,
          );
          return;
        }
        forceComplete = window.confirm(
          `This subtask has ${incompleteNested.length} incomplete child subtask(s). Force completion?`,
        );
        if (!forceComplete) return;
      }
    }

    // Restriction: Only Creator or Admin can formally CLOSE a subtask
    if (nextStatus === 'closed' && !isCreatorRole) {
      toast.error('Only the task creator or administrator can formally close a subtask.');
      return;
    }

    // Restriction: Only Creator or Admin can REOPEN a closed subtask
    if (subtask.status === 'closed' && nextStatus !== 'closed' && !isCreatorRole) {
      toast.error('Only the task creator or administrator can reopen a closed subtask.');
      return;
    }

    setActionLoadingId(subtask.id);
    try {
      const payload = { status: nextStatus };
      if (transitionReason) payload.reason = transitionReason.trim();
      if (forceComplete) payload.force_complete = true;

      await axiosInstance.post(
        `/tasks/${taskId}/subtasks/${subtask.id}/status-transition`,
        payload,
      );
      toast.success(`Subtask status updated to ${STATUS_CONFIG[nextStatus]?.label || nextStatus}`);
      if (onSubtasksChanged) onSubtasksChanged();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update subtask status.';
      toast.error(msg);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Assignee: Block with prompt (matches BLOCK in main task view)
  const handleReportBlocker = async (subtask) => {
    const reason = window.prompt(
      `Please enter reason for blocking "${subtask.title}":`,
      getMovNoteText(subtask.last_progress_notes || ''),
    );
    if (reason === null) return;
    await handleUpdateStatus(subtask, 'blocked', reason.trim() || 'Work is currently blocked');
  };

  // Assignee: Update Progress Percentage Slider
  const handleUpdateProgressPercent = async (subtask, newPercent) => {
    if (!isSubtaskAssignedToMe(subtask)) return;
    setActionLoadingId(subtask.id);
    try {
      const isApprovalStatus =
        isApprovalWorkflow &&
        ['in_progress', 'approved'].includes(subtask.status);
      const nextStatus =
        newPercent === 100 && isApprovalStatus
          ? subtask.status === 'approved'
            ? 'completed'
            : 'pending_approval'
          : newPercent === 100 && subtask.status === 'in_progress'
            ? 'completed'
            : subtask.status === 'open'
              ? 'in_progress'
              : subtask.status;

      await axiosInstance.patch(`/tasks/${taskId}/subtasks/${subtask.id}`, {
        progress: newPercent,
        status: nextStatus,
      });
      toast.success(`Progress updated to ${newPercent}%`);
      if (onSubtasksChanged) onSubtasksChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update progress.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Assignee: Save Progress Work Remark
  const handleSaveQuickNote = async (subtask) => {
    if (!isSubtaskAssignedToMe(subtask)) return;
    const noteText = (quickNotes[subtask.id] || '').trim();
    if (!noteText) {
      toast.info('Please enter a note or remark to save.');
      return;
    }
    setSavingNoteId(subtask.id);
    try {
      const { indices, ownership } = parseMovProgress(
        subtask.last_progress_notes || '',
      );
      const noteWithProgress = Array.isArray(subtask.mov_items) && subtask.mov_items.length > 0
        ? formatMovProgress(noteText, indices, ownership)
        : noteText;
      await axiosInstance.patch(`/tasks/${taskId}/subtasks/${subtask.id}`, {
        last_progress_notes: noteWithProgress,
      });
      toast.success('Work remark saved');
      setQuickNotes((prev) => ({ ...prev, [subtask.id]: '' }));
      if (onSubtasksChanged) onSubtasksChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save remarks.');
    } finally {
      setSavingNoteId(null);
    }
  };

  // Toggle Deliverable item checkbox
  const handleToggleDeliverable = async (subtask, itemIndex) => {
    if (!isSubtaskAssignedToMe(subtask) || !Array.isArray(subtask.mov_items)) return;
    const { indices, ownership } = parseMovProgress(
      subtask.last_progress_notes || '',
    );
    if (indices.has(itemIndex) && ownership[itemIndex] &&
        Number(ownership[itemIndex]) !== currentUserId) {
      toast.error('You cannot change a deliverable completed by another assignee.');
      return;
    }
    const nextIndices = new Set(indices);
    const nextOwnership = { ...ownership };
    if (nextIndices.has(itemIndex)) {
      nextIndices.delete(itemIndex);
      delete nextOwnership[itemIndex];
    } else {
      nextIndices.add(itemIndex);
      nextOwnership[itemIndex] = currentUserId;
    }
    const noteText = getMovNoteText(subtask.last_progress_notes || '');
    const nextNotes = formatMovProgress(noteText, nextIndices, nextOwnership);
    setActionLoadingId(subtask.id);
    try {
      await axiosInstance.patch(`/tasks/${taskId}/subtasks/${subtask.id}`, {
        last_progress_notes: nextNotes,
      });
      if (onSubtasksChanged) onSubtasksChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update deliverable item.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Delete Subtask (Restrictive)
  const handleDelete = async (subtask) => {
    const assignedToMe = isSubtaskAssignedToMe(subtask);
    if (
      taskPermissions.canDelete !== true ||
      (assignedToMe && !isCreatorRole)
    ) {
      toast.error('You do not have permission to delete this subtask.');
      return;
    }

    if (Array.isArray(subtask.children) && subtask.children.length > 0) {
      toast.error(
        `Cannot delete subtask because it contains ${subtask.children.length} nested child subtask(s). Please delete or reassign them first.`,
      );
      return;
    }

    if (!window.confirm(`Are you sure you want to delete subtask "${subtask.title}"?`)) {
      return;
    }

    setActionLoadingId(subtask.id);
    try {
      await axiosInstance.delete(`/tasks/${taskId}/subtasks/${subtask.id}`);
      toast.success(`Subtask "${subtask.title}" deleted`);
      if (onSubtasksChanged) onSubtasksChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete subtask.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const formatSubtaskDate = (dateStr) => {
    if (!dateStr) return '';
    try {
      const raw = String(dateStr).trim();
      if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
        const [y, m, d] = raw.slice(0, 10).split('-').map(Number);
        return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
        });
      }
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return raw.split('T')[0];
      return d.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        timeZone: 'Asia/Karachi',
      });
    } catch {
      return String(dateStr).split('T')[0];
    }
  };

  // Helper for due badge - Displays due date and urgency, never duplicates the status label
  const renderDueBadge = (dueDateStr, isDone) => {
    if (!dueDateStr) return null;
    const raw = String(dueDateStr).trim();
    let due;
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
      const [y, m, d] = raw.slice(0, 10).split('-').map(Number);
      due = new Date(y, m - 1, d);
    } else {
      due = new Date(dueDateStr);
    }
    const today = startOfDayPkt(new Date());
    due.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((due - today) / (1000 * 60 * 60 * 24));
    const formattedDate = formatSubtaskDate(dueDateStr);

    if (isDone) {
      return (
        <span className="subtask-due-chip done" title={`Due Date: ${dueDateStr.split('T')[0]}`}>
          <FiCalendar size={11} /> Due {formattedDate}
        </span>
      );
    }
    if (diffDays < 0) {
      return (
        <span className="subtask-due-chip overdue" title={`Due Date: ${dueDateStr.split('T')[0]}`}>
          <FiAlertCircle size={11} /> Overdue ({Math.abs(diffDays)}d)
        </span>
      );
    }
    if (diffDays === 0) {
      return (
        <span className="subtask-due-chip today" title={`Due Date: ${dueDateStr.split('T')[0]}`}>
          <FiClock size={11} /> Due Today
        </span>
      );
    }
    return (
      <span className="subtask-due-chip pending" title={`Due Date: ${dueDateStr.split('T')[0]}`}>
        <FiCalendar size={11} /> Due {formattedDate}
      </span>
    );
  };

  // ==========================================
  // RENDER: SUBTASK NODE (Tree item)
  // ==========================================
  const renderSubtaskNode = (node) => {
    // Filter matching (if user clicked quick filter tabs)
    if (filterTab === 'my' && !isSubtaskAssignedToMe(node)) {
      // If it doesn't match, check if any of its children match
      const hasMatchingChild = (c) =>
        isSubtaskAssignedToMe(c) || (Array.isArray(c.children) && c.children.some(hasMatchingChild));
      if (!Array.isArray(node.children) || !node.children.some(hasMatchingChild)) {
        return null;
      }
    }
    if (filterTab === 'in_progress' && node.status !== 'in_progress') {
      const hasMatchingChild = (c) =>
        c.status === 'in_progress' || (Array.isArray(c.children) && c.children.some(hasMatchingChild));
      if (!Array.isArray(node.children) || !node.children.some(hasMatchingChild)) {
        return null;
      }
    }
    if (filterTab === 'open' && node.status !== 'open' && node.status) {
      const hasMatchingChild = (c) =>
        (c.status === 'open' || !c.status) || (Array.isArray(c.children) && c.children.some(hasMatchingChild));
      if (!Array.isArray(node.children) || !node.children.some(hasMatchingChild)) {
        return null;
      }
    }
    if (filterTab === 'completed' && node.status !== 'completed' && node.status !== 'closed') {
      const hasMatchingChild = (c) =>
        (c.status === 'completed' || c.status === 'closed') || (Array.isArray(c.children) && c.children.some(hasMatchingChild));
      if (!Array.isArray(node.children) || !node.children.some(hasMatchingChild)) {
        return null;
      }
    }
    if (filterTab === 'blocked' && node.status !== 'blocked') {
      const hasMatchingChild = (c) =>
        c.status === 'blocked' || (Array.isArray(c.children) && c.children.some(hasMatchingChild));
      if (!Array.isArray(node.children) || !node.children.some(hasMatchingChild)) {
        return null;
      }
    }

    const hasChildren = Array.isArray(node.children) && node.children.length > 0;
    const isCollapsed = collapsedNodes[node.id] === true;
    const isCompleted = node.status === 'completed';
    const isClosed = node.status === 'closed';
    const isCancelled = node.status === 'cancelled';
    const isBlocked = node.status === 'blocked';
    const isPaused = node.status === 'paused';
    const isInProgress = node.status === 'in_progress';
    const isOpenStatus = node.status === 'open' || !node.status;

    const priorityMeta = PRIORITY_COLORS[node.priority] || PRIORITY_COLORS.medium;
    const statusMeta = STATUS_CONFIG[node.status] || STATUS_CONFIG.open;
    const isLoading = actionLoadingId === node.id;
    const isDescExpanded = expandedDesc[node.id] === true;
    const isWorkPanelOpen = expandedWorkPanel[node.id] === true;
    const levelNumber = (node.depth || 1) + 1;

    const assignedToMe = isSubtaskAssignedToMe(node);
    const hasAssigneeActions = assignedToMe;
    const canEditSubtask =
      taskPermissions.canUpdate === true &&
      (!isTaskAssignee || isCreatorRole) &&
      (!assignedToMe || isCreatorRole);
    const canDeleteSubtask =
      taskPermissions.canDelete === true &&
      (!isTaskAssignee || isCreatorRole) &&
      (!assignedToMe || isCreatorRole);
    const { indices: checkedMovIndices } = parseMovProgress(
      node.last_progress_notes || '',
    );

    return (
      <div
        key={node.id}
        className={`subtask-node-wrapper depth-${node.depth || 1} ${isCompleted ? 'is-completed' : ''} ${isClosed ? 'is-closed' : ''}`}
      >
        <div className={`subtask-item-card ${assignedToMe ? 'assigned-to-me-card' : ''}`}>
          <div className="subtask-item-left">
            {hasChildren ? (
              <button
                type="button"
                className="subtask-collapse-btn"
                onClick={() => toggleCollapse(node.id)}
                title={isCollapsed ? 'Expand child subtasks' : 'Collapse child subtasks'}
                aria-label="Toggle nested"
              >
                {isCollapsed ? <FiChevronRight size={14} /> : <FiChevronDown size={14} />}
              </button>
            ) : (
              <span className="subtask-tree-guide" />
            )}

            <span className="subtask-level-tag">L{levelNumber}</span>

            <div className="subtask-text-block">
              <div className="subtask-title-line">
                <span
                  role="button"
                  tabIndex={0}
                  className={`subtask-title-text ${isCompleted || isClosed ? 'subtask-title-completed' : ''} clickable`}
                  title="Click to view details"
                  onClick={() => handleOpenDetail(node)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenDetail(node);
                    }
                  }}
                >
                  {node.title}
                </span>

                {assignedToMe && (
                  <span className="badge-assigned-to-you">Assigned to You</span>
                )}
              </div>

              {node.description && (
                <div className="subtask-desc-wrap">
                  <p className={`subtask-desc-text ${isDescExpanded ? 'expanded' : ''}`}>
                    {node.description}
                  </p>
                  {node.description.length > 70 && (
                    <button
                      type="button"
                      className="subtask-desc-more-btn"
                      onClick={() => toggleDesc(node.id)}
                    >
                      {isDescExpanded ? 'Show less' : 'Show more'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="subtask-item-right">
            {/* Priority Badge */}
            <span
              className="subtask-priority-badge"
              style={{
                background: priorityMeta.bg,
                color: priorityMeta.color,
                border: `1px solid ${priorityMeta.border}`,
              }}
            >
              {priorityMeta.label}
            </span>

            {/* Status Badge (Shown once) */}
            <span
              className="subtask-status-badge"
              style={{
                background: statusMeta.bg,
                color: statusMeta.color,
                border: `1px solid ${statusMeta.border}`,
              }}
            >
              {isCompleted ? <FiCheck size={11} style={{ marginRight: 3 }} /> : null}
              {statusMeta.label}
            </span>

            {/* Due Date (Displays calendar & date, never duplicates status) */}
            {renderDueBadge(node.due_date, isCompleted || isClosed)}

            {/* Assignees avatars */}
            {Array.isArray(node.assigned_users_meta) && node.assigned_users_meta.length > 0 && (
              <div className="subtask-assignees-group" title="Assignees">
                {node.assigned_users_meta.slice(0, 2).map((u, i) => {
                  const initial = (u.first_name || u.name || 'U')[0].toUpperCase();
                  return (
                    <span
                      key={i}
                      className="subtask-assignee-avatar"
                      title={u.first_name || u.name}
                    >
                      {initial}
                    </span>
                  );
                })}
                {node.assigned_users_meta.length > 2 && (
                  <span className="subtask-assignee-avatar more">
                    +{node.assigned_users_meta.length - 2}
                  </span>
                )}
              </div>
            )}

            {/* ========================================================= */}
            {/* ACTIONS: Set according to main task view for roles       */}
            {/* ========================================================= */}
            <div className="subtask-actions-group">
              {/* ASSIGNEE STATUS ACTIONS (Matches START, COMPLETE, BLOCK, PAUSE, RESUME) */}
              {hasAssigneeActions &&
                !isClosed &&
                !isCompleted &&
                !isCancelled &&
                !['pending_approval', 'approved'].includes(node.status) && (
                <>
                  {/* START: when OPEN / ASSIGNED */}
                  {isOpenStatus && (
                    <button
                      type="button"
                      className="subtask-btn-action subtask-btn--start"
                      onClick={() => handleUpdateStatus(node, 'in_progress')}
                      disabled={isLoading}
                      title="Start working on this subtask"
                    >
                      <FiPlay size={12} />
                      <span>Start</span>
                    </button>
                  )}

                  {/* Work status actions when IN_PROGRESS */}
                  {isInProgress && (
                    <>
                      {isApprovalWorkflow ? (
                        <button
                          type="button"
                          className="subtask-btn-action subtask-btn--complete"
                          onClick={() => handleUpdateStatus(node, 'pending_approval')}
                          disabled={isLoading}
                          title="Submit this subtask for approval"
                        >
                          <FiSend size={12} />
                          <span>Submit</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="subtask-btn-action subtask-btn--complete"
                          onClick={() => handleUpdateStatus(node, 'completed')}
                          disabled={isLoading}
                          title="Mark subtask as completed"
                        >
                          <FiCheck size={12} />
                          <span>Complete</span>
                        </button>
                      )}

                      <button
                        type="button"
                        className="subtask-btn-action subtask-btn--block"
                        onClick={() => handleReportBlocker(node)}
                        disabled={isLoading}
                        title="Report a blocker on this subtask"
                      >
                        <FiAlertCircle size={12} />
                        <span>Block</span>
                      </button>

                    </>
                  )}

                  {node.status === 'approved' && (
                    <button
                      type="button"
                      className="subtask-btn-action subtask-btn--complete"
                      onClick={() => handleUpdateStatus(node, 'completed')}
                      disabled={isLoading}
                      title="Mark the approved subtask as completed"
                    >
                      <FiCheck size={12} />
                      <span>Complete</span>
                    </button>
                  )}

                  {/* UNBLOCK / RESUME: when BLOCKED or PAUSED */}
                  {(isBlocked || isPaused) && (
                    <button
                      type="button"
                      className="subtask-btn-action subtask-btn--resume"
                      onClick={() => handleUpdateStatus(node, 'in_progress')}
                      disabled={isLoading}
                      title="Unblock and resume work"
                    >
                      <FiPlay size={12} />
                      <span>Resume</span>
                    </button>
                  )}

                  {/* Toggle inline work panel (progress & notes) */}
                  <button
                    type="button"
                    className={`subtask-action-icon-btn ${isWorkPanelOpen ? 'active' : ''}`}
                    onClick={() => toggleWorkPanel(node.id)}
                    title={isWorkPanelOpen ? 'Hide work progress panel' : 'Log work progress & notes'}
                  >
                    <FiTool size={13} />
                  </button>
                </>
              )}

              {/* CREATOR MANAGEMENT ACTIONS (Matches CLOSE, REOPEN, EDIT, DELETE) */}
              {isCreatorRole && (
                <>
                  {/* CLOSE: Creator only formally closes COMPLETED subtask */}
                  {isCompleted && (
                    <button
                      type="button"
                      className="subtask-btn-action subtask-btn--close"
                      onClick={() => handleUpdateStatus(node, 'closed')}
                      disabled={isLoading}
                      title="Formally close completed subtask (Creator only)"
                    >
                      <FiLock size={12} />
                      <span>Close</span>
                    </button>
                  )}

                  {/* REOPEN: Creator only reopens CLOSED or COMPLETED subtask */}
                  {(isCompleted || isClosed) && (
                    <button
                      type="button"
                      className="subtask-btn-action subtask-btn--reopen"
                      onClick={() => handleUpdateStatus(node, 'in_progress')}
                      disabled={isLoading}
                      title="Reopen subtask back to In Progress (Creator only)"
                    >
                      <FiRotateCcw size={12} />
                      <span>Reopen</span>
                    </button>
                  )}
                </>
              )}

              {/* ADD NESTED CHILD (+ Subtask): Users with create permission can add a step */}
              {canCreateSubtasks() && (node.depth || 1) < 3 && !isClosed && (
                <button
                  type="button"
                  className="subtask-action-btn subtask-action-btn--add"
                  onClick={() => handleOpenAddChild(node)}
                  title={`Add nested subtask under this (Level ${levelNumber + 1})`}
                >
                  <FiCornerDownRight size={13} />
                  <span>+ Subtask</span>
                </button>
              )}

              {/* EDIT: Creator or users with task update permission */}
              {canEditSubtask && !isClosed && (
                <button
                  type="button"
                  className="subtask-action-icon-btn"
                  onClick={() => handleOpenEdit(node)}
                  title="Edit Subtask details"
                >
                  <FiEdit2 size={13} />
                </button>
              )}

              {canAssignSubtask(node) && !isClosed && !isCompleted && !isCancelled && (
                <button
                  type="button"
                  className="subtask-action-icon-btn"
                  onClick={() => handleOpenAssignment(node)}
                  title="Manage subtask assignees"
                >
                  <FiUser size={13} />
                </button>
              )}

              {/* DELETE: Creator or users with task delete permission */}
              {canDeleteSubtask && (
                <button
                  type="button"
                  className="subtask-action-icon-btn subtask-action-icon-btn--danger"
                  onClick={() => handleDelete(node)}
                  title="Delete Subtask"
                  disabled={isLoading}
                >
                  <FiTrash2 size={13} />
                </button>
              )}

              {/* VIEW DETAILS MODAL */}
              <button
                type="button"
                className="subtask-action-icon-btn"
                onClick={() => handleOpenDetail(node)}
                title="View Full Subtask Details"
              >
                <FiEye size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* INLINE WORK & PROGRESS PANEL (When Assignee clicks Tool)  */}
        {/* ========================================================= */}
        {isWorkPanelOpen &&
          assignedToMe &&
          !isClosed &&
          !isCompleted &&
          !isCancelled &&
          !['pending_approval', 'approved'].includes(node.status) && (
          <div className="subtask-inline-work-panel">
            <div className="inline-work-header">
              <span className="inline-work-title">Work Progress & Deliverables ({node.title})</span>
              <span className="inline-work-pct">{node.progress || 0}% Complete</span>
            </div>

            {/* Slider */}
            <div className="inline-slider-row">
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                className="subtask-range-input"
                value={node.progress || 0}
                onChange={(e) => handleUpdateProgressPercent(node, Number(e.target.value))}
              />
              <div className="inline-pct-presets">
                {[25, 50, 75, 100].map((val) => (
                  <button
                    key={val}
                    type="button"
                    className={`pct-preset-btn ${Number(node.progress) === val ? 'active' : ''}`}
                    onClick={() => handleUpdateProgressPercent(node, val)}
                  >
                    {val}%
                  </button>
                ))}
              </div>
            </div>

            {/* Deliverables / MOV items if any */}
            {Array.isArray(node.mov_items) && node.mov_items.length > 0 && (
              <div className="inline-deliverables-list">
                <span className="deliverables-heading">Deliverables Checklist:</span>
                {node.mov_items.map((mItem, mIdx) => {
                  const isChecked = checkedMovIndices.has(mIdx);
                  const label = typeof mItem === 'string' ? mItem : mItem.title || mItem.label;
                  const ownerId = parseMovProgress(node.last_progress_notes || '').ownership[mIdx];
                  return (
                    <label key={mIdx} className="inline-deliverable-item">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleDeliverable(node, mIdx)}
                        disabled={
                          isLoading ||
                          (isChecked && ownerId && Number(ownerId) !== currentUserId)
                        }
                      />
                      <span className={isChecked ? 'deliverable-done' : ''}>{label}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Work remark note logger */}
            <div className="inline-note-logger">
              <input
                type="text"
                className="inline-note-input"
                placeholder="Log work accomplished or notes for the creator..."
                value={quickNotes[node.id] || ''}
                onChange={(e) =>
                  setQuickNotes((prev) => ({ ...prev, [node.id]: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSaveQuickNote(node);
                  }
                }}
              />
              <button
                type="button"
                className="inline-note-save-btn"
                onClick={() => handleSaveQuickNote(node)}
                disabled={savingNoteId === node.id}
              >
                <FiSend size={11} />
                <span>{savingNoteId === node.id ? 'Saving...' : 'Save Note'}</span>
              </button>
            </div>
            {node.last_progress_notes && (
              <p className="inline-last-note">
                <strong>Latest remark:</strong> {getMovNoteText(node.last_progress_notes)}
              </p>
            )}
          </div>
        )}

        {/* Nested Children */}
        {hasChildren && !isCollapsed && (
          <div className="subtask-nested-container">
            {node.children.map((child) => renderSubtaskNode(child))}
          </div>
        )}
      </div>
    );
  };

  if (isOpen === false) return null;

  const cardContent = (
    <div
      className={embedded ? "subtasks-embedded-card" : "subtasks-popup-card"}
      onClick={(e) => e.stopPropagation()}
      role={embedded ? "region" : "dialog"}
      aria-modal={embedded ? undefined : "true"}
    >
      {/* Popup / Embedded Header */}
      <div className="subtasks-popup-header">
        <div className="subtasks-popup-header-title-box">
          <div className="subtasks-popup-header-icon-wrap">
            <FiLayers size={18} />
          </div>
          <div>
            <h3 className="subtasks-popup-title">Subtasks &amp; Hierarchy</h3>
            <span className="subtask-popup-task-ref">
              Parent Task: <strong>{taskTitle || `#${taskId}`}</strong>
            </span>
          </div>
        </div>
        <div className="subtasks-header-actions-group">
          {canCreateSubtasks() && (
            <button
              type="button"
              className="subtask-add-btn"
              onClick={handleOpenAddRoot}
            >
              <FiPlus size={14} />
              <span>Add Subtask</span>
            </button>
          )}
          {!embedded && handleClose && (
            <button
              type="button"
              className="subtasks-popup-close-btn"
              onClick={handleClose}
              aria-label="Close subtasks popup"
            >
              <FiX size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="subtasks-popup-scrollable-body">
        <div className="subtasks-container">
          {/* ========================================================= */}
          {/* PROGRESS & FILTERS                                        */}
          {/* ========================================================= */}
          <div className="subtask-progress-card">
            <div className="subtask-progress-header">
              <div className="subtask-progress-main">
                <div className="subtask-role-badge-row">
                  {isTaskAssignee && (
                    <span className="role-tag assignee">
                      <FiUser size={12} /> Assigned to You
                    </span>
                  )}
                  {isCreatorRole && !isTaskAssignee && (
                    <span className="role-tag creator">
                      <FiShield size={12} /> Task Creator
                    </span>
                  )}
                  {isCreatorRole && isTaskAssignee && (
                    <span className="role-tag both">
                      <FiShield size={12} /> Creator &amp; Assignee
                    </span>
                  )}
                </div>

                <div className="subtask-progress-stat-line">
                  <span className="subtask-progress-title">Completion Progress</span>
                  <span className="subtask-progress-sep">·</span>
                  <span className="subtask-progress-count">
                    <strong>{completedCount}</strong> of <strong>{totalCount}</strong> completed
                  </span>
                  {totalCount > 0 && (
                    <>
                      <span className="subtask-progress-sep">·</span>
                      <span className="subtask-progress-percent">{percentage}%</span>
                    </>
                  )}
                  {isTaskAssignee && myTotalCount > 0 && myTotalCount !== totalCount && (
                    <span className="subtask-my-stat">
                      (Your tasks: {myCompletedCount}/{myTotalCount})
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="subtask-progress-track">
              <div
                className={`subtask-progress-fill ${percentage === 100 ? 'is-complete' : ''}`}
                style={{ width: `${percentage}%` }}
              />
            </div>

            {/* Interactive Filter Pills */}
            <div className="subtask-kpi-filter-bar">
              <div className="subtask-filter-pills">
                <button
                  type="button"
                  className={`filter-pill ${filterTab === 'all' ? 'active' : ''}`}
                  onClick={() => setFilterTab('all')}
                >
                  <span>All</span>
                  <span className="filter-count">{totalCount}</span>
                </button>

                {isTaskAssignee && myTotalCount > 0 && myTotalCount !== totalCount && (
                  <button
                    type="button"
                    className={`filter-pill ${filterTab === 'my' ? 'active' : ''}`}
                    onClick={() => setFilterTab('my')}
                  >
                    <span>My Assigned</span>
                    <span className="filter-count">{myTotalCount}</span>
                  </button>
                )}

                <button
                  type="button"
                  className={`filter-pill ${filterTab === 'open' ? 'active' : ''}`}
                  onClick={() => setFilterTab('open')}
                >
                  <span>Assigned</span>
                  <span className="filter-count">{openCount}</span>
                </button>

                <button
                  type="button"
                  className={`filter-pill ${filterTab === 'in_progress' ? 'active' : ''}`}
                  onClick={() => setFilterTab('in_progress')}
                >
                  <span>In Progress</span>
                  <span className="filter-count">{inProgressCount}</span>
                </button>

                <button
                  type="button"
                  className={`filter-pill ${filterTab === 'completed' ? 'active' : ''}`}
                  onClick={() => setFilterTab('completed')}
                >
                  <span>Completed</span>
                  <span className="filter-count">{completedCount}</span>
                </button>

                {blockedCount > 0 && (
                  <button
                    type="button"
                    className={`filter-pill pill-blocked ${filterTab === 'blocked' ? 'active' : ''}`}
                    onClick={() => setFilterTab('blocked')}
                  >
                    <span>Blocked</span>
                    <span className="filter-count">{blockedCount}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* SUBTASK HIERARCHY TREE LIST                               */}
          {/* ========================================================= */}
          <div className="subtask-tree-card">
            <div className="subtask-tree-header">
              <div className="subtask-tree-header-left">
                <h4 className="subtask-tree-title">
                  Subtask Hierarchy
                </h4>
                <span className="subtask-tree-count-badge">
                  {totalCount} {totalCount === 1 ? 'task' : 'tasks'}
                </span>
              </div>
              <span className="subtask-hierarchy-hint">
                Nested hierarchy up to 4 levels
              </span>
            </div>

        {subtasksTree.length > 0 ? (
          <div className="subtask-tree-body">
            {subtasksTree.map((rootNode) => renderSubtaskNode(rootNode))}
          </div>
        ) : (
          <div className="subtask-empty-state">
            <div className="subtask-empty-icon">
              <FiCornerDownRight size={24} />
            </div>
            <p className="subtask-empty-title">No subtasks added yet</p>
          </div>
        )}
      </div>

          </div>
        </div>

        {/* Popup Footer */}
        {!embedded && handleClose && (
          <div className="subtasks-popup-footer">
            <button
              type="button"
              className="btn btn-secondary subtasks-popup-done-btn"
              onClick={handleClose}
            >
              Close
            </button>
          </div>
        )}
      </div>
    );

  return (
    <>
      {embedded ? (
        <div className="subtasks-embedded-section">{cardContent}</div>
      ) : (
        <div className="subtasks-popup-overlay" onClick={handleClose}>
          {cardContent}
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: ADD / EDIT SUBTASK MODAL                          */}
      {/* ========================================================= */}
      <AddEditSubtaskModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setAssignmentOnly(false);
        }}
        onSaved={() => {
          if (onSubtasksChanged) onSubtasksChanged();
        }}
        taskId={taskId}
        subtaskToEdit={editingSubtask}
        defaultParentId={defaultParentId}
        canAssign={
          editingSubtask
            ? canAssignSubtask(editingSubtask)
            : canCreateSubtasks()
        }
        assignmentOnly={assignmentOnly}
        existingSubtasks={
          contextParentSubtask
            ? [...allSubtasks, contextParentSubtask]
            : allSubtasks
        }
      />
    </>
  );
};

export default TaskSubtasksList;
