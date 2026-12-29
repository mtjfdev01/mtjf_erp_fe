import React from 'react';
import { FiPhone, FiPhoneOff } from 'react-icons/fi';

const OUTCOME_CALL_STATUSES = new Set(['successful', 'delivered', 'rejected']);

export function isAidOutcomeCallEligible(status) {
  return OUTCOME_CALL_STATUSES.has(String(status || '').toLowerCase());
}

export function AidOutcomeCallIcon({ row }) {
  if (!isAidOutcomeCallEligible(row?.status)) return null;
  const made = !!row?.outcome_call_made;
  return (
    <span
      className={`aid-outcome-call-icon${made ? ' is-made' : ''}`}
      title={made ? 'Outcome call made' : 'Outcome call not made yet'}
      aria-label={made ? 'Outcome call made' : 'Outcome call not made yet'}
    >
      {made ? <FiPhone /> : <FiPhoneOff />}
    </span>
  );
}

export function AidOutcomeCallCheckbox({
  app,
  disabled = false,
  saving = false,
  onChange,
}) {
  if (!isAidOutcomeCallEligible(app?.status)) return null;
  const made = !!app?.outcome_call_made;
  return (
    <label className="aid-outcome-call-check">
      <input
        type="checkbox"
        checked={made}
        disabled={disabled || saving || !onChange}
        onChange={(e) => onChange?.(e.target.checked)}
      />
      <span>
        {saving
          ? 'Saving call record…'
          : 'Called applicant to inform approved / not approved'}
      </span>
    </label>
  );
}
