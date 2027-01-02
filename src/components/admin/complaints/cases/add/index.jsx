import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import Navbar from '../../../../Navbar';
import PageHeader from '../../../../common/PageHeader';
import FormInput from '../../../../common/FormInput';
import FormTextarea from '../../../../common/FormTextarea';
import SearchableDropdown from '../../../../common/SearchableDropdown';
import SearchableMultiSelect from '../../../../common/SearchableMultiSelect';
import { PrimaryButton, SecondaryButton } from '../../../../common/buttons';
import axiosInstance from '../../../../../utils/axios';
import { useAuth } from '../../../../../context/AuthContext';
import {
  getComplaintCasePermissions,
  getComplaintPermissions,
} from '../../../../../utils/permissions';
import RequestPendingAttachments, {
  uploadPendingRequestAttachments,
} from '../../shared/RequestPendingAttachments';
import {
  COMPLAINT_CATEGORIES,
  DEPARTMENT_OPTIONS,
} from '../shared/complaintCaseConfig';
import {
  REQUEST_QUEUES,
  REQUEST_LOCATIONS,
  REQUEST_IMPACT,
  REQUEST_SLA_MINUTES,
  getRequestPriority,
  formatWorkingDuration,
  addWorkingMinutes,
  formatLocalDate,
} from '../shared/helpRequestConfig';
import '../shared/complaintCase.css';
import './index.css';

function getUserDisplayName(person) {
  return (
    person?.full_name ||
    `${person?.first_name || ''} ${person?.last_name || ''}`.trim() ||
    person?.email ||
    'Unknown user'
  );
}

function getUserDepartmentLabel(department) {
  return (
    DEPARTMENT_OPTIONS.find((option) => option.value === department)?.label ||
    String(department || 'Department not listed')
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ')
  );
}

const AddComplaintCase = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, permissions } = useAuth();
  const casePerms = useMemo(
    () => getComplaintCasePermissions(permissions, user?.department, user?.role),
    [permissions, user?.department, user?.role],
  );
  const ticketPerms = useMemo(
    () => getComplaintPermissions(permissions, user?.department, user?.role),
    [permissions, user?.department, user?.role],
  );
  const requestedMode = new URLSearchParams(location.search).get('request');
  const [requestMode, setRequestMode] = useState(
    requestedMode === 'complaint' && casePerms.canCreate
      ? 'complaint'
      : ticketPerms.canCreate
        ? 'help'
        : casePerms.canCreate
          ? 'complaint'
          : 'help',
  );
  const [helpForm, setHelpForm] = useState({
    queue: 'it',
    category: '',
    problem: '',
    location: '',
    impact: 'me',
    title: '',
    description: '',
  });
  const [helpAttachments, setHelpAttachments] = useState([]);
  const [complaintTargetDepartment, setComplaintTargetDepartment] = useState('');
  const helpAttachmentsRef = useRef(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    complainer_narrative: '',
    department: user?.department || '',
    complaint_category: '',
    complaint_category_custom: '',
    accused_person_name: '',
    hide_complainer_identity: true,
    project_name: '',
    related_issue_id: '',
  });
  const [selectedInvolvedPerson, setSelectedInvolvedPerson] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (requestMode === 'help' && !ticketPerms.canCreate && casePerms.canCreate) {
      setRequestMode('complaint');
    } else if (requestMode === 'complaint' && !casePerms.canCreate && ticketPerms.canCreate) {
      setRequestMode('help');
    }
  }, [requestMode, ticketPerms.canCreate, casePerms.canCreate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const searchIssues = async (searchTerm) => {
    try {
      const response = await axiosInstance.post('/tickets/search', {
        pagination: { page: 1, pageSize: 20, sortField: 'created_at', sortOrder: 'DESC' },
        filters: { search: searchTerm, type: 'issue' },
      });
      const rows = (response.data?.data || []).filter(
        (row) => String(row.type || 'issue').toLowerCase() === 'issue',
      );
      return rows.map((row) => ({
        id: row.id,
        name: `#${row.id} — ${row.title}`,
      }));
    } catch {
      return [];
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (requestMode === 'help') {
      if (!ticketPerms.canCreate) {
        toast.error('You do not have permission to create tickets');
        return;
      }
      if (!helpForm.category || !helpForm.problem || !helpForm.location) {
        toast.error('Select a category, problem, and location');
        return;
      }
      if (!helpForm.title.trim() || !helpForm.description.trim()) {
        toast.error('Subject and description are required');
        return;
      }

      setSubmitting(true);
      try {
        const priority = getRequestPriority(helpForm.impact, helpForm.category);
        const sla = REQUEST_SLA_MINUTES[priority];
        const dueDate = addWorkingMinutes(new Date(), sla.resolution);
        const description = [
          `Category: ${helpForm.category}`,
          `Problem: ${helpForm.problem}`,
          `Location: ${helpForm.location}`,
          `Impact: ${REQUEST_IMPACT.find((item) => item.value === helpForm.impact)?.label || helpForm.impact}`,
          `First response target: ${formatWorkingDuration(sla.first)}`,
          `Resolution target: ${formatWorkingDuration(sla.resolution)}`,
          '',
          helpForm.description.trim(),
        ].join('\n');

        const response = await axiosInstance.post('/tickets', {
          title: helpForm.title.trim(),
          description,
          department: helpForm.queue,
          priority,
          type: 'issue',
          scope: 'internal',
          start_date: formatLocalDate(new Date()),
          due_date: formatLocalDate(dueDate),
        });
        const created = response.data?.data;
        if (!created?.id) {
          throw new Error('The ticket was created but its reference ID was not returned.');
        }

        const pendingAttachments =
          helpAttachmentsRef.current?.collectForSubmit?.() || helpAttachments;
        if (pendingAttachments.length) {
          const { uploaded, failed } = await uploadPendingRequestAttachments({
            axiosInstance,
            ticketId: created.id,
            items: pendingAttachments,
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
                ? 'Ticket created, but 1 attachment failed to upload.'
                : `Ticket created, but ${failed} attachments failed to upload.`,
            );
          }
        }

        toast.success(`Request submitted. Reference: ${created.id}`);
        navigate(`/complaints/view/${created.id}?request=help`, { replace: true });
      } catch (err) {
        toast.error(err?.response?.data?.message || err?.message || 'Failed to submit request');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!casePerms.canCreate) {
      toast.error('You do not have permission to create complaints');
      return;
    }
    if (!form.title.trim()) {
      toast.error('Title is required');
      return;
    }
    if (!form.accused_person_name.trim()) {
      toast.error('Select the person involved in the complaint');
      return;
    }
    if (!complaintTargetDepartment) {
      toast.error('Nominate at least one department');
      return;
    }
    if (!form.department) {
      toast.error('Select your department in additional complaint details');
      return;
    }
    if (form.complaint_category === 'other' && !form.complaint_category_custom.trim()) {
      toast.error('Enter a custom complaint type');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        complainer_narrative: form.complainer_narrative.trim() || form.description.trim(),
        department: form.department,
        complaint_category: form.complaint_category,
        complaint_category_custom:
          form.complaint_category === 'other' ? form.complaint_category_custom.trim() : undefined,
        accused_person_name: form.accused_person_name.trim() || undefined,
        hide_complainer_identity: form.hide_complainer_identity,
        nominated_departments: [complaintTargetDepartment],
        project_name: form.project_name.trim() || undefined,
        related_issue_id: form.related_issue_id ? Number(form.related_issue_id) : undefined,
        submission_channel: 'internal',
      };

      const response = await axiosInstance.post('/tickets/case', payload);
      const created = response.data?.data;
      toast.success(`Complaint submitted. Reference: ${created?.complaint_code}`);
      navigate(`/complaints/view/${created.id}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to submit complaint');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="complaint-shell">
        <PageHeader
          title="New request"
          showBackButton
          backPath="/complaints/list"
          showAdd={false}
        />
        <div className="list-content complaint-case-add">
          <form onSubmit={handleSubmit} className="complaint-case-form complaint-request-form">
            <section className="complaint-surface complaint-request-mode">
              <h3 className="complaint-section-title"><span /> What do you need?</h3>
              <div className="complaint-request-mode__choices">
                {ticketPerms.canCreate && (
                  <label className={requestMode === 'help' ? 'is-selected' : ''}>
                    <input
                      type="radio"
                      name="requestMode"
                      value="help"
                      checked={requestMode === 'help'}
                      onChange={() => setRequestMode('help')}
                    />
                    <span>
                      <strong>Get help (Issues)</strong>
                      <small>Something is broken, or you need something from IT or Admin</small>
                    </span>
                  </label>
                )}
                {casePerms.canCreate && (
                  <label className={requestMode === 'complaint' ? 'is-selected' : ''}>
                    <input
                      type="radio"
                      name="requestMode"
                      value="complaint"
                      checked={requestMode === 'complaint'}
                      onChange={() => setRequestMode('complaint')}
                    />
                    <span>
                      <strong>Make a complaint</strong>
                      <small>About behaviour or negligence. Kept confidential.</small>
                    </span>
                  </label>
                )}
              </div>
              {!ticketPerms.canCreate && !casePerms.canCreate && (
                <p role="alert">You do not have permission to create a request.</p>
              )}
              <p className="complaint-request-sending-as">
                Sending as {user?.full_name || user?.name || user?.email || 'your account'}
              </p>
            </section>

            {requestMode === 'help' ? (
              <>
                <section className="complaint-surface complaint-case-form__section">
                  <h3 className="complaint-section-title"><span /> Request details</h3>
                  <p className="complaint-case-form__hint">
                    Choose the team and issue details so your request reaches the right people.
                  </p>
                  <p className="complaint-request-field-heading">Who should handle it?</p>
                  <div className="complaint-request-queues">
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
                            setHelpForm((prev) => ({
                              ...prev,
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

                  <div className="complaint-case-form__grid">
                    <label className="form-label">
                      Category <span className="required-mark">*</span>
                      <select
                        className="form-input"
                        value={helpForm.category}
                        onChange={(event) =>
                          setHelpForm((prev) => ({
                            ...prev,
                            category: event.target.value,
                            problem: '',
                          }))
                        }
                        required
                      >
                        <option value="">Select category</option>
                        {Object.keys(REQUEST_QUEUES[helpForm.queue].categories).map((category) => (
                          <option key={category} value={category}>{category}</option>
                        ))}
                      </select>
                    </label>
                    <label className="form-label">
                      Problem <span className="required-mark">*</span>
                      <select
                        className="form-input"
                        value={helpForm.problem}
                        onChange={(event) =>
                          setHelpForm((prev) => ({ ...prev, problem: event.target.value }))
                        }
                        disabled={!helpForm.category}
                        required
                      >
                        <option value="">Select problem</option>
                        {(REQUEST_QUEUES[helpForm.queue].categories[helpForm.category] || []).map(
                          (problem) => <option key={problem} value={problem}>{problem}</option>,
                        )}
                      </select>
                    </label>
                    <label className="form-label">
                      Location <span className="required-mark">*</span>
                      <select
                        className="form-input"
                        value={helpForm.location}
                        onChange={(event) =>
                          setHelpForm((prev) => ({ ...prev, location: event.target.value }))
                        }
                        required
                      >
                        <option value="">Select location</option>
                        {REQUEST_LOCATIONS.map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </label>
                    <fieldset className="complaint-request-impact">
                      <legend>Who is affected?</legend>
                      <div className="complaint-request-impact__choices">
                        {REQUEST_IMPACT.map((item) => (
                          <label key={item.value}>
                            <input
                              type="radio"
                              name="requestImpact"
                              value={item.value}
                              checked={helpForm.impact === item.value}
                              onChange={() =>
                                setHelpForm((prev) => ({ ...prev, impact: item.value }))
                              }
                            />
                            {item.label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                </section>

                <section className="complaint-surface complaint-case-form__section">
                  <h3 className="complaint-section-title"><span /> Describe the request</h3>
                  <div className="complaint-case-form__grid">
                    <div className="complaint-case-form__full-field">
                      <FormInput
                        label="Subject"
                        name="helpTitle"
                        value={helpForm.title}
                        onChange={(event) =>
                          setHelpForm((prev) => ({ ...prev, title: event.target.value }))
                        }
                        required
                        maxLength={90}
                        placeholder="Briefly summarize the issue"
                      />
                    </div>
                    <div className="form-group form-group--full">
                      <FormTextarea
                        label="Description"
                        name="helpDescription"
                        value={helpForm.description}
                        onChange={(event) =>
                          setHelpForm((prev) => ({ ...prev, description: event.target.value }))
                        }
                        rows={5}
                        required
                        placeholder="Describe what is happening and what you have tried"
                      />
                    </div>
                    <div className="form-group form-group--full">
                      <RequestPendingAttachments
                        ref={helpAttachmentsRef}
                        items={helpAttachments}
                        onChange={setHelpAttachments}
                        disabled={submitting}
                        title="Attachments (optional)"
                        fileInputId="new-request-attachment-file"
                      />
                    </div>
                  </div>
                  <div className="complaint-sla-summary" aria-live="polite">
                    {!helpForm.category ? (
                      <span>Choose a category to see the priority and expected time.</span>
                    ) : (() => {
                      const priority = getRequestPriority(helpForm.impact, helpForm.category);
                      const sla = REQUEST_SLA_MINUTES[priority];
                      return (
                        <>
                          <span className={`complaint-sla-summary__priority complaint-sla-summary__priority--${priority}`}>
                            {priority} priority
                          </span>
                          <span>
                            First response within <strong>{formatWorkingDuration(sla.first)}</strong>
                          </span>
                          <span>
                            Resolved within <strong>{formatWorkingDuration(sla.resolution)}</strong>
                          </span>
                        </>
                      );
                    })()}
                    <small>
                      Targets use working hours: Monday–Saturday, 9:00 AM–5:00 PM.
                    </small>
                  </div>
                </section>
              </>
            ) : (
              <>
                <section className="complaint-surface complaint-case-form__section">
                  <h3 className="complaint-section-title"><span /> Complaint details</h3>
                  <div className="complaint-case-form__grid">
                    <label className="form-label">
                      Complaint type <span className="required-mark">*</span>
                      <select
                        name="complaint_category"
                        className="form-input"
                        value={form.complaint_category}
                        onChange={handleChange}
                        required
                      >
                        <option value="">Select type</option>
                        {COMPLAINT_CATEGORIES.map((cat) => (
                          <option key={cat.value} value={cat.value}>{cat.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="form-label">
                      Department it is about <span className="required-mark">*</span>
                      <select
                        className="form-input"
                        value={complaintTargetDepartment}
                        onChange={(event) => setComplaintTargetDepartment(event.target.value)}
                        required
                      >
                        <option value="">Select department</option>
                        {DEPARTMENT_OPTIONS.map((dept) => (
                          <option key={dept.value} value={dept.value}>{dept.label}</option>
                        ))}
                      </select>
                    </label>
                    {form.complaint_category === 'other' && (
                      <FormInput
                        label="Other complaint type"
                        name="complaint_category_custom"
                        value={form.complaint_category_custom}
                        onChange={handleChange}
                        required
                        placeholder="Describe the complaint type"
                      />
                    )}
                    <div className="complaint-case-form__involved-person">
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
                          setForm((prev) => ({
                            ...prev,
                            accused_person_name: getUserDisplayName(person),
                          }));
                        }}
                        onClear={() => {
                          setSelectedInvolvedPerson(null);
                          setForm((prev) => ({ ...prev, accused_person_name: '' }));
                        }}
                        renderOption={(person) => {
                          const displayName = getUserDisplayName(person);
                          return (
                            <div className="complaint-involved-person-option">
                              <strong>{displayName}</strong>
                              {person.email && person.email !== displayName && (
                                <span>{person.email}</span>
                              )}
                              <span>Department: {getUserDepartmentLabel(person.department)}</span>
                            </div>
                          );
                        }}
                        debounceDelay={350}
                        minSearchLength={2}
                      />
                    </div>
                    <div className="form-group">
                      <SearchableMultiSelect
                        label="Related ticket (optional)"
                        value={form.related_issue_id
                          ? [{ id: form.related_issue_id, name: `Issue #${form.related_issue_id}` }]
                          : []}
                        onSelect={(items) => {
                          const item = items[items.length - 1];
                          setForm((prev) => ({
                            ...prev,
                            related_issue_id: item ? item.id : '',
                          }));
                        }}
                        onSearch={searchIssues}
                        valueKey="id"
                        displayKey="name"
                        placeholder="Link an existing ticket (optional)"
                      />
                    </div>
                    <label className="form-label">
                      Location (optional)
                      <select
                        name="project_name"
                        className="form-input"
                        value={form.project_name}
                        onChange={handleChange}
                      >
                        <option value="">Select location</option>
                        {REQUEST_LOCATIONS.map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </label>
                    {!form.department && (
                      <label className="form-label">
                        Your department <span className="required-mark">*</span>
                        <select
                          name="department"
                          className="form-input"
                          value={form.department}
                          onChange={handleChange}
                          required
                        >
                          <option value="">Select department</option>
                          {DEPARTMENT_OPTIONS.map((dept) => (
                            <option key={dept.value} value={dept.value}>{dept.label}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="complaint-case-form__full-field">
                      <FormInput
                        label="Subject"
                        name="title"
                        value={form.title}
                        onChange={handleChange}
                        required
                        maxLength={90}
                        placeholder="Brief summary of the complaint"
                      />
                    </div>
                    <div className="form-group form-group--full">
                      <FormTextarea
                        label="What happened?"
                        name="complainer_narrative"
                        value={form.complainer_narrative}
                        onChange={(event) =>
                          setForm((prev) => ({
                            ...prev,
                            complainer_narrative: event.target.value,
                            description: event.target.value,
                          }))
                        }
                        rows={5}
                        required
                        placeholder="Describe what happened in detail"
                      />
                    </div>
                  </div>
                  <div className="complaint-case-form__privacy-box">
                    <label className="complaint-case-form__privacy">
                      <input
                        type="checkbox"
                        checked={form.hide_complainer_identity}
                        onChange={(event) =>
                          setForm((prev) => ({
                            ...prev,
                            hide_complainer_identity: event.target.checked,
                          }))
                        }
                      />
                      Keep my identity confidential
                    </label>
                    <p>
                      Your complaint is visible to authorized complaint officers.
                    </p>
                  </div>
                </section>

              </>
            )}

            <div className="complaint-case-form__actions">
              <SecondaryButton
                type="button"
                onClick={() => navigate('/complaints/list')}
              >
                Cancel
              </SecondaryButton>
              <PrimaryButton
                type="submit"
                className="complaint-case-form__submit"
                disabled={
                  submitting ||
                  (requestMode === 'help' ? !ticketPerms.canCreate : !casePerms.canCreate)
                }
              >
                {submitting
                  ? 'Submitting…'
                  : requestMode === 'help'
                    ? 'Submit request'
                    : 'Submit complaint'}
              </PrimaryButton>
            </div>
          </form>
        </div>
      </div>
    </>
  );
};

export default AddComplaintCase;
