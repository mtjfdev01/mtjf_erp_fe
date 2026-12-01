import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import axiosInstance from '../../../../utils/axios';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';
import ConfirmationModal from '../../../common/ConfirmationModal';
import FormInput from '../../../common/FormInput';
import { useAuth } from '../../../../context/AuthContext';
import { hasPermission, isSuperAdmin } from '../../../../utils/permissions';
import '../donorMerges.css';

const FIELD_LABELS = {
  name: 'Name',
  first_name: 'First name',
  last_name: 'Last name',
  email: 'Email',
  phone: 'Phone',
  cnic: 'CNIC',
  address: 'Address',
  city: 'City',
  country: 'Country',
  postal_code: 'Postal code',
  notes: 'Notes',
  source: 'Source',
  date_of_birth: 'Date of birth',
  donor_type: 'Donor type',
  business_type: 'Business type',
  area_of_interest: 'Area of interest',
};

const DonorMergeWizard = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { permissions, user } = useAuth();
  const [masterId, setMasterId] = useState(params.get('master') || '');
  const [secondaryId, setSecondaryId] = useState(params.get('secondary') || '');
  const [preview, setPreview] = useState(null);
  const [choices, setChoices] = useState({});
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [merging, setMerging] = useState(false);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const canMerge = useMemo(() => {
    const role = String(user?.role || '').toLowerCase();
    return (
      isSuperAdmin(permissions) ||
      role === 'super_admin' ||
      permissions?.fund_raising_manager === true ||
      hasPermission(permissions, 'fund_raising', 'donor_merges', 'create') ||
      hasPermission(permissions, 'fund_raising', 'online_donors', 'update') ||
      hasPermission(permissions, 'fund_raising', 'offline_donors', 'update')
    );
  }, [permissions, user]);

  const loadPreview = async () => {
    if (!masterId || !secondaryId) {
      setError('Enter both master and secondary donor IDs');
      return;
    }
    if (Number(masterId) === Number(secondaryId)) {
      setError('Master and secondary must be different');
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await axiosInstance.post('/donor-merges/preview', {
        master_donor_id: Number(masterId),
        secondary_donor_id: Number(secondaryId),
        field_choices: choices,
      });
      if (!res.data?.success) {
        setError(res.data?.message || 'Preview failed');
        setPreview(null);
        return;
      }
      const data = res.data.data;
      setPreview(data);
      const next = {};
      (data.fields || []).forEach((f) => {
        next[f.field] = f.chosen_donor_id;
      });
      setChoices(next);
    } catch (err) {
      setPreview(null);
      setError(err.response?.data?.message || 'Preview failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (params.get('master') && params.get('secondary')) {
      loadPreview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const swapMaster = () => {
    setMasterId(secondaryId);
    setSecondaryId(masterId);
    setPreview(null);
    setChoices({});
  };

  const executeMerge = async () => {
    try {
      setMerging(true);
      const res = await axiosInstance.post('/donor-merges/execute', {
        master_donor_id: Number(masterId),
        secondary_donor_id: Number(secondaryId),
        field_choices: choices,
        notes: notes || undefined,
      });
      if (res.data?.success) {
        toast.success(res.data.message || 'Donors merged');
        navigate(`/dms/donor-merges/view/${res.data.data.id}`);
      } else {
        toast.error(res.data?.message || 'Merge failed');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Merge failed');
    } finally {
      setMerging(false);
      setConfirmOpen(false);
    }
  };

  const formatVal = (v) => {
    if (v == null || v === '') return '—';
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  };

  if (!canMerge) {
    return (
      <>
        <Navbar />
        <div className="form-content">
          <PageHeader
            title="Merge Donors"
            backPath="/dms/donor-merges/list"
            showAdd={false}
          />
          <div className="error-message">
            You do not have permission to merge donors.
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="form-content dm-merge">
        <PageHeader
          title="Merge Donors"
          backPath="/dms/donor-merges/list"
          showAdd={false}
        />
        {error && <div className="error-message">{error}</div>}

        <section className="view-section dm-card">
          <h3>1. Select donors</h3>
          <div className="dm-id-row">
            <FormInput
              label="Master (keep) donor ID *"
              value={masterId}
              onChange={(e) => setMasterId(e.target.value)}
            />
            <FormInput
              label="Secondary (merge away) donor ID *"
              value={secondaryId}
              onChange={(e) => setSecondaryId(e.target.value)}
            />
            <div className="dm-id-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={swapMaster}
                disabled={!masterId || !secondaryId}
              >
                Swap
              </button>
              <button
                type="button"
                className="primary-btn"
                disabled={loading}
                onClick={loadPreview}
              >
                {loading ? 'Loading…' : 'Compare'}
              </button>
            </div>
          </div>
        </section>

        {preview && (
          <>
            <section className="view-section dm-card">
              <h3>2. Profiles</h3>
              <div className="dm-compare-head">
                <div>
                  <strong>Master #{preview.master.id}</strong>
                  <p>{preview.master.label}</p>
                  <Link to={`/dms/donors/view/${preview.master.id}`}>
                    Open profile
                  </Link>
                  <div className="dm-rel-counts">
                    {Object.entries(preview.master.related_counts || {}).map(
                      ([k, v]) =>
                        v > 0 ? (
                          <span key={k}>
                            {k.replace(/_/g, ' ')}: {v}
                          </span>
                        ) : null,
                    )}
                  </div>
                </div>
                <div>
                  <strong>Secondary #{preview.secondary.id}</strong>
                  <p>{preview.secondary.label}</p>
                  <Link to={`/dms/donors/view/${preview.secondary.id}`}>
                    Open profile
                  </Link>
                  <div className="dm-rel-counts">
                    {Object.entries(
                      preview.secondary.related_counts || {},
                    ).map(([k, v]) =>
                      v > 0 ? (
                        <span key={k}>
                          {k.replace(/_/g, ' ')}: {v}
                        </span>
                      ) : null,
                    )}
                  </div>
                </div>
              </div>
            </section>

            <section className="view-section dm-card">
              <h3>3. Choose field values</h3>
              <p className="dm-hint">
                Pick which profile wins for each field. Differing contacts are
                also kept as alternate phones/emails on the master.
              </p>
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Master</th>
                      <th>Secondary</th>
                      <th>Keep</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(preview.fields || []).map((f) => (
                      <tr
                        key={f.field}
                        className={f.differs ? 'dm-row--diff' : undefined}
                      >
                        <td>{FIELD_LABELS[f.field] || f.field}</td>
                        <td>{formatVal(f.master_value)}</td>
                        <td>{formatVal(f.secondary_value)}</td>
                        <td>
                          <select
                            value={choices[f.field] || preview.master.id}
                            onChange={(e) =>
                              setChoices((p) => ({
                                ...p,
                                [f.field]: Number(e.target.value),
                              }))
                            }
                          >
                            <option value={preview.master.id}>Master</option>
                            <option value={preview.secondary.id}>
                              Secondary
                            </option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(preview.alternate_contacts?.phones?.length ||
                preview.alternate_contacts?.emails?.length) && (
                <p className="dm-hint">
                  Will also keep alternate:{' '}
                  {[
                    ...(preview.alternate_contacts.phones || []).map(
                      (p) => `phone ${p}`,
                    ),
                    ...(preview.alternate_contacts.emails || []).map(
                      (e) => `email ${e}`,
                    ),
                  ].join(', ')}
                </p>
              )}
            </section>

            <section className="view-section dm-card">
              <h3>4. Confirm</h3>
              <FormInput
                label="Merge note (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Why these were merged…"
              />
              <p className="dm-warn">
                Secondary donor #{preview.secondary.id} will be marked{' '}
                <strong>Merged into #{preview.master.id}</strong>. Related
                donations, recurring, pledges, interactions, and communications
                move to the master. This can be unmerged later by an admin.
              </p>
              <button
                type="button"
                className="primary-btn"
                disabled={merging}
                onClick={() => setConfirmOpen(true)}
              >
                {merging ? 'Merging…' : 'Preview & Merge'}
              </button>
            </section>
          </>
        )}
      </div>

      <ConfirmationModal
        isOpen={confirmOpen}
        title="Confirm donor merge"
        text={`Merge donor #${secondaryId} into master #${masterId}? Related history will move to the master.`}
        confirmText={merging ? 'Merging…' : 'Merge now'}
        onConfirm={executeMerge}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
};

export default DonorMergeWizard;
