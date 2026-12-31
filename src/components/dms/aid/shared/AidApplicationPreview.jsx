import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiLock, FiUnlock } from 'react-icons/fi';
import mtjfLogo from '../../../../assets/mtjf_logo.png';
import {
  formatAidRequestType,
  formatAidProgramLabel,
  formatMaritalStatus,
  formatResidentHousingSummary,
  formatLivestockSummary,
  formatVulnerability,
  calcAgeFromDob,
  formatEducation,
  isWheelchairConsentProgram,
  isWheelchairConsentForm,
  hydrateAidFormsFromApplication,
} from '../aidConstants';
import AidCollapsibleSection from './AidCollapsibleSection';
import { AidOutcomeCallCheckbox } from './AidOutcomeCallMark';
import AidZakatPermissionForm from './AidZakatPermissionForm';
import AidConsentForm from './AidConsentForm';
import AidWheelchairConsentForm from './AidWheelchairConsentForm';
import {
  normalizeInvestigationEntry,
  AID_RATION_REC_OPTIONS,
  AID_RECOMMENDATION_PERIODS,
  formatRecommendationDecision,
  formatRecommendationPeriod,
  getRecommendationDecisionOrEmpty,
  getRationLayerDecision,
  isNegativeRecommendation,
  normalizeRationOptions,
  normalizeRecommendationDecision,
  resolveManagerRecommendation,
} from './AidInvestigationPanel';

/** Map stored approval/CEO values → Recommend / Not Recommend UI. */
const toRecommendationUiDecision = (decision) => {
  const d = String(decision || '').trim().toLowerCase();
  if (!d) return '';
  if (
    d === 'not_recommend' ||
    d === 'reject' ||
    d === 'rejected' ||
    d === 're_investigate'
  ) {
    return 'not_recommend';
  }
  if (
    d === 'recommend' ||
    d === 'approved' ||
    d === 'approved_with_changes' ||
    d === 'approve_as_requested' ||
    d === 'approve_with_changes'
  ) {
    return 'recommend';
  }
  return normalizeRecommendationDecision(d) === 'not_recommend'
    ? 'not_recommend'
    : d
      ? 'recommend'
      : '';
};
import { printAidElement } from './printAidElement';

const emptyMealReview = () => ({
  verification_status: null,
  recommendation_status: null,
  remarks: '',
  locked: false,
});

const normalizeMealReview = (raw) => {
  const base = emptyMealReview();
  if (!raw || typeof raw !== 'object') return base;
  const v = String(raw.verification_status || '').toLowerCase();
  const r = String(raw.recommendation_status || '').toLowerCase();
  return {
    verification_status: ['verified', 'not_verified', 'skipped'].includes(v)
      ? v
      : null,
    recommendation_status: ['recommended', 'not_recommended'].includes(r)
      ? r
      : null,
    remarks: String(raw.remarks || ''),
    locked: raw.locked === true,
    locked_at: raw.locked_at || null,
    updated_at: raw.updated_at || null,
  };
};

const emptyPreviewApproval = () => ({
  decision: '',
  remarks: '',
  ration_options: [],
  amount: '',
  period_months: 6,
  approved_support: '',
  approved_amount: '',
  locked: false,
});

const normalizePreviewApproval = (raw, fallback = {}) => {
  const base = emptyPreviewApproval();
  const src =
    raw && typeof raw === 'object' && Object.keys(raw).length
      ? raw
      : fallback;
  if (!src || typeof src !== 'object') return base;
  const uiDecision = toRecommendationUiDecision(src.decision);
  const ration_options = normalizeRationOptions(
    src.ration_options != null
      ? src.ration_options
      : typeof src.approved_support === 'string'
        ? String(src.approved_support)
            .split(/[,/|]/)
            .map((s) => s.trim().toLowerCase())
        : [],
  );
  const amountRaw =
    src.amount != null && src.amount !== ''
      ? src.amount
      : src.approved_amount;
  return {
    decision: uiDecision,
    remarks: String(src.remarks || ''),
    ration_options,
    amount:
      amountRaw != null && amountRaw !== '' ? String(amountRaw) : '',
    period_months:
      src.period_months != null && src.period_months !== ''
        ? Number(src.period_months)
        : 6,
    approved_support: String(src.approved_support || ''),
    approved_amount:
      amountRaw != null && amountRaw !== '' ? String(amountRaw) : '',
    locked: src.locked === true,
    locked_at: src.locked_at || null,
    updated_at: src.updated_at || null,
  };
};

/** Printable / interactive checkbox used in Preview (MEAL + others). */
const ChoiceCheck = ({
  label,
  checked,
  editable = false,
  onChange,
}) => {
  if (!editable) {
    return <Check label={label} checked={checked} />;
  }
  return (
    <label
      className={`aid-preview__check aid-preview__check--editable${
        checked ? ' is-on' : ''
      }`}
    >
      <input
        type="checkbox"
        className="aid-preview__check-input"
        checked={!!checked}
        onChange={(e) => onChange?.(e.target.checked)}
      />
      <span className="aid-preview__check-box" aria-hidden />
      {label}
    </label>
  );
};

const dash = (v) => {
  if (v == null || v === '') return '—';
  const s = String(v).trim();
  return s || '—';
};

const actorDisplay = (actor) => {
  if (!actor || typeof actor !== 'object') return '';
  const name = [actor.first_name, actor.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();
  return name || actor.full_name || actor.name || actor.email || '';
};

const formatDate = (d) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dash(d);
  }
};

const formatDateTime = (d) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dash(d);
  }
};

const money = (v) => {
  if (v == null || v === '') return '—';
  const n = Number(v);
  if (!Number.isFinite(n)) return dash(v);
  return n.toLocaleString('en-PK');
};

const yn = (v) => {
  if (v === true || v === 'yes' || v === 'Yes') return 'Yes';
  if (v === false || v === 'no' || v === 'No') return 'No';
  return '—';
};

const Cell = ({ label, children, span, valueClassName }) => (
  <div
    className={`aid-preview__cell${span ? ` aid-preview__cell--span-${span}` : ''}`}
  >
    <span className="aid-preview__label">{label}</span>
    <span
      className={`aid-preview__value${valueClassName ? ` ${valueClassName}` : ''}`}
    >
      {children}
    </span>
  </div>
);

/** Keep the existing grid when there is no photo; only then add the photo column. */
const PreviewDetailsWithPhoto = ({ photoUrl, caption, children }) => {
  const src = String(photoUrl || '').trim();
  const [failed, setFailed] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);

  useEffect(() => {
    setFailed(false);
    setViewerOpen(false);
  }, [src]);

  useEffect(() => {
    if (!viewerOpen) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setViewerOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [viewerOpen]);

  if (!src || failed) return children;

  return (
    <div className="aid-preview__with-photo">
      {children}
      <div className="aid-preview__person-photo">
        <button
          type="button"
          className="aid-preview__person-photo-btn"
          title="View photo"
          aria-label={`View ${caption || 'photo'}`}
          onClick={() => setViewerOpen(true)}
        >
          <img
            src={src}
            alt={caption || 'Photo'}
            onError={() => setFailed(true)}
          />
        </button>
        <span>{caption}</span>
      </div>
      {viewerOpen
        ? createPortal(
            <div
              className="aid-photo-lightbox no-print"
              role="dialog"
              aria-modal="true"
              aria-label={caption || 'Photo'}
            >
              <div
                className="aid-photo-lightbox__backdrop"
                onClick={() => setViewerOpen(false)}
              />
              <div className="aid-photo-lightbox__panel">
                <header className="aid-photo-lightbox__head">
                  <span>{caption || 'Photo'}</span>
                  <button
                    type="button"
                    className="aid-photo-lightbox__x"
                    onClick={() => setViewerOpen(false)}
                    aria-label="Close photo"
                  >
                    ×
                  </button>
                </header>
                <img src={src} alt={caption || 'Photo'} />
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
};

const SectionBar = ({ title, right, lockControl = null }) => (
  <div className="aid-preview__section-bar">
    <span>{title}</span>
    <span className="aid-preview__section-bar-right">
      {right ? <span>{right}</span> : null}
      {lockControl}
    </span>
  </div>
);

const SectionLockButton = ({
  locked,
  canEdit,
  canUnlock = false,
  saving,
  onLock,
  onUnlock,
  label = 'section',
}) => {
  if (!canEdit && !locked) return null;
  if (locked) {
    if (canUnlock && onUnlock) {
      return (
        <button
          type="button"
          className="aid-preview__lock aid-preview__lock--open no-print"
          disabled={saving}
          title={`Unlock ${label} (super admin)`}
          onClick={() => onUnlock?.()}
        >
          <FiUnlock aria-hidden />
          <span>{saving ? 'Unlocking…' : 'Unlock'}</span>
        </button>
      );
    }
    return (
      <span
        className="aid-preview__lock aid-preview__lock--locked no-print"
        title={`${label} locked — editing disabled`}
      >
        <FiLock aria-hidden />
        <span>Locked</span>
      </span>
    );
  }
  return (
    <button
      type="button"
      className="aid-preview__lock aid-preview__lock--open no-print"
      disabled={saving || !onLock}
      title={`Save and lock ${label} (editing will be disabled)`}
      onClick={() => onLock?.()}
    >
      <FiUnlock aria-hidden />
      <span>{saving ? 'Saving…' : 'Lock'}</span>
    </button>
  );
};

const Check = ({ label, checked }) => (
  <span className={`aid-preview__check${checked ? ' is-on' : ''}`}>
    <span className="aid-preview__check-box" aria-hidden />
    {label}
  </span>
);

const Lines = ({ lines = 4, text }) => (
  <div className="aid-preview__lines">
    {text ? <p className="aid-preview__lines-text">{text}</p> : null}
    {Array.from({ length: lines }).map((_, i) => (
      <div key={i} className="aid-preview__line" />
    ))}
  </div>
);

const statusLabel = (status) => {
  const s = String(status || '').toLowerCase();
  if (s === 'verified') return 'Verified';
  if (s === 'mismatch') return 'Mismatch';
  return 'Not checked';
};

const decisionLabel = (decision) =>
  decision ? formatRecommendationDecision(decision) : dash(decision);

const periodLabel = (months) => formatRecommendationPeriod(months);

/**
 * Formal Beneficiary Registration + Investigation & Approval preview (2 pages).
 */
const AidApplicationPreview = ({
  app,
  familyTree,
  kinship = [],
  investigation = null,
  investigationItems = [],
  recommendation = null,
  vulnerability = null,
  preparedBy,
  printedBy,
  canEditMeal = false,
  onSaveMeal,
  mealSaving = false,
  canEditApproval = false,
  onSaveApproval,
  approvalSaving = false,
  /** Super admin may unlock and edit locked MEAL / Approval sections. */
  canUnlockSections = false,
  /** Hide print toolbar when embedded in a popup. */
  hideToolbar = false,
  canEditOutcomeCall = false,
  onSaveOutcomeCall,
  outcomeCallSaving = false,
}) => {
  const page1Ref = useRef(null);
  const page2Ref = useRef(null);
  const bothRef = useRef(null);
  const zakatPrintRef = useRef(null);
  const consentPrintRef = useRef(null);
  const zakatDetailsRef = useRef(null);
  const consentDetailsRef = useRef(null);
  const [meal, setMeal] = useState(() =>
    normalizeMealReview(app?.meal_review),
  );
  const [approval, setApproval] = useState(() =>
    normalizePreviewApproval(app?.preview_approval),
  );

  useEffect(() => {
    setMeal(normalizeMealReview(app?.meal_review));
  }, [app?.id, app?.meal_review]);

  useEffect(() => {
    // CEO section stays empty until CEO saves preview_approval or decides.
    // Never seed from manager / MEAL investigation_recommendation.
    const saved = app?.preview_approval;
    const hasCeoPreview =
      saved &&
      typeof saved === 'object' &&
      (saved.decision ||
        saved.locked === true ||
        String(saved.remarks || '').trim() ||
        (Array.isArray(saved.ration_options) &&
          saved.ration_options.length > 0) ||
        (saved.amount != null && saved.amount !== '') ||
        (saved.approved_amount != null && saved.approved_amount !== ''));

    const status = String(app?.status || '').toLowerCase();
    const ceoStatus = String(app?.ceo_approval_status || '').toLowerCase();
    let ceoDecision = '';
    if (ceoStatus.includes('reject') || status === 'rejected') {
      ceoDecision = 'not_recommend';
    } else if (
      ceoStatus.includes('approv') ||
      status === 'successful' ||
      status === 'delivered'
    ) {
      ceoDecision = 'recommend';
    }
    const rec = app?.investigation_recommendation || {};
    const closedRemarks =
      String(saved?.remarks || '').trim() ||
      String(rec.remarks || '').trim() ||
      String(app?.ceo_remarks || app?.ceo_rejection_reason || '').trim();

    if (hasCeoPreview) {
      const normalized = normalizePreviewApproval(saved);
      const savedDecision = toRecommendationUiDecision(normalized.decision);
      // Closed CEO outcome wins over a stale locked Preview approval.
      if (ceoDecision && savedDecision && savedDecision !== ceoDecision) {
        setApproval(
          normalizePreviewApproval({
            ...normalized,
            decision: ceoDecision,
            remarks: closedRemarks,
            ration_options:
              ceoDecision === 'recommend'
                ? normalized.ration_options
                : [],
            amount: ceoDecision === 'recommend' ? normalized.amount : '',
            approved_amount:
              ceoDecision === 'recommend' ? normalized.approved_amount : '',
            approved_support:
              ceoDecision === 'recommend' ? normalized.approved_support : '',
            locked: true,
            locked_at:
              app?.ceo_decided_at ||
              normalized.locked_at ||
              normalized.updated_at,
          }),
        );
        return;
      }
      setApproval(normalized);
      return;
    }

    const liveLocked =
      ['successful', 'delivered', 'rejected'].includes(status) ||
      ceoStatus.includes('approv') ||
      ceoStatus.includes('reject');

    setApproval(
      normalizePreviewApproval(null, {
        decision: ceoDecision,
        remarks: closedRemarks,
        ration_options:
          ceoDecision === 'recommend'
            ? rec.ration_options || []
            : [],
        amount: ceoDecision === 'recommend' ? app?.approved_amount ?? rec.amount ?? '' : '',
        period_months: rec.period_months || 6,
        approved_support: '',
        approved_amount:
          ceoDecision === 'recommend' ? app?.approved_amount ?? rec.amount ?? '' : '',
        locked: liveLocked,
        locked_at: app?.ceo_decided_at || null,
      }),
    );
  }, [
    app?.id,
    app?.preview_approval,
    app?.status,
    app?.ceo_approval_status,
    app?.ceo_remarks,
    app?.ceo_rejection_reason,
    app?.approved_amount,
    app?.ceo_decided_at,
    app?.investigation_recommendation,
  ]);

  const mealLocked = meal.locked === true;
  const mealEditable =
    canEditMeal && (!mealLocked || canUnlockSections);
  const approvalLocked = approval.locked === true;
  const approvalEditable =
    canEditApproval && (!approvalLocked || canUnlockSections);

  const buildApprovalSavePayload = (locked) => {
    const decision = toRecommendationUiDecision(approval.decision);
    const notRecommend = decision === 'not_recommend';
    const ration_options = notRecommend
      ? []
      : normalizeRationOptions(approval.ration_options);
    const amountRaw = notRecommend
      ? null
      : approval.amount !== '' && approval.amount != null
        ? Number(approval.amount)
        : approval.approved_amount !== '' && approval.approved_amount != null
          ? Number(approval.approved_amount)
          : null;
    const amount = Number.isFinite(amountRaw) ? amountRaw : null;
    return {
      decision: decision || null,
      remarks: approval.remarks || null,
      ration_options,
      amount,
      period_months: notRecommend
        ? null
        : Number(approval.period_months) || null,
      approved_support: notRecommend
        ? null
        : ration_options.length
          ? ration_options.join(', ')
          : approval.approved_support || null,
      approved_amount: amount,
      locked: locked === true,
    };
  };

  const data = useMemo(() => {
    if (!app) return null;
    const beneficiary = app.beneficiary || {};
    const writer = app.writer || null;
    const isSelf =
      !writer ||
      writer.id === beneficiary.id ||
      String(app.writer_relation || '').toLowerCase() === 'self';
    const applicant = isSelf ? beneficiary : writer || beneficiary;
    const tree = familyTree || {};
    const children = tree.children || [];
    const parents = tree.parents || [];
    const spouse = tree.spouse || [];
    const brothers = tree.brothers || [];
    const sisters = tree.sisters || [];
    const siblings = tree.siblings || [];
    const grandparents = tree.grandparents || [];
    const grandchildren = tree.grandchildren || [];
    const extended = tree.extended || [];
    const dependents = Array.isArray(kinship)
      ? kinship.filter((e) =>
          /dependent under (family head|guardian) sponsorship/i.test(
            String(e.notes || ''),
          ),
        )
      : [];

    const notesSayFamilyHead = (notes) =>
      /family\s*head/i.test(String(notes || ''));
    const samePerson = (a, b) => {
      if (!a || !b) return false;
      if (a.id != null && b.id != null && Number(a.id) === Number(b.id)) {
        return true;
      }
      const cnicA = String(a.cnic || '').replace(/\D/g, '');
      const cnicB = String(b.cnic || '').replace(/\D/g, '');
      if (cnicA && cnicB && cnicA === cnicB) return true;
      const nameA = String(a.full_name || '').trim().toLowerCase();
      const nameB = String(b.full_name || '').trim().toLowerCase();
      return !!(nameA && nameB && nameA === nameB);
    };

    // Match Family Tree: Head is the kinship row marked "family head", not always beneficiary
    const allTreeRows = [
      ...parents,
      ...spouse,
      ...children,
      ...brothers,
      ...sisters,
      ...siblings,
      ...grandparents,
      ...grandchildren,
      ...extended,
    ];
    const headRow =
      allTreeRows.find((r) => notesSayFamilyHead(r?.notes)) || null;
    const familyHeadPerson = headRow?.person || null;
    const beneficiaryIsHead =
      !familyHeadPerson || samePerson(familyHeadPerson, beneficiary);

    const familyRows = [];
    const pushRow = (person, relation, badge) => {
      if (!person) return;
      const id = person.id || `${person.cnic || ''}-${person.full_name || ''}`;
      if (familyRows.some((r) => String(r._id) === String(id))) return;
      familyRows.push({
        _id: id,
        name: person.full_name || '—',
        relation: relation || '—',
        badge,
        age: calcAgeFromDob(person.date_of_birth),
        cnic: person.cnic || person.b_form || '',
        educationOcc:
          [
            formatEducation(person.education_level) !== '—'
              ? formatEducation(person.education_level)
              : '',
            person.occupation || person.literacy_category || '',
          ]
            .filter(Boolean)
            .join(' · ') || '—',
        income: person.monthly_income,
        disability: person.has_disability
          ? person.disability_type || 'Yes'
          : person.has_disability === false
            ? 'No'
            : formatVulnerability(person.vulnerability) || '—',
      });
    };

    if (beneficiaryIsHead) {
      pushRow(beneficiary, isSelf ? 'Self' : 'Beneficiary', 'Head');
    } else {
      pushRow(
        familyHeadPerson,
        headRow?.relation_type || headRow?.relation || 'Family head',
        'Head',
      );
      pushRow(beneficiary, isSelf ? 'Self' : 'Beneficiary', null);
    }
    if (!isSelf && writer && !samePerson(writer, familyHeadPerson)) {
      pushRow(writer, app.writer_relation || 'Applicant', null);
    }
    const pushTreeRows = (rows, fallbackRel) => {
      (rows || []).forEach((r) => {
        if (samePerson(r?.person, familyHeadPerson) && !beneficiaryIsHead) {
          return; // already listed as Head
        }
        pushRow(
          r.person,
          r.relation_type || r.relation || fallbackRel,
          null,
        );
      });
    };
    pushTreeRows(parents, 'Parent');
    pushTreeRows(spouse, 'Spouse');
    pushTreeRows(children, 'Child');
    pushTreeRows(brothers, 'Brother');
    pushTreeRows(sisters, 'Sister');
    pushTreeRows(siblings, 'Sibling');
    pushTreeRows(grandparents, 'Grandparent');
    pushTreeRows(grandchildren, 'Grandchild');
    pushTreeRows(extended, 'Relative');
    dependents.forEach((edge) => {
      const person =
        edge.to_person || edge.from_person || edge.person || null;
      if (samePerson(person, familyHeadPerson) && !beneficiaryIsHead) return;
      pushRow(person, edge.relation_type || 'Dependent', null);
    });

    while (familyRows.length < 5) {
      familyRows.push({
        _id: `empty-${familyRows.length}`,
        empty: true,
      });
    }

    const housing = formatResidentHousingSummary(beneficiary) || '';
    const livestock = formatLivestockSummary(beneficiary) || '';
    const rent =
      beneficiary.total_rent ||
      beneficiary.rent_amount ||
      (Array.isArray(beneficiary.resident_entries)
        ? beneficiary.resident_entries.find((r) => r?.rented_amount)?.rented_amount
        : null);

    const rec = recommendation || app.investigation_recommendation || {};
    const status = String(app.status || '').toLowerCase();
    const ceoStatus = String(app.ceo_approval_status || '').toLowerCase();
    // CEO UI decision only from CEO outcome — never from manager/MEAL rec.
    let approvalDecision = '';
    if (status === 'successful' || status === 'delivered') {
      approvalDecision = 'approved';
    } else if (status === 'rejected' || ceoStatus.includes('reject')) {
      approvalDecision = 'rejected';
    } else if (ceoStatus.includes('approv')) {
      approvalDecision = 'approved';
    }

    const inv = investigation || app.verification_checklist || {};
    const items = Array.isArray(investigationItems)
      ? investigationItems
      : app.investigation_items ||
        app.verification_checklist_items ||
        [];
    const claimItems = items.filter((i) => i && i.kind !== 'process');
    const processItems = items.filter((i) => i && i.kind === 'process');
    const vuln =
      vulnerability ||
      app.vulnerability ||
      (rec.vulnerability_after_visit
        ? {
            declared: rec.vulnerability_declared,
            after_visit: rec.vulnerability_after_visit,
            deltas: rec.vulnerability_deltas || [],
          }
        : null);

    const entryFor = (key) =>
      normalizeInvestigationEntry(inv?.[key] ?? null);

    return {
      beneficiary,
      writer,
      isSelf,
      applicant,
      familyRows,
      housing,
      livestock,
      rent,
      dependentsCount: dependents.length,
      childrenCount: children.length,
      rec,
      approvalDecision,
      claimItems,
      processItems,
      entryFor,
      vuln,
      programLabel:
        formatAidProgramLabel(app.aid_program) ||
        formatAidRequestType(app.requested_aid_type),
      preparedName:
        preparedBy ||
        (app.created_by
          ? app.created_by.full_name ||
            app.created_by.name ||
            app.created_by.email
          : ''),
    };
  }, [
    app,
    familyTree,
    kinship,
    investigation,
    investigationItems,
    recommendation,
    vulnerability,
    preparedBy,
  ]);

  if (!app || !data) return null;

  const hydratedForms = hydrateAidFormsFromApplication(app, familyTree);

  const {
    beneficiary,
    isSelf,
    applicant,
    familyRows,
    housing,
    livestock,
    rent,
    dependentsCount,
    childrenCount,
    rec,
    approvalDecision,
    claimItems,
    processItems,
    entryFor,
    vuln,
    programLabel,
    preparedName,
  } = data;

  const rationOpts = normalizeRationOptions(rec.ration_options);
  const managerRec = resolveManagerRecommendation(rec);
  const managerRationOpts = normalizeRationOptions(managerRec?.ration_options);
  const managerDecision = managerRec
    ? getRationLayerDecision(managerRec) ||
      getRecommendationDecisionOrEmpty(managerRec.decision)
    : '';
  const isRationApp =
    String(app.requested_aid_type || '').toLowerCase() === 'ration';
  const ceoUiDecision =
    toRecommendationUiDecision(approval.decision) ||
    toRecommendationUiDecision(approvalDecision);
  // Package / amount only after CEO picks Recommend — never prefilled from prior stages.
  const ceoShowDetails = ceoUiDecision === 'recommend';
  const vulnAfter = vuln?.after_visit?.total;
  const vulnDeclared = vuln?.declared?.total;

  const printMeta = `Printed ${formatDateTime(new Date())}${
    printedBy ? ` by ${printedBy}` : preparedName ? ` by ${preparedName}` : ''
  }`;

  const handlePrintAll = () =>
    printAidElement(bothRef.current, { fitSinglePage: false });
  const handlePrintPage1 = () => printAidElement(page1Ref.current);
  const handlePrintPage2 = () => printAidElement(page2Ref.current);
  const handlePrintZakat = () => {
    if (zakatDetailsRef.current && !zakatDetailsRef.current.open) {
      zakatDetailsRef.current.open = true;
    }
    printAidElement(zakatPrintRef.current);
  };
  const handlePrintConsent = () => {
    if (consentDetailsRef.current && !consentDetailsRef.current.open) {
      consentDetailsRef.current.open = true;
    }
    printAidElement(consentPrintRef.current);
  };

  const consentTitle =
    isWheelchairConsentProgram(app.aid_program) ||
    isWheelchairConsentForm(app.consent_form)
      ? 'Wheelchair Affidavit / Consent'
      : 'Consent Form';

  return (
    <section className="aid-section aid-section--flush aid-preview-section">
      {!hideToolbar ? (
        <div className="aid-printable__toolbar no-print">
          <div className="aid-preview-heading">
            <p className="aid-printable__toolbar-hint">
              Formal registration preview (Page 1) and investigation &amp; approval
              (Page 2).
            </p>
            <AidOutcomeCallCheckbox
              app={app}
              disabled={!canEditOutcomeCall}
              saving={outcomeCallSaving}
              onChange={canEditOutcomeCall ? onSaveOutcomeCall : undefined}
            />
          </div>
          <div className="aid-preview__toolbar-actions">
            <button type="button" className="secondary-btn" onClick={handlePrintPage1}>
              Print page 1
            </button>
            <button type="button" className="secondary-btn" onClick={handlePrintPage2}>
              Print page 2
            </button>
            <button type="button" className="secondary-btn" onClick={handlePrintZakat}>
              Print zakat
            </button>
            <button type="button" className="secondary-btn" onClick={handlePrintConsent}>
              Print consent
            </button>
            <button type="button" className="primary-btn" onClick={handlePrintAll}>
              Print both
            </button>
          </div>
        </div>
      ) : null}

      <div ref={bothRef} className="aid-preview-print-root">
        {/* ——— Page 1: Beneficiary Registration Form ——— */}
        <div
          ref={page1Ref}
          id="aid-preview-page-1"
          className="aid-preview aid-preview--page1"
        >
          <header className="aid-preview__header">
            <div className="aid-preview__brand">
              <img src={mtjfLogo} alt="MTJF" className="aid-preview__logo" />
              <div>
                <div className="aid-preview__org">
                  Molana Tariq Jamil Foundation
                </div>
                <div className="aid-preview__org-sub">
                  Head Office, Mian Channu, Punjab
                </div>
                <h1 className="aid-preview__title">
                  Beneficiary Registration Form
                </h1>
              </div>
            </div>
            <div className="aid-preview__meta-box">
              <div className="aid-preview__meta-row">
                <span>Application no.</span>
                <strong className="aid-preview__app-no">
                  {dash(app.application_no)}
                </strong>
              </div>
              <div className="aid-preview__meta-row">
                <span>Application date</span>
                <strong>{formatDate(app.created_at)}</strong>
              </div>
              {app.considered_at ? (
                <div className="aid-preview__meta-row">
                  <span>Consideration date</span>
                  <strong>{formatDate(app.considered_at)}</strong>
                </div>
              ) : null}
              <div className="aid-preview__meta-row">
                <span>Program</span>
                <strong>{dash(programLabel)}</strong>
              </div>
            </div>
          </header>

          <SectionBar title="1. Applicant details" />
          <PreviewDetailsWithPhoto
            photoUrl={applicant.photo_url}
            caption={
              isSelf ? 'Applicant / Beneficiary Photo' : 'Applicant Photo'
            }
          >
            <div className="aid-preview__grid aid-preview__grid--3">
              <Cell label="Applicant name">{dash(applicant.full_name)}</Cell>
              <Cell label="CNIC no.">{dash(applicant.cnic)}</Cell>
              <Cell label="Contact no.">{dash(applicant.phone)}</Cell>
              <Cell label="Permanent address">
                {dash(applicant.address)}
              </Cell>
              <Cell label="Current address">
                {dash(applicant.current_address)}
              </Cell>
              <Cell label="Land Mark">
                {dash(applicant.landmark || applicant.land_mark)}
              </Cell>
              <Cell label="City">{dash(applicant.city)}</Cell>
              <Cell label="District / Province">
                {[applicant.district || app.district, applicant.province || app.province]
                  .filter(Boolean)
                  .join(' / ') || '—'}
              </Cell>
              <Cell label="Relation to beneficiary">
                {isSelf ? 'Self' : dash(app.writer_relation)}
              </Cell>
              <Cell label="Marital status">
                {formatMaritalStatus(applicant.marital_status)}
              </Cell>
              <Cell label="Occupation">
                {dash(applicant.occupation || applicant.literacy_category)}
              </Cell>
              <Cell label="Avg. monthly income (PKR)">
                {money(applicant.monthly_income)}
              </Cell>
            </div>
          </PreviewDetailsWithPhoto>

          <SectionBar
            title="2. Beneficiary details"
            right={isSelf ? 'Beneficiary is the applicant' : undefined}
          />
          <PreviewDetailsWithPhoto
            photoUrl={isSelf ? '' : beneficiary.photo_url}
            caption="Beneficiary Photo"
          >
            <div className="aid-preview__grid aid-preview__grid--3">
              <Cell label="Beneficiary name">
                {dash(beneficiary.full_name)}
                {isSelf ? (
                  <span className="aid-preview__badge">Same as applicant</span>
                ) : null}
              </Cell>
              <Cell label="CNIC / B-form no.">
                {dash(beneficiary.cnic || beneficiary.b_form)}
              </Cell>
              <Cell label="Disability">
                {beneficiary.has_disability
                  ? beneficiary.disability_type || 'Yes'
                  : beneficiary.has_disability === false
                    ? 'No'
                    : dash(formatVulnerability(beneficiary.vulnerability))}
              </Cell>
              <Cell label="Current address">
                {dash(beneficiary.current_address)}
              </Cell>
              <Cell label="Land Mark">
                {dash(beneficiary.landmark || beneficiary.land_mark)}
              </Cell>
              <Cell label="Residence type">
                {housing || 'Not recorded'}
              </Cell>
              <Cell label="Monthly rent (PKR)">{money(rent)}</Cell>
              <Cell label="Other property / area">
                {dash(
                  beneficiary.property_details ||
                    beneficiary.property_type ||
                    beneficiary.property_area ||
                    'None',
                )}
              </Cell>
              <Cell label="Earning from property (PKR)">
                {money(
                  beneficiary.property_income ||
                    beneficiary.total_property_earning,
                )}
              </Cell>
              <Cell label="Vehicle">
                {yn(beneficiary.has_vehicle)}
              </Cell>
              <Cell label="Livestock">
                {livestock
                  ? livestock.replace(/^Livestock:\s*/i, '')
                  : '—'}
              </Cell>
              <Cell label="Dependents / children">
                {`${dependentsCount} / ${childrenCount}`}
              </Cell>
            </div>
          </PreviewDetailsWithPhoto>

          <SectionBar
            title="3. Family details"
            right="Family head and household members"
          />
          <div className="aid-preview__table-wrap">
            <table className="aid-preview__table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Relation</th>
                  <th>Age</th>
                  <th>CNIC / B-form</th>
                  <th>Education / occupation</th>
                  <th>Income (PKR)</th>
                  <th>Disability</th>
                </tr>
              </thead>
              <tbody>
                {familyRows.slice(0, 8).map((row, idx) =>
                  row.empty ? (
                    <tr key={row._id}>
                      <td>{idx + 1}</td>
                      <td colSpan={7}>&nbsp;</td>
                    </tr>
                  ) : (
                    <tr key={row._id}>
                      <td>{idx + 1}</td>
                      <td>
                        {row.name}
                        {row.badge ? (
                          <span className="aid-preview__badge aid-preview__badge--head">
                            {row.badge}
                          </span>
                        ) : null}
                      </td>
                      <td>{row.relation}</td>
                      <td>{row.age != null ? row.age : '—'}</td>
                      <td>{dash(row.cnic)}</td>
                      <td>{row.educationOcc}</td>
                      <td>{money(row.income)}</td>
                      <td>{row.disability}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>

          <SectionBar title="4. Requirement" />
          <div className="aid-preview__req">
            <div className="aid-preview__req-top">
              <Cell label="Requirement requested">
                {formatAidRequestType(app.requested_aid_type)}
              </Cell>
              <Cell label="Amount requested by applicant (PKR)">
                {money(app.requested_amount || app.expected_amount)}
              </Cell>
            </div>
            <Cell
              label="Details of need"
              valueClassName="aid-preview__value--need"
            >
              {dash(app.request_summary || app.title)}
            </Cell>
          </div>

          <div className="aid-preview__signs-grid">
            <div className="aid-preview__sign-box">
              <div className="aid-preview__sign-main">
                <p className="aid-preview__sign-text">
                  I confirm that the information above is true to the best of
                  my knowledge. I understand that false information may lead to
                  rejection of this application.
                </p>
                <div className="aid-preview__sign-fields">
                  <div>
                    <span className="aid-preview__label">Name</span>
                    <span className="aid-preview__dotted">
                      {dash(applicant.full_name)}
                    </span>
                  </div>
                  <div>
                    <span className="aid-preview__label">Date</span>
                    <span className="aid-preview__dotted">
                      {formatDate(app.created_at)}
                    </span>
                  </div>
                </div>
              </div>
              <div className="aid-preview__thumb">Thumb impression</div>
            </div>
          </div>

          <footer className="aid-preview__page-foot">
            <span>{dash(app.application_no)}</span>
            <span>{printMeta}</span>
            <span>Page 1 of 2</span>
          </footer>
        </div>

        {/* ——— Page 2: Investigation & approval ——— */}
        <div
          ref={page2Ref}
          id="aid-preview-page-2"
          className="aid-preview aid-preview--page2"
        >
          <header className="aid-preview__header aid-preview__header--compact">
            <div>
              <div className="aid-preview__org">
                Molana Tariq Jamil Foundation
              </div>
              <h1 className="aid-preview__title aid-preview__title--sm">
                Investigation &amp; approval
              </h1>
            </div>
            <div className="aid-preview__meta-box">
              <div className="aid-preview__meta-row">
                <span>Application no.</span>
                <strong className="aid-preview__app-no">
                  {dash(app.application_no)}
                </strong>
              </div>
              <div className="aid-preview__meta-row">
                <span>Applicant</span>
                <strong>{dash(applicant.full_name)}</strong>
              </div>
            </div>
          </header>

          {app?.investigation_recommendation?.verification_not_required ||
          app?.verification_checklist?._verification_not_required ? (
            <p className="aid-preview__empty-note" style={{ marginBottom: '0.75rem' }}>
              {app?.verification_checklist?._skipped_at_consideration ||
              app?.investigation_recommendation?.skipped_at_consideration ? (
                <>
                  <strong>Verification &amp; field process skipped</strong> at
                  consideration
                  {app?.investigation_recommendation?.forward_to ||
                  app?.verification_checklist?._forward_to
                    ? ` — forwarded to ${
                        String(
                          app?.investigation_recommendation?.forward_to ||
                            app?.verification_checklist?._forward_to,
                        ).toUpperCase()
                      }`
                    : ''}
                  {app.verification_notes ? ` — ${app.verification_notes}` : ''}.
                </>
              ) : (
                <>
                  Field verification was marked <strong>not required</strong>
                  {app.verification_notes
                    ? ` — ${app.verification_notes}`
                    : ''}
                  .
                </>
              )}
            </p>
          ) : null}

          <SectionBar
            title="Verification checklist"
            right="Declared claims and investigator status"
          />
          {claimItems.length ? (
            <div className="aid-preview__invest-table-wrap">
              <table className="aid-preview__invest-table">
                <thead>
                  <tr>
                    <th style={{ width: '20%' }}>Item</th>
                    <th>Declared</th>
                    <th style={{ width: '12%' }}>Status</th>
                    <th style={{ width: '18%' }}>Found / note</th>
                    <th style={{ width: '16%' }}>GPS coordinates</th>
                  </tr>
                </thead>
                <tbody>
                  {claimItems.map((item) => {
                    const entry = entryFor(item.key);
                    const gps = String(entry.gps_coordinates || '').trim();
                    return (
                      <tr key={item.key}>
                        <td>
                          {item.label || item.key}
                          {item.required ? ' *' : ''}
                        </td>
                        <td>{dash(item.declared)}</td>
                        <td>
                          <span
                            className={`aid-preview__status aid-preview__status--${entry.status || 'not_checked'}`}
                          >
                            {statusLabel(entry.status)}
                          </span>
                        </td>
                        <td>{dash(entry.note)}</td>
                        <td className="aid-preview__gps-cell">
                          {gps ? (
                            <a
                              className="aid-preview__gps-link"
                              href={`https://www.google.com/maps?q=${encodeURIComponent(gps)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {gps}
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="aid-preview__empty-note">
              No investigation checklist data saved for this application yet.
            </p>
          )}

          <SectionBar
            title="Field process"
            right="Site visit, process checks, vulnerability & recommendation"
          />
          {processItems.length ? (
            <div className="aid-preview__invest-table-wrap">
              <table className="aid-preview__invest-table">
                <thead>
                  <tr>
                    <th style={{ width: '24%' }}>Process check</th>
                    <th style={{ width: '12%' }}>Status</th>
                    <th>Found / note</th>
                    <th style={{ width: '22%' }}>GPS coordinates</th>
                  </tr>
                </thead>
                <tbody>
                  {processItems.map((item) => {
                    const entry = entryFor(item.key);
                    const gps = String(entry.gps_coordinates || '').trim();
                    return (
                      <tr key={item.key}>
                        <td>
                          {item.label || item.key}
                          {item.required ? ' *' : ''}
                          {item.key === 'site_visit' ? ' (GPS required)' : ''}
                        </td>
                        <td>
                          <span
                            className={`aid-preview__status aid-preview__status--${entry.status || 'not_checked'}`}
                          >
                            {statusLabel(entry.status)}
                          </span>
                        </td>
                        <td>{dash(entry.note)}</td>
                        <td className="aid-preview__gps-cell">
                          {gps ? (
                            <a
                              className="aid-preview__gps-link"
                              href={`https://www.google.com/maps?q=${encodeURIComponent(gps)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {gps}
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="aid-preview__empty-note">
              No field process checks recorded yet.
            </p>
          )}

          <div className="aid-preview__field-process-summary">
            <div className="aid-preview__vuln-box">
              <span className="aid-preview__label">
                Vulnerability after visit
              </span>
              <div className="aid-preview__vuln-score">
                {vulnAfter != null ? `${vulnAfter}%` : '—'}
                {vulnDeclared != null &&
                vulnAfter != null &&
                Number(vulnDeclared) !== Number(vulnAfter) ? (
                  <span className="aid-preview__vuln-old">
                    was {vulnDeclared}%
                  </span>
                ) : null}
              </div>
              <div className="aid-preview__vuln-band">
                {dash(vuln?.after_visit?.band_label)}
              </div>
              {vuln?.after_visit?.program_min_score != null ? (
                <div className="aid-preview__vuln-threshold">
                  Program min {vuln.after_visit.program_code || ''}:{' '}
                  {vuln.after_visit.program_min_score} pts
                  {vuln.after_visit.meets_program_threshold === false
                    ? ' — below threshold'
                    : vuln.after_visit.meets_program_threshold
                      ? ' — meets threshold'
                      : ''}
                </div>
              ) : (
                <div className="aid-preview__vuln-threshold">
                  Score from intake factors (income, housing, assets, BISP…).
                </div>
              )}
            </div>
            <div className="aid-preview__rec-box">
              <span className="aid-preview__label">Recommendation</span>
              <div className="aid-preview__grid aid-preview__grid--2" style={{ border: 'none' }}>
                <Cell label="Decision">{decisionLabel(rec.decision)}</Cell>
                <Cell label="Amount (PKR)">
                  {money(rec.amount || app.expected_amount)}
                </Cell>
                <Cell label="Period">{periodLabel(rec.period_months)}</Cell>
                <Cell label="Ration options">
                  {rationOpts.length
                    ? rationOpts
                        .map(
                          (v) =>
                            AID_RATION_REC_OPTIONS.find((o) => o.value === v)
                              ?.label || v,
                        )
                        .join(', ')
                    : '—'}
                </Cell>
              </div>
              <div className="aid-preview__block" style={{ border: 'none', paddingLeft: 0, paddingRight: 0 }}>
                <span className="aid-preview__label">Remarks</span>
                <p className="aid-preview__lines-text">
                  {dash(rec.remarks || app.verification_notes)}
                </p>
              </div>
            </div>
          </div>

          <div className="aid-preview__grid aid-preview__grid--3 aid-preview__rec-row">
            <Cell label="Recommended support">
              {dash(
                rationOpts.length
                  ? rationOpts.join(', ')
                  : formatAidRequestType(app.requested_aid_type),
              )}
            </Cell>
            <Cell label="Approx. amount / expense (PKR)">
              {money(rec.amount || app.expected_amount)}
            </Cell>
            <div className="aid-preview__cell">
              <span className="aid-preview__label">Recommendation</span>
              <span className="aid-preview__checks">
                <Check
                  label="Recommend"
                  checked={
                    !!rec.decision &&
                    !isNegativeRecommendation(rec.decision)
                  }
                />
                <Check
                  label="Not Recommend"
                  checked={isNegativeRecommendation(rec.decision)}
                />
              </span>
            </div>
          </div>

          <div className="aid-preview__inv-sign">
            <div>
              <span className="aid-preview__label">Investigator signature</span>
              <span className="aid-preview__dotted">&nbsp;</span>
            </div>
            <div>
              <span className="aid-preview__label">Name</span>
              <span className="aid-preview__dotted">
                {dash(
                  app.assigned_to?.full_name ||
                    app.assigned_to?.name ||
                    app.verified_by?.full_name ||
                    '',
                )}
              </span>
            </div>
            <div>
              <span className="aid-preview__label">Designation</span>
              <span className="aid-preview__dotted">Investigator</span>
            </div>
            <div>
              <span className="aid-preview__label">Date</span>
              <span className="aid-preview__dotted">
                {formatDate(app.verified_at)}
              </span>
            </div>
          </div>

          <SectionBar
            title="Manager Recommendation"
            right="Program manager decision"
          />
          <div className="aid-preview__meal aid-preview__manager-rec">
            {managerRec ? (
              <>
                <div className="aid-preview__cell aid-preview__decision">
                  <span className="aid-preview__label">Recommendation</span>
                  <span className="aid-preview__checks">
                    <Check
                      label="Recommend"
                      checked={
                        !!managerDecision &&
                        managerDecision !== 'not_recommend'
                      }
                    />
                    <Check
                      label="Not Recommend"
                      checked={managerDecision === 'not_recommend'}
                    />
                  </span>
                </div>
                {isRationApp ? (
                  <div className="aid-preview__cell aid-preview__decision">
                    <span className="aid-preview__label">Package</span>
                    <span className="aid-preview__checks">
                      {AID_RATION_REC_OPTIONS.map((opt) => (
                        <Check
                          key={opt.value}
                          label={opt.label}
                          checked={managerRationOpts.includes(opt.value)}
                        />
                      ))}
                    </span>
                  </div>
                ) : (
                  <div className="aid-preview__grid aid-preview__grid--2">
                    <Cell label="Amount (PKR)">
                      {managerDecision === 'not_recommend'
                        ? '—'
                        : money(managerRec.amount)}
                    </Cell>
                    <Cell label="Period">
                      {managerDecision === 'not_recommend'
                        ? '—'
                        : periodLabel(managerRec.period_months)}
                    </Cell>
                  </div>
                )}
                <div className="aid-preview__block">
                  <span className="aid-preview__label">Remarks</span>
                  <Lines lines={3} text={managerRec.remarks || ''} />
                </div>
              </>
            ) : (
              <p className="aid-preview__empty-note">
                No manager recommendation recorded yet.
              </p>
            )}
            <div className="aid-preview__inv-sign">
              <div>
                <span className="aid-preview__label">Manager signature</span>
                <span className="aid-preview__dotted">&nbsp;</span>
              </div>
              <div>
                <span className="aid-preview__label">Name</span>
                <span className="aid-preview__dotted">
                  {dash(actorDisplay(app.manager_forwarded_by))}
                </span>
              </div>
              <div>
                <span className="aid-preview__label">Designation</span>
                <span className="aid-preview__dotted">Program Manager</span>
              </div>
              <div>
                <span className="aid-preview__label">Date</span>
                <span className="aid-preview__dotted">
                  {formatDate(
                    app?.investigation_recommendation?.manager_forwarded_at ||
                      app?.investigation_recommendation?.manager_recommendation
                        ?.forwarded_at,
                  )}
                </span>
              </div>
            </div>
          </div>

          <SectionBar
            title="MEAL"
            right="Monitoring, evaluation & learning"
            lockControl={
              <SectionLockButton
                locked={mealLocked}
                canEdit={canEditMeal}
                canUnlock={canUnlockSections}
                saving={mealSaving}
                label="MEAL"
                onLock={() =>
                  onSaveMeal?.({ ...meal, locked: true })
                }
                onUnlock={() =>
                  onSaveMeal?.({ ...meal, locked: false })
                }
              />
            }
          />
          <div
            className={`aid-preview__meal${
              mealLocked && !mealEditable
                ? ' is-locked'
                : mealEditable
                  ? ' is-editable'
                  : ''
            }`}
          >
            <div className="aid-preview__cell aid-preview__decision">
              <span className="aid-preview__label">Verification</span>
              <span className="aid-preview__checks">
                <ChoiceCheck
                  label="Verified"
                  checked={meal.verification_status === 'verified'}
                  editable={mealEditable}
                  onChange={(on) =>
                    setMeal((prev) => ({
                      ...prev,
                      verification_status: on ? 'verified' : null,
                    }))
                  }
                />
                <ChoiceCheck
                  label="Not Verified"
                  checked={meal.verification_status === 'not_verified'}
                  editable={mealEditable}
                  onChange={(on) =>
                    setMeal((prev) => ({
                      ...prev,
                      verification_status: on ? 'not_verified' : null,
                    }))
                  }
                />
                <ChoiceCheck
                  label="Skipped"
                  checked={meal.verification_status === 'skipped'}
                  editable={mealEditable}
                  onChange={(on) =>
                    setMeal((prev) => ({
                      ...prev,
                      verification_status: on ? 'skipped' : null,
                    }))
                  }
                />
              </span>
            </div>
            <div className="aid-preview__cell aid-preview__decision">
              <span className="aid-preview__label">Recommendation</span>
              <span className="aid-preview__checks">
                <ChoiceCheck
                  label="Recommended"
                  checked={meal.recommendation_status === 'recommended'}
                  editable={mealEditable}
                  onChange={(on) =>
                    setMeal((prev) => ({
                      ...prev,
                      recommendation_status: on ? 'recommended' : null,
                    }))
                  }
                />
                <ChoiceCheck
                  label="Not Recommended"
                  checked={meal.recommendation_status === 'not_recommended'}
                  editable={mealEditable}
                  onChange={(on) =>
                    setMeal((prev) => ({
                      ...prev,
                      recommendation_status: on ? 'not_recommended' : null,
                    }))
                  }
                />
              </span>
            </div>
            <div className="aid-preview__block">
              <span className="aid-preview__label">Remarks</span>
              {mealEditable ? (
                <textarea
                  className="aid-preview__meal-remarks"
                  rows={3}
                  value={meal.remarks || ''}
                  placeholder="MEAL remarks…"
                  onChange={(e) =>
                    setMeal((prev) => ({
                      ...prev,
                      remarks: e.target.value,
                    }))
                  }
                />
              ) : (
                <Lines lines={3} text={meal.remarks || ''} />
              )}
            </div>
            {mealEditable ? (
              <div className="aid-preview__meal-actions no-print">
                <button
                  type="button"
                  className="aid-btn aid-btn--ghost"
                  disabled={mealSaving || !onSaveMeal}
                  onClick={() =>
                    onSaveMeal?.({ ...meal, locked: false })
                  }
                >
                  {mealSaving ? 'Saving…' : 'Save progress'}
                </button>
                <button
                  type="button"
                  className="aid-btn aid-btn--primary"
                  disabled={mealSaving || !onSaveMeal}
                  onClick={() =>
                    onSaveMeal?.({ ...meal, locked: true })
                  }
                >
                  <FiLock aria-hidden />{' '}
                  {mealSaving ? 'Saving…' : 'Save & lock'}
                </button>
              </div>
            ) : null}
            <div className="aid-preview__inv-sign">
              <div>
                <span className="aid-preview__label">MEAL signature</span>
                <span className="aid-preview__dotted">&nbsp;</span>
              </div>
              <div>
                <span className="aid-preview__label">Name</span>
                <span className="aid-preview__dotted">
                  {dash(actorDisplay(app.meal_forwarded_by))}
                </span>
              </div>
              <div>
                <span className="aid-preview__label">Designation</span>
                <span className="aid-preview__dotted">MEAL</span>
              </div>
              <div>
                <span className="aid-preview__label">Date</span>
                <span className="aid-preview__dotted">
                  {formatDate(
                    meal.locked_at ||
                      meal.updated_at ||
                      app?.investigation_recommendation?.meal_forwarded_at,
                  )}
                </span>
              </div>
            </div>
          </div>

          <SectionBar
            title="CEO Recommendation"
            right="CEO / approving authority"
            lockControl={
              <SectionLockButton
                locked={approvalLocked}
                canEdit={canEditApproval}
                canUnlock={canUnlockSections}
                saving={approvalSaving}
                label="Approval"
                onLock={() =>
                  onSaveApproval?.(buildApprovalSavePayload(true))
                }
                onUnlock={() =>
                  onSaveApproval?.(buildApprovalSavePayload(false))
                }
              />
            }
          />
          <div
            className={`aid-preview__meal aid-preview__approval-edit${
              approvalLocked && !approvalEditable
                ? ' is-locked'
                : approvalEditable
                  ? ' is-editable'
                  : ''
            }`}
          >
            <div className="aid-preview__cell aid-preview__decision">
              <span className="aid-preview__label">Recommendation</span>
              <span className="aid-preview__checks">
                {(
                  [
                    ['recommend', 'Recommend'],
                    ['not_recommend', 'Not Recommend'],
                  ]
                ).map(([value, label]) => (
                  <ChoiceCheck
                    key={value}
                    label={label}
                    checked={ceoUiDecision === value}
                    editable={approvalEditable}
                    onChange={(on) =>
                      setApproval((prev) => ({
                        ...prev,
                        decision: on ? value : '',
                        ...(value === 'not_recommend' && on
                          ? {
                              ration_options: [],
                              amount: '',
                              approved_amount: '',
                              approved_support: '',
                            }
                          : {}),
                      }))
                    }
                  />
                ))}
              </span>
            </div>

            {ceoShowDetails && isRationApp ? (
              <div className="aid-preview__cell aid-preview__decision">
                <span className="aid-preview__label">Package</span>
                <span className="aid-preview__checks">
                  {AID_RATION_REC_OPTIONS.map((opt) => {
                    const selected = normalizeRationOptions(
                      approval.ration_options,
                    ).includes(opt.value);
                    return (
                      <ChoiceCheck
                        key={opt.value}
                        label={opt.label}
                        checked={selected}
                        editable={approvalEditable}
                        onChange={(on) =>
                          setApproval((prev) => {
                            const cur = normalizeRationOptions(
                              prev.ration_options,
                            );
                            const next = on
                              ? [...cur, opt.value]
                              : cur.filter((v) => v !== opt.value);
                            const unique = [...new Set(next)];
                            return {
                              ...prev,
                              decision: 'recommend',
                              ration_options: unique,
                              approved_support: unique.join(', '),
                            };
                          })
                        }
                      />
                    );
                  })}
                </span>
              </div>
            ) : null}

            {ceoShowDetails && !isRationApp ? (
              <div className="aid-preview__grid aid-preview__grid--2">
                {approvalEditable ? (
                  <>
                    <label className="aid-preview__cell">
                      <span className="aid-preview__label">Amount (PKR)</span>
                      <input
                        className="aid-preview__inline-input"
                        type="number"
                        min="0"
                        value={approval.amount || approval.approved_amount}
                        placeholder="Amount"
                        onChange={(e) =>
                          setApproval((prev) => ({
                            ...prev,
                            decision: 'recommend',
                            amount: e.target.value,
                            approved_amount: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label className="aid-preview__cell">
                      <span className="aid-preview__label">Period</span>
                      <select
                        className="aid-preview__inline-input"
                        value={approval.period_months || 6}
                        onChange={(e) =>
                          setApproval((prev) => ({
                            ...prev,
                            decision: 'recommend',
                            period_months: Number(e.target.value),
                          }))
                        }
                      >
                        {AID_RECOMMENDATION_PERIODS.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                ) : (
                  <>
                    <Cell label="Amount (PKR)">
                      {money(
                        approval.amount ||
                          approval.approved_amount ||
                          app.approved_amount ||
                          rec.amount,
                      )}
                    </Cell>
                    <Cell label="Period">
                      {periodLabel(
                        approval.period_months ?? rec.period_months,
                      )}
                    </Cell>
                  </>
                )}
              </div>
            ) : null}

            <div className="aid-preview__block">
              <span className="aid-preview__label">Remarks</span>
              {approvalEditable ? (
                <textarea
                  className="aid-preview__meal-remarks"
                  rows={3}
                  value={approval.remarks || ''}
                  placeholder="Remarks…"
                  onChange={(e) =>
                    setApproval((prev) => ({
                      ...prev,
                      remarks: e.target.value,
                    }))
                  }
                />
              ) : (
                <Lines
                  lines={3}
                  text={approval.remarks || app.ceo_remarks || ''}
                />
              )}
            </div>
            {approvalEditable ? (
              <div className="aid-preview__meal-actions no-print">
                <button
                  type="button"
                  className="aid-btn aid-btn--ghost"
                  disabled={approvalSaving || !onSaveApproval}
                  onClick={() =>
                    onSaveApproval?.(buildApprovalSavePayload(false))
                  }
                >
                  {approvalSaving ? 'Saving…' : 'Save progress'}
                </button>
                <button
                  type="button"
                  className="aid-btn aid-btn--primary"
                  disabled={
                    approvalSaving ||
                    !onSaveApproval ||
                    !toRecommendationUiDecision(approval.decision)
                  }
                  title={
                    !toRecommendationUiDecision(approval.decision)
                      ? 'Select Recommend or Not Recommend first'
                      : undefined
                  }
                  onClick={() =>
                    onSaveApproval?.(buildApprovalSavePayload(true))
                  }
                >
                  <FiLock aria-hidden />{' '}
                  {approvalSaving ? 'Saving…' : 'Save & lock'}
                </button>
              </div>
            ) : null}
          </div>

          <div className="aid-preview__inv-sign">
            <div>
              <span className="aid-preview__label">
                CEO / approver signature
              </span>
              <span className="aid-preview__dotted">&nbsp;</span>
            </div>
            <div>
              <span className="aid-preview__label">Name</span>
              <span className="aid-preview__dotted">
                {dash(actorDisplay(app.ceo_decided_by))}
              </span>
            </div>
            <div>
              <span className="aid-preview__label">Designation</span>
              <span className="aid-preview__dotted">CEO</span>
            </div>
            <div>
              <span className="aid-preview__label">Date</span>
              <span className="aid-preview__dotted">
                {formatDate(
                  approval.locked_at ||
                    app.ceo_decided_at ||
                    app.approved_at ||
                    app.ceo_approved_at ||
                    approval.updated_at,
                )}
              </span>
            </div>
          </div>
          <div className="aid-preview__approval-foot">
            <div className="aid-preview__stamp">Office stamp</div>
          </div>

          <footer className="aid-preview__page-foot">
            <span>{dash(app.application_no)}</span>
            <span>{printMeta}</span>
            <span>Page 2 of 2</span>
          </footer>
        </div>
      </div>

      <div className="aid-preview-collapsed-forms" style={{ marginTop: 20 }}>
        <AidCollapsibleSection
          ref={zakatDetailsRef}
          title="Zakat Permission Letter"
          hint="Click to expand"
          actions={
            <button
              type="button"
              className="secondary-btn"
              style={{ padding: '3px 8px', fontSize: 12 }}
              onClick={handlePrintZakat}
            >
              Print zakat
            </button>
          }
        >
          <div className="aid-printable-doc" style={{ marginTop: 0, paddingTop: 0, borderTop: 'none' }}>
            <div className="aid-printable__toolbar no-print">
              <p className="aid-printable__toolbar-hint">
                Zakat Permission Letter
              </p>
              <button
                type="button"
                className="primary-btn"
                onClick={handlePrintZakat}
              >
                Print zakat
              </button>
            </div>
            <div
              ref={zakatPrintRef}
              id="aid-zakat-printable"
              className="aid-printable aid-printable--form"
            >
              <AidZakatPermissionForm
                value={hydratedForms.zakat}
                applicationNo={app.application_no}
                readOnly
              />
            </div>
          </div>
        </AidCollapsibleSection>

        <AidCollapsibleSection
          ref={consentDetailsRef}
          title={consentTitle}
          hint="Click to expand"
          actions={
            <button
              type="button"
              className="secondary-btn"
              style={{ padding: '3px 8px', fontSize: 12 }}
              onClick={handlePrintConsent}
            >
              Print consent
            </button>
          }
        >
          <div className="aid-printable-doc" style={{ marginTop: 0, paddingTop: 0, borderTop: 'none' }}>
            <div className="aid-printable__toolbar no-print">
              <p className="aid-printable__toolbar-hint">
                {consentTitle}
              </p>
              <button
                type="button"
                className="primary-btn"
                onClick={handlePrintConsent}
              >
                Print consent
              </button>
            </div>
            <div
              ref={consentPrintRef}
              id="aid-consent-printable"
              className="aid-printable aid-printable--form"
            >
              {isWheelchairConsentProgram(app.aid_program) ||
              isWheelchairConsentForm(app.consent_form) ? (
                <AidWheelchairConsentForm
                  value={hydratedForms.consent}
                  applicationNo={app.application_no}
                  readOnly
                />
              ) : (
                <AidConsentForm
                  value={hydratedForms.consent}
                  applicationNo={app.application_no}
                  readOnly
                />
              )}
            </div>
          </div>
        </AidCollapsibleSection>
      </div>
    </section>
  );
};

export default AidApplicationPreview;
