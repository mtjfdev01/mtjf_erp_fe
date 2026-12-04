import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axiosInstance from '../../../../../utils/axios';
import Navbar from '../../../../Navbar';
import PageHeader from '../../../../common/PageHeader';
import { useAuth } from '../../../../../context/AuthContext';
import { hasPermission } from '../../../../../utils/permissions';
import { formatAmount, formatDate, progressPct } from '../../constants';

const ViewCrowdfundingFundraiser = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { permissions } = useAuth();
  const [row, setRow] = useState(null);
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

  useEffect(() => {
    if (!canView || !id) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const res = await axiosInstance.get(`/dms/crowd-funding/fundraisers/${id}`);
        if (!res.data?.success) throw new Error(res.data?.message || 'Failed to load');
        if (!cancelled) setRow(res.data.data);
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

  const approve = async () => {
    try {
      const res = await axiosInstance.post(`/dms/crowd-funding/fundraisers/${id}/approve`);
      if (res.data?.data) setRow(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Approve failed');
    }
  };

  if (canView === null || loading) {
    return (
      <>
        <Navbar />
        <div className="form-content">
          <PageHeader
            title="Fundraiser"
            showBackButton
            onBackClick={() => navigate('/dms/crowd-funding/fundraisers/list')}
          />
          <div className="loading">Loading...</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="form-content">
        <PageHeader
          title={row?.display_name || 'Fundraiser'}
          showBackButton
          onBackClick={() => navigate('/dms/crowd-funding/fundraisers/list')}
          showEdit={canUpdate}
          editPath={`/dms/crowd-funding/fundraisers/edit/${id}`}
        />
        {error && <div className="status-message status-message--error">{error}</div>}
        {row && (
          <div className="form-section">
            <div className="form-grid-2">
              <div><strong>Status:</strong> {row.status}</div>
              <div><strong>Share code:</strong> <code>{row.share_code}</code></div>
              <div><strong>Slug:</strong> {row.slug}</div>
              <div>
                <strong>Campaign:</strong>{' '}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => navigate(`/dms/crowd-funding/view/${row.campaign_id}`)}
                >
                  {row.campaign?.title || row.campaign_id}
                </button>
              </div>
              <div><strong>Email:</strong> {row.email || '—'}</div>
              <div><strong>Phone:</strong> {row.phone || '—'}</div>
              <div><strong>Goal:</strong> {formatAmount(row.goal_amount)}</div>
              <div>
                <strong>Raised:</strong> {formatAmount(row.raised_amount)} (
                {progressPct(row.raised_amount, row.goal_amount)}%)
              </div>
              <div><strong>Donors:</strong> {row.donor_count ?? 0}</div>
              <div><strong>Created:</strong> {formatDate(row.created_at)}</div>
              {row.campaign?.beneficiary && (
                <div>
                  <strong>Beneficiary:</strong> {row.campaign.beneficiary.full_name}
                </div>
              )}
            </div>
            {row.personal_message && (
              <div style={{ marginTop: 16, whiteSpace: 'pre-wrap' }}>
                <strong>Personal message</strong>
                <p>{row.personal_message}</p>
              </div>
            )}
            {row.rejection_reason && (
              <div className="status-message status-message--error" style={{ marginTop: 12 }}>
                Rejection reason: {row.rejection_reason}
              </div>
            )}
            {canUpdate && row.status === 'pending' && (
              <div className="form-actions" style={{ marginTop: 16 }}>
                <button type="button" className="btn btn-primary" onClick={approve}>
                  Approve fundraiser
                </button>
              </div>
            )}
            <div style={{ marginTop: 16, fontSize: 13, opacity: 0.8 }}>
              Public donate attribution fields:{' '}
              <code>crowdfunding_campaign_id={row.campaign_id}</code>,{' '}
              <code>crowdfunding_fundraiser_id={row.id}</code>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default ViewCrowdfundingFundraiser;
