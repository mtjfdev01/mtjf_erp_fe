import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import axiosInstance from '../../../../utils/axios';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';
import ConfirmationModal from '../../../common/ConfirmationModal';
import { useAuth } from '../../../../context/AuthContext';
import {
  canAccessDonorMergesModule,
  hasPermission,
  isSuperAdmin,
} from '../../../../utils/permissions';
import '../donorMerges.css';

const DonorMergeView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { permissions, user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [unmergeOpen, setUnmergeOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const canView = useMemo(
    () => canAccessDonorMergesModule(permissions, user),
    [permissions, user],
  );

  const canUnmerge = useMemo(() => {
    const role = String(user?.role || '').toLowerCase();
    return (
      isSuperAdmin(permissions) ||
      role === 'super_admin' ||
      permissions?.fund_raising_manager === true ||
      role === 'fund_raising_manager' ||
      hasPermission(permissions, 'fund_raising', 'donor_merges', 'unmerge')
    );
  }, [permissions, user]);

  const load = async () => {
    if (!canView) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await axiosInstance.get(`/donor-merges/${id}`);
      if (res.data?.success) {
        setData(res.data.data);
        setError('');
      } else {
        setError(res.data?.message || 'Failed to load merge');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load merge');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, canView]);

  const doUnmerge = async () => {
    try {
      setBusy(true);
      const res = await axiosInstance.post(`/donor-merges/${id}/unmerge`);
      if (res.data?.success) {
        toast.success('Unmerged successfully');
        setData(res.data.data);
      } else {
        toast.error(res.data?.message || 'Unmerge failed');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unmerge failed');
    } finally {
      setBusy(false);
      setUnmergeOpen(false);
    }
  };

  if (!canView) {
    return (
      <>
        <Navbar />
        <div className="form-content">
          <PageHeader
            title="Merge record"
            backPath="/dms/donor-merges/list"
            showAdd={false}
          />
          <div className="error-message">
            You do not have permission to view donor merges.
          </div>
        </div>
      </>
    );
  }

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="form-content">
          <p>Loading…</p>
        </div>
      </>
    );
  }

  if (error || !data) {
    return (
      <>
        <Navbar />
        <div className="form-content">
          <PageHeader
            title="Merge record"
            backPath="/dms/donor-merges/list"
            showAdd={false}
          />
          <div className="error-message">{error || 'Not found'}</div>
        </div>
      </>
    );
  }

  const moved = data.moved_records || {};

  return (
    <>
      <Navbar />
      <div className="form-content dm-merge">
        <PageHeader
          title={`Merge #${data.id}`}
          backPath="/dms/donor-merges/list"
          showAdd={false}
        />

        <section className="view-section dm-card">
          <div className="dm-status-row">
            <span
              className={`dm-status dm-status--${String(data.status || '')}`}
            >
              {data.status}
            </span>
            {canUnmerge && data.status === 'completed' && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setUnmergeOpen(true)}
              >
                Unmerge / Restore
              </button>
            )}
          </div>
          <div className="view-grid">
            <div>
              <strong>Master</strong>
              <p>
                <Link to={`/dms/donors/view/${data.master_donor_id}`}>
                  #{data.master_donor_id} {data.master_label}
                </Link>
              </p>
            </div>
            <div>
              <strong>Secondary (merged)</strong>
              <p>
                <Link to={`/dms/donors/view/${data.secondary_donor_id}`}>
                  #{data.secondary_donor_id} {data.secondary_label}
                </Link>
              </p>
              <p className="dm-hint">
                Old donor → Merged into #{data.master_donor_id}
              </p>
            </div>
            <div>
              <strong>Merged at</strong>
              <p>
                {data.merged_at
                  ? new Date(data.merged_at).toLocaleString()
                  : '—'}
              </p>
            </div>
            <div>
              <strong>Merged by</strong>
              <p>{data.merged_by_name || '—'}</p>
            </div>
            {data.unmerged_at && (
              <div>
                <strong>Unmerged at</strong>
                <p>{new Date(data.unmerged_at).toLocaleString()}</p>
              </div>
            )}
            <div>
              <strong>Notes</strong>
              <p>{data.notes || '—'}</p>
            </div>
          </div>
        </section>

        <section className="view-section dm-card">
          <h3>Records moved</h3>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Table</th>
                  <th>Count</th>
                </tr>
              </thead>
              <tbody>
                {Object.keys(moved).length === 0 ? (
                  <tr>
                    <td colSpan={2}>No related rows moved</td>
                  </tr>
                ) : (
                  Object.entries(moved).map(([table, info]) => (
                    <tr key={table}>
                      <td>{table}</td>
                      <td>{info?.count ?? 0}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="view-section dm-card">
          <h3>Field choices</h3>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Field</th>
                  <th>Kept from donor</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(data.field_choices || {}).map(([field, did]) => (
                  <tr key={field}>
                    <td>{field}</td>
                    <td>#{did}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <button
          type="button"
          className="secondary-btn"
          onClick={() => navigate('/dms/donor-merges/list')}
        >
          Back to list
        </button>
      </div>

      <ConfirmationModal
        isOpen={unmergeOpen}
        title="Unmerge donors"
        text="Restore the secondary donor and move transferred records back where possible?"
        confirmText={busy ? 'Working…' : 'Unmerge'}
        onConfirm={doUnmerge}
        onCancel={() => setUnmergeOpen(false)}
      />
    </>
  );
};

export default DonorMergeView;
