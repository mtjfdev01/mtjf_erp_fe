import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { FiPrinter } from 'react-icons/fi';
import { toast } from 'react-toastify';
import axiosInstance from '../../../../../../utils/axios';
import { useAuth } from '../../../../../../context/AuthContext';
import {
  hasAidPermission,
  isProgramDepartmentManager,
  isHealthDepartmentManager,
  isHealthAssignmentSkipped,
  isSuperAdmin,
} from '../../../../../../utils/permissions';
import Navbar from '../../../../../Navbar';
import PageHeader from '../../../../../common/PageHeader';
import AidEducationApplicationFields from '../../../shared/AidEducationApplicationFields';
import AidHealthApplicationFields from '../../../shared/AidHealthApplicationFields';
import AidRationApplicationFields from '../../../shared/AidRationApplicationFields';
import AidMarriageGiftApplicationFields from '../../../shared/AidMarriageGiftApplicationFields';
import AidFinancialAssistanceFields from '../../../shared/AidFinancialAssistanceFields';
import AidCleanWaterSurveyForm from '../../../shared/AidCleanWaterSurveyForm';
import AidZakatPermissionForm from '../../../shared/AidZakatPermissionForm';
import AidConsentForm from '../../../shared/AidConsentForm';
import AidWheelchairConsentForm from '../../../shared/AidWheelchairConsentForm';
import AidCollapsibleSection from '../../../shared/AidCollapsibleSection';
import AidPersonProfileCard, {
  AidFamilyMemberLine,
  Fact,
} from '../../../shared/AidPersonProfileCard';
import AidFamilyTreePanel from '../../../shared/AidFamilyTreePanel';
import FormSelect from '../../../../../common/FormSelect';
import AidUserAssignField from '../../../shared/AidUserAssignField';
import AidApplicationPreview from '../../../shared/AidApplicationPreview';
import { AidOutcomeCallCheckbox } from '../../../shared/AidOutcomeCallMark';
import AidInvestigationPanel, {
  AID_RATION_REC_OPTIONS,
  emptyRecommendation,
  enrichInvestigationFromAttachments,
  formatRecommendationDecision,
  isNegativeRecommendation,
  isRecommendationComplete,
  mergeInvestigationState,
  normalizeRecommendationDecision,
  normalizeRationOptions,
} from '../../../shared/AidInvestigationPanel';
import { printAidElement } from '../../../shared/printAidElement';
import {
  aidStatusTone,
  formatAidStatus,
  formatAidRequestType,
  formatAidCaseSource,
  formatAidProgramLabel,
  formatExpectedAmount,
  isWheelchairConsentProgram,
  isWheelchairConsentForm,
  isMarriageGiftProgram,
  isFinancialAssistanceProgram,
  healthPrescriptionFilesFromAttachments,
  hydrateAidFormsFromApplication,
} from '../../../aidConstants';
import { formatAuditActor } from '../../../../../common/audit/auditHistoryLabels';
import '../../../aid.css';

/** Fixed CEO assignee — never shown in the consider UI. */
const CEO_USER_ID = 43;

const isSponsorshipDependent = (notes) =>
  /dependent under (family head|guardian) sponsorship/i.test(
    String(notes || ''),
  );

const ENTRY_TABS_BASE = [
  { id: 'application', label: 'Application' },
  { id: 'applicant', label: 'Applicant' },
  { id: 'beneficiary', label: 'Beneficiary' },
  { id: 'family', label: 'Family' },
  { id: 'attachments', label: 'Attachments' },
  { id: 'preview', label: 'Preview' },
  { id: 'verification', label: 'Verification' },
];

const FAMILY_GROUPS = [
  { key: 'parents', label: 'Parents / Family head' },
  { key: 'spouse', label: 'Spouse' },
  { key: 'children', label: 'Children' },
  { key: 'brothers', label: 'Brothers' },
  { key: 'sisters', label: 'Sisters' },
  { key: 'siblings', label: 'Siblings' },
  { key: 'extended', label: 'Guardians / extended' },
];

/**
 * Simple read-only view of entered application data (no investigation workflow).
 */
const AidEntryApplicationView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const fromDrafts = location.pathname.includes('/drafts/');
  const listPath = fromDrafts
    ? '/dms/aid/applications/drafts/list'
    : '/dms/aid/applications/entry/list';
  const { permissions, user } = useAuth();
  const isStaffElevated =
    !!permissions?.super_admin ||
    !!permissions?.program_manager ||
    !!permissions?.fund_raising_manager;
  const isProgramDeptManager = isProgramDepartmentManager(permissions, user);
  const isHealthDeptManager = isHealthDepartmentManager(permissions, user);
  const canApproveDraft =
    hasAidPermission(permissions, 'aid_drafts', 'approve_draft') ||
    hasAidPermission(permissions, 'aid_applications', 'approve_draft') ||
    isStaffElevated;
  const canUpdateOutcomeCall =
    isStaffElevated ||
    hasAidPermission(permissions, 'aid_applications', 'update') ||
    hasAidPermission(permissions, 'aid_verification', 'update');
  const healthDeptCanSkipAssign =
    String(user?.department || '').toLowerCase() === 'health' &&
    String(app?.requested_aid_type || '').toLowerCase() === 'health';

  const [app, setApp] = useState(null);
  const [familyTree, setFamilyTree] = useState(null);
  const [kinship, setKinship] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [panelTab, setPanelTab] = useState('application');
  const activePanelTab =
    panelTab === 'writer'
      ? 'applicant'
      : panelTab === 'family_tree'
        ? 'family'
        : panelTab === 'printable'
          ? 'preview'
          : panelTab;
  const [approving, setApproving] = useState(false);
  const [assignUser, setAssignUser] = useState(null);
  const [skipForwardUser, setSkipForwardUser] = useState(null);
  const [skipForwardTo, setSkipForwardTo] = useState('manager'); // ceo | manager
  const [considerMode, setConsiderMode] = useState('assign'); // assign | skip
  const [showApprovePanel, setShowApprovePanel] = useState(false);
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [verificationError, setVerificationError] = useState('');
  const [investigationItems, setInvestigationItems] = useState([]);
  const [investigation, setInvestigation] = useState({});
  const [recommendation, setRecommendation] = useState(emptyRecommendation);
  const [vulnerability, setVulnerability] = useState(null);
  const [recBusy, setRecBusy] = useState(false);
  const [recSaving, setRecSaving] = useState(false);
  const [outcomeCallSaving, setOutcomeCallSaving] = useState(false);
  const zakatPrintRef = useRef(null);
  const consentPrintRef = useRef(null);

  const applyVerificationPayload = useCallback((payload) => {
    if (!payload) return;
    const items =
      payload.investigation_items ||
      payload.verification_checklist_items ||
      [];
    setInvestigationItems(items);
    const merged = mergeInvestigationState(
      items,
      payload.verification_checklist || {},
    );
    setInvestigation(
      enrichInvestigationFromAttachments(
        items,
        merged,
        payload.attachments || [],
      ),
    );
    const saved = payload.investigation_recommendation || {};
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
    setVulnerability(
      payload.vulnerability ||
        (saved.vulnerability_after_visit
          ? {
              declared: saved.vulnerability_declared,
              after_visit: saved.vulnerability_after_visit,
              deltas: saved.vulnerability_deltas || [],
            }
          : null),
    );
  }, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const appRes = await axiosInstance.get(`/aid/applications/${id}`);
      const payload = appRes.data?.data || null;
      setApp(payload);
      applyVerificationPayload(payload);

      const beneficiaryId =
        payload?.beneficiary?.id || payload?.beneficiary_person_id;
      if (beneficiaryId) {
        try {
          const peopleRes = await axiosInstance.get(
            `/aid/people/${beneficiaryId}`,
          );
          const peopleData = peopleRes.data?.data || {};
          setFamilyTree(peopleData.family_tree || null);
          setKinship(peopleData.kinship || []);
        } catch {
          setFamilyTree(null);
          setKinship([]);
        }
      } else {
        setFamilyTree(null);
        setKinship([]);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load application');
    } finally {
      setLoading(false);
    }
  }, [id, applyVerificationPayload]);

  const loadVerification = useCallback(async () => {
    if (!id) return;
    try {
      setVerificationLoading(true);
      setVerificationError('');
      const appRes = await axiosInstance.get(`/aid/applications/${id}`);
      const payload = appRes.data?.data || null;
      if (payload) {
        setApp(payload);
        applyVerificationPayload(payload);
      }
    } catch (err) {
      setVerificationError(
        err.response?.data?.message || 'Failed to load verification data',
      );
    } finally {
      setVerificationLoading(false);
    }
  }, [id, applyVerificationPayload]);

  const saveOutcomeCall = async (checked) => {
    if (!id || outcomeCallSaving) return;
    setOutcomeCallSaving(true);
    try {
      const res = await axiosInstance.patch(
        `/aid/applications/${id}/outcome-call`,
        { outcome_call_made: checked },
      );
      const updated = res.data?.data;
      if (updated) setApp(updated);
      else await load();
      toast.success(
        checked
          ? 'Outcome call marked as made'
          : 'Outcome call marked as not made',
      );
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          'Failed to update call record',
      );
    } finally {
      setOutcomeCallSaving(false);
    }
  };

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (panelTab !== 'verification' && panelTab !== 'preview') return;
    loadVerification();
  }, [panelTab, loadVerification]);

  const resetConsiderPanel = () => {
    setShowApprovePanel(false);
    setAssignUser(null);
    setSkipForwardUser(null);
    setSkipForwardTo('manager');
    setConsiderMode('assign');
  };

  const approveDraft = async () => {
    if (!canApproveDraft || !app?.id) return;
    if (!assignUser?.id && !healthDeptCanSkipAssign) {
      setError('Select a program or health user to assign before approving.');
      setShowApprovePanel(true);
      return;
    }
    try {
      setApproving(true);
      setError('');
      const res = await axiosInstance.post(
        `/aid/applications/${app.id}/approve-draft`,
        assignUser?.id
          ? { assigned_to_user_id: Number(assignUser.id) }
          : {},
      );
      setApp(res.data?.data || app);
      resetConsiderPanel();
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to approve draft application',
      );
    } finally {
      setApproving(false);
    }
  };

  const considerSkipVerification = async () => {
    if (!canApproveDraft || !app?.id) return;
    const assigneeId =
      skipForwardTo === 'ceo' ? CEO_USER_ID : Number(skipForwardUser?.id);
    if (!assigneeId) {
      setError('Select the manager to forward this case to.');
      setShowApprovePanel(true);
      return;
    }
    try {
      setApproving(true);
      setError('');
      const res = await axiosInstance.post(
        `/aid/applications/${app.id}/consider-skip-verification`,
        {
          assigned_to_user_id: assigneeId,
          forward_to: skipForwardTo,
        },
      );
      setApp(res.data?.data || app);
      resetConsiderPanel();
      toast.success(
        skipForwardTo === 'ceo'
          ? 'Skipped verification — forwarded to CEO approvals'
          : 'Skipped verification — forwarded to manager / MEAL approvals',
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to consider with skip verification',
      );
    } finally {
      setApproving(false);
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="form-content aid-view">
          <p>Loading…</p>
        </div>
      </>
    );
  }

  if (error || !app) {
    return (
      <>
        <Navbar />
        <div className="form-content aid-view">
          <PageHeader
            title={fromDrafts ? 'Data Entry' : 'Application'}
            backPath={listPath}
            onBackClick={() => navigate(listPath)}
            showAdd={false}
          />
          <div className="error-message">{error || 'Application not found'}</div>
        </div>
      </>
    );
  }

  const hydratedForms = hydrateAidFormsFromApplication(app, familyTree);
  const status = app.status;
  const isCeoRejected =
    String(app?.ceo_approval_status || '').toLowerCase() === 'rejected' ||
    String(status || '').toLowerCase() === 'rejected';
  const isRationApp =
    String(app?.requested_aid_type || '').toLowerCase() === 'ration';
  const healthSkipCase = isHealthAssignmentSkipped(app);
  const canActAsCaseManager =
    isProgramDeptManager || (healthSkipCase && isHealthDeptManager);
  const managerCanEditRecommendation =
    !isCeoRejected &&
    canActAsCaseManager &&
    !recBusy &&
    [
      'verification_completed',
      'manager_review',
      'doctor_review_required',
      'submitted',
    ].includes(String(status || '').toLowerCase()) &&
    (String(status || '').toLowerCase() !== 'submitted' || healthSkipCase);
  const rationOverrideEdit = isRationApp && managerCanEditRecommendation;
  const recommendationComplete = isRecommendationComplete(recommendation, {
    rationOverride: !!rationOverrideEdit,
  });

  const buildRecommendationBody = () => {
    const ration_options = normalizeRationOptions(recommendation.ration_options);
    const decision = isNegativeRecommendation(recommendation.decision)
      ? 'not_recommend'
      : normalizeRecommendationDecision(
          recommendation.decision || (ration_options.length ? 'recommend' : ''),
        );
    if (isRationApp && rationOverrideEdit) {
      const notRecommend = decision === 'not_recommend';
      return {
        decision: notRecommend ? 'not_recommend' : 'recommend',
        amount: null,
        period_months: null,
        remarks: recommendation.remarks,
        found_monthly_income: null,
        ration_options: notRecommend ? [] : ration_options,
      };
    }
    return {
      decision,
      amount: isNegativeRecommendation(decision)
        ? null
        : Number(recommendation.amount),
      period_months: Number(recommendation.period_months) || null,
      remarks: recommendation.remarks,
      found_monthly_income: recommendation.found_monthly_income
        ? Number(recommendation.found_monthly_income)
        : null,
      ration_options,
    };
  };

  const saveManagerRecommendation = async () => {
    if (!id || !managerCanEditRecommendation || recSaving) return;
    setRecSaving(true);
    try {
      await axiosInstance.patch(`/aid/applications/${id}`, {
        investigation_recommendation: buildRecommendationBody(),
      });
      await load();
      toast.success('Recommendation saved');
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          'Failed to save recommendation',
      );
    } finally {
      setRecSaving(false);
    }
  };

  const forwardToMeal = async () => {
    if (!id || !managerCanEditRecommendation || recBusy) return;
    setRecBusy(true);
    try {
      await axiosInstance.post(`/aid/applications/${id}/manager-forward`, {
        recommendation: buildRecommendationBody(),
      });
      toast.success(
        healthSkipCase
          ? 'Doctor recommendation saved'
          : 'Forwarded for MEAL approval',
      );
      await load();
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          'Failed to forward for MEAL approval',
      );
    } finally {
      setRecBusy(false);
    }
  };

  const attachIdx = ENTRY_TABS_BASE.findIndex((t) => t.id === 'attachments');
  const ENTRY_TABS =
    String(app.requested_aid_type || '').toLowerCase() === 'clean_water'
      ? [
          ...ENTRY_TABS_BASE.slice(0, attachIdx + 1),
          { id: 'survey', label: 'Survey' },
          ...ENTRY_TABS_BASE.slice(attachIdx + 1),
        ]
      : ENTRY_TABS_BASE;
  const isSelf =
    !app.writer ||
    app.writer.id === app.beneficiary?.id ||
    String(app.writer_relation || '').toLowerCase() === 'self';
  const applicantPerson = isSelf ? app.beneficiary : app.writer || app.beneficiary;
  const tree = familyTree || {};
  const fromTree = FAMILY_GROUPS.flatMap((g) =>
    (tree[g.key] || []).map((row) => ({ ...row, group: g.label })),
  );
  const dependents = (kinship || []).filter((e) =>
    isSponsorshipDependent(e.notes),
  );
  const dependentIds = new Set(
    dependents.map((e) => e.to_person_id || e.to_person?.id),
  );
  const core = fromTree.filter((row) => !dependentIds.has(row.person?.id));
  const hasFamily =
    core.length > 0 ||
    dependents.length > 0 ||
    (app.writer &&
      app.writer.id !== app.beneficiary?.id &&
      String(app.writer_relation || '').toLowerCase() !== 'self');
  const attachments = app.attachments || [];
  const hasAidDetails =
    (app.requested_aid_type === 'education' && app.education_details) ||
    (app.requested_aid_type === 'health' && app.health_details) ||
    (app.requested_aid_type === 'ration' && app.ration_details) ||
    (isMarriageGiftProgram(app.requested_aid_type, app.aid_program) &&
      app.marriage_gift_details) ||
    (isFinancialAssistanceProgram(app.requested_aid_type, app.aid_program) &&
      app.financial_assistance_details) ||
    (app.requested_aid_type === 'clean_water' && app.clean_water_details);

  return (
    <>
      <Navbar />
      <div className="form-content aid-view aid-entry-view">
        <PageHeader
          title={app.application_no || `Draft #${app.id}`}
          backPath={listPath}
          onBackClick={() => navigate(listPath)}
          showAdd={false}
        />

        <div className="aid-hero">
          <div>
            <p className="aid-entry-view__eyebrow">
              {status === 'draft'
                ? 'Draft — consider to enter verification'
                : status === 'incomplete' || status === 'incomplete_docs'
                  ? 'Incomplete — complete details/docs, then consider for verification'
                  : 'Application record'}
            </p>
            <h2 style={{ margin: '0 0 6px' }}>
              {app.title || 'Aid application'}
            </h2>
            <p style={{ margin: 0, color: '#64748b' }}>
              {app.request_summary || 'No summary'}
            </p>
          </div>
          <div className="aid-entry-view__hero-actions">
            <span
              className={`aid-status-pill aid-status-pill--${aidStatusTone(
                status,
              )}`}
            >
              {formatAidStatus(status)}
            </span>
            {status !== 'rejected' && status !== 'delivered' ? (
              <button
                type="button"
                className="secondary-btn"
                onClick={() =>
                  navigate(`/dms/aid/applications/edit/${app.id}`)
                }
              >
                Edit
              </button>
            ) : null}
            {canApproveDraft &&
            (status === 'draft' ||
              status === 'incomplete' ||
              status === 'incomplete_docs') ? (
              <button
                type="button"
                className="primary-btn"
                disabled={approving}
                onClick={() => {
                  setShowApprovePanel(true);
                  setError('');
                }}
              >
                Consider
              </button>
            ) : null}
          </div>
        </div>

        {canApproveDraft &&
        (status === 'draft' ||
          status === 'incomplete' ||
          status === 'incomplete_docs') &&
        showApprovePanel ? (
          <div className="aid-panel aid-consider-panel">
            <div className="aid-consider-panel__head">
              <h3>
                {status === 'incomplete' || status === 'incomplete_docs'
                  ? 'Consider incomplete'
                  : 'Consider draft'}
              </h3>
              <div className="aid-tabs aid-tabs--compact" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={considerMode === 'assign'}
                  className={`aid-tab ${considerMode === 'assign' ? 'aid-tab--active' : ''}`}
                  onClick={() => setConsiderMode('assign')}
                >
                  Assign &amp; verify
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={considerMode === 'skip'}
                  className={`aid-tab ${considerMode === 'skip' ? 'aid-tab--active' : ''}`}
                  onClick={() => setConsiderMode('skip')}
                >
                  Skip verification
                </button>
              </div>
            </div>

            {considerMode === 'assign' ? (
              <div className="aid-assign-row aid-consider-row">
                <AidUserAssignField
                  label={
                    healthDeptCanSkipAssign
                      ? 'Investigator (optional)'
                      : 'Investigator'
                  }
                  value={assignUser}
                  onChange={setAssignUser}
                  placeholder="Search program / health…"
                  hint={
                    healthDeptCanSkipAssign
                      ? 'Leave empty to consider this Health application without starting verification.'
                      : undefined
                  }
                />
                <div className="aid-assign-actions">
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={
                      approving ||
                      (!assignUser?.id && !healthDeptCanSkipAssign)
                    }
                    onClick={approveDraft}
                  >
                    {approving
                      ? 'Considering…'
                      : assignUser?.id
                        ? 'Consider & assign'
                        : 'Consider'}
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={approving}
                    onClick={resetConsiderPanel}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="aid-assign-row aid-consider-row">
                <div className="aid-consider-forward">
                  <FormSelect
                    label="Forward to"
                    value={skipForwardTo}
                    onChange={(e) => {
                      setSkipForwardTo(e.target.value);
                      setSkipForwardUser(null);
                    }}
                    options={[
                      { value: 'manager', label: 'Manager' },
                      { value: 'ceo', label: 'CEO' },
                    ]}
                  />
                </div>
                {skipForwardTo === 'manager' ? (
                  <AidUserAssignField
                    label="Manager"
                    value={skipForwardUser}
                    onChange={setSkipForwardUser}
                    departments="program,health,meal,admin,executive_office"
                    placeholder="Search manager…"
                  />
                ) : null}
                <div className="aid-assign-actions">
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={
                      approving ||
                      (skipForwardTo === 'manager' && !skipForwardUser?.id)
                    }
                    onClick={considerSkipVerification}
                  >
                    {approving ? 'Considering…' : 'Consider & skip'}
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={approving}
                    onClick={resetConsiderPanel}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : null}

        <div className="aid-panel aid-panel--view">
          <div className="aid-tabs aid-tabs--main" role="tablist">
            {ENTRY_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activePanelTab === t.id}
                className={`aid-tab ${activePanelTab === t.id ? 'aid-tab--active' : ''}`}
                onClick={() => setPanelTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="aid-panel__body">
            {activePanelTab === 'application' && (
              <section className="aid-section aid-section--flush">
                <div className="aid-fact-grid aid-fact-grid--case">
                  <Fact label="Case source">
                    {formatAidCaseSource(app.case_source)}
                  </Fact>
                  <Fact label="Program">
                    {formatAidRequestType(app.requested_aid_type)}
                  </Fact>
                  <Fact label="SubProgram">
                    {formatAidProgramLabel(app.aid_program)}
                  </Fact>
                  <Fact label="Expected Amount">
                    {formatExpectedAmount(app)}
                  </Fact>
                  <Fact label="Status">{formatAidStatus(status)}</Fact>
                  <Fact label="Entered by">
                    {app.created_by ? formatAuditActor(app.created_by) : '—'}
                  </Fact>
                  <Fact label="Applicant">
                    {app.writer ? (
                      <Link to={`/dms/aid/people/view/${app.writer.id}`}>
                        {app.writer.full_name}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </Fact>
                  <Fact label="Applicant relation">
                    {app.writer_relation
                      ? String(app.writer_relation).replace(/_/g, ' ')
                      : '—'}
                  </Fact>
                </div>
                <AidOutcomeCallCheckbox
                  app={app}
                  disabled={!canUpdateOutcomeCall}
                  saving={outcomeCallSaving}
                  onChange={canUpdateOutcomeCall ? saveOutcomeCall : undefined}
                />

                {hasAidDetails ? (
                  <div className="aid-detail-block">
                    <h4 className="aid-detail-block__title">Program details</h4>
                    {app.requested_aid_type === 'education' &&
                      app.education_details && (
                        <AidEducationApplicationFields
                          value={app.education_details}
                          readOnly
                        />
                      )}
                    {app.requested_aid_type === 'health' &&
                      app.health_details && (
                        <AidHealthApplicationFields
                          value={app.health_details}
                          readOnly
                          prescriptionFiles={healthPrescriptionFilesFromAttachments(
                            attachments,
                          )}
                          subprogramLimit={
                            app.expected_amount != null &&
                            app.expected_amount !== ''
                              ? Number(app.expected_amount)
                              : null
                          }
                        />
                      )}
                    {app.requested_aid_type === 'ration' &&
                      app.ration_details && (
                        <AidRationApplicationFields
                          value={app.ration_details}
                          readOnly
                        />
                      )}
                    {isMarriageGiftProgram(
                      app.requested_aid_type,
                      app.aid_program,
                    ) &&
                      app.marriage_gift_details && (
                        <AidMarriageGiftApplicationFields
                          value={app.marriage_gift_details}
                          readOnly
                        />
                      )}
                    {isFinancialAssistanceProgram(
                      app.requested_aid_type,
                      app.aid_program,
                    ) &&
                      app.financial_assistance_details && (
                        <AidFinancialAssistanceFields
                          value={app.financial_assistance_details}
                          readOnly
                        />
                      )}
                  </div>
                ) : null}

                <AidCollapsibleSection
                  className="aid-detail-block"
                  title="Zakat Permission Letter"
                  hint="Attached to every application"
                  actions={
                    <button
                      type="button"
                      className="aid-png-download-btn"
                      title="Print"
                      aria-label="Print"
                      onClick={() => printAidElement(zakatPrintRef.current)}
                    >
                      <FiPrinter size={18} />
                    </button>
                  }
                >
                  <div ref={zakatPrintRef}>
                    <AidZakatPermissionForm
                      value={hydratedForms.zakat}
                      applicationNo={app.application_no}
                      readOnly
                    />
                  </div>
                </AidCollapsibleSection>
                <AidCollapsibleSection
                  className="aid-detail-block"
                  title={
                    isWheelchairConsentProgram(app.aid_program) ||
                    isWheelchairConsentForm(app.consent_form)
                      ? 'Wheelchair Affidavit / Consent'
                      : 'Consent Form'
                  }
                  hint="Attached to every application"
                  actions={
                    <button
                      type="button"
                      className="aid-png-download-btn"
                      title="Print"
                      aria-label="Print"
                      onClick={() => printAidElement(consentPrintRef.current)}
                    >
                      <FiPrinter size={18} />
                    </button>
                  }
                >
                  <div ref={consentPrintRef}>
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
                </AidCollapsibleSection>
              </section>
            )}

            {activePanelTab === 'applicant' && (
              <section className="aid-section aid-section--flush">
                <AidPersonProfileCard
                  person={applicantPerson}
                  title="Applicant"
                  relation={isSelf ? 'Self' : app.writer_relation}
                  roles={{
                    applicant: true,
                    beneficiary: isSelf,
                  }}
                  attachments={attachments}
                />
              </section>
            )}

            {activePanelTab === 'beneficiary' && (
              <section className="aid-section aid-section--flush">
                <AidPersonProfileCard
                  person={app.beneficiary}
                  title="Beneficiary"
                  roles={{
                    beneficiary: true,
                    applicant:
                      !app.writer ||
                      app.writer.id === app.beneficiary?.id ||
                      String(app.writer_relation || '').toLowerCase() ===
                        'self',
                  }}
                />
              </section>
            )}

            {activePanelTab === 'family' && (
              <section className="aid-section aid-section--flush">
                <div style={{ marginBottom: 16 }}>
                  <AidFamilyTreePanel
                    apiTree={familyTree || {}}
                    rootPerson={app.beneficiary}
                    familyHeadHint={
                      app.writer &&
                      app.writer.id !== app.beneficiary?.id &&
                      String(app.writer_relation || '').toLowerCase() !== 'self'
                        ? app.writer
                        : null
                    }
                    familyHeadRelation={app.writer_relation || ''}
                    showHeader={false}
                    emptyHint="No linked family tree for this beneficiary yet."
                  />
                </div>

                {hasFamily ? (
                  <>
                    {app.writer &&
                    app.writer.id !== app.beneficiary?.id &&
                    String(app.writer_relation || '').toLowerCase() !==
                      'self' ? (
                      <div
                        className="aid-family-block"
                        style={{ marginBottom: 14 }}
                      >
                        <h4 className="aid-family-block__title">Applicant</h4>
                        <AidPersonProfileCard
                          person={app.writer}
                          title="Applicant"
                          relation={app.writer_relation}
                          roles={{ applicant: true }}
                        />
                      </div>
                    ) : null}

                    <div className="aid-family-groups">
                      {FAMILY_GROUPS.map((g) => {
                        const rows = core.filter((r) => r.group === g.label);
                        if (!rows.length) return null;
                        return (
                          <div key={g.key} className="aid-family-block">
                            <h4 className="aid-family-block__title">
                              {g.label}
                            </h4>
                            <ul className="aid-family-list">
                              {rows.map((row) => (
                                <AidFamilyMemberLine
                                  key={`fam-${row.edge_id || row.person?.id}`}
                                  person={row.person}
                                  relation={row.relation_type}
                                  notes={row.notes}
                                />
                              ))}
                            </ul>
                          </div>
                        );
                      })}

                      {dependents.length > 0 && (
                        <div className="aid-family-block">
                          <h4 className="aid-family-block__title">
                            Others under sponsorship / dependents
                          </h4>
                          <ul className="aid-family-list">
                            {dependents.map((edge) => {
                              const egoId =
                                app.beneficiary?.id ||
                                app.beneficiary_person_id;
                              const person =
                                edge.from_person_id === egoId
                                  ? edge.to_person
                                  : edge.from_person || edge.to_person;
                              return (
                                <AidFamilyMemberLine
                                  key={`dep-${edge.id}`}
                                  person={person}
                                  relation={edge.relation_type}
                                  notes={edge.notes}
                                />
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="aid-empty-note">
                    No family members linked yet.
                  </p>
                )}
              </section>
            )}

            {activePanelTab === 'survey' &&
              String(app.requested_aid_type || '').toLowerCase() ===
                'clean_water' && (
                <section className="aid-section aid-section--flush">
                  {app.clean_water_details ? (
                    <AidCleanWaterSurveyForm
                      value={app.clean_water_details}
                      applicationNo={app.application_no}
                      readOnly
                    />
                  ) : (
                    <p className="aid-empty-note">
                      No water program survey filled yet.
                    </p>
                  )}
                </section>
              )}

            {activePanelTab === 'attachments' && (
              <section className="aid-section aid-section--flush">
                {attachments.length === 0 ? (
                  <p className="aid-empty-note">No attachments on this entry.</p>
                ) : (
                  <ul className="aid-attach-list">
                    {attachments.map((a) => (
                      <li key={a.id}>
                        <a
                          href={a.file_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {a.file_name || a.original_name || 'Attachment'}
                        </a>
                        {a.context ? (
                          <span style={{ color: '#64748b', fontSize: 13 }}>
                            {' '}
                            · {String(a.context).replace(/_/g, ' ')}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {activePanelTab === 'preview' && (
              <AidApplicationPreview
                app={app}
                familyTree={familyTree}
                kinship={kinship}
                investigation={investigation}
                investigationItems={investigationItems}
                recommendation={recommendation}
                vulnerability={vulnerability}
                preparedBy={
                  app.created_by
                    ? formatAuditActor(app.created_by)
                    : undefined
                }
                canEditOutcomeCall={canUpdateOutcomeCall}
                onSaveOutcomeCall={
                  canUpdateOutcomeCall ? saveOutcomeCall : undefined
                }
                outcomeCallSaving={outcomeCallSaving}
              />
            )}

            {activePanelTab === 'verification' && (
              <section className="aid-section aid-section--flush">
                {verificationError ? (
                  <div className="error-message">{verificationError}</div>
                ) : null}
                {verificationLoading ? (
                  <p className="aid-empty-note">Loading verification…</p>
                ) : status === 'draft' ||
                  status === 'incomplete' ||
                  status === 'incomplete_docs' ? (
                  <p className="aid-empty-note">
                    Verification starts after this application is considered for
                    verification.
                  </p>
                ) : (
                  <>
                    <div className="aid-fact-grid aid-fact-grid--case" style={{ marginBottom: 12 }}>
                      <Fact label="Status">{formatAidStatus(status)}</Fact>
                      <Fact label="Assigned to">
                        {app.assigned_to
                          ? [
                              app.assigned_to.first_name,
                              app.assigned_to.last_name,
                            ]
                              .filter(Boolean)
                              .join(' ') ||
                            app.assigned_to.email ||
                            '—'
                          : '—'}
                      </Fact>
                      <Fact label="Verified at">
                        {app.verified_at
                          ? new Date(app.verified_at).toLocaleString()
                          : '—'}
                      </Fact>
                      <Fact label="Recommendation">
                        {normalizeRationOptions(
                          recommendation.ration_options,
                        ).length > 0
                          ? normalizeRationOptions(
                              recommendation.ration_options,
                            )
                              .map(
                                (v) =>
                                  AID_RATION_REC_OPTIONS.find(
                                    (o) => o.value === v,
                                  )?.label || v,
                              )
                              .join(', ')
                          : recommendation.decision
                            ? formatRecommendationDecision(
                                recommendation.decision,
                              )
                            : '—'}
                      </Fact>
                    </div>
                    {app.verification_notes ? (
                      <p className="aid-section-hint" style={{ marginTop: 0 }}>
                        Notes: {app.verification_notes}
                      </p>
                    ) : null}
                    {isCeoRejected ? (
                      <p
                        className="aid-section-hint"
                        style={{
                          marginTop: 0,
                          color: '#dc2626',
                          fontWeight: 600,
                        }}
                      >
                        Application not approved by CEO — recommendation is locked and cannot be edited.
                        {app.ceo_rejection_reason
                          ? ` (Reason: ${app.ceo_rejection_reason})`
                          : ''}
                      </p>
                    ) : managerCanEditRecommendation ? (
                      <p className="aid-section-hint" style={{ marginTop: 0 }}>
                        {healthSkipCase
                          ? 'Doctor: fill the Recommendation form. Recommend closes the case as Successful; Not recommend closes it as Not Approved. CEO approval is not required.'
                          : 'Program manager: you can edit the Recommendation and submit for MEAL approval.'}
                        {' '}
                        <Link
                          to={`/dms/aid/applications/view/${id}`}
                          style={{ fontWeight: 600 }}
                        >
                          Open full Field Process view
                        </Link>
                      </p>
                    ) : null}
                    <AidInvestigationPanel
                      items={investigationItems}
                      value={investigation}
                      onChange={setInvestigation}
                      disabled
                      showRecommendation={
                        managerCanEditRecommendation ||
                        !!recommendation?.decision ||
                        !!String(recommendation?.remarks || '').trim() ||
                        normalizeRationOptions(recommendation?.ration_options)
                          .length > 0
                      }
                      showVulnerability
                      recommendationDisabled={isCeoRejected}
                      recommendationEditable={managerCanEditRecommendation}
                      aidType={app.requested_aid_type}
                      rationPackageMode={
                        rationOverrideEdit ||
                        (String(app.requested_aid_type || '').toLowerCase() ===
                          'ration' &&
                          normalizeRationOptions(recommendation.ration_options)
                            .length > 0)
                      }
                      remarksLabel={
                        healthSkipCase && managerCanEditRecommendation
                          ? 'Doctor remarks'
                          : managerCanEditRecommendation
                            ? 'Manager remarks'
                            : 'Investigator remarks'
                      }
                      activeTab="field_process"
                      vulnerability={vulnerability}
                      recommendation={recommendation}
                      onRecommendationChange={
                        managerCanEditRecommendation
                          ? setRecommendation
                          : undefined
                      }
                      includeChecklistGaps={false}
                      onSaveProgress={
                        managerCanEditRecommendation
                          ? saveManagerRecommendation
                          : undefined
                      }
                      saveProgressBusy={recSaving}
                      saveProgressDisabled={recBusy || recSaving}
                      submitLabel={
                        healthSkipCase
                          ? 'Close case'
                          : 'Submit for MEAL Approval'
                      }
                      submitDisabled={
                        recBusy ||
                        recSaving ||
                        !recommendationComplete
                      }
                      onSubmitReport={
                        managerCanEditRecommendation
                          ? forwardToMeal
                          : undefined
                      }
                    />
                  </>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default AidEntryApplicationView;
