import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { db, firebaseApp } from '../firebase/config';
import { OperationType, handleFirestoreError } from '../firebase/errorHandler';

export type NotificationSupportStatus = 'unsupported' | 'denied' | 'default' | 'granted';

export interface NotificationRegistrationResult {
  permission: NotificationSupportStatus;
  fcmRegistered: boolean;
}

const FCM_SW_PATH = '/firebase-messaging-sw.js';
const FCM_SW_SCOPE = '/firebase-cloud-messaging-push-scope';

export function getBrowserNotificationStatus(): NotificationSupportStatus {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission as NotificationSupportStatus;
}

export function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function subscribeNotificationPermissionChange(
  onChange: (status: NotificationSupportStatus) => void
): () => void {
  if (
    typeof navigator === 'undefined' ||
    !('permissions' in navigator) ||
    typeof navigator.permissions.query !== 'function'
  ) {
    return () => {};
  }

  let permissionStatus: PermissionStatus | null = null;
  let active = true;

  const handleChange = () => {
    if (active) {
      onChange(getBrowserNotificationStatus());
    }
  };

  void navigator.permissions
    .query({ name: 'notifications' as PermissionName })
    .then((status) => {
      if (!active) return;
      permissionStatus = status;
      permissionStatus.addEventListener('change', handleChange);
    })
    .catch(() => {
      // Safari / restricted contexts may not support permissions.query('notifications')
    });

  return () => {
    active = false;
    if (permissionStatus) {
      permissionStatus.removeEventListener('change', handleChange);
    }
  };
}

async function acquireFcmTokenIfConfigured(): Promise<string | null> {
  try {
    const supported = await isSupported();
    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;
    if (!supported || !vapidKey || vapidKey.trim().length === 0 || !('serviceWorker' in navigator)) {
      return null;
    }

    const registration = await navigator.serviceWorker.register(FCM_SW_PATH, {
      scope: FCM_SW_SCOPE,
    });
    const messaging = getMessaging(firebaseApp);
    const token = await getToken(messaging, {
      vapidKey: vapidKey.trim(),
      serviceWorkerRegistration: registration,
    });
    return token || null;
  } catch {
    // Graceful fallback when VAPID key or FCM registration isn't available
    return null;
  }
}

async function persistNotificationSettings(
  uid: string,
  email: string | null,
  enabled: boolean,
  tokenValue: string | null
): Promise<void> {
  const privateRef = doc(db, 'users', uid, 'private', 'info');
  try {
    await setDoc(privateRef, {
      email: email ? email.slice(0, 254) : null,
      notificationToken: tokenValue ? tokenValue.slice(0, 512) : null,
      notificationsEnabled: enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/private/info`);
  }
}

export async function requestAndRegisterNotifications(
  uid: string,
  email: string | null
): Promise<NotificationRegistrationResult> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { permission: 'unsupported', fcmRegistered: false };
  }

  const permissionResult = await Notification.requestPermission();
  const status = permissionResult as NotificationSupportStatus;
  let tokenValue: string | null = null;

  if (status === 'granted') {
    tokenValue = await acquireFcmTokenIfConfigured();
  }

  await persistNotificationSettings(uid, email, status === 'granted', tokenValue);

  return { permission: status, fcmRegistered: Boolean(tokenValue) };
}

export async function syncNotificationRegistrationIfGranted(
  uid: string,
  email: string | null
): Promise<void> {
  const status = getBrowserNotificationStatus();
  if (status !== 'granted') return;

  const tokenValue = await acquireFcmTokenIfConfigured();
  const privateRef = doc(db, 'users', uid, 'private', 'info');

  try {
    const existingSnap = await getDoc(privateRef);
    const existingData = existingSnap.exists() ? existingSnap.data() : null;
    const prevEnabled = Boolean(existingData?.notificationsEnabled);
    const prevToken = (existingData?.notificationToken as string | null) ?? null;

    if (prevEnabled === true && prevToken === tokenValue) {
      return;
    }

    await persistNotificationSettings(uid, email, true, tokenValue);
  } catch {
    // Avoid blocking boot sync if private token refresh fails transiently
  }
}

export async function dispatchLocalDeviceNotification(title: string, body: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options: NotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: `tres-otonos-${title}`,
  };

  try {
    if ('serviceWorker' in navigator) {
      const fcmReg = await navigator.serviceWorker.getRegistration(FCM_SW_SCOPE);
      const swReg = fcmReg || (await navigator.serviceWorker.getRegistration());
      if (swReg) {
        await swReg.showNotification(title, options);
        return;
      }
    }
    new Notification(title, options);
  } catch {
    // Silent fallback when browser restricts Notification constructor
  }
}

export async function subscribeForegroundFCM(
  onReceive: (title: string, body: string) => void
): Promise<() => void> {
  try {
    const supported = await isSupported();
    if (!supported) return () => {};
    const messaging = getMessaging(firebaseApp);
    return onMessage(messaging, (payload) => {
      const title =
        payload.notification?.title ||
        (payload.data?.title as string | undefined) ||
        '一日三秋';
      const body =
        payload.notification?.body ||
        (payload.data?.body as string | undefined) ||
        '';
      if (body) {
        onReceive(title, body);
      }
    });
  } catch {
    return () => {};
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const ref = doc(db, 'notifications', notificationId);
  try {
    await updateDoc(ref, { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}
