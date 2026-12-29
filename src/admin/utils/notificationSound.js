/**
 * Lughmani Perfume Admin Real-Time Notification Sound & Desktop Alert Engine
 * - Synthesizes distinct luxury ringtones via Web Audio API (works offline & across desktop/mobile)
 * - Persists Admin Notification Settings in localStorage
 * - Safely detects and recovers from browser autoplay blocks
 */

const PREFS_KEY = 'lughmani_admin_notif_prefs';

export const RINGTONE_OPTIONS = [
  { id: 'luxury_chime', label: 'Luxury Atelier Chime (Default)' },
  { id: 'boutique_bell', label: 'Boutique Doorbell' },
  { id: 'royal_harp', label: 'Royal Harp Arpeggio' },
  { id: 'classic_ring', label: 'Classic Order Ringtone' }
];

export const DEFAULT_NOTIF_PREFS = {
  soundEnabled: true,
  volume: 0.75,
  ringtone: 'luxury_chime',
  desktopEnabled: true,
  newOrderAlerts: true
};

export function getNotificationPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_NOTIF_PREFS };
    return { ...DEFAULT_NOTIF_PREFS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_NOTIF_PREFS };
  }
}

export function saveNotificationPrefs(nextPrefs) {
  const merged = { ...getNotificationPrefs(), ...nextPrefs };
  localStorage.setItem(PREFS_KEY, JSON.stringify(merged));
  window.dispatchEvent(new CustomEvent('lughmani:notif-prefs-updated', { detail: merged }));
  return merged;
}

let sharedAudioCtx = null;

function getAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export async function unlockAudioPlayback() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

function playSequence(ctx, notes, volume, wave = 'sine') {
  const now = ctx.currentTime;
  const vol = Math.max(0.02, Math.min(1, volume)) * 0.28;

  notes.forEach(({ freq, delay, dur = 0.35, type = wave }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + delay);

    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.exponentialRampToValueAtTime(vol, now + delay + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.03);
  });
}

const RINGTONE_PATTERNS = {
  luxury_chime: [
    { freq: 587.33, delay: 0.0, dur: 0.35, type: 'sine' },    // D5
    { freq: 880.0, delay: 0.13, dur: 0.42, type: 'sine' },    // A5
    { freq: 1174.66, delay: 0.27, dur: 0.55, type: 'triangle' } // D6
  ],
  boutique_bell: [
    { freq: 1046.5, delay: 0.0, dur: 0.25, type: 'triangle' }, // C6
    { freq: 1318.5, delay: 0.14, dur: 0.45, type: 'sine' },    // E6
    { freq: 1046.5, delay: 0.36, dur: 0.25, type: 'triangle' },
    { freq: 1318.5, delay: 0.50, dur: 0.55, type: 'sine' }
  ],
  royal_harp: [
    { freq: 523.25, delay: 0.0, dur: 0.30, type: 'sine' },     // C5
    { freq: 659.25, delay: 0.09, dur: 0.30, type: 'sine' },    // E5
    { freq: 783.99, delay: 0.18, dur: 0.32, type: 'sine' },    // G5
    { freq: 1046.5, delay: 0.27, dur: 0.55, type: 'sine' }     // C6
  ],
  classic_ring: [
    { freq: 740.0, delay: 0.0, dur: 0.16, type: 'square' },
    { freq: 987.77, delay: 0.14, dur: 0.16, type: 'square' },
    { freq: 740.0, delay: 0.34, dur: 0.16, type: 'square' },
    { freq: 987.77, delay: 0.48, dur: 0.26, type: 'square' }
  ]
};

const EVENT_PATTERNS = {
  order_cancelled: [
    { freq: 659.25, delay: 0.0, dur: 0.25, type: 'triangle' }, // E5
    { freq: 523.25, delay: 0.16, dur: 0.28, type: 'triangle' }, // C5
    { freq: 440.0, delay: 0.34, dur: 0.45, type: 'sine' }      // A4
  ],
  payment_received: [
    { freq: 783.99, delay: 0.0, dur: 0.18, type: 'sine' },     // G5
    { freq: 987.77, delay: 0.10, dur: 0.18, type: 'sine' },    // B5
    { freq: 1174.66, delay: 0.20, dur: 0.22, type: 'sine' },   // D6
    { freq: 1567.98, delay: 0.30, dur: 0.48, type: 'triangle' } // G6
  ],
  admin_alert: [
    { freq: 880.0, delay: 0.0, dur: 0.18, type: 'triangle' },
    { freq: 880.0, delay: 0.24, dur: 0.28, type: 'triangle' }
  ]
};

/**
 * Play a notification sound based on event type & admin preferences.
 * Returns { played: boolean, blocked: boolean }
 */
export async function playNotificationSound(type = 'new_order', overridePrefs = null) {
  const prefs = overridePrefs || getNotificationPrefs();
  if (!prefs.soundEnabled) return { played: false, blocked: false };

  try {
    const ctx = getAudioContext();
    if (!ctx) return { played: false, blocked: false };

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return { played: false, blocked: true };
      }
    }

    if (ctx.state !== 'running') {
      return { played: false, blocked: true };
    }

    const pattern =
      type === 'new_order'
        ? (RINGTONE_PATTERNS[prefs.ringtone] || RINGTONE_PATTERNS.luxury_chime)
        : (EVENT_PATTERNS[type] || RINGTONE_PATTERNS.luxury_chime);

    playSequence(ctx, pattern, prefs.volume ?? 0.75);
    return { played: true, blocked: false };
  } catch {
    return { played: false, blocked: true };
  }
}

const LUGHMANI_ICON_DATA_URI =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <rect width="64" height="64" rx="12" fill="#1E1B18"/>
      <rect x="6" y="6" width="52" height="52" rx="8" fill="none" stroke="#C9A96E" stroke-width="2.5"/>
      <text x="32" y="42" text-anchor="middle" font-family="Georgia,serif" font-size="32" font-weight="700" fill="#C9A96E">L</text>
    </svg>`
  );

export async function requestDesktopPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showDesktopNotification(notif, onOpenOrder) {
  const prefs = getNotificationPrefs();
  if (!prefs.desktopEnabled) return;
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const title = notif.title || 'New Perfume Order';
  const body = notif.message ||
    `${notif.order_number || `#${notif.order_id}`} · ${notif.customer_name || 'Customer'} (PKR ${parseFloat(notif.order_total || 0).toLocaleString()})`;
  const options = {
    body,
    icon: '/pwa-icon.svg',
    badge: '/pwa-icon.svg',
    tag: notif.event_key || `lp-notif-${notif.id}`,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [250, 100, 250, 100, 400],
    data: { url: notif.order_id ? `/admin/orders?orderId=${notif.order_id}` : '/admin/orders' }
  };

  // Prefer ServiceWorkerRegistration.showNotification (REQUIRED on Android Chrome mobile!)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready
      .then((reg) => {
        if (reg && typeof reg.showNotification === 'function') {
          return reg.showNotification(title, options);
        }
        throw new Error('fallback');
      })
      .catch(() => {
        try {
          const n = new Notification(title, { ...options, icon: LUGHMANI_ICON_DATA_URI });
          n.onclick = () => {
            window.focus();
            if (onOpenOrder && notif.order_id) onOpenOrder(notif.order_id);
            n.close();
          };
        } catch { /* ignore */ }
      });
    return;
  }

  try {
    const n = new Notification(title, { ...options, icon: LUGHMANI_ICON_DATA_URI });
    n.onclick = () => {
      window.focus();
      if (onOpenOrder && notif.order_id) onOpenOrder(notif.order_id);
      n.close();
    };
  } catch {
    // Ignore browser desktop notification restrictions
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function getCurrentPushSubscription() {
  if (!isPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function enableMobilePushNotifications(adminApi) {
  if (!isPushSupported()) {
    throw new Error('This browser does not support mobile push notifications. Use Chrome on Android or Add to Home Screen on iOS.');
  }

  const perm = await requestDesktopPermission();
  if (perm !== 'granted') {
    throw new Error('Notification permission was denied. Please allow notifications in your browser settings.');
  }

  await unlockAudioPlayback();

  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;

  const { publicKey } = await adminApi.getPushPublicKey();
  if (!publicKey) throw new Error('Server push key unavailable.');

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey)
    });
  }

  await adminApi.subscribePush(sub.toJSON());
  return sub;
}

