import React, { useState } from 'react';
import { FiSearch } from 'react-icons/fi';
import Navbar from '../../../../Navbar';
import PageHeader from '../../../../common/PageHeader';
import { PrimaryButton } from '../../../../common/buttons';
import axiosInstance from '../../../../../utils/axios';
import { getStatusLabel, formatComplaintCode, getCategoryLabel } from '../shared/complaintCaseConfig';
import '../shared/complaintCase.css';
import './index.css';

const formatTicketStatus = (status) =>
  String(status || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function TrackComplaintCase() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleTrack = async (e) => {
    e.preventDefault();
    const normalizedCode = code.trim().toUpperCase();
    setError('');
    setResult(null);
    if (/^[A-Z]{2,3}-\d{4}-\d{4}$/.test(normalizedCode)) {
      setError(
        'That is the ticket display number. Use the TKT tracking code shown on the ticket.',
      );
      return;
    }

    setLoading(true);
    try {
      const endpoint = normalizedCode.startsWith('TKT-')
        ? '/tickets/public/track'
        : '/tickets/case/public/track';
      const response = await axiosInstance.post(endpoint, {
        code:
          endpoint === '/tickets/public/track'
            ? normalizedCode
            : formatComplaintCode(normalizedCode),
      });
      setResult(response.data?.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'No complaint or ticket was found for this code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="complaint-shell">
        <PageHeader
          title="Track Complaint or Ticket"
          showBackButton
          backPath="/complaints/list"
          showAdd={false}
        />
        <div className="list-content complaint-case-track">
          <div className="complaint-case-track__card complaint-surface">
            <div className="complaint-case-track__intro">
              <div className="complaint-case-track__icon">
                <FiSearch />
              </div>
              <h2>Check complaint or ticket status</h2>
              <p>Enter the reference code you received when the complaint or ticket was submitted.</p>
            </div>

            <form onSubmit={handleTrack} className="complaint-case-track__form">
              <label className="form-label">
                Reference Code
                <input
                  className="form-input"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="CMP-... or TKT-..."
                  required
                />
              </label>
              <PrimaryButton type="submit" disabled={loading}>
                {loading ? 'Checking…' : 'Track Status'}
              </PrimaryButton>
            </form>

            <p className="complaint-case-track__hint">
              For tickets, use the TKT tracking code. Numbers like ADM-2026-0001 are display IDs, not tracking codes.
            </p>

            {error && <div className="complaint-case-track__error">{error}</div>}

            {result?.record_type === 'ticket' ? (
              <section className="complaint-case-track__result">
                <div className="complaint-case-track__result-head">
                  <span className="complaint-code">{result.ticket_tracking_code}</span>
                  <span className={`complaint-status complaint-status--${result.status}`}>
                    {formatTicketStatus(result.status)}
                  </span>
                </div>
                <h3>{result.title}</h3>
                <div className="complaint-case-track__meta">
                  <div>
                    <strong>Priority</strong>
                    <span>{formatTicketStatus(result.priority)}</span>
                  </div>
                  <div>
                    <strong>Last updated</strong>
                    <span>
                      {result.updated_at
                        ? new Date(result.updated_at).toLocaleString()
                        : '—'}
                    </span>
                  </div>
                </div>
              </section>
            ) : result ? (
              <section className="complaint-case-track__result">
                <div className="complaint-case-track__result-head">
                  <span className="complaint-code">{result.complaint_code}</span>
                  <span className={`complaint-status complaint-status--${result.status}`}>
                    {getStatusLabel(result.status)}
                  </span>
                </div>
                <h3>{result.title}</h3>
                <div className="complaint-case-track__meta">
                  <div>
                    <strong>Category</strong>
                    <span>{getCategoryLabel(result.category)}</span>
                  </div>
                  <div>
                    <strong>Meetings held</strong>
                    <span>{result.meetings_count}</span>
                  </div>
                </div>
                {result.resolution_summary && (
                  <div className="complaint-case-track__resolution">
                    <strong>Resolution</strong>
                    <p>{result.resolution_summary}</p>
                  </div>
                )}
                {result.status_history?.length > 0 && (
                  <div className="complaint-case-track__history">
                    <h4>Status History</h4>
                    <ul>
                      {result.status_history.map((item, idx) => (
                        <li key={idx}>
                          <span>{new Date(item.created_at).toLocaleString()}</span>
                          <p>{item.remarks}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
