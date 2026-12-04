import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import axiosInstance from '../../../../utils/axios';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';
import FormInput from '../../../common/FormInput';
import FormSelect from '../../../common/FormSelect';
import FormTextarea from '../../../common/FormTextarea';
import { useAuth } from '../../../../context/AuthContext';
import { hasPermission } from '../../../../utils/permissions';
import { FUNDRAISER_STATUS_OPTIONS } from '../constants';

const emptyForm = {
  campaign_id: '',
  display_name: '',
  slug: '',
  email: '',
  phone: '',
  personal_message: '',
  cover_image_url: '',
  goal_amount: '',
  status: 'pending',
};

const FundraiserForm = ({ mode = 'add' }) => {
  const isEdit = mode === 'edit';
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { permissions } = useAuth();
  const [form, setForm] = useState({
    ...emptyForm,
    campaign_id: searchParams.get('campaign_id') || '',
  });
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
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
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const campRes = await axiosInstance.get('/dms/crowd-funding/campaigns', {
          params: { pageSize: 100, status: 'active' },
        });
        if (!cancelled) {
          setCampaigns(Array.isArray(campRes.data?.data) ? campRes.data.data : []);
        }
        if (isEdit && id) {
          const res = await axiosInstance.get(`/dms/crowd-funding/fundraisers/${id}`);
          if (!res.data?.success) throw new Error(res.data?.message || 'Failed to load');
          if (cancelled) return;
          const row = res.data.data;
          setForm({
            campaign_id: String(row.campaign_id || ''),
            display_name: row.display_name || '',
            slug: row.slug || '',
            email: row.email || '',
            phone: row.phone || '',
            personal_message: row.personal_message || '',
            cover_image_url: row.cover_image_url || '',
            goal_amount: row.goal_amount != null ? String(row.goal_amount) : '',
            status: row.status || 'pending',
          });
        }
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

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleBack = () => {
    navigate(
      isEdit
        ? `/dms/crowd-funding/fundraisers/view/${id}`
        : '/dms/crowd-funding/fundraisers/list',
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.display_name.trim()) {
      setError('Display name is required');
      return;
    }
    if (!isEdit && !form.campaign_id) {
      setError('Campaign is required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        display_name: form.display_name.trim(),
        slug: form.slug.trim() || undefined,
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
        personal_message: form.personal_message.trim() || undefined,
        cover_image_url: form.cover_image_url.trim() || undefined,
        goal_amount: form.goal_amount ? Number(form.goal_amount) : undefined,
        status: form.status,
      };
      let res;
      if (isEdit) {
        res = await axiosInstance.patch(`/dms/crowd-funding/fundraisers/${id}`, payload);
      } else {
        res = await axiosInstance.post('/dms/crowd-funding/fundraisers', {
          ...payload,
          campaign_id: Number(form.campaign_id),
        });
      }
      if (!res.data?.success) throw new Error(res.data?.message || 'Save failed');
      const savedId = isEdit ? id : res.data?.data?.id;
      navigate(
        savedId
          ? `/dms/crowd-funding/fundraisers/view/${savedId}`
          : '/dms/crowd-funding/fundraisers/list',
      );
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
          <PageHeader title={isEdit ? 'Edit Fundraiser' : 'Add Fundraiser'} showBackButton onBackClick={handleBack} />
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
          <PageHeader title={isEdit ? 'Edit Fundraiser' : 'Add Fundraiser'} showBackButton onBackClick={handleBack} />
          <div className="status-message status-message--error">No permission.</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="form-content">
        <PageHeader
          title={isEdit ? 'Edit Fundraiser Page' : 'Add Fundraiser Page'}
          showBackButton
          onBackClick={handleBack}
        />
        {error && <div className="status-message status-message--error">{error}</div>}
        <form onSubmit={handleSubmit} className="form">
          <div className="form-section">
            <div className="form-grid-2">
              {!isEdit && (
                <FormSelect
                  label="Campaign"
                  name="campaign_id"
                  value={form.campaign_id}
                  onChange={handleChange}
                  required
                  options={[
                    { value: '', label: 'Select campaign' },
                    ...campaigns.map((c) => ({
                      value: String(c.id),
                      label: c.title,
                    })),
                  ]}
                />
              )}
              <FormInput
                label="Display name"
                name="display_name"
                value={form.display_name}
                onChange={handleChange}
                required
              />
              <FormInput
                label="Slug (optional)"
                name="slug"
                value={form.slug}
                onChange={handleChange}
              />
              <FormSelect
                label="Status"
                name="status"
                value={form.status}
                onChange={handleChange}
                options={FUNDRAISER_STATUS_OPTIONS}
              />
              <FormInput
                label="Email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
              />
              <FormInput
                label="Phone"
                name="phone"
                value={form.phone}
                onChange={handleChange}
              />
              <FormInput
                label="Personal goal"
                name="goal_amount"
                type="number"
                value={form.goal_amount}
                onChange={handleChange}
                min="0"
                step="0.01"
              />
              <FormInput
                label="Cover image URL"
                name="cover_image_url"
                value={form.cover_image_url}
                onChange={handleChange}
              />
            </div>
            <FormTextarea
              label="Personal message"
              name="personal_message"
              value={form.personal_message}
              onChange={handleChange}
              rows={4}
            />
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={handleBack} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
};

export default FundraiserForm;
