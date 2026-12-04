import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axiosInstance from '../../../../utils/axios';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';
import { useAuth } from '../../../../context/AuthContext';
import { hasPermission } from '../../../../utils/permissions';
import { formatAmount, formatDate, progressPct } from '../constants';

const ViewCrowdfundingCampaign = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { permissions } = useAuth();
  const [row, setRow] = useState(null);
  const [fundraisers, setFundraisers] = useState([]);
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const canView = useMemo(() => {
    if (!permissions) return null;
    return (
      permissions.super_admin === true ||
      permissions.fund_raising_manager === true ||
      hasPermission(permissions, 'fund_raising', 'crowd_funding', 'view') ||
      hasPermission(permissions, 'fund_raising', 'crowd_funding', 'list_view')
    );
  }, [permissions]);

  const canUpdate =
    permissions?.super_admin === true ||
    permissions?.fund_raising_manager === true ||
    hasPermission(permissions, 'fund_raising', 'crowd_funding', 'update');

  const canCreate =
    permissions?.super_admin === true ||
    permissions?.fund_raising_manager === true ||
    hasPermission(permissions, 'fund_raising', 'crowd_funding', 'create');

  useEffect(() => {
    if (!canView || !id) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const [campRes, fundRes, donRes] = await Promise.all([
          axiosInstance.get(`/dms/crowd-funding/campaigns/${id}`),
          axiosInstance.get('/dms/crowd-funding/fundraisers', {
            params: { campaign_id: id, pageSize: 20 },
          }),
          axiosInstance.get(`/dms/crowd-funding/campaigns/${id}/donations`, {
            params: { pageSize: 10 },
          }),
        ]);
        if (cancelled) return;
        if (!campRes.data?.success) {
          throw new Error(campRes.data?.message || 'Failed to load');
        }
        setRow(campRes.data.data);
        setFundraisers(Array.isArray(fundRes.data?.data) ? fundRes.data.data : []);
        setDonations(Array.isArray(donRes.data?.data) ? donRes.data.data : []);
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || err.message || 'Failed to load');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, canView]);

  if (canView === null || loading) {
    return (
      <>
        <Navbar />
        <div className="form-content">
          <PageHeader title="Crowdfunding Campaign" showBackButton onBackClick={() => navigate('/dms/crowd-funding/list')} />
          <div className="loading">Loading...</div>
        </div>
      </>
    );
  }

  if (!canView) {
    return (
      <>
        <Navbar />
        <div className="form-content">
          <PageHeader title="Crowdfunding Campaign" showBackButton onBackClick={() => navigate('/dms/crowd-funding/list')} />
          <div className="status-message status-message--error">No permission to view.</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="form-content">
        <PageHeader
          title={row?.title || 'Crowdfunding Campaign'}
          showBackButton
          onBackClick={() => navigate('/dms/crowd-funding/list')}
          showEdit={canUpdate}
          editPath={`/dms/crowd-funding/edit/${id}`}
          showAdd={canCreate}
          addPath={`/dms/crowd-funding/fundraisers/add?campaign_id=${id}`}
          addTitle="Add Fundraiser"
        />

        {error && <div className="status-message status-message--error">{error}</div>}

        {row && (
          <>
            <div className="form-section">
              <div className="form-grid-2">
                <div><strong>Status:</strong> {row.status}</div>
                <div><strong>Slug:</strong> {row.slug}</div>
                <div><strong>Goal:</strong> {formatAmount(row.goal_amount, row.currency)}</div>
                <div>
                  <strong>Raised:</strong> {formatAmount(row.raised_amount, row.currency)}{' '}
                  ({progressPct(row.raised_amount, row.goal_amount)}%)
                </div>
                <div><strong>Donors:</strong> {row.donor_count ?? 0}</div>
                <div><strong>Fundraisers:</strong> {row.fundraiser_count ?? 0}</div>
                <div><strong>Start:</strong> {formatDate(row.start_at)}</div>
                <div><strong>End:</strong> {formatDate(row.end_at)}</div>
                <div>
                  <strong>Beneficiary:</strong>{' '}
                  {row.beneficiary?.full_name ? (
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => navigate(`/dms/aid/people/view/${row.beneficiary_id}`)}
                    >
                      {row.beneficiary.full_name}
                    </button>
                  ) : (
                    '—'
                  )}
                </div>
                <div>
                  <strong>Open P2P signup:</strong>{' '}
                  {row.allow_open_fundraisers ? 'Yes' : 'No'}
                </div>
                <div>
                  <strong>Approval required:</strong>{' '}
                  {row.require_fundraiser_approval ? 'Yes' : 'No'}
                </div>
                <div><strong>Featured:</strong> {row.is_featured ? 'Yes' : 'No'}</div>
              </div>
              {row.summary && (
                <p style={{ marginTop: 16 }}><strong>Summary:</strong> {row.summary}</p>
              )}
              {row.story && (
                <div style={{ marginTop: 12, whiteSpace: 'pre-wrap' }}>
                  <strong>Story</strong>
                  <p>{row.story}</p>
                </div>
              )}
            </div>

            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 className="form-section-title">Fundraisers</h3>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() =>
                    navigate(`/dms/crowd-funding/fundraisers/list?campaign_id=${id}`)
                  }
                >
                  View all
                </button>
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Share code</th>
                    <th>Status</th>
                    <th>Raised</th>
                  </tr>
                </thead>
                <tbody>
                  {fundraisers.length === 0 ? (
                    <tr><td colSpan={4} className="empty-state">No fundraisers yet</td></tr>
                  ) : (
                    fundraisers.map((f) => (
                      <tr
                        key={f.id}
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate(`/dms/crowd-funding/fundraisers/view/${f.id}`)}
                      >
                        <td>{f.display_name}</td>
                        <td>{f.share_code}</td>
                        <td>{f.status}</td>
                        <td>{formatAmount(f.raised_amount, row.currency)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="form-section">
              <h3 className="form-section-title">Recent attributed donations</h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Donor</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {donations.length === 0 ? (
                    <tr><td colSpan={5} className="empty-state">No donations linked yet</td></tr>
                  ) : (
                    donations.map((d) => (
                      <tr key={d.id}>
                        <td>{d.id}</td>
                        <td>{d.donor?.name || '—'}</td>
                        <td>{formatAmount(d.paid_amount ?? d.amount, d.currency || row.currency)}</td>
                        <td>{d.status}</td>
                        <td>{formatDate(d.date || d.created_at)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </>
  );
};

export default ViewCrowdfundingCampaign;
