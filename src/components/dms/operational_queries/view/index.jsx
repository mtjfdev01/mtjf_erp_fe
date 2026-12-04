import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axiosInstance from '../../../../utils/axios';
import { useAuth } from '../../../../context/AuthContext';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';
import FormTextarea from '../../../common/FormTextarea';
import { PrimaryButton } from '../../../common/buttons';

const formatUser = (user) => {
  if (!user) return '—';
  const name = `${user.first_name || ''} ${user.last_name || ''}`.trim();
  return name || user.email || `User #${user.id}`;
};

const formatDate = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const activityLabel = (type) => {
  const map = {
    'op.requested': 'Requested',
    'op.approved': 'Approved',
    'op.rejected': 'Rejected',
    'op.cross_questioned': 'Information requested',
    'op.clarification_replied': 'Information reply',
    'op.cancelled': 'Cancelled',
    'op.applied': 'Applied',
    'op.apply_failed': 'Apply failed',
    'op.notice_created': 'Notice created',
  };
  return map[type] || type || 'Activity';
};

const OperationalQueryView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [row, setRow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [threadMessage, setThreadMessage] = useState('');
  const [acting, setActing] = useState(false);

  const fetchRow = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await axiosInstance.get(`/operational-queries/${id}`);
      if (!res.data?.success) {
        throw new Error(res.data?.message || 'Failed to load query');
      }
      setRow(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load query');
      setRow(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchRow();
  }, [fetchRow]);

  const isApprover = user?.id && row?.approver_id === user.id;
  const isRequester = user?.id && row?.requested_by_id === user.id;
  const isPending = row?.status === 'pending';
  const isAwaitingResponse = row?.status === 'awaiting_response';
  const kind = String(row?.query_kind || '').toLowerCase();
  const isActional =
    !kind || kind === 'actional' || kind === 'approval';
  const kindDisplay =
    kind === 'informative' || kind === 'notice'
      ? 'Informative'
      : kind === 'warning'
        ? 'Warning'
        : 'Actional';

  const runAction = async (action, body = {}) => {
    setActing(true);
    setError('');
    setSuccess('');
    try {
      const res = await axiosInstance.post(`/operational-queries/${id}/${action}`, body);
      if (!res.data?.success) {
        throw new Error(res.data?.message || `Failed to ${action}`);
      }
      setSuccess(res.data.message || `Query ${action}d`);
      setRow(res.data.data);
      setThreadMessage('');
    } catch (err) {
      setError(err.response?.data?.message || err.message || `Failed to ${action}`);
    } finally {
      setActing(false);
    }
  };

  const subjectLink = (() => {
    if (!row) return null;
    if (row.subject_meta?.record_link) return row.subject_meta.record_link;
    if (row.subject_type === 'donation_box') {
      return `/dms/donation_box/view/${row.subject_id}`;
    }
    if (
      row.subject_type === 'donation_box_donation' &&
      row.subject_meta?.donation_box_id
    ) {
      return `/dms/donation_box/view/${row.subject_meta.donation_box_id}`;
    }
    if (row.subject_type === 'donation') {
      if (row.action === 'logged_in_kind') {
        return `/dms/in-kind-donations/view/${row.subject_id}`;
      }
      if (row.action === 'logged_online') {
        return `/donations/online_donations/view/${row.subject_id}`;
      }
      return `/donations/offline_donations/view/${row.subject_id}`;
    }
    if (row.subject_type === 'recurring_donation') {
      const subId =
        row.subject_meta?.subscription_id ||
        row.payload?.parent_id ||
        row.subject_id;
      return `/dms/recurring-donations/view/${subId}`;
    }
    return null;
  })();

  const workbenchLink = (() => {
    if (!row) return null;
    if (row.subject_meta?.workbench_link) return row.subject_meta.workbench_link;
    if (
      row.subject_type === 'donation_box_donation' &&
      row.action === 'collection_logged'
    ) {
      return `/dms/reconciliation-workbench?tab=donation_box&search=${row.subject_id}`;
    }
    if (row.subject_type === 'donation') {
      const tab =
        row.action === 'logged_online'
          ? 'online'
          : row.action === 'logged_in_kind'
            ? 'in_kind'
            : 'offline';
      return `/dms/reconciliation-workbench?tab=${tab}&search=${row.subject_id}`;
    }
    if (row.subject_type === 'recurring_donation') {
      const subTab =
        row.action === 'subscription_logged' ? 'subscriptions' : 'installments';
      return `/dms/reconciliation-workbench?tab=recurring&recurring_sub_tab=${subTab}&search=${row.subject_id}`;
    }
    return null;
  })();

  const isInformative =
    kind === 'informative' || kind === 'notice';

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="form-content">
          <PageHeader title="Operational Query" onBack={() => navigate('/dms/operational-queries/list')} />
          <div className="loading">Loading...</div>
        </div>
      </>
    );
  }

  if (!row) {
    return (
      <>
        <Navbar />
        <div className="form-content">
          <PageHeader title="Operational Query" onBack={() => navigate('/dms/operational-queries/list')} />
          <div className="status-message status-message--error">
            {error || 'Query not found'}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="form-content">
        <PageHeader
          title={`Operational Query #${row.id}`}
          onBack={() => navigate('/dms/operational-queries/list')}
        />

        {error && <div className="status-message status-message--error">{error}</div>}
        {success && <div className="status-message status-message--success">{success}</div>}

        <div className="form-section">
          <h3 className="form-section-heading">{row.title}</h3>
          <div className="view-grid">
            <div className="view-item">
              <span className="view-item-label">Status</span>
              <span className="view-item-value">
                <span className={`status-badge status-${row.status}`}>{row.status}</span>
              </span>
            </div>
            <div className="view-item">
              <span className="view-item-label">Type</span>
              <span className="view-item-value">{kindDisplay}</span>
            </div>
            <div className="view-item">
              <span className="view-item-label">Action</span>
              <span className="view-item-value">{row.action}</span>
            </div>
            <div className="view-item">
              <span className="view-item-label">Subject</span>
              <span className="view-item-value">
                {subjectLink ? (
                  <Link to={subjectLink}>
                    {row.subject_meta?.label ||
                      `${row.subject_type} #${row.subject_id}`}
                  </Link>
                ) : (
                  `${row.subject_type} #${row.subject_id}`
                )}
              </span>
            </div>
            <div className="view-item">
              <span className="view-item-label">Requested by</span>
              <span className="view-item-value">{formatUser(row.requested_by)}</span>
            </div>
            {!isInformative && (
              <div className="view-item">
                <span className="view-item-label">Approver</span>
                <span className="view-item-value">{formatUser(row.approver)}</span>
              </div>
            )}
            <div className="view-item">
              <span className="view-item-label">Created</span>
              <span className="view-item-value">{formatDate(row.created_at)}</span>
            </div>
            {row.reason ? (
              <div className="view-item" style={{ gridColumn: '1 / -1' }}>
                <span className="view-item-label">
                  {isInformative ? 'Summary (auto)' : 'Reason'}
                </span>
                <span className="view-item-value">{row.reason}</span>
              </div>
            ) : null}
            {isInformative && (
              <div className="view-item" style={{ gridColumn: '1 / -1' }}>
                <span className="view-item-label">Input</span>
                <span className="view-item-value" style={{ color: '#64748b' }}>
                  Fully automated — no reason or other user input required.
                </span>
              </div>
            )}
          </div>
          {(workbenchLink || (isInformative && subjectLink)) && (
            <div
              className="form-actions"
              style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}
            >
              {isInformative && subjectLink && (
                <button
                  type="button"
                  className="secondary_btn"
                  onClick={() => navigate(subjectLink)}
                >
                  View record
                </button>
              )}
              {workbenchLink && (
                <PrimaryButton type="button" onClick={() => navigate(workbenchLink)}>
                  Open in Reconciliation Workbench
                </PrimaryButton>
              )}
            </div>
          )}
        </div>

        <div className="form-section">
          <h3 className="form-section-heading">
            {isInformative ? 'Details' : 'Requested change'}
          </h3>
          <pre
            style={{
              margin: 0,
              padding: 12,
              background: '#f8fafc',
              borderRadius: 8,
              border: '1px solid #e2e8f0',
              overflow: 'auto',
            }}
          >
            {JSON.stringify(row.payload, null, 2)}
          </pre>
        </div>

        {!isInformative && (
          <div className="form-section">
            <h3 className="form-section-heading">Previous values (preserved)</h3>
            <pre
              style={{
                margin: 0,
                padding: 12,
                background: '#fff7ed',
                borderRadius: 8,
                border: '1px solid #fed7aa',
                overflow: 'auto',
              }}
            >
              {JSON.stringify(row.previous_payload, null, 2)}
            </pre>
          </div>
        )}

        <div className="form-section">
          <h3 className="form-section-heading">Activity thread</h3>
          {(row.activities || []).length === 0 ? (
            <p style={{ color: '#64748b', margin: 0 }}>No activities yet.</p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(row.activities || []).map((activity) => (
                <li
                  key={activity.id}
                  style={{
                    padding: '10px 12px',
                    border: '1px solid #e2e8f0',
                    borderRadius: 8,
                    background: '#fff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{activityLabel(activity.activity_type)}</strong>
                    <span style={{ color: '#64748b', fontSize: 12 }}>{formatDate(activity.created_at)}</span>
                  </div>
                  <div style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>
                    {formatUser(activity.actor)}
                  </div>
                  {activity.message ? (
                    <div style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>{activity.message}</div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        {(row.decided_at || row.review_note) && (
          <div className="form-section">
            <h3 className="form-section-heading">Decision</h3>
            <div className="view-grid">
              <div className="view-item">
                <span className="view-item-label">Decided by</span>
                <span className="view-item-value">{formatUser(row.decided_by)}</span>
              </div>
              <div className="view-item">
                <span className="view-item-label">Decided at</span>
                <span className="view-item-value">{formatDate(row.decided_at)}</span>
              </div>
              <div className="view-item">
                <span className="view-item-label">Applied at</span>
                <span className="view-item-value">{formatDate(row.applied_at)}</span>
              </div>
              <div className="view-item" style={{ gridColumn: '1 / -1' }}>
                <span className="view-item-label">Review note</span>
                <span className="view-item-value">{row.review_note || '—'}</span>
              </div>
            </div>
          </div>
        )}

        {isActional && isPending && isApprover && (
          <div className="form-section">
            <h3 className="form-section-heading">Approve, reject, or request information</h3>
            <FormTextarea
              label="Review note / information request"
              name="review_note"
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              rows={3}
              placeholder="Optional for approve/reject; required to request information"
            />
            <div className="form-actions" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <PrimaryButton
                type="button"
                loading={acting}
                loadingText="Approving…"
                onClick={() =>
                  runAction('approve', { review_note: reviewNote.trim() || undefined })
                }
              >
                Approve & apply
              </PrimaryButton>
              <button
                type="button"
                className="secondary_btn"
                disabled={acting}
                onClick={() =>
                  runAction('reject', { review_note: reviewNote.trim() || undefined })
                }
                style={{ borderColor: '#dc2626', color: '#dc2626' }}
              >
                Reject
              </button>
              <button
                type="button"
                className="secondary_btn"
                disabled={acting}
                onClick={() => {
                  if (!reviewNote.trim() || reviewNote.trim().length < 3) {
                    setError('Enter a message to request information (at least 3 characters).');
                    return;
                  }
                  runAction('cross-question', { message: reviewNote.trim() });
                }}
              >
                Request information
              </button>
            </div>
          </div>
        )}

        {isActional && isAwaitingResponse && isRequester && (
          <div className="form-section">
            <h3 className="form-section-heading">Reply to cross-question</h3>
            <FormTextarea
              label="Your clarification"
              name="clarification"
              value={threadMessage}
              onChange={(e) => setThreadMessage(e.target.value)}
              rows={3}
              placeholder="Answer the approver's question"
            />
            <div className="form-actions" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <PrimaryButton
                type="button"
                loading={acting}
                loadingText="Sending…"
                onClick={() => {
                  if (!threadMessage.trim() || threadMessage.trim().length < 3) {
                    setError('Enter a reply (at least 3 characters).');
                    return;
                  }
                  runAction('reply', { message: threadMessage.trim() });
                }}
              >
                Send reply
              </PrimaryButton>
              <button
                type="button"
                className="secondary_btn"
                disabled={acting}
                onClick={() => runAction('cancel')}
              >
                Cancel my request
              </button>
            </div>
          </div>
        )}

        {isActional && isPending && isRequester && !isApprover && (
          <div className="form-section">
            <h3 className="form-section-heading">Cancel request</h3>
            <div className="form-actions">
              <button
                type="button"
                className="secondary_btn"
                disabled={acting}
                onClick={() => runAction('cancel')}
              >
                Cancel my request
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default OperationalQueryView;
