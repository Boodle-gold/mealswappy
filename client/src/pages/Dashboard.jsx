import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SwapCard from '../components/SwapCard';
import api from '../utils/api';

const EATING_CLUBS = [
  'Cannon', 'Cap and Gown', 'Charter',
  'Colonial', 'Cottage', 'Ivy', 'Quadrangle',
  'Terrace', 'Tiger Inn', 'Tower'
];
const LOCATIONS = [...EATING_CLUBS, 'Dining Hall'];

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('mine'); // 'invites' | 'mine' | 'new'
  const [swaps, setSwaps] = useState([]);
  const [loading, setLoading] = useState(true);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [creating, setCreating] = useState(false);
  const [sendSuccess, setSendSuccess] = useState('');

  useEffect(() => {
    if (tab !== 'new') fetchSwaps();
  }, [tab]);

  async function fetchSwaps() {
    setLoading(true);
    try {
      const res = await api.get('/swaps', { params: { mine: 'true' } });
      setSwaps(res.data);
    } catch (err) {
      console.error('Failed to fetch swaps:', err);
    } finally {
      setLoading(false);
    }
  }

  // Debounced search
  useEffect(() => {
    if (searchQuery.length < 2) {
      setSearchResults([]);
      return;
    }
    const timeout = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.get('/users/search', { params: { q: searchQuery } });
        setSearchResults(res.data);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchQuery]);

  async function handleSendInvite(e) {
    e.preventDefault();
    if (!selectedStudent) return;
    setCreating(true);
    setSendSuccess('');
    try {
      await api.post('/swaps', {
        acceptor_id: selectedStudent.id,
      });
      setSendSuccess(`Swap invite sent to ${selectedStudent.name}!`);
      setSelectedStudent(null);
      setSearchQuery('');
      setSearchResults([]);
      // Switch to my swaps after a moment
      setTimeout(() => {
        setTab('mine');
        setSendSuccess('');
      }, 2000);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to send invite');
    } finally {
      setCreating(false);
    }
  }

  // Separate incoming invites (pending, where I am the acceptor)
  const incomingInvites = swaps.filter(s => s.status === 'pending' && s.acceptor_id === user?.id);
  const mySwaps = swaps.filter(s => s.status !== 'pending' || s.creator_id === user?.id);

  return (
    <div className="page">
      <div className="page-header flex justify-between items-center">
        <div>
          <h1>MealBood</h1>
          <p>Hey, {user?.name?.split(' ')[0]} 👋</p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={logout} id="logout-btn">
          Sign Out
        </button>
      </div>

      {/* Tabs */}
      <div className="tabs">
        <button
          className={`tab ${tab === 'invites' ? 'active' : ''}`}
          onClick={() => setTab('invites')}
          id="tab-invites"
        >
          Invites {incomingInvites.length > 0 && `(${incomingInvites.length})`}
        </button>
        <button
          className={`tab ${tab === 'mine' ? 'active' : ''}`}
          onClick={() => setTab('mine')}
          id="tab-mine"
        >
          My Swaps
        </button>
        <button
          className={`tab ${tab === 'new' ? 'active' : ''}`}
          onClick={() => setTab('new')}
          id="tab-new"
        >
          + New
        </button>
      </div>

      {/* ── New Swap (Search & Invite) ──────────────────────────────────────── */}
      {tab === 'new' && (
        <div className="fade-in">
          {sendSuccess && <div className="alert alert-success">{sendSuccess}</div>}

          {!selectedStudent ? (
            <>
              <div className="form-group">
                <label htmlFor="student-search">Search for a student</label>
                <input
                  id="student-search"
                  className="form-input"
                  type="text"
                  placeholder="Name or NetID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                />
              </div>

              {searching && (
                <div className="text-center mt-2">
                  <div className="spinner" style={{ margin: '0 auto' }} />
                </div>
              )}

              {searchResults.length > 0 && (
                <div className="flex-col gap-2">
                  {searchResults.map((s) => (
                    <div
                      key={s.id}
                      className="card"
                      style={{ cursor: 'pointer' }}
                      onClick={() => { setSelectedStudent(s); setSearchQuery(''); setSearchResults([]); }}
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="fw-600">{s.name}</p>
                          <p className="text-sm text-muted">{s.net_id} · {s.eating_club || 'Dining Plan'}</p>
                        </div>
                        <span style={{ color: 'var(--orange)', fontWeight: 600 }}>Select →</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {searchQuery.length >= 2 && !searching && searchResults.length === 0 && (
                <p className="text-sm text-muted text-center mt-4">No students found</p>
              )}
            </>
          ) : (
          <form onSubmit={handleSendInvite}>
              <div className="card" style={{ marginBottom: 'var(--space-4)' }}>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-sm text-muted">Sending invite to</p>
                    <p className="fw-600">{selectedStudent.name}</p>
                    <p className="text-sm text-muted">{selectedStudent.net_id} · {selectedStudent.eating_club || 'Dining Plan'}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setSelectedStudent(null)}
                  >
                    Change
                  </button>
                </div>
              </div>

              <p className="text-sm text-muted" style={{ marginBottom: 'var(--space-3)' }}>
                Your meal: <strong style={{ color: 'var(--orange)' }}>{user?.eating_club || 'Dining Hall'}</strong>
              </p>

              <button className="btn btn-primary btn-full" type="submit" disabled={creating} id="send-invite-btn">
                {creating ? <span className="spinner" /> : '📩 Send Swap Invite'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* ── Incoming Invites ────────────────────────────────────────────────── */}
      {tab === 'invites' && (
        loading ? (
          <div className="text-center mt-6">
            <div className="spinner" style={{ margin: '0 auto' }} />
          </div>
        ) : incomingInvites.length === 0 ? (
          <div className="empty-state fade-in">
            <div className="empty-state-icon">📬</div>
            <h3>No pending invites</h3>
            <p>When someone sends you a swap invite, it'll appear here.</p>
          </div>
        ) : (
          <div className="fade-in">
            {incomingInvites.map((swap) => (
              <SwapCard key={swap.id} swap={swap} currentUserId={user?.id} />
            ))}
          </div>
        )
      )}

      {/* ── My Swaps ───────────────────────────────────────────────────────── */}
      {tab === 'mine' && (
        loading ? (
          <div className="text-center mt-6">
            <div className="spinner" style={{ margin: '0 auto' }} />
          </div>
        ) : mySwaps.length === 0 ? (
          <div className="empty-state fade-in">
            <div className="empty-state-icon">📋</div>
            <h3>No swaps yet</h3>
            <p>Send a swap invite from the "+ New" tab.</p>
          </div>
        ) : (
          <div className="fade-in">
            {mySwaps.map((swap) => (
              <SwapCard key={swap.id} swap={swap} currentUserId={user?.id} />
            ))}
          </div>
        )
      )}
    </div>
  );
}
