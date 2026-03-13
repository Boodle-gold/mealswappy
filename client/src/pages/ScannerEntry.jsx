import { useState, useEffect } from 'react';
import ScannerLogin from './ScannerLogin';
import ScannerApp from './ScannerApp';
import api from '../utils/api';

/**
 * Scanner entry point — completely independent from the student app.
 * Checks for existing scanner session, shows login or scanning UI.
 */
export default function ScannerEntry() {
  const [scanner, setScanner] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing scanner session
    api.get('/scanner/me')
      .then(res => setScanner(res.data))
      .catch(() => setScanner(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="loading-page">
        <div className="spinner" />
      </div>
    );
  }

  if (!scanner) {
    return <ScannerLogin onLogin={(s) => setScanner(s)} />;
  }

  return <ScannerApp scanner={scanner} onLogout={() => setScanner(null)} />;
}
