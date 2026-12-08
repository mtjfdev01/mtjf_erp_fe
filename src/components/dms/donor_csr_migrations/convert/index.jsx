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
import '../../donor_merges/donorMerges.css';

const DonorCsrConvertWizard = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { permissions, user } = useAuth();

  const [sourceId, setSourceId] = useState(params.get('donor') || '');
  const [mode, setMode] = useState('create_new');
  const [csrDonorId, setCsrDonorId] = useState('');
  const [csrForm, setCsrForm] = useState({
    csr_name: '',
    csr_email: '',
    csr_phone: '',
    csr_address: '',
    csr_city: '',
    csr_country: '',
    csr_registration_number: '',
    poc_name: '',
  });
  const [notes, setNotes] = useState('');
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [csrOptions, setCsrOptions] = useState([]);
  const [csrSearch, setCsrSearch] = useState('');

  const canConvert = useMemo(() => {
    const role = String(user?.role || '').toLowerCase();
    return (
      isSuperAdmin(permissions) ||
      role === 'super_admin' ||
      permissions?.fund_raising_manager === true ||
      hasPermission(permissions, 'fund_raising', 'donor_csr_migrations', 'create') ||
      hasPermission(permissions, 'fund_raising', 'organizations', 'create') ||
      hasPermission(permissions, 'fund_raising', 'online_donors', 'update') ||
      hasPermission(permissions, 'fund_raising', 'offline_donors', 'update') ||
      hasPermission(permissions, 'fund_raising', 'donors', 'update')
    );
  }, [permissions, user]);

  const applyPreviewDefaults = (data) => {
    if (!data) return;
    setCsrForm((prev) => ({
      ...prev,
      csr_name: prev.csr_name || data.target_csr?.name || '',
      csr_email: prev.csr_email || data.target_csr?.email || '',
      csr_phone: prev.csr_phone || data.target_csr?.phone || '',
      csr_address: prev.csr_address || data.target_csr?.address || '',
      csr_city: prev.csr_city || data.target_csr?.city || '',
      csr_country: prev.csr_country || data.target_csr?.country || '',
      poc_name: prev.poc_name || data.suggested_poc?.name || '',
    }));
  };

  const loadPreview = async () => {
    if (!sourceId) {
      setError('Enter the individual donor ID');
      return;
    }
    if (mode === 'attach_existing' && !csrDonorId) {
      setError('Select an existing CSR donor to attach to');
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await axiosInstance.post('/donor-csr-migrations/preview', {
        source_donor_id: Number(sourceId),
        mode,
        csr_donor_id:
          mode === 'attach_existing' ? Number(csrDonorId) : undefined,
      });
      if (!res.data?.success) {
        setError(res.data?.message || 'Preview failed');
        setPreview(null);
        return;
      }
      setPreview(res.data.data);
      applyPreviewDefaults(res.data.data);
    } catch (err) {
      setPreview(null);
      setError(err.response?.data?.message || 'Preview failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (params.get('donor')) {
      loadPreview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const searchCsrDonors = async (term) => {
    setCsrSearch(term);
    if (!term || term.trim().length < 2) {
      setCsrOptions([]);
      return;
    }
    try {
      const res = await axiosInstance.get('/csr-donors', {
        params: { search: term.trim(), page: 1, pageSize: 20 },
      });
      const rows = res.data?.data || [];
      setCsrOptions(Array.isArray(rows) ? rows : []);
    } catch {
      setCsrOptions([]);
    }
  };

  const executeConvert = async () => {
    try {
      setConverting(true);
      const payload = {
        source_donor_id: Number(sourceId),
        mode,
        notes: notes || undefined,
        poc_name: csrForm.poc_name || undefined,
        poc_is_primary: true,
        existing_poc_id: preview?.suggested_poc?.existing_poc_id || undefined,
      };
      if (mode === 'attach_existing') {
        payload.csr_donor_id = Number(csrDonorId);
      } else {
        Object.assign(payload, {
          csr_name: csrForm.csr_name,
          csr_email: csrForm.csr_email || undefined,
          csr_phone: csrForm.csr_phone || undefined,
          csr_address: csrForm.csr_address || undefined,
          csr_city: csrForm.csr_city || undefined,
          csr_country: csrForm.csr_country || undefined,
          csr_registration_number: csrForm.csr_registration_number || undefined,
        });
      }
      const res = await axiosInstance.post('/donor-csr-migrations/execute', payload);
      if (res.data?.success) {
        toast.success(res.data.message || 'Converted to CSR');
        navigate(`/dms/donor-csr-migrations/view/${res.data.data.id}`);
      } else {
        toast.error(res.data?.message || 'Conversion failed');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Conversion failed');
    } finally {
      setConverting(false);
      setConfirmOpen(false);
    }
  };

  if (!canConvert) {
    return (
      <>
        <Navbar />
        <div className="form-content">
          <PageHeader
            title="Convert to CSR"
            backPath="/dms/donor-csr-migrations/list"
            showAdd={false}
          />
          <div className="error-message">
            You do not have permission to convert donors to CSR.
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
          title="Convert Individual → CSR"
          backPath="/dms/donor-csr-migrations/list"
          showAdd={false}
        />
        {error && <div className="error-message">{error}</div>}

        <section className="view-section dm-card">
          <h3>1. Individual donor</h3>
          <div className="dm-id-row">
            <FormInput
              label="Individual donor ID *"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
            />
            <div className="dm-id-actions">
              <button
                type="button"
                className="primary-btn"
                disabled={loading}
                onClick={loadPreview}
              >
                {loading ? 'Loading…' : 'Preview'}
              </button>
            </div>
          </div>
        </section>

        <section className="view-section dm-card">
          <h3>2. Target CSR donor</h3>
          <div className="form-group">
            <label>
              <input
                type="radio"
                name="mode"
                checked={mode === 'create_new'}
                onChange={() => {
                  setMode('create_new');
                  setPreview(null);
                }}
              />{' '}
              Create new CSR donor (company)
            </label>
            <label style={{ marginLeft: 16 }}>
              <input
                type="radio"
                name="mode"
                checked={mode === 'attach_existing'}
                onChange={() => {
                  setMode('attach_existing');
                  setPreview(null);
                }}
              />{' '}
              Attach to existing CSR donor
            </label>
          </div>

          {mode === 'attach_existing' && (
            <div className="form-group">
              <label>Search CSR donor</label>
              <input
                className="form-control"
                value={csrSearch}
                onChange={(e) => searchCsrDonors(e.target.value)}
                placeholder="Type company name…"
              />
              {csrOptions.length > 0 && (
                <div className="table-container" style={{ marginTop: 8 }}>
                  <table className="data-table">
                    <tbody>
                      {csrOptions.map((org) => (
                        <tr key={org.id}>
                          <td>
                            #{org.id} {org.name}
                          </td>
                          <td>{org.city || '—'}</td>
                          <td>
                            <button
                              type="button"
                              className="secondary-btn"
                              onClick={() => {
                                setCsrDonorId(String(org.id));
                                setCsrSearch(org.name);
                                setCsrOptions([]);
                                setPreview(null);
                              }}
                            >
                              Select
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {csrDonorId && (
                <p className="dm-hint">Selected CSR donor ID: #{csrDonorId}</p>
              )}
            </div>
          )}
        </section>

        {preview && (
          <>
            <section className="view-section dm-card">
              <h3>3. What will happen</h3>
              <p>
                <strong>Individual:</strong>{' '}
                <Link to={`/dms/donors/view/${preview.source.id}`}>
                  #{preview.source.id} {preview.source.label}
                </Link>
              </p>
              <p className="dm-hint">
                Donations to re-link: {preview.source.donations_to_repoint}
              </p>
              <ul>
                {(preview.effects || []).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>

            {mode === 'create_new' && (
              <section className="view-section dm-card">
                <h3>4. CSR company details</h3>
                <FormInput
                  label="Company / CSR name *"
                  value={csrForm.csr_name}
                  onChange={(e) =>
                    setCsrForm((p) => ({ ...p, csr_name: e.target.value }))
                  }
                />
                <FormInput
                  label="Email"
                  value={csrForm.csr_email}
                  onChange={(e) =>
                    setCsrForm((p) => ({ ...p, csr_email: e.target.value }))
                  }
                />
                <FormInput
                  label="Phone"
                  value={csrForm.csr_phone}
                  onChange={(e) =>
                    setCsrForm((p) => ({ ...p, csr_phone: e.target.value }))
                  }
                />
                <FormInput
                  label="Registration number"
                  value={csrForm.csr_registration_number}
                  onChange={(e) =>
                    setCsrForm((p) => ({
                      ...p,
                      csr_registration_number: e.target.value,
                    }))
                  }
                />
                <FormInput
                  label="City"
                  value={csrForm.csr_city}
                  onChange={(e) =>
                    setCsrForm((p) => ({ ...p, csr_city: e.target.value }))
                  }
                />
                <FormInput
                  label="Country"
                  value={csrForm.csr_country}
                  onChange={(e) =>
                    setCsrForm((p) => ({ ...p, csr_country: e.target.value }))
                  }
                />
                <FormInput
                  label="Address"
                  value={csrForm.csr_address}
                  onChange={(e) =>
                    setCsrForm((p) => ({ ...p, csr_address: e.target.value }))
                  }
                />
                <FormInput
                  label="POC name (contact person)"
                  value={csrForm.poc_name}
                  onChange={(e) =>
                    setCsrForm((p) => ({ ...p, poc_name: e.target.value }))
                  }
                />
              </section>
            )}

            <section className="view-section dm-card">
              <h3>{mode === 'create_new' ? '5' : '4'}. Confirm</h3>
              <FormInput
                label="Note (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Why this was entered as individual…"
              />
              <p className="dm-warn">
                Donations currently on this individual will be tagged with the CSR
                donor (`organization_id`) and POC so they show under Corporate
                Donors. The individual profile will be marked converted and hidden
                from normal donor lists. Admins can reverse later.
              </p>
              <button
                type="button"
                className="primary-btn"
                disabled={converting}
                onClick={() => setConfirmOpen(true)}
              >
                {converting ? 'Converting…' : 'Convert to CSR'}
              </button>
            </section>
          </>
        )}
      </div>

      <ConfirmationModal
        isOpen={confirmOpen}
        title="Confirm Convert to CSR"
        text={`Convert individual donor #${sourceId} to CSR and re-link ${
          preview?.source?.donations_to_repoint || 0
        } donation(s)?`}
        confirmText={converting ? 'Converting…' : 'Convert now'}
        onConfirm={executeConvert}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
};

export default DonorCsrConvertWizard;
