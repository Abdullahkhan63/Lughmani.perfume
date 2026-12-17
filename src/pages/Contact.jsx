import React, { useState } from 'react';
import { Link } from 'react-router-dom';

export default function Contact() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) {
      setError('Please provide your name, email, and message.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();

      if (res.ok) {
        setSuccess(data.message || 'Thank you! Your message has been sent successfully.');
        setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
      } else {
        setError(data.error || 'Failed to send message. Please try again or call us.');
      }
    } catch (err) {
      setError('An error occurred. You can reach us directly at 03373746373.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="contact-page" style={{ paddingTop: '130px', paddingBottom: '80px' }}>
      <div className="container">
        
        {/* Header */}
        <div style={{ textAlign: 'center', maxWidth: '750px', margin: '0 auto 50px' }}>
          <div style={{ 
            color: 'var(--gold-primary)', 
            textTransform: 'uppercase', 
            letterSpacing: '2.5px', 
            fontSize: '0.85rem', 
            fontWeight: 600, 
            marginBottom: '10px' 
          }}>
            Concierge & Client Care
          </div>
          <h1 className="section-title" style={{ fontSize: '2.8rem', marginBottom: '16px' }}>
            Get in Touch
          </h1>
          <p className="section-subtitle" style={{ fontSize: '1.05rem', margin: '0 auto' }}>
            Whether you need assistance choosing your signature scent, tracking an order, or custom consultation, our fragrance specialists are here for you.
          </p>
        </div>

        {/* Highlight Banner with Phone & Socials */}
        <div className="contact-info-grid" style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '20px',
          marginBottom: '50px'
        }}>
          
          {/* Phone Card */}
          <div className="contact-card" style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '12px',
            padding: '28px 24px',
            textAlign: 'center',
            transition: 'transform 0.2s ease, border-color 0.2s ease'
          }}>
            <div style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              background: 'rgba(194, 16, 16, 0.12)',
              color: 'var(--gold-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px'
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
              </svg>
            </div>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: '8px' }}>Phone Support</h3>
            <p style={{ color: 'var(--text-muted, #888)', fontSize: '0.85rem', marginBottom: '14px' }}>Call our customer helpline directly</p>
            <a 
              href="tel:03373746373" 
              style={{
                display: 'inline-block',
                color: 'var(--gold-primary)',
                fontWeight: 700,
                fontSize: '1.25rem',
                textDecoration: 'none',
                letterSpacing: '1px'
              }}
            >
              03373746373
            </a>
          </div>

          {/* WhatsApp Card */}
          <div className="contact-card" style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '12px',
            padding: '28px 24px',
            textAlign: 'center'
          }}>
            <div style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              background: 'rgba(37, 211, 102, 0.12)',
              color: '#25D366',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px'
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
              </svg>
            </div>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: '8px' }}>WhatsApp Chat</h3>
            <p style={{ color: 'var(--text-muted, #888)', fontSize: '0.85rem', marginBottom: '14px' }}>Instant response from fragrance advisors</p>
            <a 
              href="https://wa.me/923373746373" 
              target="_blank" 
              rel="noopener noreferrer" 
              style={{
                display: 'inline-block',
                background: '#25D366',
                color: '#fff',
                fontWeight: 600,
                fontSize: '0.85rem',
                padding: '6px 16px',
                borderRadius: '20px',
                textDecoration: 'none'
              }}
            >
              Chat 03373746373
            </a>
          </div>

          {/* Email Card */}
          <div className="contact-card" style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '12px',
            padding: '28px 24px',
            textAlign: 'center'
          }}>
            <div style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              background: 'rgba(194, 16, 16, 0.12)',
              color: 'var(--gold-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px'
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                <polyline points="22,6 12,13 2,6"/>
              </svg>
            </div>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: '8px' }}>Email Inquiries</h3>
            <p style={{ color: 'var(--text-muted, #888)', fontSize: '0.85rem', marginBottom: '14px' }}>Order assistance & general queries</p>
            <a 
              href="mailto:Lughmaniperfumes@gmail.com" 
              style={{
                color: 'var(--gold-primary)',
                fontWeight: 600,
                fontSize: '0.95rem',
                textDecoration: 'none'
              }}
            >
              Lughmaniperfumes@gmail.com
            </a>
          </div>

          {/* Location & Orders */}
          <div className="contact-card" style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '12px',
            padding: '28px 24px',
            textAlign: 'center'
          }}>
            <div style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              background: 'rgba(194, 16, 16, 0.12)',
              color: 'var(--gold-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px'
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                <circle cx="12" cy="10" r="3"/>
              </svg>
            </div>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: '8px' }}>Nationwide Delivery</h3>
            <p style={{ color: 'var(--text-muted, #888)', fontSize: '0.85rem', marginBottom: '14px' }}>Express shipping across Pakistan</p>
            <span style={{ color: 'var(--gold-primary)', fontWeight: 600, fontSize: '0.95rem' }}>
              Cash on Delivery (COD)
            </span>
          </div>

        </div>

        {/* Main Grid: Form + Social Media Channels */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(300px, 1.2fr) minmax(280px, 0.8fr)',
          gap: '36px',
          alignItems: 'start'
        }}>
          
          {/* Contact Form */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '12px',
            padding: '36px 32px'
          }}>
            <h2 style={{ fontSize: '1.6rem', color: 'var(--text-primary)', marginBottom: '8px' }}>Send Us a Message</h2>
            <p style={{ color: 'var(--text-muted, #888)', fontSize: '0.9rem', marginBottom: '24px' }}>
              Fill in the form below and a representative will reply within 24 hours.
            </p>

            {success && (
              <div style={{
                background: 'rgba(46, 204, 113, 0.12)',
                border: '1px solid #2ECC71',
                color: '#2ECC71',
                padding: '14px 18px',
                borderRadius: '8px',
                marginBottom: '20px',
                fontSize: '0.9rem'
              }}>
                ✓ {success}
              </div>
            )}

            {error && (
              <div style={{
                background: 'rgba(231, 76, 60, 0.12)',
                border: '1px solid #E74C3C',
                color: '#E74C3C',
                padding: '14px 18px',
                borderRadius: '8px',
                marginBottom: '20px',
                fontSize: '0.9rem'
              }}>
                ✕ {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Your Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g. Tariq Khan"
                    required
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: '8px', color: 'var(--text-primary)',
                      fontSize: '0.95rem'
                    }}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Email Address *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="e.g. tariq@gmail.com"
                    required
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: '8px', color: 'var(--text-primary)',
                      fontSize: '0.95rem'
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Phone Number</label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="e.g. 03373746373"
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: '8px', color: 'var(--text-primary)',
                      fontSize: '0.95rem'
                    }}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Subject</label>
                  <input
                    type="text"
                    name="subject"
                    value={formData.subject}
                    onChange={handleChange}
                    placeholder="e.g. Scent Recommendation / Order"
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: '8px', color: 'var(--text-primary)',
                      fontSize: '0.95rem'
                    }}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Message *</label>
                <textarea
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  rows={5}
                  placeholder="How can we assist you with our luxury fragrances?"
                  required
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: '8px', color: 'var(--text-primary)',
                    fontSize: '0.95rem',
                    resize: 'vertical'
                  }}
                />
              </div>

              <button
                type="submit"
                className="btn-gold"
                disabled={loading}
                style={{ width: '100%', justifyContent: 'center', padding: '16px' }}
              >
                {loading ? 'Sending Message...' : 'Send Message'}
              </button>
            </form>
          </div>

          {/* Social Accounts & Brand Box */}
          <div>
            <div style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '12px',
              padding: '32px 28px',
              marginBottom: '24px'
            }}>
              <div style={{
                color: 'var(--gold-primary)',
                fontSize: '0.8rem',
                textTransform: 'uppercase',
                letterSpacing: '2px',
                fontWeight: 600,
                marginBottom: '8px'
              }}>
                Official Channels
              </div>
              <h3 style={{ fontSize: '1.4rem', color: 'var(--text-primary)', marginBottom: '12px' }}>
                Follow Lughmani Perfumes
              </h3>
              <p style={{ color: 'var(--text-muted, #888)', fontSize: '0.9rem', lineHeight: '1.6', marginBottom: '24px' }}>
                Stay updated with our newest perfume releases, exclusive seasonal discounts, and fragrance notes breakdowns across our official social profiles.
              </p>

              {/* TikTok */}
              <a
                href="https://www.tiktok.com/@lughmani.purfumes"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '10px',
                  padding: '14px 18px',
                  marginBottom: '12px',
                  textDecoration: 'none',
                  color: 'var(--text-primary)',
                  transition: 'all 0.2s ease'
                }}
              >
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  background: '#000',
                  color: '#EE1D52',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
                  </svg>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>TikTok</div>
                  <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>@lughmani.purfumes</div>
                </div>
                <div style={{ color: 'var(--gold-primary)', fontSize: '0.85rem' }}>Follow →</div>
              </a>

              {/* Instagram */}
              <a
                href="https://www.instagram.com/lughmani.perfumes"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '10px',
                  padding: '14px 18px',
                  marginBottom: '12px',
                  textDecoration: 'none',
                  color: 'var(--text-primary)',
                  transition: 'all 0.2s ease'
                }}
              >
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  background: 'linear-gradient(45deg, #f09433 0%,#e6683c 25%,#dc2743 50%,#cc2366 75%,#bc1888 100%)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
                  </svg>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Instagram</div>
                  <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>@lughmani.perfumes</div>
                </div>
                <div style={{ color: 'var(--gold-primary)', fontSize: '0.85rem' }}>Follow →</div>
              </a>

              {/* Facebook */}
              <a
                href="https://www.facebook.com/lughmani.perfumes"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '10px',
                  padding: '14px 18px',
                  textDecoration: 'none',
                  color: 'var(--text-primary)',
                  transition: 'all 0.2s ease'
                }}
              >
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  background: '#1877F2',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Facebook</div>
                  <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>@lughmani.perfumes</div>
                </div>
                <div style={{ color: 'var(--gold-primary)', fontSize: '0.85rem' }}>Follow →</div>
              </a>
            </div>

            {/* Quick Order Note */}
            <div style={{
              background: 'rgba(200, 164, 86, 0.08)',
              border: '1px solid rgba(200, 164, 86, 0.2)',
              borderRadius: '12px',
              padding: '24px'
            }}>
              <h4 style={{ color: 'var(--gold-primary)', marginBottom: '8px', fontSize: '1rem' }}>
                Need Help with an Order?
              </h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', lineHeight: '1.6', margin: 0 }}>
                For instant assistance with order tracking, dispatch inquiries, or order adjustments, call or WhatsApp us anytime at{' '}
                <a href="tel:03373746373" style={{ color: 'var(--text-primary)', fontWeight: 700, textDecoration: 'underline' }}>
                  03373746373
                </a>.
              </p>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}

