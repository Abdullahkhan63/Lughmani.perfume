import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

export default function ReviewsAndQA() {
  const [activeTab, setActiveTab] = useState('reviews'); // 'reviews' | 'qa' | 'feedback'
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({ averageRating: 4.9, total: 4, breakdown: {} });
  const [faqs, setFaqs] = useState([]);
  const [expandedFaq, setExpandedFaq] = useState(0);
  const [faqSearch, setFaqSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Review Form state
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewForm, setReviewForm] = useState({
    user_name: '',
    user_email: '',
    product_name: 'MONARCH',
    rating: 5,
    title: '',
    comment: ''
  });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState('');
  const [reviewError, setReviewError] = useState('');

  // Feedback Form state
  const [feedbackForm, setFeedbackForm] = useState({
    name: '',
    email: '',
    feedback_type: 'fragrance_suggestion',
    message: ''
  });
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState('');
  const [feedbackError, setFeedbackError] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/reviews');
      const data = await res.json();
      if (res.ok) {
        setReviews(data.reviews || []);
        setStats({
          averageRating: data.averageRating || 4.9,
          total: data.total || (data.reviews?.length || 0),
          breakdown: data.breakdown || {}
        });
        setFaqs(data.faqs || []);
      }
    } catch (err) {
      console.error('Error loading reviews & FAQs:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewForm.user_name || !reviewForm.comment) {
      setReviewError('Please provide your name and review details.');
      return;
    }

    setSubmittingReview(true);
    setReviewError('');
    setReviewSuccess('');

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reviewForm)
      });
      const data = await res.json();

      if (res.ok) {
        setReviewSuccess(data.message || 'Thank you for your review!');
        if (data.review) {
          setReviews(prev => [data.review, ...prev]);
          setStats(prev => ({
            ...prev,
            total: prev.total + 1
          }));
        }
        setReviewForm({
          user_name: '',
          user_email: '',
          product_name: 'MONARCH',
          rating: 5,
          title: '',
          comment: ''
        });
        setTimeout(() => setShowReviewForm(false), 2200);
      } else {
        setReviewError(data.error || 'Failed to submit review.');
      }
    } catch (err) {
      setReviewError('An error occurred submitting your review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!feedbackForm.name || !feedbackForm.email || !feedbackForm.message) {
      setFeedbackError('Please complete all required fields.');
      return;
    }

    setSubmittingFeedback(true);
    setFeedbackError('');
    setFeedbackSuccess('');

    try {
      const res = await fetch('/api/reviews/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(feedbackForm)
      });
      const data = await res.json();

      if (res.ok) {
        setFeedbackSuccess(data.message || 'Thank you! Your feedback has been received.');
        setFeedbackForm({
          name: '',
          email: '',
          feedback_type: 'fragrance_suggestion',
          message: ''
        });
      } else {
        setFeedbackError(data.error || 'Failed to submit feedback.');
      }
    } catch (err) {
      setFeedbackError('An error occurred. You can reach us on WhatsApp at 03373746373.');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const filteredFaqs = faqs.filter(f => 
    f.question.toLowerCase().includes(faqSearch.toLowerCase()) ||
    f.answer.toLowerCase().includes(faqSearch.toLowerCase()) ||
    f.category.toLowerCase().includes(faqSearch.toLowerCase())
  );

  return (
    <div className="reviews-qa-page" style={{ paddingTop: '130px', paddingBottom: '90px' }}>
      <div className="container">
        
        {/* Page Header */}
        <div className="reviews-page-header" style={{ textAlign: 'center', maxWidth: '820px', margin: '0 auto 40px' }}>
          <div style={{ 
            color: 'var(--gold-primary)', 
            textTransform: 'uppercase', 
            letterSpacing: '2.5px', 
            fontSize: '0.85rem', 
            fontWeight: 600, 
            marginBottom: '10px' 
          }}>
            Client Voices & Fragrance Guide
          </div>
          <h1 className="section-title reviews-page-title" style={{ fontSize: '3rem', marginBottom: '16px' }}>
            Reviews, Q&A & Feedback
          </h1>
          <p className="section-subtitle" style={{ fontSize: '1.05rem', margin: '0 auto', lineHeight: '1.7' }}>
            Discover genuine impressions from perfume lovers across Pakistan, get expert answers to your questions, or share your own thoughts with our master perfumers.
          </p>
        </div>

        {/* Highlight Scorecard */}
        <div className="reviews-scorecard" style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '16px',
          padding: '28px 32px',
          display: 'flex',
          justifyContent: 'space-around',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '24px',
          marginBottom: '40px'
        }}>
          <div className="reviews-scorecard-hero" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', fontWeight: 800, color: 'var(--gold-primary)', lineHeight: 1 }}>
              {stats.averageRating}
            </div>
            <div style={{ color: '#D4A843', fontSize: '1.2rem', margin: '6px 0' }}>
              ★★★★★
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
              Based on {stats.total} Verified Reviews
            </div>
          </div>

          <div className="reviews-scorecard-mid" style={{ textAlign: 'center', borderLeft: '1px solid var(--border-subtle)', borderRight: '1px solid var(--border-subtle)', padding: '0 30px' }}>
            <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
              98%
            </div>
            <div style={{ color: 'var(--gold-primary)', fontSize: '0.9rem', fontWeight: 600 }}>
              Recommendation Rate
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '4px' }}>
              Verified Buyers & Collectors
            </div>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
              10-14+ Hours
            </div>
            <div style={{ color: 'var(--gold-primary)', fontSize: '0.9rem', fontWeight: 600 }}>
              Average Longevity
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '4px' }}>
              Extrait & EDP Concentrations
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="reviews-tabs-bar" style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '12px',
          marginBottom: '40px',
          flexWrap: 'wrap'
        }}>
          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            style={{
              padding: '12px 26px',
              borderRadius: '30px',
              border: activeTab === 'reviews' ? '1px solid var(--gold-primary)' : '1px solid var(--border-subtle)',
              background: activeTab === 'reviews' ? 'var(--gold-primary)' : 'var(--bg-card)',
              color: activeTab === 'reviews' ? '#fff' : 'var(--text-primary)',
              fontWeight: 600,
              fontSize: '0.95rem',
              cursor: 'pointer',
              transition: 'all 0.25s ease'
            }}
          >
            ★ Customer Reviews ({stats.total})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('qa')}
            style={{
              padding: '12px 26px',
              borderRadius: '30px',
              border: activeTab === 'qa' ? '1px solid var(--gold-primary)' : '1px solid var(--border-subtle)',
              background: activeTab === 'qa' ? 'var(--gold-primary)' : 'var(--bg-card)',
              color: activeTab === 'qa' ? '#fff' : 'var(--text-primary)',
              fontWeight: 600,
              fontSize: '0.95rem',
              cursor: 'pointer',
              transition: 'all 0.25s ease'
            }}
          >
            ❓ Fragrance Q&A & FAQs
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('feedback')}
            style={{
              padding: '12px 26px',
              borderRadius: '30px',
              border: activeTab === 'feedback' ? '1px solid var(--gold-primary)' : '1px solid var(--border-subtle)',
              background: activeTab === 'feedback' ? 'var(--gold-primary)' : 'var(--bg-card)',
              color: activeTab === 'feedback' ? '#fff' : 'var(--text-primary)',
              fontWeight: 600,
              fontSize: '0.95rem',
              cursor: 'pointer',
              transition: 'all 0.25s ease'
            }}
          >
            💬 Share Feedback
          </button>
        </div>

        {/* ─── TAB 1: REVIEWS ─── */}
        {activeTab === 'reviews' && (
          <div>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '28px',
              flexWrap: 'wrap',
              gap: '16px'
            }}>
              <div>
                <h2 style={{ fontSize: '1.8rem', color: 'var(--text-primary)', margin: 0 }}>Customer Reviews</h2>
                <p style={{ color: '#888', fontSize: '0.9rem', marginTop: '4px' }}>Real experiences from our perfume collectors.</p>
              </div>

              <button
                type="button"
                className="btn-gold"
                onClick={() => setShowReviewForm(!showReviewForm)}
                style={{ padding: '12px 24px', fontSize: '0.9rem' }}
              >
                {showReviewForm ? '✕ Close Review Form' : '✍ Write a Review'}
              </button>
            </div>

            {/* Write Review Dropdown Box */}
            {showReviewForm && (
              <div style={{
                background: 'var(--bg-card, #141414)',
                border: '1px solid rgba(200, 164, 86, 0.4)',
                borderRadius: '14px',
                padding: '32px',
                marginBottom: '36px',
                boxShadow: '0 12px 30px rgba(0,0,0,0.5)'
              }}>
                <h3 style={{ color: 'var(--text-primary)', fontSize: '1.3rem', marginBottom: '8px' }}>Share Your Fragrance Review</h3>
                <p style={{ color: '#888', fontSize: '0.85rem', marginBottom: '20px' }}>
                  Your honest feedback helps fellow perfume enthusiasts choose the perfect scent.
                </p>

                {reviewSuccess && (
                  <div style={{
                    background: 'rgba(46, 204, 113, 0.12)',
                    border: '1px solid #2ECC71',
                    color: '#2ECC71',
                    padding: '14px',
                    borderRadius: '8px',
                    marginBottom: '18px'
                  }}>
                    ✓ {reviewSuccess}
                  </div>
                )}

                {reviewError && (
                  <div style={{
                    background: 'rgba(231, 76, 60, 0.12)',
                    border: '1px solid #E74C3C',
                    color: '#E74C3C',
                    padding: '14px',
                    borderRadius: '8px',
                    marginBottom: '18px'
                  }}>
                    ✕ {reviewError}
                  </div>
                )}

                <form onSubmit={handleReviewSubmit}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '16px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Your Name *</label>
                      <input
                        type="text"
                        value={reviewForm.user_name}
                        onChange={e => setReviewForm({ ...reviewForm, user_name: e.target.value })}
                        placeholder="e.g. Tariq Khan"
                        required
                        style={{
                          width: '100%',
                          padding: '12px 14px',
                          background: 'var(--bg-secondary)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '8px',
                          color: 'var(--text-primary)',
                          fontSize: '0.9rem'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Email Address (optional)</label>
                      <input
                        type="email"
                        value={reviewForm.user_email}
                        onChange={e => setReviewForm({ ...reviewForm, user_email: e.target.value })}
                        placeholder="e.g. tariq@gmail.com"
                        style={{
                          width: '100%',
                          padding: '12px 14px',
                          background: 'var(--bg-secondary)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '8px',
                          color: 'var(--text-primary)',
                          fontSize: '0.9rem'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Perfume Reviewed *</label>
                      <select
                        value={reviewForm.product_name}
                        onChange={e => setReviewForm({ ...reviewForm, product_name: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '12px 14px',
                          background: 'var(--bg-secondary)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '8px',
                          color: 'var(--text-primary)',
                          fontSize: '0.9rem'
                        }}
                      >
                        <option value="MONARCH">MONARCH (Signature Woody Amber)</option>
                        <option value="Rose Élégance">Rose Élégance (Royal Damask Rose)</option>
                        <option value="Velvet Noir">Velvet Noir (Smoky Vanilla & Leather)</option>
                        <option value="Noor">Noor (Pure White Musk Attar)</option>
                        <option value="Midnight Musk">Midnight Musk</option>
                        <option value="Saffron Dreams">Saffron Dreams</option>
                        <option value="Jasmine Nights">Jasmine Nights</option>
                        <option value="Lughmani Collection">Lughmani Collection (Overall)</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Your Rating *</label>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', height: '46px' }}>
                        {[1, 2, 3, 4, 5].map(star => (
                          <button
                            type="button"
                            key={star}
                            onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                            style={{
                              background: 'none',
                              border: 'none',
                              fontSize: '1.6rem',
                              color: star <= reviewForm.rating ? '#FFD700' : '#444',
                              cursor: 'pointer',
                              padding: 0
                            }}
                          >
                            ★
                          </button>
                        ))}
                        <span style={{ color: 'var(--gold-primary)', fontSize: '0.9rem', fontWeight: 600, marginLeft: '6px' }}>
                          {reviewForm.rating} of 5 Stars
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Review Headline</label>
                    <input
                      type="text"
                      value={reviewForm.title}
                      onChange={e => setReviewForm({ ...reviewForm, title: e.target.value })}
                      placeholder="e.g. Beautiful presentation and long lasting fragrance!"
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '8px',
                        color: 'var(--text-primary)',
                        fontSize: '0.9rem'
                      }}
                    />
                  </div>

                  <div style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Your Review *</label>
                    <textarea
                      value={reviewForm.comment}
                      onChange={e => setReviewForm({ ...reviewForm, comment: e.target.value })}
                      rows={4}
                      placeholder="Describe the scent evolution, projection, how many compliments you received, etc."
                      required
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '8px',
                        color: 'var(--text-primary)',
                        fontSize: '0.9rem',
                        resize: 'vertical'
                      }}
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn-gold"
                    disabled={submittingReview}
                    style={{ padding: '14px 28px' }}
                  >
                    {submittingReview ? 'Posting Review...' : 'Submit Review'}
                  </button>
                </form>
              </div>
            )}

            {/* Reviews Grid */}
            {loading ? (
              <div className="spinner" style={{ margin: '40px auto' }}></div>
            ) : reviews.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '50px 20px',
                background: 'var(--bg-card, #141414)',
                border: '1px dashed #333',
                borderRadius: '12px'
              }}>
                <p style={{ color: '#888', margin: 0 }}>No reviews yet. Be the first to share your experience!</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    style={{
                      background: 'var(--bg-card, #141414)',
                      border: '1px solid var(--border-subtle, #282828)',
                      borderRadius: '14px',
                      padding: '28px 24px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      transition: 'transform 0.2s ease, border-color 0.2s ease'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                        <div style={{ color: '#FFD700', fontSize: '1.1rem', letterSpacing: '2px' }}>
                          {'★'.repeat(rev.rating)}
                          <span style={{ color: '#444' }}>{'★'.repeat(5 - rev.rating)}</span>
                        </div>
                        <span style={{
                          fontSize: '0.75rem',
                          background: 'rgba(46, 204, 113, 0.12)',
                          color: '#2ECC71',
                          padding: '3px 8px',
                          borderRadius: '12px',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}>
                          ✓ Verified Purchase
                        </span>
                      </div>

                      <div style={{
                        fontSize: '0.8rem',
                        color: 'var(--gold-primary)',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '1px',
                        marginBottom: '6px'
                      }}>
                        {rev.product_name}
                      </div>

                      <h3 style={{ fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: '10px', lineHeight: '1.4' }}>
                        {rev.title || 'Exceptional Fragrance'}
                      </h3>

                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: '1.6', margin: 0 }}>
                        "{rev.comment}"
                      </p>
                    </div>

                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '20px',
                      paddingTop: '16px',
                      borderTop: '1px solid rgba(255,255,255,0.06)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '50%',
                          background: 'rgba(200, 164, 86, 0.2)',
                          color: 'var(--gold-primary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '0.85rem'
                        }}>
                          {rev.user_name ? rev.user_name[0].toUpperCase() : 'C'}
                        </div>
                        <div>
                          <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>{rev.user_name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#777' }}>Pakistan</div>
                        </div>
                      </div>

                      <span style={{ fontSize: '0.75rem', color: '#666' }}>
                        {new Date(rev.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 2: QUESTIONS & ANSWERS (FAQS) ─── */}
        {activeTab === 'qa' && (
          <div>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '28px',
              flexWrap: 'wrap',
              gap: '16px'
            }}>
              <div>
                <h2 style={{ fontSize: '1.8rem', color: 'var(--text-primary)', margin: 0 }}>Fragrance Q&A & FAQs</h2>
                <p style={{ color: '#888', fontSize: '0.9rem', marginTop: '4px' }}>Expert answers to questions about perfume wear, orders, and ingredients.</p>
              </div>

              {/* FAQ Search */}
              <div style={{ minWidth: '260px' }}>
                <input
                  type="text"
                  value={faqSearch}
                  onChange={e => setFaqSearch(e.target.value)}
                  placeholder="🔍 Search questions..."
                  style={{
                    width: '100%',
                    padding: '10px 16px',
                    background: 'var(--bg-card, #141414)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '24px',
                    color: 'var(--text-primary)',
                    fontSize: '0.88rem'
                  }}
                />
              </div>
            </div>

            {/* Accordion Questions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '900px', margin: '0 auto 40px' }}>
              {filteredFaqs.map((faq, idx) => {
                const isOpen = expandedFaq === idx;
                return (
                  <div
                    key={idx}
                    style={{
                      background: 'var(--bg-card, #141414)',
                      border: isOpen ? '1px solid var(--gold-primary)' : '1px solid var(--border-subtle, #282828)',
                      borderRadius: '12px',
                      overflow: 'hidden',
                      transition: 'border-color 0.2s ease'
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedFaq(isOpen ? -1 : idx)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '20px 24px',
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-primary)',
                        fontSize: '1.05rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '16px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span style={{ color: 'var(--gold-primary)', fontSize: '0.9rem' }}>Q:</span>
                        <span>{faq.question}</span>
                      </div>
                      <span style={{
                        color: 'var(--gold-primary)',
                        fontSize: '1.3rem',
                        transform: isOpen ? 'rotate(45deg)' : 'none',
                        transition: 'transform 0.2s ease'
                      }}>
                        +
                      </span>
                    </button>

                    {isOpen && (
                      <div style={{
                        padding: '0 24px 22px 46px',
                        color: 'var(--text-secondary)',
                        fontSize: '0.92rem',
                        lineHeight: '1.7',
                        borderTop: '1px solid rgba(255,255,255,0.05)'
                      }}>
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Have another question prompt */}
            <div style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '14px',
              padding: '32px',
              textAlign: 'center',
              maxWidth: '800px',
              margin: '0 auto'
            }}>
              <h3 style={{ color: 'var(--text-primary)', fontSize: '1.3rem', marginBottom: '8px' }}>Have a question not listed here?</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '20px' }}>
                Ask our fragrance concierge directly on WhatsApp or call us anytime at <strong style={{ color: 'var(--text-primary)' }}>03373746373</strong>.
              </p>
              <div style={{ display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <a
                  href="https://wa.me/923373746373"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-lux-contact-pill whatsapp"
                  style={{ padding: '10px 22px', fontSize: '0.9rem' }}
                >
                  Ask on WhatsApp (03373746373)
                </a>
                <Link
                  to="/contact"
                  className="btn-gold"
                  style={{ padding: '10px 22px', fontSize: '0.9rem' }}
                >
                  Send Inquiry Message →
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* ─── TAB 3: FEEDBACK ─── */}
        {activeTab === 'feedback' && (
          <div style={{ maxWidth: '720px', margin: '0 auto' }}>
            <div style={{
              background: 'var(--bg-card, #141414)',
              border: '1px solid var(--border-subtle, #282828)',
              borderRadius: '14px',
              padding: '38px 34px'
            }}>
              <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                <div style={{ color: 'var(--gold-primary)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '6px' }}>
                  Your Voice Matters
                </div>
                <h2 style={{ fontSize: '1.8rem', color: 'var(--text-primary)', margin: 0 }}>Share Your Feedback & Ideas</h2>
                <p style={{ color: '#888', fontSize: '0.9rem', marginTop: '8px' }}>
                  Have an idea for a new scent, special bottle size, or feedback on our service? We would love to hear it.
                </p>
              </div>

              {feedbackSuccess && (
                <div style={{
                  background: 'rgba(46, 204, 113, 0.12)',
                  border: '1px solid #2ECC71',
                  color: '#2ECC71',
                  padding: '16px',
                  borderRadius: '8px',
                  marginBottom: '20px',
                  textAlign: 'center'
                }}>
                  ✓ {feedbackSuccess}
                </div>
              )}

              {feedbackError && (
                <div style={{
                  background: 'rgba(231, 76, 60, 0.12)',
                  border: '1px solid #E74C3C',
                  color: '#E74C3C',
                  padding: '16px',
                  borderRadius: '8px',
                  marginBottom: '20px',
                  textAlign: 'center'
                }}>
                  ✕ {feedbackError}
                </div>
              )}

              <form onSubmit={handleFeedbackSubmit}>
                <div className="responsive-form-2col">
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Your Name *</label>
                    <input
                      type="text"
                      value={feedbackForm.name}
                      onChange={e => setFeedbackForm({ ...feedbackForm, name: e.target.value })}
                      placeholder="e.g. Asad Ali"
                      required
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '8px',
                        color: 'var(--text-primary)',
                        fontSize: '0.9rem'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Email Address *</label>
                    <input
                      type="email"
                      value={feedbackForm.email}
                      onChange={e => setFeedbackForm({ ...feedbackForm, email: e.target.value })}
                      placeholder="e.g. asad@gmail.com"
                      required
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '8px',
                        color: 'var(--text-primary)',
                        fontSize: '0.9rem'
                      }}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Feedback Category</label>
                  <select
                    value={feedbackForm.feedback_type}
                    onChange={e => setFeedbackForm({ ...feedbackForm, feedback_type: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem'
                    }}
                  >
                    <option value="fragrance_suggestion">Fragrance Note or Perfume Suggestion</option>
                    <option value="packaging_size">Bottle Size or Packaging Suggestion</option>
                    <option value="delivery_service">Delivery & Service Experience</option>
                    <option value="general_compliment">General Compliment or Thought</option>
                    <option value="other">Other Feedback</option>
                  </select>
                </div>

                <div style={{ marginBottom: '24px' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Your Feedback or Suggestion *</label>
                  <textarea
                    value={feedbackForm.message}
                    onChange={e => setFeedbackForm({ ...feedbackForm, message: e.target.value })}
                    rows={5}
                    placeholder="Tell us what you loved or how we can make your fragrance experience even more magnificent..."
                    required
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem',
                      resize: 'vertical'
                    }}
                  />
                </div>

                <button
                  type="submit"
                  className="btn-gold"
                  disabled={submittingFeedback}
                  style={{ width: '100%', justifyContent: 'center', padding: '16px' }}
                >
                  {submittingFeedback ? 'Submitting...' : 'Send Feedback to Perfumer'}
                </button>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

