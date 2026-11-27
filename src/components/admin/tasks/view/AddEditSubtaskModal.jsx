import React, { useState, useEffect, useMemo } from 'react';
import axiosInstance from '../../../../utils/axios';
import { toast } from 'react-toastify';
import SearchableMultiSelect from '../../../common/SearchableMultiSelect';
import { FiX, FiCornerDownRight, FiAlertCircle } from 'react-icons/fi';
import './AddEditSubtaskModal.css';

const AddEditSubtaskModal = ({
  isOpen,
  onClose,
  onSaved,
  taskId,
  subtaskToEdit = null,
  defaultParentId = null,
  existingSubtasks = [],
}) => {
  const isEditing = Boolean(subtaskToEdit);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [parentSubtaskId, setParentSubtaskId] = useState('');
  const [priority, setPriority] = useState('medium');
  const [status, setStatus] = useState('open');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  // Filter candidate parents:
  // 1. Must have depth < 3 (Level 2 or Level 3) so child does not exceed Level 4 (depth 3)
  // 2. If editing, cannot be itself or a descendant
  const eligibleParents = useMemo(() => {
    if (!Array.isArray(existingSubtasks)) return [];
    return existingSubtasks.filter((s) => {
      if (s.depth >= 3) return false; // Max nesting limit: depth 3 children cannot have children
      if (isEditing && s.id === subtaskToEdit?.id) return false;
      return true;
    });
  }, [existingSubtasks, isEditing, subtaskToEdit]);

  useEffect(() => {
    if (isOpen) {
      if (subtaskToEdit) {
        setTitle(subtaskToEdit.title || '');
        setDescription(subtaskToEdit.description || '');
        setParentSubtaskId(subtaskToEdit.parent_subtask_id ? String(subtaskToEdit.parent_subtask_id) : '');
        setPriority(subtaskToEdit.priority || 'medium');
        setStatus(subtaskToEdit.status || 'open');
        setStartDate(subtaskToEdit.start_date ? subtaskToEdit.start_date.split('T')[0] : '');
        setDueDate(subtaskToEdit.due_date ? subtaskToEdit.due_date.split('T')[0] : '');
        const meta = Array.isArray(subtaskToEdit.assigned_users_meta)
          ? subtaskToEdit.assigned_users_meta.map((u) => ({
              id: u.user_id,
              first_name: u.first_name || u.name || `User #${u.user_id}`,
              last_name: u.last_name || '',
              department: u.department || '',
            }))
          : [];
        setSelectedUsers(meta);
      } else {
        setTitle('');
        setDescription('');
        setParentSubtaskId(defaultParentId ? String(defaultParentId) : '');
        setPriority('medium');
        setStatus('open');
        setStartDate('');
        setDueDate('');
        setSelectedUsers([]);
      }
    }
  }, [isOpen, subtaskToEdit, defaultParentId]);

  if (!isOpen) return null;

  const selectedParent = eligibleParents.find(
    (p) => String(p.id) === String(parentSubtaskId),
  );

  // Compute hierarchy level
  const targetDepth = selectedParent ? selectedParent.depth + 1 : 1;
  const levelLabels = {
    1: 'Level 2: Direct Subtask (Under Root Task)',
    2: 'Level 3: Nested Subtask',
    3: 'Level 4: Deepest Subtask (Max Allowed)',
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Subtask title is required.');
      return;
    }

    setLoading(true);
    try {
      const assignedIds = selectedUsers
        .map((u) => Number(u.id))
        .filter((id) => Number.isInteger(id) && id > 0);

      const assignedMeta = selectedUsers.map((u) => ({
        user_id: Number(u.id),
        first_name: u.first_name || '',
        last_name: u.last_name || '',
        department: u.department || '',
      }));

      const payload = {
        title: title.trim(),
        description: description.trim() || undefined,
        parent_subtask_id: parentSubtaskId ? Number(parentSubtaskId) : null,
        priority,
        status,
        start_date: startDate || undefined,
        due_date: dueDate || undefined,
        assigned_user_ids: assignedIds,
        assigned_users_meta: assignedMeta,
      };

      let result;
      if (isEditing) {
        const res = await axiosInstance.patch(
          `/tasks/${taskId}/subtasks/${subtaskToEdit.id}`,
          payload,
        );
        result = res.data?.data;
        toast.success('Subtask updated successfully');
      } else {
        const res = await axiosInstance.post(
          `/tasks/${taskId}/subtasks`,
          payload,
        );
        result = res.data?.data;
        toast.success('Subtask created successfully');
      }

      if (onSaved) {
        onSaved(result);
      }
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to save subtask.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="subtask-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="subtask-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="subtask-modal-header">
          <div className="subtask-modal-title-wrap">
            <h2 className="subtask-modal-title">
              {isEditing ? 'Edit Subtask' : 'Add New Subtask'}
            </h2>
            <span className="subtask-depth-pill">
              {levelLabels[targetDepth] || `Level ${targetDepth + 1}`}
            </span>
          </div>
          <button
            type="button"
            className="subtask-modal-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <FiX size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="subtask-modal-form">
          <div className="subtask-modal-body">
            {targetDepth === 3 && (
              <div className="subtask-level-limit-alert">
                <FiAlertCircle size={16} />
                <span>
                  This subtask is at <strong>Level 4</strong> (the maximum allowed nesting depth). Deeper subtasks cannot be added under this item.
                </span>
              </div>
            )}

            {/* Row 1: Title (primary) and Parent Hierarchy (placement) */}
            <div className="subtask-form-row-header">
              <div className="subtask-form-group">
                <label className="subtask-form-label" htmlFor="subtask-title">
                  Title <span className="required-star">*</span>
                </label>
                <input
                  id="subtask-title"
                  type="text"
                  className="subtask-form-input"
                  placeholder="Enter subtask title..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="subtask-form-group">
                <label className="subtask-form-label" htmlFor="subtask-parent">
                  Parent Hierarchy
                </label>
                <div className="subtask-select-wrapper">
                  <select
                    id="subtask-parent"
                    className="subtask-form-input subtask-form-select"
                    value={parentSubtaskId}
                    onChange={(e) => setParentSubtaskId(e.target.value)}
                  >
                    <option value="">None (Direct child of Root Task - Level 2)</option>
                    {eligibleParents.map((p) => (
                      <option key={p.id} value={p.id}>
                        {'— '.repeat(p.depth - 1)}└─ {p.title} (Level {p.depth + 1})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Row 2: Priority, Status, Start Date, Due Date (4-column cohesive metadata row) */}
            <div className="subtask-form-row-meta">
              <div className="subtask-form-group">
                <label className="subtask-form-label" htmlFor="subtask-priority">
                  Priority
                </label>
                <select
                  id="subtask-priority"
                  className="subtask-form-input subtask-form-select"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>

              <div className="subtask-form-group">
                <label className="subtask-form-label" htmlFor="subtask-status">
                  Status
                </label>
                <select
                  id="subtask-status"
                  className="subtask-form-input subtask-form-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="open">Open / Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="blocked">Blocked</option>
                  <option value="completed">Completed</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div className="subtask-form-group">
                <label className="subtask-form-label" htmlFor="subtask-start-date">
                  Start Date
                </label>
                <input
                  id="subtask-start-date"
                  type="date"
                  className="subtask-form-input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div className="subtask-form-group">
                <label className="subtask-form-label" htmlFor="subtask-due-date">
                  Due Date
                </label>
                <input
                  id="subtask-due-date"
                  type="date"
                  className="subtask-form-input"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            {/* Row 3: Assignees (Full width for clear tag display and search) */}
            <div className="subtask-form-group">
              <label className="subtask-form-label" htmlFor="subtask-assignees">
                Assignees
              </label>
              <SearchableMultiSelect
                apiEndpoint="/users/options"
                apiParams={{ active: true }}
                onSelect={(users) => setSelectedUsers(users)}
                onClear={() => setSelectedUsers([])}
                value={selectedUsers}
                displayKey="first_name"
                valueKey="id"
                itemRenderer={(user) => {
                  const name = (`${user.first_name || ''} ${user.last_name || ''}`).trim() || user.username || 'User';
                  return (
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontWeight: 500 }}>{name}</span>
                      {user.department && (
                        <span style={{ fontSize: '11px', color: '#6b7280' }}>
                          {user.department}
                        </span>
                      )}
                    </div>
                  );
                }}
                badgeRenderer={(user) => {
                  const name = (`${user.first_name || ''} ${user.last_name || ''}`).trim() || user.username || 'User';
                  return <span>{name}</span>;
                }}
                placeholder="Assign users to this subtask..."
              />
            </div>

            {/* Row 4: Description (Full width, compact & sleek) */}
            <div className="subtask-form-group">
              <label className="subtask-form-label" htmlFor="subtask-description">
                Description
              </label>
              <textarea
                id="subtask-description"
                className="subtask-form-input subtask-form-textarea"
                rows={2}
                placeholder="Optional details, instructions or scope for this subtask..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="subtask-modal-footer">
            <button
              type="button"
              className="subtask-btn subtask-btn-secondary"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="subtask-btn subtask-btn-primary"
              disabled={loading}
            >
              {loading ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Subtask'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddEditSubtaskModal;
