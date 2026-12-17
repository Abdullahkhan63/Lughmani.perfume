import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function AuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const { fetchCart } = useCart();

  const [status, setStatus] = useState('processing');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const token = searchParams.get('token');
    const returnTo = searchParams.get('returnTo') || '/';
    const error = searchParams.get('error');

    if (error) {
      setStatus('error');
      setErrorMessage(decodeURIComponent(error));
      return;
    }

    if (!token) {
      setStatus('error');
      setErrorMessage('No authentication token received from Google callback.');
      return;
    }

    // Retrieve user profile using token
    fetch('/api/auth/profile', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not verify profile with authentication token.');
        return res.json();
      })
      .then((user) => {
        login(user, token);
        if (fetchCart) fetchCart();
        setStatus('success');
        setTimeout(() => {
          navigate(returnTo || '/', { replace: true });
        }, 600);
      })
      .catch((err) => {
        setStatus('error');
        setErrorMessage(err.message || 'Authentication failed.');
      });
  }, [searchParams, navigate, login, fetchCart]);

  return (
    <div style={{
      minHeight: '80vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px 20px',
      background: 'radial-gradient(ellipse at top, #1A1712 0%, #0A0A0A 100%)'
    }}>
      <div style={{
        maxWidth: '520px',
        width: '100%',
        background: '#141414',
        border: '1px solid #2E2818',
        borderRadius: '12px',
        padding: '36px 30px',
        textAlign: 'center',
        boxShadow: '0 20px 50px rgba(0,0,0,0.6)'
      }}>
        {status === 'processing' && (
          <>
            <div className="spinner" style={{ margin: '0 auto 20px auto' }}></div>
            <h2 style={{ color: 'var(--accent-gold, #C8A456)', fontFamily: "'Playfair Display', Georgia, serif", margin: '0 0 10px 0' }}>
              Authenticating with Google
            </h2>
            <p style={{ color: '#9E9E9E', fontSize: '0.95rem' }}>
              Verifying your secure credentials and preparing your luxury session...
            </p>
          </>
        )}

        {status === 'success' && (
          <>
            <div style={{ fontSize: '2.5rem', marginBottom: '14px' }}>✨</div>
            <h2 style={{ color: 'var(--accent-gold, #C8A456)', fontFamily: "'Playfair Display', Georgia, serif", margin: '0 0 10px 0' }}>
              Authentication Successful
            </h2>
            <p style={{ color: '#E0E0E0', fontSize: '0.95rem' }}>
              Redirecting you back to your destination...
            </p>
          </>
        )}

        {status === 'error' && (
          <>
            <div style={{ fontSize: '2.5rem', marginBottom: '14px' }}>⚠️</div>
            <h2 style={{ color: '#FF6B6B', fontFamily: "'Playfair Display', Georgia, serif", margin: '0 0 12px 0' }}>
              Google Sign-In Notice
            </h2>
            <div style={{
              background: 'rgba(255, 107, 107, 0.08)',
              border: '1px solid rgba(255, 107, 107, 0.25)',
              borderRadius: '8px',
              padding: '16px',
              color: '#FFBABA',
              fontSize: '0.9rem',
              lineHeight: '1.5',
              marginBottom: '24px',
              textAlign: 'left'
            }}>
              {errorMessage}
            </div>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/checkout" className="btn-gold" style={{ textDecoration: 'none' }}>
                Go to Checkout
              </Link>
              <Link to="/" className="btn-secondary" style={{
                textDecoration: 'none',
                padding: '10px 20px',
                border: '1px solid #444',
                color: '#fff',
                borderRadius: '6px'
              }}>
                Return to Home
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

