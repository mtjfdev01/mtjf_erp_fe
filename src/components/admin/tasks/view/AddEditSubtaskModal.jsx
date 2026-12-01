import React, { useState, useEffect, useMemo } from 'react';
import axiosInstance from '../../../../utils/axios';
import { toast } from 'react-toastify';
import SearchableMultiSelect from '../../../common/SearchableMultiSelect';
import {
  FiAlertCircle,
  FiChevronDown,
  FiChevronRight,
  FiPlus,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import './AddEditSubtaskModal.css';

const AddEditSubtaskModal = ({
  isOpen,
  onClose,
  onSaved,
  taskId,
  subtaskToEdit = null,
  defaultParentId = null,
  canAssign = false,
  assignmentOnly = false,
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
  const [movItems, setMovItems] = useState([]);
  const [showMovSection, setShowMovSection] = useState(false);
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
        const existingMovItems = Array.isArray(subtaskToEdit.mov_items)
          ? subtaskToEdit.mov_items
              .map((item) => (typeof item === 'string' ? item : item?.text || ''))
              .filter((item) => item.trim())
          : [];
        setMovItems(existingMovItems);
        setShowMovSection(existingMovItems.length > 0);
        const meta = Array.isArray(subtaskToEdit.assigned_users_meta)
          ? subtaskToEdit.assigned_users_meta.map((u) => ({
              id: Number(u.user_id),
              first_name: u.first_name || u.name || `User #${u.user_id}`,
              last_name: u.last_name || '',
              department: u.department || '',
              email: u.email || '',
            }))
          : [];
        const assignedUserIds = Array.isArray(subtaskToEdit.assigned_user_ids)
          ? subtaskToEdit.assigned_user_ids.map(Number)
          : [];
        const usersById = new Map(meta.map((user) => [user.id, user]));
        assignedUserIds.forEach((id) => {
          if (!usersById.has(id)) {
            usersById.set(id, {
                id,
                first_name: `User #${id}`,
                last_name: '',
                department: '',
                email: '',
            });
          }
        });
        setSelectedUsers(Array.from(usersById.values()));
      } else {
        setTitle('');
        setDescription('');
        setParentSubtaskId(defaultParentId ? String(defaultParentId) : '');
        setPriority('medium');
        setStatus('open');
        setStartDate('');
        setDueDate('');
        setSelectedUsers([]);
        setMovItems([]);
        setShowMovSection(false);
      }
    }
  }, [isOpen, subtaskToEdit, defaultParentId]);

  useEffect(() => {
    if (!isOpen || !subtaskToEdit) return undefined;
    const userIds = Array.from(
      new Set(
        [
          ...(Array.isArray(subtaskToEdit.assigned_user_ids)
            ? subtaskToEdit.assigned_user_ids
            : []),
          ...(Array.isArray(subtaskToEdit.assigned_users_meta)
            ? subtaskToEdit.assigned_users_meta.map((user) => user.user_id)
            : []),
        ]
          .map(Number)
          .filter((id) => Number.isInteger(id) && id > 0),
      ),
    );
    if (userIds.length === 0) return undefined;

    let cancelled = false;
    const query = userIds.map((id) => `ids=${encodeURIComponent(id)}`).join('&');
    axiosInstance
      .get(`/users/by-ids?${query}`)
      .then((response) => {
        const users = Array.isArray(response.data)
          ? response.data
          : Array.isArray(response.data?.data)
            ? response.data.data
            : [];
        if (cancelled) return;
        const usersById = new Map(users.map((user) => [Number(user.id), user]));
        setSelectedUsers((currentUsers) =>
          currentUsers.map((currentUser) => ({
            ...currentUser,
            ...(usersById.get(Number(currentUser.id)) || {}),
            id: Number(currentUser.id),
            first_name:
              usersById.get(Number(currentUser.id))?.first_name ||
              currentUser.first_name,
            last_name:
              usersById.get(Number(currentUser.id))?.last_name ||
              currentUser.last_name,
            department:
              usersById.get(Number(currentUser.id))?.department ||
              currentUser.department,
            email:
              usersById.get(Number(currentUser.id))?.email ||
              currentUser.email,
          })),
        );
      })
      .catch((error) => {
        console.error('Failed to load subtask assignee details:', error);
        if (!cancelled) {
          toast.error('Could not load assignee department and email.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, subtaskToEdit]);

  if (!isOpen) return null;

  const selectedParent = eligibleParents.find(
    (p) => String(p.id) === String(parentSubtaskId),
  );

  // Compute hierarchy level
  const targetDepth = selectedParent ? selectedParent.depth + 1 : 1;
  const levelLabels = {
    // 1: 'Level 2: Direct Subtask (Under Root Task)',
    // 2: 'Level 3: Nested Subtask',
    // 3: 'Level 4: Deepest Subtask (Max Allowed)',
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!assignmentOnly && !title.trim()) {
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
        email: u.email || '',
      }));
      const cleanMovItems = movItems.map((item) => item.trim()).filter(Boolean);

      const payload = assignmentOnly
        ? {
            assigned_user_ids: assignedIds,
            assigned_users_meta: assignedMeta,
          }
        : {
            title: title.trim(),
            description: description.trim() || undefined,
            parent_subtask_id: parentSubtaskId ? Number(parentSubtaskId) : null,
            priority,
            status,
            start_date: startDate || undefined,
            due_date: dueDate || undefined,
            mov_items: cleanMovItems,
            ...(canAssign
              ? {
                  assigned_user_ids: assignedIds,
                  assigned_users_meta: assignedMeta,
                }
              : {}),
          };

      let result;
      if (isEditing) {
        const res = await axiosInstance.patch(
          `/tasks/${taskId}/subtasks/${subtaskToEdit.id}`,
          payload,
        );
        result = res.data?.data;
        toast.success(assignmentOnly ? 'Subtask assignees updated' : 'Subtask updated successfully');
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
    <div className="subtask-modal-overlay" role="dialog" aria-modal="true">
      <div className="subtask-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="subtask-modal-header">
          <div className="subtask-modal-title-wrap">
            <h2 className="subtask-modal-title">
              {assignmentOnly
                ? 'Assign Subtask Members'
                : isEditing
                  ? 'Edit Subtask'
                  : 'Add New Subtask'}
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

            <div className="subtask-form-row-header" hidden={assignmentOnly}>
              <div className="subtask-form-group" hidden={assignmentOnly}>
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
                  autoFocus={!assignmentOnly}
                />
              </div>
            </div>

            <div className="subtask-form-group">
              <label className="subtask-form-label" htmlFor="subtask-description">
                Description
              </label>
              <textarea
                id="subtask-description"
                className="subtask-form-input subtask-form-textarea"
                rows={3}
                placeholder="Optional details, instructions or scope for this subtask..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="subtask-form-row-meta" hidden={assignmentOnly}>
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

              {/* <div className="subtask-form-group">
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
              </div> */}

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
                disabled={!canAssign}
                displayKey="first_name"
                valueKey="id"
                renderOption={(user) => {
                  const name = (`${user.first_name || ''} ${user.last_name || ''}`).trim() || user.username || 'User';
                  return (
                    <div className="subtask-assignee-option">
                      <span style={{ fontWeight: 500 }}>{name}</span>
                      <span>
                        {user.department || 'Department unavailable'}
                        {' · '}
                        {user.email || 'Email unavailable'}
                      </span>
                    </div>
                  );
                }}
                placeholder="Assign users to this subtask..."
              />
              {selectedUsers.length > 0 && (
                <div className="subtask-assignee-details" aria-live="polite">
                  {selectedUsers.map((selectedUser) => {
                    const name =
                      (`${selectedUser.first_name || ''} ${selectedUser.last_name || ''}`).trim() ||
                      selectedUser.username ||
                      `User #${selectedUser.id}`;
                    return (
                      <div
                        key={selectedUser.id}
                        className="subtask-assignee-detail"
                      >
                        <strong>{name}</strong>
                        <span>
                          Department: {selectedUser.department || 'Unavailable'}
                        </span>
                        <span>Email: {selectedUser.email || 'Unavailable'}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="subtask-mov-section" hidden={assignmentOnly}>
              <button
                type="button"
                className="subtask-mov-toggle"
                aria-expanded={showMovSection}
                aria-controls="subtask-mov-fields"
                onClick={() => {
                  const shouldExpand = !showMovSection;
                  setShowMovSection(shouldExpand);
                  if (shouldExpand && movItems.length === 0) setMovItems(['']);
                }}
              >
                <span className="subtask-mov-toggle-label">
                  {showMovSection ? <FiChevronDown size={16} /> : <FiChevronRight size={16} />}
                  <span>Add MOV points</span>
                  <span className="subtask-mov-optional">Optional</span>
                </span>
                {movItems.length > 0 && (
                  <span className="subtask-mov-count">{movItems.length}</span>
                )}
              </button>

              {showMovSection && (
                <div id="subtask-mov-fields" className="subtask-mov-fields">
                  <p className="subtask-mov-help">
                    Define how this subtask will be verified as complete.
                  </p>
                  {movItems.map((item, index) => (
                    <div className="subtask-mov-row" key={`mov-${index}`}>
                      <input
                        type="text"
                        className="subtask-form-input"
                        value={item}
                        onChange={(e) => {
                          const nextItems = [...movItems];
                          nextItems[index] = e.target.value;
                          setMovItems(nextItems);
                        }}
                        placeholder="Enter a measurable verification point..."
                        aria-label={`MOV point ${index + 1}`}
                      />
                      <button
                        type="button"
                        className="subtask-mov-remove"
                        onClick={() => setMovItems((items) => items.filter((_, i) => i !== index))}
                        aria-label={`Remove MOV point ${index + 1}`}
                      >
                        <FiTrash2 size={16} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="subtask-mov-add"
                    onClick={() => setMovItems((items) => [...items, ''])}
                  >
                    <FiPlus size={15} />
                    Add MOV point
                  </button>
                </div>
              )}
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
              {loading
                ? 'Saving...'
                : assignmentOnly
                  ? 'Save Assignees'
                  : isEditing
                    ? 'Save Changes'
                    : 'Create Subtask'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddEditSubtaskModal;
