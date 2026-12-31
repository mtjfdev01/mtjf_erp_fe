import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiCheckCircle, FiInfo, FiSend } from 'react-icons/fi';
import axiosInstance from '../../../../utils/axios';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';
import FormInput from '../../../common/FormInput';
import FormTextarea from '../../../common/FormTextarea';
import SearchableDropdown from '../../../common/SearchableDropdown';
import { PrimaryButton } from '../../../common/buttons';
import './index.css';

const KIND_OPTIONS = [
  {
    value: 'actional',
    title: 'Actional',
    desc: 'Needs manager approval before anything changes.',
  },
  {
    value: 'informative',
    title: 'Informative',
    desc: 'FYI notice for your managers. No approve/reject step.',
  },
];

const ACTIONAL_OPS = [
  {
    value: 'general.manual_request',
    subject_type: 'general',
    action: 'manual_request',
    label: 'General — manual approval request',
  },
  {
    value: 'donation_box.change_status',
    subject_type: 'donation_box',
    action: 'change_status',
    label: 'Donation box — change status',
  },
  {
    value: 'donation_box.relocate',
    subject_type: 'donation_box',
    action: 'relocate',
    label: 'Donation box — relocate / new shop',
  },
  {
    value: 'donation_box.reallocate_existing_poc',
    subject_type: 'donation_box',
    action: 'reallocate_existing_poc',
    label: 'Donation box — reallocate to existing POC',
  },
];

const BOX_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'removed', label: 'Removed' },
  { value: 'broken', label: 'Broken' },
  { value: 'snr', label: 'SNR' },
  { value: 'misplaced_stolen', label: 'Misplaced / Stolen' },
];

const emptyForm = () => ({
  kind: 'actional',
  operation: 'general.manual_request',
  title: '',
  reason: '',
  subject: null,
  status: 'inactive',
  removal_date: '',
  shop_name: '',
  shopkeeper: '',
  cell_no: '',
  poc_id: '',
  landmark_marketplace: '',
  initiative_id: '',
  waiting_on_vendor: false,
});

const CreateOperationalQuery = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(() => ({
    ...emptyForm(),
    initiative_id: searchParams.get('initiative_id') || '',
  }));
  const [initiatives, setInitiatives] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    axiosInstance
      .get('/initiatives/options')
      .then((res) => {
        if (!cancelled) setInitiatives(res.data?.data || []);
      })
      .catch(() => {
        if (!cancelled) setInitiatives([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedOp = useMemo(
    () => ACTIONAL_OPS.find((o) => o.value === form.operation) || ACTIONAL_OPS[0],
    [form.operation],
  );

  const needsBox = form.kind === 'actional' && selectedOp.subject_type === 'donation_box';
  const isInformative = form.kind === 'informative';
  const isManualRequest =
    form.kind === 'actional' && selectedOp.action === 'manual_request';
  const isChangeStatus =
    form.kind === 'actional' && selectedOp.action === 'change_status';
  const isRelocate =
    form.kind === 'actional' && selectedOp.action === 'relocate';
  const isReallocate =
    form.kind === 'actional' && selectedOp.action === 'reallocate_existing_poc';

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  const buildPayload = () => {
    if (isInformative) {
      return {
        subject_type: 'general',
        action: 'manual_notice',
        title: form.title.trim(),
        reason: form.reason.trim(),
        payload: { manual: true },
        subject_meta: { label: form.title.trim(), manual: true },
      };
    }

    const { subject_type, action } = selectedOp;

    if (subject_type === 'general') {
      return {
        subject_type,
        action,
        title: form.title.trim() || 'Manual approval request',
        reason: form.reason.trim(),
        payload: { manual: true },
        subject_meta: {
          label: form.title.trim() || 'Manual approval request',
          manual: true,
        },
      };
    }

    const subjectId = Number(form.subject?.value || form.subject?.id);
    if (!subjectId) {
      throw new Error('Select a donation box');
    }

    if (action === 'change_status') {
      if (!form.status) throw new Error('Select the requested status');
      if (form.status === 'removed' && !form.removal_date) {
        throw new Error('Removal date is required when status is Removed');
      }
      return {
        subject_type,
        subject_id: subjectId,
        action,
        reason: form.reason.trim(),
        title: form.title.trim() || undefined,
        payload: {
          status: form.status,
          removal_date: form.status === 'removed' ? form.removal_date : null,
        },
      };
    }

    if (action === 'relocate') {
      if (!form.shop_name.trim()) throw new Error('Shop name is required');
      return {
        subject_type,
        subject_id: subjectId,
        action,
        reason: form.reason.trim(),
        title: form.title.trim() || undefined,
        payload: {
          shop_name: form.shop_name.trim(),
          shopkeeper: form.shopkeeper.trim() || undefined,
          cell_no: form.cell_no.trim() || undefined,
          landmark_marketplace: form.landmark_marketplace.trim() || undefined,
          ...(form.poc_id ? { poc_id: Number(form.poc_id) } : {}),
        },
      };
    }

    if (action === 'reallocate_existing_poc') {
      const pocId = Number(form.poc_id);
      if (!pocId) throw new Error('POC id is required');
      return {
        subject_type,
        subject_id: subjectId,
        action,
        reason: form.reason.trim(),
        title: form.title.trim() || undefined,
        payload: {
          poc_id: pocId,
          shop_name: form.shop_name.trim() || undefined,
          shopkeeper: form.shopkeeper.trim() || undefined,
          cell_no: form.cell_no.trim() || undefined,
        },
      };
    }

    throw new Error('Unsupported operation');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isInformative) {
        if (!form.title.trim()) throw new Error('Title is required');
        if (!form.reason.trim()) throw new Error('Message / reason is required');
      } else if (isManualRequest) {
        if (!form.reason.trim()) throw new Error('Reason is required');
      }

      const body = buildPayload();
      if (form.initiative_id) {
        body.initiative_id = Number(form.initiative_id);
      }
      body.waiting_on_vendor = Boolean(form.waiting_on_vendor);
      const res = await axiosInstance.post('/operational-queries', body);
      if (!res.data?.success) {
        throw new Error(res.data?.message || 'Failed to create operational query');
      }
      const id = res.data?.data?.id;
      toast.success(
        isInformative
          ? `Informative notice #${id} created`
          : `Operational query #${id} submitted for approval`,
      );
      navigate(id ? `/dms/operational-queries/view/${id}` : '/dms/operational-queries/list');
    } catch (err) {
      const message =
        err.response?.data?.message || err.message || 'Failed to create operational query';
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="form-content oq-create">
        <PageHeader
          title="Create Operational Query"
          backPath="/dms/operational-queries/list"
          showBackButton
        />

        <p className="oq-create__intro">
          Submit an approval request or send an FYI notice to your reporting managers.
          Box status and relocate changes are applied only after approval.
        </p>

        {error && (
          <div className="status-message status-message--error">{error}</div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-section oq-create__section">
            <h3 className="form-section-heading">1. Query type</h3>
            <p className="oq-create__hint">
              Choose whether this needs a decision or is only for awareness.
            </p>

            <div className="oq-create__kind-grid" role="radiogroup" aria-label="Query type">
              {KIND_OPTIONS.map((opt) => {
                const active = form.kind === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`oq-create__kind-card${
                      active
                        ? opt.value === 'informative'
                          ? ' is-active is-active-info'
                          : ' is-active'
                        : ''
                    }`}
                    onClick={() => setField('kind', opt.value)}
                  >
                    <span className="oq-create__kind-title">{opt.title}</span>
                    <span className="oq-create__kind-desc">{opt.desc}</span>
                    <span
                      className={`oq-create__badge oq-create__badge--${opt.value}`}
                    >
                      {opt.value === 'actional' ? 'Approval' : 'FYI'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`oq-create__callout oq-create__callout--${form.kind}`}
            role="note"
          >
            <span className="oq-create__callout-icon" aria-hidden>
              {isInformative ? <FiInfo /> : <FiCheckCircle />}
            </span>
            <span>
              {isInformative
                ? 'Managers in your reporting line will receive this notice. There is no approve or reject step.'
                : 'Your manager will be notified to approve or reject. Donation-box changes apply only after approval.'}
            </span>
          </div>

          <div className="form-section oq-create__section">
            <h3 className="form-section-heading">2. Details</h3>
            <p className="oq-create__hint">
              {isInformative
                ? 'Write a clear title and message for managers.'
                : 'Pick the operation and fill the fields required for that change.'}
            </p>

            {!isInformative && (
              <div className="form-group">
                <label htmlFor="oq-operation" className="form-label">
                  Operation
                </label>
                <select
                  id="oq-operation"
                  className="oq-create__select"
                  value={form.operation}
                  onChange={(e) => setField('operation', e.target.value)}
                >
                  {ACTIONAL_OPS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(isInformative || isManualRequest) && (
              <FormInput
                label={isInformative ? 'Title' : 'Title (optional)'}
                name="title"
                value={form.title}
                onChange={(e) => setField('title', e.target.value)}
                placeholder={
                  isInformative
                    ? 'e.g. Field update — route FSD-A delayed'
                    : 'Short title for the request'
                }
                required={isInformative}
              />
            )}

            {needsBox && (
              <SearchableDropdown
                label="Donation box"
                placeholder="Search shop / box id..."
                apiEndpoint="/donation-box/lookup"
                searchParamName="search"
                displayKey="label"
                value={form.subject}
                onSelect={(item) => setField('subject', item)}
                required
              />
            )}

            {isChangeStatus && (
              <div className="oq-create__grid">
                <div className="form-group">
                  <label htmlFor="oq-status" className="form-label">
                    Requested status
                  </label>
                  <select
                    id="oq-status"
                    className="oq-create__select"
                    value={form.status}
                    onChange={(e) => setField('status', e.target.value)}
                  >
                    {BOX_STATUSES.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                {form.status === 'removed' ? (
                  <FormInput
                    label="Removal date"
                    type="date"
                    name="removal_date"
                    value={form.removal_date}
                    onChange={(e) => setField('removal_date', e.target.value)}
                    required
                  />
                ) : (
                  <div />
                )}
              </div>
            )}

            {(isRelocate || isReallocate) && (
              <>
                <div className="oq-create__grid">
                  {isRelocate && (
                    <FormInput
                      label="New shop name"
                      name="shop_name"
                      value={form.shop_name}
                      onChange={(e) => setField('shop_name', e.target.value)}
                      required
                    />
                  )}
                  {isReallocate && (
                    <FormInput
                      label="Existing POC id"
                      name="poc_id"
                      type="number"
                      value={form.poc_id}
                      onChange={(e) => setField('poc_id', e.target.value)}
                      required
                    />
                  )}
                  <FormInput
                    label="Shopkeeper (optional)"
                    name="shopkeeper"
                    value={form.shopkeeper}
                    onChange={(e) => setField('shopkeeper', e.target.value)}
                  />
                  <FormInput
                    label="Cell no (optional)"
                    name="cell_no"
                    value={form.cell_no}
                    onChange={(e) => setField('cell_no', e.target.value)}
                  />
                  {isRelocate && (
                    <>
                      <FormInput
                        label="Landmark (optional)"
                        name="landmark_marketplace"
                        value={form.landmark_marketplace}
                        onChange={(e) =>
                          setField('landmark_marketplace', e.target.value)
                        }
                      />
                      <FormInput
                        label="POC id (optional)"
                        name="poc_id"
                        type="number"
                        value={form.poc_id}
                        onChange={(e) => setField('poc_id', e.target.value)}
                      />
                    </>
                  )}
                  {isReallocate && (
                    <FormInput
                      label="Shop name override (optional)"
                      name="shop_name"
                      value={form.shop_name}
                      onChange={(e) => setField('shop_name', e.target.value)}
                    />
                  )}
                </div>
              </>
            )}

            {initiatives.length ? (
              <div className="form-group">
                <label htmlFor="oq-initiative" className="form-label">
                  Initiative / System (optional)
                </label>
                <select
                  id="oq-initiative"
                  className="oq-create__select"
                  value={form.initiative_id}
                  onChange={(e) => setField('initiative_id', e.target.value)}
                >
                  <option value="">Not linked</option>
                  {initiatives.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <label className="form-label" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="checkbox"
                checked={Boolean(form.waiting_on_vendor)}
                onChange={(e) => setField('waiting_on_vendor', e.target.checked)}
              />
              Waiting on vendor
            </label>

            <FormTextarea
              label={isInformative ? 'Message' : 'Reason'}
              name="reason"
              value={form.reason}
              onChange={(e) => setField('reason', e.target.value)}
              rows={4}
              placeholder={
                isInformative
                  ? 'What should managers know?'
                  : 'Why is this change / request needed?'
              }
              required={isInformative || isManualRequest}
            />
          </div>

          <div className="oq-create__actions">
            <button
              type="button"
              className="secondary_btn"
              onClick={() => navigate('/dms/operational-queries/list')}
              disabled={submitting}
            >
              Cancel
            </button>
            <PrimaryButton
              type="submit"
              loading={submitting}
              loadingText="Submitting…"
              icon={<FiSend />}
            >
              {isInformative ? 'Send notice' : 'Submit for approval'}
            </PrimaryButton>
          </div>
        </form>
      </div>
    </>
  );
};

export default CreateOperationalQuery;
