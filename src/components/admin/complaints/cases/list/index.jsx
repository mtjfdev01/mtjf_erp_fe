import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiEye,
  FiMoreHorizontal,
  FiCopy,
  FiSearch,
  FiFilter,
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import Navbar from '../../../../Navbar';
import PageHeader from '../../../../common/PageHeader';
import Loader from '../../../../common/loader/Loader';
import Pagination from '../../../../common/Pagination';
import ActionMenu from '../../../../common/ActionMenu';
import CollapsibleFilters from '../../../../common/filters/CollapsibleFilters';
import SearchFilter from '../../../../common/filters/SearchFilter';
import DropdownFilter from '../../../../common/filters/DropdownFilter';
import { SecondaryButton } from '../../../../common/buttons';
import { useAuth } from '../../../../../context/AuthContext';
import useFiltersPanel from '../../../../../hooks/useFiltersPanel';
import {
  getComplaintCasePermissions,
  getComplaintPermissions,
} from '../../../../../utils/permissions';
import useComplaintCaseQuery from '../shared/useComplaintCaseQuery';
import {
  COMPLAINT_CATEGORIES,
  DEPARTMENT_OPTIONS,
  COMPLAINT_WORKFLOW_STATUSES,
  ACTIVE_WORKFLOW_STATUSES,
  getCategoryLabel,
  getStatusLabel,
  getDepartmentLabel,
  getRequestDisplayNumber,
} from '../shared/complaintCaseConfig';
import '../shared/complaintCase.css';
import './index.css';

function getRequestCategoryLabel(row) {
  if (row.request_type !== 'help') {
    return getCategoryLabel(row.complaint_category, row.complaint_category_custom);
  }

  const categoryMatch = String(row.description || '').match(
    /^\s*Category\s*:\s*(.+?)\s*$/im,
  );
  return categoryMatch?.[1]?.trim() || '—';
}

export default function ComplaintsCaseList() {
  const navigate = useNavigate();
  const { filtersOpen, toggleFilters } = useFiltersPanel();
  const { user, permissions } = useAuth();
  const casePerms = useMemo(
    () => getComplaintCasePermissions(permissions, user?.department, user?.role),
    [permissions, user?.department, user?.role],
  );
  const ticketPerms = useMemo(
    () => getComplaintPermissions(permissions, user?.department, user?.role),
    [permissions, user?.department, user?.role],
  );

  const {
    data,
    loading,
    error,
    filters,
    setFilter,
    clearFilters,
    page,
    setPage,
    pageSize,
    setPageSize,
    pagination,
    statusCounts,
    refresh,
  } = useComplaintCaseQuery({ includeHelpRequests: ticketPerms.canView });

  const requestTypeOptions = [
    ...(ticketPerms.canView ? [{ value: 'help', label: 'Get help' }] : []),
    { value: 'complaint', label: 'Make a complaint' },
  ];

  const totals = useMemo(() => {
    const complaints = Object.values(statusCounts).reduce(
      (sum, count) => sum + Number(count || 0),
      0,
    );
    const active = ACTIVE_WORKFLOW_STATUSES.reduce(
      (sum, status) => sum + (statusCounts[status] || 0),
      0,
    );
    const legacyActive =
      (statusCounts.submitted || 0) + (statusCounts.under_investigation || 0);
    const resolved = statusCounts.resolved || 0;
    const closedRejected =
      (statusCounts.closed_rejected || 0) +
      (statusCounts.dismissed || 0) +
      (statusCounts.closed || 0);
    return {
      complaints,
      active: active + legacyActive,
      resolved,
      closedRejected,
    };
  }, [statusCounts]);

  const getActionMenuItems = (row) => {
    const isHelpRequest = row.request_type === 'help';
    const referenceCode = getRequestDisplayNumber(row);
    const canCopyCode = referenceCode !== '—';
    const canView = isHelpRequest
      ? ticketPerms.canView
      : casePerms.canView || casePerms.canList;
    return [
      {
        icon: <FiEye />,
        label: isHelpRequest ? 'View request' : 'View complaint',
        color: '#45cc49',
        onClick: canView
          ? () =>
              navigate(
                isHelpRequest ? `/tickets/view/${row.id}` : `/complaints/view/${row.id}`,
              )
          : undefined,
        visible: true,
        disabled: !canView,
        title: canView ? 'View request' : 'No permission to view',
      },
      {
        icon: <FiCopy />,
        label: 'Copy code',
        color: '#2563eb',
        onClick: canCopyCode
          ? async () => {
              try {
                await navigator.clipboard.writeText(referenceCode);
                toast.success(`Copied ${referenceCode}`);
              } catch {
                toast.info(referenceCode);
              }
            }
          : undefined,
        visible: canCopyCode,
        disabled: !canCopyCode,
        title: 'Copy reference code',
      },
    ];
  };

  return (
    <>
      <Navbar />
      <div className="complaint-shell complaint-requests-list-page">
        <PageHeader
          title="Requests"
          showBackButton={false}
          showAdd={casePerms.canCreate}
          addPath="/complaints/add?request=complaint"
          addLabel="Submit Complaint"
        />
        <div className="complaints-requests-list__content">
          <div className="complaint-toolbar">
            <div className="complaints-requests-list__toolbar-top">
              <div className="complaints-requests-list__filter-actions">
                <SecondaryButton
                  type="button"
                  className="complaints-requests-list__filter-toggle"
                  onClick={toggleFilters}
                  aria-expanded={filtersOpen}
                  aria-controls="complaint-case-filters"
                >
                  <FiFilter aria-hidden="true" style={{ marginRight: 5 }} />
                  {filtersOpen ? 'Hide filters' : 'Show filters'}
                </SecondaryButton>
                <SecondaryButton onClick={clearFilters}>Clear</SecondaryButton>
                <SecondaryButton onClick={refresh}>Refresh</SecondaryButton>
              </div>
              <div className="complaint-toolbar__views">
                <SecondaryButton onClick={() => navigate('/complaints/track')}>
                  <FiSearch style={{ marginRight: 4 }} />
                  Track
                </SecondaryButton>
              </div>
            </div>
            <CollapsibleFilters
              open={filtersOpen}
              className="complaint-toolbar__collapsible"
            >
              <div className="complaint-toolbar__filters" id="complaint-case-filters">
                <SearchFilter
                  filterKey="search"
                  filters={filters}
                  onFilterChange={setFilter}
                  placeholder="Search requests or CMP code"
                />
                <DropdownFilter
                  filterKey="request_type"
                  label="Request type"
                  filters={filters}
                  onFilterChange={setFilter}
                  data={requestTypeOptions}
                  placeholder="All request types"
                />
                {filters.request_type !== 'help' && (
                  <>
                    <DropdownFilter
                      filterKey="complaint_workflow_status"
                      label="Complaint status"
                      filters={filters}
                      onFilterChange={setFilter}
                      data={[
                        { value: '', label: 'All statuses' },
                        ...COMPLAINT_WORKFLOW_STATUSES.map((status) => ({
                          value: status.value,
                          label: status.label,
                        })),
                      ]}
                    />
                    <DropdownFilter
                      filterKey="complaint_category"
                      label="Complaint category"
                      filters={filters}
                      onFilterChange={setFilter}
                      data={[{ value: '', label: 'All categories' }, ...COMPLAINT_CATEGORIES]}
                    />
                    <DropdownFilter
                      filterKey="department"
                      label="Complaint department"
                      filters={filters}
                      onFilterChange={setFilter}
                      data={[{ value: '', label: 'All departments' }, ...DEPARTMENT_OPTIONS]}
                    />
                  </>
                )}
              </div>
            </CollapsibleFilters>
          </div>
          <div className="complaint-stats">
            <div className="complaint-stat complaint-stat--total">
              <div className="complaint-stat__label">Total complaints</div>
              <div className="complaint-stat__value">{totals.complaints}</div>
            </div>
            <div className="complaint-stat complaint-stat--active">
              <div className="complaint-stat__label">Active complaints</div>
              <div className="complaint-stat__value">{totals.active}</div>
            </div>
            <div className="complaint-stat complaint-stat--resolved">
              <div className="complaint-stat__label">Resolved complaints</div>
              <div className="complaint-stat__value">{totals.resolved}</div>
            </div>
            <div className="complaint-stat complaint-stat--closed">
              <div className="complaint-stat__label">Closed / rejected complaints</div>
              <div className="complaint-stat__value">{totals.closedRejected}</div>
            </div>
          </div>

          {error && <div className="complaint-list-error" role="alert">{error}</div>}
          {loading ? (
            <Loader />
          ) : (
            <div className="complaint-case-table-wrap complaint-surface">
              <table className="complaint-case-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Subject</th>
                    <th>Request type</th>
                    <th>Category</th>
                    <th>About</th>
                    <th>Submitted</th>
                    <th>Status</th>
                    <th className="complaint-case-table__actions-col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="complaint-case-table__empty">
                        <div className="complaint-empty">
                          <strong>No requests found</strong>
                          <span>Try adjusting filters or submit a request.</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    data.map((row) => (
                      <tr
                        key={`${row.request_type}:${row.id}`}
                        className="complaint-case-table__row"
                      >
                        <td>
                          <span className="complaint-code">
                            {getRequestDisplayNumber(row)}
                          </span>
                          {row.request_type === 'complaint' && row.hide_complainer_identity && (
                            <span className="complaint-row-confidential">Confidential</span>
                          )}
                        </td>
                        <td>
                          <div className="complaint-subject">{row.title}</div>
                        </td>
                        <td>
                          <span className={`complaint-request-type complaint-request-type--${row.request_type}`}>
                            {row.request_type === 'help' ? 'Issue' : 'Complaint'}
                          </span>
                        </td>
                        <td>
                          <span className="complaint-category">{getRequestCategoryLabel(row)}</span>
                        </td>
                        <td>
                          {row.request_type === 'help'
                            ? row.department
                              ? <span className="complaint-pill">{getDepartmentLabel(row.department)}</span>
                              : '—'
                            : (row.nominated_departments || []).length
                              ? row.nominated_departments.map((dept) => (
                                <span key={dept} className="complaint-pill">
                                  {getDepartmentLabel(dept)}
                                </span>
                              ))
                              : '—'}
                        </td>
                        <td className="complaint-date">
                          {row.created_at
                            ? new Date(row.created_at).toLocaleDateString(undefined, {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '—'}
                        </td>
                        <td>
                          <span
                            className={
                              row.request_type === 'help'
                                ? `complaint-status complaint-status--ticket-${String(row.status || '')
                                    .toLowerCase()
                                    .replace(/_/g, '-')
                                    .replace(/\s+/g, '-')}`
                                : `complaint-status complaint-status--${row.complaint_workflow_status}`
                            }
                          >
                            {row.request_type === 'help'
                              ? String(row.status || '—')
                                  .replace(/_/g, ' ')
                                  .replace(/\b\w/g, (letter) => letter.toUpperCase())
                              : getStatusLabel(row.complaint_workflow_status)}
                          </span>
                        </td>
                        <td className="complaint-case-table__actions-col">
                          <ActionMenu
                            actions={getActionMenuItems(row)}
                            trigger={<FiMoreHorizontal className="complaint-more-icon" />}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            currentPage={page}
            totalPages={pagination.totalPages || 1}
            totalItems={pagination.total}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      </div>
    </>
  );
}
