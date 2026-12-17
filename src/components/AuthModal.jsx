import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function AuthModal({ isOpen, onClose }) {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { fetchCart } = useCart();
  const [activeTab, setActiveTab] = useState('login'); // 'login' or 'register'
  const [formData, setFormData] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // Google OAuth state
  const [clientId, setClientId] = useState(import.meta.env.VITE_GOOGLE_CLIENT_ID || '');
  const [showConfigPrompt, setShowConfigPrompt] = useState(false);
  const [inputClientId, setInputClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');

  // Fetch configured Google Client ID from backend if available
  useEffect(() => {
    if (isOpen) {
      fetch('/api/auth/google-client-id')
        .then((res) => res.json())
        .then((data) => {
          if (data?.clientId) {
            setClientId(data.clientId);
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  /**
   * Launch official Google OAuth 2.0 / OpenID Connect authentication flow
   */
  const handleGoogleSignIn = () => {
    setError('');
    const activeClientId = clientId || import.meta.env.VITE_GOOGLE_CLIENT_ID;

    // If client ID is missing, open configuration helper
    if (!activeClientId) {
      setShowConfigPrompt(true);
      return;
    }

    setLoading(true);
    // Determine return destination (e.g. /checkout if on checkout page, or from returnTo query param)
    const urlParams = new URLSearchParams(window.location.search);
    const returnTo = urlParams.get('returnTo');
    const currentPath = window.location.pathname;
    const targetRedirect = returnTo || (currentPath.includes('auth-callback') ? '/' : currentPath);

    // Initiate official server-side Google OAuth 2.0 OpenID Connect flow
    window.location.href = `/api/auth/google?redirect=${encodeURIComponent(targetRedirect)}`;
  };

  /**
   * Save Client ID & Secret from the modal input
   */
  const handleSaveClientId = async () => {
    if (!inputClientId.trim()) return;
    try {
      const res = await fetch('/api/auth/save-google-client-id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          clientId: inputClientId.trim(),
          clientSecret: clientSecret.trim()
        })
      });
      const data = await res.json();
      if (res.ok) {
        setClientId(data.clientId);
        setShowConfigPrompt(false);
        setSuccess('Google OAuth configured! Initiating Google sign-in...');
        setTimeout(() => {
          const currentPath = window.location.pathname;
          window.location.href = `/api/auth/google?redirect=${encodeURIComponent(currentPath)}`;
        }, 600);
      } else {
        alert(data.error || 'Failed to save');
      }
    } catch (e) {
      alert(e.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    const url = activeTab === 'login' ? '/api/auth/login' : '/api/auth/register';

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      setSuccess(data.message);

      setTimeout(() => {
        login(data.user, data.token);
        fetchCart();
        onClose();
        setFormData({ name: '', email: '', password: '', phone: '' });
        setSuccess('');

        const urlParams = new URLSearchParams(window.location.search);
        const returnTo = urlParams.get('returnTo');
        if (returnTo) {
          navigate(returnTo);
        }
      }, 800);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`auth-overlay ${isOpen ? 'open' : ''}`} onClick={onClose}>
      <div className="auth-modal" onClick={(e) => e.stopPropagation()}>
        <div className="auth-modal-header">
          <h2>Account</h2>
          <button className="auth-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="auth-tabs">
          <button
            className={`auth-tab ${activeTab === 'login' ? 'active' : ''}`}
            onClick={() => { setActiveTab('login'); setError(''); setSuccess(''); }}
          >
            Sign In
          </button>
          <button
            className={`auth-tab ${activeTab === 'register' ? 'active' : ''}`}
            onClick={() => { setActiveTab('register'); setError(''); setSuccess(''); }}
          >
            Create Account
          </button>
        </div>

        <div className="auth-form" style={{ paddingBottom: '28px' }}>
          {error && <div className="auth-error">{error}</div>}
          {success && <div className="auth-success">{success}</div>}

          {/* Real Google Sign In Button */}
          <div style={{ marginBottom: '16px' }}>
            <button
              type="button"
              className="btn-google"
              onClick={handleGoogleSignIn}
              disabled={loading}
            >
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>{activeTab === 'login' ? 'Sign in with Google' : 'Sign up with Google'}</span>
            </button>
          </div>

          <div className="auth-divider">
            <span>OR WITH EMAIL</span>
          </div>

          {/* Google Client ID Setup Helper (shown if Client ID is not yet connected) */}
          {showConfigPrompt && (
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(200, 164, 86, 0.5)',
                borderRadius: '8px',
                padding: '16px',
                marginBottom: '20px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ color: 'var(--gold-primary, #C8A456)', fontWeight: 600, fontSize: '0.9rem' }}>
                  🔑 Google OAuth Client ID Required
                </span>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: '#888', cursor: 'pointer', fontSize: '1rem' }}
                  onClick={() => setShowConfigPrompt(false)}
                >
                  ✕
                </button>
              </div>

              <p style={{ fontSize: '0.8rem', color: '#ccc', margin: '0 0 10px 0', lineHeight: '1.5' }}>
                Google OAuth 2.0 requires an <strong>OAuth Client ID & Client Secret</strong> from Google Cloud:
              </p>

              <ol style={{ fontSize: '0.76rem', color: '#aaa', paddingLeft: '18px', margin: '0 0 12px 0', lineHeight: '1.6' }}>
                <li>Visit <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer" style={{ color: 'var(--gold-primary, #C8A456)', textDecoration: 'underline' }}>Google Cloud Console &rarr; Credentials</a>.</li>
                <li>Create <strong>OAuth 2.0 Client ID</strong> (Web Application).</li>
                <li>Authorized JavaScript Origin: <code style={{ color: '#fff', background: '#222', padding: '1px 5px', borderRadius: '3px' }}>http://localhost:5173</code></li>
                <li>Authorized Redirect URI: <code style={{ color: '#fff', background: '#222', padding: '1px 5px', borderRadius: '3px' }}>http://localhost:5000/api/auth/google/callback</code></li>
              </ol>

              <div style={{ marginBottom: '8px' }}>
                <label style={{ fontSize: '0.75rem', color: '#C8A456', display: 'block', marginBottom: '4px' }}>Google Client ID *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="xxxx.apps.googleusercontent.com"
                  style={{ padding: '8px 10px', fontSize: '0.82rem' }}
                  value={inputClientId}
                  onChange={(e) => setInputClientId(e.target.value)}
                />
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={{ fontSize: '0.75rem', color: '#C8A456', display: 'block', marginBottom: '4px' }}>Google Client Secret *</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="GOCSPX-xxxxxxxxxxxxxxxx"
                  style={{ padding: '8px 10px', fontSize: '0.82rem' }}
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                />
              </div>

              <button
                type="button"
                className="btn-gold"
                style={{ width: '100%', justifyContent: 'center', padding: '8px', fontSize: '0.85rem' }}
                onClick={handleSaveClientId}
                disabled={!inputClientId.trim()}
              >
                Save & Connect Google Sign-In
              </button>
            </div>
          )}

          {/* Standard Form */}
          <form onSubmit={handleSubmit}>
            {activeTab === 'register' && (
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  name="name"
                  className="form-input"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                name="email"
                className="form-input"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>

            {activeTab === 'register' && (
              <div className="form-group">
                <label className="form-label">Phone (Optional)</label>
                <input
                  type="text"
                  name="phone"
                  className="form-input"
                  value={formData.phone}
                  onChange={handleChange}
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                name="password"
                className="form-input"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </div>

            <button
              type="submit"
              className="btn-gold"
              style={{ width: '100%', justifyContent: 'center', marginTop: '10px' }}
              disabled={loading}
            >
              {loading ? 'Processing...' : activeTab === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

