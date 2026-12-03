import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import axiosInstance from '../../../../utils/axios';
import { useAuth } from '../../../../context/AuthContext';
import { isSuperAdmin } from '../../../../utils/permissions';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';

/**
 * Read-only view of the Nest workflow registry.
 * Sidebar + page: super_admin only.
 */
const WorkflowsAndOperations = () => {
  const { user, permissions } = useAuth();
  const [kinds, setKinds] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const allowed =
    user?.role === 'super_admin' || isSuperAdmin(permissions);

  useEffect(() => {
    if (!allowed) return undefined;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError('');
        const res = await axiosInstance.get('/operational-queries/workflows');
        const payload = res.data?.data;
        if (!cancelled) {
          if (Array.isArray(payload)) {
            setKinds([]);
            setRows(payload);
          } else {
            setKinds(Array.isArray(payload?.kinds) ? payload.kinds : []);
            setRows(Array.isArray(payload?.workflows) ? payload.workflows : []);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message || 'Failed to load workflows',
          );
          setKinds([]);
          setRows([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [allowed]);

  if (!allowed) {
    return <Navigate to="/dms/operational-queries/list" replace />;
  }

  return (
    <>
      <Navbar />
      <div className="form-content">
        <PageHeader title="Workflows & Operations" />
        <p style={{ marginTop: 0, color: '#64748b', maxWidth: 720 }}>
          Query types and operations that require approval. Live requests are under{' '}
          <Link to="/dms/operational-queries/list">Operational Queries</Link>.
          Defined in code — same registry the backend enforces.
        </p>

        {error && (
          <div className="status-message status-message--error">{error}</div>
        )}

        <div className="form-section" style={{ marginBottom: 24 }}>
          <h3 className="form-section-heading">Query types</h3>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {loading && kinds.length === 0 ? (
                  <tr>
                    <td colSpan={3}>Loading…</td>
                  </tr>
                ) : (
                  kinds.map((k) => (
                    <tr key={k.kind}>
                      <td style={{ fontWeight: 600 }}>{k.label}</td>
                      <td>{k.description}</td>
                      <td>{k.enabled ? 'Enabled' : 'Skipped for now'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="form-section">
          <h3 className="form-section-heading">Registered operations</h3>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Module</th>
                  <th>Operation</th>
                  <th>Approver</th>
                  <th>Actions</th>
                  <th>Notifications</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6}>Loading…</td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No workflows registered.</td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.key}>
                      <td>{row.kind || 'actional'}</td>
                      <td>{row.module}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{row.operation}</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>
                          {row.key}
                        </div>
                      </td>
                      <td style={{ maxWidth: 240 }}>{row.approver}</td>
                      <td style={{ maxWidth: 280 }}>{row.actions}</td>
                      <td style={{ maxWidth: 280 }}>{row.notifications}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
};

export default WorkflowsAndOperations;
