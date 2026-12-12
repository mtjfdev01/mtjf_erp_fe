import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import axiosInstance from '../../../../../utils/axios';
import Navbar from '../../../../Navbar';
import PageHeader from '../../../../common/PageHeader';
import ActionMenu from '../../../../common/ActionMenu';
import ConfirmationModal from '../../../../common/ConfirmationModal';
import Pagination from '../../../../common/Pagination';
import DataImport from '../../../../common/DataImport';
import { useAuth } from '../../../../../context/AuthContext';
import { hasPermission } from '../../../../../utils/permissions';
import {
  SearchFilter,
  DropdownFilter,
  DateFilter,
  DateRangeFilter,
  CollapsibleFilters,
  TeamFilter,
  defaultTeamFilterState,
  appendTeamFilterParams,
} from '../../../../common/filters';
import { ClearButton, SearchButton } from '../../../../common/filters/index';
import FormInput from '../../../../common/FormInput';
import SearchableDropdown from '../../../../common/SearchableDropdown';
import useOfflineDataRefresh from '../../../../../hooks/useOfflineDataRefresh';
import usePersistedFilters from '../../../../../hooks/usePersistedFilters';
import useFiltersPanel from '../../../../../hooks/useFiltersPanel';

import { FiEye, FiTrash2, FiCalendar, FiBox } from 'react-icons/fi';
import OfflinePendingBadge from '../../../../common/OfflinePendingBadge';
import ActionsColumnHeader from '../../../../common/table/ActionsColumnHeader';
import ContactColumnHeader from '../../../../common/table/ContactColumnHeader';
import ContactIconsCell from '../../../../common/table/ContactIconsCell';

const EMPTY_FILTERS = {
  search: '',
  status: '',
  min_amount: '',
  max_amount: '',
  date: '',
  start_date: '',
  end_date: '',
  region_id: '',
  city_id: '',
  ...defaultTeamFilterState(),
};

const DonationBoxDonationsList = () => {
  const navigate = useNavigate();
  const { id: donationBoxId } = useParams();
  const { permissions } = useAuth();
  const [donations, setDonations] = useState([]);
  const [donationBoxInfo, setDonationBoxInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [donationToDelete, setDonationToDelete] = useState(null);
  const [regionCatalog, setRegionCatalog] = useState([]);
  const [cityCatalog, setCityCatalog] = useState([]);
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [selectedCity, setSelectedCity] = useState(null);
  const { filtersOpen, toggleFilters } = useFiltersPanel();

  const paginationKey = donationBoxId
    ? `donation-box-donations-list:${donationBoxId}:pagination`
    : 'donation-box-donations-list:pagination';
  const tempFiltersKey = donationBoxId
    ? `donation-box-donations-list:${donationBoxId}:temp`
    : 'donation-box-donations-list:temp';
  const appliedFiltersKey = donationBoxId
    ? `donation-box-donations-list:${donationBoxId}:applied`
    : 'donation-box-donations-list:applied';

  const [paginationState, setPaginationState] = usePersistedFilters(paginationKey, {
    currentPage: 1,
    pageSize: 20,
    sortField: 'collection_date',
    sortOrder: 'DESC',
  });
  const { currentPage, pageSize, sortField, sortOrder } = paginationState;
  const setCurrentPage = (v) =>
    setPaginationState((prev) => ({
      ...prev,
      currentPage: typeof v === 'function' ? v(prev.currentPage) : v,
    }));
  const setPageSize = (v) =>
    setPaginationState((prev) => ({ ...prev, pageSize: v, currentPage: 1 }));
  const setSortField = (v) =>
    setPaginationState((prev) => ({ ...prev, sortField: v, currentPage: 1 }));
  const setSortOrder = (v) =>
    setPaginationState((prev) => ({ ...prev, sortOrder: v, currentPage: 1 }));

  const [totalItems, setTotalItems] = useState(0);
  const [totalDonationAmount, setTotalDonationAmount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [listRefreshNonce, setListRefreshNonce] = useState(0);

  const [tempFilters, setTempFilters, clearTempFilters] = usePersistedFilters(
    tempFiltersKey,
    EMPTY_FILTERS,
  );
  const [appliedFilters, setAppliedFilters, clearAppliedFilters] = usePersistedFilters(
    appliedFiltersKey,
    EMPTY_FILTERS,
  );

  // Universal filter change handler - Updates temporary filters only
  const handleFilterChange = (key, value) => {
    setTempFilters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  // Handle filter changes for FormInput components
  const handleFormFilterChange = (e) => {
    const { name, value } = e.target;
    handleFilterChange(name, value);
  };

  // Apply filters - Triggered by Search button
  const handleApplyFilters = () => {
    const filtersChanged = JSON.stringify(appliedFilters) !== JSON.stringify(tempFilters);
    
    if (filtersChanged) {
      setAppliedFilters(tempFilters);
      setCurrentPage(1);
    } else {
      handleRefresh();
    }
  };

  // Clear filters - Triggered by Clear button
  const handleClearFilters = () => {
    const filtersAreEmpty =
      JSON.stringify(appliedFilters) === JSON.stringify(EMPTY_FILTERS);

    if (!filtersAreEmpty) {
      clearTempFilters();
      clearAppliedFilters();
      setSelectedRegion(null);
      setSelectedCity(null);
      setCurrentPage(1);
    }
  };

  useEffect(() => {
    const loadGeoCatalogs = async () => {
      try {
        const [regionsRes, citiesRes] = await Promise.all([
          axiosInstance.get('/regions', { params: { country_id: 1 } }),
          axiosInstance.get('/cities', { params: { country_id: 1 } }),
        ]);
        if (regionsRes.data?.success) {
          setRegionCatalog(regionsRes.data.data || []);
        }
        if (citiesRes.data?.success) {
          setCityCatalog(citiesRes.data.data || []);
        }
      } catch (err) {
        console.error('Error loading geographic catalogs:', err);
      }
    };
    loadGeoCatalogs();
  }, []);

  useEffect(() => {
    if (!selectedRegion && tempFilters.region_id && regionCatalog.length) {
      const match = regionCatalog.find(
        (r) => String(r.id) === String(tempFilters.region_id),
      );
      if (match) setSelectedRegion(match);
    }
    if (!selectedCity && tempFilters.city_id && cityCatalog.length) {
      const match = cityCatalog.find(
        (c) => String(c.id) === String(tempFilters.city_id),
      );
      if (match) setSelectedCity(match);
    }
  }, [
    regionCatalog,
    cityCatalog,
    tempFilters.region_id,
    tempFilters.city_id,
    selectedRegion,
    selectedCity,
  ]);

  const filterByName = (rows, term) => {
    const q = String(term || '').trim().toLowerCase();
    if (!q) return rows.slice(0, 30);
    return rows
      .filter((row) => String(row.name || '').toLowerCase().includes(q))
      .slice(0, 30);
  };

  const searchRegions = async (term) => filterByName(regionCatalog, term);
  const searchCities = async (term) => filterByName(cityCatalog, term);

  const handleRegionSelect = (region) => {
    setSelectedRegion(region);
    setTempFilters((prev) => ({
      ...prev,
      region_id: region?.id ? String(region.id) : '',
    }));
  };

  const handleRegionClear = () => {
    setSelectedRegion(null);
    setTempFilters((prev) => ({ ...prev, region_id: '' }));
  };

  const handleCitySelect = (city) => {
    setSelectedCity(city);
    setTempFilters((prev) => ({
      ...prev,
      city_id: city?.id ? String(city.id) : '',
    }));
  };

  const handleCityClear = () => {
    setSelectedCity(null);
    setTempFilters((prev) => ({ ...prev, city_id: '' }));
  };

  // Fetch donation box info if ID is present
  useEffect(() => {
    if (donationBoxId) {
      fetchDonationBoxInfo();
    }
  }, [donationBoxId]);

  // Fetch donations when filters or pagination changes
  useEffect(() => {
    fetchDonations();
  }, [currentPage, pageSize, sortField, sortOrder, appliedFilters, donationBoxId, listRefreshNonce]);

  const handleRefresh = () => setListRefreshNonce((n) => n + 1);

  useOfflineDataRefresh(
    () => setListRefreshNonce((n) => n + 1),
    [currentPage, pageSize, sortField, sortOrder, appliedFilters, donationBoxId],
    ['donations'],
  );

  const fetchDonationBoxInfo = async () => {
    try {
      const response = await axiosInstance.get(`/donation-box/${donationBoxId}`);
      if (response.data.success) {
        setDonationBoxInfo(response.data.data);
      }
    } catch (err) {
      console.error('Error fetching donation box info:', err);
    }
  };

  const buildListParams = () => {
    const params = {
      page: currentPage,
      pageSize,
      sortField,
      sortOrder,
      ...appliedFilters,
    };
    appendTeamFilterParams(params, appliedFilters);
    Object.keys(params).forEach((key) => {
      if (params[key] === '' || params[key] == null) {
        delete params[key];
      }
    });
    return params;
  };

  const fetchDonations = async () => {
    try {
      setLoading(true);

      const params = buildListParams();
      let response;

      if (donationBoxId) {
        response = await axiosInstance.get(`/donation-box-donation/box/${donationBoxId}`, {
          params,
        });
      } else {
        response = await axiosInstance.get('/donation-box-donation', { params });
      }
      
      if (response.data.success) {
        setDonations(response.data.data || []);
        setTotalItems(response.data.pagination?.total || 0);
        setTotalPages(response.data.pagination?.totalPages || 1);
        const totalRaw =
          response.data.totalDonationAmount ??
          response.data.total_donation_amount ??
          response.data.pagination?.totalDonationAmount ??
          0;
        setTotalDonationAmount(Number(totalRaw) || 0);
      } else {
        setError('Failed to fetch donations');
        setTotalDonationAmount(0);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch donations');
      console.error('Error fetching donations:', err);
      setTotalDonationAmount(0);
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const handlePageSizeChange = (newPageSize) => {
    setPageSize(newPageSize);
    setCurrentPage(1);
  };

  const handleSortChange = (field, order) => {
    setSortField(field);
    setSortOrder(order);
    setCurrentPage(1);
  };

  const handleDeleteClick = (donation) => {
    setDonationToDelete(donation);
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
    if (donationToDelete) {
      try {
        await axiosInstance.delete(`/donation-box-donation/${donationToDelete.id}`);
        fetchDonations();
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to delete donation');
        console.error('Error deleting donation:', err);
      }
    }
    setShowDeleteModal(false);
    setDonationToDelete(null);
  };

  const handleDeleteCancel = () => {
    setShowDeleteModal(false);
    setDonationToDelete(null);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    // collection_date is a DATE; created_at timestamps use Karachi via getDate if needed
    const raw = String(dateString).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
      const [y, m, d] = raw.slice(0, 10).split('-');
      return `${Number(m)}/${Number(d)}/${y}`;
    }
    return new Date(dateString).toLocaleDateString('en-PK', {
      timeZone: 'Asia/Karachi',
    });
  };

  const formatAmount = (amount) => {
    if (!amount && amount !== 0) return '-';
    return new Intl.NumberFormat('en-PK', {
      style: 'currency',
      currency: 'PKR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(amount);
  };

  const getActionMenuItems = (donation) => [
    {
      icon: <FiEye />,
      label: 'View',
      color: '#4CAF50',
      to: `/dms/donation-box-donations/view/${donation.id}`,
      state: { donation },
      visible: true
    },
    {
      icon: <FiTrash2 />,
      label: 'Delete',
      color: '#f44336',
      onClick: () => handleDeleteClick(donation),
      visible: true
    }
  ];

  const sortOptions = [
    { value: 'collection_date', label: 'Collection Date' },
    { value: 'collection_amount', label: 'Amount' },
    { value: 'created_at', label: 'Created Date' },
    { value: 'status', label: 'Status' },
  ];

  const statusOptions = [
    { value: 'pending', label: 'Pending' },
    { value: 'verified', label: 'Verified' },
    { value: 'deposited', label: 'Deposited' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  const getBackPath = () => {
    if (donationBoxId) {
      return `/dms/donation_box/view/${donationBoxId}`;
    }
    return null;
  };

  const canImportCsv = useMemo(() => {
    if (!permissions) return false;
    return (
      permissions.super_admin === true ||
      hasPermission(permissions, 'fund_raising', 'donation_box_donations', 'create')
    );
  }, [permissions]);

  if (loading && donations.length === 0) {
    return (
      <>
        <Navbar />
        <div className="list-wrapper">
          <PageHeader
          onRefresh={handleRefresh}
          refreshing={loading} 
            title = 'Collection Units Collections'  
            showBackButton={!!donationBoxId} 
            backPath={getBackPath()}
            showAdd={
              !donationBoxId ||
              String(donationBoxInfo?.status || '').toLowerCase() === 'active'
            }
            addPath={
              donationBoxId
                ? `/dms/donation-box-donations/add/${donationBoxId}`
                : '/dms/donation-box-donations/add'
            }
          />
          <div className="loading">Loading...</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="list-wrapper">
        <PageHeader
          onRefresh={handleRefresh}
          refreshing={loading}
          title={
            donationBoxId && donationBoxInfo
              ? `Collections — ${donationBoxInfo.shop_name || donationBoxInfo.key_no}`
              : 'Collection Units Collections'
          }
          showBackButton={!!donationBoxId}
          backPath={getBackPath()}
          showFilterToggle
          filtersOpen={filtersOpen}
          onFilterToggle={toggleFilters}
          showAdd={
            !donationBoxId ||
            String(donationBoxInfo?.status || '').toLowerCase() === 'active'
          }
          addPath={
            donationBoxId
              ? `/dms/donation-box-donations/add/${donationBoxId}`
              : '/dms/donation-box-donations/add'
          }
        />

        <div className="list-content">
          {error && <div className="status-message status-message--error">{error}</div>}

          <CollapsibleFilters open={filtersOpen}>
            <div className="filters-section">
              <SearchFilter
                filterKey="search"
                label="Search"
                filters={tempFilters}
                onFilterChange={handleFilterChange}
                placeholder="Search collector, receipt, shop, key no..."
              />

              <DropdownFilter
                filterKey="status"
                label="Status"
                data={statusOptions}
                filters={tempFilters}
                onFilterChange={handleFilterChange}
                placeholder="All Status"
              />

              <SearchableDropdown
                label="Region"
                placeholder="Search region..."
                onSearch={searchRegions}
                onSelect={handleRegionSelect}
                onClear={handleRegionClear}
                value={selectedRegion}
                displayKey="name"
                debounceDelay={300}
                minSearchLength={1}
                allowResearch
                renderOption={(region) => (
                  <>
                    <div style={{ fontWeight: 500 }}>{region.name}</div>
                    {region.country?.name && (
                      <div style={{ fontSize: 12, color: '#666' }}>
                        {region.country.name}
                      </div>
                    )}
                  </>
                )}
              />

              <SearchableDropdown
                label="City"
                placeholder="Search city..."
                onSearch={searchCities}
                onSelect={handleCitySelect}
                onClear={handleCityClear}
                value={selectedCity}
                displayKey="name"
                debounceDelay={300}
                minSearchLength={1}
                allowResearch
                renderOption={(city) => (
                  <>
                    <div style={{ fontWeight: 500 }}>{city.name}</div>
                    {(city.region?.name || city.district?.name) && (
                      <div style={{ fontSize: 12, color: '#666' }}>
                        {[city.region?.name, city.district?.name]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                  </>
                )}
              />

              <TeamFilter
                filters={tempFilters}
                onFilterChange={handleFilterChange}
              />

              <FormInput
                label="Min Amount"
                type="number"
                name="min_amount"
                value={tempFilters.min_amount}
                onChange={handleFormFilterChange}
                placeholder="Min amount"
                min="0"
              />

              <FormInput
                label="Max Amount"
                type="number"
                name="max_amount"
                value={tempFilters.max_amount}
                onChange={handleFormFilterChange}
                placeholder="Max amount"
                min="0"
              />

              <DateFilter
                filterKey="date"
                label="Collection Date (exact)"
                filters={tempFilters}
                onFilterChange={handleFilterChange}
              />

              <DateRangeFilter
                startKey="start_date"
                endKey="end_date"
                label="Collection Date Range"
                filters={tempFilters}
                onFilterChange={handleFilterChange}
              />

              <div className="filters-actions">
                <SearchButton onClick={handleApplyFilters} text="Search" loading={loading} />
                <ClearButton onClick={handleClearFilters} text="Clear" />
              </div>
            </div>
          </CollapsibleFilters>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              margin: '0 0 8px 10px',
              minHeight: 0,
              lineHeight: 1.2,
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'baseline',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: '14px', color: '#6c757d' }}>
                Total Collection Amount
                {totalItems > 0
                  ? ` (${totalItems.toLocaleString()} records)`
                  : ''}
                :
              </span>
              <span
                style={{
                  fontSize: '18px',
                  fontWeight: 700,
                  color: '#28a745',
                }}
              >
                {formatAmount(totalDonationAmount)}
              </span>
            </div>
            {canImportCsv && (
              <DataImport
                entityName="donation_box_donations"
                buttonText="Import CSV"
                disabled={loading}
                onImportComplete={() => fetchDonations()}
              />
            )}
          </div>

          <div className="table-container">
            <table className="data-table donation-box-collections-list-table">
              <thead>
                <tr>
                  <th className="hide-on-mobile">ID</th>
                  {!donationBoxId && <th className="hide-on-mobile">Box</th>}
                  {!donationBoxId && <th className="table-donor-col">Shop</th>}
                  <th className="table-amount-col">Collection Amount</th>
                  <th className="hide-on-mobile">Collection Date</th>
                  <th className="hide-on-mobile">Collected By</th>
                  <th className="hide-on-mobile">Notes</th>
                  <ContactColumnHeader />
                  <ActionsColumnHeader />
                </tr>
              </thead>
              <tbody>
                {donations.map(donation => (
                  <tr key={donation.id}>
                    <td className="hide-on-mobile">
                      <Link
                        to={`/dms/donation-box-donations/view/${donation.id}`}
                        state={{ donation }}
                        style={{ fontWeight: '600', color: '#0369a1', textDecoration: 'inherit' }}
                      >
                        COL-{donation.id}
                      </Link>
                    </td>
                    {!donationBoxId && (
                      <td className="hide-on-mobile">
                        <div className="box-info">
                          {donation.donation_box?.id ? (
                            <Link
                              to={`/dms/donation_box/view/${donation.donation_box.id}`}
                              style={{
                                fontWeight: '600',
                                color: '#333',
                                textDecoration: 'inherit',
                                display: 'inline-block',
                              }}
                            >
                              <FiBox style={{ display: 'inline', marginRight: '5px' }} />
                              Key: {donation.donation_box?.key_no || 'N/A'}
                            </Link>
                          ) : (
                            <div style={{ fontWeight: '600', color: '#333' }}>
                              <FiBox style={{ display: 'inline', marginRight: '5px' }} />
                              Key: {donation.donation_box?.key_no || 'N/A'}
                            </div>
                          )}
                          {donation.donation_box?.box_type && (
                            <div style={{ fontSize: '0.85em', color: '#666', marginTop: '3px' }}>
                              Type: {donation.donation_box.box_type}
                            </div>
                          )}
                        </div>
                      </td>
                    )}
                    {!donationBoxId && (
                      <td className="table-donor-col">
                        <div className="shop-info">
                          <div style={{ fontWeight: '600', color: '#333' }}>
                            {donation.donation_box?.shop_name || donation.donation_box?.name || '-'}
                          </div>
                          {donation.donation_box?.shopkeeper && (
                            <div className="hide-on-mobile" style={{ fontSize: '0.85em', color: '#666', marginTop: '3px' }}>
                              {donation.donation_box.shopkeeper}
                            </div>
                          )}
                        </div>
                      </td>
                    )}
                    <td className="table-amount-col">
                      <div style={{ 
                        fontWeight: '700', 
                        color: '#15803d',
                        fontSize: '1.05em'
                      }}>
                        {formatAmount(donation.collection_amount)}
                        <OfflinePendingBadge show={donation._pending_sync} />
                      </div>
                    </td>
                    <td className="hide-on-mobile">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <FiCalendar style={{ color: '#6b7280' }} />
                        {formatDate(donation.collection_date)}
                      </div>
                    </td>
                    <td className="hide-on-mobile">
                      <div style={{ fontWeight: '600', color: '#333' }}>
                        {donation.collected_by?.first_name + ' ' + donation.collected_by?.last_name || 'N/A'}
                      </div>
                    </td>
                    <td className="hide-on-mobile">
                      <div style={{ fontSize: '0.85em', color: '#6b7280', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={donation.notes || ''}>
                        {donation.notes || '—'}
                      </div>
                    </td>
                    <td className="table-contact-col">
                      <ContactIconsCell
                        phone={
                          donation.donation_box?.poc?.phone ||
                          donation.donation_box?.cell_no
                        }
                        email={donation.donation_box?.poc?.email}
                      />
                    </td>
                    <td className="table-actions">
                      <ActionMenu actions={getActionMenuItems(donation)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalItems > 0 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
              onSortChange={handleSortChange}
              sortField={sortField}
              sortOrder={sortOrder}
              sortOptions={sortOptions}
            />
          )}
          
          {donations.length === 0 && totalItems === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon">💰</div>
              <div className="empty-state-text">No donation box collections found</div>
              <div className="empty-state-subtext">
                {donationBoxId 
                  ? 'No collections recorded for this donation box yet' 
                  : 'Collections will appear here once they are recorded'}
              </div>
            </div>
          )}
        </div>
      </div>
      
      <ConfirmationModal
        isOpen={showDeleteModal}
        text={`Are you sure you want to delete this collection of ${formatAmount(donationToDelete?.collection_amount)}?`}
        delete={true}
        onConfirm={handleDeleteConfirm}
        onCancel={handleDeleteCancel}
      />
    </>
  );
};

export default DonationBoxDonationsList;

