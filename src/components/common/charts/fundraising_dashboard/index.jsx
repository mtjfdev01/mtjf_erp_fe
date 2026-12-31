import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FiEye } from 'react-icons/fi';
import axiosInstance from '../../../../utils/axios';
import usePersistedFilters from '../../../../hooks/usePersistedFilters';
import FundraisingCards from '../fundraising_cards';
import CumulativeChart from '../cumulative_chart';
import OverviewComparisonChart from '../overview_comparison_chart';
import RaisedEachMonthChart from '../raised_each_month_chart';
import DoughnutChart from '../doughnut_chart';
import Modal from '../../Modal';
import Pagination from '../../Pagination';
import ActionMenu from '../../ActionMenu';
import ActionsColumnHeader from '../../table/ActionsColumnHeader';
import ViewDonor from '../../../dms/donors/view';
import { DateFilter, DateRangeFilter, CollapsibleFilters, DropdownFilter } from '../../filters';
import { SearchButton, ClearButton } from '../../filters/index';
import './styles.css';
import '../../../dms/reports/donor_retention_recurring/donorRetentionRecurring.css';

const DEFAULT_MONTHS = 24;

const EMPTY_FILTERS = {
  date: '',
  start_date: '',
  end_date: '',
  region_id: '',
  district_id: '',
  city_id: '',
  user_id: '',
};

function formatPeriodDate(value) {
  if (!value) return '';
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function buildPeriodLabel(period, months) {
  if (!period?.start || !period?.end) {
    return months
      ? `Previous calendar year through current month`
      : '';
  }
  const range = `${formatPeriodDate(period.start)} – ${formatPeriodDate(period.end)}`;
  if (Number(period.months) === 24 || Number(months) === 24) {
    return `${range} · active year + previous year`;
  }
  if (period.months) {
    return `${range} · ${period.months} months`;
  }
  return range;
}

const DONOR_DOUGHNUT_COLORS = ['#22c55e', '#f59e0b'];
const DONATION_DOUGHNUT_COLORS = ['#2563eb', '#f97316', '#06b6d4'];

function mapApiToCharts(apiData) {
  const cumulativeSeries = apiData?.cumulative || [];
  const recurringDonationsSeries = apiData?.recurring_donations_series || [];
  const recurringDonorsSeries = apiData?.recurring_donors_series || [];

  const cumulative = {
    labels: cumulativeSeries.map((r) => r.month),
    values: cumulativeSeries.map((r) => Number(r.total_cumulative ?? 0)),
  };

  const recurringDonations = {
    labels: recurringDonationsSeries.map((r) => r.month),
    values: recurringDonationsSeries.map((r) => Number(r.total_cumulative ?? 0)),
    monthly: recurringDonationsSeries.map((r) => Number(r.month_amount ?? 0)),
  };

  const recurringDonors = {
    labels: recurringDonorsSeries.map((r) => r.month),
    values: recurringDonorsSeries.map((r) => Number(r.total_cumulative ?? 0)),
    monthly: recurringDonorsSeries.map((r) => Number(r.donors_count ?? 0)),
  };

  return { cumulative, recurringDonations, recurringDonors };
}

/**
 * Shared fundraising charts dashboard.
 * Optional props keep the existing Fund Raising Dashboard behavior unchanged.
 */
const FundraisingDashboard = ({
  months = DEFAULT_MONTHS,
  apiEndpoint = '/dashboard/fundraising-overview',
  detailsEndpoint = '/dashboard/fundraising-overview/details',
  storageKeyPrefix = 'fundraising-dashboard',
  cardsTitle = 'Fundraising overview',
  cardKeys = null,
  forbiddenMessage = 'You do not have permission to view fundraising dashboard.',
  cumulativeTitle = 'Cumulative Donations',
  cumulativeSubtitle = 'Cumulative total of completed donations over time',
  showCumulative = true,
  showOverviewComparison = true,
  showRecurringAnalyticsDoughnuts = false,
  cardLinks = null,
  enableCardDetails = true,
  /** When provided (with PageHeader filter toggle), controls collapsible filters panel. */
  filtersOpen = true,
  /** Region / district / city / user filters for the Fund Raising Dashboard. */
  showGeoUserFilters = false,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isForbidden, setIsForbidden] = useState(false);
  const [cards, setCards] = useState(null);
  const [period, setPeriod] = useState(null);
  const [cumulativeData, setCumulativeData] = useState({ labels: [], values: [] });
  const [recurringDonationsData, setRecurringDonationsData] = useState({
    labels: [],
    values: [],
    monthly: [],
  });
  const [recurringDonorsData, setRecurringDonorsData] = useState({
    labels: [],
    values: [],
    monthly: [],
  });
  const [tempFilters, setTempFilters] = usePersistedFilters(
    `${storageKeyPrefix}:temp`,
    EMPTY_FILTERS,
  );
  const [appliedFilters, setAppliedFilters, clearAppliedFilters] = usePersistedFilters(
    `${storageKeyPrefix}:applied`,
    EMPTY_FILTERS,
  );
  const [filterOptions, setFilterOptions] = useState({
    regions: [],
    districts: [],
    cities: [],
    users: [],
  });
  const [hideOnline, setHideOnline] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailCard, setDetailCard] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailData, setDetailData] = useState(null);
  const [detailPage, setDetailPage] = useState(1);
  const [detailPageSize, setDetailPageSize] = useState(25);
  /** Nested record view inside the card popup (donor journey, etc.). */
  const [recordView, setRecordView] = useState(null);

  const handleFilterChange = (key, value) => {
    setTempFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'region_id') {
        next.district_id = '';
        next.city_id = '';
      }
      if (key === 'district_id') {
        next.city_id = '';
      }
      return next;
    });
  };

  const handleApplyFilters = () => {
    setAppliedFilters({ ...tempFilters });
  };

  const handleClearFilters = () => {
    setTempFilters(EMPTY_FILTERS);
    clearAppliedFilters();
  };

  const apiParams = useMemo(() => {
    const params = { months };
    if (appliedFilters.date) params.date = appliedFilters.date;
    if (appliedFilters.start_date) params.start_date = appliedFilters.start_date;
    if (appliedFilters.end_date) params.end_date = appliedFilters.end_date;
    if (showGeoUserFilters && appliedFilters.region_id) {
      params.region_id = appliedFilters.region_id;
    }
    if (showGeoUserFilters && appliedFilters.district_id) {
      params.district_id = appliedFilters.district_id;
    }
    if (showGeoUserFilters && appliedFilters.city_id) {
      params.city_id = appliedFilters.city_id;
    }
    if (showGeoUserFilters && appliedFilters.user_id) {
      params.user_id = appliedFilters.user_id;
    }
    return params;
  }, [months, appliedFilters, showGeoUserFilters]);

  const geoFilterActive = Boolean(
    showGeoUserFilters &&
      (appliedFilters.region_id ||
        appliedFilters.district_id ||
        appliedFilters.city_id),
  );

  const districtOptions = useMemo(() => {
    const regionId = String(tempFilters.region_id || '');
    return (filterOptions.districts || [])
      .filter((d) => !regionId || String(d.region_id) === regionId)
      .map((d) => ({ value: String(d.id), label: d.name }));
  }, [filterOptions.districts, tempFilters.region_id]);

  const cityOptions = useMemo(() => {
    const districtId = String(tempFilters.district_id || '');
    const regionId = String(tempFilters.region_id || '');
    return (filterOptions.cities || [])
      .filter((c) => {
        if (districtId) return String(c.district_id) === districtId;
        if (regionId) return String(c.region_id) === regionId;
        return true;
      })
      .map((c) => ({ value: String(c.id), label: c.name }));
  }, [filterOptions.cities, tempFilters.district_id, tempFilters.region_id]);

  const periodLabel = useMemo(
    () => buildPeriodLabel(period, months),
    [period, months],
  );

  const overviewComparisonData = useMemo(() => {
    const c = cards || {};
    const hideOnlineCards = hideOnline || geoFilterActive;
    const labels = [
      ...(hideOnlineCards ? [] : ['Online']),
      'Offline',
      'CSR',
      'In Kind',
      'Individual',
      'Corporate',
      'Recurring',
      'Multi-time',
      'Donation boxes',
      'Events',
      'Campaigns',
    ];
    const values = [
      ...(hideOnlineCards ? [] : [Number(c.online_donations_amount ?? 0)]),
      Number(c.offline_donations_amount ?? 0),
      Number(c.csr_donations_amount ?? 0),
      Number(c.in_kind_donations_amount ?? 0),
      Number(c.individual_donors_count ?? 0),
      Number(c.corporate_donors_count ?? 0),
      Number(c.recurring_donors_count ?? 0),
      Number(c.multi_time_donors_count ?? 0),
      Number(c.active_donation_boxes_count ?? 0),
      Number(c.events_count ?? 0),
      Number(c.campaigns_count ?? 0),
    ];
    return { labels, values };
  }, [cards, hideOnline, geoFilterActive]);

  /** Donors mix from card KPIs (paid vs outstanding subscriptions). */
  const recurringDonorsDoughnut = useMemo(() => {
    if (!cards) return null;
    const active = Number(cards.recurring_donors_count ?? 0);
    const outstanding = Number(cards.outstanding_donors_count ?? 0);
    if (active <= 0 && outstanding <= 0) return null;
    return {
      labels: ['Active (paid installments)', 'Due (not completed)'],
      values: [active, outstanding],
      colors: DONOR_DOUGHNUT_COLORS,
    };
  }, [cards]);

  /** Donations mix from card KPIs (collected vs outstanding — no overlapping slices). */
  const recurringDonationsDoughnut = useMemo(() => {
    if (!cards) return null;
    const collected = Number(cards.total_recurring_collection ?? 0);
    const outstanding = Number(cards.total_pending_installments_amount ?? 0);
    if (collected <= 0 && outstanding <= 0) return null;
    return {
      labels: ['Collected (period)', 'Due installments'],
      values: [collected, outstanding],
      colors: DONATION_DOUGHNUT_COLORS,
    };
  }, [cards]);

  const recurringDonationsMonthlyChart = useMemo(() => {
    if (!recurringDonationsData.labels?.length) {
      return { labels: [], datasets: [] };
    }
    return {
      labels: recurringDonationsData.labels,
      datasets: [
        {
          label: 'Recurring donations',
          data: recurringDonationsData.monthly,
          backgroundColor: 'rgba(59, 130, 246, 0.85)',
        },
      ],
    };
  }, [recurringDonationsData]);

  const recurringDonorsMonthlyChart = useMemo(() => {
    if (!recurringDonorsData.labels?.length) {
      return { labels: [], datasets: [] };
    }
    return {
      labels: recurringDonorsData.labels,
      datasets: [
        {
          label: 'Recurring donors',
          data: recurringDonorsData.monthly,
          backgroundColor: 'rgba(99, 102, 241, 0.85)',
        },
      ],
    };
  }, [recurringDonorsData]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setIsForbidden(false);
    axiosInstance
      .get(apiEndpoint, { params: apiParams })
      .then((res) => {
        if (cancelled) return;
        const raw = res?.data?.data;
        if (raw?.cards) {
          setCards(raw.cards);
        }
        setHideOnline(raw?.hide_online === true);
        setPeriod(raw?.period || null);
        const { cumulative, recurringDonations, recurringDonors } = mapApiToCharts(raw);
        setCumulativeData(cumulative);
        setRecurringDonationsData(recurringDonations);
        setRecurringDonorsData(recurringDonors);
      })
      .catch((err) => {
        if (!cancelled) {
          const statusCode = err?.response?.status;
          if (statusCode === 401 || statusCode === 403) {
            setIsForbidden(true);
          }
          setError(err?.response?.data?.message || err?.message || 'Failed to load fundraising data');
          setCards(null);
          setHideOnline(false);
          setPeriod(null);
          setCumulativeData({ labels: [], values: [] });
          setRecurringDonationsData({ labels: [], values: [], monthly: [] });
          setRecurringDonorsData({ labels: [], values: [], monthly: [] });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [apiParams, apiEndpoint]);

  useEffect(() => {
    if (!showGeoUserFilters) return undefined;
    let cancelled = false;
    axiosInstance
      .get('/dashboard/fundraising-overview/filters')
      .then((res) => {
        if (cancelled) return;
        const data = res?.data?.data || {};
        setFilterOptions({
          regions: Array.isArray(data.regions) ? data.regions : [],
          districts: Array.isArray(data.districts) ? data.districts : [],
          cities: Array.isArray(data.cities) ? data.cities : [],
          users: (Array.isArray(data.users) ? data.users : []).filter(
            (u) => !u.department || u.department === 'fund_raising',
          ),
        });
      })
      .catch(() => {
        if (!cancelled) {
          setFilterOptions({
            regions: [],
            districts: [],
            cities: [],
            users: [],
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [showGeoUserFilters]);

  const fetchCardDetails = useCallback(
    async (card, page = 1, pageSize = 25) => {
      if (!card) return;
      try {
        setDetailLoading(true);
        setDetailError('');
        const params = {
          ...apiParams,
          card,
          page,
          pageSize,
        };
        if (String(apiEndpoint).includes('recurring-performance')) {
          params.recurring_only = true;
        }
        const res = await axiosInstance.get(detailsEndpoint, { params });
        if (res.data?.success && res.data?.data) {
          setDetailData(res.data.data);
        } else {
          setDetailData(null);
          setDetailError(res.data?.message || 'Could not load details.');
        }
      } catch (err) {
        setDetailData(null);
        setDetailError(
          err?.response?.data?.message ||
            err.message ||
            'Could not load details.',
        );
      } finally {
        setDetailLoading(false);
      }
    },
    [apiParams, apiEndpoint, detailsEndpoint],
  );

  useEffect(() => {
    if (!detailOpen || !detailCard) return;
    fetchCardDetails(detailCard, detailPage, detailPageSize);
  }, [detailOpen, detailCard, detailPage, detailPageSize, fetchCardDetails]);

  const openCardDetails = (card) => {
    if (!card || !enableCardDetails) return;
    setDetailCard(card);
    setDetailPage(1);
    setDetailData(null);
    setDetailError('');
    setRecordView(null);
    setDetailOpen(true);
  };

  const closeCardDetails = () => {
    setDetailOpen(false);
    setDetailCard(null);
    setDetailData(null);
    setDetailError('');
    setRecordView(null);
  };

  const openRecordView = (row) => {
    if (!row) return;
    if (row.donor_id) {
      setRecordView({
        type: 'donor',
        id: row.donor_id,
        title: row.donor_name
          ? `Donor Journey · ${row.donor_name}`
          : `Donor Journey · #${row.donor_id}`,
      });
      return;
    }
    // Fallback: show the selected row fields in the same popup
    const details = {};
    Object.entries(row).forEach(([key, value]) => {
      if (
        value == null ||
        value === '' ||
        key === 'link' ||
        key === 'donation_link' ||
        typeof value === 'object'
      ) {
        return;
      }
      details[key] = String(value);
    });
    setRecordView({
      type: 'row',
      title: row.title || row.box_code || row.donor_name || 'Record details',
      details,
    });
  };

  const getRowActions = (row) => [
    {
      icon: <FiEye />,
      label: row.donor_id ? 'View Journey' : 'View',
      color: '#45cc49',
      onClick: () => openRecordView(row),
      visible: true,
    },
  ];

  const detailColumns = detailData?.columns || [];
  const detailRows = detailData?.rows || [];
  const detailPagination = detailData?.pagination || {};
  const detailSummary = detailData?.summary || null;

  const displayColumns = detailColumns.filter(
    (col) => col.key !== 'email' && col.key !== 'phone',
  );

  const donorInitials = (name) => {
    const parts = String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  };

  const isAmountCol = (key) =>
    key === 'amount' ||
    key === 'ly_amount' ||
    key === 'lifetime_amount' ||
    key === 'plan_amount' ||
    key === 'paid_total';

  const renderCell = (row, col) => {
    const value = row?.[col.key];

    if (col.key === 'donor_name') {
      const name = value || (row.donor_id ? `Donor #${row.donor_id}` : '—');
      const meta = [row.email, row.phone].filter(Boolean).join(' · ');
      const identity = (
        <div className="drr-detail-donor">
          <span className="drr-detail-donor__avatar" aria-hidden>
            {donorInitials(name)}
          </span>
          <span className="drr-detail-donor__text">
            <span className="drr-detail-donor__name">{String(name)}</span>
            {meta ? <span className="drr-detail-donor__meta">{meta}</span> : null}
          </span>
        </div>
      );
      if (row.link) {
        return (
          <Link
            to={row.link}
            className="drr-detail-link drr-detail-link--block"
            onClick={(e) => e.stopPropagation()}
          >
            {identity}
          </Link>
        );
      }
      return identity;
    }

    if (col.key === 'title' || col.key === 'box_code' || col.key === 'shop_name') {
      if (value == null || value === '') return <span className="drr-detail-empty">—</span>;
      if (row.link) {
        return (
          <Link to={row.link} className="drr-detail-link" onClick={(e) => e.stopPropagation()}>
            {String(value)}
          </Link>
        );
      }
      return String(value);
    }

    if (value == null || value === '') return <span className="drr-detail-empty">—</span>;

    if (isAmountCol(col.key)) {
      return <span className="drr-detail-amount">{String(value)}</span>;
    }

    if (col.key === 'status') {
      return <span className="drr-detail-pill">{String(value)}</span>;
    }

    if (
      col.key === 'date' ||
      col.key === 'last_gift' ||
      col.key === 'first_gift' ||
      col.key === 'created_at' ||
      col.key === 'paid_on' ||
      col.key === 'start_date' ||
      col.key === 'active_since'
    ) {
      return <span className="drr-detail-date">{String(value)}</span>;
    }

    return String(value);
  };

  return (
    <div className="fundraising-charts-demo">
      {!isForbidden && (
        <CollapsibleFilters open={filtersOpen} className="fundraising-charts-demo__filters-collapse">
          <div className="fundraising-charts-demo__filters">
            <DateFilter
              filterKey="date"
              label="Specific Date"
              filters={tempFilters}
              onFilterChange={handleFilterChange}
            />
            <DateRangeFilter
              startKey="start_date"
              endKey="end_date"
              label="Date Range"
              filters={tempFilters}
              onFilterChange={handleFilterChange}
            />
            {showGeoUserFilters ? (
              <>
                <DropdownFilter
                  filterKey="region_id"
                  label="Region"
                  placeholder="All regions"
                  data={(filterOptions.regions || []).map((r) => ({
                    value: String(r.id),
                    label: r.name,
                  }))}
                  filters={tempFilters}
                  onFilterChange={handleFilterChange}
                />
                <DropdownFilter
                  filterKey="district_id"
                  label="District"
                  placeholder="All districts"
                  data={districtOptions}
                  filters={tempFilters}
                  onFilterChange={handleFilterChange}
                />
                <DropdownFilter
                  filterKey="city_id"
                  label="City"
                  placeholder="All cities"
                  data={cityOptions}
                  filters={tempFilters}
                  onFilterChange={handleFilterChange}
                />
                <DropdownFilter
                  filterKey="user_id"
                  label="Fund Raising User"
                  placeholder="All Fund Raising users"
                  data={(filterOptions.users || []).map((u) => ({
                    value: String(u.id),
                    label: u.name,
                  }))}
                  filters={tempFilters}
                  onFilterChange={handleFilterChange}
                />
              </>
            ) : null}
            <div className="filters-actions">
              <SearchButton onClick={handleApplyFilters} text="Apply" loading={loading} />
              <ClearButton onClick={handleClearFilters} text="Clear" />
            </div>
          </div>
        </CollapsibleFilters>
      )}

      {loading ? (
        <div className="fundraising-charts-demo__loading">
          Loading fundraising data…
        </div>
        ) : !error ? (
        <>
          {periodLabel ? (
            <div className="fundraising-charts-demo__period" role="status">
              <span className="fundraising-charts-demo__period-label">Reporting period</span>
              <strong>{periodLabel}</strong>
            </div>
          ) : null}

          <div className="fundraising-charts-demo__cards">
            <FundraisingCards
              cards={cards}
              title={cardsTitle}
              cardKeys={
                hideOnline || geoFilterActive
                  ? (cardKeys && cardKeys.length
                      ? cardKeys
                      : [
                          'total_donations_amount',
                          'offline_donations_amount',
                          'csr_donations_amount',
                          'in_kind_donations_amount',
                          'donation_box_donations_amount',
                          'total_recurring_collection',
                          'individual_donors_count',
                          'corporate_donors_count',
                          'recurring_donors_count',
                          'total_pending_installments_amount',
                          'recurring_donations_count',
                          'multi_time_donors_count',
                          'active_donation_boxes_count',
                          'events_count',
                          'campaigns_count',
                          'total_donations_count',
                        ]
                    ).filter((key) => key !== 'online_donations_amount')
                  : cardKeys
              }
              cardLinks={cardLinks}
              onCardClick={enableCardDetails ? openCardDetails : null}
            />
          </div>

          {showRecurringAnalyticsDoughnuts && (
            <div className="fundraising-charts-demo__charts-row fundraising-charts-demo__charts-row--recurring">
              <div className="fundraising-charts-demo__chart">
                {recurringDonorsDoughnut ? (
                  <DoughnutChart
                    title="Recurring Donors"
                    data={recurringDonorsDoughnut}
                    height={260}
                    downloadFileName="recurring-donors-analytics"
                  />
                ) : (
                  <div className="fundraising-charts-demo__chart-empty">
                    <h2 className="fundraising-charts-demo__chart-empty-title">Recurring Donors</h2>
                    <p>No recurring donor mix available.</p>
                  </div>
                )}
              </div>
              <div className="fundraising-charts-demo__chart">
                {recurringDonationsDoughnut ? (
                  <DoughnutChart
                    title="Recurring Donations"
                    data={recurringDonationsDoughnut}
                    height={260}
                    downloadFileName="recurring-donations-analytics"
                    valuePrefix="PKR "
                    formatTooltipLabel={(ctx) => {
                      const label = ctx?.label || '';
                      const v = Number(ctx?.raw ?? 0);
                      return `${label}: PKR ${Number.isFinite(v) ? v.toLocaleString() : 0}`;
                    }}
                  />
                ) : (
                  <div className="fundraising-charts-demo__chart-empty">
                    <h2 className="fundraising-charts-demo__chart-empty-title">Recurring Donations</h2>
                    <p>No recurring donation mix available.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {showCumulative && (
            <div className="fundraising-charts-demo__charts-row fundraising-charts-demo__charts-row--single">
              <div className="fundraising-charts-demo__chart">
                <CumulativeChart
                  title={cumulativeTitle}
                  subtitle={cumulativeSubtitle}
                  data={cumulativeData}
                  height={280}
                />
              </div>
            </div>
          )}

          {showOverviewComparison && (
            <div className="fundraising-charts-demo__charts-row fundraising-charts-demo__charts-row--single">
              <div className="fundraising-charts-demo__chart">
                <OverviewComparisonChart
                  title="Overview Comparison"
                  subtitle="Comparison of key counts"
                  data={overviewComparisonData}
                  height={280}
                />
              </div>
            </div>
          )}

          <div className="fundraising-charts-demo__charts-row fundraising-charts-demo__charts-row--recurring">
            <div className="fundraising-charts-demo__chart">
              {recurringDonationsMonthlyChart.labels.length > 0 ? (
                <RaisedEachMonthChart
                  title="Recurring Donations"
                  data={recurringDonationsMonthlyChart}
                  height={280}
                  downloadFileName="recurring-donations-by-month"
                />
              ) : (
                <div className="fundraising-charts-demo__chart-empty">
                  <h2 className="fundraising-charts-demo__chart-empty-title">Recurring Donations</h2>
                  <p>No recurring donation installments in the selected period.</p>
                </div>
              )}
            </div>
            <div className="fundraising-charts-demo__chart">
              {recurringDonorsMonthlyChart.labels.length > 0 ? (
                <RaisedEachMonthChart
                  title="Recurring Donors"
                  data={recurringDonorsMonthlyChart}
                  height={280}
                  downloadFileName="recurring-donors-by-month"
                />
              ) : (
                <div className="fundraising-charts-demo__chart-empty">
                  <h2 className="fundraising-charts-demo__chart-empty-title">Recurring Donors</h2>
                  <p>No recurring donor activity in the selected period.</p>
                </div>
              )}
            </div>
          </div>
        </>
        ) : (
        <div className="fundraising-charts-demo__error">
          {isForbidden
            ? forbiddenMessage
            : (error || 'Failed to load fundraising data.')}
        </div>
        )}

      <Modal
        open={detailOpen}
        onClose={closeCardDetails}
        title={
          recordView?.title ||
          detailData?.title ||
          'Card details'
        }
        wide
        draggable
        panelClassName={`drr-detail-modal${recordView ? ' drr-detail-modal--record' : ''}`}
      >
        <div className="drr-detail-panel">
          {recordView ? (
            <div className="drr-detail-record">
              <button
                type="button"
                className="drr-detail-record__back"
                onClick={() => setRecordView(null)}
              >
                ← Back to list
              </button>
              {recordView.type === 'donor' ? (
                <div className="drr-detail-record__embed">
                  <ViewDonor
                    embedded
                    embeddedDonorId={recordView.id}
                    onBack={() => setRecordView(null)}
                  />
                </div>
              ) : (
                <ul className="drr-detail-record__kv">
                  {Object.entries(recordView.details || {}).map(([key, value]) => (
                    <li key={key}>
                      <span className="drr-detail-record__kv-key">{key}</span>
                      <strong>{value}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <>
              {detailData?.subtitle ? (
                <p className="drr-detail-subtitle">{detailData.subtitle}</p>
              ) : null}

              {detailLoading ? (
                <div className="drr-detail-loading">
                  <div className="drr-detail-loading__spinner" />
                  <p>Loading details…</p>
                </div>
              ) : null}

              {!detailLoading && detailError ? (
                <div className="drr-error">{detailError}</div>
              ) : null}

              {!detailLoading && !detailError ? (
                <>
                  {detailSummary ? (
                    <div className="drr-detail-summary">
                      <div className="drr-detail-summary__item drr-detail-summary__item--count">
                        <span>Records</span>
                        <strong>
                          {detailSummary.total_count_formatted ||
                            Number(detailSummary.total_count || 0).toLocaleString(
                              'en-US',
                            )}
                        </strong>
                      </div>
                      {detailSummary.total_amount_formatted ? (
                        <div className="drr-detail-summary__item drr-detail-summary__item--amount">
                          <span>
                            {detailSummary.total_amount_label || 'Total collection'}
                          </span>
                          <strong>{detailSummary.total_amount_formatted}</strong>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="drr-detail-list">
                    <div className="drr-detail-list__head">
                      <h3>Breakdown</h3>
                      <span>
                        Page {Number(detailPagination.page || detailPage)} of{' '}
                        {Number(detailPagination.totalPages || 1)}
                      </span>
                    </div>

                    <div className="table-container drr-detail-table-wrap">
                      <table className="data-table drr-detail-table">
                        <thead>
                          <tr>
                            {displayColumns.map((col) => (
                              <th
                                key={col.key}
                                className={
                                  isAmountCol(col.key)
                                    ? 'drr-detail-th--amount'
                                    : undefined
                                }
                              >
                                {col.label}
                              </th>
                            ))}
                            <ActionsColumnHeader />
                          </tr>
                        </thead>
                        <tbody>
                          {detailRows.length ? (
                            detailRows.map((row, idx) => (
                              <tr
                                key={
                                  row.id ||
                                  row.donor_id ||
                                  row.plan_id ||
                                  row.box_id ||
                                  idx
                                }
                              >
                                {displayColumns.map((col) => (
                                  <td
                                    key={col.key}
                                    className={
                                      isAmountCol(col.key)
                                        ? 'drr-detail-td--amount'
                                        : col.key === 'donor_name'
                                          ? 'drr-detail-td--donor'
                                          : undefined
                                    }
                                  >
                                    {renderCell(row, col)}
                                  </td>
                                ))}
                                <td
                                  className="table-actions"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <ActionMenu actions={getRowActions(row)} />
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={Math.max(2, displayColumns.length + 1)}>
                                <div className="drr-detail-empty-state">
                                  No records found for this card
                                </div>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {detailPagination.totalItems > 0 ? (
                      <div className="drr-detail-pagination">
                        <Pagination
                          currentPage={Number(detailPagination.page || detailPage)}
                          totalPages={Number(detailPagination.totalPages || 1)}
                          onPageChange={setDetailPage}
                          pageSize={Number(
                            detailPagination.pageSize || detailPageSize,
                          )}
                          onPageSizeChange={(size) => {
                            setDetailPageSize(size);
                            setDetailPage(1);
                          }}
                          totalItems={Number(detailPagination.totalItems || 0)}
                        />
                      </div>
                    ) : null}
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default FundraisingDashboard;
