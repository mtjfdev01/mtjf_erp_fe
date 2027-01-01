import React, { useEffect, useMemo, useState } from 'react';
import axiosInstance from '../../../utils/axios';
import { DateFilter, DateRangeFilter } from '../../common/filters';
import MonthlyRegionLineChart from './MonthlyRegionLineChart';
import './teamPerformance.css';

function currentPeriod() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatNum(value) {
  const n = Number(value || 0);
  if (!Number.isFinite(n)) return '0';
  return Math.round(n).toLocaleString('en-US');
}

function statusOf(pct) {
  if (pct == null) return { tone: 'muted', label: 'No target' };
  if (pct >= 100) return { tone: 'good', label: 'On target' };
  if (pct >= 70) return { tone: 'warn', label: 'Behind' };
  return { tone: 'bad', label: 'Critical' };
}

function AchievedCell({ pct }) {
  const status = statusOf(pct);
  if (pct == null) {
    return <span className="tp-muted">No target</span>;
  }
  return (
    <span className={`tp-achieved tp-achieved--${status.tone}`}>
      <strong>{Math.round(pct)}%</strong>
      <small>{status.label}</small>
    </span>
  );
}

function TrendCell({ vs }) {
  const trend = vs?.trend || 'neutral';
  return <span className={`tp-trend tp-trend--${trend}`}>{vs?.text || '—'}</span>;
}

function TargetBar({ name, collected, target }) {
  const max = Math.max(collected || 0, target || 0, 1);
  const fill = Math.min(100, ((collected || 0) / max) * 100);
  const mark = target ? Math.min(100, (target / max) * 100) : 0;
  return (
    <div className="tp-bar">
      <div className="tp-bar__meta">
        <strong>{name}</strong>
        <span>
          {formatNum(collected)} <em>of {formatNum(target)}</em>
        </span>
      </div>
      <div className="tp-bar__track">
        <i style={{ width: `${fill}%` }} />
        {target ? <u style={{ left: `${mark}%` }} /> : null}
      </div>
    </div>
  );
}

const TeamPerformance = () => {
  const [view, setView] = useState('regions');
  const [period, setPeriod] = useState(currentPeriod);
  const [regionId, setRegionId] = useState('');
  const [search, setSearch] = useState('');
  const [staffDates, setStaffDates] = useState({
    date: '',
    start_date: '',
    end_date: '',
  });
  const [regionDates, setRegionDates] = useState({
    date: '',
    start_date: '',
    end_date: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const params = { period };
    if (regionId) params.region_id = regionId;
    const dateFilters = view === 'staff' ? staffDates : regionDates;
    if (dateFilters.date) params.date = dateFilters.date;
    else {
      if (dateFilters.start_date) params.start_date = dateFilters.start_date;
      if (dateFilters.end_date) params.end_date = dateFilters.end_date;
    }
    axiosInstance
      .get('/dashboard/fundraising-team-performance', { params })
      .then((res) => {
        if (cancelled) return;
        setData(res?.data?.data || null);
      })
      .catch((err) => {
        if (cancelled) return;
        setData(null);
        setError(
          err?.response?.data?.message ||
            err?.message ||
            'Failed to load team performance',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [period, regionId, view, staffDates, regionDates]);

  const applyDateChange = (setter) => (key, value) => {
    setter((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'date' && value) {
        next.start_date = '';
        next.end_date = '';
      }
      if ((key === 'start_date' || key === 'end_date') && value) {
        next.date = '';
      }
      return next;
    });
  };

  const handleStaffDateChange = applyDateChange(setStaffDates);
  const handleRegionDateChange = applyDateChange(setRegionDates);

  const clearStaffDates = () => {
    setStaffDates({ date: '', start_date: '', end_date: '' });
  };

  const clearRegionDates = () => {
    setRegionDates({ date: '', start_date: '', end_date: '' });
  };

  const activeDates = view === 'staff' ? staffDates : regionDates;
  const hasCustomDates = Boolean(
    activeDates.date || activeDates.start_date || activeDates.end_date,
  );

  const staffRows = useMemo(() => {
    const rows = Array.isArray(data?.staff) ? data.staff : [];
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      const hay = `${row.staff_name || ''} ${row.region || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [data, search]);

  const regionRows = Array.isArray(data?.regions) ? data.regions : [];
  const targetRows = Array.isArray(data?.collected_against_target)
    ? data.collected_against_target
    : [];

  const regionTotals = useMemo(() => {
    return regionRows.reduce(
      (acc, row) => {
        acc.collected += Number(row.collected || 0);
        acc.last += Number(row.last_month_collected || 0);
        acc.target += Number(row.target || 0);
        acc.active += Number(row.active_staff || 0);
        acc.boxes += Number(row.donation_boxes || 0);
        acc.offline += Number(row.offline_collections || 0);
        acc.boxAmt += Number(row.box_collections || 0);
        return acc;
      },
      {
        collected: 0,
        last: 0,
        target: 0,
        active: 0,
        boxes: 0,
        offline: 0,
        boxAmt: 0,
      },
    );
  }, [regionRows]);

  const staffTotals = useMemo(() => {
    return staffRows.reduce(
      (acc, row) => {
        acc.target += Number(row.target || 0);
        acc.collected += Number(row.total_collected || 0);
        acc.boxes += Number(row.boxes_collection || 0);
        acc.donors += Number(row.new_donors || 0);
        acc.activities += Number(row.activities || 0);
        return acc;
      },
      { target: 0, collected: 0, boxes: 0, donors: 0, activities: 0 },
    );
  }, [staffRows]);

  const monthlyChart = useMemo(() => {
    const year = data?.monthly_by_region?.year;
    return {
      year,
      labels: data?.monthly_by_region?.labels || [],
      series: data?.monthly_by_region?.series || [],
    };
  }, [data]);

  const totalsAchieved =
    regionTotals.target > 0
      ? (regionTotals.collected / regionTotals.target) * 100
      : null;
  const staffAchieved =
    staffTotals.target > 0
      ? (staffTotals.collected / staffTotals.target) * 100
      : null;

  return (
    <div className="tp-wrap">
      <div className="tp-toolbar">
        <div className="tp-subtabs" role="tablist" aria-label="Team performance views">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'regions'}
            className={`tp-subtab ${view === 'regions' ? 'is-active' : ''}`}
            onClick={() => setView('regions')}
          >
            Regions
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'staff'}
            className={`tp-subtab ${view === 'staff' ? 'is-active' : ''}`}
            onClick={() => setView('staff')}
          >
            Staff
          </button>
        </div>
        <div className="tp-toolbar__filters">
          <label className="tp-field">
            <span>Month</span>
            <input
              type="month"
              value={period}
              onChange={(e) => setPeriod(e.target.value || currentPeriod())}
            />
          </label>
          <label className="tp-field">
            <span>Region</span>
            <select
              value={regionId}
              onChange={(e) => setRegionId(e.target.value)}
            >
              <option value="">All regions</option>
              {(data?.regions_filter || []).map((region) => (
                <option key={region.id} value={String(region.id)}>
                  {region.name}
                </option>
              ))}
            </select>
          </label>
          <div className="tp-date-filter">
            <DateFilter
              filterKey="date"
              label="Specific Date"
              filters={activeDates}
              onFilterChange={
                view === 'staff' ? handleStaffDateChange : handleRegionDateChange
              }
            />
          </div>
          <div className="tp-date-filter tp-date-filter--range">
            <DateRangeFilter
              startKey="start_date"
              endKey="end_date"
              label="Date Range"
              filters={activeDates}
              onFilterChange={
                view === 'staff' ? handleStaffDateChange : handleRegionDateChange
              }
            />
          </div>
          {view === 'staff' ? (
            <label className="tp-field tp-field--search">
              <span>Find staff</span>
              <input
                type="search"
                placeholder="Name or region"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          ) : null}
          {hasCustomDates ? (
            <button
              type="button"
              className="tp-clear-dates"
              onClick={view === 'staff' ? clearStaffDates : clearRegionDates}
            >
              Clear dates
            </button>
          ) : null}
        </div>
      </div>

      {data?.period?.label ? (
        <p className="tp-period">
          Showing{' '}
          <strong>
            {data.period.staff_label || data.period.label}
          </strong>
          {view === 'regions' && data.period.previous_label
            ? ` · compared with ${data.period.previous_label}`
            : ''}
        </p>
      ) : null}

      {loading ? (
        <div className="tp-state">Loading team performance…</div>
      ) : error ? (
        <div className="tp-state tp-state--error">{error}</div>
      ) : view === 'staff' ? (
        <section className="tp-card">
          <div className="tp-card__head">
            <h2>Staff performance</h2>
            <p>
              One row per staff member. Collected is donation gifts plus box
              collections. Activities are donor interactions.
            </p>
          </div>
          <div className="tp-table-scroll">
            <table className="tp-table">
              <thead>
                <tr>
                  <th>Staff name</th>
                  <th>Region</th>
                  <th className="is-num">Target</th>
                  <th className="is-num">Collected</th>
                  <th>Collected achieved</th>
                  <th className="is-num">Boxes collection</th>
                  <th className="is-num">New donors</th>
                  <th className="is-num">Activities</th>
                </tr>
              </thead>
              <tbody>
                {staffRows.length ? (
                  staffRows.map((row) => (
                    <tr key={row.user_id}>
                      <td>
                        <strong>{row.staff_name}</strong>
                      </td>
                      <td>{row.region}</td>
                      <td className="is-num">{formatNum(row.target)}</td>
                      <td className="is-num">
                        <strong>{formatNum(row.total_collected)}</strong>
                      </td>
                      <td>
                        <AchievedCell pct={row.collected_achieved} />
                      </td>
                      <td className="is-num">{formatNum(row.boxes_collection)}</td>
                      <td className="is-num">{formatNum(row.new_donors)}</td>
                      <td className="is-num">{formatNum(row.activities)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="tp-empty">
                      No staff records for this period.
                    </td>
                  </tr>
                )}
              </tbody>
              {staffRows.length ? (
                <tfoot>
                  <tr>
                    <td colSpan={2}>
                      <strong>All staff</strong>
                    </td>
                    <td className="is-num">{formatNum(staffTotals.target)}</td>
                    <td className="is-num">{formatNum(staffTotals.collected)}</td>
                    <td>
                      <AchievedCell pct={staffAchieved} />
                    </td>
                    <td className="is-num">{formatNum(staffTotals.boxes)}</td>
                    <td className="is-num">{formatNum(staffTotals.donors)}</td>
                    <td className="is-num">{formatNum(staffTotals.activities)}</td>
                  </tr>
                </tfoot>
              ) : null}
            </table>
          </div>
        </section>
      ) : (
        <>
          <section className="tp-card">
            <div className="tp-card__head">
              <h2>Region offices</h2>
              <p>
                Offline and donation box collections by region. Online
                collections are not included.
              </p>
            </div>
            <div className="tp-table-scroll">
              <table className="tp-table">
                <thead>
                  <tr>
                    <th>Region</th>
                    <th className="is-num">Collected</th>
                    <th>Achieved</th>
                    <th>{hasCustomDates ? 'Vs previous period' : 'Vs last month'}</th>
                    <th className="is-num">Active staff</th>
                    <th className="is-num">Donation boxes</th>
                    <th className="is-num">Offline collections</th>
                    <th className="is-num">Box collections</th>
                  </tr>
                </thead>
                <tbody>
                  {regionRows.length ? (
                    regionRows.map((row) => (
                      <tr key={row.region_id}>
                        <td>
                          <strong>{row.region_name}</strong>
                        </td>
                        <td className="is-num">
                          <strong>{formatNum(row.collected)}</strong>
                          <small className="tp-sub">of {formatNum(row.target)}</small>
                        </td>
                        <td>
                          <AchievedCell pct={row.collected_against_target} />
                        </td>
                        <td>
                          <TrendCell vs={row.vs_last_month} />
                        </td>
                        <td className="is-num">{formatNum(row.active_staff)}</td>
                        <td className="is-num">{formatNum(row.donation_boxes)}</td>
                        <td className="is-num">
                          {formatNum(row.offline_collections)}
                        </td>
                        <td className="is-num">{formatNum(row.box_collections)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="tp-empty">
                        No region collections for this period.
                      </td>
                    </tr>
                  )}
                </tbody>
                {regionRows.length ? (
                  <tfoot>
                    <tr>
                      <td>
                        <strong>All regions</strong>
                      </td>
                      <td className="is-num">
                        <strong>{formatNum(regionTotals.collected)}</strong>
                        <small className="tp-sub">
                          of {formatNum(regionTotals.target)}
                        </small>
                      </td>
                      <td>
                        <AchievedCell pct={totalsAchieved} />
                      </td>
                      <td />
                      <td className="is-num">{formatNum(regionTotals.active)}</td>
                      <td className="is-num">{formatNum(regionTotals.boxes)}</td>
                      <td className="is-num">{formatNum(regionTotals.offline)}</td>
                      <td className="is-num">{formatNum(regionTotals.boxAmt)}</td>
                    </tr>
                  </tfoot>
                ) : null}
              </table>
            </div>
          </section>

          <section className="tp-card">
            <div className="tp-card__head">
              <h2>Collected against target</h2>
              <p>The vertical line marks the monthly target.</p>
            </div>
            <div className="tp-target-list">
              {targetRows.length ? (
                targetRows.map((row) => (
                  <TargetBar
                    key={row.region_id}
                    name={row.region_name}
                    collected={row.collected}
                    target={row.target}
                  />
                ))
              ) : (
                <div className="tp-empty">No region targets for this month.</div>
              )}
            </div>
          </section>

          <section className="tp-card">
            <div className="tp-card__head">
              <h2>Monthly collection by region</h2>
              <p>
                January to December {monthlyChart.year || ''}, Rs million.
              </p>
            </div>
            {monthlyChart.labels.length && monthlyChart.series.length ? (
              <div className="tp-chart">
                <MonthlyRegionLineChart
                  labels={monthlyChart.labels}
                  series={monthlyChart.series}
                />
              </div>
            ) : (
              <div className="tp-empty">No monthly collection data yet.</div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default TeamPerformance;
