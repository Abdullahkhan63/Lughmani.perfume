import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '../components/AdminLayout';
import { useAdminAuth } from '../context/AdminAuthContext';
import {
  RINGTONE_OPTIONS,
  getNotificationPrefs,
  saveNotificationPrefs,
  playNotificationSound,
  unlockAudioPlayback,
  requestDesktopPermission
} from '../utils/notificationSound';

const SETTINGS_TABS = [
  { id: 'hero', label: 'Hero & Buttons' },
  { id: 'banners', label: 'Editorial Banners' },
  { id: 'scent-finder', label: 'Scent Finder' },
  { id: 'olfactory', label: 'Olfactory Layers' },
  { id: 'product-details', label: 'Product Details' },
  { id: 'delivery', label: 'Delivery & Discounts' },
  { id: 'store', label: 'Store & Notifications' },
  { id: 'accounts', label: 'Admin Accounts' }
];

export default function AdminSettings() {
  const { admin, adminLogin, adminLogout } = useAdminAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'hero';
  const setActiveTab = (tabId) => setSearchParams({ tab: tabId });
  const [healthStatus, setHealthStatus] = useState('checking');
  const [storeName, setStoreName] = useState('Lughmani Perfume');
  const [currency, setCurrency] = useState('PKR (Rs.)');
  const [contactEmail, setContactEmail] = useState('Lughmaniperfumes@gmail.com');
  const [phone, setPhone] = useState('0337 3746373');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [savingStore, setSavingStore] = useState(false);
  const [storeSaveMsg, setStoreSaveMsg] = useState('');

  // Product Details & Policies Tab State (Global Shipping & Returns + Per-Perfume Accordions)
  const [globalPolicyText, setGlobalPolicyText] = useState('');
  const [defaultPolicyTemplate, setDefaultPolicyTemplate] = useState('');
  const [savingGlobalPolicy, setSavingGlobalPolicy] = useState(false);
  const [globalPolicyMsg, setGlobalPolicyMsg] = useState('');

  const [selectedProdId, setSelectedProdId] = useState('');
  const [pdInspiredBy, setPdInspiredBy] = useState('');
  const [pdDescription, setPdDescription] = useState('');
  const [pdTopNotes, setPdTopNotes] = useState('');
  const [pdMiddleNotes, setPdMiddleNotes] = useState('');
  const [pdBaseNotes, setPdBaseNotes] = useState('');
  const [pdShippingReturns, setPdShippingReturns] = useState('');
  const [savingProdDetails, setSavingProdDetails] = useState(false);
  const [prodDetailsMsg, setProdDetailsMsg] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) return;
    fetch('/api/admin/dashboard/shipping-returns', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setGlobalPolicyText(data.content ?? '');
          if (data.defaultContent) setDefaultPolicyTemplate(data.defaultContent);
        }
      })
      .catch(() => {});
  }, []);

  const handleSelectProductForDetails = (prodId) => {
    setSelectedProdId(prodId);
    setProdDetailsMsg('');
    const found = allStoreProducts.find((p) => String(p.id) === String(prodId));
    if (found) {
      setPdInspiredBy(found.inspired_by || '');
      setPdDescription(found.description || '');
      setPdTopNotes(found.top_notes || '');
      setPdMiddleNotes(found.middle_notes || '');
      setPdBaseNotes(found.base_notes || '');
      setPdShippingReturns(found.shipping_returns ?? '');
    } else {
      setPdInspiredBy('');
      setPdDescription('');
      setPdTopNotes('');
      setPdMiddleNotes('');
      setPdBaseNotes('');
      setPdShippingReturns('');
    }
  };

  const handleSaveGlobalPolicy = async (overrideContent) => {
    setSavingGlobalPolicy(true);
    setGlobalPolicyMsg('');
    try {
      const token = localStorage.getItem('adminToken');
      const contentToSave = overrideContent !== undefined ? overrideContent : globalPolicyText;
      const res = await fetch('/api/admin/dashboard/shipping-returns', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content: contentToSave })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save policy');
      setGlobalPolicyText(contentToSave);
      setGlobalPolicyMsg(
        contentToSave.trim()
          ? '✅ Global Shipping & Returns policy saved and live on all product pages!'
          : '✅ Global Shipping & Returns section deleted/hidden on product pages.'
      );
    } catch (err) {
      setGlobalPolicyMsg('❌ ' + err.message);
    } finally {
      setSavingGlobalPolicy(false);
    }
  };

  const handleSavePerProductDetails = async (e) => {
    e.preventDefault();
    if (!selectedProdId) {
      setProdDetailsMsg('❌ Please select a perfume first.');
      return;
    }
    setSavingProdDetails(true);
    setProdDetailsMsg('');
    try {
      const token = localStorage.getItem('adminToken');
      const fd = new FormData();
      fd.append('inspired_by', pdInspiredBy);
      fd.append('description', pdDescription);
      fd.append('top_notes', pdTopNotes);
      fd.append('middle_notes', pdMiddleNotes);
      fd.append('base_notes', pdBaseNotes);
      if (pdShippingReturns !== '') {
        fd.append('shipping_returns', pdShippingReturns);
      }

      const res = await fetch(`/api/admin/products/${selectedProdId}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update perfume details');

      // Update local product cache so switching products preserves changes
      setAllStoreProducts((prev) =>
        prev.map((p) => (String(p.id) === String(selectedProdId) ? { ...p, ...(data.product || {}) } : p))
      );
      setProdDetailsMsg('✅ Perfume details (Inspired By, Description, Fragrance Notes, Shipping) updated live!');
    } catch (err) {
      setProdDetailsMsg('❌ ' + err.message);
    } finally {
      setSavingProdDetails(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) return;
    fetch('/api/admin/dashboard/store-info', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          if (data.storeName) setStoreName(data.storeName);
          if (data.currency) setCurrency(data.currency);
          if (data.contactEmail) setContactEmail(data.contactEmail);
          if (data.phone) setPhone(data.phone);
        }
      })
      .catch(() => {});
  }, []);

  // Admin Login Credentials State
  const [myUsername, setMyUsername] = useState('');
  const [myDisplayName, setMyDisplayName] = useState('');
  const [myNewPassword, setMyNewPassword] = useState('');
  const [myConfirmPassword, setMyConfirmPassword] = useState('');
  const [credSaveMsg, setCredSaveMsg] = useState('');
  const [savingCreds, setSavingCreds] = useState(false);

  // Create New Admin Account State
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [createAdminMsg, setCreateAdminMsg] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [adminsList, setAdminsList] = useState([]);

  // Test Notification State
  const [testResult, setTestResult] = useState(null);
  const [sendingTest, setSendingTest] = useState(false);

  // Real-Time Admin Sound & Desktop Notification Preferences
  const [notifPrefs, setNotifPrefs] = useState(() => getNotificationPrefs());
  const [desktopPerm, setDesktopPerm] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [notifPrefSaved, setNotifPrefSaved] = useState(false);

  const updateNotifPref = (patch) => {
    const next = saveNotificationPrefs(patch);
    setNotifPrefs(next);
    setNotifPrefSaved(true);
    setTimeout(() => setNotifPrefSaved(false), 1800);
  };

  const handleTestSound = async (type) => {
    await unlockAudioPlayback();
    await playNotificationSound(type, notifPrefs);
  };

  const handleRequestDesktop = async () => {
    const perm = await requestDesktopPermission();
    setDesktopPerm(perm);
    if (perm === 'granted') {
      updateNotifPref({ desktopEnabled: true });
    }
  };

  // Customer Test Notification Inputs
  const [testCustomerEmail, setTestCustomerEmail] = useState('');
  const [testCustomerName, setTestCustomerName] = useState('');
  const [testCustomerPhone, setTestCustomerPhone] = useState('+92 300 1234567');

  // Delivery Pricing & Options State
  const [deliveryFee, setDeliveryFee] = useState(250);
  const [extraItemDeliveryFee, setExtraItemDeliveryFee] = useState(100);
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState(0);
  const [estimatedDeliveryDays, setEstimatedDeliveryDays] = useState('2-4 Business Days');
  const [deliveryBannerText, setDeliveryBannerText] = useState('Cash on Delivery (COD) Nationwide Across Pakistan');
  const [deliverySaveMsg, setDeliverySaveMsg] = useState('');
  const [savingDelivery, setSavingDelivery] = useState(false);

  // Storefront Discount & Coupon State (Disabled by default unless admin activates)
  const [discountEnabled, setDiscountEnabled] = useState(false);
  const [discountPercentage, setDiscountPercentage] = useState(10);
  const [discountCode, setDiscountCode] = useState('LUGHMANI10');
  const [discountTitle, setDiscountTitle] = useState('Enjoy 10% Off Your First Bottle');
  const [discountSubtitle, setDiscountSubtitle] = useState('Join the Lughmani Fragrance Circle for exclusive offers.');

  // Hero Slider Management State (4–5 Auto-Changing Hero Images)
  const [heroSlides, setHeroSlides] = useState([]);
  const [heroMsg, setHeroMsg] = useState('');
  const [savingHero, setSavingHero] = useState(false);
  const [editingSlideId, setEditingSlideId] = useState(null);
  const [slideImageUrl, setSlideImageUrl] = useState('');
  const [slideImageFile, setSlideImageFile] = useState(null);
  const [slideTitle, setSlideTitle] = useState('LUGHMANI PERFUME');
  const [slideSubtitle, setSlideSubtitle] = useState('');
  const [slideCtaText, setSlideCtaText] = useState('Explore Collection');

  // Signature Scent Finder Section Management State
  const [sfEnabled, setSfEnabled] = useState(true);
  const [sfKicker, setSfKicker] = useState('PERSONALIZED CONSULTATION');
  const [sfTitle, setSfTitle] = useState('Find Your Signature Scent');
  const [sfSubtitle, setSfSubtitle] = useState('Select your preference and olfactory mood for a curated recommendation from our atelier.');
  const [sfQ1Label, setSfQ1Label] = useState('01. COLLECTION PROFILE');
  const [sfQ1Opt1, setSfQ1Opt1] = useState('Gentlemen');
  const [sfQ1Opt2, setSfQ1Opt2] = useState('Ladies');
  const [sfQ1Opt3, setSfQ1Opt3] = useState('Unisex');
  const [sfQ2Label, setSfQ2Label] = useState('02. OLFACTORY FAMILY');
  const [sfQ2Opt1, setSfQ2Opt1] = useState('Warm Amber & Saffron');
  const [sfQ2Opt2, setSfQ2Opt2] = useState('Deep Musk & Leather');
  const [sfQ2Opt3, setSfQ2Opt3] = useState('Dewy Rose & Jasmine');
  const [sfResultKicker, setSfResultKicker] = useState('CURATED FOR YOU');
  const [sfDefaultProductId, setSfDefaultProductId] = useState('');
  const [sfMoodProduct1, setSfMoodProduct1] = useState('');
  const [sfMoodProduct2, setSfMoodProduct2] = useState('');
  const [sfMoodProduct3, setSfMoodProduct3] = useState('');
  const [allStoreProducts, setAllStoreProducts] = useState([]);
  const [sfSaveMsg, setSfSaveMsg] = useState('');
  const [savingSf, setSavingSf] = useState(false);

  // Olfactory Architecture Layers Management State (Create / Update / Delete)
  const [olfEnabled, setOlfEnabled] = useState(true);
  const [olfKicker, setOlfKicker] = useState('THE OLFACTORY ARCHITECTURE');
  const [olfTitle, setOlfTitle] = useState('Crafted in Three Harmonious Layers');
  const [olfCards, setOlfCards] = useState([]);
  const [olfMsg, setOlfMsg] = useState('');
  const [savingOlf, setSavingOlf] = useState(false);
  const [editingOlfId, setEditingOlfId] = useState(null);
  const [olfCardStep, setOlfCardStep] = useState('');
  const [olfCardTitle, setOlfCardTitle] = useState('');
  const [olfCardDesc, setOlfCardDesc] = useState('');
  const [olfCardFeatured, setOlfCardFeatured] = useState(false);

  // Hero Section Buttons Management State (Create / Update / Delete)
  const [heroButtons, setHeroButtons] = useState([]);
  const [heroBtnMsg, setHeroBtnMsg] = useState('');
  const [savingHeroBtn, setSavingHeroBtn] = useState(false);
  const [editingHeroBtnId, setEditingHeroBtnId] = useState(null);
  const [heroBtnLabel, setHeroBtnLabel] = useState('');
  const [heroBtnLink, setHeroBtnLink] = useState('/products');
  const [heroBtnStyle, setHeroBtnStyle] = useState('solid');

  const fetchHeroButtons = async () => {
    const token = localStorage.getItem('adminToken');
    if (!token) return;
    try {
      const res = await fetch('/api/admin/dashboard/hero-buttons', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setHeroButtons(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Error fetching hero buttons:', e);
    }
  };

  const resetHeroBtnForm = () => {
    setEditingHeroBtnId(null);
    setHeroBtnLabel('');
    setHeroBtnLink('/products');
    setHeroBtnStyle('solid');
  };

  const handleStartEditHeroBtn = (btn) => {
    setEditingHeroBtnId(btn.id);
    setHeroBtnLabel(btn.label || '');
    setHeroBtnLink(btn.link || '/products');
    setHeroBtnStyle(btn.style === 'glass' ? 'glass' : 'solid');
    setHeroBtnMsg('');
  };

  const handleSaveHeroBtn = async (e) => {
    e.preventDefault();
    if (!heroBtnLabel.trim()) {
      setHeroBtnMsg('❌ Please enter button text.');
      return;
    }
    setSavingHeroBtn(true);
    setHeroBtnMsg('');
    try {
      const token = localStorage.getItem('adminToken');
      const url = editingHeroBtnId
        ? `/api/admin/dashboard/hero-buttons/${editingHeroBtnId}`
        : '/api/admin/dashboard/hero-buttons';
      const method = editingHeroBtnId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          label: heroBtnLabel.trim(),
          link: heroBtnLink.trim() || '/products',
          style: heroBtnStyle
        })
      });
      const data = await res.json();
      if (res.ok) {
        setHeroButtons(data.buttons || []);
        setHeroBtnMsg(editingHeroBtnId ? '✅ Hero button updated! Live on storefront.' : '✅ New hero button created! Live on storefront.');
        resetHeroBtnForm();
        setTimeout(() => setHeroBtnMsg(''), 4000);
      } else {
        setHeroBtnMsg('❌ ' + (data.error || 'Failed to save button'));
      }
    } catch (err) {
      setHeroBtnMsg('❌ Error: ' + err.message);
    } finally {
      setSavingHeroBtn(false);
    }
  };

  const handleDeleteHeroBtn = async (id) => {
    if (!window.confirm('Delete this hero section button?')) return;
    setHeroBtnMsg('');
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch(`/api/admin/dashboard/hero-buttons/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setHeroButtons(data.buttons || []);
        if (editingHeroBtnId === id) resetHeroBtnForm();
        setHeroBtnMsg('✅ Hero button deleted.');
        setTimeout(() => setHeroBtnMsg(''), 4000);
      } else {
        setHeroBtnMsg('❌ ' + (data.error || 'Failed to delete button'));
      }
    } catch (err) {
      setHeroBtnMsg('❌ Error: ' + err.message);
    }
  };

  const fetchOlfactoryLayers = async () => {
    const token = localStorage.getItem('adminToken');
    if (!token) return;
    try {
      const res = await fetch('/api/admin/dashboard/olfactory-layers', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const d = await res.json();
        if (d) {
          setOlfEnabled(d.enabled !== false);
          if (d.kicker !== undefined) setOlfKicker(d.kicker);
          if (d.title !== undefined) setOlfTitle(d.title);
          setOlfCards(Array.isArray(d.cards) ? d.cards : []);
        }
      }
    } catch (e) {
      console.error('Error fetching olfactory layers:', e);
    }
  };

  const resetOlfForm = () => {
    setEditingOlfId(null);
    setOlfCardStep('');
    setOlfCardTitle('');
    setOlfCardDesc('');
    setOlfCardFeatured(false);
  };

  const handleStartEditOlfCard = (card) => {
    setEditingOlfId(card.id);
    setOlfCardStep(card.step || '');
    setOlfCardTitle(card.title || '');
    setOlfCardDesc(card.description || '');
    setOlfCardFeatured(Boolean(card.featured));
    setOlfMsg('');
  };

  const handleSaveOlfHeader = async (e) => {
    e.preventDefault();
    setSavingOlf(true);
    setOlfMsg('');
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch('/api/admin/dashboard/olfactory-layers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ enabled: olfEnabled, kicker: olfKicker, title: olfTitle })
      });
      const data = await res.json();
      if (res.ok) {
        setOlfMsg('✅ Section heading & visibility saved!');
        setTimeout(() => setOlfMsg(''), 4000);
      } else {
        setOlfMsg('❌ ' + (data.error || 'Failed to update section'));
      }
    } catch (err) {
      setOlfMsg('❌ Error: ' + err.message);
    } finally {
      setSavingOlf(false);
    }
  };

  const handleSaveOlfCard = async (e) => {
    e.preventDefault();
    if (!olfCardTitle.trim()) {
      setOlfMsg('❌ Please enter a card title.');
      return;
    }
    setSavingOlf(true);
    setOlfMsg('');
    try {
      const token = localStorage.getItem('adminToken');
      const url = editingOlfId
        ? `/api/admin/dashboard/olfactory-layers/cards/${editingOlfId}`
        : '/api/admin/dashboard/olfactory-layers/cards';
      const method = editingOlfId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          step: olfCardStep.trim() || 'NOTE LAYER',
          title: olfCardTitle.trim(),
          description: olfCardDesc.trim(),
          featured: olfCardFeatured
        })
      });
      const data = await res.json();
      if (res.ok) {
        setOlfCards(data.settings?.cards || []);
        setOlfMsg(editingOlfId ? '✅ Layer card updated!' : '✅ New layer card created!');
        resetOlfForm();
        setTimeout(() => setOlfMsg(''), 4000);
      } else {
        setOlfMsg('❌ ' + (data.error || 'Failed to save card'));
      }
    } catch (err) {
      setOlfMsg('❌ Error: ' + err.message);
    } finally {
      setSavingOlf(false);
    }
  };

  const handleDeleteOlfCard = async (id) => {
    if (!window.confirm('Delete this olfactory layer card?')) return;
    setOlfMsg('');
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch(`/api/admin/dashboard/olfactory-layers/cards/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setOlfCards(data.settings?.cards || []);
        if (editingOlfId === id) resetOlfForm();
        setOlfMsg('✅ Layer card deleted.');
        setTimeout(() => setOlfMsg(''), 4000);
      } else {
        setOlfMsg('❌ ' + (data.error || 'Failed to delete card'));
      }
    } catch (err) {
      setOlfMsg('❌ Error: ' + err.message);
    }
  };

  const fetchScentFinderSettings = async () => {
    const token = localStorage.getItem('adminToken');
    if (!token) return;
    try {
      const [sfRes, prodRes] = await Promise.all([
        fetch('/api/admin/dashboard/scent-finder', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/products')
      ]);
      let prods = [];
      if (prodRes.ok) {
        const pData = await prodRes.json();
        if (Array.isArray(pData)) {
          prods = pData;
          setAllStoreProducts(pData);
        }
      }
      if (sfRes.ok) {
        const d = await sfRes.json();
        if (d) {
          setSfEnabled(d.enabled !== false);
          if (d.kicker) setSfKicker(d.kicker);
          if (d.title) setSfTitle(d.title);
          if (d.subtitle) setSfSubtitle(d.subtitle);
          if (d.q1_label) setSfQ1Label(d.q1_label);
          if (d.q1_options?.[0]?.label) setSfQ1Opt1(d.q1_options[0].label);
          if (d.q1_options?.[1]?.label) setSfQ1Opt2(d.q1_options[1].label);
          if (d.q1_options?.[2]?.label) setSfQ1Opt3(d.q1_options[2].label);
          if (d.q2_label) setSfQ2Label(d.q2_label);
          if (d.q2_options?.[0]?.label) setSfQ2Opt1(d.q2_options[0].label);
          if (d.q2_options?.[1]?.label) setSfQ2Opt2(d.q2_options[1].label);
          if (d.q2_options?.[2]?.label) setSfQ2Opt3(d.q2_options[2].label);
          if (d.result_kicker) setSfResultKicker(d.result_kicker);
          const fallbackId = prods[0]?.id ? String(prods[0].id) : '';
          setSfDefaultProductId(d.default_product_id ? String(d.default_product_id) : fallbackId);
          setSfMoodProduct1(d.mood_products?.amber ? String(d.mood_products.amber) : (prods[0]?.id ? String(prods[0].id) : ''));
          setSfMoodProduct2(d.mood_products?.musk ? String(d.mood_products.musk) : (prods[1]?.id ? String(prods[1].id) : fallbackId));
          setSfMoodProduct3(d.mood_products?.floral ? String(d.mood_products.floral) : (prods[2]?.id ? String(prods[2].id) : fallbackId));
        }
      }
    } catch (e) {
      console.error('Error fetching scent finder settings:', e);
    }
  };

  const handleSaveScentFinder = async (e) => {
    e.preventDefault();
    setSavingSf(true);
    setSfSaveMsg('');
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch('/api/admin/dashboard/scent-finder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          enabled: sfEnabled,
          kicker: sfKicker.trim(),
          title: sfTitle.trim(),
          subtitle: sfSubtitle.trim(),
          q1_label: sfQ1Label.trim(),
          q1_options: [
            { id: 'men', label: sfQ1Opt1.trim() || 'Gentlemen' },
            { id: 'women', label: sfQ1Opt2.trim() || 'Ladies' },
            { id: 'unisex', label: sfQ1Opt3.trim() || 'Unisex' }
          ],
          q2_label: sfQ2Label.trim(),
          q2_options: [
            { id: 'amber', label: sfQ2Opt1.trim() || 'Warm Amber & Saffron' },
            { id: 'musk', label: sfQ2Opt2.trim() || 'Deep Musk & Leather' },
            { id: 'floral', label: sfQ2Opt3.trim() || 'Dewy Rose & Jasmine' }
          ],
          result_kicker: sfResultKicker.trim(),
          default_product_id: sfDefaultProductId,
          mood_products: {
            amber: sfMoodProduct1 || sfDefaultProductId,
            musk: sfMoodProduct2 || sfDefaultProductId,
            floral: sfMoodProduct3 || sfDefaultProductId
          }
        })
      });
      const data = await res.json();
      if (res.ok) {
        setSfSaveMsg('✅ "Find Your Signature Scent" section updated! Live on customer homepage.');
        setTimeout(() => setSfSaveMsg(''), 5000);
      } else {
        setSfSaveMsg('❌ ' + (data.error || 'Failed to save'));
      }
    } catch (err) {
      setSfSaveMsg('❌ Error: ' + err.message);
    } finally {
      setSavingSf(false);
    }
  };

  const heroFormRef = useRef(null);
  const heroFileInputRef = useRef(null);

  // Editorial Category Banners State (Homepage Dual/Multi Banner Cards — Admin Full CRUD)
  const [editorialBanners, setEditorialBanners] = useState([]);
  const [bannerMsg, setBannerMsg] = useState('');
  const [savingBanner, setSavingBanner] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState(null);
  const [bannerImageUrl, setBannerImageUrl] = useState('');
  const [bannerImageFile, setBannerImageFile] = useState(null);
  const [bannerKicker, setBannerKicker] = useState('');
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerLinkText, setBannerLinkText] = useState('Shop Collection →');
  const [bannerLink, setBannerLink] = useState('/products');
  const bannerFormRef = useRef(null);
  const bannerFileInputRef = useRef(null);

  const fetchEditorialBanners = async () => {
    const token = localStorage.getItem('adminToken');
    if (!token) return;
    try {
      const res = await fetch('/api/admin/dashboard/editorial-banners', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 401) {
        adminLogout();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setEditorialBanners(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Error fetching editorial banners:', e);
    }
  };

  const resetBannerForm = () => {
    setEditingBannerId(null);
    setBannerImageUrl('');
    setBannerImageFile(null);
    setBannerKicker('');
    setBannerTitle('');
    setBannerLinkText('Shop Collection →');
    setBannerLink('/products');
    if (bannerFileInputRef.current) bannerFileInputRef.current.value = '';
  };

  const handleStartEditBanner = (banner) => {
    setEditingBannerId(banner.id);
    setBannerImageUrl(banner.image_url || '');
    setBannerImageFile(null);
    setBannerKicker(banner.kicker || '');
    setBannerTitle(banner.title || '');
    setBannerLinkText(banner.link_text || 'Shop Collection →');
    setBannerLink(banner.link || '/products');
    setBannerMsg('');
    if (bannerFileInputRef.current) bannerFileInputRef.current.value = '';
    setTimeout(() => {
      bannerFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleSaveBanner = async (e) => {
    e.preventDefault();
    setBannerMsg('');
    if (!editingBannerId && !bannerImageFile && !bannerImageUrl.trim()) {
      setBannerMsg('❌ Please upload an image file or paste an image URL.');
      return;
    }
    if (!bannerTitle.trim()) {
      setBannerMsg('❌ Please enter a banner title.');
      return;
    }

    setSavingBanner(true);
    try {
      const token = localStorage.getItem('adminToken');
      const formData = new FormData();
      if (bannerImageFile) formData.append('image', bannerImageFile);
      if (bannerImageUrl.trim()) formData.append('image_url', bannerImageUrl.trim());
      formData.append('kicker', bannerKicker.trim());
      formData.append('title', bannerTitle.trim());
      formData.append('link_text', bannerLinkText.trim() || 'Shop Collection →');
      formData.append('link', bannerLink.trim() || '/products');

      const path = editingBannerId
        ? `/api/admin/dashboard/editorial-banners/${editingBannerId}`
        : '/api/admin/dashboard/editorial-banners';
      const url = bannerImageFile ? `${getUploadApiBase()}${path}` : path;
      const method = editingBannerId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      if (res.status === 401) {
        adminLogout();
        return;
      }
      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error(`Upload failed (HTTP ${res.status}). Please try a smaller image or try again.`);
      }
      if (res.ok) {
        setEditorialBanners(data.banners || []);
        setBannerMsg(editingBannerId ? '✅ Editorial banner updated! Live on homepage.' : '✅ New editorial banner added! Live on homepage.');
        resetBannerForm();
        setTimeout(() => setBannerMsg(''), 5000);
      } else {
        setBannerMsg('❌ ' + (data.error || 'Failed to save editorial banner'));
      }
    } catch (err) {
      setBannerMsg('❌ Error: ' + err.message);
    } finally {
      setSavingBanner(false);
    }
  };

  const handleDeleteBanner = async (id) => {
    if (!window.confirm('Delete this homepage editorial banner?')) return;
    setBannerMsg('');
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch(`/api/admin/dashboard/editorial-banners/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 401) {
        adminLogout();
        return;
      }
      const rawText = await res.text();
      const data = rawText ? JSON.parse(rawText) : {};
      if (res.ok) {
        setEditorialBanners(data.banners || []);
        if (editingBannerId === id) resetBannerForm();
        setBannerMsg('✅ Editorial banner deleted.');
        setTimeout(() => setBannerMsg(''), 4000);
      } else {
        setBannerMsg('❌ ' + (data.error || 'Failed to delete banner'));
      }
    } catch (err) {
      setBannerMsg('❌ Error: ' + err.message);
    }
  };

  const getUploadApiBase = () => {
    const isLocal =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    return isLocal ? '' : (import.meta.env.VITE_API_URL || 'https://lughmani-perfume.onrender.com');
  };

  const fetchHeroSlides = async () => {
    const token = localStorage.getItem('adminToken');
    if (!token) return;
    try {
      const res = await fetch('/api/admin/dashboard/hero-slides', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 401) {
        adminLogout();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setHeroSlides(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Error fetching hero slides:', e);
    }
  };

  const resetHeroForm = () => {
    setEditingSlideId(null);
    setSlideImageUrl('');
    setSlideImageFile(null);
    setSlideTitle('LUGHMANI PERFUME');
    setSlideSubtitle('');
    setSlideCtaText('Explore Collection');
    if (heroFileInputRef.current) heroFileInputRef.current.value = '';
  };

  const handleStartEditSlide = (slide) => {
    setEditingSlideId(slide.id);
    setSlideImageUrl(slide.image_url || '');
    setSlideImageFile(null);
    setSlideTitle(slide.title || 'LUGHMANI PERFUME');
    setSlideSubtitle(slide.subtitle || '');
    setSlideCtaText(slide.cta_text || 'Explore Collection');
    setHeroMsg('');
    if (heroFileInputRef.current) heroFileInputRef.current.value = '';
    setTimeout(() => {
      heroFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleSaveHeroSlide = async (e) => {
    e.preventDefault();
    setHeroMsg('');
    if (!editingSlideId && !slideImageFile && !slideImageUrl.trim()) {
      setHeroMsg('❌ Please upload an image file or paste an image URL.');
      return;
    }

    setSavingHero(true);
    try {
      const token = localStorage.getItem('adminToken');
      const formData = new FormData();
      if (slideImageFile) formData.append('image', slideImageFile);
      if (slideImageUrl.trim()) formData.append('image_url', slideImageUrl.trim());
      formData.append('title', slideTitle.trim() || 'LUGHMANI PERFUME');
      formData.append('subtitle', slideSubtitle.trim());
      formData.append('cta_text', slideCtaText.trim() || 'Explore Collection');

      const path = editingSlideId
        ? `/api/admin/dashboard/hero-slides/${editingSlideId}`
        : '/api/admin/dashboard/hero-slides';
      const url = slideImageFile ? `${getUploadApiBase()}${path}` : path;
      const method = editingSlideId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      if (res.status === 401) {
        adminLogout();
        return;
      }
      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error(`Upload failed (HTTP ${res.status}). Please try a smaller image or try again in a moment.`);
      }
      if (res.ok) {
        setHeroSlides(data.slides || []);
        setHeroMsg(editingSlideId ? '✅ Hero slide updated! Live on storefront.' : '✅ New hero slide added! Live on storefront.');
        resetHeroForm();
        setTimeout(() => setHeroMsg(''), 5000);
      } else {
        setHeroMsg('❌ ' + (data.error || 'Failed to save hero slide'));
      }
    } catch (err) {
      setHeroMsg('❌ Error: ' + err.message);
    } finally {
      setSavingHero(false);
    }
  };

  const handleDeleteHeroSlide = async (id) => {
    if (!window.confirm('Delete this hero section image?')) return;
    setHeroMsg('');
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch(`/api/admin/dashboard/hero-slides/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 401) {
        adminLogout();
        return;
      }
      const rawText = await res.text();
      const data = rawText ? JSON.parse(rawText) : {};
      if (res.ok) {
        setHeroSlides(data.slides || []);
        if (editingSlideId === id) resetHeroForm();
        setHeroMsg('✅ Hero slide deleted.');
        setTimeout(() => setHeroMsg(''), 4000);
      } else {
        setHeroMsg('❌ ' + (data.error || 'Failed to delete slide'));
      }
    } catch (err) {
      setHeroMsg('❌ Error: ' + err.message);
    }
  };

  useEffect(() => {
    if (admin) {
      setMyUsername(admin.email || '');
      setMyDisplayName(admin.name || '');
    }
  }, [admin]);

  const fetchAdminsList = async () => {
    const token = localStorage.getItem('adminToken');
    if (!token) return;
    try {
      const res = await fetch('/api/admin/auth/admins', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAdminsList(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Error fetching admins list:', e);
    }
  };

  useEffect(() => {
    // Health check
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => {
        if (data.status === 'ok') setHealthStatus('online');
        else setHealthStatus('degraded');
      })
      .catch(() => setHealthStatus('offline'));

    const token = localStorage.getItem('adminToken');
    if (token) {
      // Verify session is still valid; if expired, sign out cleanly so admin can re-login
      fetch('/api/admin/auth/me', { headers: { Authorization: `Bearer ${token}` } })
        .then((res) => {
          if (res.status === 401) {
            adminLogout();
          }
        })
        .catch(() => {});

      fetchAdminsList();
      fetchHeroSlides();
      fetchEditorialBanners();
      fetchHeroButtons();
      fetchScentFinderSettings();
      fetchOlfactoryLayers();

      // Fetch delivery settings
      fetch('/api/admin/dashboard/delivery-settings', {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then((res) => res.json())
        .then((data) => {
          if (data) {
            if (data.delivery_fee !== undefined) setDeliveryFee(data.delivery_fee);
            if (data.extra_item_delivery_fee !== undefined) setExtraItemDeliveryFee(data.extra_item_delivery_fee);
            if (data.free_delivery_threshold !== undefined) setFreeDeliveryThreshold(data.free_delivery_threshold);
            if (data.estimated_delivery_days) setEstimatedDeliveryDays(data.estimated_delivery_days);
            if (data.delivery_banner_text) setDeliveryBannerText(data.delivery_banner_text);
            if (data.discount_enabled !== undefined) setDiscountEnabled(data.discount_enabled === true || data.discount_enabled === 'true');
            if (data.discount_percentage !== undefined) setDiscountPercentage(data.discount_percentage);
            if (data.discount_code) setDiscountCode(data.discount_code);
            if (data.discount_title) setDiscountTitle(data.discount_title);
            if (data.discount_subtitle) setDiscountSubtitle(data.discount_subtitle);
          }
        })
        .catch((e) => console.error('Error fetching delivery settings:', e));
    }
  }, []);

  const handleSaveDeliverySettings = async (e) => {
    e.preventDefault();
    setSavingDelivery(true);
    setDeliverySaveMsg('');
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch('/api/admin/dashboard/delivery-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          delivery_fee: Number(deliveryFee),
          extra_item_delivery_fee: Number(extraItemDeliveryFee),
          free_delivery_threshold: Number(freeDeliveryThreshold),
          estimated_delivery_days: estimatedDeliveryDays,
          delivery_banner_text: deliveryBannerText,
          discount_enabled: discountEnabled,
          discount_percentage: Number(discountPercentage),
          discount_code: discountCode,
          discount_title: discountTitle,
          discount_subtitle: discountSubtitle
        })
      });

      const data = await res.json();
      if (res.ok) {
        setDeliverySaveMsg('✅ Store settings updated! Live across customer storefront.');
        setTimeout(() => setDeliverySaveMsg(''), 5000);
      } else {
        setDeliverySaveMsg('❌ Error: ' + (data.error || 'Failed to update'));
      }
    } catch (err) {
      setDeliverySaveMsg('❌ Error: ' + err.message);
    } finally {
      setSavingDelivery(false);
    }
  };

  const handleSaveStore = async (e) => {
    e.preventDefault();
    setSavingStore(true);
    setStoreSaveMsg('');
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch('/api/admin/dashboard/store-info', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ storeName, currency, contactEmail, phone })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save store info');
      setSaveSuccess(true);
      setStoreSaveMsg('✅ Store Information saved and live on customer storefront!');
      setTimeout(() => setSaveSuccess(false), 3500);
    } catch (err) {
      setStoreSaveMsg('❌ ' + err.message);
    } finally {
      setSavingStore(false);
    }
  };

  const handleUpdateMyCredentials = async (e) => {
    e.preventDefault();
    setCredSaveMsg('');

    if (myNewPassword && myNewPassword !== myConfirmPassword) {
      setCredSaveMsg('❌ New password and confirm password do not match.');
      return;
    }

    setSavingCreds(true);
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch('/api/admin/auth/credentials', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          username: myUsername,
          name: myDisplayName,
          newPassword: myNewPassword || undefined
        })
      });

      const data = await res.json();
      if (res.ok) {
        if (data.admin && data.token) {
          adminLogin(data.admin, data.token);
        }
        setMyNewPassword('');
        setMyConfirmPassword('');
        setCredSaveMsg('✅ Login credentials updated! You can now sign in with your new username & password.');
        fetchAdminsList();
        setTimeout(() => setCredSaveMsg(''), 6000);
      } else {
        setCredSaveMsg('❌ ' + (data.error || 'Failed to update credentials'));
      }
    } catch (err) {
      setCredSaveMsg('❌ Error: ' + err.message);
    } finally {
      setSavingCreds(false);
    }
  };

  const handleCreateNewAdmin = async (e) => {
    e.preventDefault();
    setCreateAdminMsg('');
    setCreatingAdmin(true);
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch('/api/admin/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          username: newAdminUsername,
          name: newAdminName || newAdminUsername,
          password: newAdminPassword
        })
      });

      const data = await res.json();
      if (res.ok) {
        setNewAdminUsername('');
        setNewAdminName('');
        setNewAdminPassword('');
        setCreateAdminMsg('✅ New admin account created! You can now log in with it.');
        fetchAdminsList();
        setTimeout(() => setCreateAdminMsg(''), 6000);
      } else {
        setCreateAdminMsg('❌ ' + (data.error || 'Failed to create admin'));
      }
    } catch (err) {
      setCreateAdminMsg('❌ Error: ' + err.message);
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleDeleteAdmin = async (id, username) => {
    if (!window.confirm(`Delete admin account "${username}"?`)) return;
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch(`/api/admin/auth/admins/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        fetchAdminsList();
      } else {
        alert(data.error || 'Failed to delete admin');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  const handleSendTestNotification = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setSendingTest(true);
    setTestResult(null);
    try {
      const token = localStorage.getItem('adminToken');
      const targetEmail = testCustomerEmail.trim() || admin?.email || 'admin@lughmani.com';
      const targetPhone = testCustomerPhone.trim() || '+923001234567';
      const targetName = testCustomerName.trim() || 'Valued Customer';

      const res = await fetch('/api/admin/dashboard/test-notification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          testEmail: targetEmail,
          testPhone: targetPhone,
          testName: targetName
        })
      });

      const data = await res.json();
      if (res.ok) {
        setTestResult({
          ...data.result,
          sentToEmail: data.recipientEmail || targetEmail,
          sentToPhone: data.recipientPhone || targetPhone,
          sentToName: data.recipientName || targetName
        });
      } else {
        alert('Test failed: ' + data.error);
      }
    } catch (e) {
      alert('Error sending test notification: ' + e.message);
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <AdminLayout title="Settings">
      <div className="admin-page-header" style={{ marginBottom: '1rem' }}>
        <div>
          <h2 className="admin-page-title">Store &amp; System Settings</h2>
          <p className="admin-page-desc">Select a section from the sidebar or tabs below to manage your store cleanly.</p>
        </div>
      </div>

      {/* Quick Section Tabs */}
      <div className="admin-settings-tabs">
        {SETTINGS_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`admin-settings-tab-btn ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {saveSuccess && (
        <div className="admin-alert admin-alert-success">
          Store settings updated successfully!
        </div>
      )}

      {/* ─── TAB 1: HERO SLIDES & HERO BUTTONS ─── */}
      {activeTab === 'hero' && (
      <>
      {/* ─── HERO SECTION SLIDER MANAGER (Add / Update / Delete Hero Images) ─── */}
      <div className="admin-card" style={{ marginBottom: '1.5rem', border: '1.5px solid var(--admin-gold)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '0.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', color: 'var(--admin-gold)', margin: 0 }}>
              🖼️ Hero Section Images (Auto-Changes Every 5 Seconds)
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--admin-text-muted)', marginTop: '4px' }}>
              Add, update/replace, or delete the hero banner slides shown on the customer homepage ({heroSlides.length} active slides).
            </p>
          </div>
          <span className="admin-badge admin-badge-delivered">AUTO-SLIDE: 5 SEC</span>
        </div>

        {heroMsg && (
          <div className={`admin-alert ${heroMsg.startsWith('✅') ? 'admin-alert-success' : 'admin-alert-danger'}`} style={{ marginBottom: '1rem' }}>
            {heroMsg}
          </div>
        )}

        {/* Current Hero Slides Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          {heroSlides.map((slide, idx) => (
            <div
              key={slide.id}
              style={{
                background: 'var(--admin-surface-2)',
                border: editingSlideId === slide.id ? '1.5px solid var(--admin-gold)' : '1px solid var(--admin-border)',
                borderRadius: '8px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              <div style={{ position: 'relative', height: '125px', background: '#111' }}>
                <img
                  src={slide.image_url}
                  alt={slide.title || `Slide ${idx + 1}`}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <span style={{
                  position: 'absolute',
                  top: '8px',
                  left: '8px',
                  background: 'rgba(0,0,0,0.75)',
                  color: 'var(--admin-gold)',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '4px'
                }}>
                  SLIDE {idx + 1}
                </span>
              </div>
              <div style={{ padding: '10px 12px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--admin-text-main)' }}>
                    {slide.title || 'LUGHMANI PERFUME'}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--admin-text-muted)', marginTop: '2px' }}>
                    {slide.subtitle || 'No subtitle'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => handleStartEditSlide(slide)}
                    className="admin-btn admin-btn-secondary"
                    style={{ flex: 1, justifyContent: 'center', padding: '6px 8px', fontSize: '0.75rem' }}
                  >
                    ✏️ Update
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteHeroSlide(slide.id)}
                    style={{
                      flex: 1,
                      background: 'rgba(255, 107, 107, 0.14)',
                      color: '#FF6B6B',
                      border: '1px solid rgba(255, 107, 107, 0.35)',
                      borderRadius: '6px',
                      padding: '6px 8px',
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      fontWeight: 600
                    }}
                  >
                    🗑️ Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Add / Update Hero Slide Form */}
        <form ref={heroFormRef} onSubmit={handleSaveHeroSlide} style={{ borderTop: '1px solid var(--admin-border)', paddingTop: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--admin-gold)' }}>
              {editingSlideId ? '✏️ Update Selected Hero Slide' : '➕ Add New Hero Section Image'}
            </div>
            {editingSlideId && (
              <button type="button" onClick={resetHeroForm} className="admin-btn admin-btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                Cancel Edit
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Upload Image File</label>
              <input
                ref={heroFileInputRef}
                type="file"
                accept="image/*"
                className="admin-input"
                onChange={(e) => setSlideImageFile(e.target.files?.[0] || null)}
                style={{ padding: '8px' }}
              />
            </div>

            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Or Paste Image URL</label>
              <input
                type="text"
                className="admin-input"
                placeholder="https://... or /hero-perfume.jpg"
                value={slideImageUrl}
                onChange={(e) => setSlideImageUrl(e.target.value)}
              />
            </div>

            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Slide Heading</label>
              <input
                type="text"
                className="admin-input"
                placeholder="LUGHMANI PERFUME"
                value={slideTitle}
                onChange={(e) => setSlideTitle(e.target.value)}
              />
            </div>

            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Slide Caption / Subtitle</label>
              <input
                type="text"
                className="admin-input"
                placeholder="e.g. Warm Amber, Saffron & Noble Oud"
                value={slideSubtitle}
                onChange={(e) => setSlideSubtitle(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            className="admin-btn admin-btn-primary"
            style={{ marginTop: '1rem', padding: '10px 24px' }}
            disabled={savingHero}
          >
            {savingHero ? 'Saving...' : editingSlideId ? 'Save Slide Changes' : '+ Add Hero Slide'}
          </button>
        </form>
      </div>

      {/* ─── HERO SECTION BUTTONS MANAGER (Create / Update / Delete) ─── */}
      <div className="admin-card" style={{ marginBottom: '1.5rem', border: '1px solid var(--admin-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '0.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', color: 'var(--admin-gold)', margin: 0 }}>
              🔘 Hero Section Buttons (Create / Update / Delete)
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--admin-text-muted)', marginTop: '4px' }}>
              Manage the call-to-action buttons displayed on the homepage hero banner ({heroButtons.length} active buttons).
            </p>
          </div>
          <span className="admin-badge admin-badge-delivered">LIVE ON HERO</span>
        </div>

        {heroBtnMsg && (
          <div className={`admin-alert ${heroBtnMsg.startsWith('✅') ? 'admin-alert-success' : 'admin-alert-danger'}`} style={{ marginBottom: '1rem' }}>
            {heroBtnMsg}
          </div>
        )}

        {/* Active Hero Buttons Preview List */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '0.85rem', marginBottom: '1.25rem' }}>
          {heroButtons.map((btn) => (
            <div
              key={btn.id}
              style={{
                background: 'var(--admin-surface-2)',
                border: editingHeroBtnId === btn.id ? '1.5px solid var(--admin-gold)' : '1px solid var(--admin-border)',
                borderRadius: '8px',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '10px'
              }}
            >
              <div>
                <div style={{
                  display: 'inline-block',
                  padding: '8px 18px',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  letterSpacing: '0.16em',
                  textTransform: 'uppercase',
                  background: btn.style === 'glass' ? 'rgba(255,255,255,0.08)' : '#FFFFFF',
                  color: btn.style === 'glass' ? '#FFFFFF' : '#111111',
                  border: btn.style === 'glass' ? '1px solid rgba(255,255,255,0.55)' : '1px solid #FFFFFF',
                  marginBottom: '8px'
                }}>
                  {btn.label}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--admin-text-muted)' }}>
                  Link: <strong style={{ color: 'var(--admin-text-main)' }}>{btn.link}</strong> • Style: {btn.style === 'glass' ? 'Frosted Glass' : 'Solid White'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => handleStartEditHeroBtn(btn)}
                  className="admin-btn admin-btn-secondary"
                  style={{ flex: 1, justifyContent: 'center', padding: '6px 8px', fontSize: '0.75rem' }}
                >
                  ✏️ Update
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteHeroBtn(btn.id)}
                  style={{
                    flex: 1,
                    background: 'rgba(255, 107, 107, 0.14)',
                    color: '#FF6B6B',
                    border: '1px solid rgba(255, 107, 107, 0.35)',
                    borderRadius: '6px',
                    padding: '6px 8px',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    fontWeight: 600
                  }}
                >
                  🗑️ Delete
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Create / Update Hero Button Form */}
        <form onSubmit={handleSaveHeroBtn} style={{ borderTop: '1px solid var(--admin-border)', paddingTop: '1.15rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--admin-gold)' }}>
              {editingHeroBtnId ? '✏️ Update Selected Hero Button' : '➕ Create New Hero Button'}
            </div>
            {editingHeroBtnId && (
              <button type="button" onClick={resetHeroBtnForm} className="admin-btn admin-btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                Cancel Edit
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', alignItems: 'end' }}>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Button Text *</label>
              <input
                type="text"
                className="admin-input"
                placeholder="e.g. Shop Now"
                value={heroBtnLabel}
                onChange={(e) => setHeroBtnLabel(e.target.value)}
                required
              />
            </div>

            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Destination Link / Page</label>
              <input
                type="text"
                className="admin-input"
                placeholder="/products, /about, /contact, or https://..."
                value={heroBtnLink}
                onChange={(e) => setHeroBtnLink(e.target.value)}
              />
            </div>

            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Button Style</label>
              <select
                className="admin-input"
                value={heroBtnStyle}
                onChange={(e) => setHeroBtnStyle(e.target.value)}
              >
                <option value="solid">Solid White (Primary)</option>
                <option value="glass">Frosted Glass Outline (Secondary)</option>
              </select>
            </div>

            <button type="submit" className="admin-btn admin-btn-primary" style={{ padding: '11px 20px', justifyContent: 'center' }} disabled={savingHeroBtn}>
              {savingHeroBtn ? 'Saving...' : editingHeroBtnId ? 'Save Button' : '+ Create Button'}
            </button>
          </div>
        </form>
      </div>
      </>
      )}

      {/* ─── TAB 1.5: EDITORIAL CATEGORY BANNERS MANAGER (Add / Update / Delete) ─── */}
      {activeTab === 'banners' && (
      <div className="admin-card" style={{ marginBottom: '1.5rem', border: '1.5px solid var(--admin-gold)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '0.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', color: 'var(--admin-gold)', margin: 0 }}>
              ✨ Editorial Category Banners (Gentlemen’s Reserve &amp; Botanical Elegance)
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--admin-text-muted)', marginTop: '4px' }}>
              Add, update, replace images, change links, or delete the editorial collection banners shown below the homepage hero ({editorialBanners.length} active {editorialBanners.length === 1 ? 'banner' : 'banners'}).
            </p>
          </div>
          <span className="admin-badge admin-badge-delivered">LIVE ON HOMEPAGE</span>
        </div>

        {bannerMsg && (
          <div className={`admin-alert ${bannerMsg.startsWith('✅') ? 'admin-alert-success' : 'admin-alert-danger'}`} style={{ marginBottom: '1rem' }}>
            {bannerMsg}
          </div>
        )}

        {/* Active Editorial Banners Grid */}
        {editorialBanners.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--admin-text-muted)', border: '1px dashed var(--admin-border)', borderRadius: '8px', marginBottom: '1.5rem' }}>
            No editorial banners configured. This section is currently hidden on the homepage — add one below to display it.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            {editorialBanners.map((banner, idx) => (
              <div
                key={banner.id}
                style={{
                  background: 'var(--admin-surface-2)',
                  border: editingBannerId === banner.id ? '1.5px solid var(--admin-gold)' : '1px solid var(--admin-border)',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column'
                }}
              >
                <div style={{ position: 'relative', height: '150px', background: '#111' }}>
                  <img
                    src={banner.image_url}
                    alt={banner.title || `Banner ${idx + 1}`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <span style={{
                    position: 'absolute',
                    top: '8px',
                    left: '8px',
                    background: 'rgba(0,0,0,0.78)',
                    color: 'var(--admin-gold)',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '4px'
                  }}>
                    BANNER {idx + 1}
                  </span>
                </div>
                <div style={{ padding: '12px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px' }}>
                  <div>
                    <div style={{ fontSize: '0.68rem', letterSpacing: '0.14em', color: 'var(--admin-gold)', fontWeight: 600, textTransform: 'uppercase' }}>
                      {banner.kicker || 'NO KICKER'}
                    </div>
                    <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--admin-text-main)', marginTop: '2px' }}>
                      {banner.title}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginTop: '4px' }}>
                      CTA: <strong>{banner.link_text || 'Shop Collection →'}</strong> &bull; Link: <code>{banner.link || '/products'}</code>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => handleStartEditBanner(banner)}
                      className="admin-btn admin-btn-secondary"
                      style={{ flex: 1, justifyContent: 'center', padding: '7px 10px', fontSize: '0.76rem' }}
                    >
                      ✏️ Update
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBanner(banner.id)}
                      style={{
                        flex: 1,
                        background: 'rgba(255, 107, 107, 0.14)',
                        color: '#FF6B6B',
                        border: '1px solid rgba(255, 107, 107, 0.35)',
                        borderRadius: '6px',
                        padding: '7px 10px',
                        fontSize: '0.76rem',
                        cursor: 'pointer',
                        fontWeight: 600
                      }}
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add / Update Editorial Banner Form */}
        <form ref={bannerFormRef} onSubmit={handleSaveBanner} style={{ borderTop: '1px solid var(--admin-border)', paddingTop: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--admin-gold)' }}>
              {editingBannerId ? '✏️ Update Selected Editorial Banner' : '➕ Add New Editorial Banner'}
            </div>
            {editingBannerId && (
              <button type="button" onClick={resetBannerForm} className="admin-btn admin-btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                Cancel Edit
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Upload Banner Image</label>
              <input
                ref={bannerFileInputRef}
                type="file"
                accept="image/*"
                className="admin-input"
                onChange={(e) => setBannerImageFile(e.target.files?.[0] || null)}
                style={{ padding: '8px' }}
              />
            </div>

            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Or Paste Image URL</label>
              <input
                type="text"
                className="admin-input"
                placeholder="https://... or /uploads/..."
                value={bannerImageUrl}
                onChange={(e) => setBannerImageUrl(e.target.value)}
              />
            </div>

            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Top Kicker / Notes Label</label>
              <input
                type="text"
                className="admin-input"
                placeholder="e.g. WOODY • AMBER • OUD"
                value={bannerKicker}
                onChange={(e) => setBannerKicker(e.target.value)}
              />
            </div>

            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Banner Title *</label>
              <input
                type="text"
                className="admin-input"
                placeholder="e.g. Gentlemen’s Reserve"
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                required
              />
            </div>

            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Action Link Text</label>
              <input
                type="text"
                className="admin-input"
                placeholder="Shop Collection →"
                value={bannerLinkText}
                onChange={(e) => setBannerLinkText(e.target.value)}
              />
            </div>

            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Destination Link</label>
              <input
                type="text"
                className="admin-input"
                placeholder="/products?category=1 or /products"
                value={bannerLink}
                onChange={(e) => setBannerLink(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            className="admin-btn admin-btn-primary"
            style={{ marginTop: '1rem', padding: '10px 24px' }}
            disabled={savingBanner}
          >
            {savingBanner ? 'Saving...' : editingBannerId ? 'Save Banner Changes' : '+ Add Editorial Banner'}
          </button>
        </form>
      </div>
      )}

      {/* ─── TAB 2: SIGNATURE SCENT FINDER SECTION MANAGER ─── */}
      {activeTab === 'scent-finder' && (
      <div className="admin-card" style={{ marginBottom: '1.5rem', border: '1px solid var(--admin-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '0.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', color: 'var(--admin-gold)', margin: 0 }}>
              ✨ "Find Your Signature Scent" Section Manager
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--admin-text-muted)', marginTop: '4px' }}>
              Customize the headings, quiz options, default curated perfume, or hide/show this section on the customer homepage.
            </p>
          </div>
          <span className={`admin-badge admin-badge-${sfEnabled ? 'delivered' : 'pending'}`}>
            {sfEnabled ? 'VISIBLE ON HOMEPAGE' : 'HIDDEN'}
          </span>
        </div>

        {sfSaveMsg && (
          <div className={`admin-alert ${sfSaveMsg.startsWith('✅') ? 'admin-alert-success' : 'admin-alert-danger'}`} style={{ marginBottom: '1rem' }}>
            {sfSaveMsg}
          </div>
        )}

        <form onSubmit={handleSaveScentFinder}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1.25rem', padding: '10px 14px', background: 'var(--admin-surface-2)', borderRadius: '8px' }}>
            <input
              type="checkbox"
              id="sf-enabled-toggle"
              checked={sfEnabled}
              onChange={(e) => setSfEnabled(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: 'var(--admin-gold)', cursor: 'pointer' }}
            />
            <label htmlFor="sf-enabled-toggle" style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--admin-text-main)', cursor: 'pointer' }}>
              Show "Find Your Signature Scent" Section on Customer Homepage
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem', marginBottom: '1rem' }}>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Top Eyebrow Text</label>
              <input type="text" className="admin-input" value={sfKicker} onChange={(e) => setSfKicker(e.target.value)} />
            </div>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Section Heading</label>
              <input type="text" className="admin-input" value={sfTitle} onChange={(e) => setSfTitle(e.target.value)} />
            </div>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Result Badge Text</label>
              <input type="text" className="admin-input" value={sfResultKicker} onChange={(e) => setSfResultKicker(e.target.value)} />
            </div>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Select Curated Perfume</label>
              <select
                className="admin-input"
                value={sfDefaultProductId}
                onChange={(e) => setSfDefaultProductId(e.target.value)}
                required
              >
                {allStoreProducts.length === 0 ? (
                  <option value="">Loading perfumes...</option>
                ) : (
                  allStoreProducts.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.name} — PKR {Number(p.price).toLocaleString()}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="admin-form-group" style={{ marginBottom: '1rem' }}>
            <label className="admin-label">Section Subtitle</label>
            <input type="text" className="admin-input" value={sfSubtitle} onChange={(e) => setSfSubtitle(e.target.value)} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
            <div style={{ padding: '12px', background: 'var(--admin-surface-2)', borderRadius: '8px' }}>
              <div className="admin-form-group" style={{ marginBottom: '0.6rem' }}>
                <label className="admin-label">Question 1 Label</label>
                <input type="text" className="admin-input" value={sfQ1Label} onChange={(e) => setSfQ1Label(e.target.value)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                <input type="text" className="admin-input" value={sfQ1Opt1} onChange={(e) => setSfQ1Opt1(e.target.value)} placeholder="Option 1" />
                <input type="text" className="admin-input" value={sfQ1Opt2} onChange={(e) => setSfQ1Opt2(e.target.value)} placeholder="Option 2" />
                <input type="text" className="admin-input" value={sfQ1Opt3} onChange={(e) => setSfQ1Opt3(e.target.value)} placeholder="Option 3" />
              </div>
            </div>

            <div style={{ padding: '12px', background: 'var(--admin-surface-2)', borderRadius: '8px' }}>
              <div className="admin-form-group" style={{ marginBottom: '0.6rem' }}>
                <label className="admin-label">Question 2 Label &amp; Perfume Assigned to Each Mood</label>
                <input type="text" className="admin-input" value={sfQ2Label} onChange={(e) => setSfQ2Label(e.target.value)} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {[
                  { opt: sfQ2Opt1, setOpt: setSfQ2Opt1, prod: sfMoodProduct1, setProd: setSfMoodProduct1, ph: 'Mood 1' },
                  { opt: sfQ2Opt2, setOpt: setSfQ2Opt2, prod: sfMoodProduct2, setProd: setSfMoodProduct2, ph: 'Mood 2' },
                  { opt: sfQ2Opt3, setOpt: setSfQ2Opt3, prod: sfMoodProduct3, setProd: setSfMoodProduct3, ph: 'Mood 3' }
                ].map((row, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                    <input type="text" className="admin-input" value={row.opt} onChange={(e) => row.setOpt(e.target.value)} placeholder={row.ph} />
                    <select className="admin-input" value={row.prod} onChange={(e) => row.setProd(e.target.value)}>
                      {allStoreProducts.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button type="submit" className="admin-btn admin-btn-primary" style={{ padding: '10px 24px' }} disabled={savingSf}>
            {savingSf ? 'Saving...' : 'Save Scent Finder Section'}
          </button>
        </form>
      </div>
      )}

      {/* ─── TAB 3: OLFACTORY ARCHITECTURE LAYERS MANAGER ─── */}
      {activeTab === 'olfactory' && (
      <div className="admin-card" style={{ marginBottom: '1.5rem', border: '1px solid var(--admin-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '0.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', color: 'var(--admin-gold)', margin: 0 }}>
              🌿 "The Olfactory Architecture" Layers Manager
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--admin-text-muted)', marginTop: '4px' }}>
              Create, update, delete, or hide the fragrance note layer cards shown on the homepage ({olfCards.length} active cards).
            </p>
          </div>
          <span className={`admin-badge admin-badge-${olfEnabled ? 'delivered' : 'pending'}`}>
            {olfEnabled ? 'VISIBLE ON HOMEPAGE' : 'HIDDEN'}
          </span>
        </div>

        {olfMsg && (
          <div className={`admin-alert ${olfMsg.startsWith('✅') ? 'admin-alert-success' : 'admin-alert-danger'}`} style={{ marginBottom: '1rem' }}>
            {olfMsg}
          </div>
        )}

        {/* Section Header & Show/Hide Toggle */}
        <form onSubmit={handleSaveOlfHeader} style={{ marginBottom: '1.5rem', paddingBottom: '1.25rem', borderBottom: '1px solid var(--admin-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1rem', padding: '10px 14px', background: 'var(--admin-surface-2)', borderRadius: '8px' }}>
            <input
              type="checkbox"
              id="olf-enabled-toggle"
              checked={olfEnabled}
              onChange={(e) => setOlfEnabled(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: 'var(--admin-gold)', cursor: 'pointer' }}
            />
            <label htmlFor="olf-enabled-toggle" style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--admin-text-main)', cursor: 'pointer' }}>
              Show "The Olfactory Architecture" Section on Customer Homepage
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem', alignItems: 'end' }}>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Section Eyebrow</label>
              <input type="text" className="admin-input" value={olfKicker} onChange={(e) => setOlfKicker(e.target.value)} />
            </div>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Section Heading</label>
              <input type="text" className="admin-input" value={olfTitle} onChange={(e) => setOlfTitle(e.target.value)} />
            </div>
            <button type="submit" className="admin-btn admin-btn-secondary" style={{ padding: '11px 18px', justifyContent: 'center' }} disabled={savingOlf}>
              Save Section Header
            </button>
          </div>
        </form>

        {/* Existing Cards Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          {olfCards.map((card) => (
            <div
              key={card.id}
              style={{
                background: 'var(--admin-surface-2)',
                border: editingOlfId === card.id ? '1.5px solid var(--admin-gold)' : '1px solid var(--admin-border)',
                borderRadius: '8px',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '10px'
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <span style={{ fontSize: '0.68rem', color: 'var(--admin-gold)', fontWeight: 700, letterSpacing: '0.8px' }}>
                    {card.step}
                  </span>
                  {card.featured && (
                    <span className="admin-badge admin-badge-primary" style={{ fontSize: '0.62rem' }}>HIGHLIGHTED</span>
                  )}
                </div>
                <div style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--admin-text-main)', marginBottom: '6px' }}>
                  {card.title}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)', lineHeight: '1.5' }}>
                  {card.description}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => handleStartEditOlfCard(card)}
                  className="admin-btn admin-btn-secondary"
                  style={{ flex: 1, justifyContent: 'center', padding: '6px 8px', fontSize: '0.75rem' }}
                >
                  ✏️ Update
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteOlfCard(card.id)}
                  style={{
                    flex: 1,
                    background: 'rgba(255, 107, 107, 0.14)',
                    color: '#FF6B6B',
                    border: '1px solid rgba(255, 107, 107, 0.35)',
                    borderRadius: '6px',
                    padding: '6px 8px',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    fontWeight: 600
                  }}
                >
                  🗑️ Delete
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Create / Update Layer Card Form */}
        <form onSubmit={handleSaveOlfCard} style={{ borderTop: '1px solid var(--admin-border)', paddingTop: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--admin-gold)' }}>
              {editingOlfId ? '✏️ Update Selected Layer Card' : '➕ Create New Olfactory Layer Card'}
            </div>
            {editingOlfId && (
              <button type="button" onClick={resetOlfForm} className="admin-btn admin-btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                Cancel Edit
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem', marginBottom: '0.85rem' }}>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Layer Label (e.g. TOP NOTES • 0–30 MIN)</label>
              <input
                type="text"
                className="admin-input"
                placeholder="TOP NOTES • 0–30 MIN"
                value={olfCardStep}
                onChange={(e) => setOlfCardStep(e.target.value)}
              />
            </div>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Card Title *</label>
              <input
                type="text"
                className="admin-input"
                placeholder="e.g. Calabrian Bergamot & Saffron"
                value={olfCardTitle}
                onChange={(e) => setOlfCardTitle(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="admin-form-group" style={{ marginBottom: '0.85rem' }}>
            <label className="admin-label">Description</label>
            <textarea
              className="admin-input"
              rows="2"
              placeholder="Describe the scent notes and longevity..."
              value={olfCardDesc}
              onChange={(e) => setOlfCardDesc(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--admin-text-main)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={olfCardFeatured}
                onChange={(e) => setOlfCardFeatured(e.target.checked)}
                style={{ width: '16px', height: '16px', accentColor: 'var(--admin-gold)' }}
              />
              Highlight this card (warm sand background)
            </label>

            <button type="submit" className="admin-btn admin-btn-primary" style={{ padding: '10px 24px' }} disabled={savingOlf}>
              {savingOlf ? 'Saving...' : editingOlfId ? 'Save Card Changes' : '+ Create Layer Card'}
            </button>
          </div>
        </form>
      </div>
      )}

      {/* ─── TAB 4: DELIVERY PRICING & DISCOUNTS ─── */}
      {activeTab === 'delivery' && (
      <div className="admin-settings-full-wrap">
        {/* Nationwide Delivery & Shipping Options */}
        <div className="admin-card" style={{ border: '1.5px solid var(--admin-gold)', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <h3 style={{ fontSize: '1.2rem', color: 'var(--admin-gold)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              🚚 Delivery Pricing & Options
            </h3>
            <span className="admin-badge admin-badge-delivered">
              LIVE ON STOREFRONT
            </span>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--admin-text-muted)', marginBottom: '1.25rem', lineHeight: '1.5' }}>
            Configure per-perfume delivery pricing. Customers pay the base fee for the 1st perfume, plus the extra fee for each additional perfume bottle.
          </p>

          {deliverySaveMsg && (
            <div className={`admin-alert ${deliverySaveMsg.startsWith('✅') ? 'admin-alert-success' : 'admin-alert-danger'}`} style={{ marginBottom: '1rem' }}>
              {deliverySaveMsg}
            </div>
          )}

          <form onSubmit={handleSaveDeliverySettings} className="admin-settings-2col">
            <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="admin-form-group">
                <label className="admin-label">
                  1st Perfume Delivery Price (PKR)
                  <span style={{ color: 'var(--admin-gold)', marginLeft: '4px' }}>*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    className="admin-input"
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(e.target.value)}
                    required
                    style={{ fontWeight: 600, fontSize: '1.05rem', color: 'var(--admin-gold)' }}
                  />
                  <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', fontSize: '0.85rem', color: 'var(--admin-text-muted)' }}>
                    PKR
                  </span>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>
                  {Number(deliveryFee) === 0 ? '🎉 Free for 1st perfume' : `1 perfume = PKR ${Number(deliveryFee).toLocaleString()}`}
                </span>
              </div>

              <div className="admin-form-group">
                <label className="admin-label">
                  Each Extra Perfume (+PKR)
                  <span style={{ color: 'var(--admin-gold)', marginLeft: '4px' }}>*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    className="admin-input"
                    value={extraItemDeliveryFee}
                    onChange={(e) => setExtraItemDeliveryFee(e.target.value)}
                    required
                    style={{ fontWeight: 600, fontSize: '1.05rem', color: 'var(--admin-gold)' }}
                  />
                  <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', fontSize: '0.85rem', color: 'var(--admin-text-muted)' }}>
                    PKR
                  </span>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>
                  2 perfumes = PKR {(Number(deliveryFee) + Number(extraItemDeliveryFee)).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="admin-form-group">
              <label className="admin-label">
                Free Delivery Over (PKR) — Optional (Set 0 to disable)
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="number"
                  min="0"
                  step="100"
                  className="admin-input"
                  value={freeDeliveryThreshold}
                  onChange={(e) => setFreeDeliveryThreshold(e.target.value)}
                  placeholder="0 (Disabled)"
                />
                <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', fontSize: '0.85rem', color: 'var(--admin-text-muted)' }}>
                  PKR
                </span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>
                {Number(freeDeliveryThreshold) > 0 ? `Free when order ≥ PKR ${Number(freeDeliveryThreshold).toLocaleString()}` : 'Disabled — per-perfume delivery pricing always applies'}
              </span>
            </div>

            <div className="admin-form-group">
              <label className="admin-label">Estimated Delivery Timeframe</label>
              <input
                type="text"
                className="admin-input"
                placeholder="e.g. 2-4 Business Days"
                value={estimatedDeliveryDays}
                onChange={(e) => setEstimatedDeliveryDays(e.target.value)}
              />
            </div>

            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Storefront Delivery Tagline / Announcement</label>
              <input
                type="text"
                className="admin-input"
                placeholder="e.g. Cash on Delivery (COD) Nationwide Across Pakistan"
                value={deliveryBannerText}
                onChange={(e) => setDeliveryBannerText(e.target.value)}
              />
            </div>
            </div>

            {/* Right Column: Promo Discount & Live Preview */}
            <div>
            <div style={{ padding: '16px', background: 'var(--admin-surface-2)', border: '1px solid var(--admin-border)', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <h4 style={{ fontSize: '1.05rem', color: 'var(--admin-gold)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  🎁 Storefront Discount & Coupon Banner
                </h4>
                <span className={`admin-badge admin-badge-${discountEnabled ? 'delivered' : 'pending'}`}>
                  {discountEnabled ? 'VISIBLE TO CUSTOMERS' : 'HIDDEN FROM CUSTOMERS'}
                </span>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--admin-text-muted)', marginBottom: '1rem', lineHeight: '1.4' }}>
                Control whether the discount coupon section appears on the customer homepage. When turned OFF, it is completely hidden from customers.
              </p>

              <div style={{
                background: 'var(--admin-surface-2)',
                border: '1px solid var(--admin-border)',
                borderRadius: '8px',
                padding: '12px 16px',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                cursor: 'pointer'
              }} onClick={() => setDiscountEnabled(!discountEnabled)}>
                <input
                  type="checkbox"
                  id="discountEnabled"
                  checked={discountEnabled}
                  onChange={(e) => setDiscountEnabled(e.target.checked)}
                  style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: 'var(--admin-gold)' }}
                />
                <label htmlFor="discountEnabled" style={{ cursor: 'pointer', fontSize: '0.9rem', color: 'var(--admin-text-main)', fontWeight: 600 }}>
                  {discountEnabled ? '✓ Show Discount Box on Customer Homepage' : '✕ Hide Discount Box from Customer Homepage'}
                </label>
              </div>

              {discountEnabled && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                  <div className="admin-form-group">
                    <label className="admin-label">Discount Percentage (%)</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      className="admin-input"
                      value={discountPercentage}
                      onChange={(e) => setDiscountPercentage(e.target.value)}
                    />
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-label">Coupon Code</label>
                    <input
                      type="text"
                      className="admin-input"
                      value={discountCode}
                      onChange={(e) => setDiscountCode(e.target.value)}
                      placeholder="e.g. LUGHMANI10"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Live Customer Preview Pill */}
            <div style={{
              background: 'rgba(200, 164, 86, 0.08)',
              border: '1px dashed var(--admin-gold)',
              borderRadius: '8px',
              padding: '12px 14px',
              marginBottom: '1.25rem',
              fontSize: '0.85rem'
            }}>
              <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--admin-gold)', fontWeight: 700, letterSpacing: '0.5px', marginBottom: '4px' }}>
                👁️ Customer Storefront Live Display Preview:
              </div>
              <div style={{ color: 'var(--admin-text-main)', fontWeight: 500 }}>
                🚚 1 Perfume: <strong style={{ color: 'var(--admin-gold)' }}>PKR {Number(deliveryFee).toLocaleString()}</strong>
                {' • '}2 Perfumes: <strong style={{ color: 'var(--admin-gold)' }}>PKR {(Number(deliveryFee) + Number(extraItemDeliveryFee)).toLocaleString()}</strong>
                {' • '}3 Perfumes: <strong style={{ color: 'var(--admin-gold)' }}>PKR {(Number(deliveryFee) + Number(extraItemDeliveryFee) * 2).toLocaleString()}</strong>
                {Number(freeDeliveryThreshold) > 0 && ` (Free over PKR ${Number(freeDeliveryThreshold).toLocaleString()})`}
                {' • '}{estimatedDeliveryDays}
              </div>
            </div>

            <button
              type="submit"
              className="admin-btn admin-btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '12px' }}
              disabled={savingDelivery}
            >
              {savingDelivery ? 'Saving Delivery Settings...' : 'Save Delivery & Discount Settings'}
            </button>
            </div>
          </form>
        </div>
      </div>
      )}

      {/* ─── TAB 5: STORE INFO, NOTIFICATIONS & SYSTEM STATUS ─── */}
      {activeTab === 'product-details' && (
      <div className="admin-settings-2col">
        {/* LEFT: Global Shipping & Returns Policy */}
        <div className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '8px', flexWrap: 'wrap' }}>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--admin-gold)', margin: 0 }}>
              Shipping &amp; Returns Policy (All Perfumes)
            </h3>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="admin-btn admin-btn-ghost admin-btn-sm"
                onClick={() => setGlobalPolicyText(defaultPolicyTemplate)}
              >
                Use Default
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-ghost admin-btn-sm"
                style={{ color: '#B91C1C' }}
                disabled={savingGlobalPolicy}
                onClick={() => handleSaveGlobalPolicy('')}
              >
                Delete / Hide
              </button>
            </div>
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--admin-text-muted)', marginBottom: '1rem', lineHeight: 1.5 }}>
            Add, edit, or delete the Shipping &amp; Returns accordion shown on every perfume page. Start lines with <code>- </code> for bullet points.
          </p>

          <div className="admin-form-group">
            <label className="admin-label">Shipping &amp; Returns Content</label>
            <textarea
              className="admin-textarea"
              rows={11}
              value={globalPolicyText}
              onChange={(e) => setGlobalPolicyText(e.target.value)}
              placeholder="Write your Shipping Policy & Refund/Return Policy (leave blank to hide)..."
            />
          </div>

          {globalPolicyMsg && (
            <div style={{ marginBottom: '0.75rem', fontSize: '0.84rem', fontWeight: 600, color: globalPolicyMsg.startsWith('✅') ? '#15803D' : '#B91C1C' }}>
              {globalPolicyMsg}
            </div>
          )}

          <button
            type="button"
            className="admin-btn admin-btn-primary"
            disabled={savingGlobalPolicy}
            onClick={() => handleSaveGlobalPolicy()}
          >
            {savingGlobalPolicy ? 'Saving...' : 'Save Shipping & Returns Policy'}
          </button>
        </div>

        {/* RIGHT: Per-Perfume Accordions Manager */}
        <div className="admin-card">
          <h3 style={{ fontSize: '1.15rem', color: 'var(--admin-gold)', marginBottom: '0.5rem' }}>
            Per-Perfume Details (Inspired By, Description &amp; Notes)
          </h3>
          <p style={{ fontSize: '0.82rem', color: 'var(--admin-text-muted)', marginBottom: '1rem', lineHeight: 1.5 }}>
            Select any perfume below to add, update, or delete its <strong>Inspired By</strong>, <strong>Description</strong>, <strong>Fragrance Notes</strong>, or custom <strong>Shipping &amp; Returns</strong>.
          </p>

          <form onSubmit={handleSavePerProductDetails}>
            <div className="admin-form-group">
              <label className="admin-label">Select Perfume *</label>
              <select
                className="admin-select"
                value={selectedProdId}
                onChange={(e) => handleSelectProductForDetails(e.target.value)}
              >
                <option value="">— Choose a perfume to edit —</option>
                {allStoreProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (PKR {parseFloat(p.price || 0).toLocaleString()})
                  </option>
                ))}
              </select>
            </div>

            {selectedProdId && (
              <>
                <div className="admin-form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label className="admin-label" style={{ marginBottom: 0 }}>Inspired By</label>
                    {pdInspiredBy && (
                      <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" style={{ padding: '2px 8px', fontSize: '0.72rem', color: '#B91C1C' }} onClick={() => setPdInspiredBy('')}>
                        Delete / Hide
                      </button>
                    )}
                  </div>
                  <input
                    className="admin-input"
                    value={pdInspiredBy}
                    onChange={(e) => setPdInspiredBy(e.target.value)}
                    placeholder="e.g. Creed Aventus, Dior Sauvage..."
                  />
                </div>

                <div className="admin-form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label className="admin-label" style={{ marginBottom: 0 }}>Description</label>
                    {pdDescription && (
                      <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" style={{ padding: '2px 8px', fontSize: '0.72rem', color: '#B91C1C' }} onClick={() => setPdDescription('')}>
                        Delete / Clear
                      </button>
                    )}
                  </div>
                  <textarea
                    className="admin-textarea"
                    rows={3}
                    value={pdDescription}
                    onChange={(e) => setPdDescription(e.target.value)}
                    placeholder="Write perfume description..."
                  />
                </div>

                <div className="admin-form-row admin-form-row-3">
                  <div className="admin-form-group">
                    <label className="admin-label">Top Notes</label>
                    <input className="admin-input" value={pdTopNotes} onChange={(e) => setPdTopNotes(e.target.value)} placeholder="Bergamot, Pepper" />
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-label">Middle Notes</label>
                    <input className="admin-input" value={pdMiddleNotes} onChange={(e) => setPdMiddleNotes(e.target.value)} placeholder="Oud, Vanilla" />
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-label">Base Notes</label>
                    <input className="admin-input" value={pdBaseNotes} onChange={(e) => setPdBaseNotes(e.target.value)} placeholder="Amber, Musk" />
                  </div>
                </div>

                {(pdTopNotes || pdMiddleNotes || pdBaseNotes) && (
                  <div style={{ marginBottom: '12px' }}>
                    <button
                      type="button"
                      className="admin-btn admin-btn-ghost admin-btn-sm"
                      style={{ color: '#B91C1C', fontSize: '0.75rem' }}
                      onClick={() => { setPdTopNotes(''); setPdMiddleNotes(''); setPdBaseNotes(''); }}
                    >
                      Clear All Fragrance Notes
                    </button>
                  </div>
                )}

                <div className="admin-form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label className="admin-label" style={{ marginBottom: 0 }}>Custom Shipping &amp; Returns (Optional Override)</label>
                    {pdShippingReturns && (
                      <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" style={{ padding: '2px 8px', fontSize: '0.72rem', color: '#B91C1C' }} onClick={() => setPdShippingReturns('')}>
                        Clear Override
                      </button>
                    )}
                  </div>
                  <textarea
                    className="admin-textarea"
                    rows={3}
                    value={pdShippingReturns}
                    onChange={(e) => setPdShippingReturns(e.target.value)}
                    placeholder="Leave blank to use Global Shipping & Returns Policy on the left..."
                  />
                </div>

                {prodDetailsMsg && (
                  <div style={{ marginBottom: '0.75rem', fontSize: '0.84rem', fontWeight: 600, color: prodDetailsMsg.startsWith('✅') ? '#15803D' : '#B91C1C' }}>
                    {prodDetailsMsg}
                  </div>
                )}

                <button type="submit" className="admin-btn admin-btn-primary" disabled={savingProdDetails}>
                  {savingProdDetails ? 'Saving...' : 'Save Perfume Details'}
                </button>
              </>
            )}
          </form>
        </div>
      </div>
      )}

      {activeTab === 'store' && (
      <div className="admin-settings-2col">
        {/* Store Information */}
        <div className="admin-card">
          <h3 style={{ fontSize: '1.15rem', color: 'var(--admin-gold)', marginBottom: '1.25rem' }}>
            Store Information
          </h3>
          <form onSubmit={handleSaveStore}>
            <div className="admin-form-group">
              <label className="admin-label">Brand Name</label>
              <input
                type="text"
                className="admin-input"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                required
              />
            </div>
            <div className="admin-form-group">
              <label className="admin-label">Primary Currency</label>
              <input
                type="text"
                className="admin-input"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                required
              />
            </div>
            <div className="admin-form-group">
              <label className="admin-label">Contact Email</label>
              <input
                type="email"
                className="admin-input"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                required
              />
            </div>
            <div className="admin-form-group">
              <label className="admin-label">Support Phone</label>
              <input
                type="text"
                className="admin-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
            {storeSaveMsg && (
              <div style={{ marginTop: '0.75rem', fontSize: '0.84rem', fontWeight: 600, color: storeSaveMsg.startsWith('✅') ? '#15803D' : '#B91C1C' }}>
                {storeSaveMsg}
              </div>
            )}
            <button type="submit" className="admin-btn admin-btn-primary" style={{ marginTop: '0.75rem' }} disabled={savingStore}>
              {savingStore ? 'Saving...' : 'Save Store Info'}
            </button>
          </form>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Real-Time Admin Notification & Ringtone Settings */}
          <div className="admin-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.15rem', color: 'var(--admin-gold)', margin: 0 }}>
                🔔 Real-Time Notification &amp; Sound Settings
              </h3>
              {notifPrefSaved && (
                <span style={{ fontSize: '0.76rem', color: '#15803D', fontWeight: 600 }}>✓ Saved</span>
              )}
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--admin-text-muted)', marginBottom: '1.15rem', lineHeight: 1.5 }}>
              Configure instant Socket.IO order alerts, ringtone melody, volume, and desktop browser notifications.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>Enable New Order Alerts</span>
                <label className="admin-toggle">
                  <input
                    type="checkbox"
                    checked={notifPrefs.newOrderAlerts}
                    onChange={(e) => updateNotifPref({ newOrderAlerts: e.target.checked })}
                  />
                  <span className="admin-toggle-slider" />
                </label>
              </label>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>Enable Ringtone &amp; Sound Alerts</span>
                <label className="admin-toggle">
                  <input
                    type="checkbox"
                    checked={notifPrefs.soundEnabled}
                    onChange={(e) => updateNotifPref({ soundEnabled: e.target.checked })}
                  />
                  <span className="admin-toggle-slider" />
                </label>
              </label>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>Enable Browser Desktop Notifications</span>
                <label className="admin-toggle">
                  <input
                    type="checkbox"
                    checked={notifPrefs.desktopEnabled}
                    onChange={(e) => updateNotifPref({ desktopEnabled: e.target.checked })}
                  />
                  <span className="admin-toggle-slider" />
                </label>
              </label>

              {desktopPerm !== 'granted' && desktopPerm !== 'unsupported' && (
                <div>
                  <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={handleRequestDesktop}>
                    Allow Desktop Browser Notifications ({desktopPerm})
                  </button>
                </div>
              )}

              <div className="admin-form-group" style={{ marginBottom: 0 }}>
                <label className="admin-label">New Order Ringtone</label>
                <select
                  className="admin-select"
                  value={notifPrefs.ringtone}
                  onChange={(e) => updateNotifPref({ ringtone: e.target.value })}
                >
                  {RINGTONE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div className="admin-form-group" style={{ marginBottom: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <label className="admin-label" style={{ marginBottom: 0 }}>Ringtone Volume</label>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--gold)' }}>
                    {Math.round((notifPrefs.volume ?? 0.75) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={notifPrefs.volume ?? 0.75}
                  onChange={(e) => updateNotifPref({ volume: parseFloat(e.target.value) })}
                  style={{ width: '100%', accentColor: 'var(--gold)' }}
                />
              </div>

              <div>
                <div className="admin-label" style={{ marginBottom: 8 }}>Preview Notification Sounds</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => handleTestSound('new_order')}>
                    ▶ New Order
                  </button>
                  <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => handleTestSound('payment_received')}>
                    ▶ Payment
                  </button>
                  <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => handleTestSound('order_cancelled')}>
                    ▶ Cancelled
                  </button>
                  <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => handleTestSound('admin_alert')}>
                    ▶ Admin Alert
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* System Health */}
          <div className="admin-card">
            <h3 style={{ fontSize: '1.15rem', color: 'var(--admin-gold)', marginBottom: '1.25rem' }}>
              System &amp; Database Status
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--admin-text-muted)', fontSize: '0.9rem' }}>API Backend</span>
                <span className={`admin-badge admin-badge-${healthStatus === 'online' ? 'delivered' : healthStatus === 'checking' ? 'processing' : 'cancelled'}`}>
                  {healthStatus.toUpperCase()}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--admin-text-muted)', fontSize: '0.9rem' }}>Database Engine</span>
                <span style={{ color: 'var(--admin-text-main)', fontSize: '0.9rem', fontWeight: 500 }}>
                  Neon PostgreSQL Cloud
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--admin-text-muted)', fontSize: '0.9rem' }}>Database Name</span>
                <span style={{ color: 'var(--admin-gold)', fontSize: '0.9rem', fontWeight: 600 }}>
                  Lughmani Perfume
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--admin-text-muted)', fontSize: '0.9rem' }}>Media Storage</span>
                <span style={{ color: 'var(--admin-text-main)', fontSize: '0.9rem' }}>
                  Local Disk (/uploads)
                </span>
              </div>
            </div>
          </div>

          {/* Customer Notification Channels */}
          <div className="admin-card">
            <h3 style={{ fontSize: '1.15rem', color: 'var(--admin-gold)', marginBottom: '0.5rem' }}>
              Customer Notification Channels
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--admin-text-muted)', marginBottom: '1.25rem', lineHeight: '1.5' }}>
              Whenever a customer places an order on the storefront, an official receipt is automatically generated and delivered to their email address.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--admin-surface-2)', padding: '10px 12px', borderRadius: '6px' }}>
                <div>
                  <div style={{ color: 'var(--admin-text-main)', fontSize: '0.88rem', fontWeight: 600 }}>📧 Customer Email Receipts</div>
                  <div style={{ color: 'var(--admin-text-muted)', fontSize: '0.75rem' }}>
                    Automatic branded receipt on customer orders
                  </div>
                </div>
                <span className="admin-badge admin-badge-delivered">ACTIVE</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--admin-surface-2)', padding: '10px 12px', borderRadius: '6px' }}>
                <div>
                  <div style={{ color: 'var(--admin-text-main)', fontSize: '0.88rem', fontWeight: 600 }}>📱 SMS Order Alerts</div>
                  <div style={{ color: 'var(--admin-text-muted)', fontSize: '0.75rem' }}>Instant phone message with Order ID &amp; total</div>
                </div>
                <span className="admin-badge admin-badge-delivered">ACTIVE</span>
              </div>
            </div>

            <form onSubmit={handleSendTestNotification} style={{ borderTop: '1px solid var(--admin-border)', paddingTop: '1.25rem' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--admin-gold)', marginBottom: '0.75rem' }}>
                🧪 Send Confirmation to a Customer:
              </div>
              <div className="admin-form-group" style={{ marginBottom: '0.75rem' }}>
                <label className="admin-label" style={{ fontSize: '0.78rem' }}>Customer Email Address</label>
                <input
                  type="email"
                  className="admin-input"
                  placeholder="Enter customer email (e.g. customer@gmail.com)"
                  value={testCustomerEmail}
                  onChange={(e) => setTestCustomerEmail(e.target.value)}
                  style={{ fontSize: '0.85rem', padding: '9px 12px' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                <div className="admin-form-group" style={{ marginBottom: 0 }}>
                  <label className="admin-label" style={{ fontSize: '0.78rem' }}>Customer Name</label>
                  <input
                    type="text"
                    className="admin-input"
                    placeholder="e.g. Bilal Ahmed"
                    value={testCustomerName}
                    onChange={(e) => setTestCustomerName(e.target.value)}
                    style={{ fontSize: '0.85rem', padding: '9px 12px' }}
                  />
                </div>
                <div className="admin-form-group" style={{ marginBottom: 0 }}>
                  <label className="admin-label" style={{ fontSize: '0.78rem' }}>Customer Phone (SMS)</label>
                  <input
                    type="tel"
                    className="admin-input"
                    placeholder="+92 300 1234567"
                    value={testCustomerPhone}
                    onChange={(e) => setTestCustomerPhone(e.target.value)}
                    style={{ fontSize: '0.85rem', padding: '9px 12px' }}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="admin-btn admin-btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '11px', fontWeight: 600 }}
                disabled={sendingTest}
              >
                {sendingTest ? 'Sending Confirmation...' : `Send Confirmation to ${testCustomerEmail.trim() ? testCustomerEmail.trim() : 'Customer'}`}
              </button>
            </form>

            {testResult && (
              <div style={{ marginTop: '1.25rem', padding: '14px', background: 'rgba(200, 164, 86, 0.08)', border: '1px solid var(--admin-gold)', borderRadius: '8px', fontSize: '0.85rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <div style={{ color: 'var(--admin-gold)', fontWeight: 700, fontSize: '0.92rem' }}>
                    ✅ Confirmation Dispatched!
                  </div>
                  <span className="admin-badge admin-badge-delivered">SENT</span>
                </div>
                <div style={{ color: 'var(--admin-text-main)', marginBottom: '4px' }}>
                  <strong>Recipient:</strong> {testResult.sentToName || 'Valued Customer'} &lt;{testResult.sentToEmail}&gt;
                </div>
                <div style={{ color: 'var(--admin-text-muted)', marginBottom: '8px' }}>
                  <strong>Phone:</strong> {testResult.sentToPhone}
                </div>
                {testResult.email?.previewUrl && (
                  <div style={{ marginTop: '10px', background: 'var(--admin-surface)', padding: '10px 12px', borderRadius: '6px' }}>
                    <a
                      href={testResult.email.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--admin-gold)', textDecoration: 'underline', fontWeight: 600 }}
                    >
                      🔗 Click Here to View Rendered Customer Email in Browser ➔
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* ─── TAB 6: ADMIN ACCOUNTS & LOGIN CREDENTIALS ─── */}
      {activeTab === 'accounts' && (
      <div className="admin-settings-full-wrap">
        <div className="admin-settings-2col">
          {/* Admin Profile & Custom Login Credentials */}
          <div className="admin-card">
            <h3 style={{ fontSize: '1.15rem', color: 'var(--admin-gold)', marginBottom: '1.25rem' }}>
              Administrator Login & Accounts
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem', paddingBottom: '1rem', borderBottom: '1px solid var(--admin-border)' }}>
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  background: 'rgba(200, 164, 86, 0.2)',
                  border: '1px solid var(--admin-gold)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '1.2rem',
                  color: 'var(--admin-gold)'
                }}
              >
                {admin?.name ? admin.name.charAt(0).toUpperCase() : 'A'}
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: '1.05rem', color: 'var(--admin-text-main)' }}>
                  {admin?.name || 'Administrator'}
                </div>
                <div style={{ color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>Login ID: {admin?.email || 'admin@lughmani.com'}</div>
                <span className="admin-badge admin-badge-primary" style={{ marginTop: '0.25rem' }}>
                  {admin?.role || 'Super Admin'}
                </span>
              </div>
            </div>

            {/* Update Current Admin Username & Password */}
            <form onSubmit={handleUpdateMyCredentials} style={{ marginBottom: '1.75rem', paddingBottom: '1.5rem', borderBottom: '1px solid var(--admin-border)' }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--admin-gold)', marginBottom: '0.75rem' }}>
                🔐 Change My Username & Password
              </div>
              {credSaveMsg && (
                <div className={`admin-alert ${credSaveMsg.startsWith('✅') ? 'admin-alert-success' : 'admin-alert-danger'}`} style={{ marginBottom: '0.85rem', fontSize: '0.82rem' }}>
                  {credSaveMsg}
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="admin-form-group" style={{ marginBottom: '0.75rem' }}>
                  <label className="admin-label">Login Username or Email</label>
                  <input
                    type="text"
                    className="admin-input"
                    placeholder="e.g. abdullah_admin"
                    value={myUsername}
                    onChange={(e) => setMyUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="admin-form-group" style={{ marginBottom: '0.75rem' }}>
                  <label className="admin-label">Display Name</label>
                  <input
                    type="text"
                    className="admin-input"
                    placeholder="e.g. Abdullah Khan"
                    value={myDisplayName}
                    onChange={(e) => setMyDisplayName(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="admin-form-group" style={{ marginBottom: '0.85rem' }}>
                  <label className="admin-label">New Password</label>
                  <input
                    type="password"
                    className="admin-input"
                    placeholder="Leave blank to keep current"
                    value={myNewPassword}
                    onChange={(e) => setMyNewPassword(e.target.value)}
                  />
                </div>
                <div className="admin-form-group" style={{ marginBottom: '0.85rem' }}>
                  <label className="admin-label">Confirm New Password</label>
                  <input
                    type="password"
                    className="admin-input"
                    placeholder="Re-type new password"
                    value={myConfirmPassword}
                    onChange={(e) => setMyConfirmPassword(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="admin-btn admin-btn-primary"
                style={{ width: '100%', justifyContent: 'center' }}
                disabled={savingCreds}
              >
                {savingCreds ? 'Updating Credentials...' : 'Save My Username & Password'}
              </button>
            </form>
          </div>

          {/* Right Card: Create New Admin Account & Active Accounts List */}
          <div className="admin-card">
            <h3 style={{ fontSize: '1.15rem', color: 'var(--admin-gold)', marginBottom: '1.25rem' }}>
              Manage Team &amp; Admin Accounts
            </h3>
            {/* Create New Admin Account */}
            <form onSubmit={handleCreateNewAdmin} style={{ marginBottom: '1.5rem' }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--admin-gold)', marginBottom: '0.75rem' }}>
                ➕ Create New Admin Account
              </div>
              {createAdminMsg && (
                <div className={`admin-alert ${createAdminMsg.startsWith('✅') ? 'admin-alert-success' : 'admin-alert-danger'}`} style={{ marginBottom: '0.85rem', fontSize: '0.82rem' }}>
                  {createAdminMsg}
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="admin-form-group" style={{ marginBottom: '0.75rem' }}>
                  <label className="admin-label">New Username / Email</label>
                  <input
                    type="text"
                    className="admin-input"
                    placeholder="e.g. manager1"
                    value={newAdminUsername}
                    onChange={(e) => setNewAdminUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="admin-form-group" style={{ marginBottom: '0.75rem' }}>
                  <label className="admin-label">Display Name</label>
                  <input
                    type="text"
                    className="admin-input"
                    placeholder="e.g. Store Manager"
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                  />
                </div>
              </div>
              <div className="admin-form-group" style={{ marginBottom: '0.85rem' }}>
                <label className="admin-label">Password</label>
                <input
                  type="password"
                  className="admin-input"
                  placeholder="Choose a password (min 4 characters)"
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  required
                  minLength={4}
                />
              </div>
              <button
                type="submit"
                className="admin-btn admin-btn-secondary"
                style={{ width: '100%', justifyContent: 'center' }}
                disabled={creatingAdmin}
              >
                {creatingAdmin ? 'Creating Account...' : 'Create Admin Account'}
              </button>
            </form>

            {/* List of Existing Admin Accounts */}
            {adminsList.length > 0 && (
              <div style={{ borderTop: '1px solid var(--admin-border)', paddingTop: '1rem' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--admin-text-muted)', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Active Admin Accounts ({adminsList.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {adminsList.map((a) => (
                    <div
                      key={a.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 12px',
                        background: 'var(--admin-surface-2)',
                        borderRadius: '6px',
                        fontSize: '0.84rem'
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--admin-text-main)' }}>{a.name}</strong>
                        <span style={{ color: 'var(--admin-text-muted)', marginLeft: '8px' }}>({a.email})</span>
                        {a.id === admin?.id && (
                          <span className="admin-badge admin-badge-delivered" style={{ marginLeft: '8px', fontSize: '0.7rem' }}>YOU</span>
                        )}
                      </div>
                      {a.id !== admin?.id && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAdmin(a.id, a.email)}
                          style={{
                            background: 'rgba(255, 107, 107, 0.15)',
                            color: '#FF6B6B',
                            border: '1px solid rgba(255, 107, 107, 0.35)',
                            borderRadius: '4px',
                            padding: '4px 10px',
                            fontSize: '0.75rem',
                            cursor: 'pointer'
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      )}
    </AdminLayout>
  );
}
