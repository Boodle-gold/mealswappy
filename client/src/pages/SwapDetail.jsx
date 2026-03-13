import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const EATING_CLUBS = [
  'Cannon', 'Cap and Gown', 'Charter',
  'Colonial', 'Cottage', 'Ivy', 'Quadrangle',
  'Terrace', 'Tiger Inn', 'Tower'
];
const LOCATIONS = [...EATING_CLUBS, 'Dining Hall'];

/* ── QR Section: Toggle-able QR codes, one per unscanned location ───────── */
function QRSection({ swap }) {
  // Parse which locations have already been scanned
  const scannedSet = new Set(
    swap.scanned_locations ? swap.scanned_locations.split(',') : []
  );

  const allLocations = [
    { label: swap.creator_location, sublabel: swap.creator_name },
    { label: swap.acceptor_location, sublabel: swap.acceptor_name },
  ];

  const remaining = allLocations.filter(loc => !scannedSet.has(loc.label));
  const scanned = allLocations.filter(loc => scannedSet.has(loc.label));

  const [activeLocation, setActiveLocation] = useState(remaining[0]?.label || '');

  // All scanned — shouldn't normally happen since status would be 'completed'
  if (remaining.length === 0) {
    return (
      <div className="card fade-in text-center" style={{ marginTop: 'var(--space-4)' }}>
        <div style={{ fontSize: '3rem', marginBottom: 'var(--space-2)' }}>✅</div>
        <h3>All locations scanned!</h3>
      </div>
    );
  }

  return (
    <div className="card fade-in text-center" style={{ marginTop: 'var(--space-4)' }}>
      <h3 style={{ marginBottom: 'var(--space-3)' }}>Swap Accepted</h3>
      <p className="text-sm text-muted" style={{ marginBottom: 'var(--space-4)' }}>
        Select a location and show the QR code to the scanner there.
      </p>

      {/* Scanned locations shown with checkmark */}
      {scanned.length > 0 && (
        <div style={{ marginBottom: 'var(--space-3)' }}>
          {scanned.map(loc => (
            <p key={loc.label} className="text-sm" style={{ color: 'var(--text-success, #22c55e)' }}>
              {loc.label} — Completed
            </p>
          ))}
        </div>
      )}

      {/* Remaining location toggle */}
      {remaining.length > 1 ? (
        <div className="tabs" style={{ marginBottom: 'var(--space-4)' }}>
          {remaining.map((loc) => (
            <button
              key={loc.label}
              className={`tab ${activeLocation === loc.label ? 'active' : ''}`}
              onClick={() => setActiveLocation(loc.label)}
            >
              📍 {loc.label}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-sm" style={{ color: 'var(--orange)', marginBottom: 'var(--space-3)' }}>
          📍 {remaining[0].label} ({remaining[0].sublabel})
        </p>
      )}

      <div style={{ background: '#fff', borderRadius: 'var(--radius-lg)', padding: 'var(--space-4)', display: 'inline-block' }}>
        <QRCodeSVG
          value={JSON.stringify({
            swap_id: swap.id,
            qr_token: swap.qr_token,
            location: activeLocation,
          })}
          size={200}
          level="M"
        />
      </div>
    </div>
  );
}

/* ── Main SwapDetail page ───────────────────────────────────────────────── */
export default function SwapDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [swap, setSwap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchSwap();
  }, [id]);

  async function fetchSwap() {
    setLoading(true);
    try {
      const res = await api.get('/swaps', { params: { mine: 'true' } });
      const found = res.data.find((s) => s.id === Number(id));
      setSwap(found || null);
    } catch {
      setSwap(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleAccept() {
    setActionLoading(true);
    try {
      await api.put(`/swaps/${id}/accept`);
      await fetchSwap();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to accept');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDecline() {
    if (!confirm('Decline this swap invite?')) return;
    setActionLoading(true);
    try {
      await api.put(`/swaps/${id}/decline`);
      navigate('/');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to decline');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCancel() {
    if (!confirm('Cancel this swap?')) return;
    setActionLoading(true);
    try {
      await api.delete(`/swaps/${id}`);
      navigate('/');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to cancel');
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="page text-center mt-6">
        <div className="spinner" style={{ margin: '0 auto' }} />
      </div>
    );
  }

  if (!swap) {
    return (
      <div className="page">
        <p className="text-muted">Swap not found.</p>
        <button className="btn btn-secondary mt-4" onClick={() => navigate('/')}>← Back</button>
      </div>
    );
  }

  const isCreator = swap.creator_id === user?.id;
  const isAcceptor = swap.acceptor_id === user?.id;

  return (
    <div className="page">
      <button className="btn btn-secondary btn-sm" onClick={() => navigate('/')} style={{ marginBottom: 'var(--space-4)' }}>
        ← Back
      </button>

      <div className="card fade-in">
        <div className="flex justify-between items-center" style={{ marginBottom: 'var(--space-4)' }}>
          <h2>Swap Details</h2>
          <span className={`badge badge-${swap.status}`}>{swap.status}</span>
        </div>

        {/* People */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
          <div>
            <p className="text-sm text-muted">From</p>
            <p className="fw-600">{swap.creator_name}{isCreator ? ' (you)' : ''}</p>
            <p className="text-sm text-muted">{swap.creator_club || 'Dining Plan'}</p>
            <p className="text-sm" style={{ color: 'var(--orange)' }}>📍 {swap.creator_location}</p>
          </div>
          <div>
            <p className="text-sm text-muted">To</p>
            <p className="fw-600">{swap.acceptor_name}{isAcceptor ? ' (you)' : ''}</p>
            <p className="text-sm text-muted">{swap.acceptor_club || 'Dining Plan'}</p>
            {swap.acceptor_location && (
              <p className="text-sm" style={{ color: 'var(--orange)' }}>📍 {swap.acceptor_location}</p>
            )}
          </div>
        </div>

        <p className="text-sm text-muted">Created {new Date(swap.created_at).toLocaleString()}</p>
      </div>

      {/* ── Pending Invite: Accept / Decline (for acceptor) ────────────── */}
      {swap.status === 'pending' && isAcceptor && (
        <div className="card fade-in" style={{ marginTop: 'var(--space-4)' }}>
          <h3 style={{ marginBottom: 'var(--space-3)' }}>🎟️ You've been invited!</h3>
          <p className="text-sm text-muted" style={{ marginBottom: 'var(--space-3)' }}>
            {swap.creator_name} wants to swap meals with you.
          </p>
          <p className="text-sm" style={{ marginBottom: 'var(--space-3)' }}>
            Their meal: <strong style={{ color: 'var(--orange)' }}>{swap.creator_location}</strong>
          </p>

          <div className="flex gap-2">
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleAccept} disabled={actionLoading}>
              {actionLoading ? <span className="spinner" /> : '✓ Accept'}
            </button>
            <button className="btn btn-secondary" style={{ flex: 1 }} onClick={handleDecline} disabled={actionLoading}>
              ✕ Decline
            </button>
          </div>
        </div>
      )}

      {/* ── Pending: Waiting (for creator) ─────────────────────────────── */}
      {swap.status === 'pending' && isCreator && (
        <div className="card fade-in" style={{ marginTop: 'var(--space-4)' }}>
          <p className="text-muted text-center">⏳ Waiting for {swap.acceptor_name} to respond...</p>
          <button
            className="btn btn-secondary btn-full"
            onClick={handleCancel}
            disabled={actionLoading}
            style={{ marginTop: 'var(--space-3)' }}
          >
            Cancel Invite
          </button>
        </div>
      )}

      {/* ── Accepted: Show QR Codes (one per location) ────────────────── */}
      {swap.status === 'accepted' && (
        <QRSection swap={swap} />
      )}

      {/* ── Completed ──────────────────────────────────────────────────── */}
      {swap.status === 'completed' && (
        <div className="card fade-in text-center" style={{ marginTop: 'var(--space-4)' }}>
          <div style={{ fontSize: '3rem', marginBottom: 'var(--space-2)' }}>✅</div>
          <h3>Swap Complete!</h3>
          <p className="text-sm text-muted">Both locations have been scanned. Enjoy your meal!</p>
        </div>
      )}
    </div>
  );
}
