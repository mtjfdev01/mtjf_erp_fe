import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiCheckCircle, FiEdit2, FiEye } from 'react-icons/fi';
import axiosInstance from '../../../../../../utils/axios';
import { useAuth } from '../../../../../../context/AuthContext';
import {
  canViewModule,
  getAidScopedProgram,
  hasAidPermission,
  withAidProgramApiFilter,
  filterAidProgramOptionsForUser,
} from '../../../../../../utils/permissions';
import Navbar from '../../../../../Navbar';
import PageHeader from '../../../../../common/PageHeader';
import Pagination from '../../../../../common/Pagination';
import FormInput from '../../../../../common/FormInput';
import FormSelect from '../../../../../common/FormSelect';
import AidUserAssignField from '../../../shared/AidUserAssignField';
import {
  AID_REQUEST_TYPES_FOR_FILTER,
  formatAidProgramLabel,
  formatAidRequestType,
  formatRelativeAidTime,
  formatAidStatus,
  aidStatusTone,
} from '../../../aidConstants';
import '../../../aid.css';
import useOfflineDataRefresh from '../../../../../../hooks/useOfflineDataRefresh';
import { dispatchListDataChanged } from '../../../../../../hooks/useListAutoRefresh';

const emptyFilters = {
  search: '',
  requested_aid_type: '',
  district: '',
};

/** Fixed CEO assignee — never shown in the consider UI. */
const CEO_USER_ID = 43;

/**
 * Drafts board — applications saved as draft.
 * Approve requires assigning a Program or Health department user.
 */
const AidDraftsList = () => {
  const navigate = useNavigate();
  const { permissions, user } = useAuth();
  const scopedProgram = getAidScopedProgram(user, permissions);

  const isStaffElevated =
    !!permissions?.super_admin ||
    !!permissions?.program_manager ||
    !!permissions?.fund_raising_manager;

  const canList =
    canViewModule(permissions, 'program', 'aid_drafts') ||
    hasAidPermission(permissions, 'aid_drafts', 'list_view') ||
    isStaffElevated;

  const canCreate =
    hasAidPermission(permissions, 'aid_drafts', 'create') ||
    hasAidPermission(permissions, 'aid_applications', 'create') ||
    isStaffElevated;

  const canApprove =
    hasAidPermission(permissions, 'aid_drafts', 'approve_draft') ||
    hasAidPermission(permissions, 'aid_applications', 'approve_draft') ||
    isStaffElevated;

  const [rows, setRows] = useState([]);
  const [approvingId, setApprovingId] = useState(null);
  const [approveRowId, setApproveRowId] = useState(null);
  const [assignUser, setAssignUser] = useState(null);
  const [skipForwardUser, setSkipForwardUser] = useState(null);
  const [skipForwardTo, setSkipForwardTo] = useState('manager');
  const [considerMode, setConsiderMode] = useState('assign');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [sortField, setSortField] = useState('updated_at');
  const [sortOrder, setSortOrder] = useState('DESC');
  const [tempFilters, setTempFilters] = useState({ ...emptyFilters });
  const [appliedFilters, setAppliedFilters] = useState({ ...emptyFilters });
  const [districts, setDistricts] = useState([]);

  const handleSortChange = (field, order) => {
    setSortField(field);
    setSortOrder(order);
    setCurrentPage(1);
  };

  const sortOptions = [
    { value: 'updated_at', label: 'Updated' },
    { value: 'created_at', label: 'Created' },
    { value: 'application_no', label: 'Application Number' },
    { value: 'id', label: 'ID' },
  ];

  const applyFilters = (next) => {
    setTempFilters(next);
    setAppliedFilters(next);
    setCurrentPage(1);
  };

  const fetchRows = async () => {
    if (!canList) {
      setError('You do not have permission to view drafts.');
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await axiosInstance.get('/aid/applications', {
        params: withAidProgramApiFilter(
          {
            queue: 'drafts',
            search: appliedFilters.search || undefined,
            requested_aid_type: appliedFilters.requested_aid_type || undefined,
            district: appliedFilters.district || undefined,
            page: currentPage,
            pageSize,
            sortField,
            sortOrder,
          },
          user,
          permissions,
        ),
      });
      setRows(res.data?.data || []);
      setTotalItems(res.data?.total || 0);
      setTotalPages(res.data?.totalPages || 1);
      setDistricts(res.data?.filter_options?.districts || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load drafts');
    } finally {
      setLoading(false);
    }
  };

  const openApprove = (rowId) => {
    setApproveRowId(rowId);
    setAssignUser(null);
    setSkipForwardUser(null);
    setSkipForwardTo('manager');
    setConsiderMode('assign');
    setError('');
  };

  const cancelApprove = () => {
    setApproveRowId(null);
    setAssignUser(null);
    setSkipForwardUser(null);
    setSkipForwardTo('manager');
    setConsiderMode('assign');
  };

  const confirmApprove = async () => {
    if (!canApprove || !approveRowId) return;
    if (!assignUser?.id && !healthDeptCanSkipAssign) {
      setError('Select a program or health user to assign before approving.');
      return;
    }
    try {
      setApprovingId(approveRowId);
      setError('');
      await axiosInstance.post(
        `/aid/applications/${approveRowId}/approve-draft`,
        assignUser?.id
          ? { assigned_to_user_id: Number(assignUser.id) }
          : {},
      );
      cancelApprove();
      dispatchListDataChanged('aid');
      await fetchRows();
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to approve draft application',
      );
    } finally {
      setApprovingId(null);
    }
  };

  const confirmSkipVerification = async () => {
    if (!canApprove || !approveRowId) return;
    const assigneeId =
      skipForwardTo === 'ceo' ? CEO_USER_ID : Number(skipForwardUser?.id);
    if (!assigneeId) {
      setError('Select the manager to forward this case to.');
      return;
    }
    try {
      setApprovingId(approveRowId);
      setError('');
      await axiosInstance.post(
        `/aid/applications/${approveRowId}/consider-skip-verification`,
        {
          assigned_to_user_id: assigneeId,
          forward_to: skipForwardTo,
        },
      );
      cancelApprove();
      dispatchListDataChanged('aid');
      await fetchRows();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to consider with skip verification',
      );
    } finally {
      setApprovingId(null);
    }
  };

  useEffect(() => {
    fetchRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, pageSize, sortField, sortOrder, appliedFilters]);

  useOfflineDataRefresh(() => fetchRows(), [appliedFilters, currentPage], ['aid']);

  const programOptions = scopedProgram
    ? AID_REQUEST_TYPES_FOR_FILTER.filter(
        (t) => t.value === scopedProgram,
      ).map((t) => ({
        value: t.value,
        label: t.label,
      }))
    : [
        { value: '', label: 'All programs' },
        ...filterAidProgramOptionsForUser(
          AID_REQUEST_TYPES_FOR_FILTER,
          user,
          permissions,
        ).map((t) => ({
          value: t.value,
          label: t.label,
        })),
      ];
  const districtOptions = [
    { value: '', label: 'All districts' },
    ...districts.map((d) => ({ value: d, label: d })),
  ];

  useEffect(() => {
    if (!scopedProgram) return;
    setTempFilters((p) =>
      p.requested_aid_type === scopedProgram
        ? p
        : { ...p, requested_aid_type: scopedProgram },
    );
    setAppliedFilters((p) =>
      p.requested_aid_type === scopedProgram
        ? p
        : { ...p, requested_aid_type: scopedProgram },
    );
  }, [scopedProgram]);

  const approveRow = rows.find((r) => r.id === approveRowId);
  const healthDeptCanSkipAssign =
    String(user?.department || '').toLowerCase() === 'health' &&
    String(approveRow?.requested_aid_type || '').toLowerCase() === 'health';

  return (
    <>
      <Navbar />
      <div className="list-wrapper aid-list aid-entry-list">
        <PageHeader
          title="Data Entry"
          backPath="/dms"
          showAdd={!!canCreate}
          addPath="/dms/aid/applications/add"
          addTitle="New application"
          onRefresh={fetchRows}
        />
        <div className="list-content">
          {error && <div className="error-message">{error}</div>}

          <p className="aid-section-hint" style={{ marginBottom: 12 }}>
            New applications are saved as drafts. Use Consider to assign for
            verification, or skip verification and forward to Approvals.
            {String(user?.department || '').toLowerCase() === 'health'
              ? ' Health applications can also be considered without assigning anyone; verification is not started in that case.'
              : ''}
          </p>

          {approveRowId && canApprove ? (
            <div className="aid-panel aid-consider-panel">
              <div className="aid-consider-panel__head">
                <h3>
                  Consider draft
                  {approveRow?.application_no
                    ? ` — ${approveRow.application_no}`
                    : ''}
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
                        approvingId === approveRowId ||
                        (!assignUser?.id && !healthDeptCanSkipAssign)
                      }
                      onClick={confirmApprove}
                    >
                      {approvingId === approveRowId
                        ? 'Considering…'
                        : assignUser?.id
                          ? 'Consider & assign'
                          : 'Consider'}
                    </button>
                    <button
                      type="button"
                      className="secondary-btn"
                      disabled={!!approvingId}
                      onClick={cancelApprove}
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
                        approvingId === approveRowId ||
                        (skipForwardTo === 'manager' && !skipForwardUser?.id)
                      }
                      onClick={confirmSkipVerification}
                    >
                      {approvingId === approveRowId
                        ? 'Considering…'
                        : 'Consider & skip'}
                    </button>
                    <button
                      type="button"
                      className="secondary-btn"
                      disabled={!!approvingId}
                      onClick={cancelApprove}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          <div className="aid-entry-filters">
            <div className="aid-entry-filters__field aid-entry-filters__field--search">
              <FormInput
                label="Search"
                value={tempFilters.search}
                onChange={(e) =>
                  setTempFilters((p) => ({ ...p, search: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    applyFilters({ ...tempFilters });
                  }
                }}
                placeholder="Application no., CNIC or family head name"
              />
            </div>
            <div className="aid-entry-filters__field">
              <FormSelect
                label="Program"
                value={tempFilters.requested_aid_type}
                onChange={(e) =>
                  setTempFilters((p) => ({
                    ...p,
                    requested_aid_type: e.target.value,
                  }))
                }
                options={programOptions}
                disabled={!!scopedProgram}
              />
            </div>
            <div className="aid-entry-filters__field">
              <FormSelect
                label="District"
                value={tempFilters.district}
                onChange={(e) =>
                  setTempFilters((p) => ({ ...p, district: e.target.value }))
                }
                options={districtOptions}
              />
            </div>
            <div className="aid-entry-filters__actions">
              <button
                type="button"
                className="primary-btn"
                onClick={() => applyFilters({ ...tempFilters })}
              >
                Search
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => applyFilters({ ...emptyFilters })}
              >
                Clear
              </button>
            </div>
          </div>

          <div className="table-container aid-entry-table-wrap">
            <table className="data-table aid-entry-table">
              <thead>
                <tr>
                  <th>Application</th>
                  <th>Family head</th>
                  <th>Program</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Updated</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7}>Loading…</td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={7}>No drafts found.</td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong className="aid-entry-table__app-no">
                          {row.application_no || `Draft #${row.id}`}
                        </strong>
                      </td>
                      <td>
                        <div className="aid-entry-table__head-name">
                          {row.family_head_name ||
                            row.beneficiary?.full_name ||
                            '—'}
                        </div>
                        <div className="aid-entry-table__head-cnic">
                          {row.family_head_cnic ||
                            row.beneficiary?.cnic ||
                            '—'}
                        </div>
                      </td>
                      <td>
                        <div>
                          {formatAidRequestType(row.requested_aid_type)}
                        </div>
                        {row.aid_program ? (
                          <div style={{ fontSize: 12, color: '#64748b' }}>
                            {formatAidProgramLabel(row.aid_program)}
                          </div>
                        ) : null}
                      </td>
                      <td>{row.location || '—'}</td>
                      <td>
                        <span
                          className={`aid-status-pill aid-status-pill--${aidStatusTone(
                            row.status || 'draft',
                          )}`}
                        >
                          {formatAidStatus(row.status || 'draft')}
                        </span>
                      </td>
                      <td>{formatRelativeAidTime(row.updated_at)}</td>
                      <td>
                        <div className="aid-icon-actions">
                          <button
                            type="button"
                            className="aid-icon-btn aid-icon-btn--view"
                            title="Open"
                            aria-label="Open"
                            onClick={() =>
                              navigate(
                                `/dms/aid/applications/drafts/view/${row.id}`,
                              )
                            }
                          >
                            <FiEye />
                          </button>
                          <button
                            type="button"
                            className="aid-icon-btn aid-icon-btn--edit"
                            title="Edit"
                            aria-label="Edit"
                            onClick={() =>
                              navigate(`/dms/aid/applications/edit/${row.id}`)
                            }
                          >
                            <FiEdit2 />
                          </button>
                          {canApprove ? (
                            <button
                              type="button"
                              className="aid-icon-btn aid-icon-btn--approve"
                              title="Consider"
                              aria-label="Consider"
                              disabled={!!approvingId}
                              onClick={() => openApprove(row.id)}
                            >
                              <FiCheckCircle />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalItems > 0 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(n) => {
                setPageSize(n);
                setCurrentPage(1);
              }}
              onSortChange={handleSortChange}
              sortField={sortField}
              sortOrder={sortOrder}
              sortOptions={sortOptions}
            />
          )}
        </div>
      </div>
    </>
  );
};

export default AidDraftsList;
