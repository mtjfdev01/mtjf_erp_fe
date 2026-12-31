import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { FiPlus, FiTrash2 } from 'react-icons/fi';
import { SecondaryButton } from '../../../common/buttons';
import './RequestPendingAttachments.css';

const MAX_FILE_BYTES = 10 * 1024 * 1024;

function makeItem(name, file) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    file,
  };
}

/**
 * Pending attachments for request create/update.
 * On form submit, call ref.current.collectForSubmit() so a selected file
 * is included even if "Add attachment" was not clicked.
 */
const RequestPendingAttachments = forwardRef(function RequestPendingAttachments(
  { items = [], onChange, disabled = false, title = 'Attachments', fileInputId = 'task-pending-attachment-file' },
  ref,
) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const draftRef = useRef(null);
  draftRef.current = file;

  const clearDraft = () => {
    setFile(null);
    setError('');
    const input = document.getElementById(fileInputId);
    if (input) input.value = '';
  };

  useImperativeHandle(ref, () => ({
    /** Returns queued items plus the selected file, if any. */
    collectForSubmit() {
      const draftFile = draftRef.current;
      if (draftFile && draftFile.size <= MAX_FILE_BYTES) {
        const next = [...items, makeItem(draftFile.name, draftFile)];
        onChange?.(next);
        clearDraft();
        return next;
      }
      return items;
    },
  }));

  const handleFileChange = (e) => {
    const next = e.target.files?.[0] || null;
    if (next && next.size > MAX_FILE_BYTES) {
      setError('File must be 10MB or smaller');
      setFile(null);
      e.target.value = '';
      return;
    }
    setError('');
    setFile(next);
  };

  const handleAdd = () => {
    if (!file) {
      setError('Please select a file');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('File must be 10MB or smaller');
      return;
    }

    onChange?.([...items, makeItem(file.name, file)]);
    clearDraft();
  };

  const handleRemove = (id) => {
    onChange?.(items.filter((item) => item.id !== id));
  };

  return (
    <div className="task-pending-attachments">
      <div className="add-task-section-title">{title}</div>
      <p className="task-pending-attachments__hint">
        Choose a file to attach (max 10 MB each).
      </p>

      <div className="task-pending-attachments__form">
        <div className="form-group">
          <input
            id={fileInputId}
            type="file"
            className="form-input"
            onChange={handleFileChange}
            disabled={disabled}
            accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx,.txt,application/pdf,image/*"
          />
        </div>

        {error && <div className="form-error">{error}</div>}

        <SecondaryButton
          type="button"
          onClick={handleAdd}
          disabled={disabled}
          icon={<FiPlus />}
        >
          Add attachment
        </SecondaryButton>
      </div>

      {items.length > 0 && (
        <ul className="task-pending-attachments__list">
          {items.map((item) => (
            <li key={item.id} className="task-pending-attachments__item">
              <div className="task-pending-attachments__item-main">
                <strong>{item.name}</strong>
              </div>
              <button
                type="button"
                className="task-pending-attachments__remove"
                onClick={() => handleRemove(item.id)}
                disabled={disabled}
                title="Remove"
              >
                <FiTrash2 />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

export default RequestPendingAttachments;

/** Upload pending named attachments after request create/update. */
export async function uploadPendingRequestAttachments({
  axiosInstance,
  taskId,
  items,
  isInitial = true,
}) {
  if (!taskId || !items?.length) return { uploaded: 0, failed: 0 };

  let uploaded = 0;
  let failed = 0;

  for (const item of items) {
    try {
      const formData = new FormData();
      formData.append('file', item.file);
      formData.append('is_initial', isInitial ? 'true' : 'false');
      if (item.name) {
        formData.append('description', item.name);
        formData.append('name', item.name);
      }
      await axiosInstance.post(`/tickets/${taskId}/attachments/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      uploaded += 1;
    } catch (err) {
      console.error('Attachment upload error:', err);
      failed += 1;
    }
  }

  return { uploaded, failed };
}
