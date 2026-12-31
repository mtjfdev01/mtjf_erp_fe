import React, { useEffect } from 'react';
import ViewTask from './index';
import './TicketViewModal.css';

export default function TicketViewModal({ taskId, onClose, onTaskUpdated, onOpenTask }) {
  useEffect(() => {
    if (!taskId) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [taskId, onClose]);

  if (!taskId) return null;

  const handleOpenRelated = (nextTaskId) => {
    if (onOpenTask) {
      onOpenTask(nextTaskId);
    }
  };

  return (
    <div
      className="get-help-ticket-modal__backdrop"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="get-help-ticket-modal__panel">
        <ViewTask
          taskId={taskId}
          isModal
          onClose={onClose}
          onTaskUpdated={onTaskUpdated}
          onOpenRelatedTask={handleOpenRelated}
        />
      </div>
    </div>
  );
}
