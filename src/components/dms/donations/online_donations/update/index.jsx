import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import axiosInstance from '../../../../../utils/axios';
import '../../../../../styles/variables.css';
import '../../../../../styles/components.css';
import Navbar from '../../../../Navbar';
import PageHeader from '../../../../common/PageHeader';
import FormInput from '../../../../common/FormInput';
import FormSelect from '../../../../common/FormSelect';
import SearchableDropdown from '../../../../common/SearchableDropdown';
import DonationPendingAttachments, {
  uploadPendingDonationAttachments,
} from '../../shared/DonationPendingAttachments';
import '../../shared/DonationPendingAttachments.css';
import { toast } from 'react-toastify';
import {
  getDonationListRoutes,
  donationViewPath,
  resolveDonationListBackPath,
} from '../../shared/donationListRoutes';
import { useAuth } from '../../../../../context/AuthContext';
import {
  hasPermission,
  canReconcileDonations,
  donationStatusOptionsForUser,
} from '../../../../../utils/permissions';
import { formatYmdPkt } from '../../../../../utils/pakistanTime';
import './index.css';

const donationTypeOptions = [
  { value: 'zakat', label: 'Zakat' },
  { value: 'sadqa', label: 'Sadqa' },
  { value: 'general', label: 'General' },
  { value: 'fidya', label: 'Fidya' },
  { value: 'kaffarah', label: 'Kaffarah' },
  { value: 'qurbani-baraye-mustehqeen', label: 'Qurbani Baraye Mustehqeen' },
];

const donationMethodOptions = [
  { value: 'cash', label: 'Cash' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'online', label: 'Online' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'meezan', label: 'Meezan Bank' },
  { value: 'blinq', label: 'Blinq' },
  { value: 'payfast', label: 'Payfast' },
  { value: 'alfalah', label: 'Alfalah' },
  { value: 'stripe', label: 'Stripe' },
  { value: 'stripe_embed', label: 'Stripe (embed)' },
  { value: 'in_kind', label: 'In Kind' },
  { value: 'reconciliation', label: 'Reconciliation' },
];

const donationSourceOptions = [
  { value: 'website', label: 'Website' },
  { value: 'mobile_app', label: 'Mobile App' },
  { value: 'collection_center', label: 'Collection Center' },
  { value: 'home_collection', label: 'Home Collection' },
  { value: 'email_campaign', label: 'Email Campaign' },
  { value: 'event', label: 'Event' },
  { value: 'referral', label: 'Referral' },
  { value: 'collection_box', label: 'Collection Box' },
  { value: 'bank', label: 'Bank' },
  { value: 'receipt_intake', label: 'Receipt Intake' },
];

const statusOptions = [
  { value: 'pending', label: 'Pending' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'registered', label: 'Registered' },
];

const currencyOptions = [
  { value: 'PKR', label: 'PKR' },
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' },
  { value: 'GBP', label: 'GBP' },
  { value: 'AED', label: 'AED' },
  { value: 'SAR', label: 'SAR' },
];

const bankOptions = [
  { value: 'habib_bank', label: 'Habib Bank Limited (HBL)' },
  { value: 'mcb', label: 'Muslim Commercial Bank (MCB)' },
  { value: 'ubl', label: 'United Bank Limited (UBL)' },
  { value: 'allied_bank', label: 'Allied Bank Limited (ABL)' },
  { value: 'meezan_bank', label: 'Meezan Bank' },
  { value: 'national_bank', label: 'National Bank of Pakistan (NBP)' },
  { value: 'standard_chartered', label: 'Standard Chartered Bank' },
  { value: 'bank_alfalah', label: 'Bank Alfalah' },
  { value: 'faysal_bank', label: 'Faysal Bank' },
  { value: 'askari_bank', label: 'Askari Bank' },
  { value: 'js_bank', label: 'JS Bank' },
  { value: 'soneri_bank', label: 'Soneri Bank' },
  { value: 'silk_bank', label: 'Silk Bank' },
  { value: 'other', label: 'Other Bank' },
];

function formatDateYmd(value) {
  if (!value) return '';
  const raw = String(value).trim();
  // Business DATE (YYYY-MM-DD) — keep as-is, no UTC shift
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw.slice(0, 10)) && !raw.includes('T') && !raw.includes(' ')) {
    return raw.slice(0, 10);
  }
  return formatYmdPkt(value) || '';
}

const UpdateOnlineDonation = () => {
  const { id, csrDonorId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { permissions } = useAuth();
  const donationRoutes = useMemo(
    () => getDonationListRoutes(location, { csrDonorId }),
    [location.pathname, csrDonorId],
  );
  const listBackPath = resolveDonationListBackPath(location, donationRoutes);
  const pageTitle = `Update ${donationRoutes.pageLabel}`;

  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [existingAttachments, setExistingAttachments] = useState([]);
  const [removingAttachmentId, setRemovingAttachmentId] = useState(null);
  const [initialStatus, setInitialStatus] = useState('pending');
  const attachmentsRef = useRef(null);
  const [form, setForm] = useState({
    amount: '',
    paid_amount: '',
    currency: 'PKR',
    date: '',
    donation_type: 'general',
    donation_method: '',
    donation_source: '',
    status: 'pending',
    country: '',
    city: '',
    project_id: '',
    project_name: '',
    campaign_id: '',
    sub_program_id: '',
    event_id: '',
    ref: '',
    cheque_number: '',
    bank_name: '',
    bank: '',
    transaction_id: '',
    donor_id: '',
    on_behalf_names: '',
  });
  const [selectedDonor, setSelectedDonor] = useState(null);

  const canReconcile = useMemo(
    () =>
      canReconcileDonations(permissions, {
        channel: donationRoutes.channel,
        donation_method: form.donation_method,
        donation_source: form.donation_source,
      }),
    [
      permissions,
      donationRoutes.channel,
      form.donation_method,
      form.donation_source,
    ],
  );

  const canCompleteInKind = useMemo(
    () =>
      canReconcile ||
      hasPermission(permissions, 'fund_raising', 'in_kind_donations', 'completing') ||
      hasPermission(permissions, 'fund_raising', 'in_kind_donations', 'reconciler'),
    [permissions, canReconcile],
  );

  useEffect(() => {
    const fetchDonation = async () => {
      try {
        setLoading(true);
        const res = await axiosInstance.get(`/donations/${id}`);
        if (!res.data?.success) {
          setError(res.data?.message || 'Failed to load donation');
          return;
        }
        const d = res.data.data;
        setInitialStatus(d.status || 'pending');
        setForm({
          amount: d.amount != null ? String(d.amount) : '',
          paid_amount: d.paid_amount != null ? String(d.paid_amount) : '',
          currency: d.currency || 'PKR',
          date: formatDateYmd(d.date || d.created_at),
          donation_type: d.donation_type || 'general',
          donation_method: d.donation_method || '',
          donation_source: d.donation_source || '',
          status: d.status || 'pending',
          country: d.country || '',
          city: d.city || '',
          project_id: d.project_id ?? '',
          project_name: d.project_name ?? '',
          campaign_id: d.campaign_id != null ? String(d.campaign_id) : '',
          sub_program_id: d.sub_program_id != null ? String(d.sub_program_id) : '',
          event_id: d.event_id != null ? String(d.event_id) : '',
          ref: d.ref ?? '',
          cheque_number: d.cheque_number ?? '',
          bank_name: d.bank_name ?? '',
          bank: d.bank ?? '',
          transaction_id: d.transaction_id ?? '',
          donor_id: d.donor_id != null ? String(d.donor_id) : d.donor?.id != null ? String(d.donor.id) : '',
          on_behalf_names: d.on_behalf_names ?? '',
        });
        if (d.donor) {
          setSelectedDonor({
            id: d.donor.id,
            name:
              d.donor.name ||
              [d.donor.first_name, d.donor.last_name].filter(Boolean).join(' ') ||
              d.donor.email ||
              `Donor #${d.donor.id}`,
            email: d.donor.email,
            phone: d.donor.phone,
            first_name: d.donor.first_name,
            last_name: d.donor.last_name,
            donor_type: d.donor.donor_type,
          });
        } else {
          setSelectedDonor(null);
        }
        setExistingAttachments(Array.isArray(d.attachments) ? d.attachments : []);
      } catch (e) {
        setError(e.response?.data?.message || 'Failed to load donation');
      } finally {
        setLoading(false);
      }
    };
    fetchDonation();
  }, [id]);

  const handleRemoveExistingAttachment = async (attachmentId) => {
    if (!window.confirm('Remove this attachment?')) return;
    setRemovingAttachmentId(attachmentId);
    try {
      await axiosInstance.delete(`/donations/${id}/attachments/${attachmentId}`);
      setExistingAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
      toast.success('Attachment removed.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove attachment.');
    } finally {
      setRemovingAttachmentId(null);
    }
  };

  const isInKind = form.donation_method === 'in_kind';
  const isCheque = form.donation_method === 'cheque';

  const inKindStatusOptions = useMemo(() => {
    const channelOpts = {
      channel: donationRoutes.channel,
      donation_method: form.donation_method,
      donation_source: form.donation_source,
    };
    if (!isInKind) {
      return donationStatusOptionsForUser(
        permissions,
        statusOptions,
        form.status,
        channelOpts,
      );
    }
    const current = String(form.status || 'pending').toLowerCase();
    const base = [{ value: 'pending', label: 'Pending' }];
    if (canCompleteInKind || current === 'completed') {
      base.push({ value: 'completed', label: 'Completed' });
    }
    if (canReconcile) {
      ['failed', 'cancelled', 'registered'].forEach((v) => {
        if (!base.some((o) => o.value === v)) {
          const fromAll = statusOptions.find((o) => o.value === v);
          if (fromAll) base.push(fromAll);
        }
      });
    }
    if (current && !base.some((o) => o.value === current)) {
      base.push({ value: current, label: current });
    }
    return base;
  }, [
    isInKind,
    canCompleteInKind,
    canReconcile,
    permissions,
    form.status,
    form.donation_method,
    form.donation_source,
    donationRoutes.channel,
  ]);

  const methodOptions = useMemo(() => {
    const current = form.donation_method;
    if (!current) return donationMethodOptions;
    const exists = donationMethodOptions.some((o) => o.value === current);
    if (exists) return donationMethodOptions;
    return [{ value: current, label: current }, ...donationMethodOptions];
  }, [form.donation_method]);

  const sourceOptions = useMemo(() => {
    const current = form.donation_source;
    if (!current) return donationSourceOptions;
    const exists = donationSourceOptions.some((o) => o.value === current);
    if (exists) return donationSourceOptions;
    return [{ value: current, label: current }, ...donationSourceOptions];
  }, [form.donation_source]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleDonorSelect = (donor) => {
    setSelectedDonor(donor);
    setForm((prev) => ({
      ...prev,
      donor_id: donor?.id != null ? String(donor.id) : '',
    }));
    if (error) setError('');
  };

  const handleDonorClear = () => {
    setSelectedDonor(null);
    setForm((prev) => ({ ...prev, donor_id: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');
    try {
      const nextStatus = String(form.status || '').toLowerCase();
      const completingInKind =
        isInKind &&
        ['completed', 'paid', 'success'].includes(nextStatus) &&
        !['completed', 'paid', 'success'].includes(
          String(initialStatus || '').toLowerCase(),
        );

      if (completingInKind && !canCompleteInKind) {
        setError('You do not have permission to mark in-kind donations as completed.');
        setIsSubmitting(false);
        return;
      }

      if (!form.donor_id) {
        setError('Please select a donor.');
        setIsSubmitting(false);
        return;
      }

      const statusChanging =
        String(form.status || '').toLowerCase() !==
        String(initialStatus || '').toLowerCase();
      const nextIsNonPending = !['pending', ''].includes(nextStatus);
      if (
        statusChanging &&
        (nextIsNonPending ||
          !['pending', ''].includes(String(initialStatus || '').toLowerCase())) &&
        !canReconcile &&
        !(completingInKind && canCompleteInKind)
      ) {
        setError('Only a reconciler can change donation status away from pending.');
        setIsSubmitting(false);
        return;
      }

      const payload = {
        amount: isInKind
          ? undefined
          : form.amount !== ''
            ? parseFloat(form.amount)
            : undefined,
        paid_amount: form.paid_amount !== '' ? parseFloat(form.paid_amount) : undefined,
        currency: form.currency || undefined,
        date: form.date || undefined,
        donation_type: form.donation_type || undefined,
        donation_method: form.donation_method || undefined,
        donation_source: form.donation_source || undefined,
        status: form.status || undefined,
        country: form.country || undefined,
        city: form.city || undefined,
        project_id: form.project_id || undefined,
        project_name: form.project_name || undefined,
        ref: form.ref || undefined,
        cheque_number: form.cheque_number || undefined,
        bank_name: form.bank_name || undefined,
        bank: form.bank || undefined,
        transaction_id: form.transaction_id || undefined,
        donor_id: form.donor_id ? Number(form.donor_id) : undefined,
        on_behalf_names: String(form.on_behalf_names || '').trim() || null,
      };

      if (form.campaign_id.trim() === '') payload.campaign_id = null;
      else if (form.campaign_id !== '') payload.campaign_id = parseInt(form.campaign_id, 10);

      if (form.sub_program_id.trim() === '') payload.sub_program_id = null;
      else if (form.sub_program_id !== '') payload.sub_program_id = parseInt(form.sub_program_id, 10);

      if (form.event_id.trim() === '') payload.event_id = null;
      else if (form.event_id !== '') payload.event_id = parseInt(form.event_id, 10);

      Object.keys(payload).forEach((k) => {
        if (payload[k] === undefined) delete payload[k];
      });

      await axiosInstance.patch(`/donations/${id}`, payload);

      const toUpload =
        attachmentsRef.current?.collectForSubmit?.() || pendingAttachments;
      if (toUpload.length > 0) {
        const { uploaded, failed } = await uploadPendingDonationAttachments({
          axiosInstance,
          donationId: id,
          items: toUpload,
        });
        if (uploaded > 0) {
          toast.success(
            uploaded === 1
              ? 'Attachment uploaded successfully.'
              : `${uploaded} attachments uploaded successfully.`,
          );
        }
        if (failed > 0) {
          toast.error(
            failed === 1
              ? 'Donation updated, but failed to upload 1 attachment.'
              : `Donation updated, but failed to upload ${failed} attachments.`,
          );
        }
      }

      navigate(donationViewPath(donationRoutes, id), {
        state: location.state?.fromList ? { fromList: location.state.fromList } : undefined,
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update donation');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="update-donation-wrapper">
          <div className="status-message">Loading donation...</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="form-content update-donation-wrapper">
        <PageHeader title={pageTitle} showBackButton={true} backPath={listBackPath} />
        {isInKind && (
          <div className="status-message" style={{ marginBottom: '1rem' }}>
            In-kind line items are not editable here. Amount is calculated from estimated
            values and cannot be changed. Only users with Completing permission can mark
            the donation as completed.
          </div>
        )}
        <form onSubmit={handleSubmit} className="form">
          {error && <div className="status-message status-message--error">{error}</div>}

          <div className="form-section">
            <h3 className="form-section-heading">Donor</h3>
            <SearchableDropdown
              label="Select Donor"
              placeholder="Search donors by name, email, or phone..."
              apiEndpoint="/donors/lookup"
              apiParams={{ pageSize: 20 }}
              onSelect={handleDonorSelect}
              onClear={handleDonorClear}
              value={selectedDonor}
              displayKey="name"
              debounceDelay={500}
              minSearchLength={2}
              allowResearch={true}
              required
              renderOption={(donor) => (
                <div>
                  <div style={{ fontWeight: 500, marginBottom: 4 }}>
                    {donor.name ||
                      [donor.first_name, donor.last_name].filter(Boolean).join(' ') ||
                      `Donor #${donor.id}`}
                  </div>
                  <div style={{ fontSize: 12, color: '#666' }}>
                    {[donor.email, donor.phone].filter(Boolean).join(' • ') || `ID ${donor.id}`}
                  </div>
                </div>
              )}
            />
          </div>

          <div className="form-section">
            <h3 className="form-section-heading">On behalf (optional)</h3>
            <FormInput
              label="On behalf name(s)"
              type="text"
              name="on_behalf_names"
              value={form.on_behalf_names}
              onChange={handleChange}
              placeholder="Enter name(s) this donation is on behalf of"
            />
          </div>

          <div className="form-section">
            <h3 className="form-section-heading">Donation details</h3>
            <div className="form-grid-2">
              <FormInput
                label={isInKind ? 'Amount (from estimated values)' : 'Amount'}
                type="number"
                name="amount"
                value={form.amount}
                onChange={handleChange}
                step="0.01"
                min="0"
                disabled={isInKind}
              />
              <FormInput
                label="Paid amount"
                type="number"
                name="paid_amount"
                value={form.paid_amount}
                onChange={handleChange}
                step="0.01"
                min="0"
              />
              <FormSelect
                label="Currency"
                name="currency"
                value={form.currency}
                onChange={handleChange}
                options={currencyOptions}
              />
              <FormInput
                label="Donation date"
                type="date"
                name="date"
                value={form.date}
                onChange={handleChange}
              />
              <FormSelect
                label="Donation type"
                name="donation_type"
                value={form.donation_type}
                onChange={handleChange}
                options={donationTypeOptions}
              />
              <FormSelect
                label="Payment method"
                name="donation_method"
                value={form.donation_method}
                onChange={handleChange}
                options={methodOptions}
                disabled={isInKind}
              />
              <FormSelect
                label="Source"
                name="donation_source"
                value={form.donation_source}
                onChange={handleChange}
                options={sourceOptions}
                showDefaultOption={true}
                defaultOptionText="Select source"
              />
              <FormSelect
                label="Status"
                name="status"
                value={form.status}
                onChange={handleChange}
                options={inKindStatusOptions}
                disabled={!canReconcile && !(isInKind && canCompleteInKind)}
              />
            </div>
          </div>

          {isCheque && (
            <div className="form-section">
              <h3 className="form-section-heading">Cheque</h3>
              <div className="form-grid-2">
                <FormInput
                  label="Cheque number"
                  name="cheque_number"
                  value={form.cheque_number}
                  onChange={handleChange}
                />
                <FormSelect
                  label="Bank name"
                  name="bank_name"
                  value={form.bank_name}
                  onChange={handleChange}
                  options={bankOptions}
                  showDefaultOption={true}
                  defaultOptionText="Select bank"
                />
              </div>
            </div>
          )}

          <div className="form-section">
            <h3 className="form-section-heading">Location &amp; project</h3>
            <div className="form-grid-2">
              <FormInput label="Country" name="country" value={form.country} onChange={handleChange} />
              <FormInput label="City" name="city" value={form.city} onChange={handleChange} />
              <FormInput label="Project ID" name="project_id" value={form.project_id} onChange={handleChange} />
              <FormInput label="Project name" name="project_name" value={form.project_name} onChange={handleChange} />
              <FormInput
                label="Campaign ID"
                type="number"
                name="campaign_id"
                value={form.campaign_id}
                onChange={handleChange}
                placeholder="Optional"
              />
              <FormInput
                label="Sub-program ID"
                type="number"
                name="sub_program_id"
                value={form.sub_program_id}
                onChange={handleChange}
                placeholder="Optional"
              />
              <FormInput
                label="Event ID"
                type="number"
                name="event_id"
                value={form.event_id}
                onChange={handleChange}
                placeholder="Optional"
              />
              <FormInput label="Ref" name="ref" value={form.ref} onChange={handleChange} />
            </div>
          </div>

          <div className="form-section">
            <h3 className="form-section-heading">Bank / reference</h3>
            <div className="form-grid-2">
              <FormInput label="Bank" name="bank" value={form.bank} onChange={handleChange} />
              <FormInput
                label="Transaction ID"
                name="transaction_id"
                value={form.transaction_id}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="form-section">
            {existingAttachments.length > 0 && (
              <div style={{ marginBottom: '1rem' }}>
                <h3 className="form-section-heading">Current attachments</h3>
                <ul className="donation-attachments-list">
                  {existingAttachments.map((a) => {
                    const displayName = a.description || a.file_name;
                    return (
                      <li key={a.id} className="donation-attachments-list__item">
                        <div className="donation-attachments-list__main">
                          <strong>{displayName}</strong>
                          {a.description &&
                            a.file_name &&
                            a.description !== a.file_name && (
                              <span>{a.file_name}</span>
                            )}
                        </div>
                        <div className="donation-attachments-list__actions">
                          <a href={a.file_url} target="_blank" rel="noreferrer">
                            View
                          </a>
                          <button
                            type="button"
                            onClick={() => handleRemoveExistingAttachment(a.id)}
                            disabled={removingAttachmentId === a.id || isSubmitting}
                          >
                            Remove
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            <DonationPendingAttachments
              ref={attachmentsRef}
              items={pendingAttachments}
              onChange={setPendingAttachments}
              disabled={isSubmitting}
              title={
                existingAttachments.length > 0
                  ? 'Add more attachments'
                  : 'Attachments'
              }
            />
          </div>

          <div className="form-actions" style={{ marginTop: '1rem' }}>
            <button type="submit" className="primary_btn" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
};

export default UpdateOnlineDonation;
