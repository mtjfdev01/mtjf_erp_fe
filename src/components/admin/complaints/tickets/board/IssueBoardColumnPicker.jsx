import React, { useEffect, useRef } from 'react';
import { FiChevronDown, FiEye } from 'react-icons/fi';
import { ISSUE_BOARD_COLUMNS } from '../shared/issueBoardConfig';

export default function IssueBoardColumnPicker({
  open,
  onToggle,
  onClose,
  visibleColumnIds,
  columnCounts,
  onToggleColumn,
  onShowAll,
  onHideAll,
}) {
  const pickerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open, onClose]);

  const visibleCount = visibleColumnIds.size;

  return (
    <div className="issue-board-column-picker" ref={pickerRef}>
      <button
        type="button"
        className={`issue-board-column-picker-trigger ${open ? 'issue-board-column-picker-trigger--open' : ''}`}
        onClick={onToggle}
        aria-expanded={open}
      >
        <FiEye />
        <span>Show/hide columns</span>
        <FiChevronDown className="issue-board-column-picker-chevron" />
      </button>
      {open && (
        <div className="issue-board-column-picker-dropdown">
          <div className="issue-board-column-picker-header">
            <span className="issue-board-column-picker-title">Visible columns</span>
            <div className="issue-board-column-picker-header-actions">
              <button type="button" onClick={onShowAll}>Show all</button>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={onHideAll}>Hide all</button>
            </div>
          </div>
          <ul className="issue-board-column-picker-list">
            {ISSUE_BOARD_COLUMNS.map((column) => {
              const checked = visibleColumnIds.has(column.id);
              const count = columnCounts[column.id] ?? 0;
              return (
                <li key={column.id}>
                  <label className="issue-board-column-picker-item">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleColumn(column.id)}
                    />
                    <span
                      className="issue-board-column-dot"
                      style={{ backgroundColor: column.color }}
                    />
                    <span className="issue-board-column-picker-label">{column.label}</span>
                    <span className="issue-board-column-picker-count">{count}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <p className="issue-board-column-picker-footer">
            {visibleCount} of {ISSUE_BOARD_COLUMNS.length} columns shown
          </p>
        </div>
      )}
    </div>
  );
}
