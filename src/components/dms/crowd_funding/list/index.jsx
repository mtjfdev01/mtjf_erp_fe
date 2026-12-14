import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiEye, FiEdit2, FiTrash2, FiUsers } from 'react-icons/fi';
import ActionMenu from '../../../common/ActionMenu';
import ConfirmationModal from '../../../common/ConfirmationModal';
import Pagination from '../../../common/Pagination';
import axiosInstance from '../../../../utils/axios';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';
import {
  SearchFilter,
  DropdownFilter,
  CollapsibleFilters,
  SearchButton,
  ClearButton,
} from '../../../common/filters';
import useFiltersPanel from '../../../../hooks/useFiltersPanel';
import { useAuth } from '../../../../context/AuthContext';
import { hasPermission } from '../../../../utils/permissions';
import {
  CAMPAIGN_STATUS_OPTIONS,
  formatAmount,
  formatDate,
  progressPct,
} from '../constants';

const EMPTY_FILTERS = { search: '', status: '' };

const CrowdfundingCampaignsList = () => {
  const navigate = useNavigate();
  const { permissions } = useAuth();
  const { filtersOpen, toggleFilters } = useFiltersPanel();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('DESC');
  const [tempFilters, setTempFilters] = useState({ ...EMPTY_FILTERS });
  const [appliedFilters, setAppliedFilters] = useState({ ...EMPTY_FILTERS });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const canList = useMemo(() => {
    if (!permissions) return null;
    return (
      permissions.super_admin === true ||
      permissions.fund_raising_manager === true ||
      hasPermission(permissions, 'fund_raising', 'crowd_funding', 'list_view') ||
      hasPermission(permissions, 'fund_raising', 'crowd_funding', 'view')
    );
  }, [permissions]);

  const canCreate =
    permissions?.super_admin === true ||
    permissions?.fund_raising_manager === true ||
    hasPermission(permissions, 'fund_raising', 'crowd_funding', 'create');

  const canUpdate =
    permissions?.super_admin === true ||
    permissions?.fund_raising_manager === true ||
    hasPermission(permissions, 'fund_raising', 'crowd_funding', 'update');

  const canDelete =
    permissions?.super_admin === true ||
    permissions?.fund_raising_manager === true ||
    hasPermission(permissions, 'fund_raising', 'crowd_funding', 'delete');

  const fetchRows = async () => {
    try {
      setLoading(true);
      setError('');
      const params = {
        page: currentPage,
        pageSize,
        sortField: sortBy,
        sortOrder,
      };
      if (appliedFilters.search) params.search = appliedFilters.search;
      if (appliedFilters.status) params.status = appliedFilters.status;
      const response = await axiosInstance.get('/dms/crowd-funding/campaigns', { params });
      const list = Array.isArray(response.data?.data) ? response.data.data : [];
      setRows(list);
      setTotalPages(response.data?.pagination?.totalPages || 1);
      setTotalItems(response.data?.pagination?.total || list.length);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch crowdfunding campaigns');
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canList) fetchRows();
  }, [currentPage, pageSize, sortBy, sortOrder, appliedFilters, refreshNonce, canList]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await axiosInstance.delete(`/dms/crowd-funding/campaigns/${deleteTarget.id}`);
      setDeleteTarget(null);
      setRefreshNonce((n) => n + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to archive campaign');
      setDeleteTarget(null);
    }
  };

  if (canList === null) {
    return (
      <>
        <Navbar />
        <div className="list-content"><div className="loading">Loading...</div></div>
      </>
    );
  }

  if (!canList) {
    return (
      <>
        <Navbar />
        <div className="list-content">
          <PageHeader title="Crowdfunding" />
          <div className="status-message status-message--error">
            You do not have permission to view crowdfunding campaigns.
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="list-content">
        <PageHeader
          title="Crowdfunding Campaigns"
          showAdd={canCreate}
          addPath="/dms/crowd-funding/add"
          addTitle="Add Campaign"
          showFilterToggle
          filtersOpen={filtersOpen}
          onFilterToggle={toggleFilters}
          onRefresh={() => setRefreshNonce((n) => n + 1)}
          refreshing={loading}
        />

        <CollapsibleFilters open={filtersOpen}>
          <SearchFilter
            filterKey="search"
            label="Search"
            placeholder="Title, slug, beneficiary"
            filters={tempFilters}
            onFilterChange={(key, value) =>
              setTempFilters((p) => ({ ...p, [key]: value }))
            }
          />
          <DropdownFilter
            filterKey="status"
            label="Status"
            data={[{ value: '', label: 'All' }, ...CAMPAIGN_STATUS_OPTIONS]}
            filters={tempFilters}
            onFilterChange={(key, value) =>
              setTempFilters((p) => ({ ...p, [key]: value }))
            }
          />
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <SearchButton
              onClick={() => {
                setAppliedFilters({ ...tempFilters });
                setCurrentPage(1);
              }}
              text="Apply"
            />
            <ClearButton
              onClick={() => {
                setTempFilters({ ...EMPTY_FILTERS });
                setAppliedFilters({ ...EMPTY_FILTERS });
                setCurrentPage(1);
              }}
              text="Clear"
            />
          </div>
        </CollapsibleFilters>

        {error && <div className="status-message status-message--error">{error}</div>}

        <div className="table-container">
          {loading ? (
            <div className="loading">Loading...</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Beneficiary</th>
                  <th>Status</th>
                  <th>Raised</th>
                  <th>Progress</th>
                  <th>Fundraisers</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="empty-state">
                      No crowdfunding campaigns found
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{row.title}</div>
                        <div style={{ fontSize: 12, opacity: 0.7 }}>{row.slug}</div>
                      </td>
                      <td>{row.beneficiary?.full_name || '—'}</td>
                      <td>
                        <span className={`status-badge status-badge--${row.status}`}>
                          {row.status}
                        </span>
                      </td>
                      <td>{formatAmount(row.raised_amount, row.currency)}</td>
                      <td>{progressPct(row.raised_amount, row.goal_amount)}%</td>
                      <td>{row.fundraiser_count ?? 0}</td>
                      <td>{formatDate(row.created_at)}</td>
                      <td>
                        <ActionMenu
                          actions={[
                            {
                              label: 'View',
                              icon: <FiEye />,
                              onClick: () => navigate(`/dms/crowd-funding/view/${row.id}`),
                            },
                            canUpdate && {
                              label: 'Edit',
                              icon: <FiEdit2 />,
                              onClick: () => navigate(`/dms/crowd-funding/edit/${row.id}`),
                            },
                            {
                              label: 'Fundraisers',
                              icon: <FiUsers />,
                              onClick: () =>
                                navigate(`/dms/crowd-funding/fundraisers/list?campaign_id=${row.id}`),
                            },
                            canDelete && {
                              label: 'Archive',
                              icon: <FiTrash2 />,
                              onClick: () => setDeleteTarget(row),
                              danger: true,
                            },
                          ].filter(Boolean)}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
          sortField={sortBy}
          sortOrder={sortOrder}
          onSortChange={(field, order) => {
            setSortBy(field);
            setSortOrder(order);
            setCurrentPage(1);
          }}
          sortOptions={[
            { value: 'created_at', label: 'Created' },
            { value: 'title', label: 'Title' },
            { value: 'raised_amount', label: 'Raised' },
            { value: 'status', label: 'Status' },
          ]}
        />
      </div>

      <ConfirmationModal
        isOpen={!!deleteTarget}
        text={`Archive "${deleteTarget?.title || ''}"? Fundraiser pages will stop accepting new signups once the campaign is archived.`}
        delete
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
};

export default CrowdfundingCampaignsList;
