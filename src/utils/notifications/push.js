import axiosInstance from '../axios';

const decodeVapidPublicKey = (publicKey) => {
  const padding = '='.repeat((4 - (publicKey.length % 4)) % 4);
  const base64 = (publicKey + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const key = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    key[i] = rawData.charCodeAt(i);
  }
  return key;
};

export const supportsPushNotifications = () =>
  typeof window !== 'undefined' &&
  window.isSecureContext &&
  'Notification' in window &&
  'serviceWorker' in navigator &&
  'PushManager' in window;

export async function getPushNotificationStatus() {
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  const endpoint = subscription
    ? `?endpoint=${encodeURIComponent(subscription.endpoint)}`
    : '';
  const response = await axiosInstance.get(`/chat/push/status${endpoint}`);
  return response.data?.data || response.data;
}

export async function enablePushNotifications() {
  if (!supportsPushNotifications()) {
    throw new Error(
      'Push notifications require HTTPS (or localhost) and a supported browser.',
    );
  }

  const permission =
    Notification.permission === 'default'
      ? await Notification.requestPermission()
      : Notification.permission;

  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Notifications are blocked in browser settings.'
        : 'Notification permission was not granted.',
    );
  }

  const status = await getPushNotificationStatus();
  if (!status?.enabled || !status?.publicKey) {
    throw new Error(
      status?.error || 'Push notifications are not configured on the server yet.',
    );
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ||
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeVapidPublicKey(status.publicKey),
    }));

  await axiosInstance.post('/chat/push/subscriptions', subscription.toJSON());
  return { ...status, subscribed: true };
}

export async function disablePushNotifications() {
  if (!supportsPushNotifications()) {
    throw new Error('Push notifications are not supported in this browser.');
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    await axiosInstance.delete('/chat/push/subscriptions', {
      data: { endpoint: subscription.endpoint },
    });
    await subscription.unsubscribe();
  }
  return getPushNotificationStatus();
}

/**
 * Best-effort: request permission + subscribe after login.
 * Silent if unsupported / denied / server not configured.
 */
export async function ensureDmsPushSubscription() {
  try {
    if (!supportsPushNotifications()) return null;
    if (Notification.permission === 'denied') return null;

    if (Notification.permission === 'default') {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return null;
    }

    return enablePushNotifications();
  } catch (error) {
    console.warn('[DMS push] subscribe skipped:', error?.message || error);
    return null;
  }
}
