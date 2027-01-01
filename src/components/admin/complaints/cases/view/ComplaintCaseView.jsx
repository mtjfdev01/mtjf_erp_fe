import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import Navbar from '../../../../Navbar';
import PageHeader from '../../../../common/PageHeader';
import Loader from '../../../../common/loader/Loader';
import FormTextarea from '../../../../common/FormTextarea';
import SearchableMultiSelect from '../../../../common/SearchableMultiSelect';
import { PrimaryButton } from '../../../../common/buttons';
import axiosInstance from '../../../../../utils/axios';
import { useAuth } from '../../../../../context/AuthContext';
import {
  getComplaintCasePermissions,
  isSuperAdmin,
} from '../../../../../utils/permissions';
import {
  COMPLAINT_WORKFLOW_STATUSES,
  getCategoryLabel,
  getDepartmentLabel,
  getStatusLabel,
} from '../shared/complaintCaseConfig';
import '../shared/complaintCase.css';
import './ComplaintCaseView.css';

const COMPLAINT_CASE_STEPS = [
  { label: 'Submitted', statuses: ['submitted'] },
  { label: 'Under Review', statuses: ['acknowledged', 'under_review'] },
  {
    label: 'Investigating',
    statuses: [
      'investigating',
      'under_investigation',
      'pending_information',
      'escalated',
    ],
  },
  { label: 'Decision Made', statuses: ['decision_made'] },
  { label: 'Resolved', statuses: ['resolved'] },
  {
    label: 'Closed',
    statuses: ['closed', 'closed_rejected', 'dismissed', 'cancelled'],
  },
];

const COMPLAINT_STATUS_GROUPS = [
  ...COMPLAINT_CASE_STEPS.slice(0, -1),
  { label: 'Closed', statuses: ['closed'] },
  { label: 'Rejected', statuses: ['closed_rejected', 'dismissed'] },
  { label: 'Cancelled', statuses: ['cancelled'] },
];

const getStepStatuses = (step, currentStatus) => {
  const statuses = COMPLAINT_WORKFLOW_STATUSES.filter((status) =>
    step.statuses.includes(status.value),
  );
  if (
    step.statuses.includes(currentStatus) &&
    !statuses.some((status) => status.value === currentStatus)
  ) {
    statuses.push({ value: currentStatus, label: getStatusLabel(currentStatus) });
  }
  return statuses;
};

const activityLabel = (action) => ({
  complaint_submitted: 'Complaint submitted',
  complaint_updated: 'Complaint details updated',
  complaint_comment_added: 'Reply added',
  status_change: 'Status updated',
  nominee_update: 'Nominees updated',
  narrative_update: 'Narratives updated',
  meeting_scheduled: 'Meeting scheduled',
  meeting_completed: 'Meeting completed',
  investigator_assigned: 'Investigator assigned',
  resolution: 'Resolution recorded',
}[action] || String(action || 'Activity').replace(/_/g, ' '));

export default function ViewComplaintCase() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, permissions } = useAuth();
  const casePerms = useMemo(
    () => getComplaintCasePermissions(permissions, user?.department, user?.role),
    [permissions, user?.department, user?.role],
  );
  const investigatorSearchParams = useMemo(() => ({ active: true }), []);

  const [loading, setLoading] = useState(true);
  const [complaint, setComplaint] = useState(null);
  const [statusForm, setStatusForm] = useState({ status: '' });
  const [assignedInvestigators, setAssignedInvestigators] = useState([]);
  const [investigatorAssignmentDirty, setInvestigatorAssignmentDirty] = useState(false);
  const [savingInvestigatorAssignment, setSavingInvestigatorAssignment] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentIsInternal, setCommentIsInternal] = useState(false);

  const loadComplaint = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axiosInstance.get(`/tickets/case/${id}`);
      const data = response.data?.data;
      setComplaint(data);
      setStatusForm({
        status: data?.complaint_workflow_status || '',
      });
      const investigatorIds = [
        ...new Set(
          (Array.isArray(data?.investigator_ids) ? data.investigator_ids : [])
            .map(Number)
            .filter((investigatorId) =>
              Number.isSafeInteger(investigatorId) && investigatorId > 0,
            ),
        ),
      ];
      let investigatorsById = {};
      if (investigatorIds.length) {
        try {
          const query = investigatorIds
            .map((investigatorId) => `ids=${encodeURIComponent(investigatorId)}`)
            .join('&');
          const usersResponse = await axiosInstance.get(`/users/by-ids?${query}`);
          const users = usersResponse.data?.data || usersResponse.data || [];
          investigatorsById = Object.fromEntries(
            (Array.isArray(users) ? users : []).map((investigator) => {
              const investigatorId = Number(investigator.id);
              const fullName =
                investigator.full_name ||
                `${investigator.first_name || ''} ${investigator.last_name || ''}`.trim() ||
                investigator.email ||
                `User #${investigatorId}`;
              return [
                investigatorId,
                { ...investigator, id: investigatorId, full_name: fullName },
              ];
            }),
          );
        } catch (err) {
          toast.error(
            err?.response?.data?.message || 'Failed to load assigned investigators',
          );
        }
      }
      setAssignedInvestigators(
        investigatorIds.map(
          (investigatorId) =>
            investigatorsById[investigatorId] || {
              id: investigatorId,
              full_name: `User #${investigatorId}`,
            },
        ),
      );
      setInvestigatorAssignmentDirty(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load complaint');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadComplaint();
  }, [loadComplaint]);

  const perms = complaint?.permissions || casePerms;
  const isComplainant =
    complaint?.is_complainant === true ||
    Number(complaint?.created_by_id) === Number(user?.id);
  const isAccusedPerson = complaint?.is_accused_person === true;
  const role = String(user?.role || '').toLowerCase();
  const isComplaintManager =
    isSuperAdmin(permissions) ||
    role === 'admin' ||
    role === 'super_admin' ||
    role === 'ceo';
  const isCurrentUserInvestigator =
    Number(user?.id) > 0 &&
    (Array.isArray(complaint?.investigator_ids)
      ? complaint.investigator_ids
      : []
    ).some((investigatorId) => Number(investigatorId) === Number(user.id));
  const canManageComplaintAssignees =
    isComplaintManager && !isComplainant && !isAccusedPerson;
  const canUpdateComplaintStatus =
    (isComplaintManager || isCurrentUserInvestigator) &&
    !isComplainant &&
    !isAccusedPerson;
  const canSeeComplaintManage =
    !isComplainant &&
    !isAccusedPerson &&
    (isComplaintManager || isCurrentUserInvestigator);
  const canChooseCommentMode =
    (perms.canInvestigate || isComplaintManager) &&
    !isComplainant &&
    !isAccusedPerson;
  const canReplyToComplaint =
    !isAccusedPerson && (isComplainant || canChooseCommentMode);
  const isInternalMode = canChooseCommentMode && commentIsInternal;
  const canSeeConversation =
    !isAccusedPerson && (perms.canInvestigate || isComplainant);
  const sortedComments = useMemo(
    () =>
      [...(complaint?.comments || [])].sort(
        (left, right) =>
          new Date(left.created_at).getTime() - new Date(right.created_at).getTime(),
      ),
    [complaint?.comments],
  );
  const activityItems = useMemo(() => {
    if (!complaint) return [];

    const activityRows = (complaint.activities || [])
      .filter(
        (activity) =>
          activity.action !== 'complaint_comment_added' ||
          !activity.details?.is_internal ||
          perms.canInvestigate,
      )
      .map((activity) => ({
        id: `activity-${activity.id}`,
        created_at: activity.created_at,
        label: activityLabel(activity.action),
      }));
    const investigationRows = (complaint.investigation_logs || [])
      .filter(
        (log) =>
          log.action !== 'status_change' ||
          log.remarks !== 'Complaint submitted',
      )
      .filter((log) => perms.canInvestigate || log.action === 'status_change')
      .map((log) => {
        const status = log.metadata?.to || log.metadata?.status;
        const label =
          log.action === 'status_change' && status
            ? `Status changed to ${getStatusLabel(status)}`
            : perms.canInvestigate
              ? log.remarks || activityLabel(log.action)
              : activityLabel(log.action);
        return {
          id: `investigation-${log.id}`,
          created_at: log.created_at,
          label,
        };
      });

    return [...activityRows, ...investigationRows].sort(
      (left, right) =>
        new Date(right.created_at).getTime() - new Date(left.created_at).getTime(),
    );
  }, [complaint, perms.canInvestigate]);
  const isResolved = complaint?.complaint_workflow_status === 'resolved';
  const isClosed = ['closed', 'closed_rejected', 'dismissed', 'cancelled'].includes(
    complaint?.complaint_workflow_status,
  );
  const isCancelled = complaint?.complaint_workflow_status === 'cancelled';
  const isTerminal = isResolved || isClosed;
  const currentStep = Math.max(
    0,
    COMPLAINT_CASE_STEPS.findIndex((step) =>
      step.statuses.includes(complaint?.complaint_workflow_status),
    ),
  );
  const currentStatusLabel = getStatusLabel(
    complaint?.complaint_workflow_status,
  );

  const updateStatus = async (status) => {
    try {
      await axiosInstance.patch(`/tickets/case/${id}/status`, { status });
      toast.success('Status updated');
      loadComplaint();
    } catch (err) {
      setStatusForm({ status: complaint?.complaint_workflow_status || '' });
      toast.error(err?.response?.data?.message || 'Failed to update status');
    }
  };

  const saveInvestigatorAssignment = async () => {
    if (!canManageComplaintAssignees) return;
    setSavingInvestigatorAssignment(true);
    try {
      const response = await axiosInstance.patch(`/tickets/case/${id}/nominees`, {
        investigator_ids: assignedInvestigators
          .map((investigator) => Number(investigator.id))
          .filter(
            (investigatorId) =>
              Number.isSafeInteger(investigatorId) && investigatorId > 0,
          ),
      });
      const updatedComplaint = response.data?.data;
      if (!updatedComplaint) {
        throw new Error('The investigator assignment response was empty.');
      }
      setComplaint(updatedComplaint);
      setInvestigatorAssignmentDirty(false);
      toast.success('Investigator assignment updated');
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to update investigator assignment',
      );
    } finally {
      setSavingInvestigatorAssignment(false);
    }
  };

  const addComment = async () => {
    if (!commentText.trim()) return;
    const isInternalNote = canChooseCommentMode && commentIsInternal;
    try {
      await axiosInstance.post(`/tickets/case/${id}/comments`, {
        content: commentText.trim(),
        is_internal: isInternalNote,
      });
      setCommentText('');
      setCommentIsInternal(false);
      toast.success(isInternalNote ? 'Internal note added' : 'Reply added');
      loadComplaint();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to add reply');
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <Loader />
      </>
    );
  }

  if (!complaint) {
    return (
      <>
        <Navbar />
        <div className="complaint-case-view-shell">
          <PageHeader title="Complaint Not Found" showBackButton backPath="/complaints/list" showAdd={false} />
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="complaint-case-view-shell">
        <div className="list-content complaint-case-view">
          <section className="complaint-panel complaint-panel--summary complaint-case-summary">
            <div className="complaint-summary-head">
              <div className="complaint-case-summary__body">
                <button
                  type="button"
                  className="complaint-link-btn complaint-case-back"
                  onClick={() => navigate('/complaints/list')}
                >
                  <span aria-hidden="true">←</span>
                  Back to complaints
                </button>
                <h1>{complaint.title}</h1>
                <p className="complaint-case-submitted">
                  Submitted{' '}
                  {complaint.created_at
                    ? new Date(complaint.created_at).toLocaleString()
                    : '—'}
                </p>
              </div>
              <div className="complaint-case-summary__aside">
                <div className="complaint-summary-head__meta">
                  <span className="complaint-code">{complaint.complaint_code}</span>
                  <span
                    className={`complaint-status complaint-status--${String(
                      complaint.complaint_workflow_status || '',
                    ).toLowerCase()}`}
                  >
                    {getStatusLabel(complaint.complaint_workflow_status)}
                  </span>
                </div>
                {complaint.hide_complainer_identity && (
                  <span className="complaint-confidential-badge">Confidential</span>
                )}
              </div>
            </div>
          </section>

          <ol
            className="complaint-case-progress"
            aria-label={`Complaint progress: ${currentStatusLabel}`}
          >
            {COMPLAINT_CASE_STEPS.map((step, index) => {
              const isCurrent = index === currentStep;
              const isComplete = index < currentStep;
              const stepLabel = isCurrent ? currentStatusLabel : step.label;
              return (
                <li
                  key={step.label}
                  className={
                    isComplete
                      ? 'is-complete'
                      : isCurrent
                        ? 'is-current'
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

          <div className="complaint-case-detail-layout">
            <div className="complaint-case-main-stack">
              {canSeeConversation && (
                <section className="complaint-panel complaint-case-conversation">
                  <h2>Statement</h2>
                  <article className="complaint-message complaint-message--statement">
                    <header>
                      <strong>
                        {complaint.created_by?.full_name ||
                          `${complaint.created_by?.first_name || ''} ${complaint.created_by?.last_name || ''}`.trim() ||
                          'Complainant'}
                      </strong>
                      <time>
                        {complaint.created_at
                          ? new Date(complaint.created_at).toLocaleString()
                          : ''}
                      </time>
                    </header>
                    <p>
                      {complaint.complainer_narrative ||
                        complaint.description ||
                        'No statement was provided.'}
                    </p>
                  </article>
                  <div className="complaint-comment-list">
                    {sortedComments.map((comment) => (
                      <article
                        className={`complaint-message${comment.is_internal ? ' complaint-message--internal' : ''}`}
                        key={comment.id}
                      >
                        <header>
                          <strong>{comment.author?.full_name || 'Complainant'}</strong>
                          <time>{new Date(comment.created_at).toLocaleString()}</time>
                          {comment.is_internal && (
                            <span className="complaint-comment__private">Internal note</span>
                          )}
                        </header>
                        <p>{comment.content}</p>
                      </article>
                    ))}
                    {!sortedComments.length && <p>No replies yet.</p>}
                  </div>
                  {!canReplyToComplaint ? null : isTerminal ? (
                    <p className="complaint-case-closed-note">
                      {isResolved
                        ? 'This complaint is resolved.'
                        : isCancelled
                          ? 'This complaint was cancelled.'
                          : 'This complaint is closed.'}
                    </p>
                  ) : (
                    <>
                      {canChooseCommentMode && (
                        <div className="complaint-reply-mode" role="group" aria-label="Message type">
                          <button
                            type="button"
                            className={!commentIsInternal ? 'is-active' : ''}
                            aria-pressed={!commentIsInternal}
                            onClick={() => setCommentIsInternal(false)}
                          >
                            Reply to user
                          </button>
                          <button
                            type="button"
                            className={commentIsInternal ? 'is-active' : ''}
                            aria-pressed={commentIsInternal}
                            onClick={() => setCommentIsInternal(true)}
                          >
                            Internal note
                          </button>
                        </div>
                      )}
                      <FormTextarea
                        label={isInternalMode ? 'Internal note' : 'Message'}
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        rows={5}
                        placeholder={
                          isInternalMode
                            ? 'Only complaint officers can see this note'
                            : 'Write a message'
                        }
                      />
                      <div className="complaint-reply-actions">
                        <PrimaryButton onClick={addComment} disabled={!commentText.trim()}>
                          {isInternalMode ? 'Save note' : 'Send reply'}
                        </PrimaryButton>
                      </div>
                    </>
                  )}
                </section>
              )}

              <section className="complaint-panel complaint-case-activity">
                <h2>
                  Activity log
                  <span className="complaint-case-activity__count">
                    {activityItems.length}
                  </span>
                </h2>
                {activityItems.length ? (
                  <div
                    className="complaint-case-activity__scroll"
                    role="region"
                    aria-label="Activity history"
                    tabIndex={0}
                  >
                    <ul className="complaint-log-list">
                      {activityItems.map((item) => (
                        <li key={item.id}>
                          <strong>{item.label}</strong>
                          <time>
                            {item.created_at
                              ? new Date(item.created_at).toLocaleString()
                              : ''}
                          </time>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p>No activity recorded yet.</p>
                )}
              </section>
            </div>

            <aside className="complaint-case-side-stack">
              {canSeeComplaintManage && (
                <section className="complaint-panel complaint-case-manage">
                  <h2>Manage</h2>
                  {canUpdateComplaintStatus && (
                    <div className="complaint-case-field">
                      <label htmlFor="complaint-complaint-status">Status</label>
                      <select
                        id="complaint-complaint-status"
                        className="form-input"
                        value={statusForm.status}
                        onChange={(e) => {
                          const status = e.target.value;
                          setStatusForm({ status });
                          updateStatus(status);
                        }}
                      >
                        {COMPLAINT_STATUS_GROUPS.map((step) => {
                          const statuses = getStepStatuses(
                            step,
                            complaint.complaint_workflow_status,
                          );
                          return (
                            <optgroup key={step.label} label={step.label}>
                              {statuses.map((status) => (
                                <option key={status.value} value={status.value}>
                                  {status.label}
                                </option>
                              ))}
                            </optgroup>
                          );
                        })}
                      </select>
                    </div>
                  )}
                  {canManageComplaintAssignees && (
                    <>
                      <SearchableMultiSelect
                        label="Assigned To"
                        value={assignedInvestigators}
                        onSelect={(items) => {
                          setAssignedInvestigators(items);
                          setInvestigatorAssignmentDirty(true);
                        }}
                        apiEndpoint="/users/options"
                        apiParams={investigatorSearchParams}
                        valueKey="id"
                        displayKey="full_name"
                        placeholder="Search investigators"
                        minSearchLength={1}
                        disabled={savingInvestigatorAssignment}
                        className="complaint-case-assignee-select"
                      />
                      {investigatorAssignmentDirty && (
                        <PrimaryButton
                          onClick={saveInvestigatorAssignment}
                          disabled={savingInvestigatorAssignment}
                        >
                          {savingInvestigatorAssignment
                            ? 'Saving...'
                            : 'Save Assignment'}
                        </PrimaryButton>
                      )}
                    </>
                  )}
                  {isCurrentUserInvestigator && (
                    <div className="complaint-case-assignee-readonly">
                      <strong>Assigned to</strong>
                      <span>
                        {assignedInvestigators
                          .map((investigator) => investigator.full_name)
                          .join(', ') || 'You are assigned to this complaint'}
                      </span>
                    </div>
                  )}
                </section>
              )}

              <section className="complaint-panel complaint-case-details-panel">
                <h2>Details</h2>
                <dl className="complaint-case-details">
                  <dt>Type</dt>
                  <dd>
                    {getCategoryLabel(
                      complaint.complaint_category,
                      complaint.complaint_category_custom,
                    )}
                  </dd>
                  <dt>Department</dt>
                  <dd>
                    {(complaint.nominated_departments || [])
                      .map(getDepartmentLabel)
                      .join(', ') || getDepartmentLabel(complaint.department)}
                  </dd>
                  {complaint.accused_person_name && (
                    <>
                      <dt>Person</dt>
                      <dd>{complaint.accused_person_name}</dd>
                    </>
                  )}
                  {complaint.related_issue && (
                    <>
                      <dt>Ticket</dt>
                      <dd>
                        <button
                          type="button"
                          className="complaint-link-btn"
                          onClick={() =>
                            navigate(`/complaints/view/${complaint.related_issue.id}?request=help`)
                          }
                        >
                          #{complaint.related_issue.id}
                        </button>
                      </dd>
                    </>
                  )}
                  <dt>Share name</dt>
                  <dd>{complaint.hide_complainer_identity ? 'No' : 'Yes'}</dd>
                </dl>
              </section>
            </aside>
          </div>

        </div>
      </div>
    </>
  );
}
