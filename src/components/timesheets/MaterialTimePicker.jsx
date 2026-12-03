import React, { useEffect, useMemo, useState } from 'react';
import { FiClock } from 'react-icons/fi';
import './MaterialTimePicker.css';

const pad = (n) => String(n).padStart(2, '0');

/** "14:30" -> { hour12, minute, period } */
const parseValue = (value) => {
  const [hRaw, mRaw] = String(value || '12:00').split(':');
  let hour24 = Number(hRaw);
  let minute = Number(mRaw);
  if (!Number.isFinite(hour24)) hour24 = 12;
  if (!Number.isFinite(minute)) minute = 0;
  hour24 = ((hour24 % 24) + 24) % 24;
  minute = Math.min(59, Math.max(0, minute));
  const period = hour24 >= 12 ? 'PM' : 'AM';
  let hour12 = hour24 % 12;
  if (hour12 === 0) hour12 = 12;
  return { hour12, minute, period, hour24 };
};

/** { hour12, minute, period } -> "14:30" */
const toValue = ({ hour12, minute, period }) => {
  let h = Number(hour12) % 12;
  if (period === 'PM') h += 12;
  if (period === 'AM' && Number(hour12) === 12) h = 0;
  return `${pad(h)}:${pad(Number(minute) || 0)}`;
};

const formatDisplay = (value) => {
  const { hour12, minute, period } = parseValue(value);
  return `${pad(hour12)}:${pad(minute)} ${period}`;
};

const CLOCK_SIZE = 256;
const CENTER = CLOCK_SIZE / 2;
const RADIUS = 96;

const hourPositions = Array.from({ length: 12 }, (_, i) => {
  const hour = i + 1;
  const angle = (hour % 12) * 30 - 90; // degrees
  const rad = (angle * Math.PI) / 180;
  return {
    hour,
    x: CENTER + RADIUS * Math.cos(rad),
    y: CENTER + RADIUS * Math.sin(rad),
  };
});

/**
 * Material-style clock time picker (12h + AM/PM).
 * value / onChange use 24h "HH:mm" strings.
 */
const MaterialTimePicker = ({
  label = 'Time',
  value = '12:00',
  onChange,
  required = false,
}) => {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('hour'); // hour | minute
  const parsed = useMemo(() => parseValue(value), [value]);
  const [draft, setDraft] = useState(parsed);

  useEffect(() => {
    if (!open) return;
    setDraft(parseValue(value));
    setMode('hour');
  }, [open, value]);

  const selectedHourAngle = ((draft.hour12 % 12) * 30) - 90;
  const selectedMinuteAngle = (draft.minute * 6) - 90;
  const handAngle = mode === 'hour' ? selectedHourAngle : selectedMinuteAngle;

  const pickFromPointer = (clientX, clientY, svgEl) => {
    const rect = svgEl.getBoundingClientRect();
    const x = clientX - rect.left - CENTER;
    const y = clientY - rect.top - CENTER;
    let deg = (Math.atan2(y, x) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;

    if (mode === 'hour') {
      let hour = Math.round(deg / 30) % 12;
      if (hour === 0) hour = 12;
      setDraft((prev) => ({ ...prev, hour12: hour }));
    } else {
      const minute = Math.round(deg / 6) % 60;
      setDraft((prev) => ({ ...prev, minute }));
    }
  };

  const handleOk = () => {
    onChange?.(toValue(draft));
    setOpen(false);
  };

  return (
    <div className="mtp form-group">
      {label ? <span className="form-label">{label}{required ? ' *' : ''}</span> : null}
      <button
        type="button"
        className="mtp-trigger"
        onClick={() => setOpen(true)}
      >
        <FiClock aria-hidden="true" />
        <span>{formatDisplay(value)}</span>
      </button>

      {open ? (
        <div className="mtp-overlay" role="presentation" onClick={() => setOpen(false)}>
          <div
            className="mtp-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Select Time"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mtp-title">Select Time</h3>

            <div className="mtp-digital">
              <button
                type="button"
                className={`mtp-digit${mode === 'hour' ? ' is-active' : ''}`}
                onClick={() => setMode('hour')}
              >
                {pad(draft.hour12)}
              </button>
              <span className="mtp-colon">:</span>
              <button
                type="button"
                className={`mtp-digit${mode === 'minute' ? ' is-active' : ''}`}
                onClick={() => setMode('minute')}
              >
                {pad(draft.minute)}
              </button>
              <div className="mtp-period">
                <button
                  type="button"
                  className={draft.period === 'AM' ? 'is-active' : ''}
                  onClick={() => setDraft((p) => ({ ...p, period: 'AM' }))}
                >
                  AM
                </button>
                <button
                  type="button"
                  className={draft.period === 'PM' ? 'is-active' : ''}
                  onClick={() => setDraft((p) => ({ ...p, period: 'PM' }))}
                >
                  PM
                </button>
              </div>
            </div>

            <div className="mtp-clock-wrap">
              <svg
                className="mtp-clock"
                width={CLOCK_SIZE}
                height={CLOCK_SIZE}
                viewBox={`0 0 ${CLOCK_SIZE} ${CLOCK_SIZE}`}
                onMouseDown={(e) => {
                  pickFromPointer(e.clientX, e.clientY, e.currentTarget);
                  const svg = e.currentTarget;
                  const move = (ev) => pickFromPointer(ev.clientX, ev.clientY, svg);
                  const up = () => {
                    window.removeEventListener('mousemove', move);
                    window.removeEventListener('mouseup', up);
                    if (mode === 'hour') setMode('minute');
                  };
                  window.addEventListener('mousemove', move);
                  window.addEventListener('mouseup', up);
                }}
                onTouchStart={(e) => {
                  const touch = e.touches[0];
                  if (!touch) return;
                  pickFromPointer(touch.clientX, touch.clientY, e.currentTarget);
                }}
              >
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={CENTER - 8}
                  className="mtp-clock-face"
                />
                <line
                  x1={CENTER}
                  y1={CENTER}
                  x2={CENTER + RADIUS * Math.cos((handAngle * Math.PI) / 180)}
                  y2={CENTER + RADIUS * Math.sin((handAngle * Math.PI) / 180)}
                  className="mtp-hand"
                />
                <circle cx={CENTER} cy={CENTER} r={5} className="mtp-hub" />
                {mode === 'hour'
                  ? hourPositions.map(({ hour, x, y }) => {
                      const active = draft.hour12 === hour;
                      return (
                        <g key={hour}>
                          {active ? (
                            <circle cx={x} cy={y} r={22} className="mtp-hour-active-bg" />
                          ) : null}
                          <text
                            x={x}
                            y={y}
                            textAnchor="middle"
                            dominantBaseline="central"
                            className={`mtp-hour-label${active ? ' is-active' : ''}`}
                          >
                            {hour}
                          </text>
                        </g>
                      );
                    })
                  : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((minute) => {
                      const angle = minute * 6 - 90;
                      const rad = (angle * Math.PI) / 180;
                      const x = CENTER + RADIUS * Math.cos(rad);
                      const y = CENTER + RADIUS * Math.sin(rad);
                      const active = draft.minute === minute;
                      return (
                        <g key={minute}>
                          {active ? (
                            <circle cx={x} cy={y} r={22} className="mtp-hour-active-bg" />
                          ) : null}
                          <text
                            x={x}
                            y={y}
                            textAnchor="middle"
                            dominantBaseline="central"
                            className={`mtp-hour-label${active ? ' is-active' : ''}`}
                          >
                            {pad(minute)}
                          </text>
                        </g>
                      );
                    })}
              </svg>
            </div>

            <div className="mtp-actions">
              <button type="button" className="mtp-btn-text" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button type="button" className="mtp-btn-text mtp-btn-text--primary" onClick={handleOk}>
                OK
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default MaterialTimePicker;
