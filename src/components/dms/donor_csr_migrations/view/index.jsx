import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import axiosInstance from '../../../../utils/axios';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';
import ConfirmationModal from '../../../common/ConfirmationModal';
import { useAuth } from '../../../../context/AuthContext';
import { hasPermission, isSuperAdmin } from '../../../../utils/permissions';
import '../../donor_merges/donorMerges.css';

const DonorCsrMigrationView = () => {
  const { id } = useParams();
  const { permissions, user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reverseOpen, setReverseOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const canReverse = useMemo(() => {
    const role = String(user?.role || '').toLowerCase();
    return (
      isSuperAdmin(permissions) ||
      role === 'super_admin' ||
      permissions?.fund_raising_manager === true ||
      hasPermission(permissions, 'fund_raising', 'donor_csr_migrations', 'reverse')
    );
  }, [permissions, user]);

  const load = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get(`/donor-csr-migrations/${id}`);
      if (res.data?.success) {
        setData(res.data.data);
        setError('');
      } else {
        setError(res.data?.message || 'Failed to load conversion');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load conversion');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const doReverse = async () => {
    try {
      setBusy(true);
      const res = await axiosInstance.post(`/donor-csr-migrations/${id}/reverse`);
      if (res.data?.success) {
        toast.success('Conversion reversed');
        setData(res.data.data);
      } else {
        toast.error(res.data?.message || 'Reverse failed');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Reverse failed');
    } finally {
      setBusy(false);
      setReverseOpen(false);
    }
  };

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
            title="CSR conversion"
            backPath="/dms/donor-csr-migrations/list"
            showAdd={false}
          />
          <div className="error-message">{error || 'Not found'}</div>
        </div>
      </>
    );
  }

  const moved = data.moved_records || {};
  const actorName = data.migrated_by
    ? [data.migrated_by.first_name, data.migrated_by.last_name]
        .filter(Boolean)
        .join(' ') || data.migrated_by.email
    : '—';

  return (
    <>
      <Navbar />
      <div className="form-content dm-merge">
        <PageHeader
          title={`CSR conversion #${data.id}`}
          backPath="/dms/donor-csr-migrations/list"
          showAdd={false}
        />

        <section className="view-section dm-card">
          <div className="dm-status-row">
            <span className={`dm-status dm-status--${String(data.status || '')}`}>
              {data.status}
            </span>
            {canReverse && data.status === 'completed' && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setReverseOpen(true)}
              >
                Reverse / Restore individual
              </button>
            )}
          </div>
          <div className="view-grid">
            <div>
              <strong>Individual (source)</strong>
              <p>
                <Link to={`/dms/donors/view/${data.source_donor_id}`}>
                  #{data.source_donor_id}{' '}
                  {data.source_donor?.name || data.source_snapshot?.name || ''}
                </Link>
              </p>
            </div>
            <div>
              <strong>CSR donor</strong>
              <p>
                <Link to={`/dms/csr-donors/view/${data.csr_donor_id}`}>
                  #{data.csr_donor_id} {data.csr_donor?.name || ''}
                </Link>
              </p>
            </div>
            <div>
              <strong>POC</strong>
              <p>
                {data.csr_poc_id
                  ? `#${data.csr_poc_id} ${data.csr_poc?.name || ''}`
                  : '—'}
              </p>
            </div>
            <div>
              <strong>Mode</strong>
              <p>
                {data.mode === 'attach_existing'
                  ? 'Attach existing'
                  : 'Create new'}
              </p>
            </div>
            <div>
              <strong>Converted at</strong>
              <p>
                {data.migrated_at
                  ? new Date(data.migrated_at).toLocaleString()
                  : '—'}
              </p>
            </div>
            <div>
              <strong>Converted by</strong>
              <p>{actorName}</p>
            </div>
            {data.reversed_at && (
              <div>
                <strong>Reversed at</strong>
                <p>{new Date(data.reversed_at).toLocaleString()}</p>
              </div>
            )}
            <div>
              <strong>Notes</strong>
              <p>{data.notes || '—'}</p>
            </div>
          </div>
        </section>

        <section className="view-section dm-card">
          <h3>Records re-linked</h3>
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
                    <td colSpan={2}>None</td>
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
      </div>

      <ConfirmationModal
        isOpen={reverseOpen}
        title="Reverse CSR conversion"
        text="Restore the individual donor and clear CSR tags from the moved donations? If a CSR company/POC was created by this conversion, it will be archived."
        confirmText={busy ? 'Reversing…' : 'Reverse now'}
        onConfirm={doReverse}
        onCancel={() => setReverseOpen(false)}
      />
    </>
  );
};

export default DonorCsrMigrationView;
