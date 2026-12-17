import React, { useEffect, useState } from 'react';
import AdminLayout from '../components/AdminLayout';
import { adminApi } from '../utils/adminApi';

function CategoryForm({ category, onSave, onClose }) {
  const [form, setForm] = useState({
    name: category?.name || '',
    description: category?.description || '',
    image_url: category?.image_url || ''
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name) { setError('Category name is required.'); return; }
    setSaving(true); setError('');
    try {
      if (category?.id) {
        await adminApi.updateCategory(category.id, form);
      } else {
        await adminApi.createCategory(form);
      }
      onSave();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal admin-modal-sm">
        <div className="admin-modal-header">
          <span className="admin-modal-title">{category?.id ? 'Edit Category' : 'New Category'}</span>
          <button className="admin-modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="admin-modal-body">
          {error && <div className="admin-alert admin-alert-error">{error}</div>}
          <form id="cat-form" onSubmit={handleSubmit}>
            <div className="admin-form-group">
              <label className="admin-label">Category Name *</label>
              <input className="admin-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required placeholder="Men's Fragrances" />
            </div>
            <div className="admin-form-group">
              <label className="admin-label">Description</label>
              <textarea className="admin-textarea" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Category description..." rows={2} />
            </div>
          </form>
        </div>
        <div className="admin-modal-footer">
          <button className="admin-btn admin-btn-ghost" onClick={onClose}>Cancel</button>
          <button form="cat-form" type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
            {saving ? 'Saving...' : (category?.id ? 'Save Changes' : 'Create Category')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editCat, setEditCat] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      setCategories(await adminApi.getCategories());
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id) => {
    setDeleting(true); setDeleteError('');
    try {
      await adminApi.deleteCategory(id);
      setDeleteConfirm(null);
      load();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminLayout title="Categories">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '20px' }}>
        <button className="admin-btn admin-btn-primary" onClick={() => { setEditCat(null); setShowForm(true); }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Category
        </button>
      </div>

      <div className="admin-card" style={{ padding: 0 }}>
        <div className="admin-table-wrapper">
          {loading ? (
            <div className="admin-loading"><div className="admin-spinner" /> Loading...</div>
          ) : categories.length === 0 ? (
            <div className="admin-empty"><div className="admin-empty-icon">🗂️</div><div>No categories yet</div></div>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Description</th>
                  <th>Products</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map(cat => (
                  <tr key={cat.id}>
                    <td style={{ color: 'var(--text-muted)' }}>{cat.id}</td>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{cat.name}</td>
                    <td>{cat.description || '—'}</td>
                    <td><span className="admin-badge admin-badge-active">{cat.product_count}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button className="admin-btn-icon" onClick={() => { setEditCat(cat); setShowForm(true); }} title="Edit">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button className="admin-btn-icon danger" onClick={() => { setDeleteConfirm(cat); setDeleteError(''); }} title="Delete">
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
      </div>

      {showForm && (
        <CategoryForm
          category={editCat}
          onSave={() => { setShowForm(false); setEditCat(null); load(); }}
          onClose={() => { setShowForm(false); setEditCat(null); }}
        />
      )}

      {deleteConfirm && (
        <div className="admin-modal-overlay" onClick={e => e.target === e.currentTarget && setDeleteConfirm(null)}>
          <div className="admin-modal admin-modal-sm">
            <div className="admin-modal-header">
              <span className="admin-modal-title">Delete Category</span>
              <button className="admin-modal-close" onClick={() => setDeleteConfirm(null)}>✕</button>
            </div>
            <div className="admin-modal-body">
              {deleteError && <div className="admin-alert admin-alert-error">{deleteError}</div>}
              <div className="admin-alert admin-alert-warning">
                Delete <strong style={{ color: 'var(--text-primary)' }}>{deleteConfirm.name}</strong>?
                {deleteConfirm.product_count > 0 && (
                  <span> This category has {deleteConfirm.product_count} product(s). Reassign them first.</span>
                )}
              </div>
            </div>
            <div className="admin-modal-footer">
              <button className="admin-btn admin-btn-ghost" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button className="admin-btn admin-btn-danger" onClick={() => handleDelete(deleteConfirm.id)} disabled={deleting}>
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
