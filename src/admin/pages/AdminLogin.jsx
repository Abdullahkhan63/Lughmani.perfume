import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';
import { adminApi } from '../utils/adminApi';
import '../admin.css';

export default function AdminLogin() {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { adminLogin } = useAdminAuth();
  const navigate = useNavigate();

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setInfoMessage('');
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanId = identifier.trim();
    if (!cleanId || !password) {
      setError('Please enter your username, email, or phone number and password.');
      return;
    }

    if (mode === 'signup') {
      if (password.length < 4) {
        setError('Password must be at least 4 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setLoading(true);
    setInfoMessage('');
    try {
      const data =
        mode === 'signup'
          ? await adminApi.signup(cleanId, name.trim() || cleanId, password)
          : await adminApi.login(cleanId, password);

      if (data.pendingApproval) {
        setInfoMessage(data.message || 'Approval request sent to ahtishamlughmani81@gmail.com. Once approved, you can sign in.');
        setPassword('');
        setConfirmPassword('');
        setMode('login');
        return;
      }

      adminLogin(data.admin, data.token);
      navigate('/admin');
    } catch (err) {
      setError(err.message || (mode === 'signup' ? 'Failed to create account.' : 'Login failed. Please check your credentials.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-root" style={{ display: 'block' }}>
      <div className="admin-login-page">
        <div className="admin-login-card">
          <div className="admin-login-brand">
            <div className="admin-login-logo">LUGHMANI</div>
            <div className="admin-login-subtitle">Admin Dashboard</div>
          </div>

          {/* Mode Switcher: Sign In vs Create Account */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px',
            padding: '4px',
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '8px',
            marginBottom: '20px'
          }}>
            <button
              type="button"
              onClick={() => switchMode('login')}
              style={{
                padding: '9px 12px',
                borderRadius: '6px',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '0.82rem',
                background: mode === 'login' ? 'var(--admin-gold, #C8A456)' : 'transparent',
                color: mode === 'login' ? '#111111' : 'var(--text-muted, #A0A0A0)',
                transition: 'all 0.2s ease'
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              style={{
                padding: '9px 12px',
                borderRadius: '6px',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '0.82rem',
                background: mode === 'signup' ? 'var(--admin-gold, #C8A456)' : 'transparent',
                color: mode === 'signup' ? '#111111' : 'var(--text-muted, #A0A0A0)',
                transition: 'all 0.2s ease'
              }}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {infoMessage && (
              <div className="admin-alert admin-alert-success" style={{ lineHeight: 1.55 }}>
                ✓ {infoMessage}
              </div>
            )}

            {error && (
              <div className="admin-alert admin-alert-error">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                {error}
              </div>
            )}

            {mode === 'signup' && (
              <div className="admin-form-group">
                <label className="admin-label">Your Name</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="e.g. Ahtisham Lughmani"
                  value={name}
                  onChange={e => setName(e.target.value)}
                />
              </div>
            )}

            <div className="admin-form-group">
              <label className="admin-label">Username, Gmail / Email, or Phone Number</label>
              <input
                id="admin-email"
                type="text"
                className="admin-input"
                placeholder="e.g. ahtisham, name@gmail.com, or 03373746373"
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
                required
                autoFocus
                autoComplete="username"
              />
            </div>

            <div className="admin-form-group">
              <label className="admin-label">{mode === 'signup' ? 'Create Password' : 'Password'}</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  className="admin-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  style={{ paddingRight: '44px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '4px'
                  }}
                >
                  {showPassword ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  )}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div className="admin-form-group">
                <label className="admin-label">Confirm Password</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="admin-input"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                />
              </div>
            )}

            <button
              id="admin-login-btn"
              type="submit"
              className="admin-btn admin-btn-primary"
              style={{ width: '100%', justifyContent: 'center', marginTop: '8px', padding: '13px' }}
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="admin-spinner" style={{ width: '16px', height: '16px' }} />
                  {mode === 'signup' ? 'Sending approval request...' : 'Signing in...'}
                </>
              ) : mode === 'signup' ? 'Request Admin Access' : 'Sign In to Admin Panel'}
            </button>
          </form>

          <div style={{ marginTop: '24px', textAlign: 'center' }}>
            <a href="/" style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textDecoration: 'none' }}>
              ← Back to Store
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
