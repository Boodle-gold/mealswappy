import { useState } from 'react';
import api from '../utils/api';

export default function ScannerLogin({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/scanner/login', { username, password });
      onLogin(res.data.scanner);
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <div style={{ width: '100%', maxWidth: '400px' }}>
        <div className="text-center" style={{ marginBottom: 'var(--space-6)' }}>
          <h1 style={{ fontSize: '1.8rem', marginBottom: 'var(--space-2)' }}>MealBood Scanner</h1>
          <p className="text-muted">Log in with your scanner account</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="scanner-username">Username</label>
            <input
              id="scanner-username"
              className="form-input"
              type="text"
              placeholder="e.g. ivy-scanner"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="scanner-password">Password</label>
            <input
              id="scanner-password"
              className="form-input"
              type="password"
              placeholder="Scanner password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button className="btn btn-primary btn-full" type="submit" disabled={loading} id="scanner-login-btn">
            {loading ? <span className="spinner" /> : 'Log In'}
          </button>
        </form>
      </div>
    </div>
  );
}
