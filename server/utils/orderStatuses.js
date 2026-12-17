/**
 * Canonical Order Statuses for Lughmani Perfume Order Management & Live Tracking
 */

const TRACKING_STEPS = [
  { key: 'order_placed', label: 'Order Placed', description: 'Your order has been received and logged.' },
  { key: 'order_confirmed', label: 'Order Confirmed', description: 'Your fragrance order has been verified by our boutique.' },
  { key: 'processing', label: 'Processing', description: 'Your perfumes are being prepared and quality checked.' },
  { key: 'packed', label: 'Packed', description: 'Your luxury parcel has been carefully sealed and packed.' },
  { key: 'dispatched', label: 'Dispatched', description: 'Your order has been handed over to our courier partner.' },
  { key: 'out_for_delivery', label: 'Out for Delivery', description: 'Our courier is on the way to your doorstep.' },
  { key: 'delivered', label: 'Delivered', description: 'Your Lughmani Perfume order has been delivered.' }
];

const EXCEPTION_STATUSES = [
  { key: 'cancelled', label: 'Cancelled', description: 'This order has been cancelled.' },
  { key: 'returned', label: 'Returned', description: 'This order has been returned.' },
  { key: 'refunded', label: 'Refunded', description: 'Your refund has been processed.' }
];

const ALL_STATUSES = [...TRACKING_STEPS, ...EXCEPTION_STATUSES];
const ALLOWED_STATUS_KEYS = ALL_STATUSES.map(s => s.key);
const ALLOWED_PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

// Map legacy statuses to canonical keys for 100% backward compatibility
const LEGACY_STATUS_MAP = {
  pending: 'order_placed',
  confirmed: 'order_confirmed',
  shipped: 'dispatched'
};

function normalizeStatus(status) {
  if (!status) return 'order_placed';
  const cleaned = String(status).trim().toLowerCase().replace(/\s+/g, '_');
  if (LEGACY_STATUS_MAP[cleaned]) return LEGACY_STATUS_MAP[cleaned];
  if (ALLOWED_STATUS_KEYS.includes(cleaned)) return cleaned;
  return 'order_placed';
}

function getStatusMeta(status) {
  const key = normalizeStatus(status);
  return ALL_STATUSES.find(s => s.key === key) || TRACKING_STEPS[0];
}

function getStatusLabel(status) {
  return getStatusMeta(status).label;
}

module.exports = {
  TRACKING_STEPS,
  EXCEPTION_STATUSES,
  ALL_STATUSES,
  ALLOWED_STATUS_KEYS,
  ALLOWED_PAYMENT_STATUSES,
  normalizeStatus,
  getStatusMeta,
  getStatusLabel
};

