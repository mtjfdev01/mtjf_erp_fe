import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FiEye, FiEdit2, FiTrash2, FiCheck, FiX } from 'react-icons/fi';
import ActionMenu from '../../../../common/ActionMenu';
import ConfirmationModal from '../../../../common/ConfirmationModal';
import Pagination from '../../../../common/Pagination';
import axiosInstance from '../../../../../utils/axios';
import Navbar from '../../../../Navbar';
import PageHeader from '../../../../common/PageHeader';
import {
  SearchFilter,
  DropdownFilter,
  CollapsibleFilters,
  SearchButton,
  ClearButton,
} from '../../../../common/filters';
import useFiltersPanel from '../../../../../hooks/useFiltersPanel';
import { useAuth } from '../../../../../context/AuthContext';
import { hasPermission } from '../../../../../utils/permissions';
import { FUNDRAISER_STATUS_OPTIONS, formatAmount, formatDate } from '../../constants';

const CrowdfundingFundraisersList = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const campaignId = searchParams.get('campaign_id') || '';
  const { permissions } = useAuth();
  const { filtersOpen, toggleFilters } = useFiltersPanel();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [tempFilters, setTempFilters] = useState({
    search: '',
    status: '',
    campaign_id: campaignId,
  });
  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    status: '',
    campaign_id: campaignId,
  });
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
        sortField: 'created_at',
        sortOrder: 'DESC',
      };
      if (appliedFilters.search) params.search = appliedFilters.search;
      if (appliedFilters.status) params.status = appliedFilters.status;
      if (appliedFilters.campaign_id) params.campaign_id = appliedFilters.campaign_id;
      const response = await axiosInstance.get('/dms/crowd-funding/fundraisers', { params });
      const list = Array.isArray(response.data?.data) ? response.data.data : [];
      setRows(list);
      setTotalPages(response.data?.pagination?.totalPages || 1);
      setTotalItems(response.data?.pagination?.total || list.length);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch fundraisers');
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canList) fetchRows();
  }, [currentPage, pageSize, appliedFilters, refreshNonce, canList]);

  const approve = async (row) => {
    try {
      await axiosInstance.post(`/dms/crowd-funding/fundraisers/${row.id}/approve`);
      setRefreshNonce((n) => n + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Approve failed');
    }
  };

  const reject = async (row) => {
    const reason = window.prompt('Rejection reason (optional):') || undefined;
    try {
      await axiosInstance.post(`/dms/crowd-funding/fundraisers/${row.id}/reject`, { reason });
      setRefreshNonce((n) => n + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Reject failed');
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
          <PageHeader title="Fundraisers" />
          <div className="status-message status-message--error">No permission.</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="list-content">
        <PageHeader
          title="P2P Fundraisers"
          showAdd={canCreate}
          addPath={
            campaignId
              ? `/dms/crowd-funding/fundraisers/add?campaign_id=${campaignId}`
              : '/dms/crowd-funding/fundraisers/add'
          }
          addTitle="Add Fundraiser"
          showFilterToggle
          filtersOpen={filtersOpen}
          onFilterToggle={toggleFilters}
          onRefresh={() => setRefreshNonce((n) => n + 1)}
          refreshing={loading}
          showBackButton={!!campaignId}
          onBackClick={() => navigate(`/dms/crowd-funding/view/${campaignId}`)}
        />

        <CollapsibleFilters open={filtersOpen}>
          <SearchFilter
            filterKey="search"
            label="Search"
            placeholder="Name, email, share code"
            filters={tempFilters}
            onFilterChange={(key, value) =>
              setTempFilters((p) => ({ ...p, [key]: value }))
            }
          />
          <DropdownFilter
            filterKey="status"
            label="Status"
            data={[{ value: '', label: 'All' }, ...FUNDRAISER_STATUS_OPTIONS]}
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
                const empty = { search: '', status: '', campaign_id: campaignId };
                setTempFilters(empty);
                setAppliedFilters(empty);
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
                  <th>Name</th>
                  <th>Campaign</th>
                  <th>Share code</th>
                  <th>Status</th>
                  <th>Raised</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">No fundraisers found</td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id}>
                      <td>{row.display_name}</td>
                      <td>{row.campaign?.title || row.campaign_id}</td>
                      <td><code>{row.share_code}</code></td>
                      <td>{row.status}</td>
                      <td>{formatAmount(row.raised_amount)}</td>
                      <td>{formatDate(row.created_at)}</td>
                      <td>
                        <ActionMenu
                          actions={[
                            {
                              label: 'View',
                              icon: <FiEye />,
                              onClick: () =>
                                navigate(`/dms/crowd-funding/fundraisers/view/${row.id}`),
                            },
                            canUpdate && {
                              label: 'Edit',
                              icon: <FiEdit2 />,
                              onClick: () =>
                                navigate(`/dms/crowd-funding/fundraisers/edit/${row.id}`),
                            },
                            canUpdate &&
                              row.status === 'pending' && {
                                label: 'Approve',
                                icon: <FiCheck />,
                                onClick: () => approve(row),
                              },
                            canUpdate &&
                              row.status === 'pending' && {
                                label: 'Reject',
                                icon: <FiX />,
                                onClick: () => reject(row),
                                danger: true,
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
        />
      </div>

      <ConfirmationModal
        isOpen={!!deleteTarget}
        text={`Archive "${deleteTarget?.display_name || ''}"?`}
        delete
        onConfirm={async () => {
          try {
            await axiosInstance.delete(
              `/dms/crowd-funding/fundraisers/${deleteTarget.id}`,
            );
            setDeleteTarget(null);
            setRefreshNonce((n) => n + 1);
          } catch (err) {
            setError(err.response?.data?.message || 'Archive failed');
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
};

export default CrowdfundingFundraisersList;
