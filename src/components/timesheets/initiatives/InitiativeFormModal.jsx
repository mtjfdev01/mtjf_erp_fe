import React, { useEffect, useMemo, useState } from 'react';
import axiosInstance from '../../../utils/axios';
import Modal from '../../common/Modal';
import SearchableDropdown from '../../common/SearchableDropdown';
import {
  INITIATIVE_ENTITIES,
  NEW_STATUSES,
  ONGOING_STATUSES,
  TYPE_NEW,
  TYPE_ONGOING,
} from './constants';

export const ownerLabel = (user) =>
  `${user?.first_name || ''} ${user?.last_name || ''}`.trim() ||
  user?.full_name ||
  user?.name ||
  user?.email ||
  '';

const toOwnerOption = (user) => {
  if (!user) return null;
  const full_name = ownerLabel(user);
  if (!full_name && !user.id) return null;
  return {
    id: user.id || null,
    first_name: user.first_name,
    last_name: user.last_name,
    email: user.email,
    full_name: full_name || user.full_name || '',
    department: user.department,
    role: user.role,
  };
};

const emptyForm = (ownerUser, type) => ({
  title: '',
  type: type || TYPE_NEW,
  ownerUser: ownerUser || null,
  entities: [],
  outcome: '',
  start_date: '',
  target_date: '',
  status: type === TYPE_ONGOING ? 'Running' : 'Not started',
  pct: '',
  support: '',
  measure: '',
  remarks: '',
  vendor: '',
});

const fromRow = (row, ownerUser) => ({
  title: row.title || '',
  type: row.type || TYPE_NEW,
  ownerUser:
    ownerUser ||
    (row.owner
      ? { id: row.owner_id || null, full_name: row.owner }
      : null),
  entities: Array.isArray(row.entities) ? row.entities : [],
  outcome: row.outcome || '',
  start_date: row.start_date || '',
  target_date: row.target_date || '',
  status: row.status || 'Not started',
  pct: row.pct == null ? '' : String(row.pct),
  support: row.support || '',
  measure: row.measure || '',
  remarks: row.remarks || '',
  vendor: row.vendor || '',
});

const InitiativeFormModal = ({
  open,
  onClose,
  onSave,
  editing = null,
  defaultOwnerUser = null,
  defaultType = TYPE_NEW,
  saving = false,
}) => {
  const [form, setForm] = useState(() =>
    emptyForm(toOwnerOption(defaultOwnerUser), defaultType),
  );
  const [error, setError] = useState('');
  const [userOptions, setUserOptions] = useState([]);
  const ongoing = form.type === TYPE_ONGOING;

  const defaultOwner = useMemo(
    () => toOwnerOption(defaultOwnerUser),
    [defaultOwnerUser],
  );

  useEffect(() => {
    if (!open) return;
    setError('');
    let cancelled = false;

    const loadUsers = async () => {
      try {
        const res = await axiosInstance.get('/users/options', {
          params: { active: true },
        });
        const rows = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.data)
            ? res.data.data
            : [];
        if (!cancelled) setUserOptions(rows.map(toOwnerOption).filter(Boolean));
      } catch {
        if (!cancelled) setUserOptions([]);
      }
    };

    const loadForm = async () => {
      if (!editing) {
        setForm(emptyForm(defaultOwner, defaultType || TYPE_NEW));
        return;
      }

      let ownerUser = editing.owner
        ? { id: editing.owner_id || null, full_name: editing.owner }
        : defaultOwner;

      if (editing.owner_id) {
        try {
          const res = await axiosInstance.get('/users/by-ids', {
            params: { ids: editing.owner_id },
          });
          const rows = Array.isArray(res.data)
            ? res.data
            : Array.isArray(res.data?.data)
              ? res.data.data
              : [];
          ownerUser = toOwnerOption(rows[0]) || ownerUser;
        } catch {
          // Keep the stored owner name if the user lookup fails.
        }
      }

      if (!cancelled) setForm(fromRow(editing, ownerUser));
    };

    loadUsers();
    loadForm();
    return () => {
      cancelled = true;
    };
  }, [open, editing, defaultOwner, defaultType]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const changeType = (type) => {
    const statuses = type === TYPE_ONGOING ? ONGOING_STATUSES : NEW_STATUSES;
    setForm((prev) => ({
      ...prev,
      type,
      status: statuses.includes(prev.status) ? prev.status : statuses[0],
      target_date: type === TYPE_ONGOING ? '' : prev.target_date,
      pct: type === TYPE_ONGOING ? '' : prev.pct,
    }));
  };

  const toggleEntity = (entity) => {
    setForm((prev) => ({
      ...prev,
      entities: prev.entities.includes(entity)
        ? prev.entities.filter((item) => item !== entity)
        : [...prev.entities, entity],
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const ownerName = ownerLabel(form.ownerUser);
    const errs = [];
    if (!form.title.trim()) errs.push('Name is required.');
    if (!ownerName) errs.push('Owner is required.');
    if (!form.entities.length) errs.push('Select at least one entity.');
    if (!ongoing && !form.target_date) {
      errs.push('A new initiative needs a target date.');
    }
    if (
      !ongoing &&
      form.start_date &&
      form.target_date &&
      form.target_date < form.start_date
    ) {
      errs.push('Target date cannot be before start date.');
    }
    if (ongoing && !form.measure.trim()) {
      errs.push(
        'Say how this system is judged each month (How success is measured).',
      );
    }
    if (errs.length) {
      setError(errs.join(' '));
      return;
    }

    try {
      await onSave({
        title: form.title.trim(),
        type: form.type,
        owner: ownerName,
        owner_id: form.ownerUser?.id || null,
        entities: form.entities,
        outcome: form.outcome.trim(),
        start_date: form.start_date || null,
        target_date: ongoing ? null : form.target_date,
        status: form.status,
        pct: ongoing || form.pct === '' ? null : Number(form.pct),
        support: form.support.trim(),
        measure: form.measure.trim(),
        remarks: form.remarks.trim(),
        vendor: ongoing ? form.vendor.trim() : '',
      });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to save');
    }
  };

  const statuses = ongoing ? ONGOING_STATUSES : NEW_STATUSES;

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={
        editing
          ? ongoing
            ? 'Edit Ongoing System'
            : 'Edit Initiative'
          : 'New Initiative'
      }
    >
      <form className="init-form" onSubmit={handleSubmit}>
        {error ? <div className="init-form__error">{error}</div> : null}
        <div className="init-form__grid">
          <label className="init-form__full">
            {ongoing ? 'System name' : 'Initiative'} *
            <input
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              placeholder="e.g. MTJ HRMS go-live"
            />
          </label>
          <label>
            Type *
            <select
              value={form.type}
              onChange={(e) => changeType(e.target.value)}
            >
              <option value={TYPE_NEW}>New initiative</option>
              <option value={TYPE_ONGOING}>Ongoing system</option>
            </select>
          </label>
          <div className="init-form__owner">
            <SearchableDropdown
              label="Owner"
              required
              placeholder="Search user by name or email"
              apiEndpoint="/users/options"
              apiParams={{ active: true }}
              staticOptions={userOptions}
              value={form.ownerUser}
              displayKey="full_name"
              minSearchLength={1}
              debounceDelay={300}
              allowResearch
              onSelect={(user) => setField('ownerUser', toOwnerOption(user))}
              onClear={() => setField('ownerUser', null)}
              renderOption={(user) => (
                <div>
                  <div className="init-form__owner-name">{ownerLabel(user)}</div>
                  {user.email ? (
                    <div className="init-form__owner-email">{user.email}</div>
                  ) : null}
                </div>
              )}
            />
          </div>
          <div className="init-form__full">
            <span>Entity *</span>
            <div className="init-form__entities">
              {INITIATIVE_ENTITIES.map((entity) => (
                <label key={entity}>
                  <input
                    type="checkbox"
                    checked={form.entities.includes(entity)}
                    onChange={() => toggleEntity(entity)}
                  />
                  {entity}
                </label>
              ))}
            </div>
          </div>
          <label className="init-form__full">
            Expected outcome
            <textarea
              value={form.outcome}
              onChange={(e) => setField('outcome', e.target.value)}
              placeholder="What will be true when this is done?"
            />
          </label>
          <label>
            {ongoing ? 'Live since' : 'Start date'}
            <input
              type="date"
              value={form.start_date}
              onChange={(e) => setField('start_date', e.target.value)}
            />
          </label>
          {!ongoing ? (
            <label>
              Target date *
              <input
                type="date"
                value={form.target_date}
                onChange={(e) => setField('target_date', e.target.value)}
              />
              <small>Leave empty only for ongoing systems.</small>
            </label>
          ) : (
            <>
              <label>
                Vendor / built by
                <input
                  value={form.vendor}
                  onChange={(e) => setField('vendor', e.target.value)}
                  placeholder="e.g. Rented from Bitline, or In-house"
                />
              </label>
              <label>
                Review cycle
                <input value="Monthly" readOnly />
              </label>
            </>
          )}
          <label>
            {ongoing ? 'Health' : 'Status'}
            <select
              value={form.status}
              onChange={(e) => setField('status', e.target.value)}
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          {!ongoing ? (
            <label>
              % complete
              <input
                type="number"
                min="0"
                max="100"
                value={form.pct}
                onChange={(e) => setField('pct', e.target.value)}
                placeholder="0 – 100"
              />
            </label>
          ) : null}
          <label className="init-form__full">
            Support needed
            <input
              value={form.support}
              onChange={(e) => setField('support', e.target.value)}
              placeholder="Departments, vendors or people needed"
            />
          </label>
          <label className="init-form__full">
            How success is measured{ongoing ? ' *' : ''}
            <input
              value={form.measure}
              onChange={(e) => setField('measure', e.target.value)}
              placeholder="e.g. One full month of payroll processed with no manual corrections"
            />
          </label>
          <label className="init-form__full">
            Remarks / last update
            <textarea
              value={form.remarks}
              onChange={(e) => setField('remarks', e.target.value)}
              placeholder="Latest progress, blockers, next step"
            />
          </label>
        </div>
        <div className="init-form__actions">
          <button type="button" className="secondary_btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary_btn" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Save initiative'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default InitiativeFormModal;
