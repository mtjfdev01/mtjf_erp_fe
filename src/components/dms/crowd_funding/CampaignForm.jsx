import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axiosInstance from '../../../utils/axios';
import Navbar from '../../Navbar';
import PageHeader from '../../common/PageHeader';
import FormInput from '../../common/FormInput';
import FormSelect from '../../common/FormSelect';
import FormTextarea from '../../common/FormTextarea';
import { useAuth } from '../../../context/AuthContext';
import { hasPermission } from '../../../utils/permissions';
import { CAMPAIGN_STATUS_OPTIONS } from './constants';

const emptyForm = {
  title: '',
  slug: '',
  summary: '',
  story: '',
  cover_image_url: '',
  goal_amount: '',
  currency: 'PKR',
  status: 'draft',
  start_at: '',
  end_at: '',
  beneficiary_id: '',
  beneficiary_label: '',
  allow_open_fundraisers: true,
  require_fundraiser_approval: true,
  is_featured: false,
  share_message: '',
};

const CrowdfundingCampaignForm = ({ mode = 'add' }) => {
  const isEdit = mode === 'edit';
  const navigate = useNavigate();
  const { id } = useParams();
  const { permissions } = useAuth();
  const [form, setForm] = useState({ ...emptyForm });
  const [beneficiaryOptions, setBeneficiaryOptions] = useState([]);
  const [beneficiarySearch, setBeneficiarySearch] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const canAccess = useMemo(() => {
    if (!permissions) return null;
    if (permissions.super_admin === true || permissions.fund_raising_manager === true) {
      return true;
    }
    const action = isEdit ? 'update' : 'create';
    return hasPermission(permissions, 'fund_raising', 'crowd_funding', action);
  }, [permissions, isEdit]);

  useEffect(() => {
    if (!isEdit || !id) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const res = await axiosInstance.get(`/dms/crowd-funding/campaigns/${id}`);
        if (!res.data?.success || !res.data?.data) {
          throw new Error(res.data?.message || 'Failed to load campaign');
        }
        if (cancelled) return;
        const row = res.data.data;
        setForm({
          title: row.title || '',
          slug: row.slug || '',
          summary: row.summary || '',
          story: row.story || '',
          cover_image_url: row.cover_image_url || '',
          goal_amount: row.goal_amount != null ? String(row.goal_amount) : '',
          currency: row.currency || 'PKR',
          status: row.status || 'draft',
          start_at: row.start_at ? String(row.start_at).slice(0, 10) : '',
          end_at: row.end_at ? String(row.end_at).slice(0, 10) : '',
          beneficiary_id: row.beneficiary_id != null ? String(row.beneficiary_id) : '',
          beneficiary_label: row.beneficiary?.full_name || '',
          allow_open_fundraisers: row.allow_open_fundraisers !== false,
          require_fundraiser_approval: row.require_fundraiser_approval !== false,
          is_featured: !!row.is_featured,
          share_message: row.share_message || '',
        });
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
  }, [isEdit, id]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await axiosInstance.get('/aid/people/lookup', {
          params: { search: beneficiarySearch || undefined, limit: 20 },
        });
        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        if (!cancelled) setBeneficiaryOptions(list);
      } catch {
        if (!cancelled) setBeneficiaryOptions([]);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [beneficiarySearch]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (error) setError('');
  };

  const handleBack = () => {
    navigate(isEdit ? `/dms/crowd-funding/view/${id}` : '/dms/crowd-funding/list');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Title is required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: form.title.trim(),
        slug: form.slug.trim() || undefined,
        summary: form.summary.trim() || undefined,
        story: form.story.trim() || undefined,
        cover_image_url: form.cover_image_url.trim() || undefined,
        goal_amount: form.goal_amount ? Number(form.goal_amount) : undefined,
        currency: form.currency || 'PKR',
        status: form.status,
        start_at: form.start_at || undefined,
        end_at: form.end_at || undefined,
        beneficiary_id: form.beneficiary_id ? Number(form.beneficiary_id) : null,
        allow_open_fundraisers: !!form.allow_open_fundraisers,
        require_fundraiser_approval: !!form.require_fundraiser_approval,
        is_featured: !!form.is_featured,
        share_message: form.share_message.trim() || undefined,
      };
      const res = isEdit
        ? await axiosInstance.patch(`/dms/crowd-funding/campaigns/${id}`, payload)
        : await axiosInstance.post('/dms/crowd-funding/campaigns', payload);
      if (!res.data?.success) throw new Error(res.data?.message || 'Save failed');
      const savedId = isEdit ? id : res.data?.data?.id;
      navigate(savedId ? `/dms/crowd-funding/view/${savedId}` : '/dms/crowd-funding/list');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  if (canAccess === null || loading) {
    return (
      <>
        <Navbar />
        <div className="form-content">
          <PageHeader
            title={isEdit ? 'Edit Crowdfunding Campaign' : 'Add Crowdfunding Campaign'}
            showBackButton
            onBackClick={handleBack}
          />
          <div className="loading">Loading...</div>
        </div>
      </>
    );
  }

  if (!canAccess) {
    return (
      <>
        <Navbar />
        <div className="form-content">
          <PageHeader
            title={isEdit ? 'Edit Crowdfunding Campaign' : 'Add Crowdfunding Campaign'}
            showBackButton
            onBackClick={handleBack}
          />
          <div className="status-message status-message--error">
            You do not have permission to {isEdit ? 'update' : 'create'} crowdfunding campaigns.
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="form-content">
        <PageHeader
          title={isEdit ? 'Edit Crowdfunding Campaign' : 'Add Crowdfunding Campaign'}
          showBackButton
          onBackClick={handleBack}
        />
        {error && <div className="status-message status-message--error">{error}</div>}
        <form onSubmit={handleSubmit} className="form">
          <div className="form-section">
            <h3 className="form-section-title">Campaign</h3>
            <div className="form-grid-2">
              <FormInput
                label="Title"
                name="title"
                value={form.title}
                onChange={handleChange}
                required
              />
              <FormInput
                label="Slug (optional)"
                name="slug"
                value={form.slug}
                onChange={handleChange}
                placeholder="auto-from-title"
              />
              <FormSelect
                label="Status"
                name="status"
                value={form.status}
                onChange={handleChange}
                options={CAMPAIGN_STATUS_OPTIONS}
              />
              <FormInput
                label="Goal amount"
                name="goal_amount"
                type="number"
                value={form.goal_amount}
                onChange={handleChange}
                min="0"
                step="0.01"
              />
              <FormInput
                label="Currency"
                name="currency"
                value={form.currency}
                onChange={handleChange}
              />
              <FormInput
                label="Cover image URL"
                name="cover_image_url"
                value={form.cover_image_url}
                onChange={handleChange}
              />
              <FormInput
                label="Start date"
                name="start_at"
                type="date"
                value={form.start_at}
                onChange={handleChange}
              />
              <FormInput
                label="End date"
                name="end_at"
                type="date"
                value={form.end_at}
                onChange={handleChange}
              />
            </div>
            <FormInput
              label="Short summary"
              name="summary"
              value={form.summary}
              onChange={handleChange}
            />
            <FormTextarea
              label="Story"
              name="story"
              value={form.story}
              onChange={handleChange}
              rows={5}
            />
            <FormTextarea
              label="Default share message"
              name="share_message"
              value={form.share_message}
              onChange={handleChange}
              rows={3}
            />
          </div>

          <div className="form-section">
            <h3 className="form-section-title">Beneficiary (Charity / Aid People)</h3>
            <p className="form-hint" style={{ marginBottom: 12 }}>
              Link an existing beneficiary from the Aid module. Crowdfunding does not store a separate beneficiary record.
            </p>
            <FormInput
              label="Search beneficiaries"
              name="beneficiary_search"
              value={beneficiarySearch}
              onChange={(e) => setBeneficiarySearch(e.target.value)}
              placeholder="Name or CNIC"
            />
            <FormSelect
              label="Beneficiary"
              name="beneficiary_id"
              value={form.beneficiary_id}
              onChange={(e) => {
                const value = e.target.value;
                const opt = beneficiaryOptions.find((o) => String(o.value ?? o.id) === value);
                setForm((prev) => ({
                  ...prev,
                  beneficiary_id: value,
                  beneficiary_label: opt?.label || opt?.full_name || prev.beneficiary_label,
                }));
              }}
              options={[
                { value: '', label: form.beneficiary_label ? `Current: ${form.beneficiary_label}` : '— None —' },
                ...beneficiaryOptions.map((o) => ({
                  value: String(o.value ?? o.id),
                  label: o.label || o.full_name || `#${o.value ?? o.id}`,
                })),
              ]}
            />
          </div>

          <div className="form-section">
            <h3 className="form-section-title">Peer-to-peer settings</h3>
            <label className="checkbox-row" style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <input
                type="checkbox"
                name="allow_open_fundraisers"
                checked={!!form.allow_open_fundraisers}
                onChange={handleChange}
              />
              Allow public P2P fundraiser signup
            </label>
            <label className="checkbox-row" style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <input
                type="checkbox"
                name="require_fundraiser_approval"
                checked={!!form.require_fundraiser_approval}
                onChange={handleChange}
              />
              Require staff approval before fundraiser pages go live
            </label>
            <label className="checkbox-row" style={{ display: 'flex', gap: 8 }}>
              <input
                type="checkbox"
                name="is_featured"
                checked={!!form.is_featured}
                onChange={handleChange}
              />
              Featured campaign
            </label>
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={handleBack} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Update campaign' : 'Create campaign'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
};

export default CrowdfundingCampaignForm;
