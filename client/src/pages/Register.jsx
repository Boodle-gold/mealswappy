import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import api from '../utils/api';

const EATING_CLUBS = [
  'Cannon', 'Cap and Gown', 'Charter',
  'Colonial', 'Cottage', 'Ivy', 'Quadrangle',
  'Terrace', 'Tiger Inn', 'Tower'
];

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    net_id: '',
    name: '',
    password: '',
    confirmPassword: '',
    eating_club: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function updateField(field) {
    return (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      return setError('Passwords do not match');
    }

    if (form.password.length < 8) {
      return setError('Password must be at least 8 characters');
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/register', {
        net_id: form.net_id,
        name: form.name,
        password: form.password,
        eating_club: form.eating_club || undefined,
      });
      // Navigate to verify page with net_id
      navigate('/verify', { state: { net_id: form.net_id, email: res.data.email } });
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card slide-up">
        <div className="auth-logo">
          <h1>MealBood</h1>
          <p>Create your account</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="reg-netid">NetID</label>
            <input
              id="reg-netid"
              className="form-input"
              type="text"
              placeholder="abc123"
              value={form.net_id}
              onChange={updateField('net_id')}
              required
            />
            <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 'var(--space-1)' }}>
              Verification email will be sent to {form.net_id ? `${form.net_id}@princeton.edu` : 'your NetID@princeton.edu'}
            </p>
          </div>

          <div className="form-group">
            <label htmlFor="reg-name">Full Name</label>
            <input
              id="reg-name"
              className="form-input"
              type="text"
              placeholder="Tiger McGraw"
              value={form.name}
              onChange={updateField('name')}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-club">Eating Club (optional)</label>
            <select id="reg-club" className="form-input" value={form.eating_club} onChange={updateField('eating_club')}>
              <option value="">Dining Plan (no club)</option>
              {EATING_CLUBS.map((club) => (
                <option key={club} value={club}>{club}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="reg-pass">Password</label>
            <input
              id="reg-pass"
              className="form-input"
              type="password"
              placeholder="Min 8 characters"
              value={form.password}
              onChange={updateField('password')}
              required
              minLength={8}
              autoComplete="new-password"
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-confirm">Confirm Password</label>
            <input
              id="reg-confirm"
              className="form-input"
              type="password"
              placeholder="Confirm password"
              value={form.confirmPassword}
              onChange={updateField('confirmPassword')}
              required
              autoComplete="new-password"
            />
          </div>

          <button className="btn btn-primary btn-full" type="submit" disabled={loading} id="register-btn">
            {loading ? <span className="spinner" /> : 'Create Account'}
          </button>
        </form>

        <div className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
      </div>
    </div>
  );
}
