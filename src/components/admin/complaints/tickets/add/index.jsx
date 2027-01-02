import React, { useCallback, useMemo, useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FiAlignJustify, FiClipboard, FiGitBranch, FiPlus } from 'react-icons/fi';
import axiosInstance from '../../../../../utils/axios';
import { toast } from 'react-toastify';
import Navbar from '../../../../Navbar';
import PageHeader from '../../../../common/PageHeader';
import FormInput from '../../../../common/FormInput';
import FormTextarea from '../../../../common/FormTextarea';
import SearchableMultiSelect from '../../../../common/SearchableMultiSelect';
import { useAuth } from '../../../../../context/AuthContext';
import { getComplaintPermissions } from '../../../../../utils/permissions';
import { complaintsBasePath } from '../../../../../utils/admin';
import RequestPendingAttachments, {
  uploadPendingRequestAttachments,
} from '../../shared/RequestPendingAttachments';
import MovAssignmentPicker from '../shared/IssueMovAssignmentPicker';
import '../../../../../styles/variables.css';
import './index.css';

const TaskFormSelect = ({
  name,
  label,
  value,
  options,
  onChange,
  error,
  required = false,
  disabled = false,
  showDefaultOption = false,
  defaultOptionText = null,
  icon: Icon,
  iconClassName = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggle = () => {
    if (!disabled) {
      setIsOpen(!isOpen);
    }
  };

  const handleSelect = (optionValue) => {
    onChange({ target: { name, value: optionValue } });
    setIsOpen(false);
  };

  const getDisplayLabel = () => {
    const selectedOption = options.find(opt =>
      (typeof opt === 'string' ? opt : opt.value) === value
    );
    if (selectedOption) {
      return typeof selectedOption === 'string' ? selectedOption : selectedOption.label;
    }
    return defaultOptionText || `Select ${label}`;
  };

  return (
    <div className="form-group" ref={containerRef}>
      <label className="form-label">
        {label}
        {required && <span className="required-mark">*</span>}
      </label>
      <div className="issue-custom-select-container">
        <div
          className={`issue-custom-select-display ${isOpen ? 'is-open' : ''} ${error ? 'has-error' : ''} ${disabled ? 'is-disabled' : ''}`}
          onClick={handleToggle}
        >
          <span className="issue-custom-select-leading">
            {Icon && (
              <Icon className={`issue-custom-select-field-icon ${iconClassName}`} />
            )}
            <span className={`issue-custom-select-value ${!value ? 'is-placeholder' : ''}`}>
              {getDisplayLabel()}
            </span>
          </span>
          <span className="issue-custom-select-arrow">▼</span>
        </div>

        {isOpen && (
          <div className="issue-custom-select-dropdown">
            {showDefaultOption && (
              <button
                type="button"
                className={`issue-custom-select-option ${!value ? 'is-selected' : ''}`}
                onClick={() => handleSelect('')}
              >
                {defaultOptionText || `Select ${label}`}
              </button>
            )}
            {options.map((option) => {
              const optValue = typeof option === 'string' ? option : option.value;
              const optLabel = typeof option === 'string' ? option : option.label;
              return (
                <button
                  key={optValue}
                  type="button"
                  className={`issue-custom-select-option ${value === optValue ? 'is-selected' : ''}`}
                  onClick={() => handleSelect(optValue)}
                >
                  {optLabel}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {error && <span className="form-error">{error}</span>}
    </div>
  );
};

const ProjectProgramSelect = ({ value, onChange, error }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectionStep, setSelectionStep] = useState('category');
  const [projectCategory, setProjectCategory] = useState('');
  const containerRef = useRef(null);

  const projects = [
    'MTJ Foundation',
    'Al-Hassanain College',
    'Al-Hassanain School',
    'Al-Hassanain Mudrasa',
    'Aas Lab',
    'Aas Clinics'
  ];

  const programs = [
    'General',
    'Health',
    'Education',
    'Clean Water',
    'Apna Ghar',
    'Disaster Relief',
    'KASB Skill Development',
    'Seeds of Change',
    'Qurbani Barai Mustehqeen',
    'Aaslab',
    'Community Service'
  ];

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!value) {
      setSelectionStep('category');
      setProjectCategory('');
    } else if (selectionStep === 'category') {
      if (projects.includes(value)) {
        setProjectCategory('Projects');
        setSelectionStep('item');
      } else if (programs.includes(value)) {
        setProjectCategory('Programs');
        setSelectionStep('item');
      }
    }
  }, [value]);

  const handleToggle = () => setIsOpen(!isOpen);

  const handleCategorySelect = (category) => {
    setProjectCategory(category);
    setSelectionStep('item');
    setIsOpen(true);
  };

  const handleItemSelect = (item) => {
    onChange({ target: { name: 'project_name', value: item } });
    setIsOpen(false);
  };

  const handleBack = (e) => {
    e.stopPropagation();
    setSelectionStep('category');
    setProjectCategory('');
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange({ target: { name: 'project_name', value: '' } });
    setSelectionStep('category');
    setProjectCategory('');
    setIsOpen(false);
  };

  const getDisplayValue = () => {
    if (value) {
      const isProject = projects.includes(value);
      return `${isProject ? '📁' : '📋'} ${value}`;
    }
    return '';
  };

  return (
    <div className="form-group" ref={containerRef}>
      <label className="form-label">
        Project/Program <span className="required-mark">*</span>
      </label>
      <div className="issue-custom-select-container">
        <div
          className={`issue-custom-select-display ${isOpen ? 'is-open' : ''} ${error ? 'has-error' : ''}`}
          onClick={handleToggle}
        >
          {value ? (
            <span className="issue-custom-select-value">{getDisplayValue()}</span>
          ) : (
            <span className="issue-custom-select-placeholder">Select Project or Program</span>
          )}
          <span className="issue-custom-select-arrow">▼</span>
        </div>

        {value && (
          <button type="button" className="issue-custom-select-clear-btn" onClick={handleClear}>✕</button>
        )}

        {isOpen && (
          <div className="issue-custom-select-dropdown">
            <div className="issue-custom-select-dropdown-header">
              <span className="issue-custom-select-dropdown-title">
                {selectionStep === 'category' ? 'Select Category' : projectCategory}
              </span>
              {selectionStep === 'item' && (
                <button type="button" className="issue-custom-select-back-link" onClick={handleBack}>
                  ← Back
                </button>
              )}
            </div>

            <div className="issue-custom-select-options-list">
              {selectionStep === 'category' ? (
                <>
                  <button type="button" className="issue-custom-select-option" onClick={() => handleCategorySelect('Projects')}>
                    <span><span className="issue-custom-select-option-icon">📁</span> Projects</span>
                    <span className="issue-custom-select-option-arrow">›</span>
                  </button>
                  <button type="button" className="issue-custom-select-option" onClick={() => handleCategorySelect('Programs')}>
                    <span><span className="issue-custom-select-option-icon">📋</span> Programs</span>
                    <span className="issue-custom-select-option-arrow">›</span>
                  </button>
                </>
              ) : (
                (projectCategory === 'Projects' ? projects : programs).map(item => (
                  <button
                    key={item}
                    type="button"
                    className={`issue-custom-select-option ${value === item ? 'is-selected' : ''}`}
                    onClick={() => handleItemSelect(item)}
                  >
                    {item}
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
      {error && <span className="form-error">{error}</span>}
    </div>
  );
};

const AddTask = ({
  isModal = false,
  onClose,
  onSaved,
  defaultDepartment,
} = {}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, permissions } = useAuth();

  // Get default department from navigation state if available
  const defaultDept =
    defaultDepartment || location.state?.defaultDepartment || user?.department || '';

  const [form, setForm] = useState({
    title: '',
    description: '',
    department: defaultDept,
    priority: 'medium',
    type: 'issue',
    scope: 'internal',
    workflow_type: 'standard',
    task_type: 'one_time',
    recurrence_frequency: '',
    custom_recurrence_days: '',
    start_date: '',
    due_date: '',
    project_name: '',
    recurrence_rule: '',
    recurrence_next_date: '',
    recurrence_end_type: 'never',
    recurrence_end_date: '',
    recurrence_end_occurrences: '',
    approval_required: false
  });

  const isAdmin = useMemo(() => {
    const r = String(user?.role || '').toLowerCase();
    return r === 'super_admin' || r === 'admin';
  }, [user?.role]);

  const departmentOptions = [
    { value: 'admin', label: 'Admin' },
    { value: 'program', label: 'Program' },
    { value: 'store', label: 'Store' },
    { value: 'procurements', label: 'Procurements' },
    { value: 'accounts_and_finance', label: 'Accounts & Finance' },
    { value: 'fund_raising', label: 'Fund Raising' },
    { value: 'it', label: 'IT' },
    { value: 'hr', label: 'HR' },
    { value: 'marketing', label: 'Marketing' },
    { value: 'audio_video', label: 'Audio Video' },
    { value: 'meal', label: 'Meal' },

  ];
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [assignedUsers, setAssignedUsers] = useState([]);
  const [assignedUserDepartments, setAssignedUserDepartments] = useState({});
  const [reportedByUsers, setReportedByUsers] = useState([]);
  const [approverUsers, setApproverUsers] = useState([]);
  const [movItems, setMovItems] = useState([{ text: '', user_id: null }]);
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const attachmentsRef = useRef(null);

  const taskPerms = useMemo(
    () => getComplaintPermissions(permissions || {}, user?.department, user?.role),
    [permissions, user?.department, user?.role],
  );

  const multiSelectParams = useMemo(() => ({ active: true }), []);

  // Custom search function for assignees - excludes the logged-in user (task creator)
  const searchAssignees = useMemo(() => {
    return async (searchTerm) => {
      try {
        const response = await axiosInstance.get('/users/options', {
          params: { search: searchTerm, active: true }
        });
        const users = response.data.data || response.data || [];
        // Allow assigning to self
        return users;
      } catch (err) {
        console.error('Search error:', err);
        return [];
      }
    };
  }, []);

  const handleProjectChange = (e) => {
    setForm(prev => ({ ...prev, project_name: e.target.value }));
  };

  const kindLabel = form.type === 'complaint' ? 'Complaint' : 'Issue';
  const kindLower = kindLabel.toLowerCase();
  const createTitle = taskPerms.canCreate
    ? `Create ${kindLabel}`
    : `You do not have permission to create ${kindLower}s`;
  const userDisplayName = (u) => {
    const name = `${u?.first_name || ''} ${u?.last_name || ''}`.trim();
    return name || u?.email || '';
  };
  const formatDepartment = (dept) => {
    if (!dept) return '';
    return String(dept)
      .split('_')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' ');
  };
  const handleMovChange = (index, value) => {
    setMovItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], text: value };
      return next;
    });
  };
  const handleMovAdd = () => {
    const defaultUserId =
      assignedUsers.length === 1 ? assignedUsers[0].id : null;
    setMovItems((prev) => [...prev, { text: '', user_id: defaultUserId }]);
  };
  const handleMovRemove = (index) => {
    setMovItems((prev) => prev.filter((_, i) => i !== index));
  };
  const handleMovUserChange = (index, userId) => {
    setMovItems((prev) => prev.map((item, itemIndex) => (
      itemIndex === index ? { ...item, user_id: userId } : item
    )));
  };
  const handleMovAssignAll = (userId) => {
    setMovItems((prev) => prev.map((item) => ({ ...item, user_id: userId })));
  };

  // Single task assignee → all MOVs belong to them (no per-MOV picker).
  useEffect(() => {
    if (assignedUsers.length !== 1) return;
    const soleId = assignedUsers[0].id;
    setMovItems((prev) =>
      prev.map((item) =>
        Number(item.user_id) === Number(soleId) ? item : { ...item, user_id: soleId },
      ),
    );
  }, [assignedUsers]);

  // Auto-calculate due date based on recurrence frequency
  const calculateDueDate = (startDate, frequency) => {
    if (!startDate || !frequency) return '';

    const start = new Date(startDate);
    if (isNaN(start.getTime())) return '';

    const dueDate = new Date(start);

    switch (frequency) {
      case 'daily':
        dueDate.setDate(dueDate.getDate() + 1);
        break;
      case 'weekly':
        dueDate.setDate(dueDate.getDate() + 7);
        break;
      case 'monthly':
        dueDate.setMonth(dueDate.getMonth() + 1);
        break;
      case 'quarterly':
        dueDate.setMonth(dueDate.getMonth() + 3);
        break;
      case 'annually':
        dueDate.setFullYear(dueDate.getFullYear() + 1);
        break;
      case 'other':
        // For custom days, add the custom_recurrence_days
        const customDays = parseInt(form.custom_recurrence_days) || 1;
        dueDate.setDate(dueDate.getDate() + customDays);
        break;
      default:
        return '';
    }

    // Format as YYYY-MM-DD
    return dueDate.toISOString().split('T')[0];
  };

  const handleBack = useCallback(() => {
    if (isModal) {
      onClose?.();
      return;
    }
    navigate(`${complaintsBasePath()}/list`); // Navigate back to tickets list at /tickets/list
  }, [isModal, navigate, onClose]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const next = {
      ...form,
      [name]: type === 'checkbox' ? checked : value
    };

    // Auto-calculate due date when start_date or recurrence_frequency changes
    if ((name === 'start_date' || name === 'recurrence_frequency') && next.task_type === 'recurring') {
      const calculatedDueDate = calculateDueDate(next.start_date, next.recurrence_frequency);
      if (calculatedDueDate) {
        next.due_date = calculatedDueDate;
      }
    }

    setForm(next);

    if (name === 'custom_recurrence_days') {
      syncFromTaskType(next);
    }
  };
  const syncFromTaskType = (next) => {
    const tt = next.task_type;
    const freq = next.recurrence_frequency;
    let wt = next.workflow_type;
    let rr = next.recurrence_rule;
    if (tt === 'approval_based') wt = 'approval_required';
    if (tt === 'one_time' || tt === 'project_linked') {
      wt = 'standard';
      rr = '';
    }
    if (tt === 'recurring') {
      wt = 'standard';
      if (freq === 'other') {
        rr = next.custom_recurrence_days ? `${next.custom_recurrence_days} days` : '';
      } else {
        rr = freq || '';
      }
    }
    setForm((prev) => ({ ...prev, workflow_type: wt, recurrence_rule: rr }));
  };
  const handleSelectChange = (e) => {
    const { name, value } = e.target;
    let next = { ...form, [name]: value };

    // If switching frequency to other, clear custom days
    if (name === 'recurrence_frequency' && value !== 'other') {
      next.custom_recurrence_days = '';
    }

    // Automatically set start_date to today if priority is 'critical'
    if (name === 'priority' && value === 'critical') {
      const today = new Date().toISOString().split('T')[0];
      next.start_date = today;
    }

    setForm(next);
    if (name === 'task_type' || name === 'recurrence_frequency' || name === 'custom_recurrence_days') {
      syncFromTaskType(next);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    // For admins, use the department selected in the form. 
    // For regular users, use their own department.
    const department = isAdmin ? (form.department || 'admin') : (user?.department || 'admin');
    const validationErrors = [];
    if (!form.title || !form.title.trim()) {
      validationErrors.push(`${kindLabel} title is required.`);
    }
    if (!form.description || !form.description.trim()) {
      validationErrors.push('Description is required.');
    }
    if (!department) {
      validationErrors.push('Department is required.');
    }
    if (!form.task_type) {
      validationErrors.push('Schedule is required.');
    }
    if (!form.workflow_type) {
      validationErrors.push('Workflow type is required.');
    }
    if (!form.priority) {
      validationErrors.push('Priority is required.');
    }
    if (!form.type) {
      validationErrors.push('Type is required.');
    }
    if (!form.scope) {
      validationErrors.push('Scope is required.');
    }
    if (!form.start_date) {
      validationErrors.push('Start date is required.');
    }
    if (!form.due_date) {
      validationErrors.push('Due date is required.');
    }
    if (!assignedUsers || assignedUsers.length === 0) {
      validationErrors.push('At least one assignee is required.');
    }
    const movItemsCleanForValidation = Array.isArray(movItems)
      ? movItems
        .map((item) => ({ ...item, text: String(item.text || '').trim() }))
        .filter((item) => item.text.length > 0)
      : [];
    if (movItemsCleanForValidation.length === 0) {
      validationErrors.push(
        `At least one Means of Verification (MOV) item is required for every ${kindLower}.`
      );
    }
    if (form.workflow_type === 'approval_required') {
      if (!approverUsers || approverUsers.length === 0) {
        validationErrors.push(`At least one approver is required for approval-required ${kindLower}s.`);
      }
    }
    if (form.task_type === 'recurring') {
      if (!form.recurrence_frequency) {
        validationErrors.push(`Recurring frequency is required for recurring ${kindLower}s.`);
      }
    }
    if (validationErrors.length > 0) {
      const msg = validationErrors.join(' ');
      setError(msg);
      toast.error(msg);
      return;
    }
    const start = Date.now();
    setSubmitting(true);
    let createdTaskId = null;
    let createdTaskData = null;
    try {
      const movItemsClean = movItemsCleanForValidation;

      // FIXED: Do NOT encode MOV into description - send it separately via mov_checklist field
      const payload = {
        title: form.title,
        description: form.description || undefined,
        department,
        priority: form.priority || undefined,
        type: form.type || 'issue',
        scope: form.scope || 'internal',
        workflow_type: form.workflow_type || undefined,
        complaint_type: form.task_type || undefined,
        task_type: form.task_type || undefined,
        start_date: form.start_date || undefined,
        due_date: form.due_date || undefined,
        assigned_users:
          assignedUsers && assignedUsers.length > 0
            ? assignedUsers.map((u) => u.id)
            : undefined,
        assigned_users_meta:
          assignedUsers && assignedUsers.length > 0
            ? assignedUsers.map((u) => ({
              user_id: u.id,
              department:
                assignedUserDepartments[u.id] ||
                u.department ||
                department ||
                'admin'
            }))
            : undefined,
        reported_by_id:
          Array.isArray(reportedByUsers) && reportedByUsers.length > 0
            ? reportedByUsers[0].id
            : undefined,
        project_name: form.project_name || undefined,
        recurrence_rule: form.recurrence_rule || undefined,
        recurrence_next_date: form.recurrence_next_date || undefined,
        recurrence_end_type: form.recurrence_end_type || undefined,
        recurrence_end_date: form.recurrence_end_date || undefined,
        recurrence_end_occurrences: form.recurrence_end_occurrences ? parseInt(form.recurrence_end_occurrences) : undefined,
        approval_required: !!form.approval_required,
        approval_required_user_ids:
          approverUsers && approverUsers.length > 0
            ? approverUsers.map((u) => u.id)
            : undefined,
        mov_checklist: movItemsClean.map(text => ({
          text: text.text,
          checked: false,
          checked_by_id: null,
          checked_at: null,
        })),
        mov_assignments: movItemsClean.map((item, mov_index) => ({
          mov_index,
          user_id: assignedUsers.length === 1 ? assignedUsers[0].id : item.user_id,
        })),
      };
      const res = await axiosInstance.post('/tickets', payload);
      createdTaskData = res?.data?.data || null;
      createdTaskId = createdTaskData?.id;
      const trackingCode = createdTaskData?.ticket_tracking_code;
      toast.success(
        `${kindLabel} created.${trackingCode ? ` Tracking code: ${trackingCode}.` : ''} Assignment emails will send if configured.`,
      );

      if (createdTaskId) {
        const toUpload =
          attachmentsRef.current?.collectForSubmit?.() || pendingAttachments;
        if (toUpload.length > 0) {
          const { uploaded, failed } = await uploadPendingRequestAttachments({
            axiosInstance,
            ticketId: createdTaskId,
            items: toUpload,
            isInitial: true,
          });
          if (uploaded > 0) {
            toast.success(
              uploaded === 1
                ? 'Attachment uploaded successfully.'
                : `${uploaded} attachments uploaded successfully.`,
            );
          }
          if (failed > 0) {
            toast.error(
              failed === 1
                ? `${kindLabel} created, but failed to upload 1 attachment.`
                : `${kindLabel} created, but failed to upload ${failed} attachments.`,
            );
          }
        }
      }
    } catch (e2) {
      setError(e2.response?.data?.message || `Failed to create ${kindLower}.`);
      toast.error(e2.response?.data?.message || `Failed to create ${kindLower}.`);
    } finally {
      const elapsed = Date.now() - start;
      if (elapsed < 4000) {
        await new Promise((resolve) => setTimeout(resolve, 4000 - elapsed));
      }
      setSubmitting(false);
      if (createdTaskId && isModal) {
        onSaved?.(createdTaskData || { id: createdTaskId });
        onClose?.();
        return;
      }
      if (createdTaskId) {
        navigate(`${complaintsBasePath()}/view/${createdTaskId}`, { replace: true }); // Replace history entry so back goes to list
      }
    }
  };

  return (
    <>
      {!isModal && <Navbar />}
      <div className="issue-add-task-page issue-ticket-add">
        <div className={`issue-add-task-card${isModal ? ' issue-add-task-card--modal' : ''}`}>
          {isModal ? (
            <div className="issue-form-modal-header">
              <h2 className="issue-form-modal-title">Add {kindLabel}</h2>
              <button
                type="button"
                className="issue-form-modal-close"
                onClick={handleBack}
                aria-label="Close"
              >
                ×
              </button>
            </div>
          ) : (
            <PageHeader title={`Add ${kindLabel}`} showBackButton={true} onBackClick={handleBack} />
          )}
          {error && <div className="issue-status-message issue-status-message--error">{error}</div>}
          {submitting && (
            <div className="issue-add-task-submitting-overlay">
              Creating {kindLower}, please wait...
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <div className="issue-add-task-section issue-add-task-section--compact">
              <div className="issue-add-task-section-title">1. Basic Details</div>
              <div className="issue-add-task-grid-2">
                <TaskFormSelect
                  name="type"
                  label="Type"
                  value={form.type}
                  onChange={handleSelectChange}
                  icon={FiClipboard}
                  iconClassName="issue-custom-select-field-icon--issue-type"
                  options={[
                    { value: 'issue', label: 'Issue' },
                    { value: 'complaint', label: 'Complaint' },
                  ]}
                  required
                />
                <TaskFormSelect
                  name="scope"
                  label="Scope"
                  value={form.scope}
                  onChange={handleSelectChange}
                  icon={FiClipboard}
                  iconClassName="issue-custom-select-field-icon--issue-type"
                  options={[
                    { value: 'internal', label: 'Internal' },
                    { value: 'external', label: 'External' },
                  ]}
                  required
                />
                <ProjectProgramSelect
                  value={form.project_name}
                  onChange={handleProjectChange}
                />
                <FormInput
                  name="title"
                  label={`${kindLabel} Title`}
                  value={form.title}
                  onChange={handleChange}
                  placeholder={`Enter ${kindLower} title`}
                  required
                />
              </div>
              <div className="issue-add-task-description-wrap">
                <FormTextarea
                  name="description"
                  label="Description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder={`Enter a brief description of the ${kindLower}...`}
                  rows={3}
                  maxLength={500}
                  required
                />
                <div className="issue-add-task-char-count">
                  {(form.description || '').length}/500
                </div>
              </div>
            </div>

            <div className="issue-add-task-section issue-add-task-section--compact" style={{ marginBottom: '0.85rem' }}>
              <div className="issue-add-task-section-title">2. {kindLabel} Setup</div>
              <div className="issue-add-task-setup-grid">
                <div className="issue-add-task-setup-assignees">
                  <SearchableMultiSelect
                    label="Assigned Users"
                    onSearch={searchAssignees}
                    onSelect={(users) => setAssignedUsers(users)}
                    onClear={() => setAssignedUsers([])}
                    value={assignedUsers}
                    displayKey="first_name"
                    valueKey="id"
                    allowResearch={true}
                    debounceDelay={500}
                    minSearchLength={2}
                    required
                    placeholder="Select users..."
                    renderOption={(user) => (
                      <div className="assign-user-option">
                        <div className="assign-user-name">
                          {user.first_name} {user.last_name}
                        </div>
                        <div className="assign-user-email">
                          {user.email}
                        </div>
                        {user.department && (
                          <div className="assign-user-meta">
                            {user.department} • {user.role || 'User'}
                          </div>
                        )}
                      </div>
                    )}
                  />
                </div>
                <TaskFormSelect
                  name="workflow_type"
                  label="Workflow Type"
                  value={form.workflow_type}
                  onChange={handleSelectChange}
                  icon={FiGitBranch}
                  iconClassName="issue-custom-select-field-icon--workflow"
                  options={['standard', 'approval_required'].map((w) => ({
                    value: w,
                    label: w
                      .split('_')
                      .map((x) => x[0].toUpperCase() + x.slice(1))
                      .join(' ')
                  }))}
                  required
                />
                {form.workflow_type === 'approval_required' && (
                  <div className="issue-add-task-conditional-block">
                    <SearchableMultiSelect
                      label="Approvers"
                      apiEndpoint="/users/options"
                      apiParams={multiSelectParams}
                      onSelect={(users) => setApproverUsers(users)}
                      onClear={() => setApproverUsers([])}
                      value={approverUsers}
                      displayKey="first_name"
                      valueKey="id"
                      allowResearch={true}
                      debounceDelay={500}
                      minSearchLength={2}
                      renderOption={(user) => (
                        <div className="assign-user-option">
                          <div className="assign-user-name">
                            {user.first_name} {user.last_name}
                          </div>
                          <div className="assign-user-email">
                            {user.email}
                          </div>
                          {user.department && (
                            <div className="assign-user-meta">
                              {user.department} • {user.role || 'User'}
                            </div>
                          )}
                        </div>
                      )}
                    />
                  </div>
                )}
                <TaskFormSelect
                  name="priority"
                  label="Priority"
                  value={form.priority}
                  onChange={handleSelectChange}
                  icon={FiAlignJustify}
                  iconClassName="issue-custom-select-field-icon--priority"
                  options={['low', 'medium', 'high', 'critical'].map((p) => ({
                    value: p,
                    label: p[0].toUpperCase() + p.slice(1)
                  }))}
                  required
                />
                <TaskFormSelect
                  name="task_type"
                  label="Schedule"
                  value={form.task_type}
                  onChange={handleSelectChange}
                  icon={FiClipboard}
                  iconClassName="issue-custom-select-field-icon--issue-type"
                  options={[
                    { value: 'one_time', label: `One-time ${kindLower}` },
                    { value: 'recurring', label: `Recurring ${kindLower}` },
                    { value: 'project_linked', label: `Project-linked ${kindLower}` }
                  ]}
                  required
                />
              </div>
              {form.task_type === 'recurring' && (
                <div className="issue-add-task-conditional-block">
                  <div className="issue-add-task-grid-2">
                    <TaskFormSelect
                      name="recurrence_frequency"
                      label="Recurring Frequency"
                      value={form.recurrence_frequency}
                      onChange={handleSelectChange}
                      showDefaultOption
                      options={['daily', 'weekly', 'monthly', 'quarterly', 'annually', 'other'].map(
                        (f) => ({
                          value: f,
                          label: f[0].toUpperCase() + f.slice(1)
                        })
                      )}
                      required
                    />
                    {form.recurrence_frequency === 'other' && (
                      <FormInput
                        name="custom_recurrence_days"
                        label="Custom Recurrence Days"
                        type="number"
                        min="1"
                        value={form.custom_recurrence_days}
                        onChange={handleChange}
                        placeholder="Enter number of days"
                        required
                      />
                    )}
                  </div>

                  <div className="recurrence-end-section" style={{ marginTop: '0.75rem' }}>
                    <div className="issue-add-task-conditional-label">End Condition</div>
                    <div className="issue-add-task-grid-2">
                      <TaskFormSelect
                        name="recurrence_end_type"
                        label="End After"
                        value={form.recurrence_end_type}
                        onChange={handleSelectChange}
                        options={[
                          { value: 'never', label: 'Indefinitely (No end date)' },
                          { value: 'on_date', label: 'On specific date' },
                          { value: 'after_occurrences', label: 'After number of occurrences' }
                        ]}
                      />
                      {form.recurrence_end_type === 'on_date' && (
                        <FormInput
                          name="recurrence_end_date"
                          label="End Date"
                          type="date"
                          value={form.recurrence_end_date}
                          onChange={handleChange}
                          required
                        />
                      )}
                      {form.recurrence_end_type === 'after_occurrences' && (
                        <FormInput
                          name="recurrence_end_occurrences"
                          label="Number of Occurrences"
                          type="number"
                          min="1"
                          value={form.recurrence_end_occurrences}
                          onChange={handleChange}
                          required
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}

              {assignedUsers.length > 0 && (
                <div className="issue-add-task-assignees-summary-compact">
                  <div className="assign-users-hint">
                    {'\u2713'} {assignedUsers.length}{' '}
                    {assignedUsers.length === 1 ? 'user selected' : 'users selected'}
                  </div>
                  <div className="assign-users-summary">
                    <div className="assign-users-summary-label">
                      Selected Assignees:
                    </div>
                    {assignedUsers.map((u) => (
                      <div
                        key={u.id}
                        className="assign-users-row"
                      >
                        <div className="assign-users-row-col">
                          <FormInput
                            name={`user_${u.id}_label`}
                            label=""
                            value={userDisplayName(u)}
                            onChange={() => { }}
                            disabled
                          />
                        </div>
                        <div className="assign-users-row-col">
                          <FormInput
                            name={`dept_${u.id}`}
                            label=""
                            value={formatDepartment(
                              assignedUserDepartments[u.id] ||
                              u.department ||
                              user?.department ||
                              ''
                            )}
                            onChange={() => { }}
                            disabled
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="issue-add-task-split-row">
              <div className="issue-add-task-section issue-add-task-section--compact issue-add-task-section--schedule">
                <div className="issue-add-task-section-title">3. Schedule</div>
                <div className="issue-add-task-grid-1">
                  <FormInput
                    name="start_date"
                    label="Start Date"
                    type="date"
                    value={form.start_date}
                    onChange={handleChange}
                    required
                  />
                  <FormInput
                    name="due_date"
                    label={form.task_type === 'recurring' ? `Due Date (of first ${kindLower}) - Auto-calculated` : 'Due Date'}
                    type="date"
                    value={form.due_date}
                    onChange={handleChange}
                    disabled={form.task_type === 'recurring' && form.recurrence_frequency}
                    required
                    placeholder={form.task_type === 'recurring' ? 'Select frequency to auto-calculate' : undefined}
                  />
                </div>
              </div>

              <div className="issue-add-task-section issue-add-task-section--compact issue-add-task-section--mov">
                <div className="issue-add-task-section-title">4. Means of Verification (MOV)</div>
                {movItems.map((item, index) => (
                  <div key={index} className="mov-item-row">
                    <FormInput
                      name={`mov_item_${index}`}
                      label={index === 0 ? 'MOV Item' : ''}
                      value={item.text}
                      onChange={(e) => handleMovChange(index, e.target.value)}
                      placeholder="Define a clear, specific, and measurable verification point"
                    />
                    {assignedUsers.length > 1 && (
                      <MovAssignmentPicker
                        assignedUsers={assignedUsers}
                        userId={item.user_id}
                        onChange={(userId) => handleMovUserChange(index, userId)}
                        onAssignAll={handleMovAssignAll}
                        disabled={submitting || !taskPerms.canCreate}
                      />
                    )}
                    {movItems.length > 1 && (
                      <button
                        type="button"
                        className="mov-item-remove-button"
                        onClick={() => handleMovRemove(index)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
                <div className="mov-actions">
                  <button
                    type="button"
                    className="mov-item-add-button"
                    onClick={handleMovAdd}
                  >
                    <FiPlus /> Add MOV Item
                  </button>
                </div>
              </div>
            </div>

            <div className="issue-add-task-section issue-add-task-section--compact" style={{ marginBottom: '0.85rem' }}>
              <RequestPendingAttachments
                ref={attachmentsRef}
                classPrefix="issue"
                titleClassName="issue-add-task-section-title"
                items={pendingAttachments}
                onChange={setPendingAttachments}
                disabled={submitting || !taskPerms.canCreate}
              />
            </div>

            <div className="issue-add-task-footer issue-add-task-footer--actions">
              <button
                type="button"
                className="issue-add-task-cancel-btn"
                onClick={handleBack}
              >
                Cancel
              </button>
              <button
                className="issue-add-task-submit primary-button"
                type="submit"
                disabled={submitting || !taskPerms.canCreate}
                title={createTitle}
              >
                <FiPlus />
                {submitting ? 'Submitting....' : `Create ${kindLabel}`}
              </button>
            </div>
          </form>
          </div>
        </div>
    </>
  );
};

export default AddTask;