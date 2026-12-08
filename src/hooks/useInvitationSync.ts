import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase/config';
import { OperationType, handleFirestoreError } from '../firebase/errorHandler';
import {
  ensureUserProfile,
  findExistingInvitationForUser,
} from '../services/invitationService';
import { playBloomChord, triggerHaptic } from '../games/soundEffects';
import {
  dispatchLocalDeviceNotification,
  markNotificationRead,
  subscribeForegroundFCM,
  syncNotificationRegistrationIfGranted,
} from '../services/notificationsService';
import type {
  AppRole,
  Invitation,
  NotificationEvent,
  Plan,
  UserProfile,
} from '../types';

export function useInvitationSync(authReady: boolean, user: User | null) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [invitationId, setInvitationId] = useState<string | null>(null);
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [latestAlert, setLatestAlert] = useState<NotificationEvent | null>(null);
  const [wallAlerts, setWallAlerts] = useState<NotificationEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const handledNotifIdsRef = useRef<Set<string>>(new Set());

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady) return;
    if (!user || !uid) {
      setProfile(null);
      setInvitationId(null);
      setInvitation(null);
      setPlan(null);
      setLatestAlert(null);
      setWallAlerts([]);
      handledNotifIdsRef.current.clear();
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setSyncError(null);

    async function bootstrap() {
      if (!user || !uid) return;
      try {
        const ensured = await ensureUserProfile(user);
        if (cancelled) return;
        setProfile(ensured);

        if (ensured.activeInvitationId) {
          setInvitationId(ensured.activeInvitationId);
        } else {
          const existing = await findExistingInvitationForUser(uid);
          if (cancelled) return;
          setInvitationId(existing ? existing.invitationId : null);
          if (!existing) {
            setLoading(false);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setSyncError(err instanceof Error ? err.message : 'Error al sincronizar el perfil.');
          setLoading(false);
        }
      }
    }

    void bootstrap();
    void syncNotificationRegistrationIfGranted(uid, user.email);

    const userRef = doc(db, 'users', uid);
    const unsubUser = onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists() && !snap.metadata.hasPendingWrites) {
          const data = snap.data() as UserProfile;
          setProfile(data);
          const nextInvId = data.activeInvitationId ?? null;
          setInvitationId(nextInvId);
          if (!nextInvId) {
            setInvitation(null);
            setPlan(null);
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }
    );

    return () => {
      cancelled = true;
      unsubUser();
    };
  }, [authReady, uid, user]);

  useEffect(() => {
    if (!authReady || !uid || !invitationId) {
      if (!invitationId) {
        setInvitation(null);
        setPlan(null);
      }
      return;
    }

    const invRef = doc(db, 'invitations', invitationId);
    const unsubInv = onSnapshot(
      invRef,
      (snap) => {
        if (snap.exists()) {
          setInvitation(snap.data() as Invitation);
        } else {
          setInvitation(null);
        }
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `invitations/${invitationId}`);
      }
    );

    return unsubInv;
  }, [authReady, uid, invitationId]);

  const role: AppRole | null =
    invitation && uid
      ? invitation.organizerId === uid
        ? 'organizer'
        : invitation.invitedUserId === uid
          ? 'guest'
          : null
      : null;

  const canSubscribePlan =
    Boolean(authReady && uid && invitation && role) &&
    ((role === 'organizer' && invitation?.status === 'accepted') ||
      (role === 'guest' && invitation?.planSent === true));

  useEffect(() => {
    if (!canSubscribePlan || !invitationId) {
      setPlan(null);
      return;
    }

    const planRef = doc(db, 'plans', invitationId);
    const unsubPlan = onSnapshot(
      planRef,
      (snap) => {
        if (snap.exists()) {
          setPlan(snap.data() as Plan);
        } else {
          setPlan(null);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `plans/${invitationId}`);
      }
    );

    return unsubPlan;
  }, [canSubscribePlan, invitationId]);

  useEffect(() => {
    if (!authReady || !uid) return;

    const notifQuery = query(
      collection(db, 'notifications'),
      where('recipientId', '==', uid),
      where('read', '==', false),
      limit(10)
    );

    const unsubNotifs = onSnapshot(
      notifQuery,
      (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const event = change.doc.data() as NotificationEvent;
            if (handledNotifIdsRef.current.has(event.notificationId)) return;
            handledNotifIdsRef.current.add(event.notificationId);

            if (event.type === 'WALL_NOTE_ADDED') {
              setWallAlerts((prev) =>
                prev.some((item) => item.notificationId === event.notificationId)
                  ? prev
                  : [...prev, event]
              );
            } else {
              setLatestAlert(event);
              void markNotificationRead(event.notificationId);
            }

            playBloomChord();
            triggerHaptic([120, 60, 140]);
            void dispatchLocalDeviceNotification(event.title, event.body);
          }
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      }
    );

    let unsubFcm: (() => void) | null = null;
    void subscribeForegroundFCM((title, body) => {
      void dispatchLocalDeviceNotification(title, body);
    }).then((fn) => {
      unsubFcm = fn;
    });

    return () => {
      unsubNotifs();
      if (unsubFcm) unsubFcm();
    };
  }, [authReady, uid]);

  const dismissAlert = useCallback(() => {
    setLatestAlert(null);
  }, []);

  const currentWallAlert = wallAlerts[0] ?? null;

  const dismissWallAlert = useCallback(() => {
    setWallAlerts((prev) => {
      const [first, ...rest] = prev;
      if (first) {
        void markNotificationRead(first.notificationId).catch(() => {});
      }
      return rest;
    });
  }, []);

  return {
    profile,
    invitation,
    plan,
    role,
    loading,
    syncError,
    latestAlert,
    dismissAlert,
    latestWallAlert: currentWallAlert,
    dismissWallAlert,
  };
}
