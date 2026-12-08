import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/variables.css';
import './styles/components.css';
import './utils/theme-init';
import { syncShellEntryFromQuery } from './utils/shellLinks';
import App from './App';
import { registerSW } from "virtual:pwa-register";

const root = ReactDOM.createRoot(document.getElementById('root'));
registerSW({ immediate: true });

// Establish DMS session from ChatTask handoff BEFORE AuthProvider mounts
(async () => {
  try {
    await syncShellEntryFromQuery();
  } catch (error) {
    console.warn('[shell] pre-boot handoff error:', error);
  }

  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
})();
