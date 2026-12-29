import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import axiosInstance from '../../../../utils/axios';
import AidApplicationPreview from './AidApplicationPreview';
import { AidOutcomeCallCheckbox } from './AidOutcomeCallMark';
import {
  emptyRecommendation,
  enrichInvestigationFromAttachments,
  mergeInvestigationState,
  normalizeRationOptions,
  normalizeRecommendationDecision,
} from './AidInvestigationPanel';

const formatJourneyWhen = (value) => {
  if (!value) return '';
  try {
    return new Date(value).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(value);
  }
};

const actorName = (actor) => {
  if (!actor || typeof actor !== 'object') return '';
  const name = [actor.first_name, actor.last_name].filter(Boolean).join(' ').trim();
  return name || actor.full_name || actor.name || actor.email || '';
};

const buildApplicationJourney = (app) => {
  if (!app) return [];
  const rec = app.investigation_recommendation || {};
  const meal = app.meal_review || {};
  const skipped =
    rec.skipped_at_consideration === true ||
    rec.verification_not_required === true ||
    app.verification_checklist?._skipped_at_consideration === true;
  const forwardTo = String(
    rec.forward_to || app.verification_checklist?._forward_to || '',
  ).toLowerCase();
  const managerAt =
    rec.manager_forwarded_at || rec.manager_recommendation?.forwarded_at;

  const mealAt =
    rec.meal_forwarded_at ||
    meal.locked_at ||
    (meal.verification_status || meal.recommendation_status
      ? meal.updated_at
      : null);

  const ceoStatus = String(app.ceo_approval_status || '').toLowerCase();
  const status = String(app.status || '').toLowerCase();
  let ceoDetail = '';
  if (ceoStatus === 'approved' || status === 'successful' || status === 'delivered') {
    ceoDetail = 'Approved';
  } else if (ceoStatus === 'rejected' || status === 'rejected') {
    ceoDetail = 'Not Approved';
  }

  const steps = [
    {
      key: 'entered',
      label: 'Data entered',
      at: app.created_at,
      by: actorName(app.created_by),
    },
    {
      key: 'considered',
      label: 'Considered',
      at: app.considered_at,
    },
    {
      key: 'investigated',
      label: skipped ? 'Investigation skipped' : 'Investigated',
      at: app.verified_at,
      by: actorName(app.verified_by),
    },
    {
      key: 'manager',
      label:
        skipped && !managerAt ? 'Manager review skipped' : 'Manager review',
      at: managerAt || (skipped ? app.considered_at : null),
      by: actorName(app.manager_forwarded_by),
    },
    {
      key: 'meal',
      label:
        skipped && forwardTo === 'ceo' && !mealAt
          ? 'MEAL review skipped'
          : 'MEAL review',
      at: mealAt || (skipped && forwardTo === 'ceo' ? app.considered_at : null),
      by: actorName(app.meal_forwarded_by),
    },
    {
      key: 'ceo',
      label: 'CEO decision',
      at: app.ceo_decided_at,
      by: actorName(app.ceo_decided_by),
      detail: ceoDetail,
    },
  ];

  return steps.map((step) => ({
    ...step,
    done: Boolean(step.at || step.detail),
  }));
};

/**
 * Full formal preview (AidApplicationPreview) in a popup.
 * Loads application detail + family tree when opened.
 */
const AidApplicationPreviewModal = ({
  open,
  applicationId = null,
  onClose,
  onViewDetail,
  canEditMeal = false,
  canEditApproval = false,
  canUnlockSections = false,
  canEditOutcomeCall = false,
  onAppUpdated,
}) => {
  const [app, setApp] = useState(null);
  const [familyTree, setFamilyTree] = useState(null);
  const [kinship, setKinship] = useState([]);
  const [investigation, setInvestigation] = useState({});
  const [recommendation, setRecommendation] = useState(emptyRecommendation());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mealSaving, setMealSaving] = useState(false);
  const [approvalSaving, setApprovalSaving] = useState(false);
  const [outcomeCallSaving, setOutcomeCallSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    if (!open || !applicationId) {
      setApp(null);
      setFamilyTree(null);
      setKinship([]);
      setInvestigation({});
      setRecommendation(emptyRecommendation());
      setError('');
      setHistoryOpen(false);
      return;
    }

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const appRes = await axiosInstance.get(
          `/aid/applications/${applicationId}`,
        );
        const payload = appRes.data?.data || null;
        if (cancelled) return;
        setApp(payload);

        const items =
          payload?.investigation_items ||
          payload?.verification_checklist_items ||
          [];
        const merged = mergeInvestigationState(
          items,
          payload?.verification_checklist || {},
        );
        setInvestigation(
          enrichInvestigationFromAttachments(
            items,
            merged,
            payload?.attachments || [],
          ),
        );

        const saved = payload?.investigation_recommendation;
        if (saved && typeof saved === 'object') {
          const ration_options = normalizeRationOptions(saved.ration_options);
          const rawDecision = String(saved.decision || '').trim();
          setRecommendation({
            ...emptyRecommendation(),
            decision: rawDecision
              ? normalizeRecommendationDecision(rawDecision)
              : ration_options.length > 0
                ? 'recommend'
                : '',
            amount: saved.amount ?? '',
            period_months: saved.period_months ?? 6,
            remarks: saved.remarks || '',
            found_monthly_income: saved.found_monthly_income ?? '',
            ration_options,
          });
        } else {
          setRecommendation(emptyRecommendation());
        }

        const beneficiaryId =
          payload?.beneficiary?.id || payload?.beneficiary_person_id;
        if (beneficiaryId) {
          try {
            const peopleRes = await axiosInstance.get(
              `/aid/people/${beneficiaryId}`,
            );
            const peopleData = peopleRes.data?.data || {};
            if (!cancelled) {
              setFamilyTree(peopleData.family_tree || null);
              setKinship(peopleData.kinship || []);
            }
          } catch {
            if (!cancelled) {
              setFamilyTree(null);
              setKinship([]);
            }
          }
        } else {
          setFamilyTree(null);
          setKinship([]);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              err.message ||
              'Failed to load preview',
          );
          setApp(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [open, applicationId]);

  const journey = useMemo(() => buildApplicationJourney(app), [app]);

  useEffect(() => {
    if (!historyOpen) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setHistoryOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [historyOpen]);

  if (!open) return null;

  const investigationItems =
    app?.investigation_items?.length > 0
      ? app.investigation_items
      : app?.verification_checklist_items || [];

  const saveMealReview = async (meal) => {
    if (!applicationId || mealSaving || !canEditMeal) return;
    setMealSaving(true);
    try {
      const res = await axiosInstance.patch(
        `/aid/applications/${applicationId}/meal`,
        {
          verification_status: meal?.verification_status || null,
          recommendation_status: meal?.recommendation_status || null,
          remarks: meal?.remarks || null,
          locked: meal?.locked === true,
        },
      );
      const updated = res.data?.data;
      if (updated) setApp(updated);
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Failed to save MEAL',
      );
    } finally {
      setMealSaving(false);
    }
  };

  const saveOutcomeCall = async (checked) => {
    if (!applicationId || outcomeCallSaving || !canEditOutcomeCall) return;
    setOutcomeCallSaving(true);
    setError('');
    try {
      const res = await axiosInstance.patch(
        `/aid/applications/${applicationId}/outcome-call`,
        { outcome_call_made: checked },
      );
      const updated = res.data?.data;
      if (updated) {
        setApp(updated);
        onAppUpdated?.(updated);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to update call record',
      );
    } finally {
      setOutcomeCallSaving(false);
    }
  };

  const savePreviewApproval = async (approval) => {
    if (!applicationId || approvalSaving || !canEditApproval) return;
    setApprovalSaving(true);
    try {
      const amountRaw =
        approval?.amount != null && approval.amount !== ''
          ? approval.amount
          : approval?.approved_amount;
      const amount =
        amountRaw === '' || amountRaw == null ? null : Number(amountRaw);
      const res = await axiosInstance.patch(
        `/aid/applications/${applicationId}/preview-approval`,
        {
          decision: approval?.decision || null,
          remarks: approval?.remarks || null,
          ration_options: Array.isArray(approval?.ration_options)
            ? approval.ration_options
            : [],
          amount: Number.isFinite(amount) ? amount : null,
          period_months:
            approval?.period_months != null
              ? Number(approval.period_months)
              : null,
          approved_support: approval?.approved_support || null,
          approved_amount: Number.isFinite(amount) ? amount : null,
          locked: approval?.locked === true,
        },
      );
      const updated = res.data?.data;
      if (updated) setApp(updated);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to save approval',
      );
    } finally {
      setApprovalSaving(false);
    }
  };

  const appNo = app?.application_no || (applicationId ? `#${applicationId}` : '');

  return (
    <div className="aid-rec-modal aid-preview-modal" role="dialog" aria-modal="true">
      <div className="aid-rec-modal__backdrop" onClick={onClose} />
      <div className="aid-rec-modal__panel aid-preview-modal__panel">
        <header className="aid-rec-modal__head aid-preview-modal__head">
          <div className="aid-preview-heading">
            <h4>Application preview</h4>
            <p className="aid-rec-modal__meta">{appNo || '—'}</p>
            <AidOutcomeCallCheckbox
              app={app}
              disabled={!canEditOutcomeCall}
              saving={outcomeCallSaving}
              onChange={canEditOutcomeCall ? saveOutcomeCall : undefined}
            />
          </div>
          <div className="aid-preview-modal__head-actions">
            <button
              type="button"
              className="secondary-btn aid-preview-modal__history-btn"
              disabled={!app}
              onClick={() => setHistoryOpen(true)}
            >
              History
            </button>
            <button
              type="button"
              className="aid-rec-modal__x"
              onClick={onClose}
              aria-label="Close"
            >
              ×
            </button>
          </div>
        </header>

        <div className="aid-rec-modal__body aid-preview-modal__body">
          {loading ? (
            <div className="aid-preview-modal__loading">Loading preview…</div>
          ) : null}
          {error ? <div className="error-message">{error}</div> : null}
          {!loading && app ? (
            <AidApplicationPreview
              app={app}
              familyTree={familyTree}
              kinship={kinship}
              investigation={investigation}
              investigationItems={investigationItems}
              recommendation={recommendation}
              vulnerability={app.vulnerability || null}
              preparedBy={
                app.created_by
                  ? app.created_by.full_name ||
                    app.created_by.name ||
                    app.created_by.email
                  : undefined
              }
              canEditMeal={canEditMeal}
              onSaveMeal={canEditMeal ? saveMealReview : undefined}
              mealSaving={mealSaving}
              canEditApproval={canEditApproval}
              onSaveApproval={canEditApproval ? savePreviewApproval : undefined}
              approvalSaving={approvalSaving}
              canUnlockSections={canUnlockSections}
              hideToolbar
            />
          ) : null}
          {!loading && !app && !error ? (
            <div className="aid-preview-modal__loading">No application data.</div>
          ) : null}
        </div>

        <footer className="aid-rec-modal__actions">
          <button type="button" className="secondary-btn" onClick={onClose}>
            Close
          </button>
          {typeof onViewDetail === 'function' ? (
            <button
              type="button"
              className="primary-btn"
              disabled={!applicationId}
              onClick={onViewDetail}
            >
              View application in detail
            </button>
          ) : null}
        </footer>
      </div>

      {historyOpen
        ? createPortal(
            <div
              className="aid-history-modal no-print"
              role="dialog"
              aria-modal="true"
              aria-label="Application history"
            >
              <div
                className="aid-history-modal__backdrop"
                onClick={() => setHistoryOpen(false)}
              />
              <div className="aid-history-modal__panel">
                <header className="aid-history-modal__head">
                  <div>
                    <h4>History</h4>
                    <p>{appNo || '—'}</p>
                  </div>
                  <button
                    type="button"
                    className="aid-history-modal__x"
                    onClick={() => setHistoryOpen(false)}
                    aria-label="Close history"
                  >
                    ×
                  </button>
                </header>
                <ol className="aid-history-modal__list">
                  {journey.map((step) => (
                    <li
                      key={step.key}
                      className={`aid-history-modal__item${
                        step.done ? ' is-done' : ' is-pending'
                      }`}
                    >
                      <span className="aid-history-modal__dot" aria-hidden />
                      <div>
                        <strong>{step.label}</strong>
                        {step.detail ? (
                          <span
                            className={`aid-history-modal__detail${
                              step.detail === 'Not Approved' ? ' is-bad' : ''
                            }`}
                          >
                            {step.detail}
                          </span>
                        ) : null}
                        <span className="aid-history-modal__meta">
                          {step.done
                            ? [formatJourneyWhen(step.at), step.by]
                                .filter(Boolean)
                                .join(' · ') || 'Done'
                            : 'Pending'}
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
};

export default AidApplicationPreviewModal;
