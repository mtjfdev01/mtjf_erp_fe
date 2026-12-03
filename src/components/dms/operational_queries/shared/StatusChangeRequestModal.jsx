import React, { useState } from 'react';
import FormTextarea from '../../../common/FormTextarea';
import FormInput from '../../../common/FormInput';
import { PrimaryButton } from '../../../common/buttons';

/**
 * Status change → Operational Query.
 * Approver is resolved on the server (requester's manager).
 * Reason is optional. Approver picker is not shown.
 */
const StatusChangeRequestModal = ({
  open,
  currentStatus,
  nextStatus,
  removalDate,
  onRemovalDateChange,
  onClose,
  onSubmit,
  submitting = false,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const needsRemovalDate = nextStatus === 'removed';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (needsRemovalDate && !removalDate) {
      setError('Removal date is required when status is Removed.');
      return;
    }
    setError('');
    await onSubmit({
      reason: String(reason || '').trim(),
      removal_date: needsRemovalDate ? removalDate : null,
    });
  };

  return (
    <div
      className="donor-relationship-modal-overlay"
      style={{ zIndex: 1200 }}
      onClick={onClose}
    >
      <div
        className="donor-relationship-modal"
        style={{ width: 'min(520px, 95vw)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="donor-relationship-modal__header">
          <div>
            <h3>Request status change</h3>
            <p className="donor-relationship-modal__subtitle">
              Status will not change until your manager approves this request.
            </p>
          </div>
          <button
            type="button"
            className="donor-relationship-modal__close"
            onClick={onClose}
            aria-label="Close"
          >
            &times;
          </button>
        </div>

        <div
          style={{
            marginBottom: 14,
            padding: '10px 12px',
            background: '#f8fafc',
            borderRadius: 8,
            border: '1px solid #e2e8f0',
            fontSize: 14,
          }}
        >
          <strong>{currentStatus || '—'}</strong>
          <span style={{ margin: '0 8px', color: '#64748b' }}>→</span>
          <strong>{nextStatus || '—'}</strong>
        </div>

        {error && (
          <div className="status-message status-message--error" style={{ marginBottom: 12 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form">
          {needsRemovalDate && (
            <FormInput
              label="Removal date"
              type="date"
              name="removal_date"
              value={removalDate || ''}
              onChange={(e) => onRemovalDateChange?.(e.target.value)}
              required
            />
          )}

          <FormTextarea
            label="Reason (optional)"
            name="reason"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            rows={3}
            placeholder="Optional note for your manager"
          />

          <div
            className="form-actions"
            style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}
          >
            <button type="button" className="secondary_btn" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <PrimaryButton type="submit" loading={submitting} loadingText="Submitting…">
              Submit for approval
            </PrimaryButton>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StatusChangeRequestModal;
