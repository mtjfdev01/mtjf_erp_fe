import React, { useState, useEffect, useMemo } from 'react';
import axiosInstance from '../../../../utils/axios';
import usePersistedFilters from '../../../../hooks/usePersistedFilters';
import FundraisingCards from '../fundraising_cards';
import CumulativeChart from '../cumulative_chart';
import OverviewComparisonChart from '../overview_comparison_chart';
import RaisedEachMonthChart from '../raised_each_month_chart';
import DoughnutChart from '../doughnut_chart';
import { DateFilter, DateRangeFilter, CollapsibleFilters } from '../../filters';
import { SearchButton, ClearButton } from '../../filters/index';
import './styles.css';

const DEFAULT_MONTHS = 24;

const EMPTY_FILTERS = {
  date: '',
  start_date: '',
  end_date: '',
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
  /** When provided (with PageHeader filter toggle), controls collapsible filters panel. */
  filtersOpen = true,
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

  const handleFilterChange = (key, value) => {
    setTempFilters((prev) => ({ ...prev, [key]: value }));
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
    return params;
  }, [months, appliedFilters]);

  const periodLabel = useMemo(
    () => buildPeriodLabel(period, months),
    [period, months],
  );

  const overviewComparisonData = useMemo(() => {
    const c = cards || {};
    const labels = [
      'Online',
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
      Number(c.online_donations_amount ?? 0),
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
  }, [cards]);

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
              cardKeys={cardKeys}
              cardLinks={cardLinks}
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
    </div>
  );
};

export default FundraisingDashboard;
