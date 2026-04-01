import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'

// ── Storage adapter ─────────────────────────────────────
// The original component uses window.storage (Claude artifact API).
// This adapter maps those calls to localStorage so the app
// works identically in a normal browser.
// ─────────────────────────────────────────────────────────
window.storage = {
  async get(key) {
    const value = localStorage.getItem(key);
    if (value === null) throw new Error('Key not found');
    return { key, value };
  },
  async set(key, value) {
    localStorage.setItem(key, value);
    return { key, value };
  },
  async delete(key) {
    localStorage.removeItem(key);
    return { key, deleted: true };
  },
  async list(prefix = '') {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith(prefix)) keys.push(k);
    }
    return { keys, prefix };
  },
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
