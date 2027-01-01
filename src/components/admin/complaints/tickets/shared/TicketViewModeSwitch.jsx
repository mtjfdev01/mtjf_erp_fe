import React from 'react';
import { FiGrid, FiList } from 'react-icons/fi';
import './TicketViewModeSwitch.css';

export default function TicketViewModeSwitch({ value = 'kanban', onChange }) {
  return (
    <div className="issue-view-mode-switch" role="group" aria-label="Ticket view mode">
      <button
        type="button"
        className={`issue-view-mode-switch__btn ${value === 'list' ? 'issue-view-mode-switch__btn--active' : ''}`}
        onClick={() => onChange?.('list')}
        aria-pressed={value === 'list'}
      >
        <FiList />
        <span>List</span>
      </button>
      <button
        type="button"
        className={`issue-view-mode-switch__btn ${value === 'kanban' ? 'issue-view-mode-switch__btn--active' : ''}`}
        onClick={() => onChange?.('kanban')}
        aria-pressed={value === 'kanban'}
      >
        <FiGrid />
        <span>Kanban</span>
      </button>
    </div>
  );
}
