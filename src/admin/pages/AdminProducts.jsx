import React, { useEffect, useState, useRef } from 'react';
import AdminLayout from '../components/AdminLayout';
import { adminApi } from '../utils/adminApi';

function Badge({ value }) {
  return <span className={`admin-badge admin-badge-${value}`}>{value}</span>;
}

const DEFAULT_SHIPPING_RETURNS = `Shipping Policy
We provide reliable delivery services nationwide across Pakistan.
- Cash on Delivery (COD) available nationwide.
- Delivery typically takes 2-5 business days.

Refund & Return Policy
We do not accept returns based on personal preference (e.g., fragrance like/dislike).
- Returns are only accepted in cases of defective, damaged, or incorrect items, subject to verification and approval.
- Please contact our support team within 48 hours of receiving your parcel with unboxing proof.`;

function ProductForm({ product, categories, onSave, onClose }) {
  const [form, setForm] = useState({
    name: product?.name || '',
    description: product?.description || '',
    brand: product?.brand || 'Lughmani Perfume',
    fragrance_category: product?.fragrance_category || '',
    scent_notes: product?.scent_notes || '',
    top_notes: product?.top_notes || '',
    middle_notes: product?.middle_notes || '',
    base_notes: product?.base_notes || '',
    inspired_by: product?.inspired_by || '',
    shipping_returns: product?.id
      ? (product.shipping_returns === null || product.shipping_returns === undefined ? DEFAULT_SHIPPING_RETURNS : product.shipping_returns)
      : DEFAULT_SHIPPING_RETURNS,
    sku: product?.sku || '',
    price: product?.price || '',
    sale_price: product?.sale_price || '',
    category_id: product?.category_id || '',
    stock: product?.stock ?? 0,
    status: product?.status || 'active',
    featured: product?.featured ? true : false,
  });

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(product?.image_url || null);
  const [removeImage, setRemoveImage] = useState(false);
  const [variants, setVariants] = useState(product?.variants || []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [variantForm, setVariantForm] = useState({ variant_name: '', variant_price: '', stock: 0 });
  const [savingVariant, setSavingVariant] = useState(false);
  const [editingVariantId, setEditingVariantId] = useState(null);
  const [editVariantForm, setEditVariantForm] = useState({ variant_name: '', variant_price: '', stock: 0 });
  const [savingEditVariant, setSavingEditVariant] = useState(false);
  const [variantError, setVariantError] = useState('');
  const fileInputRef = useRef();

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(f => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImageFile(file);
    setRemoveImage(false);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview(null);
    setRemoveImage(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.price) { setError('Name and price are required.'); return; }
    setSaving(true); setError('');

    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (imageFile) fd.append('image', imageFile);
      if (removeImage) fd.append('remove_image', 'true');
      if (!product?.id && variants.length > 0) {
        fd.append('variants', JSON.stringify(variants));
      }

      if (product?.id) {
        await adminApi.updateProduct(product.id, fd);
      } else {
        await adminApi.createProduct(fd);
      }
      onSave();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleStartEditVariant = (v) => {
    setEditingVariantId(v.id);
    setEditVariantForm({
      variant_name: v.variant_name,
      variant_price: v.variant_price,
      stock: v.stock
    });
    setVariantError('');
  };

  const handleCancelEditVariant = () => {
    setEditingVariantId(null);
    setVariantError('');
  };

  const handleSaveVariantEdit = async (variantId) => {
    if (!editVariantForm.variant_name || editVariantForm.variant_price === '') {
      setVariantError('Variant size/name and price are required.');
      return;
    }
    const parsedPrice = parseFloat(editVariantForm.variant_price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      setVariantError('Please enter a valid price for the variant.');
      return;
    }
    setSavingEditVariant(true);
    setVariantError('');
    try {
      if (product?.id && !String(variantId).startsWith('temp-')) {
        const result = await adminApi.updateVariant(product.id, variantId, editVariantForm);
        setVariants(prev => prev.map(x => x.id === variantId ? (result.variant || { ...x, ...editVariantForm, variant_price: parsedPrice, stock: parseInt(editVariantForm.stock) || 0 }) : x));
      } else {
        setVariants(prev => prev.map(x => x.id === variantId ? { ...x, ...editVariantForm, variant_price: parsedPrice, stock: parseInt(editVariantForm.stock) || 0 } : x));
      }
      setEditingVariantId(null);
    } catch (err) {
      setVariantError(err.message || 'Failed to update variant.');
    } finally {
      setSavingEditVariant(false);
    }
  };

  const handleAddVariant = async () => {
    if (!variantForm.variant_name || !variantForm.variant_price) {
      setVariantError('Variant size/name and price are required.');
      return;
    }
    const parsedPrice = parseFloat(variantForm.variant_price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      setVariantError('Please enter a valid price for the variant.');
      return;
    }
    setSavingVariant(true);
    setVariantError('');
    try {
      if (product?.id) {
        const result = await adminApi.addVariant(product.id, variantForm);
        setVariants(v => [...v, result.variant]);
      } else {
        const newVar = {
          id: 'temp-' + Date.now(),
          variant_name: variantForm.variant_name,
          variant_price: parsedPrice,
          stock: parseInt(variantForm.stock) || 0
        };
        setVariants(v => [...v, newVar]);
      }
      setVariantForm({ variant_name: '', variant_price: '', stock: 0 });
    } catch (err) {
      setVariantError(err.message || 'Failed to add variant.');
    } finally {
      setSavingVariant(false);
    }
  };

  const handleDeleteVariant = async (variantId) => {
    if (!confirm('Are you sure you want to delete this variant?')) return;
    setVariantError('');
    try {
      if (product?.id && !String(variantId).startsWith('temp-')) {
        await adminApi.deleteVariant(product.id, variantId);
      }
      setVariants(v => v.filter(x => x.id !== variantId));
      if (editingVariantId === variantId) {
        setEditingVariantId(null);
      }
    } catch (err) {
      setVariantError(err.message || 'Failed to delete variant.');
    }
  };

  return (
    <div className="admin-modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal admin-modal-lg">
        <div className="admin-modal-header">
          <span className="admin-modal-title">{product?.id ? 'Edit Product' : 'Add New Product'}</span>
          <button className="admin-modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="admin-modal-body">
          {error && <div className="admin-alert admin-alert-error">{error}</div>}

          <form id="product-form" onSubmit={handleSubmit}>
            {/* Basic Info */}
            <div className="admin-form-row admin-form-row-2">
              <div className="admin-form-group">
                <label className="admin-label">Product Name *</label>
                <input className="admin-input" name="name" value={form.name} onChange={handleChange} required placeholder="Royal Oud Noir" />
              </div>
              <div className="admin-form-group">
                <label className="admin-label">Brand</label>
                <input className="admin-input" name="brand" value={form.brand} onChange={handleChange} placeholder="Lughmani" />
              </div>
            </div>

            <div className="admin-form-row admin-form-row-2">
              <div className="admin-form-group">
                <label className="admin-label">SKU</label>
                <input className="admin-input" name="sku" value={form.sku} onChange={handleChange} placeholder="LGM-001" />
              </div>
              <div className="admin-form-group">
                <label className="admin-label">Category</label>
                <select className="admin-select" name="category_id" value={form.category_id} onChange={handleChange}>
                  <option value="">— Select Category —</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>

            <div className="admin-form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="admin-label" style={{ marginBottom: 0 }}>Description</label>
                {form.description && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-ghost admin-btn-sm"
                    style={{ padding: '2px 8px', fontSize: '0.72rem', color: 'var(--admin-danger)' }}
                    onClick={() => setForm(f => ({ ...f, description: '' }))}
                  >
                    Clear Description
                  </button>
                )}
              </div>
              <textarea
                className="admin-textarea"
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Write a rich description of the perfume (leave blank to hide Description on the product page)..."
                rows={4}
              />
            </div>

            {/* Inspired By (Perfume Impression) */}
            <div className="admin-form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="admin-label" style={{ marginBottom: 0 }}>Inspired By (Accordion)</label>
                {form.inspired_by && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-ghost admin-btn-sm"
                    style={{ padding: '2px 8px', fontSize: '0.72rem', color: 'var(--admin-danger)' }}
                    onClick={() => setForm(f => ({ ...f, inspired_by: '' }))}
                  >
                    Clear Inspired By
                  </button>
                )}
              </div>
              <input
                className="admin-input"
                name="inspired_by"
                value={form.inspired_by}
                onChange={handleChange}
                placeholder="e.g. Creed Aventus, Dior Sauvage, Baccarat Rouge 540..."
              />
            </div>

            {/* Fragrance Notes (Top, Middle, Base) */}
            <div style={{
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              padding: '14px',
              marginBottom: '16px',
              background: 'rgba(184, 146, 106, 0.04)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <label className="admin-label" style={{ marginBottom: 0, fontWeight: 700, letterSpacing: '0.06em' }}>
                  FRAGRANCE NOTES (ACCORDION)
                </label>
                {(form.top_notes || form.middle_notes || form.base_notes || form.scent_notes) && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-ghost admin-btn-sm"
                    style={{ padding: '2px 8px', fontSize: '0.72rem', color: 'var(--admin-danger)' }}
                    onClick={() => setForm(f => ({ ...f, top_notes: '', middle_notes: '', base_notes: '', scent_notes: '' }))}
                  >
                    Clear All Notes
                  </button>
                )}
              </div>

              <div className="admin-form-row admin-form-row-3">
                <div className="admin-form-group" style={{ marginBottom: 0 }}>
                  <label className="admin-label">Top Notes</label>
                  <input
                    className="admin-input"
                    name="top_notes"
                    value={form.top_notes}
                    onChange={handleChange}
                    placeholder="e.g. Pink Pepper, Saffron, Grapefruit"
                  />
                </div>
                <div className="admin-form-group" style={{ marginBottom: 0 }}>
                  <label className="admin-label">Middle Notes</label>
                  <input
                    className="admin-input"
                    name="middle_notes"
                    value={form.middle_notes}
                    onChange={handleChange}
                    placeholder="e.g. Tobacco, Cedarwood, Vanilla"
                  />
                </div>
                <div className="admin-form-group" style={{ marginBottom: 0 }}>
                  <label className="admin-label">Base Notes</label>
                  <input
                    className="admin-input"
                    name="base_notes"
                    value={form.base_notes}
                    onChange={handleChange}
                    placeholder="e.g. Patchouli, Olibanum, Dry Amber"
                  />
                </div>
              </div>

              <div className="admin-form-row admin-form-row-2" style={{ marginTop: '12px' }}>
                <div className="admin-form-group" style={{ marginBottom: 0 }}>
                  <label className="admin-label">Fragrance Type / Family</label>
                  <input
                    className="admin-input"
                    name="fragrance_category"
                    value={form.fragrance_category}
                    onChange={handleChange}
                    placeholder="Extrait de Parfum (EDP) / Oud, Woody..."
                  />
                </div>
                <div className="admin-form-group" style={{ marginBottom: 0 }}>
                  <label className="admin-label">Quick Scent Summary (Optional)</label>
                  <input
                    className="admin-input"
                    name="scent_notes"
                    value={form.scent_notes}
                    onChange={handleChange}
                    placeholder="Rose, Amber, Musk..."
                  />
                </div>
              </div>
            </div>

            {/* Shipping & Returns Accordion Content */}
            <div className="admin-form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '8px', flexWrap: 'wrap' }}>
                <label className="admin-label" style={{ marginBottom: 0 }}>Shipping & Returns (Accordion)</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className="admin-btn admin-btn-ghost admin-btn-sm"
                    style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                    onClick={() => setForm(f => ({ ...f, shipping_returns: DEFAULT_SHIPPING_RETURNS }))}
                  >
                    Use Default Policy
                  </button>
                  {form.shipping_returns && (
                    <button
                      type="button"
                      className="admin-btn admin-btn-ghost admin-btn-sm"
                      style={{ padding: '2px 8px', fontSize: '0.72rem', color: 'var(--admin-danger)' }}
                      onClick={() => setForm(f => ({ ...f, shipping_returns: '' }))}
                    >
                      Delete / Hide Section
                    </button>
                  )}
                </div>
              </div>
              <textarea
                className="admin-textarea"
                name="shipping_returns"
                value={form.shipping_returns}
                onChange={handleChange}
                placeholder="Enter Shipping Policy & Refund/Return Policy (start lines with '- ' for bullet points; leave blank to hide on product page)..."
                rows={5}
              />
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                Tip: Start lines with <code>- </code> for bullet points. Leave empty to remove the Shipping &amp; Returns accordion for this perfume.
              </div>
            </div>

            {/* Pricing */}
            <div className="admin-form-row admin-form-row-3">
              <div className="admin-form-group">
                <label className="admin-label">Price (PKR) *</label>
                <input className="admin-input" type="number" name="price" value={form.price} onChange={handleChange} required min="0" step="0.01" placeholder="8500" />
              </div>
              <div className="admin-form-group">
                <label className="admin-label">Sale Price (PKR)</label>
                <input className="admin-input" type="number" name="sale_price" value={form.sale_price} onChange={handleChange} min="0" step="0.01" placeholder="Optional" />
              </div>
              <div className="admin-form-group">
                <label className="admin-label">Stock Qty</label>
                <input className="admin-input" type="number" name="stock" value={form.stock} onChange={handleChange} min="0" placeholder="0" />
              </div>
            </div>

            {/* Status */}
            <div className="admin-form-row admin-form-row-2">
              <div className="admin-form-group">
                <label className="admin-label">Status</label>
                <select className="admin-select" name="status" value={form.status} onChange={handleChange}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              <div className="admin-form-group">
                <label className="admin-label">Featured Product</label>
                <label className="admin-checkbox-group" style={{ marginTop: '8px' }}>
                  <label className="admin-toggle">
                    <input type="checkbox" name="featured" checked={form.featured} onChange={handleChange} />
                    <span className="admin-toggle-slider" />
                  </label>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Show on homepage</span>
                </label>
              </div>
            </div>

            {/* Image Upload */}
            <div className="admin-form-group">
              <label className="admin-label">Product Image</label>
              {imagePreview ? (
                <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
                  <div className="admin-image-preview">
                    <img src={imagePreview} alt="Preview" />
                    <div className="admin-image-preview-actions">
                      <button type="button" className="admin-btn-icon danger" onClick={handleRemoveImage} title="Remove image">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                      </button>
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="admin-image-upload" style={{ padding: '16px' }}>
                      <input type="file" accept="image/*" ref={fileInputRef} onChange={handleImageChange} />
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Click to replace image</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="admin-image-upload">
                  <input type="file" accept="image/*" ref={fileInputRef} onChange={handleImageChange} />
                  <div className="admin-image-upload-icon">🖼️</div>
                  <div className="admin-image-upload-text">Click or drag to upload image</div>
                  <div className="admin-image-upload-hint">JPEG, PNG, WebP — max 5MB</div>
                </div>
              )}
            </div>
          </form>

          {/* Size / Volume Variants */}
          <div style={{ marginTop: '24px' }}>
            <hr className="admin-divider" />
            <div className="admin-section-header" style={{ marginBottom: '12px' }}>
              <div>
                <span className="admin-section-title">Size / Volume Variants</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginLeft: '10px' }}>
                  ({variants.length} {variants.length === 1 ? 'variant' : 'variants'})
                </span>
              </div>
            </div>

            {variantError && (
              <div className="admin-alert admin-alert-error" style={{ padding: '8px 12px', fontSize: '0.85rem', marginBottom: '14px', borderRadius: 'var(--radius-sm)' }}>
                {variantError}
              </div>
            )}

            {variants.length > 0 ? (
              <div className="admin-table-wrapper" style={{ marginBottom: '16px', overflowX: 'auto' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th style={{ width: '35%' }}>Variant / Size</th>
                      <th style={{ width: '25%' }}>Price (PKR)</th>
                      <th style={{ width: '20%' }}>Stock</th>
                      <th style={{ width: '20%', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {variants.map(v => {
                      const isEditing = editingVariantId === v.id;
                      return (
                        <tr key={v.id} style={isEditing ? { background: 'rgba(212,175,55,0.08)' } : {}}>
                          {isEditing ? (
                            <>
                              <td>
                                <input
                                  className="admin-input admin-input-sm"
                                  value={editVariantForm.variant_name}
                                  onChange={e => setEditVariantForm(f => ({ ...f, variant_name: e.target.value }))}
                                  placeholder="e.g. 50ml"
                                  autoFocus
                                />
                              </td>
                              <td>
                                <input
                                  className="admin-input admin-input-sm"
                                  type="number"
                                  value={editVariantForm.variant_price}
                                  onChange={e => setEditVariantForm(f => ({ ...f, variant_price: e.target.value }))}
                                  placeholder="Price"
                                />
                              </td>
                              <td>
                                <input
                                  className="admin-input admin-input-sm"
                                  type="number"
                                  value={editVariantForm.stock}
                                  onChange={e => setEditVariantForm(f => ({ ...f, stock: e.target.value }))}
                                  placeholder="Stock"
                                />
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                                  <button
                                    type="button"
                                    className="admin-btn-icon success"
                                    onClick={() => handleSaveVariantEdit(v.id)}
                                    disabled={savingEditVariant}
                                    title="Save Variant Changes"
                                  >
                                    {savingEditVariant ? (
                                      <span className="admin-spinner" style={{ width: 12, height: 12 }} />
                                    ) : (
                                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-btn-icon"
                                    onClick={handleCancelEditVariant}
                                    title="Cancel Edit"
                                  >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                  </button>
                                </div>
                              </td>
                            </>
                          ) : (
                            <>
                              <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{v.variant_name}</td>
                              <td>Rs. {parseFloat(v.variant_price || 0).toLocaleString()}</td>
                              <td>{v.stock}</td>
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                                  <button
                                    type="button"
                                    className="admin-btn-icon"
                                    onClick={() => handleStartEditVariant(v)}
                                    title="Edit variant"
                                  >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-btn-icon danger"
                                    onClick={() => handleDeleteVariant(v.id)}
                                    title="Delete variant"
                                  >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                                  </button>
                                </div>
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ padding: '12px 14px', background: 'var(--admin-card-bg)', border: '1px dashed var(--admin-border)', borderRadius: 'var(--radius-sm)', marginBottom: '16px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                No size/volume variants added yet. Add variants such as 30ml, 50ml, or 100ml below.
              </div>
            )}

            <div className="admin-form-row" style={{ gridTemplateColumns: '1fr 1fr 1fr auto', alignItems: 'flex-end', gap: '12px' }}>
              <div>
                <label className="admin-label">Size / Volume</label>
                <input
                  className="admin-input"
                  value={variantForm.variant_name}
                  onChange={e => setVariantForm(f => ({ ...f, variant_name: e.target.value }))}
                  placeholder="e.g. 50ml"
                />
              </div>
              <div>
                <label className="admin-label">Price (PKR)</label>
                <input
                  className="admin-input"
                  type="number"
                  value={variantForm.variant_price}
                  onChange={e => setVariantForm(f => ({ ...f, variant_price: e.target.value }))}
                  placeholder="6500"
                />
              </div>
              <div>
                <label className="admin-label">Stock</label>
                <input
                  className="admin-input"
                  type="number"
                  value={variantForm.stock}
                  onChange={e => setVariantForm(f => ({ ...f, stock: e.target.value }))}
                  placeholder="20"
                />
              </div>
              <button
                type="button"
                className="admin-btn admin-btn-outline admin-btn-sm"
                onClick={handleAddVariant}
                disabled={savingVariant}
                style={{ alignSelf: 'flex-end', marginBottom: '0', whiteSpace: 'nowrap' }}
              >
                {savingVariant ? '...' : '+ Add Variant'}
              </button>
            </div>
          </div>
        </div>

        <div className="admin-modal-footer">
          <button className="admin-btn admin-btn-ghost" onClick={onClose}>Cancel</button>
          <button
            form="product-form"
            type="submit"
            className="admin-btn admin-btn-primary"
            disabled={saving}
          >
            {saving ? <><span className="admin-spinner" style={{width:14,height:14}} /> Saving...</> : (product?.id ? 'Save Changes' : 'Create Product')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminProducts() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const loadProducts = async (p = page) => {
    setLoading(true);
    try {
      const params = { page: p, limit: 15 };
      if (search) params.search = search;
      if (filterCategory) params.category = filterCategory;
      if (filterStatus) params.status = filterStatus;
      const data = await adminApi.getProducts(params);
      setProducts(data.products);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const cats = await adminApi.getCategories();
      setCategories(cats);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { loadCategories(); }, []);
  useEffect(() => { loadProducts(1); setPage(1); }, [search, filterCategory, filterStatus]);
  useEffect(() => { loadProducts(page); }, [page]);

  const handleEdit = async (id) => {
    try {
      const p = await adminApi.getProduct(id);
      setEditProduct(p);
      setShowForm(true);
    } catch (err) { alert(err.message); }
  };

  const handleDelete = async (id) => {
    try {
      await adminApi.deleteProduct(id);
      setDeleteConfirm(null);
      loadProducts(page);
    } catch (err) { alert(err.message); }
  };

  const handleFormSave = () => {
    setShowForm(false);
    setEditProduct(null);
    loadProducts(page);
  };

  return (
    <AdminLayout title="Products">
      {/* Filters */}
      <div className="admin-filters">
        <div className="admin-search">
          <span className="admin-search-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </span>
          <input
            className="admin-input"
            placeholder="Search products..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className="admin-select admin-filter-select" value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="admin-select admin-filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="draft">Draft</option>
        </select>
        <button className="admin-btn admin-btn-primary" onClick={() => { setEditProduct(null); setShowForm(true); }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Product
        </button>
      </div>

      {/* Table */}
      <div className="admin-card" style={{ padding: 0 }}>
        <div className="admin-table-wrapper">
          {loading ? (
            <div className="admin-loading"><div className="admin-spinner" /> Loading...</div>
          ) : products.length === 0 ? (
            <div className="admin-empty">
              <div className="admin-empty-icon">📦</div>
              <div className="admin-empty-text">No products found</div>
            </div>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Featured</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map(p => (
                  <tr key={p.id}>
                    <td>
                      <div className="admin-product-name-cell">
                        {p.image_url ? (
                          <img className="admin-table-img" src={p.image_url} alt={p.name} />
                        ) : (
                          <div className="admin-table-img-placeholder">🧴</div>
                        )}
                        <div className="admin-product-info">
                          <div className="admin-product-name-text">{p.name}</div>
                          {p.sku && <div className="admin-product-sku">SKU: {p.sku}</div>}
                        </div>
                      </div>
                    </td>
                    <td>{p.category_name || '—'}</td>
                    <td>
                      <div>PKR {parseFloat(p.price).toLocaleString()}</div>
                      {p.sale_price && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--success)' }}>
                          Sale: PKR {parseFloat(p.sale_price).toLocaleString()}
                        </div>
                      )}
                    </td>
                    <td>
                      <span style={{ color: p.stock <= 5 ? 'var(--danger)' : p.stock <= 20 ? 'var(--warning)' : 'var(--text-primary)', fontWeight: 600 }}>
                        {p.stock}
                      </span>
                    </td>
                    <td><Badge value={p.status} /></td>
                    <td>{p.featured ? '⭐' : '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button className="admin-btn-icon" onClick={() => handleEdit(p.id)} title="Edit">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button className="admin-btn-icon danger" onClick={() => setDeleteConfirm(p)} title="Delete">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="admin-pagination">
            <span>Showing {products.length} of {total} products</span>
            <div className="admin-pagination-controls">
              <button className="admin-page-btn" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>‹</button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const p = i + Math.max(1, page - 2);
                if (p > totalPages) return null;
                return (
                  <button key={p} className={`admin-page-btn ${p === page ? 'active' : ''}`} onClick={() => setPage(p)}>{p}</button>
                );
              })}
              <button className="admin-page-btn" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>›</button>
            </div>
          </div>
        )}
      </div>

      {/* Product Form Modal */}
      {showForm && (
        <ProductForm
          product={editProduct}
          categories={categories}
          onSave={handleFormSave}
          onClose={() => { setShowForm(false); setEditProduct(null); }}
        />
      )}

      {/* Delete Confirm Modal */}
      {deleteConfirm && (
        <div className="admin-modal-overlay" onClick={e => e.target === e.currentTarget && setDeleteConfirm(null)}>
          <div className="admin-modal admin-modal-sm">
            <div className="admin-modal-header">
              <span className="admin-modal-title">Delete Product</span>
              <button className="admin-modal-close" onClick={() => setDeleteConfirm(null)}>✕</button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-alert admin-alert-warning">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                Are you sure you want to delete <strong style={{ color: 'var(--text-primary)' }}>{deleteConfirm.name}</strong>?
                This will also remove all associated variants, cart items, and order references.
              </div>
            </div>
            <div className="admin-modal-footer">
              <button className="admin-btn admin-btn-ghost" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button className="admin-btn admin-btn-danger" onClick={() => handleDelete(deleteConfirm.id)}>Delete Product</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
