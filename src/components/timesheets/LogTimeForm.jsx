import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FiMic, FiMicOff } from 'react-icons/fi';
import SpeechRecognition, { useSpeechRecognition } from 'react-speech-recognition';
import axiosInstance from '../../utils/axios';
import FormInput from '../common/FormInput';
import SearchableDropdown from '../common/SearchableDropdown';
import Modal from '../common/Modal';
import MaterialTimePicker from './MaterialTimePicker';

const pad = (n) => String(n).padStart(2, '0');

const toDateKey = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return toDateKey(new Date());
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const toTimeValue = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const combineDateAndTime = (dateKey, timeValue) => {
  if (!dateKey || !timeValue) return null;
  const [h, m] = String(timeValue).split(':').map((v) => Number(v));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  const [y, mo, d] = String(dateKey).split('-').map((v) => Number(v));
  const dt = new Date(y, mo - 1, d, h, m, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

const emptyForm = (prefill = {}) => {
  const now = new Date();
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const today = toDateKey(now);
  return {
    task: prefill.task || null,
    description: prefill.description || '',
    start_date: prefill.start_date || today,
    end_date: prefill.end_date || today,
    start_time: prefill.start_time || toTimeValue(hourAgo),
    end_time: prefill.end_time || toTimeValue(now),
  };
};

const formatDurationPreview = (startDate, startTime, endDate, endTime) => {
  const start = combineDateAndTime(startDate, startTime);
  const end = combineDateAndTime(endDate, endTime);
  if (!start || !end || end <= start) return '—';
  const seconds = Math.round((end - start) / 1000);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
};

/**
 * Shared Log Time form (modal).
 * Date defaults to today (not shown). Task is optional; description required without task.
 */
const LogTimeForm = ({
  open,
  onClose,
  onSaved,
  initialTask = null,
  editEntry = null,
}) => {
  const [form, setForm] = useState(() => emptyForm({ task: initialTask }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dictationBaseRef = useRef('');

  const {
    transcript,
    listening,
    resetTranscript,
    browserSupportsSpeechRecognition,
  } = useSpeechRecognition();

  useEffect(() => {
    if (!open) return;
    if (editEntry) {
      const started = new Date(editEntry.started_at);
      const ended = new Date(editEntry.ended_at);
      setForm({
        task: editEntry.task
          ? {
              id: editEntry.task.id,
              label: editEntry.task.title || editEntry.task.label || `#${editEntry.task.id}`,
              name: editEntry.task.title || editEntry.task.label,
            }
          : null,
        description: editEntry.description || '',
        start_date: toDateKey(started),
        end_date: toDateKey(ended),
        start_time: toTimeValue(started),
        end_time: toTimeValue(ended),
      });
    } else {
      setForm(emptyForm({ task: initialTask }));
    }
    setError('');
    resetTranscript();
    if (listening) {
      SpeechRecognition.stopListening();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editEntry, initialTask]);

  useEffect(() => {
    if (!open && listening) {
      SpeechRecognition.stopListening();
    }
  }, [open, listening]);

  // Stream voice transcript into description while listening
  useEffect(() => {
    if (!listening) return;
    const base = dictationBaseRef.current.trim();
    const spoken = String(transcript || '').trim();
    const next = [base, spoken].filter(Boolean).join(' ');
    setForm((prev) =>
      prev.description === next ? prev : { ...prev, description: next },
    );
  }, [transcript, listening]);

  const durationPreview = useMemo(
    () =>
      formatDurationPreview(
        form.start_date,
        form.start_time,
        form.end_date,
        form.end_time,
      ),
    [form.start_date, form.start_time, form.end_date, form.end_time],
  );

  const toggleMic = () => {
    if (!browserSupportsSpeechRecognition) {
      setError('Voice input is not supported in this browser. Try Chrome.');
      return;
    }
    if (listening) {
      SpeechRecognition.stopListening();
      return;
    }
    dictationBaseRef.current = String(form.description || '').trim();
    resetTranscript();
    setError('');
    SpeechRecognition.startListening({ continuous: true, language: 'en-US' });
  };

  const handleClose = () => {
    if (listening) SpeechRecognition.stopListening();
    onClose?.();
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    setError('');
    if (listening) SpeechRecognition.stopListening();

    const taskId = form.task?.id ? Number(form.task.id) : null;
    const description = String(form.description || '').trim();
    if (!taskId && !description) {
      setError('Enter a description or select a task.');
      return;
    }
    if (!form.start_date || !form.end_date || !form.start_time || !form.end_time) {
      setError('Start and end date/time are required.');
      return;
    }

    const startedAt = combineDateAndTime(form.start_date, form.start_time);
    const endedAt = combineDateAndTime(form.end_date, form.end_time);
    if (!startedAt || !endedAt) {
      setError('Invalid date or time.');
      return;
    }
    if (endedAt <= startedAt) {
      setError('End time must be after start time.');
      return;
    }

    const payload = {
      task_id: taskId,
      description: description || undefined,
      started_at: startedAt.toISOString(),
      ended_at: endedAt.toISOString(),
    };

    setSaving(true);
    try {
      if (editEntry?.id) {
        await axiosInstance.patch(`/timesheets/${editEntry.id}`, payload);
      } else {
        await axiosInstance.post('/timesheets', payload);
      }
      onSaved?.();
      handleClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save work log');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={editEntry ? 'Edit Time Entry' : 'Log Time'}
      wide
    >
      <form className="timesheet-log-form" onSubmit={handleSubmit}>
        {error ? (
          <div className="status-message status-message--error" style={{ marginBottom: 12 }}>
            {error}
          </div>
        ) : null}

        <div className="timesheet-log-form__desc">
          <div className="timesheet-log-form__desc-head">
            <label className="form-label" htmlFor="description">
              {form.task ? 'Note (optional)' : 'Description'}
            </label>
            <button
              type="button"
              className={`timesheet-mic-btn${listening ? ' timesheet-mic-btn--active' : ''}`}
              onClick={toggleMic}
              title={
                !browserSupportsSpeechRecognition
                  ? 'Voice input not supported in this browser'
                  : listening
                    ? 'Stop listening'
                    : 'Speak description'
              }
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              disabled={!browserSupportsSpeechRecognition}
            >
              {listening ? <FiMicOff /> : <FiMic />}
            </button>
          </div>
          <FormInput
            name="description"
            type="textarea"
            value={form.description}
            onChange={(e) => {
              const value = e.target.value;
              setForm((prev) => ({ ...prev, description: value }));
              if (listening) {
                dictationBaseRef.current = value;
                resetTranscript();
              }
            }}
            placeholder={
              listening
                ? 'Listening… speak now'
                : form.task
                  ? 'Optional note about this work…'
                  : 'Describe what you worked on…'
            }
            required={!form.task}
            rows={3}
          />
          {listening ? (
            <p className="timesheet-log-form__listening">Listening… tap mic to stop</p>
          ) : null}
        </div>

        <div className="timesheet-log-form__row timesheet-log-form__row--datetime">
          <FormInput
            label="Start date"
            name="start_date"
            type="date"
            value={form.start_date}
            onChange={(e) => {
              const start_date = e.target.value;
              setForm((prev) => ({
                ...prev,
                start_date,
                // Keep end on/after start when start moves forward
                end_date:
                  prev.end_date && prev.end_date < start_date
                    ? start_date
                    : prev.end_date,
              }));
            }}
            required
          />
          <MaterialTimePicker
            label="Start time"
            value={form.start_time}
            onChange={(start_time) => setForm((prev) => ({ ...prev, start_time }))}
            required
          />
        </div>

        <div className="timesheet-log-form__row timesheet-log-form__row--datetime">
          <FormInput
            label="End date"
            name="end_date"
            type="date"
            value={form.end_date}
            onChange={(e) => setForm((prev) => ({ ...prev, end_date: e.target.value }))}
            min={form.start_date || undefined}
            required
          />
          <MaterialTimePicker
            label="End time"
            value={form.end_time}
            onChange={(end_time) => setForm((prev) => ({ ...prev, end_time }))}
            required
          />
        </div>

        <p className="timesheet-log-form__duration">
          Duration: <strong>{durationPreview}</strong>
        </p>

        <SearchableDropdown
          label="Task (optional)"
          placeholder="Search tasks…"
          apiEndpoint="/tasks/lookup"
          searchParamName="search"
          minSearchLength={1}
          displayKey="label"
          value={form.task}
          onSelect={(item) =>
            setForm((prev) => ({
              ...prev,
              task: item
                ? {
                    id: item.id,
                    label: item.label || item.name || item.title || `#${item.id}`,
                    name: item.label || item.name || item.title,
                  }
                : null,
            }))
          }
          onClear={() => setForm((prev) => ({ ...prev, task: null }))}
          renderOption={(item) => (
            <span>{item.label || item.name || item.title || `#${item.id}`}</span>
          )}
        />

        <div className="timesheet-log-form__actions">
          <button type="button" className="secondary_btn" onClick={handleClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary_btn" disabled={saving}>
            {saving ? 'Saving…' : editEntry ? 'Save changes' : 'Save entry'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default LogTimeForm;
