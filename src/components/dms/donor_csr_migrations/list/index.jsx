import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiEye, FiRepeat } from 'react-icons/fi';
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
import '../../donor_merges/donorMerges.css';

const DonorCsrMigrationsList = () => {
  const navigate = useNavigate();
  const { permissions, user } = useAuth();
  const { filtersOpen, toggleFilters } = useFiltersPanel();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [tempFilters, setTempFilters] = useState({
    search: '',
    status: 'completed',
  });
  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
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
      hasPermission(permissions, 'fund_raising', 'donor_csr_migrations', 'list_view') ||
      hasPermission(permissions, 'fund_raising', 'donor_csr_migrations', 'view') ||
      hasPermission(permissions, 'fund_raising', 'organizations', 'create') ||
      hasPermission(permissions, 'fund_raising', 'online_donors', 'update') ||
      hasPermission(permissions, 'fund_raising', 'offline_donors', 'update') ||
      hasPermission(permissions, 'fund_raising', 'donors', 'update')
    );
  }, [permissions, user, isFrAdmin]);

  const canConvert = useMemo(
    () =>
      isFrAdmin ||
      hasPermission(permissions, 'fund_raising', 'donor_csr_migrations', 'create') ||
      hasPermission(permissions, 'fund_raising', 'organizations', 'create') ||
      hasPermission(permissions, 'fund_raising', 'online_donors', 'update') ||
      hasPermission(permissions, 'fund_raising', 'offline_donors', 'update'),
    [permissions, isFrAdmin],
  );

  const load = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await axiosInstance.post('/donor-csr-migrations/search', {
        search: appliedFilters.search || undefined,
        status: appliedFilters.status || 'completed',
        page: currentPage,
        pageSize,
      });
      if (!res.data?.success) {
        setError(res.data?.message || 'Failed to load history');
        setRows([]);
        return;
      }
      setRows(Array.isArray(res.data.data) ? res.data.data : []);
      setTotalItems(res.data.pagination?.totalItems || 0);
      setTotalPages(res.data.pagination?.totalPages || 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load history');
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canList) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canList, currentPage, pageSize, appliedFilters]);

  if (canList === false) {
    return (
      <>
        <Navbar />
        <div className="list-content">
          <PageHeader title="Convert to CSR" showAdd={false} />
          <div className="error-message">
            You do not have permission to view CSR conversions.
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="list-content dm-merge">
        <PageHeader
          title="Convert to CSR"
          showBackButton={false}
          showAdd={canConvert}
          addTitle="Convert donor"
          onAddClick={() => navigate('/dms/donor-csr-migrations/convert')}
          showFilterToggle
          filtersOpen={filtersOpen}
          onFilterToggle={toggleFilters}
          onRefresh={load}
        />

        <CollapsibleFilters open={filtersOpen}>
          <div className="filters-row">
            <SearchFilter
              filterKey="search"
              label="Search"
              filters={tempFilters}
              onFilterChange={(k, v) =>
                setTempFilters((p) => ({ ...p, [k]: v }))
              }
              placeholder="Search donor / CSR / note…"
            />
            <DropdownFilter
              filterKey="status"
              label="Status"
              data={[
                { value: 'completed', label: 'Completed' },
                { value: 'reversed', label: 'Reversed' },
                { value: 'all', label: 'All' },
              ]}
              filters={tempFilters}
              onFilterChange={(k, v) =>
                setTempFilters((p) => ({ ...p, [k]: v }))
              }
              placeholder="Status"
            />
            <div className="filters-actions">
              <SearchButton
                onClick={() => {
                  setAppliedFilters({ ...tempFilters });
                  setCurrentPage(1);
                }}
              />
              <ClearButton
                onClick={() => {
                  const cleared = { search: '', status: 'completed' };
                  setTempFilters(cleared);
                  setAppliedFilters(cleared);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>
        </CollapsibleFilters>

        {error && <div className="error-message">{error}</div>}
        {loading ? (
          <p>Loading…</p>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Individual</th>
                  <th>CSR donor</th>
                  <th>Mode</th>
                  <th>Donations</th>
                  <th>Status</th>
                  <th>When</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={8}>No conversions yet.</td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id}>
                      <td>#{row.id}</td>
                      <td>
                        #{row.source_donor_id}{' '}
                        {row.source_donor?.name ||
                          row.source_snapshot?.name ||
                          ''}
                      </td>
                      <td>
                        #{row.csr_donor_id} {row.csr_donor?.name || ''}
                      </td>
                      <td>
                        {row.mode === 'attach_existing'
                          ? 'Attach existing'
                          : 'Create new'}
                      </td>
                      <td>{row.moved_records?.donations?.count ?? 0}</td>
                      <td>
                        <span className={`dm-status dm-status--${row.status}`}>
                          {row.status}
                        </span>
                      </td>
                      <td>
                        {row.migrated_at
                          ? new Date(row.migrated_at).toLocaleString()
                          : '—'}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="icon-btn"
                          title="View"
                          onClick={() =>
                            navigate(`/dms/donor-csr-migrations/view/${row.id}`)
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
        )}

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

        {canConvert && (
          <p className="dm-hint" style={{ marginTop: 12 }}>
            <FiRepeat /> Tip: open an individual donor profile and use{' '}
            <strong>Convert to CSR</strong>, or start from here.
          </p>
        )}
      </div>
    </>
  );
};

export default DonorCsrMigrationsList;
