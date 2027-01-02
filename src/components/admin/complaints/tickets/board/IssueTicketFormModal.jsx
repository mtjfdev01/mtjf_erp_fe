import React, { useEffect } from 'react';
import './IssueTicketFormModal.css';

export default function IssueTicketFormModal({
  mode,
  ticketId,
  defaultDepartment,
  onClose,
  onSaved,
  AddComponent,
  UpdateComponent,
}) {
  useEffect(() => {
    if (!mode) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mode, onClose]);

  if (!mode) return null;
  const FormComponent = mode === 'add' ? AddComponent : UpdateComponent;
  const formProps =
    mode === 'add'
      ? { isModal: true, defaultDepartment, onClose, onSaved }
      : { isModal: true, taskId: ticketId, onClose, onSaved };

  return (
    <div
      className="issue-ticket-form-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className="issue-ticket-form-modal-panel">
        {React.createElement(FormComponent, formProps)}
      </div>
    </div>
  );
}
