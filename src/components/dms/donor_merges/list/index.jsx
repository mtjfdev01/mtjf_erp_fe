import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiEye, FiGitMerge, FiSearch } from 'react-icons/fi';
import axiosInstance from '../../../../utils/axios';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';
import Pagination from '../../../common/Pagination';
import {
  SearchFilter,
  DropdownFilter,
  CollapsibleFilters,
  SearchButton,
  ClearButton,
} from '../../../common/filters';
import useFiltersPanel from '../../../../hooks/useFiltersPanel';
import { useAuth } from '../../../../context/AuthContext';
import { hasPermission, isSuperAdmin } from '../../../../utils/permissions';
import '../donorMerges.css';

const MATCH_OPTIONS = [
  { value: 'phone,email,cnic', label: 'Phone + Email + CNIC' },
  { value: 'phone', label: 'Phone only' },
  { value: 'email', label: 'Email only' },
  { value: 'cnic', label: 'CNIC only' },
  { value: 'phone,email,cnic,name', label: 'Phone + Email + CNIC + Name' },
];

const DonorMergesList = () => {
  const navigate = useNavigate();
  const { permissions, user } = useAuth();
  const { filtersOpen, toggleFilters } = useFiltersPanel();
  const [tab, setTab] = useState('duplicates'); // duplicates | history
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [tempFilters, setTempFilters] = useState({
    search: '',
    match_by: 'phone,email,cnic',
    status: 'completed',
  });
  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    match_by: 'phone,email,cnic',
    status: 'completed',
  });

  const isFrAdmin = useMemo(() => {
    const role = String(user?.role || '').toLowerCase();
    return (
      isSuperAdmin(permissions) ||
      role === 'super_admin' ||
      permissions?.fund_raising_manager === true ||
      role === 'fund_raising_manager'
    );
  }, [permissions, user]);

  const canList = useMemo(() => {
    if (!permissions && !user) return null;
    return (
      isFrAdmin ||
      hasPermission(permissions, 'fund_raising', 'donor_merges', 'list_view') ||
      hasPermission(permissions, 'fund_raising', 'donor_merges', 'view') ||
      hasPermission(permissions, 'fund_raising', 'online_donors', 'update') ||
      hasPermission(permissions, 'fund_raising', 'offline_donors', 'update') ||
      hasPermission(permissions, 'fund_raising', 'donors', 'update')
    );
  }, [permissions, user, isFrAdmin]);

  const canMerge = useMemo(
    () =>
      isFrAdmin ||
      hasPermission(permissions, 'fund_raising', 'donor_merges', 'create') ||
      hasPermission(permissions, 'fund_raising', 'online_donors', 'update') ||
      hasPermission(permissions, 'fund_raising', 'offline_donors', 'update'),
    [permissions, isFrAdmin],
  );

  const fetchRows = async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'duplicates') {
        const response = await axiosInstance.post(
          '/donor-merges/duplicates/search',
          {
            match_by: appliedFilters.match_by,
            page: currentPage,
            pageSize,
          },
        );
        if (response.data?.success) {
          setRows(response.data.data || []);
          setTotalItems(response.data.pagination?.totalItems || 0);
          setTotalPages(response.data.pagination?.totalPages || 1);
        } else {
          setError(response.data?.message || 'Failed to find duplicates');
        }
      } else {
        const response = await axiosInstance.post('/donor-merges/search', {
          pagination: {
            page: currentPage,
            pageSize,
            sortField: 'merged_at',
            sortOrder: 'DESC',
          },
          filters: {
            search: appliedFilters.search || undefined,
            status: appliedFilters.status || undefined,
          },
        });
        if (response.data?.success) {
          setRows(response.data.data || []);
          setTotalItems(response.data.pagination?.totalItems || 0);
          setTotalPages(response.data.pagination?.totalPages || 1);
        } else {
          setError(response.data?.message || 'Failed to load merge history');
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (tab === 'duplicates'
            ? 'Failed to find duplicates'
            : 'Failed to load merge history'),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canList) fetchRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canList, tab, currentPage, pageSize, appliedFilters]);

  const formatMoney = (n) =>
    `PKR ${Number(n || 0).toLocaleString('en-PK', {
      maximumFractionDigits: 0,
    })}`;

  if (canList === null || (loading && rows.length === 0 && !error)) {
    return (
      <>
        <Navbar />
        <div className="list-wrapper">
          <div className="loading-container">
            <div className="loading-spinner" />
            <p>Loading…</p>
          </div>
        </div>
      </>
    );
  }

  if (canList === false) {
    return (
      <>
        <Navbar />
        <div className="list-wrapper">
          <PageHeader title="Donor Merge" showBackButton={false} />
          <div className="error-message">
            You do not have permission to view donor merges.
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="list-wrapper">
        <PageHeader
          title="Donor Merge"
          showBackButton={false}
          showAdd={false}
          onRefresh={fetchRows}
          showFiltersButton
          filtersOpen={filtersOpen}
          onToggleFilters={toggleFilters}
        />
        <div className="list-content">
          {error && <div className="error-message">{error}</div>}

          <div className="dm-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              className={`dm-tab${tab === 'duplicates' ? ' dm-tab--active' : ''}`}
              onClick={() => {
                setTab('duplicates');
                setCurrentPage(1);
              }}
            >
              <FiSearch size={14} /> Find duplicates
            </button>
            <button
              type="button"
              role="tab"
              className={`dm-tab${tab === 'history' ? ' dm-tab--active' : ''}`}
              onClick={() => {
                setTab('history');
                setCurrentPage(1);
              }}
            >
              <FiGitMerge size={14} /> Completed merges
            </button>
          </div>

          <CollapsibleFilters open={filtersOpen}>
            <div className="filters-section">
              {tab === 'duplicates' ? (
                <DropdownFilter
                  filterKey="match_by"
                  label="Match by"
                  data={MATCH_OPTIONS}
                  filters={tempFilters}
                  onFilterChange={(k, v) =>
                    setTempFilters((p) => ({ ...p, [k]: v }))
                  }
                  placeholder="Match criteria"
                  showClearButton={false}
                />
              ) : (
                <>
                  <SearchFilter
                    filterKey="search"
                    label="Search"
                    filters={tempFilters}
                    onFilterChange={(k, v) =>
                      setTempFilters((p) => ({ ...p, [k]: v }))
                    }
                    placeholder="Donor name or ID…"
                  />
                  <DropdownFilter
                    filterKey="status"
                    label="Status"
                    data={[
                      { value: 'completed', label: 'Completed' },
                      { value: 'unmerged', label: 'Unmerged' },
                    ]}
                    filters={tempFilters}
                    onFilterChange={(k, v) =>
                      setTempFilters((p) => ({ ...p, [k]: v }))
                    }
                    placeholder="All"
                  />
                </>
              )}
              <div className="filters-actions">
                <SearchButton
                  onClick={() => {
                    setCurrentPage(1);
                    setAppliedFilters({ ...tempFilters });
                  }}
                />
                <ClearButton
                  onClick={() => {
                    const empty = {
                      search: '',
                      match_by: 'phone,email,cnic',
                      status: 'completed',
                    };
                    setTempFilters(empty);
                    setAppliedFilters(empty);
                    setCurrentPage(1);
                  }}
                />
              </div>
            </div>
          </CollapsibleFilters>

          <div className="table-container">
            <table className="data-table">
              <thead>
                {tab === 'duplicates' ? (
                  <tr>
                    <th>Match</th>
                    <th>Value</th>
                    <th>Donors</th>
                    <th>Profiles</th>
                    <th style={{ width: 120 }}>Action</th>
                  </tr>
                ) : (
                  <tr>
                    <th>ID</th>
                    <th>Master</th>
                    <th>Merged (secondary)</th>
                    <th>Status</th>
                    <th>Merged at</th>
                    <th style={{ width: 100 }}>View</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6}>Loading…</td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center' }}>
                      {tab === 'duplicates'
                        ? 'No duplicate groups found'
                        : 'No merge history yet'}
                    </td>
                  </tr>
                ) : tab === 'duplicates' ? (
                  rows.map((g, idx) => (
                    <tr key={`${g.match_reason}-${g.match_value}-${idx}`}>
                      <td style={{ textTransform: 'capitalize' }}>
                        {g.match_reason}
                      </td>
                      <td>{g.match_value}</td>
                      <td>{g.donor_count}</td>
                      <td>
                        <div className="dm-donor-chips">
                          {(g.donors || []).slice(0, 4).map((d) => (
                            <span key={d.id} className="dm-chip" title={d.email}>
                              #{d.id} {d.name}
                              <em>
                                {d.donation_count || 0} gifts ·{' '}
                                {formatMoney(d.total_donated)}
                              </em>
                            </span>
                          ))}
                          {(g.donors || []).length > 4 ? (
                            <span className="dm-chip dm-chip--more">
                              +{(g.donors || []).length - 4} more
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        {canMerge && (g.donors || []).length >= 2 ? (
                          <button
                            type="button"
                            className="primary-btn"
                            style={{ padding: '6px 10px', fontSize: 13 }}
                            onClick={() => {
                              const [a, b] = g.donors;
                              navigate(
                                `/dms/donor-merges/merge?master=${a.id}&secondary=${b.id}`,
                              );
                            }}
                          >
                            <FiGitMerge style={{ marginRight: 4 }} />
                            Merge
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  rows.map((row) => (
                    <tr key={row.id}>
                      <td>{row.id}</td>
                      <td>
                        #{row.master_donor_id} {row.master_label}
                      </td>
                      <td>
                        #{row.secondary_donor_id} {row.secondary_label}
                      </td>
                      <td style={{ textTransform: 'capitalize' }}>
                        {row.status}
                      </td>
                      <td>
                        {row.merged_at
                          ? new Date(row.merged_at).toLocaleString()
                          : '—'}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="aid-icon-btn"
                          title="View merge"
                          onClick={() =>
                            navigate(`/dms/donor-merges/view/${row.id}`)
                          }
                        >
                          <FiEye />
                        </button>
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
            />
          )}
        </div>
      </div>
    </>
  );
};

export default DonorMergesList;
