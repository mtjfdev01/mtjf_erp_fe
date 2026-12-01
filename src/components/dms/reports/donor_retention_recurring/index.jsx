import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiEye } from 'react-icons/fi';
import Navbar from '../../../Navbar';
import Modal from '../../../common/Modal';
import Pagination from '../../../common/Pagination';
import ActionMenu from '../../../common/ActionMenu';
import ActionsColumnHeader from '../../../common/table/ActionsColumnHeader';
import ViewDonor from '../../donors/view';
import axios from '../../../../utils/axios';
import './donorRetentionRecurring.css';

const kpiValueClass = (tone) => {
  if (tone === 'green') return 'drr-kpi__value drr-kpi__value--green';
  if (tone === 'red') return 'drr-kpi__value drr-kpi__value--red';
  if (tone === 'amber') return 'drr-kpi__value drr-kpi__value--amber';
  if (tone === 'blue') return 'drr-kpi__value drr-kpi__value--blue';
  return 'drr-kpi__value';
};

const rfmToneClass = (tone) => `drr-rfm-card drr-rfm-card--${tone || 'slate'}`;

const barFillClass = (tone) => {
  if (tone === 'green') return 'drr-bar-fill drr-bar-fill--green';
  if (tone === 'indigo') return 'drr-bar-fill drr-bar-fill--indigo';
  return 'drr-bar-fill drr-bar-fill--blue';
};

const cohortCellClass = (pct) => {
  if (pct == null) return 'drr-cohort-cell drr-cohort-cell--empty';
  if (pct >= 30) return 'drr-cohort-cell drr-cohort-cell--hi';
  if (pct >= 20) return 'drr-cohort-cell drr-cohort-cell--mid';
  if (pct >= 12) return 'drr-cohort-cell drr-cohort-cell--lo';
  return 'drr-cohort-cell drr-cohort-cell--vlo';
};

const currentPeriodYm = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const periodOptions = () => {
  const opts = [];
  const now = new Date();
  for (let i = 0; i < 12; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
    opts.push({ value, label });
  }
  return opts;
};

const NEVER_AGE_CARD = {
  '0_7': 'never_age_0_7',
  '8_30': 'never_age_8_30',
  '31_90': 'never_age_31_90',
  '90_plus': 'never_age_90_plus',
};

const DonorRetentionRecurring = () => {
  const [period, setPeriod] = useState(currentPeriodYm);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailCard, setDetailCard] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailData, setDetailData] = useState(null);
  const [detailPage, setDetailPage] = useState(1);
  const [detailPageSize, setDetailPageSize] = useState(25);
  const [recordView, setRecordView] = useState(null);

  const fetchOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      setData(null);
      const params = new URLSearchParams();
      if (period) params.append('period', period);
      const res = await axios.get(
        `/dms/donor-retention-recurring?${params.toString()}`,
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
  }, [period]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const fetchCardDetails = useCallback(
    async (card, page = 1, pageSize = 25) => {
      if (!card) return;
      try {
        setDetailLoading(true);
        setDetailError('');
        const params = new URLSearchParams();
        params.append('card', card);
        if (period) params.append('period', period);
        params.append('page', String(page));
        params.append('pageSize', String(pageSize));
        const res = await axios.get(
          `/dms/donor-retention-recurring/details?${params.toString()}`,
        );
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
    [period],
  );

  useEffect(() => {
    if (!detailOpen || !detailCard) return;
    fetchCardDetails(detailCard, detailPage, detailPageSize);
  }, [detailOpen, detailCard, detailPage, detailPageSize, fetchCardDetails]);

  const openCardDetails = (card) => {
    if (!card) return;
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
    if (!row?.donor_id) return;
    setRecordView({
      type: 'donor',
      id: row.donor_id,
      title: row.donor_name
        ? `Donor Journey · ${row.donor_name}`
        : `Donor Journey · #${row.donor_id}`,
    });
  };

  const getRowActions = (row) => [
    {
      icon: <FiEye />,
      label: 'View Journey',
      color: '#45cc49',
      onClick: () => openRecordView(row),
      visible: Boolean(row?.donor_id),
    },
  ];

  const retentionCards = data?.retention_cards || {};
  const rfm = data?.rfm_segments || {};
  const plan = data?.plan_health || {};
  const planCards = plan.cards || {};
  const promised = plan.promised_vs_actual || {};
  const funnel = plan.installment_funnel || {};
  const neverAge = plan.never_paid_by_age || {};
  const methods = plan.activation_by_method || {};
  const weekly = data?.weekly_activation || {};
  const cohort = data?.cohort_retention || {};

  const retentionOrder = [
    'retention_12m',
    'lapsed_ly',
    'new_donors',
    'reactivated',
    'avg_ltv',
  ];
  const planOrder = [
    'registered_plans',
    'paying_plans',
    'never_paid',
    'committed_monthly',
    'collected_in_period',
    'collected_this_month',
    'awaiting_first',
  ];

  const funnelMax = Math.max(
    1,
    ...(funnel.items || []).map((i) => Number(i.count || 0)),
  );
  const weekMax = Number(weekly.max || 1);
  const neverPaidTotal = (neverAge.items || []).reduce(
    (sum, item) => sum + Number(item.count || 0),
    0,
  );
  const methodTone = (pct) => {
    if (Number(pct) >= 75) return 'green';
    if (Number(pct) >= 40) return 'amber';
    return 'red';
  };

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

    if (value == null || value === '') return <span className="drr-detail-empty">—</span>;

    if (isAmountCol(col.key)) {
      return <span className="drr-detail-amount">{String(value)}</span>;
    }

    if (col.key === 'status') {
      return <span className="drr-detail-pill">{String(value)}</span>;
    }

    if (col.key === 'last_gift' || col.key === 'first_gift' || col.key === 'created_at' || col.key === 'paid_on') {
      return <span className="drr-detail-date">{String(value)}</span>;
    }

    return String(value);
  };

  return (
    <>
      <Navbar />
      <div className="drr-container">
        <div className="drr-wrap">
          <div className="drr-header">
            <div>
              <div className="drr-title-row">
                <h1>{data?.title || 'Donor Retention & Recurring'}</h1>
                {data?.badge ? (
                  <span className="drr-badge">{data.badge}</span>
                ) : null}
              </div>
              <p className="drr-subtitle">
                {data?.subtitle ||
                  'Who keeps giving, who is slipping away, and recurring plan health'}
              </p>
            </div>
            <div className="drr-filters">
              <div className="drr-control">
                <label htmlFor="drr-period">Period</label>
                <select
                  id="drr-period"
                  className="drr-select"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  disabled={loading}
                >
                  {periodOptions().map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {loading && <div className="drr-loading">Loading overview…</div>}
          {!loading && error ? <div className="drr-error">{error}</div> : null}

          {!loading && !error && data ? (
            <>
              <div className="drr-kpis">
                {retentionOrder.map((key) => {
                  const card = retentionCards[key];
                  if (!card) return null;
                  return (
                    <button
                      type="button"
                      className="drr-kpi drr-kpi--clickable"
                      key={key}
                      onClick={() => openCardDetails(key)}
                    >
                      <p className="drr-kpi__title">{card.title}</p>
                      <p className={kpiValueClass(card.value_tone)}>
                        {card.value}
                      </p>
                      <div className="drr-kpi__footer">{card.footer}</div>
                    </button>
                  );
                })}
              </div>

              <div className="drr-section">
                <h2 className="drr-section__title">{rfm.title}</h2>
                <p className="drr-section__subtitle">{rfm.subtitle}</p>
                <div className="drr-rfm">
                  {(rfm.items || []).map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className={`${rfmToneClass(item.tone)} drr-rfm-card--clickable`}
                      onClick={() => openCardDetails(`rfm_${item.id}`)}
                    >
                      <p className="drr-rfm-card__title">{item.title}</p>
                      <p className="drr-rfm-card__criteria">{item.criteria}</p>
                      <div className="drr-rfm-card__count">{item.count}</div>
                      <div className="drr-rfm-card__amount">
                        {item.amount_formatted}
                      </div>
                      <div className="drr-rfm-card__action">
                        → {item.action}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="drr-section">
                <h2 className="drr-section__title">{plan.title}</h2>
                <p className="drr-section__subtitle">{plan.subtitle}</p>
                <div className="drr-kpis drr-kpis--7">
                  {planOrder.map((key) => {
                    const card = planCards[key];
                    if (!card) return null;
                    return (
                      <button
                        type="button"
                        className="drr-kpi drr-kpi--clickable"
                        key={key}
                        onClick={() => openCardDetails(key)}
                      >
                        <p className="drr-kpi__title">{card.title}</p>
                        <p className={kpiValueClass(card.value_tone)}>
                          {card.value}
                        </p>
                        <div className="drr-kpi__footer">{card.footer}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="drr-grid-2">
                  <section className="drr-card">
                    <h3 className="drr-section__title">
                      {promised.title || 'Promised vs actually coming in'}
                    </h3>
                    {(promised.items || []).map((item) => (
                      <div className="drr-bar-row" key={item.id}>
                        <div className="drr-bar-row__top">
                          <span>{item.label}</span>
                          <strong>{item.amount_formatted}</strong>
                        </div>
                        <div className="drr-bar-track">
                          <div
                            className={barFillClass(item.tone)}
                            style={{
                              width: `${Math.min(100, Number(item.bar_pct || 0))}%`,
                            }}
                          />
                        </div>
                        {item.footnote ? (
                          <div className="drr-bar-row__note">{item.footnote}</div>
                        ) : null}
                      </div>
                    ))}
                  </section>

                  <section className="drr-card">
                    <h3 className="drr-section__title">
                      {funnel.title || 'Installment funnel'}
                    </h3>
                    <div className="drr-funnel">
                      {(funnel.items || []).map((item) => (
                        <div className="drr-funnel-row" key={item.id}>
                          <span>{item.label}</span>
                          <div className="drr-funnel-track">
                            <div
                              className="drr-funnel-fill"
                              style={{
                                width: `${Math.max(
                                  8,
                                  (Number(item.count || 0) / funnelMax) * 100,
                                )}%`,
                              }}
                            >
                              {Number(item.count || 0).toLocaleString('en-US')}
                            </div>
                          </div>
                          <span className="drr-funnel-drop">
                            {item.drop_pct != null ? `↓ ${item.drop_pct}%` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                <div className="drr-grid-2">
                  <section className="drr-card drr-action-card">
                    <h3 className="drr-section__title">
                      {neverPaidTotal.toLocaleString('en-US')}{' '}
                      {neverAge.title?.toLowerCase() || 'never-paid plans, by age'}
                    </h3>
                    <p className="drr-section__subtitle">
                      Days since sign-up · each bucket has its own action
                    </p>
                    <div className="drr-age-list">
                      {(neverAge.items || []).map((item) => (
                        <button
                          type="button"
                          className={`drr-age-item drr-age-item--${item.id} drr-age-item--clickable`}
                          key={item.id}
                          onClick={() =>
                            openCardDetails(NEVER_AGE_CARD[item.id] || `never_age_${item.id}`)
                          }
                        >
                          <div className="drr-age-item__top">
                            <strong>{item.label}</strong>
                            <span>
                              {Number(item.count || 0).toLocaleString('en-US')} plans
                              {' · '}
                              {item.amount_formatted}
                            </span>
                          </div>
                          <div className="drr-age-item__action">→ {item.action}</div>
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className="drr-card drr-action-card">
                    <h3 className="drr-section__title">
                      {methods.title || 'Activation by payment method'}
                    </h3>
                    <p className="drr-section__subtitle">
                      Plans that paid at least once · plans registered
                    </p>
                    {(methods.items || []).length === 0 ? (
                      <p className="drr-empty">No method data.</p>
                    ) : (
                      <div className="drr-method-list">
                        {(methods.items || []).map((item) => (
                        <div
                          className={`drr-method-row drr-method-row--${methodTone(
                            item.success_pct,
                          )}`}
                          key={item.id}
                        >
                          <div className="drr-method-row__top">
                            <strong>{item.method}</strong>
                            <span>
                              {item.paying} of {item.registered} ·{' '}
                              <strong>{item.success_pct}%</strong>
                            </span>
                          </div>
                          <div className="drr-bar-track">
                            <div
                              className="drr-bar-fill"
                              style={{
                                width: `${Math.min(100, Number(item.bar_pct || 0))}%`,
                              }}
                            />
                          </div>
                        </div>
                        ))}
                      </div>
                    )}
                    <div className="drr-method-note">{methods.subtitle}</div>
                  </section>
                </div>
              </div>

              <div className="drr-grid-2 drr-section">
                <section className="drr-card">
                  <h3 className="drr-section__title">{weekly.title}</h3>
                  <p className="drr-section__subtitle">{weekly.subtitle}</p>
                  <div className="drr-legend">
                    <span>
                      <i className="drr-legend__signed" /> Signed up
                    </span>
                    <span>
                      <i className="drr-legend__paid" /> Paid 1st
                    </span>
                  </div>
                  <div className="drr-week-chart">
                    {(weekly.items || []).map((w) => (
                      <div className="drr-week-col" key={w.id}>
                        <div className="drr-week-bars">
                          <div
                            className="drr-week-bar drr-week-bar--signed"
                            style={{
                              height: `${Math.max(
                                4,
                                (Number(w.signed_up || 0) / weekMax) * 100,
                              )}%`,
                            }}
                            title={`Signed ${w.signed_up}`}
                          />
                          <div
                            className="drr-week-bar drr-week-bar--paid"
                            style={{
                              height: `${Math.max(
                                4,
                                (Number(w.paid_first || 0) / weekMax) * 100,
                              )}%`,
                            }}
                            title={`Paid 1st ${w.paid_first}`}
                          />
                        </div>
                        <div className="drr-week-label">{w.label}</div>
                        <div className="drr-week-pct">{w.conversion_pct}%</div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="drr-card">
                  <h3 className="drr-section__title">What this tells management</h3>
                  <ul className="drr-insights">
                    {(weekly.insights || []).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </section>
              </div>

              <div className="drr-section">
                <section className="drr-card">
                  <h3 className="drr-section__title">{cohort.title}</h3>
                  <p className="drr-section__subtitle">{cohort.subtitle}</p>
                  {(cohort.rows || []).length === 0 ? (
                    <p className="drr-empty">No cohort data yet.</p>
                  ) : (
                    <table className="drr-cohort">
                      <thead>
                        <tr>
                          <th className="drr-cohort__label">First gift</th>
                          {(cohort.columns || []).map((c) => (
                            <th key={c}>{c}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(cohort.rows || []).map((row) => (
                          <tr key={row.id}>
                            <td className="drr-cohort__label">{row.label}</td>
                            {(row.cells || []).map((pct, idx) => (
                              <td key={`${row.id}-${idx}`}>
                                <span className={cohortCellClass(pct)}>
                                  {pct == null ? '—' : `${pct}%`}
                                </span>
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
              </div>
            </>
          ) : null}
        </div>
      </div>

      <Modal
        open={detailOpen}
        onClose={closeCardDetails}
        title={recordView?.title || detailData?.title || 'Card details'}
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
              <div className="drr-detail-record__embed">
                <ViewDonor
                  embedded
                  embeddedDonorId={recordView.id}
                  onBack={() => setRecordView(null)}
                />
              </div>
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
                        <span>
                          {detailData?.entity === 'plan' ? 'Records' : 'Donors'}
                        </span>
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
                              <tr key={row.donor_id || row.plan_id || idx}>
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
    </>
  );
};

export default DonorRetentionRecurring;
