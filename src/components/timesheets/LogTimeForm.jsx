import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiMic, FiMicOff } from 'react-icons/fi';
import SpeechRecognition, { useSpeechRecognition } from 'react-speech-recognition';
import axiosInstance from '../../utils/axios';
import FormInput from '../common/FormInput';
import Modal from '../common/Modal';
import MaterialTimePicker from './MaterialTimePicker';
import {
  appTzWallToIso,
  formatTime24Pkt,
  formatYmdPkt,
  getPktDateTimeParts,
  parseBackendUtcDate,
  todayYmdPkt,
} from '../../utils/pakistanTime';

const pad = (n) => String(n).padStart(2, '0');

const toDateKey = (date = new Date()) => {
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)) {
    return date.slice(0, 10);
  }
  return formatYmdPkt(date) || todayYmdPkt();
};

const toTimeValue = (date = new Date()) => {
  const d = date instanceof Date ? date : parseBackendUtcDate(date);
  if (!d) {
    const p = getPktDateTimeParts(new Date());
    return `${pad(p.hour)}:${pad(p.minute)}`;
  }
  return formatTime24Pkt(d, '');
};

const combineDateAndTime = (dateKey, timeValue) => {
  const iso = appTzWallToIso(dateKey, timeValue);
  if (!iso) return null;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

const emptyForm = (prefill = {}) => {
  const nowParts = getPktDateTimeParts(new Date());
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const hourAgoParts = getPktDateTimeParts(hourAgo);
  const today = todayYmdPkt();
  return {
    description: prefill.description || '',
    item: prefill.item || '',
    task_id: prefill.task_id || '',
    query_id: prefill.query_id || '',
    start_date: prefill.start_date || today,
    end_date: prefill.end_date || today,
    start_time:
      prefill.start_time ||
      `${pad(hourAgoParts.hour)}:${pad(hourAgoParts.minute)}`,
    end_time:
      prefill.end_time || `${pad(nowParts.hour)}:${pad(nowParts.minute)}`,
  };
};

const durationMinutes = (startDate, startTime, endDate, endTime) => {
  const start = combineDateAndTime(startDate, startTime);
  const end = combineDateAndTime(endDate, endTime);
  if (!start || !end) return null;
  return Math.round((end - start) / 60000);
};

const formatDurationPreview = (startDate, startTime, endDate, endTime) => {
  const minutes = durationMinutes(startDate, startTime, endDate, endTime);
  if (minutes == null || minutes <= 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
};

const readRecent = () => {
  try {
    return JSON.parse(localStorage.getItem('ts_recent_initiatives') || '[]');
  } catch {
    return [];
  }
};

const rememberRecent = (id) => {
  try {
    const next = [String(id), ...readRecent().filter((item) => String(item) !== String(id))].slice(0, 3);
    localStorage.setItem('ts_recent_initiatives', JSON.stringify(next));
  } catch {
    /* ignore */
  }
};

/**
 * Shared Log Time form (modal).
 * Date defaults to today. Description is required.
 */
const LogTimeForm = ({ open, onClose, onSaved, editEntry = null }) => {
  const [form, setForm] = useState(() => emptyForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [initiatives, setInitiatives] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [queries, setQueries] = useState([]);
  const dictationBaseRef = useRef('');

  const selectedItem = useMemo(() => {
    if (form.item === 'general') return { id: 'general', type: 'general' };
    return initiatives.find((item) => String(item.id) === String(form.item)) || null;
  }, [form.item, initiatives]);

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
      const item =
        editEntry.work_scope === 'general'
          ? 'general'
          : editEntry.initiative_id
            ? String(editEntry.initiative_id)
            : '';
      setForm({
        description: editEntry.description || '',
        item,
        task_id: editEntry.task_id ? String(editEntry.task_id) : '',
        query_id: editEntry.operational_query_id
          ? String(editEntry.operational_query_id)
          : '',
        start_date: toDateKey(started),
        end_date: toDateKey(ended),
        start_time: toTimeValue(started),
        end_time: toTimeValue(ended),
      });
    } else {
      setForm(emptyForm());
    }
    setError('');
    resetTranscript();
    if (listening) {
      SpeechRecognition.stopListening();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editEntry]);

  useEffect(() => {
    if (!open && listening) {
      SpeechRecognition.stopListening();
    }
  }, [open, listening]);

  useEffect(() => {
    if (!open) return undefined;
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
  }, [open]);

  useEffect(() => {
    if (!open || !selectedItem || selectedItem.type === 'general') {
      setTasks([]);
      setQueries([]);
      return undefined;
    }
    let cancelled = false;
    if (selectedItem.type === 'new_initiative') {
      axiosInstance
        .get(`/initiatives/${selectedItem.id}/tasks`)
        .then((res) => {
          if (!cancelled) setTasks(res.data?.data || []);
        })
        .catch(() => {
          if (!cancelled) setTasks([]);
        });
      setQueries([]);
    } else if (selectedItem.type === 'ongoing_system') {
      axiosInstance
        .get(`/initiatives/${selectedItem.id}/open-queries`)
        .then((res) => {
          if (!cancelled) setQueries(res.data?.data || []);
        })
        .catch(() => {
          if (!cancelled) setQueries([]);
        });
      setTasks([]);
    }
    return () => {
      cancelled = true;
    };
  }, [open, selectedItem]);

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

  const minutes = durationMinutes(
    form.start_date,
    form.start_time,
    form.end_date,
    form.end_time,
  );

  const loggableItems = useMemo(
    () =>
      initiatives.filter((item) => {
        if (String(item.id) === String(form.item)) return true;
        if (item.type === 'new_initiative') return item.status !== 'Done';
        if (item.type === 'ongoing_system') return item.status !== 'Retired';
        return true;
      }),
    [initiatives, form.item],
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

    const description = String(form.description || '').trim();
    const legacyEdit = Boolean(editEntry?.id) && !editEntry?.work_scope && !editEntry?.initiative_id;
    if (!form.item && !legacyEdit) {
      setError('Select the initiative or system this time was spent on.');
      return;
    }
    if (!legacyEdit && description.length < 15) {
      setError('Write a description of at least 15 characters.');
      return;
    }
    if (legacyEdit && !description) {
      setError('Description is required.');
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
    const minutes = Math.round((endedAt - startedAt) / 60000);
    if (!legacyEdit && minutes > 12 * 60) {
      setError('One entry cannot be longer than 12 hours.');
      return;
    }

    const payload = {
      description,
      started_at: startedAt.toISOString(),
      ended_at: endedAt.toISOString(),
    };
    if (form.item === 'general') {
      payload.work_scope = 'general';
      payload.initiative_id = null;
      payload.task_id = null;
      payload.operational_query_id = null;
      rememberRecent('general');
    } else if (form.item) {
      payload.work_scope =
        selectedItem?.type === 'ongoing_system' ? 'ongoing' : 'new';
      payload.initiative_id = Number(form.item);
      payload.task_id =
        selectedItem?.type === 'new_initiative' && form.task_id
          ? Number(form.task_id)
          : null;
      payload.operational_query_id =
        selectedItem?.type === 'ongoing_system' && form.query_id
          ? Number(form.query_id)
          : null;
      rememberRecent(form.item);
    }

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

        <div className="timesheet-log-form__work">
          <div className="timesheet-log-form__work-main">
            <div className="timesheet-log-form__label-row">
              <label className="form-label" htmlFor="initiative_item">
                Initiative / System <span className="timesheet-log-form__req">*</span>
              </label>
              {selectedItem?.type === 'new_initiative' ? (
                <span className="timesheet-log-form__badge timesheet-log-form__badge--new">
                  New initiative
                </span>
              ) : null}
              {selectedItem?.type === 'ongoing_system' ? (
                <span className="timesheet-log-form__badge timesheet-log-form__badge--ongoing">
                  Ongoing system
                </span>
              ) : null}
              {selectedItem?.type === 'general' ? (
                <span className="timesheet-log-form__badge">General</span>
              ) : null}
            </div>
            <select
              id="initiative_item"
              className="form-control"
              value={form.item}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  item: e.target.value,
                  task_id: '',
                  query_id: '',
                }))
              }
            >
              <option value="">Select initiative or system…</option>
              {(() => {
                const recent = readRecent()
                  .map((id) =>
                    id === 'general'
                      ? { id: 'general', title: 'General / Admin (meetings, admin, other)' }
                      : loggableItems.find((item) => String(item.id) === String(id)),
                  )
                  .filter(Boolean);
                if (!recent.length) return null;
                return (
                  <optgroup label="Recent">
                    {recent.map((item) => (
                      <option key={`recent-${item.id}`} value={item.id}>
                        {item.title}
                      </option>
                    ))}
                  </optgroup>
                );
              })()}
              {loggableItems.some((item) => item.type === 'new_initiative') ? (
                <optgroup label="New initiatives">
                  {loggableItems
                    .filter((item) => item.type === 'new_initiative')
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title}
                      </option>
                    ))}
                </optgroup>
              ) : null}
              {loggableItems.some((item) => item.type === 'ongoing_system') ? (
                <optgroup label="Ongoing systems">
                  {loggableItems
                    .filter((item) => item.type === 'ongoing_system')
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title}
                      </option>
                    ))}
                </optgroup>
              ) : null}
              <optgroup label="Other">
                <option value="general">General / Admin (meetings, admin, other)</option>
              </optgroup>
            </select>
            <p className="timesheet-log-form__hint">
              {!selectedItem
                ? 'Pick what this time was spent on.'
                : selectedItem.type === 'new_initiative'
                  ? "Hours count towards this initiative's progress."
                  : selectedItem.type === 'ongoing_system'
                    ? 'Hours count as support time for this system.'
                    : "Use only when the work isn't for any initiative or system."}
            </p>
          </div>
          {selectedItem?.type === 'new_initiative' ? (
            <label className="form-label" htmlFor="initiative_task">
              Task
              <select
                id="initiative_task"
                className="form-control"
                value={form.task_id}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, task_id: e.target.value }))
                }
              >
                <option value="">No specific task</option>
                {tasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    #{task.id} · {task.title}
                  </option>
                ))}
              </select>
              <span className="timesheet-log-form__hint">
                Optional. Only this initiative&apos;s tasks are listed.
              </span>
            </label>
          ) : null}
          {selectedItem?.type === 'ongoing_system' ? (
            <label className="form-label" htmlFor="initiative_query">
              Query #
              <select
                id="initiative_query"
                className="form-control"
                value={form.query_id}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, query_id: e.target.value }))
                }
              >
                <option value="">Routine work / no query</option>
                {queries.map((query) => (
                  <option key={query.id} value={query.id}>
                    #{query.id} · {query.title}
                    {query.waiting_on_vendor ? ' (with vendor)' : ''}
                  </option>
                ))}
              </select>
              <span className="timesheet-log-form__hint">
                Optional. Not listed?{' '}
                <Link
                  to={`/dms/operational-queries/add?initiative_id=${selectedItem.id}`}
                >
                  Log a new query
                </Link>
              </span>
            </label>
          ) : null}
        </div>

        <div className="timesheet-log-form__desc">
          <div className="timesheet-log-form__desc-head">
            <label className="form-label" htmlFor="description">
              Description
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
              listening ? 'Listening… speak now' : 'Describe what you worked on…'
            }
            required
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
          {minutes != null && minutes > 240 ? (
            <span className="timesheet-log-form__warn">
              Over 4 hours in one entry. Consider splitting it by task so the work is visible.
            </span>
          ) : null}
        </p>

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
