import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FiDownload } from 'react-icons/fi';
import Navbar from '../../../Navbar';
import axios from '../../../../utils/axios';
import {
  DateFilter,
  DateRangeFilter,
  DropdownFilter,
} from '../../../common/filters';
import './managementOverview.css';

const valueToneClass = (tone) => {
  if (tone === 'green') return 'mo-kpi__value mo-kpi__value--green';
  if (tone === 'amber') return 'mo-kpi__value mo-kpi__value--amber';
  if (tone === 'red') return 'mo-kpi__value mo-kpi__value--red';
  if (tone === 'blue') return 'mo-kpi__value mo-kpi__value--blue';
  return 'mo-kpi__value';
};

const deltaClass = (trend) => {
  if (trend === 'up') return 'mo-kpi__delta mo-kpi__delta--up';
  if (trend === 'down') return 'mo-kpi__delta mo-kpi__delta--down';
  return 'mo-kpi__delta';
};

const EMPTY_SLICE_FILTERS = {
  date: '',
  start_date: '',
  end_date: '',
  region_id: '',
  district_id: '',
  city_id: '',
  user_id: '',
};

const ManagementOverview = () => {
  const [project, setProject] = useState('all');
  const [sliceFilters, setSliceFilters] = useState(EMPTY_SLICE_FILTERS);
  const [filterOptions, setFilterOptions] = useState({
    regions: [],
    districts: [],
    cities: [],
    users: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);

  const handleSliceFilterChange = (key, value) => {
    setSliceFilters((prev) => {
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

  const districtOptions = useMemo(() => {
    const regionId = String(sliceFilters.region_id || '');
    return (filterOptions.districts || [])
      .filter((d) => !regionId || String(d.region_id) === regionId)
      .map((d) => ({ value: String(d.id), label: d.name }));
  }, [filterOptions.districts, sliceFilters.region_id]);

  const cityOptions = useMemo(() => {
    const districtId = String(sliceFilters.district_id || '');
    const regionId = String(sliceFilters.region_id || '');
    return (filterOptions.cities || [])
      .filter((c) => {
        if (districtId) return String(c.district_id) === districtId;
        if (regionId) return String(c.region_id) === regionId;
        return true;
      })
      .map((c) => ({ value: String(c.id), label: c.name }));
  }, [filterOptions.cities, sliceFilters.district_id, sliceFilters.region_id]);

  useEffect(() => {
    let cancelled = false;
    axios
      .get('/dms/management-overview/filters')
      .then((res) => {
        if (cancelled) return;
        const payload = res?.data?.data || {};
        setFilterOptions({
          regions: Array.isArray(payload.regions) ? payload.regions : [],
          districts: Array.isArray(payload.districts) ? payload.districts : [],
          cities: Array.isArray(payload.cities) ? payload.cities : [],
          users: (Array.isArray(payload.users) ? payload.users : []).filter(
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
  }, []);

  const fetchOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      setData(null);
      const params = new URLSearchParams();
      params.append('project', project);
      if (sliceFilters.date) params.append('date', sliceFilters.date);
      if (sliceFilters.start_date) params.append('start_date', sliceFilters.start_date);
      if (sliceFilters.end_date) params.append('end_date', sliceFilters.end_date);
      if (sliceFilters.region_id) params.append('region_id', sliceFilters.region_id);
      if (sliceFilters.district_id) params.append('district_id', sliceFilters.district_id);
      if (sliceFilters.city_id) params.append('city_id', sliceFilters.city_id);
      if (sliceFilters.user_id) params.append('user_id', sliceFilters.user_id);
      const res = await axios.get(
        `/dms/management-overview?${params.toString()}`,
      );
      if (res.data?.success && res.data?.data) {
        setData(res.data.data);
      } else {
        setError(res.data?.message || 'Could not load overview.');
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err.message ||
          'Could not load overview.',
      );
    } finally {
      setLoading(false);
    }
  }, [project, sliceFilters]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const view = data || {};
  const cards = view.cards || {};
  const trend = view.monthly_trend || {};
  const channels = view.raised_by_channel || {};
  const projects = view.funds_by_project || {};

  const chartMax = useMemo(() => {
    const totals = (trend.completed || []).map(
      (c, i) => Number(c || 0) + Number(trend.pending?.[i] || 0),
    );
    return Math.max(1, ...totals, 1);
  }, [trend]);

  const kpiOrder = [
    'raised_completed',
    'pending_verification',
    'failed_online',
    'registered_donors',
    'recurring_run_rate',
  ];

  const handleExportPdf = () => {
    window.print();
  };

  return (
    <>
      <Navbar />
      <div className="mo-container">
        <div className="mo-wrap">
          <div className="mo-header">
            <div>
              <div className="mo-title-row">
                <h1>Management Overview</h1>
              </div>
              <p className="mo-subtitle">
                {view.subtitle || 'Fundraising overview'}
              </p>
            </div>

            <div className="mo-filters">
              <div className="mo-control">
                <label htmlFor="mo-project">Project</label>
                <select
                  id="mo-project"
                  className="mo-select"
                  value={project}
                  onChange={(e) => setProject(e.target.value)}
                >
                  <option value="all">All projects</option>
                  <option value="general">General Donation</option>
                  <option value="health">Health</option>
                  <option value="education">Education</option>
                  <option value="clean_water">Clean Water</option>
                </select>
              </div>
              <DateFilter
                filterKey="date"
                label="Specific Date"
                filters={sliceFilters}
                onFilterChange={handleSliceFilterChange}
              />
              <DateRangeFilter
                startKey="start_date"
                endKey="end_date"
                label="Date Range"
                filters={sliceFilters}
                onFilterChange={handleSliceFilterChange}
              />
              <DropdownFilter
                filterKey="region_id"
                label="Region"
                placeholder="All regions"
                data={(filterOptions.regions || []).map((r) => ({
                  value: String(r.id),
                  label: r.name,
                }))}
                filters={sliceFilters}
                onFilterChange={handleSliceFilterChange}
              />
              <DropdownFilter
                filterKey="district_id"
                label="District"
                placeholder="All districts"
                data={districtOptions}
                filters={sliceFilters}
                onFilterChange={handleSliceFilterChange}
              />
              <DropdownFilter
                filterKey="city_id"
                label="City"
                placeholder="All cities"
                data={cityOptions}
                filters={sliceFilters}
                onFilterChange={handleSliceFilterChange}
              />
              <DropdownFilter
                filterKey="user_id"
                label="Fund Raising User"
                placeholder="All Fund Raising users"
                data={(filterOptions.users || []).map((u) => ({
                  value: String(u.id),
                  label: u.name,
                }))}
                filters={sliceFilters}
                onFilterChange={handleSliceFilterChange}
              />
              <button
                type="button"
                className="mo-export-btn"
                onClick={handleExportPdf}
              >
                <FiDownload size={15} />
                Export PDF
              </button>
            </div>
          </div>

          {loading && <div className="mo-loading">Loading overview…</div>}
          {!loading && error ? <div className="mo-error">{error}</div> : null}

          {!loading && !error && data ? (
            <>
          <div className="mo-kpis">
            {kpiOrder.map((key) => {
              const card = cards[key];
              if (!card) return null;
              return (
                <div className="mo-kpi" key={key}>
                  <p className="mo-kpi__title">{card.title}</p>
                  <p className={valueToneClass(card.value_tone)}>{card.value}</p>
                  <p className={deltaClass(card.delta_trend)}>{card.delta}</p>
                  <div className="mo-kpi__footer">{card.footer}</div>
                </div>
              );
            })}
          </div>

          <div className="mo-main-grid">
            <section className="mo-card">
              <h2 className="mo-card__title">{trend.title}</h2>
              <p className="mo-card__subtitle">{trend.subtitle}</p>
              <div className="mo-legend">
                <span className="mo-legend__item">
                  <i className="mo-legend__swatch mo-legend__swatch--completed" />
                  Completed
                </span>
                <span className="mo-legend__item">
                  <i className="mo-legend__swatch mo-legend__swatch--pending" />
                  Pending
                </span>
              </div>
              <div className="mo-chart" aria-label="Monthly collection trend">
                {(trend.months || []).map((month, idx) => {
                  const completed = Number(trend.completed?.[idx] || 0);
                  const pending = Number(trend.pending?.[idx] || 0);
                  const total = completed + pending;
                  const completedPct = (completed / chartMax) * 100;
                  const pendingPct = (pending / chartMax) * 100;
                  const topLabel = trend.labels?.[idx] ?? Math.round(total);
                  return (
                    <div className="mo-chart__col" key={`${month}-${idx}`}>
                      <div className="mo-chart__label-top">{topLabel}</div>
                      <div
                        className="mo-chart__stack"
                        style={{ height: `${Math.max(4, (total / chartMax) * 100)}%` }}
                      >
                        <div
                          className="mo-chart__seg--completed"
                          style={{ height: `${(completedPct / Math.max(0.01, completedPct + pendingPct)) * 100}%` }}
                        />
                        <div
                          className="mo-chart__seg--pending"
                          style={{ height: `${(pendingPct / Math.max(0.01, completedPct + pendingPct)) * 100}%` }}
                        />
                      </div>
                      <div className="mo-chart__month">{month}</div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="mo-card">
              <h2 className="mo-card__title">{channels.title}</h2>
              <p className="mo-card__subtitle">{channels.subtitle}</p>
              <div className="mo-bars">
                {(channels.items || []).map((item) => (
                  <div className="mo-bar-row" key={item.id || item.label}>
                    <div className="mo-bar-row__label">{item.label}</div>
                    <div className="mo-bar-track">
                      <div
                        className="mo-bar-fill"
                        style={{ width: `${Math.min(100, item.bar_pct || 0)}%` }}
                      />
                    </div>
                    <div className="mo-bar-row__amount">
                      {item.amount_formatted}
                    </div>
                    <div className="mo-bar-row__pct">{item.share_pct}%</div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="mo-card mo-projects">
            <h2 className="mo-card__title">{projects.title}</h2>
            <p className="mo-card__subtitle">{projects.subtitle}</p>
            <div className="mo-bars">
              {(projects.items || []).map((item) => (
                <div className="mo-bar-row" key={item.id || item.label}>
                  <div className="mo-bar-row__label">{item.label}</div>
                  <div className="mo-bar-track">
                    <div
                      className={`mo-bar-fill${
                        item.tone === 'amber' ? ' mo-bar-fill--amber' : ''
                      }`}
                      style={{ width: `${Math.min(100, item.bar_pct || 0)}%` }}
                    />
                  </div>
                  <div className="mo-bar-row__amount">
                    {item.amount_formatted}
                  </div>
                </div>
              ))}
            </div>
          </section>
            </>
          ) : null}
        </div>
      </div>
    </>
  );
};

export default ManagementOverview;
