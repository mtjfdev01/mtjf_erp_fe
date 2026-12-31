import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../../../utils/axios';
import Navbar from '../../Navbar';
import PageHeader from '../../common/PageHeader';
import {
  TYPE_NEW,
  TYPE_ONGOING,
  formatHours,
  statusClass,
} from './constants';
import './index.css';

const InitiativesDashboard = () => {
  const [rows, setRows] = useState([]);
  const [month, setMonth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axiosInstance.get('/initiatives');
      const payload = res.data?.data || {};
      setRows(Array.isArray(payload.data) ? payload.data : []);
      setMonth(payload.month || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const systems = useMemo(
    () => rows.filter((row) => row.type === TYPE_ONGOING),
    [rows],
  );
  const initiatives = useMemo(
    () => rows.filter((row) => row.type === TYPE_NEW),
    [rows],
  );
  const hours = systems.reduce(
    (sum, row) => sum + Number(row.hours_this_month || 0),
    0,
  );
  const queries = systems.reduce(
    (sum, row) => sum + Number(row.queries?.rec || 0),
    0,
  );

  return (
    <>
      <Navbar />
      <div className="list-wrapper">
        <PageHeader
          title="Initiatives dashboard"
          backPath="/initiatives"
          showBackButton
          onRefresh={load}
          refreshing={loading}
          rightElement={
            <Link to="/initiatives" className="secondary_btn">
              Initiatives
            </Link>
          }
        />
        <div className="list-content init-page">
          {error ? (
            <div className="status-message status-message--error">{error}</div>
          ) : null}
          <p className="init-month-note">
            Figures for {month?.label || 'this month'}, from Operational Queries
            and Log Time
          </p>
          <div className="init-kpis">
            <div className="init-kpi">
              <div>
                <div className="init-kpi__label">New initiatives</div>
                <div className="init-kpi__value">{initiatives.length}</div>
              </div>
            </div>
            <div className="init-kpi">
              <div>
                <div className="init-kpi__label">Ongoing systems</div>
                <div className="init-kpi__value">{systems.length}</div>
              </div>
            </div>
            <div className="init-kpi">
              <div>
                <div className="init-kpi__label">Queries this month</div>
                <div className="init-kpi__value">{queries}</div>
              </div>
            </div>
            <div className="init-kpi">
              <div>
                <div className="init-kpi__label">Hours this month</div>
                <div className="init-kpi__value">{formatHours(hours)}</div>
              </div>
            </div>
          </div>

          <div className="init-card">
            <div className="init-table-wrap">
              <table className="init-table">
                <thead>
                  <tr>
                    <th>System</th>
                    <th>Health</th>
                    <th>Queries</th>
                    <th>Open</th>
                    <th>With vendor</th>
                    <th>Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {systems.length ? (
                    systems.map((row) => (
                      <tr key={row.id}>
                        <td>{row.title}</td>
                        <td>
                          <span className={statusClass(row.status)}>
                            {row.status}
                          </span>
                        </td>
                        <td>{row.queries?.rec || 0}</td>
                        <td>{row.queries?.open || 0}</td>
                        <td>{row.queries?.vendor || 0}</td>
                        <td>{formatHours(row.hours_this_month)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="init-empty">
                        {loading ? 'Loading…' : 'No ongoing systems yet.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default InitiativesDashboard;
