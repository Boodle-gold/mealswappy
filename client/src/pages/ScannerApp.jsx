import { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import api from '../utils/api';

export default function ScannerApp({ scanner, onLogout }) {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);
  const scannerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  async function startScanner() {
    setError('');
    setResult(null);

    try {
      const qrScanner = new Html5Qrcode('qr-reader');
      scannerRef.current = qrScanner;
      setScanning(true);

      await qrScanner.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1,
        },
        async (decodedText) => {
          await qrScanner.stop();
          setScanning(false);
          scannerRef.current = null;
          handleScan(decodedText);
        },
        () => {}
      );
    } catch (err) {
      setScanning(false);
      setError('Camera access denied or not available.');
    }
  }

  async function handleScan(data) {
    setProcessing(true);
    setError('');
    try {
      const parsed = JSON.parse(data);
      const { swap_id, qr_token, location } = parsed;

      if (!swap_id || !qr_token || !location) {
        throw new Error('Invalid QR code format');
      }

      const res = await api.post('/scanner/scan', { swap_id, qr_token, location });

      setResult({
        success: true,
        location,
        completed: res.data.completed,
        message: res.data.message,
      });
    } catch (err) {
      if (err.response?.data?.error) {
        setError(err.response.data.error);
      } else {
        setError('Invalid QR code. Please scan a valid MealBood QR code.');
      }
    } finally {
      setProcessing(false);
    }
  }

  async function handleLogout() {
    try {
      await api.post('/scanner/logout');
    } catch {}
    onLogout();
  }

  function reset() {
    setResult(null);
    setError('');
  }

  return (
    <div className="page">
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 style={{ fontSize: '1.4rem' }}>Scanner</h1>
          <p className="text-sm" style={{ color: 'var(--orange)' }}>📍 {scanner.location}</p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={handleLogout} id="scanner-logout-btn">
          Log Out
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 'var(--space-4)' }}>
          {error}
          <button className="btn btn-secondary btn-sm" onClick={reset} style={{ marginTop: 'var(--space-2)', display: 'block' }}>
            Try Again
          </button>
        </div>
      )}

      {/* Scanner viewport */}
      {!result && !error && (
        <>
          <div className="scanner-container">
            <div id="qr-reader" style={{ width: '100%' }} />
          </div>

          {!scanning && (
            <button
              className="btn btn-primary btn-full mt-4"
              onClick={startScanner}
              id="start-scanner-btn"
            >
              Start Camera
            </button>
          )}
        </>
      )}

      {/* Success result */}
      {result?.success && (
        <div className="card slide-up text-center">
          <div style={{ fontSize: '3rem', marginBottom: 'var(--space-3)' }}>
            {result.completed ? '🎉' : '✅'}
          </div>
          <h3 style={{ marginBottom: 'var(--space-2)' }}>
            {result.completed ? 'Swap Completed!' : 'Scan Recorded!'}
          </h3>
          <p className="text-sm" style={{ color: 'var(--orange)', marginBottom: 'var(--space-2)' }}>
            📍 {result.location}
          </p>
          <p className="text-sm text-muted">
            {result.completed
              ? 'Both locations have been scanned. The swap is now complete.'
              : 'One location down. The other dining location still needs to be scanned.'}
          </p>
          <button className="btn btn-primary btn-full mt-4" onClick={reset} id="scan-again-btn">
            Scan Another
          </button>
        </div>
      )}

      {processing && (
        <div className="text-center mt-4">
          <div className="spinner" style={{ margin: '0 auto' }} />
        </div>
      )}
    </div>
  );
}
