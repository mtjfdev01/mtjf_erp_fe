import React, { useEffect, useId, useRef, useState } from 'react';
import './Modal.css';

function formatModalValue(value) {
  if (value == null || value === '') return '—';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function KeyValueList({ entries }) {
  return (
    <ul className="custom-modal-kv-list">
      {entries.map(([key, value]) => (
        <li key={key}>
          <span className="custom-modal-kv-key">{key}:</span>{' '}
          <strong className="custom-modal-kv-value">{formatModalValue(value)}</strong>
        </li>
      ))}
    </ul>
  );
}

/**
 * Generic overlay dialog: single flat `details` **or** grouped `sections`.
 *
 * **Backward compatible:** existing callers pass only `open`, `onClose`, `title`, `details` — unchanged.
 *
 * **Structured layout:** pass `sections` as a non-empty array of `{ title?, details }`.
 * When `sections` is provided and has length > 0, each item renders an optional sub-heading
 * (`title`) and a key-value list from `details`. The top-level `details` prop is ignored in
 * that case (use sections only, or omit `sections` to keep using flat `details`).
 *
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {string} [props.title]
 * @param {Record<string, unknown>|null} [props.details] — flat key-value map (default mode)
 * @param {Array<{ title?: string; details?: Record<string, unknown> }>} [props.sections] — grouped mode
 * @param {React.ReactNode} [props.children] — custom body (takes precedence over details/sections)
 * @param {boolean} [props.wide] — wider dialog for tables/lists
 * @param {boolean} [props.draggable] — drag by the title bar
 * @param {string} [props.panelClassName] — extra class on the dialog panel
 */
const Modal = ({
  open,
  onClose,
  details,
  title,
  sections,
  children,
  wide = false,
  draggable = false,
  panelClassName = '',
}) => {
  const titleId = useId();
  const panelRef = useRef(null);
  const dragStateRef = useRef(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) {
      setOffset({ x: 0, y: 0 });
      setDragging(false);
      dragStateRef.current = null;
    }
  }, [open]);

  useEffect(() => {
    if (!draggable || !dragging) return undefined;

    const onPointerMove = (event) => {
      const state = dragStateRef.current;
      if (!state) return;
      setOffset({
        x: state.originX + (event.clientX - state.startX),
        y: state.originY + (event.clientY - state.startY),
      });
    };

    const onPointerUp = () => {
      dragStateRef.current = null;
      setDragging(false);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [draggable, dragging]);

  if (!open) return null;

  const useSections = Array.isArray(sections) && sections.length > 0;

  const flatEntries =
    details && typeof details === 'object' && !Array.isArray(details)
      ? Object.entries(details)
      : [];

  let bodyContent;

  if (children != null) {
    bodyContent = (
      <div className="custom-modal-body custom-modal-body--custom">{children}</div>
    );
  } else if (useSections) {
    const blocks = sections
      .map((section, idx) => {
        if (!section || typeof section !== 'object') return null;
        const rowDetails = section.details;
        const entries =
          rowDetails && typeof rowDetails === 'object' && !Array.isArray(rowDetails)
            ? Object.entries(rowDetails)
            : [];
        const subTitle = section.title;
        if (!subTitle && entries.length === 0) return null;
        return (
          <div key={idx} className="custom-modal-section">
            {subTitle ? <h3 className="custom-modal-section-title">{subTitle}</h3> : null}
            {entries.length > 0 ? (
              <KeyValueList entries={entries} />
            ) : (
              <p className="custom-modal-section-empty">No details for this section.</p>
            )}
          </div>
        );
      })
      .filter(Boolean);

    bodyContent =
      blocks.length > 0 ? (
        <div className="custom-modal-body custom-modal-body--sections">{blocks}</div>
      ) : (
        <div className="custom-modal-details">
          <p>No details available.</p>
        </div>
      );
  } else if (flatEntries.length > 0) {
    bodyContent = (
      <div className="custom-modal-details">
        <KeyValueList entries={flatEntries} />
      </div>
    );
  } else {
    bodyContent = (
      <div className="custom-modal-details">
        <p>No details available.</p>
      </div>
    );
  }

  const startDrag = (event) => {
    if (!draggable || event.button !== 0) return;
    if (event.target?.closest?.('.custom-modal-close')) return;
    event.preventDefault();
    dragStateRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
    setDragging(true);
  };

  return (
    <div className="custom-modal-overlay">
      <div
        ref={panelRef}
        className={[
          'custom-modal-content',
          wide ? 'custom-modal-content--wide' : '',
          draggable ? 'custom-modal-content--draggable' : '',
          dragging ? 'custom-modal-content--dragging' : '',
          panelClassName,
        ]
          .filter(Boolean)
          .join(' ')}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={
          draggable
            ? { transform: `translate(${offset.x}px, ${offset.y}px)` }
            : undefined
        }
      >
        <button
          type="button"
          className="custom-modal-close"
          onClick={onClose}
          aria-label="Close"
        >
          &times;
        </button>
        {title ? (
          <h2
            id={titleId}
            className={
              draggable
                ? 'custom-modal-title custom-modal-title--drag'
                : 'custom-modal-title'
            }
            onPointerDown={draggable ? startDrag : undefined}
          >
            {title}
          </h2>
        ) : (
          <h2 id={titleId} className="custom-modal-title custom-modal-title--sr-only">
            Details
          </h2>
        )}
        {bodyContent}
      </div>
    </div>
  );
};

export default Modal;
