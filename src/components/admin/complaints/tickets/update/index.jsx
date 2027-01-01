import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FiAlignJustify, FiClipboard, FiFlag, FiGitBranch, FiPlus, FiTrash2 } from 'react-icons/fi';
import axiosInstance from '../../../../../utils/axios';
import { toast } from 'react-toastify';
import Navbar from '../../../../Navbar';
import PageHeader from '../../../../common/PageHeader';
import FormInput from '../../../../common/FormInput';
import FormTextarea from '../../../../common/FormTextarea';
import { useAuth } from '../../../../../context/AuthContext';
import {
  getComplaintCasePermissions,
  getComplaintPermissions,
} from '../../../../../utils/permissions';
import { complaintsBasePath } from '../../../../../utils/admin';
import { splitDescriptionAndMov } from '../../../../../utils/movEncoding';
import SearchableDropdown from '../../../../common/SearchableDropdown';
import SearchableMultiSelect from '../../../../common/SearchableMultiSelect';
import RequestPendingAttachments, {
  uploadPendingRequestAttachments,
} from '../../shared/RequestPendingAttachments';
import MovAssignmentPicker from '../shared/IssueMovAssignmentPicker';
import { getRequestDisplayNumber } from '../../cases/shared/complaintCaseConfig';
import {
  REQUEST_QUEUES,
  REQUEST_LOCATIONS,
  REQUEST_IMPACT,
  REQUEST_SLA_MINUTES,
  getRequestPriority,
  formatWorkingDuration,
  addWorkingMinutes,
  formatLocalDate,
  parseHelpRequestDescription,
} from '../../cases/shared/helpRequestConfig';
import {
  COMPLAINT_CATEGORIES,
  DEPARTMENT_OPTIONS,
  getDepartmentLabel,
} from '../../cases/shared/complaintCaseConfig';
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
          <button type="button" className="issue-custom-select-clear-btn" onClick={handleClear}>❌</button>
        )}

        {isOpen && (
          <div className="issue-custom-select-dropdown">
            <div className="issue-custom-select-dropdown-header">
              <span className="issue-custom-select-dropdown-title">
                {selectionStep === 'category' ? 'Select Category' : projectCategory}
              </span>
              {selectionStep === 'item' && (
                <button type="button" className="issue-custom-select-back-link" onClick={handleBack}>
                  ◀ Back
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

const HelpRequestUpdateFields = ({
  helpForm,
  setHelpForm,
  attachmentsContent,
}) => {
  const priority = helpForm.category
    ? getRequestPriority(helpForm.impact, helpForm.category)
    : null;
  const sla = priority ? REQUEST_SLA_MINUTES[priority] : null;

  return (
    <>
      <section className="issue-ticket-update__surface issue-ticket-update__section">
        <h3 className="issue-ticket-update__section-title"><span /> Request type</h3>
        <div className="issue-ticket-update__fixed-request-type">
          <strong>Get help</strong>
          <small>Update the request details while keeping this request type unchanged.</small>
        </div>
      </section>

      <section className="issue-ticket-update__surface issue-ticket-update__section">
        <h3 className="issue-ticket-update__section-title"><span /> Request details</h3>
        <p className="issue-ticket-update__hint">
          Choose the team and issue details so your request reaches the right people.
        </p>
        <p className="issue-ticket-update__field-heading">Who should handle it?</p>
        <div className="issue-ticket-update__queues">
          {Object.entries(REQUEST_QUEUES).map(([value, queue]) => (
            <label
              key={value}
              className={helpForm.queue === value ? 'is-selected' : ''}
            >
              <input
                type="radio"
                name="requestQueue"
                value={value}
                checked={helpForm.queue === value}
                onChange={() =>
                  setHelpForm((previous) => ({
                    ...previous,
                    queue: value,
                    category: '',
                    problem: '',
                  }))
                }
              />
              <span>
                <strong>{queue.label}</strong>
                <small>{queue.description}</small>
              </span>
            </label>
          ))}
        </div>

        <div className="issue-ticket-update__request-grid">
          <label className="form-label">
            Category <span className="required-mark">*</span>
            <select
              className="form-input"
              value={helpForm.category}
              onChange={(event) =>
                setHelpForm((previous) => ({
                  ...previous,
                  category: event.target.value,
                  problem: '',
                }))
              }
              required
            >
              <option value="">Select category</option>
              {Object.keys(REQUEST_QUEUES[helpForm.queue]?.categories || {}).map(
                (category) => (
                  <option key={category} value={category}>{category}</option>
                ),
              )}
            </select>
          </label>
          <label className="form-label">
            Problem <span className="required-mark">*</span>
            <select
              className="form-input"
              value={helpForm.problem}
              onChange={(event) =>
                setHelpForm((previous) => ({
                  ...previous,
                  problem: event.target.value,
                }))
              }
              disabled={!helpForm.category}
              required
            >
              <option value="">Select problem</option>
              {(REQUEST_QUEUES[helpForm.queue]?.categories[helpForm.category] || []).map(
                (problem) => (
                  <option key={problem} value={problem}>{problem}</option>
                ),
              )}
            </select>
          </label>
          <label className="form-label">
            Location <span className="required-mark">*</span>
            <select
              className="form-input"
              value={helpForm.location}
              onChange={(event) =>
                setHelpForm((previous) => ({
                  ...previous,
                  location: event.target.value,
                }))
              }
              required
            >
              <option value="">Select location</option>
              {REQUEST_LOCATIONS.map((location) => (
                <option key={location} value={location}>{location}</option>
              ))}
            </select>
          </label>
          <fieldset className="issue-ticket-update__impact">
            <legend>Who is affected?</legend>
            <div className="issue-ticket-update__impact-choices">
              {REQUEST_IMPACT.map((item) => (
                <label key={item.value}>
                  <input
                    type="radio"
                    name="requestImpact"
                    value={item.value}
                    checked={helpForm.impact === item.value}
                    onChange={() =>
                      setHelpForm((previous) => ({
                        ...previous,
                        impact: item.value,
                      }))
                    }
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      <section className="issue-ticket-update__surface issue-ticket-update__section">
        <h3 className="issue-ticket-update__section-title"><span /> Describe the request</h3>
        <div className="issue-ticket-update__request-grid">
          <FormInput
            label="Subject"
            name="helpTitle"
            value={helpForm.title}
            onChange={(event) =>
              setHelpForm((previous) => ({
                ...previous,
                title: event.target.value,
              }))
            }
            required
            maxLength={90}
            placeholder="Briefly summarize the issue"
          />
          <div className="form-group form-group--full">
            <FormTextarea
              label="Description"
              name="helpDescription"
              value={helpForm.description}
              onChange={(event) =>
                setHelpForm((previous) => ({
                  ...previous,
                  description: event.target.value,
                }))
              }
              rows={5}
              required
              placeholder="Describe what is happening and what you have tried"
            />
          </div>
          <div className="form-group form-group--full">
            {attachmentsContent}
          </div>
        </div>
        <div className="issue-ticket-update__sla" aria-live="polite">
          {!sla ? (
            <span>Choose a category to see the priority and expected time.</span>
          ) : (
            <>
              <span className={`issue-ticket-update__priority issue-ticket-update__issue-priority--${priority}`}>
                {priority} priority
              </span>
              <span>
                First response within <strong>{formatWorkingDuration(sla.first)}</strong>
              </span>
              <span>
                Resolved within <strong>{formatWorkingDuration(sla.resolution)}</strong>
              </span>
            </>
          )}
        </div>
      </section>
    </>
  );
};

const getUserDisplayName = (person) => (
  person?.full_name ||
  `${person?.first_name || ''} ${person?.last_name || ''}`.trim() ||
  person?.email ||
  'Unknown user'
);

const ComplaintCaseUpdateFields = ({
  complaintForm,
  setComplaintForm,
  targetDepartment,
  setTargetDepartment,
  nominatedDepartments,
  setNominatedDepartments,
  nominatedUsers,
  setNominatedUsers,
  selectedInvolvedPerson,
  setSelectedInvolvedPerson,
  canEditNominees,
  canEditDepartment,
  canEditConfidentiality,
  canEditNarrative,
  searchIssues,
}) => {
  const handleChange = (event) => {
    const { name, value } = event.target;
    setComplaintForm((previous) => ({ ...previous, [name]: value }));
  };
  const departmentSearch = async (term) => {
    const search = String(term || '').toLowerCase();
    return DEPARTMENT_OPTIONS.filter((department) =>
      department.label.toLowerCase().includes(search) ||
      department.value.toLowerCase().includes(search),
    ).map((department) => ({ id: department.value, name: department.label }));
  };

  return (
    <>
      <section className="issue-ticket-update__surface issue-ticket-update__case-section issue-ticket-update__case-mode">
        <h3 className="issue-ticket-update__section-title"><span /> What do you need?</h3>
        <div className="issue-ticket-update__case-mode-choice is-selected">
          <strong>Make a complaint</strong>
          <small>About behaviour or negligence. Kept confidential.</small>
        </div>
      </section>

      <section className="issue-ticket-update__surface issue-ticket-update__case-section">
        <h3 className="issue-ticket-update__section-title"><span /> Complaint details</h3>
        <div className="issue-ticket-update__case-grid">
          <label className="form-label">
            Complaint type <span className="required-mark">*</span>
            <select
              name="complaint_category"
              className="form-input"
              value={complaintForm.complaint_category}
              onChange={handleChange}
              required
            >
              <option value="">Select type</option>
              {COMPLAINT_CATEGORIES.map((category) => (
                <option key={category.value} value={category.value}>{category.label}</option>
              ))}
            </select>
          </label>
          {canEditNominees ? (
            <label className="form-label">
              Department it is about <span className="required-mark">*</span>
              <select
                className="form-input"
                value={targetDepartment}
                onChange={(event) => setTargetDepartment(event.target.value)}
                required
              >
                <option value="">Select department</option>
                {DEPARTMENT_OPTIONS.map((department) => (
                  <option key={department.value} value={department.value}>
                    {department.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="issue-ticket-update__case-department">
              Department it is about: {getDepartmentLabel(targetDepartment)}
            </p>
          )}
          {complaintForm.complaint_category === 'other' && (
            <FormInput
              label="Other complaint type"
              name="complaint_category_custom"
              value={complaintForm.complaint_category_custom}
              onChange={handleChange}
              required
              placeholder="Describe the complaint type"
            />
          )}
          <div className="issue-ticket-update__case-involved-person">
            <SearchableDropdown
              label="Person involved"
              name="accused_person_search"
              placeholder="Search users by name or email..."
              apiEndpoint="/users/options"
              apiParams={{ active: true }}
              value={selectedInvolvedPerson}
              displayKey="full_name"
              required
              onSelect={(person) => {
                setSelectedInvolvedPerson(person);
                setComplaintForm((previous) => ({
                  ...previous,
                  accused_person_name: getUserDisplayName(person),
                }));
              }}
              onClear={() => {
                setSelectedInvolvedPerson(null);
                setComplaintForm((previous) => ({ ...previous, accused_person_name: '' }));
              }}
              renderOption={(person) => (
                <div className="issue-ticket-update__case-person-option">
                  <strong>{getUserDisplayName(person)}</strong>
                  {person.email && <span>{person.email}</span>}
                  <span>Department: {getDepartmentLabel(person.department)}</span>
                </div>
              )}
              debounceDelay={350}
              minSearchLength={2}
            />
          </div>
          <div className="form-group issue-ticket-update__case-grid-full">
            <SearchableMultiSelect
              label="Related ticket (optional)"
              value={complaintForm.related_issue_id
                ? [{ id: complaintForm.related_issue_id, name: `Issue #${complaintForm.related_issue_id}` }]
                : []}
              onSelect={(items) => {
                const item = items[items.length - 1];
                setComplaintForm((previous) => ({
                  ...previous,
                  related_issue_id: item ? item.id : '',
                }));
              }}
              onSearch={searchIssues}
              valueKey="id"
              displayKey="name"
              placeholder="Link an existing ticket (optional)"
            />
          </div>
          <FormInput
            label="Subject"
            name="title"
            value={complaintForm.title}
            onChange={handleChange}
            required
            maxLength={90}
            placeholder="Brief summary of the complaint"
          />
          {complaintForm.department ? (
            <p className="issue-ticket-update__case-department">
              Submitted from your department: {getDepartmentLabel(complaintForm.department)}
            </p>
          ) : (
            <label className="form-label">
              Your department <span className="required-mark">*</span>
              <select
                name="department"
                className="form-input"
                value={complaintForm.department}
                onChange={handleChange}
                disabled={!canEditDepartment}
                required
              >
                <option value="">Select department</option>
                {DEPARTMENT_OPTIONS.map((department) => (
                  <option key={department.value} value={department.value}>
                    {department.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="form-group issue-ticket-update__case-grid-full">
            <FormTextarea
              label="What happened?"
              name="complainer_narrative"
              value={complaintForm.complainer_narrative}
              onChange={(event) =>
                setComplaintForm((previous) => ({
                  ...previous,
                  complainer_narrative: event.target.value,
                  description: event.target.value,
                }))
              }
              rows={5}
              required
              disabled={!canEditNarrative}
              placeholder="Describe what happened in detail"
            />
          </div>
        </div>
        <div className="issue-ticket-update__case-privacy">
          <label>
            <input
              type="checkbox"
              checked={complaintForm.hide_complainer_identity}
              onChange={(event) =>
                setComplaintForm((previous) => ({
                  ...previous,
                  hide_complainer_identity: event.target.checked,
                }))
              }
              disabled={!canEditConfidentiality}
            />
            Keep my identity confidential
          </label>
          <p>Your complaint is visible to authorized complaint officers.</p>
        </div>
      </section>

      <details className="issue-ticket-update__surface issue-ticket-update__case-extra">
        <summary>Additional complaint details (optional)</summary>
        <div className="issue-ticket-update__case-grid">
          <label className="form-label">
            Your department
            <select
              name="department"
              className="form-input"
              value={complaintForm.department}
              onChange={handleChange}
              disabled={!canEditDepartment}
            >
              <option value="">Select department</option>
              {DEPARTMENT_OPTIONS.map((department) => (
                <option key={department.value} value={department.value}>
                  {department.label}
                </option>
              ))}
            </select>
          </label>
          <FormInput
            label="Project / location"
            name="project_name"
            value={complaintForm.project_name}
            onChange={handleChange}
            placeholder="e.g. project site"
          />
          {canEditNominees && (
            <>
              <div className="form-group issue-ticket-update__case-grid-full">
                <SearchableMultiSelect
                  label="Additional departments involved (optional)"
                  value={nominatedDepartments}
                  onSelect={setNominatedDepartments}
                  onSearch={departmentSearch}
                  valueKey="id"
                  displayKey="name"
                  minSearchLength={0}
                  placeholder="Add another department"
                />
              </div>
              <div className="form-group issue-ticket-update__case-grid-full">
                <SearchableMultiSelect
                  label="Specific users involved (optional)"
                  value={nominatedUsers}
                  onSelect={setNominatedUsers}
                  apiEndpoint="/users/options"
                  apiParams={{ active: true }}
                  valueKey="id"
                  displayKey="full_name"
                  placeholder="Select users"
                />
              </div>
            </>
          )}
        </div>
      </details>
    </>
  );
};

const UpdateTask = ({
  taskId: taskIdProp,
  isModal = false,
  onClose,
  onSaved,
} = {}) => {
  const navigate = useNavigate();
  const { id: routeId } = useParams();
  const id = taskIdProp ?? routeId;
  const { user, permissions } = useAuth();
  const [form, setForm] = useState({
    title: '',
    description: '',
    department: '',
    priority: '',
    type: 'issue',
    scope: 'internal',
    status: '',
    workflow_type: '',
    task_type: '',
    recurrence_frequency: '',
    custom_recurrence_days: '',
    start_date: '',
    due_date: '',
    project_id: '',
    project_name: '',
    recurrence_rule: '',
    recurrence_next_date: '',
    recurrence_end_type: 'never',
    recurrence_end_date: '',
    recurrence_end_occurrences: ''
  });
  const [helpForm, setHelpForm] = useState({
    queue: '',
    category: '',
    problem: '',
    location: '',
    impact: 'me',
    title: '',
    description: '',
  });
  const [complaintForm, setComplaintForm] = useState({
    title: '',
    description: '',
    complainer_narrative: '',
    department: '',
    complaint_category: '',
    complaint_category_custom: '',
    accused_person_name: '',
    hide_complainer_identity: true,
    project_name: '',
    related_issue_id: '',
  });
  const [isComplaintCase, setIsComplaintCase] = useState(false);
  const [caseIsCreator, setCaseIsCreator] = useState(false);
  const [complaintTargetDepartment, setComplaintTargetDepartment] = useState('');
  const [nominatedDepartments, setNominatedDepartments] = useState([]);
  const [nominatedUsers, setNominatedUsers] = useState([]);
  const [selectedInvolvedPerson, setSelectedInvolvedPerson] = useState(null);
  const originalHelpRequestRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [originalStatus, setOriginalStatus] = useState('');
  const [originalWorkflowType, setOriginalWorkflowType] = useState('');
  const [assignedUsers, setAssignedUsers] = useState([]);
  const [assignedUserDepartments, setAssignedUserDepartments] = useState({});
  const [reportedByUsers, setReportedByUsers] = useState([]);
  const [approverUsers, setApproverUsers] = useState([]);
  const [movItems, setMovItems] = useState([{ text: '', user_id: null }]);
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [existingAttachments, setExistingAttachments] = useState([]);
  const [removingAttachmentId, setRemovingAttachmentId] = useState(null);
  const attachmentsRef = useRef(null);

  const formatDepartment = (dept) => {
    if (!dept) return '';
    return String(dept)
      .split('_')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' ');
  };

  const taskRouteBase = useMemo(() => complaintsBasePath(), []);

  const handleBack = useCallback(() => {
    if (isModal) {
      onClose?.();
      return;
    }
    navigate(isComplaintCase ? '/complaints/list' : `${taskRouteBase}/list`);
  }, [isComplaintCase, isModal, navigate, onClose, taskRouteBase]);

  const taskPerms = useMemo(
    () => getComplaintPermissions(permissions || {}, user?.department, user?.role),
    [permissions, user?.department, user?.role],
  );
  const casePerms = useMemo(
    () => getComplaintCasePermissions(permissions || {}, user?.department, user?.role),
    [permissions, user?.department, user?.role],
  );
  const isAdmin = ['admin', 'super_admin'].includes(String(user?.role || '').toLowerCase());
  const canEditCaseNominees =
    caseIsCreator ||
    isAdmin ||
    (casePerms.canViewNominees &&
      (casePerms.canManageNominees || casePerms.canInvestigate));
  const canEditCaseNarrative =
    caseIsCreator || casePerms.canAddNarrative || isAdmin;
  const searchRelatedIssues = useCallback(async (searchTerm) => {
    const response = await axiosInstance.post('/tickets/search', {
      pagination: { page: 1, pageSize: 20, sortField: 'created_at', sortOrder: 'DESC' },
      filters: { search: searchTerm, type: 'issue' },
    });
    const rows = (response.data?.data || []).filter(
      (row) => String(row.type || 'issue').toLowerCase() === 'issue',
    );
    return rows.map((row) => ({ id: row.id, name: `#${row.id} — ${row.title}` }));
  }, []);
  const multiSelectParams = useMemo(() => ({ active: true }), []);


  // Custom search function for assignees - allows self-assignment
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

  const canEditCompleted = taskPerms.canEditCompleted === true;

  const isHelpRequest = !isComplaintCase && form.type !== 'complaint';
  const isLockedCompleted =
    !isComplaintCase &&
    String(form.status).toLowerCase() === 'completed' &&
    !canEditCompleted;
  const kindLabel = form.type === 'complaint' ? 'Complaint' : 'Get help';
  const kindLower = kindLabel.toLowerCase();
  const updateTitle = referenceNumber
    ? `Update ${kindLabel} — ${referenceNumber}`
    : `Update ${kindLabel}`;

  const editTitle = isLockedCompleted
    ? `Your role cannot edit completed ${kindLower}s`
    : 'Save Changes';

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

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      setError('');
      setIsComplaintCase(false);
      try {
        const res = await axiosInstance.get(`/tickets/${id}?include_all_mov=true`);
        const t = res.data.data;
        setReferenceNumber(
          getRequestDisplayNumber({
            ...t,
            request_type: t.type === 'complaint' ? 'complaint' : 'help',
          }),
        );
        if (
          t.type === 'complaint' &&
          (t.complaint_code || t.complaint_workflow_status)
        ) {
          const caseResponse = await axiosInstance.get(`/tickets/case/${id}`);
          const complaint = caseResponse.data?.data || caseResponse.data;
          const departments = Array.isArray(complaint.nominated_departments)
            ? complaint.nominated_departments
            : [];
          const nomineeIds = Array.isArray(complaint.nominated_user_ids)
            ? [...new Set(complaint.nominated_user_ids.map(Number).filter((value) => value > 0))]
            : [];
          let selectedNominees = [];
          if (nomineeIds.length > 0) {
            const query = nomineeIds
              .map((nomineeId) => `ids=${encodeURIComponent(nomineeId)}`)
              .join('&');
            const usersResponse = await axiosInstance.get(
              `/users/by-ids${query ? `?${query}` : ''}`,
            );
            const users = Array.isArray(usersResponse.data)
              ? usersResponse.data
              : usersResponse.data?.data || [];
            const usersById = new Map(users.map((item) => [Number(item.id), item]));
            selectedNominees = nomineeIds.map((nomineeId) => (
              usersById.get(nomineeId) || {
                id: nomineeId,
                full_name: `User #${nomineeId}`,
              }
            ));
          }

          setIsComplaintCase(true);
          setCaseIsCreator(Number(complaint.created_by_id) === Number(user?.id));
          setForm((previous) => ({
            ...previous,
            title: complaint.title || '',
            description: complaint.description || '',
            type: 'complaint',
            status: complaint.status || '',
            department: complaint.department || '',
            project_name: complaint.project_name || '',
          }));
          const narrative = complaint.complainer_narrative || complaint.description || '';
          setComplaintForm({
            title: complaint.title || '',
            description: narrative,
            complainer_narrative: narrative,
            department: complaint.department || '',
            complaint_category: complaint.complaint_category || '',
            complaint_category_custom: complaint.complaint_category_custom || '',
            accused_person_name: complaint.accused_person_name || '',
            hide_complainer_identity: Boolean(complaint.hide_complainer_identity),
            project_name: complaint.project_name || '',
            related_issue_id: complaint.related_issue_id || '',
          });
          setComplaintTargetDepartment(departments[0] || '');
          setNominatedDepartments(
            departments.slice(1).map((department) => ({
              id: department,
              name: getDepartmentLabel(department),
            })),
          );
          setNominatedUsers(selectedNominees);
          setSelectedInvolvedPerson(
            complaint.accused_person_name
              ? { full_name: complaint.accused_person_name }
              : null,
          );
          setExistingAttachments(
            Array.isArray(complaint.attachments)
              ? complaint.attachments
              : Array.isArray(t.attachments)
                ? t.attachments
                : [],
          );
          setOriginalStatus(complaint.status || '');
          setOriginalWorkflowType(complaint.workflow_type || 'standard');
          return;
        }
        const { baseDescription, movItems: movFromDescription } = splitDescriptionAndMov(
          t.description || '',
        );
        const requestDetails = parseHelpRequestDescription(baseDescription);
        const requestQueue = REQUEST_QUEUES[t.department] ? t.department : '';
        setForm({
          title: t.title || '',
          description: baseDescription || '',
          department: t.department || '',
          priority: t.priority || '',
          type: t.type || 'issue',
          scope: t.scope || 'internal',
          status: t.status || '',
          workflow_type: t.workflow_type || '',
          task_type: t.complaint_type || t.task_type || '',
          start_date: t.start_date ? t.start_date.slice(0, 10) : '',
          due_date: t.due_date ? t.due_date.slice(0, 10) : '',
          project_id: t.project_id || '',
          project_name: t.project_name || '',
          recurrence_rule: t.recurrence_rule || '',
          recurrence_next_date: t.recurrence_next_date ? t.recurrence_next_date.slice(0, 10) : '',
          recurrence_frequency: [
            'daily',
            'weekly',
            'monthly',
            'quarterly',
            'annually'
          ].includes(t.recurrence_rule)
            ? t.recurrence_rule
            : t.recurrence_rule ? 'other' : '',
          custom_recurrence_days: t.recurrence_rule && ![
            'daily',
            'weekly',
            'monthly',
            'quarterly',
            'annually'
          ].includes(t.recurrence_rule)
            ? t.recurrence_rule.replace(' days', '')
            : '',
          recurrence_end_type: t.recurrence_end_type || 'never',
          recurrence_end_date: t.recurrence_end_date ? t.recurrence_end_date.slice(0, 10) : '',
          recurrence_end_occurrences: t.recurrence_end_occurrences || ''
        });
        setHelpForm({
          queue: requestQueue,
          category: requestDetails.category,
          problem: requestDetails.problem,
          location: requestDetails.location,
          impact: requestDetails.impact,
          title: t.title || '',
          description: requestDetails.description,
        });
        originalHelpRequestRef.current =
          requestDetails.hasMetadata && requestQueue
            ? {
              queue: requestQueue,
              category: requestDetails.category,
              problem: requestDetails.problem,
              location: requestDetails.location,
              impact: requestDetails.impact,
            }
            : null;
        const existingMovItems = Array.isArray(t.mov_items)
          ? t.mov_items
            .map((text) => String(text || '').trim())
            .filter((text) => text.length > 0)
          : [];
        const combinedMovItems =
          existingMovItems.length > 0
            ? existingMovItems
            : movFromDescription && movFromDescription.length > 0
              ? movFromDescription
              : [];
        const persistedMovAssignments = Array.isArray(t.mov_assignments)
          ? t.mov_assignments
          : [];
        setMovItems(
          combinedMovItems.length > 0
            ? combinedMovItems.map((text, index) => ({
              text,
              user_id: persistedMovAssignments.find(
                (item) => Number(item.mov_index) === index,
              )?.user_id ?? null,
            }))
            : [{ text: '', user_id: null }],
        );
        setExistingAttachments(Array.isArray(t.attachments) ? t.attachments : []);

        const idsFromAssigned = Array.isArray(t.assigned_user_ids)
          ? t.assigned_user_ids.filter((n) => Number.isInteger(n) && n > 0)
          : [];
        const idsFromMeta = Array.isArray(t.assigned_users_meta)
          ? t.assigned_users_meta
            .map((m) => (m && m.user_id ? m.user_id : null))
            .filter((n) => Number.isInteger(n) && n > 0)
          : [];
        const idsFromApprovers = Array.isArray(t.approval_required_user_ids)
          ? t.approval_required_user_ids.filter(
            (n) => Number.isInteger(Number(n)) && Number(n) > 0
          )
          : [];
        const uniqueIds = Array.from(
          new Set([
            ...(idsFromAssigned || []),
            ...(idsFromMeta || []),
            ...idsFromApprovers
          ])
        );

        const deptMap = {};
        if (Array.isArray(t.assigned_users_meta)) {
          t.assigned_users_meta.forEach((m) => {
            if (m && m.user_id) deptMap[m.user_id] = m.department;
          });
        }
        setAssignedUserDepartments(deptMap);

        if (uniqueIds.length > 0) {
          try {
            const query = uniqueIds
              .map((idVal) => `ids=${encodeURIComponent(idVal)}`)
              .join('&');
            const byIds = await axiosInstance.get(
              `/users/by-ids${query ? `?${query}` : ''}`
            );
            const usersArray = Array.isArray(byIds.data) ? byIds.data : [];
            const assignedSet = new Set(idsFromAssigned.map((v) => Number(v)));
            setAssignedUsers(
              usersArray.filter((u) => assignedSet.has(Number(u.id)))
            );
            const approverSet = new Set(
              idsFromApprovers.map((v) => Number(v))
            );
            setApproverUsers(
              usersArray.filter((u) => approverSet.has(Number(u.id)))
            );
          } catch {
            setAssignedUsers(idsFromAssigned.map((idVal) => ({ id: idVal })));
            setApproverUsers(
              idsFromApprovers.map((idVal) => ({ id: Number(idVal) }))
            );
          }
        } else {
          setAssignedUsers([]);
        }

        if (t.reported_by) {
          setReportedByUsers([t.reported_by]);
        } else {
          setReportedByUsers([]);
        }
        setOriginalStatus(t.status || '');
        setOriginalWorkflowType(t.workflow_type || 'standard');
      } catch (e) {
        setError(e.response?.data?.message || `Failed to load ${kindLower}.`);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [id, user?.id]);

  const statusOptions = useMemo(() => {
    const s = originalStatus;
    const w = originalWorkflowType;
    let allowed = [];

    switch (s) {
      case 'draft':
        allowed = ['open'];
        break;
      case 'open':
        allowed = ['in_progress', 'cancelled'];
        break;
      case 'in_progress':
        allowed = ['completed', 'cancelled'];
        break;
      case 'completed':
        allowed =
          w === 'approval_required'
            ? ['pending_approval', 'in_progress']
            : ['closed', 'in_progress'];
        break;
      case 'pending_approval':
        allowed = ['approved', 'rejected', 'closed', 'in_progress'];
        break;
      case 'approved':
        allowed = ['closed'];
        break;
      case 'rejected':
        allowed = ['in_progress', 'cancelled'];
        break;
      case 'closed':
      case 'cancelled':
        allowed = ['open'];
        break;
      default:
        allowed = [];
    }
    if (!allowed.includes(s) && s) allowed.push(s);
    return allowed.map((status) => ({
      value: status,
      label: status
        .split('_')
        .map((w) => w[0].toUpperCase() + w.slice(1))
        .join(' ')
    }));
  }, [originalStatus, originalWorkflowType]);

  const getAttachmentHref = (urlStr) => {
    if (!urlStr) return '#';
    if (urlStr.startsWith('http://') || urlStr.startsWith('https://')) {
      return urlStr;
    }
    const base = axiosInstance.defaults.baseURL || '';
    return `${base.replace(/\/$/, '')}${urlStr}`;
  };

  const handleRemoveExistingAttachment = async (attachmentId) => {
    if (!window.confirm('Remove this attachment?')) return;
    setRemovingAttachmentId(attachmentId);
    try {
      await axiosInstance.delete(`/tickets/${id}/attachments/${attachmentId}`);
      setExistingAttachments((prev) =>
        prev.filter((a) => a.id !== attachmentId),
      );
      toast.success('Attachment removed.');
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Failed to remove attachment.',
      );
    } finally {
      setRemovingAttachmentId(null);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };

      // Auto-calculate due date when start_date or recurrence_frequency changes
      if ((name === 'start_date' || name === 'recurrence_frequency') && prev.task_type === 'recurring') {
        const startDate = name === 'start_date' ? value : prev.start_date;
        const frequency = name === 'recurrence_frequency' ? value : prev.recurrence_frequency;
        const calculatedDueDate = calculateDueDate(startDate, frequency);
        if (calculatedDueDate) {
          next.due_date = calculatedDueDate;
        }
      }

      if (name === 'custom_recurrence_days') {
        next.recurrence_rule = value ? `${value} days` : '';
      }
      return next;
    });
  };

  const handleSelectChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };

      // Auto-calculate due date when recurrence_frequency changes
      if (name === 'recurrence_frequency' && prev.task_type === 'recurring') {
        const calculatedDueDate = calculateDueDate(prev.start_date, value);
        if (calculatedDueDate) {
          next.due_date = calculatedDueDate;
        }
      }

      if (name === 'recurrence_frequency') {
        if (value === 'other') {
          next.recurrence_rule = next.custom_recurrence_days ? `${next.custom_recurrence_days} days` : '';
        } else {
          next.recurrence_rule = value || '';
          next.custom_recurrence_days = '';
        }
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isComplaintCase) {
      if (!complaintForm.title.trim()) {
        const message = 'Title is required';
        setError(message);
        toast.error(message);
        return;
      }
      if (!complaintForm.accused_person_name.trim()) {
        const message = 'Select the person involved in the complaint';
        setError(message);
        toast.error(message);
        return;
      }
      if (canEditCaseNominees && !complaintTargetDepartment) {
        const message = 'Nominate at least one department';
        setError(message);
        toast.error(message);
        return;
      }
      if (!complaintForm.complaint_category) {
        const message = 'Select a complaint type';
        setError(message);
        toast.error(message);
        return;
      }
      if (
        complaintForm.complaint_category === 'other' &&
        !complaintForm.complaint_category_custom.trim()
      ) {
        const message = 'Enter a custom complaint type';
        setError(message);
        toast.error(message);
        return;
      }
      if (canEditCaseNarrative && !complaintForm.complainer_narrative.trim()) {
        const message = 'Describe what happened';
        setError(message);
        toast.error(message);
        return;
      }
      if (caseIsCreator && !complaintForm.department) {
        const message = 'Select your department';
        setError(message);
        toast.error(message);
        return;
      }

      setSaving(true);
      setError('');
      try {
        const payload = {
          title: complaintForm.title.trim(),
          complaint_category: complaintForm.complaint_category,
          complaint_category_custom:
            complaintForm.complaint_category === 'other'
              ? complaintForm.complaint_category_custom.trim()
              : undefined,
          accused_person_name: complaintForm.accused_person_name.trim(),
          project_name: complaintForm.project_name.trim(),
          related_issue_id: complaintForm.related_issue_id
            ? Number(complaintForm.related_issue_id)
            : null,
        };
        if (canEditCaseNarrative) {
          payload.description = complaintForm.complainer_narrative.trim();
          payload.complainer_narrative = complaintForm.complainer_narrative.trim();
        }
        if (caseIsCreator) {
          payload.department = complaintForm.department;
          payload.hide_complainer_identity = complaintForm.hide_complainer_identity;
        }
        if (canEditCaseNominees) {
          payload.nominated_departments = [
            ...new Set([
              complaintTargetDepartment,
              ...nominatedDepartments.map((department) => department.id || department.value),
            ]),
          ];
          payload.nominated_user_ids = nominatedUsers.map((nominee) =>
            Number(nominee.id || nominee.value),
          );
        }

        const response = await axiosInstance.patch(`/tickets/case/${id}`, payload);
        const updatedCase = response?.data?.data || null;
        toast.success('Complaint updated.');

        const toUpload =
          attachmentsRef.current?.collectForSubmit?.() || pendingAttachments;
        if (toUpload.length > 0) {
          const { uploaded, failed } = await uploadPendingRequestAttachments({
            axiosInstance,
            ticketId: id,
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
                ? 'Complaint updated, but failed to upload 1 attachment.'
                : `Complaint updated, but failed to upload ${failed} attachments.`,
            );
          }
        }

        if (isModal) {
          onSaved?.(updatedCase || { id: Number(id) });
          onClose?.();
          return;
        }
        navigate(`/complaints/view/${id}`, { replace: true });
      } catch (requestError) {
        const message =
          requestError.response?.data?.message || 'Failed to update complaint.';
        setError(message);
        toast.error(message);
      } finally {
        setSaving(false);
      }
      return;
    }

    if (isHelpRequest) {
      if (!helpForm.queue || !helpForm.category || !helpForm.problem || !helpForm.location) {
        const message = 'Select a queue, category, problem, and location';
        setError(message);
        toast.error(message);
        return;
      }
      if (!helpForm.title.trim() || !helpForm.description.trim()) {
        const message = 'Subject and description are required';
        setError(message);
        toast.error(message);
        return;
      }
      if (String(form.status).toLowerCase() === 'completed' && !canEditCompleted) {
        const message = `Your role cannot edit completed ${kindLower}s`;
        setError(message);
        toast.error(message);
        return;
      }

      setSaving(true);
      setError('');
      try {
        const priority = getRequestPriority(helpForm.impact, helpForm.category);
        const sla = REQUEST_SLA_MINUTES[priority];
        const previousDetails = originalHelpRequestRef.current;
        const detailsChanged =
          !previousDetails ||
          previousDetails.queue !== helpForm.queue ||
          previousDetails.category !== helpForm.category ||
          previousDetails.problem !== helpForm.problem ||
          previousDetails.location !== helpForm.location ||
          previousDetails.impact !== helpForm.impact;
        const payload = {
          title: helpForm.title.trim(),
          description: helpForm.description.trim(),
          department: helpForm.queue,
          priority,
          type: 'issue',
          scope: 'internal',
          request_category: helpForm.category,
          request_problem: helpForm.problem,
          request_location: helpForm.location,
          request_impact: helpForm.impact,
          mov_items: movItems
            .map((item) => String(item.text || '').trim())
            .filter(Boolean),
        };
        if (detailsChanged) {
          payload.due_date = formatLocalDate(
            addWorkingMinutes(new Date(), sla.resolution),
          );
        }

        const res = await axiosInstance.patch(`/tickets/${id}`, payload);
        const updatedTask = res?.data?.data || null;
        toast.success('Get help request updated.');

        const toUpload =
          attachmentsRef.current?.collectForSubmit?.() || pendingAttachments;
        if (toUpload.length > 0) {
          const { uploaded, failed } = await uploadPendingRequestAttachments({
            axiosInstance,
            ticketId: id,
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
                ? 'Request updated, but failed to upload 1 attachment.'
                : `Request updated, but failed to upload ${failed} attachments.`,
            );
          }
        }

        if (isModal) {
          onSaved?.(updatedTask || { id: Number(id) });
          onClose?.();
          return;
        }
        navigate(`${taskRouteBase}/view/${id}`, { replace: true });
      } catch (requestError) {
        const message =
          requestError.response?.data?.message || 'Failed to update Get help request.';
        setError(message);
        toast.error(message);
      } finally {
        setSaving(false);
      }
      return;
    }

    setSaving(true);
    setError('');
    try {
      const movItemsClean = Array.isArray(movItems)
        ? movItems
          .map((item) => ({ ...item, text: String(item.text || '').trim() }))
          .filter((item) => item.text.length > 0)
        : [];
      if (movItemsClean.length === 0) {
        const msg =
          `At least one Means of Verification (MOV) item is required for every ${kindLower}.`;
        setError(msg);
        toast.error(msg);
        setSaving(false);
        return;
      }

      // FIXED: Do NOT encode MOV into description - send it separately via mov_items field
      const payload = {
        title: form.title || undefined,
        description: form.description || undefined,
        priority: form.priority || undefined,
        type: form.type || undefined,
        scope: form.scope || undefined,
        status: form.status || undefined,
        workflow_type: form.workflow_type || undefined,
        complaint_type: form.task_type || undefined,
        task_type: form.task_type || undefined,
        start_date: form.start_date || undefined,
        due_date: form.due_date || undefined,
        project_name: form.project_name || undefined,
        assigned_users: assignedUsers && assignedUsers.length > 0
          ? assignedUsers.map((u) => u.id)
          : undefined,
        assigned_users_meta:
          assignedUsers && assignedUsers.length > 0
            ? assignedUsers.map((u) => ({
              user_id: u.id,
              department:
                assignedUserDepartments[u.id] ||
                form.department ||
                'admin'
            }))
            : undefined,
        approval_required_user_ids:
          approverUsers && approverUsers.length > 0
            ? approverUsers.map((u) => u.id)
            : undefined,
        reported_by_id:
          Array.isArray(reportedByUsers) && reportedByUsers.length > 0
            ? reportedByUsers[0].id
            : undefined,
        recurrence_rule:
          form.task_type === 'recurring' ? form.recurrence_rule || undefined : undefined,
        recurrence_next_date:
          form.task_type === 'recurring' ? form.recurrence_next_date || undefined : undefined,
        recurrence_end_type: form.recurrence_end_type || undefined,
        recurrence_end_date: form.recurrence_end_date || undefined,
        recurrence_end_occurrences: form.recurrence_end_occurrences ? parseInt(form.recurrence_end_occurrences) : undefined,
        mov_items: movItemsClean.map((item) => item.text),
        mov_assignments: movItemsClean.map((item, mov_index) => ({
          mov_index,
          user_id: assignedUsers.length === 1 ? assignedUsers[0].id : item.user_id,
        })),
      };
      const res = await axiosInstance.patch(`/tickets/${id}`, payload);
      const updatedTask = res?.data?.data || null;
      toast.success(`${kindLabel} updated. Email notification will be sent if configured.`);

      const toUpload =
        attachmentsRef.current?.collectForSubmit?.() || pendingAttachments;
      if (toUpload.length > 0) {
        const { uploaded, failed } = await uploadPendingRequestAttachments({
          axiosInstance,
          ticketId: id,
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
              ? `${kindLabel} updated, but failed to upload 1 attachment.`
              : `${kindLabel} updated, but failed to upload ${failed} attachments.`,
          );
        }
      }

      if (isModal) {
        onSaved?.(updatedTask || { id: Number(id) });
        onClose?.();
        return;
      }
      navigate(`${taskRouteBase}/view/${id}`, { replace: true });
    } catch (e2) {
      setError(e2.response?.data?.message || `Failed to update ${kindLower}.`);
      toast.error(e2.response?.data?.message || `Failed to update ${kindLower}.`);
    } finally {
      setSaving(false);
    }
  };

  const attachmentFields = (
    <>
      {existingAttachments.length > 0 && (
        <div className="issue-existing-attachments issue-ticket-update__existing-attachments">
          <div className="issue-ticket-update__subheading">Current attachments</div>
          <ul className="request-pending-attachments__list">
            {existingAttachments.map((attachment) => {
              const displayName = attachment.description || attachment.file_name;
              return (
                <li key={attachment.id} className="request-pending-attachments__item">
                  <div className="request-pending-attachments__item-main">
                    <strong>{displayName}</strong>
                    {attachment.description &&
                      attachment.file_name &&
                      attachment.description !== attachment.file_name && (
                        <span>{attachment.file_name}</span>
                      )}
                  </div>
                  <div className="issue-ticket-update__attachment-actions">
                    <a
                      href={getAttachmentHref(attachment.file_url)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View
                    </a>
                    <button
                      type="button"
                      className="request-pending-attachments__remove"
                      onClick={() => handleRemoveExistingAttachment(attachment.id)}
                      disabled={
                        removingAttachmentId === attachment.id ||
                        saving ||
                        isLockedCompleted
                      }
                      title="Remove"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <RequestPendingAttachments
        ref={attachmentsRef}
        classPrefix="issue"
        titleClassName="issue-add-task-section-title"
        items={pendingAttachments}
        onChange={setPendingAttachments}
        fileInputId="ticket-update-attachment-file"
        title={existingAttachments.length > 0 ? 'Add more attachments' : 'Attachments'}
        disabled={saving || isLockedCompleted}
      />
    </>
  );

  if (loading) {
    return (
      <>
        {!isModal && <Navbar />}
        <div
          className={`issue-ticket-update ${
            isModal ? 'issue-ticket-update--modal' : 'issue-ticket-update__wrapper'
          }`}
        >
          {isModal ? (
            <div className="issue-ticket-update__modal-header">
              <h2 className="issue-ticket-update__modal-title">{updateTitle}</h2>
                <button
                  type="button"
                  className="issue-ticket-update__modal-close"
                  onClick={handleBack}
                  aria-label="Close"
                >
                  Ã—
                </button>
            </div>
          ) : (
            <PageHeader title={updateTitle} showBackButton={true} onBackClick={handleBack} />
          )}
          <div
            className={
              isModal
                ? 'issue-ticket-update__content issue-ticket-update__content--modal'
                : 'list-content issue-ticket-update__content'
            }
          >
            <div className="issue-status-message">Loading {kindLower}...</div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {!isModal && <Navbar />}
      <div
        className={`issue-ticket-update ${
          isModal ? 'issue-ticket-update--modal' : 'issue-ticket-update__wrapper'
        }`}
      >
        {isModal ? (
          <div className="issue-ticket-update__modal-header">
            <h2 className="issue-ticket-update__modal-title">{updateTitle}</h2>
              <button
                type="button"
                className="issue-ticket-update__modal-close"
                onClick={handleBack}
                aria-label="Close"
              >
                Ã—
              </button>
          </div>
        ) : (
          <PageHeader title={updateTitle} showBackButton={true} onBackClick={handleBack} />
        )}
        <div
          className={
            isModal
              ? 'issue-ticket-update__content issue-ticket-update__content--modal'
              : 'list-content issue-ticket-update__content'
          }
        >
          {error && <div className="issue-status-message issue-status-message--error">{error}</div>}
          <form className="issue-ticket-update__form" onSubmit={handleSubmit}>
            {isComplaintCase ? (
              <ComplaintCaseUpdateFields
                complaintForm={complaintForm}
                setComplaintForm={setComplaintForm}
                targetDepartment={complaintTargetDepartment}
                setTargetDepartment={setComplaintTargetDepartment}
                nominatedDepartments={nominatedDepartments}
                setNominatedDepartments={setNominatedDepartments}
                nominatedUsers={nominatedUsers}
                setNominatedUsers={setNominatedUsers}
                selectedInvolvedPerson={selectedInvolvedPerson}
                setSelectedInvolvedPerson={setSelectedInvolvedPerson}
                canEditNominees={canEditCaseNominees}
                canEditDepartment={caseIsCreator}
                canEditConfidentiality={caseIsCreator}
                canEditNarrative={canEditCaseNarrative}
                searchIssues={searchRelatedIssues}
              />
            ) : isHelpRequest ? (
              <HelpRequestUpdateFields
                helpForm={helpForm}
                setHelpForm={setHelpForm}
                attachmentsContent={attachmentFields}
              />
            ) : (
              <>
            <section className="issue-ticket-update__surface issue-ticket-update__section issue-ticket-update__mode">
              <h3 className="issue-ticket-update__section-title">
                <span />
                What do you need?
              </h3>
              <div className="issue-ticket-update__mode-choices">
                <label
                  className={`issue-ticket-update__mode-choice ${
                    form.type === 'issue' ? 'is-selected' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="type"
                    value="issue"
                    checked={form.type === 'issue'}
                    onChange={() =>
                      handleSelectChange({ target: { name: 'type', value: 'issue' } })
                    }
                  />
                  <span>
                    <strong>Get help</strong>
                    <small>Something is broken, or you need something from IT or Admin</small>
                  </span>
                </label>
                <label
                  className={`issue-ticket-update__mode-choice ${
                    form.type === 'complaint' ? 'is-selected' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="type"
                    value="complaint"
                    checked={form.type === 'complaint'}
                    onChange={() =>
                      handleSelectChange({ target: { name: 'type', value: 'complaint' } })
                    }
                  />
                  <span>
                    <strong>Make a complaint</strong>
                    <small>About behaviour or negligence. Kept confidential.</small>
                  </span>
                </label>
              </div>
            </section>

            <section className="issue-ticket-update__surface issue-ticket-update__section">
              <h3 className="issue-ticket-update__section-title">
                <span />
                Request details
              </h3>
              <div className="issue-add-task-grid-2">
                <TaskFormSelect
                  name="scope"
                  label="Scope"
                  value={form.scope}
                  onChange={handleChange}
                  icon={FiClipboard}
                  iconClassName="issue-custom-select-field-icon--issue-type"
                  options={[
                    { value: 'internal', label: 'Internal' },
                    { value: 'external', label: 'External' },
                  ]}
                />
                <ProjectProgramSelect
                  value={form.project_name}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, project_name: e.target.value }));
                  }}
                />
              </div>
            </section>

            <section className="issue-ticket-update__surface issue-ticket-update__section">
              <h3 className="issue-ticket-update__section-title">
                <span />
                Describe the request
              </h3>
              <div className="issue-ticket-update__field-full">
                <FormInput
                  name="title"
                  label="Subject"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="Enter a brief subject"
                />
              </div>
              <div className="issue-add-task-description-wrap issue-ticket-update__field-full">
                <FormTextarea
                  name="description"
                  label="Description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder={`Enter a brief description of the ${kindLower}...`}
                  rows={3}
                  maxLength={500}
                />
                <div className="issue-add-task-char-count">
                  {(form.description || '').length}/500
                </div>
              </div>
            </section>

            <section className="issue-ticket-update__surface issue-ticket-update__section">
              <h3 className="issue-ticket-update__section-title">
                <span />
                Ticket management
              </h3>
              <div className="issue-add-task-setup-grid issue-add-task-setup-grid--update">
                <TaskFormSelect
                  name="status"
                  label="Status"
                  value={form.status}
                  onChange={handleChange}
                  icon={FiFlag}
                  iconClassName="issue-custom-select-field-icon--status"
                  options={statusOptions}
                />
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
                    placeholder="Select users..."
                    renderOption={(user) => (
                      <div className="assign-user-option">
                        <div className="assign-user-name">
                          {user.first_name} {user.last_name}
                        </div>
                        <div className="assign-user-email">{user.email}</div>
                        {user.department && (
                          <div className="assign-user-meta">
                            {user.department} â€¢ {user.role || 'User'}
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
                  onChange={handleChange}
                  icon={FiGitBranch}
                  iconClassName="issue-custom-select-field-icon--workflow"
                  options={['standard', 'approval_required'].map((w) => ({
                    value: w,
                    label: w
                      .split('_')
                      .map((x) => x[0].toUpperCase() + x.slice(1))
                      .join(' ')
                  }))}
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
                              {user.department} â€¢ {user.role || 'User'}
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
                  onChange={handleChange}
                  icon={FiAlignJustify}
                  iconClassName="issue-custom-select-field-icon--priority"
                  options={['low', 'medium', 'high', 'critical'].map((p) => ({
                    value: p,
                    label: p[0].toUpperCase() + p.slice(1)
                  }))}
                />
                <TaskFormSelect
                  name="task_type"
                  label="Schedule"
                  value={form.task_type}
                  onChange={handleChange}
                  icon={FiClipboard}
                  iconClassName="issue-custom-select-field-icon--issue-type"
                  options={[
                    { value: 'one_time', label: `One-time ${kindLower}` },
                    { value: 'recurring', label: `Recurring ${kindLower}` },
                    { value: 'project_linked', label: `Project-linked ${kindLower}` }
                  ]}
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
                            value={
                              `${u.first_name || ''} ${u.last_name || ''}`.trim() ||
                              u.email ||
                              `User #${u.id}`
                            }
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
                              form.department ||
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
            </section>

            <div className="issue-add-task-split-row">
              <section className="issue-ticket-update__surface issue-ticket-update__section issue-add-task-section--schedule">
                <h3 className="issue-ticket-update__section-title"><span /> Schedule</h3>
                <div className="issue-add-task-grid-1">
                  <FormInput
                    name="start_date"
                    label="Start Date"
                    type="date"
                    value={form.start_date}
                    onChange={handleChange}
                  />
                  <FormInput
                    name="due_date"
                    label={form.task_type === 'recurring' ? `Due Date (of first ${kindLower}) - Auto-calculated` : 'Due Date'}
                    type="date"
                    value={form.due_date}
                    onChange={handleChange}
                    disabled={form.task_type === 'recurring' && form.recurrence_frequency}
                    placeholder={form.task_type === 'recurring' ? 'Select frequency to auto-calculate' : undefined}
                  />
                </div>
              </section>

              <section className="issue-ticket-update__surface issue-ticket-update__section issue-add-task-section--mov">
                <h3 className="issue-ticket-update__section-title"><span /> Means of Verification (MOV)</h3>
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
                        disabled={saving || !taskPerms.canUpdate}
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
                <div className="mov-hint">
                  MOV items should be clear and measurable.
                </div>
                <div className="mov-actions">
                  <button
                    type="button"
                    className="mov-item-add-button"
                    onClick={handleMovAdd}
                  >
                    <FiPlus /> Add MOV Item
                  </button>
                </div>
              </section>
            </div>
              </>
            )}

            {!isHelpRequest && (
              <section className="issue-ticket-update__surface issue-ticket-update__section">
                <h3 className="issue-ticket-update__section-title"><span /> Attachments</h3>
                {attachmentFields}
              </section>
            )}

            <div className="issue-ticket-update__actions">
              <button
                type="button"
                className="issue-ticket-update__cancel"
                onClick={handleBack}
              >
                Cancel
              </button>
              <button
                className="issue-ticket-update__submit"
                type="submit"
                disabled={saving || isLockedCompleted}
                title={editTitle}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
};

export default UpdateTask;
