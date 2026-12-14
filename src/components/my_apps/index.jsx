import React, { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { FiExternalLink, FiLogOut } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import './myApps.css';

/**
 * Temporary open portal: every signed-in staff user sees these apps.
 * Assignment gating will be re-enabled later.
 */
const PORTAL_APPS = [
  {
    app_key: 'dms',
    display_name: 'Donor Management System',
    image: '/assets/images/projects/donor management system.jpg',
    launch_url: 'https://erp.mtjfoundation.pk/',
    enterInAppPath: '/welcome',
  },
  {
    app_key: 'documents',
    display_name: 'Documents',
    image: '/assets/images/projects/documents system.jpg',
    launch_url: 'https://frontbms-production.up.railway.app/',
  },
  {
    app_key: 'aas_clinics',
    display_name: 'AAS Clinics',
    image: '/assets/images/projects/AAS Clinics Logo.png',
    launch_url: 'https://aasclinics.mtjfoundation.pk/',
  },
  {
    app_key: 'internal_chat',
    display_name: 'Chat Talk',
    image: '/assets/images/projects/chat app.webp',
    launch_url: 'https://chattask.up.railway.app/',
    usesHandoff: true,
  },
];

const MyApps = () => {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [launching, setLaunching] = useState(null);

  const greeting = useMemo(() => {
    const name = [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim();
    return name || user?.email || 'there';
  }, [user]);

  if (loading) {
    return (
      <div className="portal-shell">
        <div className="portal-loading">Loading…</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  const openApp = (app) => {
    setLaunching(app.app_key);
    try {
      // Same ERP host → enter DMS shell (sidebar routes), not a full external bounce.
      if (app.enterInAppPath) {
        const targetHost = (() => {
          try {
            return new URL(app.launch_url).hostname;
          } catch {
            return '';
          }
        })();
        const here = window.location.hostname;
        if (
          !targetHost ||
          here === targetHost ||
          here === 'localhost' ||
          here === '127.0.0.1'
        ) {
          navigate(app.enterInAppPath);
          return;
        }
      }

      if (app.usesHandoff) {
        const token = localStorage.getItem('jwt_token') || '';
        const url = new URL(app.launch_url);
        if (token) {
          url.hash = `shell_handoff=${encodeURIComponent(token)}`;
        }
        window.location.assign(url.toString());
        return;
      }

      window.location.assign(app.launch_url);
    } catch {
      window.location.assign(app.launch_url);
    } finally {
      setLaunching(null);
    }
  };

  return (
    <div className="portal-shell">
      <header className="portal-top">
        <div>
          <p className="portal-eyebrow">MTJF Central Portal</p>
          <h1 className="portal-title">My Apps</h1>
          <p className="portal-hello">Welcome, {greeting}</p>
        </div>
        <button type="button" className="portal-logout" onClick={() => logout()}>
          <FiLogOut /> Sign out
        </button>
      </header>

      <div className="portal-grid">
        {PORTAL_APPS.map((app) => {
          const busy = launching === app.app_key;
          return (
            <button
              key={app.app_key}
              type="button"
              className="portal-card"
              disabled={!!launching}
              onClick={() => openApp(app)}
            >
              <span className="portal-card-media">
                <img src={app.image} alt="" />
              </span>
              <span className="portal-card-body">
                <span className="portal-card-name">{app.display_name}</span>
                <span className="portal-card-cta">
                  {busy ? 'Opening…' : 'Open'} <FiExternalLink />
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default MyApps;
