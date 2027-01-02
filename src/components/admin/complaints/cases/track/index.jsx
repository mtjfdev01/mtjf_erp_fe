import React, { useState } from 'react';
import { FiInfo, FiSearch } from 'react-icons/fi';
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
        'That is the ticket display number. Use the ISS tracking code shown on the ticket.',
      );
      return;
    }

    setLoading(true);
    try {
      const endpoint =
        normalizedCode.startsWith('ISS-') || normalizedCode.startsWith('TKT-')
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
      <div className="complaint-shell trc-page">
        <PageHeader
          title="Track Complaint or Ticket"
          showBackButton
          backPath="/complaints/list"
          showAdd={false}
        />
        <div className="list-content trc-content">
          <div className="trc-card complaint-surface">
            <div className="trc-intro">
              <div className="trc-icon">
                <FiSearch />
              </div>
            </div>

            <form onSubmit={handleTrack} className="trc-form">
              <label
                className="trc-label"
                htmlFor="complaint-track-code"
              >
                Reference code
              </label>
              <input
                id="complaint-track-code"
                className="form-input trc-input"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="CMP-... or ISS-..."
                required
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
              <PrimaryButton
                type="submit"
                disabled={loading}
                className="trc-submit"
                icon={<FiSearch aria-hidden="true" />}
              >
                {loading ? 'Checking…' : 'Track Status'}
              </PrimaryButton>
            </form>

            <p className="trc-hint">
              <FiInfo aria-hidden="true" />
              <span>
                For tickets, use the ISS tracking code, not the display number.
              </span>
            </p>

            {error && (
              <div className="trc-error" role="alert">
                {error}
              </div>
            )}

            {result?.record_type === 'ticket' ? (
              <section className="trc-result">
                <div className="trc-result-head">
                  <span className="complaint-code">{result.ticket_tracking_code}</span>
                  <span className={`complaint-status complaint-status--${result.status}`}>
                    {formatTicketStatus(result.status)}
                  </span>
                </div>
                <h3>{result.title}</h3>
                <div className="trc-meta">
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
              <section className="trc-result">
                <div className="trc-result-head">
                  <span className="complaint-code">{result.complaint_code}</span>
                  <span className={`complaint-status complaint-status--${result.status}`}>
                    {getStatusLabel(result.status)}
                  </span>
                </div>
                <h3>{result.title}</h3>
                <div className="trc-meta">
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
                  <div className="trc-resolution">
                    <strong>Resolution</strong>
                    <p>{result.resolution_summary}</p>
                  </div>
                )}
                {result.status_history?.length > 0 && (
                  <div className="trc-history">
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
