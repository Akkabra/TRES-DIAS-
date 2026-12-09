import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { OperationType, handleFirestoreError } from '../firebase/errorHandler';
import type {
  AppRole,
  GameName,
  GameResult,
  Invitation,
  LinkCode,
  NoteFontId,
  NoteInkId,
  NotePaperId,
  Plan,
  PlanFormValues,
  PlayerGameStats,
  UserProfile,
} from '../types';

function generateToken(length: number, alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function sanitizeDisplayName(user: User): string {
  const raw = user.displayName || user.email?.split('@')[0] || 'Perfil';
  return sanitizeText(raw, 80) || 'Perfil';
}

export function sanitizePlanFormValues(values: PlanFormValues): PlanFormValues {
  return {
    date: sanitizeText(values.date, 32),
    time: sanitizeText(values.time, 16),
    restaurant: sanitizeText(values.restaurant, 120),
    address: sanitizeText(values.address, 200),
    meetingPoint: sanitizeText(values.meetingPoint, 200),
    personalMessage: sanitizeText(values.personalMessage, 1000),
  };
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  try {
    const snap = await getDoc(userRef);
    const privateSnap = await getDoc(privateRef);

    if (!privateSnap.exists()) {
      await setDoc(privateRef, {
        email: user.email ? sanitizeText(user.email, 254) : null,
        notificationToken: null,
        notificationsEnabled: false,
        updatedAt: serverTimestamp(),
      });
    }

    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const newProfilePayload = {
      uid: user.uid,
      displayName: sanitizeDisplayName(user),
      activeInvitationId: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, newProfilePayload);
    const createdSnap = await getDoc(userRef);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function findExistingInvitationForUser(uid: string): Promise<Invitation | null> {
  try {
    const orgQuery = query(
      collection(db, 'invitations'),
      where('organizerId', '==', uid),
      limit(15)
    );
    const orgSnap = await getDocs(orgQuery);
    const activeOrg = orgSnap.docs
      .map((d) => d.data() as Invitation)
      .filter((inv) => !inv.archived)
      .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
    if (activeOrg.length > 0) {
      return activeOrg[0];
    }

    const guestQuery = query(
      collection(db, 'invitations'),
      where('invitedUserId', '==', uid),
      limit(15)
    );
    const guestSnap = await getDocs(guestQuery);
    const activeGuest = guestSnap.docs
      .map((d) => d.data() as Invitation)
      .filter((inv) => !inv.archived)
      .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
    if (activeGuest.length > 0) {
      return activeGuest[0];
    }

    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'invitations');
  }
}

export async function createInvitationSpace(
  user: User,
  startDate: Date,
  contextNote: string
): Promise<{ invitationId: string; linkCode: string }> {
  const invitationId = `inv_${generateToken(16, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')}`;
  const linkCode = generateToken(8);
  const organizerName = sanitizeDisplayName(user);
  const safeContext = sanitizeText(contextNote, 400);

  const batch = writeBatch(db);
  const invRef = doc(db, 'invitations', invitationId);
  const codeRef = doc(db, 'linkCodes', linkCode);
  const userRef = doc(db, 'users', user.uid);

  batch.set(invRef, {
    invitationId,
    organizerId: user.uid,
    organizerName,
    invitedUserId: null,
    invitedName: null,
    linkCode,
    startTimestamp: Timestamp.fromDate(startDate),
    contextNote: safeContext,
    status: 'pending',
    planSent: false,
    acceptedAt: null,
    declinedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(codeRef, {
    code: linkCode,
    invitationId,
    organizerId: user.uid,
    organizerName,
    claimedBy: null,
    createdAt: serverTimestamp(),
    claimedAt: null,
  });

  batch.update(userRef, {
    activeInvitationId: invitationId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { invitationId, linkCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `invitations/${invitationId}`);
  }
}

export async function lookupLinkCode(rawCode: string): Promise<LinkCode | null> {
  const normalized = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (normalized.length < 6 || normalized.length > 32) {
    return null;
  }

  try {
    const codeRef = doc(db, 'linkCodes', normalized);
    const snap = await getDoc(codeRef);
    if (!snap.exists()) {
      return null;
    }
    return snap.data() as LinkCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `linkCodes/${normalized}`);
  }
}

export async function acceptLinkCode(user: User, linkCodeData: LinkCode): Promise<void> {
  const batch = writeBatch(db);
  const codeRef = doc(db, 'linkCodes', linkCodeData.code);
  const invRef = doc(db, 'invitations', linkCodeData.invitationId);
  const userRef = doc(db, 'users', user.uid);

  batch.update(codeRef, {
    claimedBy: user.uid,
    claimedAt: serverTimestamp(),
  });

  batch.update(invRef, {
    invitedUserId: user.uid,
    invitedName: sanitizeDisplayName(user),
    updatedAt: serverTimestamp(),
  });

  batch.update(userRef, {
    activeInvitationId: linkCodeData.invitationId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `invitations/${linkCodeData.invitationId}`);
  }
}

export async function respondToInvitation(
  user: User,
  invitation: Invitation,
  decision: 'accepted' | 'declined'
): Promise<void> {
  const batch = writeBatch(db);
  const invRef = doc(db, 'invitations', invitation.invitationId);

  if (decision === 'accepted') {
    batch.update(invRef, {
      status: 'accepted',
      acceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const notificationId = `notif_${generateToken(16, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')}`;
    const notifRef = doc(db, 'notifications', notificationId);
    batch.set(notifRef, {
      notificationId,
      invitationId: invitation.invitationId,
      recipientId: invitation.organizerId,
      senderId: user.uid,
      type: 'INVITATION_ACCEPTED',
      title: '一日三秋',
      body: 'Sí, tengamos una cita',
      read: false,
      createdAt: serverTimestamp(),
    });
  } else {
    batch.update(invRef, {
      status: 'declined',
      declinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `invitations/${invitation.invitationId}`);
  }
}

export async function updateCounterConfig(
  invitationId: string,
  startDate: Date,
  contextNote: string
): Promise<void> {
  const invRef = doc(db, 'invitations', invitationId);
  try {
    await updateDoc(invRef, {
      startTimestamp: Timestamp.fromDate(startDate),
      contextNote: sanitizeText(contextNote, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `invitations/${invitationId}`);
  }
}

export async function updateCounterStartTimestamp(
  invitationId: string,
  startDate: Date
): Promise<void> {
  const invRef = doc(db, 'invitations', invitationId);
  try {
    await updateDoc(invRef, {
      startTimestamp: Timestamp.fromDate(startDate),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `invitations/${invitationId}`);
  }
}

export async function savePlanDraft(
  user: User,
  invitationId: string,
  values: PlanFormValues,
  existingPlan: Plan | null
): Promise<void> {
  const clean = sanitizePlanFormValues(values);
  const planRef = doc(db, 'plans', invitationId);

  try {
    if (!existingPlan) {
      await setDoc(planRef, {
        planId: invitationId,
        invitationId,
        organizerId: user.uid,
        ...clean,
        status: 'draft',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        sentAt: null,
      });
    } else {
      await updateDoc(planRef, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `plans/${invitationId}`);
  }
}

export async function sendFinalLetter(
  user: User,
  invitation: Invitation,
  values: PlanFormValues,
  existingPlan: Plan | null
): Promise<void> {
  const clean = sanitizePlanFormValues(values);
  const batch = writeBatch(db);
  const planRef = doc(db, 'plans', invitation.invitationId);
  const invRef = doc(db, 'invitations', invitation.invitationId);

  if (!existingPlan) {
    batch.set(planRef, {
      planId: invitation.invitationId,
      invitationId: invitation.invitationId,
      organizerId: user.uid,
      ...clean,
      status: 'sent',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      sentAt: serverTimestamp(),
    });
  } else {
    batch.update(planRef, {
      ...clean,
      status: 'sent',
      sentAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(invRef, {
    planSent: true,
    updatedAt: serverTimestamp(),
  });

  if (invitation.invitedUserId) {
    const notificationId = `notif_${generateToken(16, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')}`;
    const notifRef = doc(db, 'notifications', notificationId);
    batch.set(notifRef, {
      notificationId,
      invitationId: invitation.invitationId,
      recipientId: invitation.invitedUserId,
      senderId: user.uid,
      type: 'LETTER_SENT',
      title: 'Invitación para vernos',
      body: 'Tienes los detalles de nuestro encuentro en 一日三秋.',
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `plans/${invitation.invitationId}`);
  }
}

export async function updateUserDisplayName(uid: string, displayName: string): Promise<void> {
  const cleanName = sanitizeText(displayName, 80);
  if (!cleanName) {
    throw new Error('El nombre no puede estar vacío.');
  }
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function markDateCompleted(
  user: User,
  invitation: Invitation
): Promise<void> {
  const batch = writeBatch(db);
  const invRef = doc(db, 'invitations', invitation.invitationId);
  const nextCount = (invitation.datesCount ?? 0) + 1;

  batch.update(invRef, {
    dateCompletedAt: serverTimestamp(),
    datesCount: nextCount,
    updatedAt: serverTimestamp(),
  });

  const recipientId =
    user.uid === invitation.organizerId
      ? invitation.invitedUserId
      : invitation.organizerId;

  if (recipientId && recipientId !== user.uid) {
    const notificationId = `notif_${generateToken(16, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')}`;
    const notifRef = doc(db, 'notifications', notificationId);
    const senderName = sanitizeDisplayName(user);
    batch.set(notifRef, {
      notificationId,
      invitationId: invitation.invitationId,
      recipientId,
      senderId: user.uid,
      type: 'DATE_COMPLETED',
      title: 'Encuentro realizado',
      body: sanitizeText(
        `${senderName} marcó el encuentro como realizado. Pueden dejar una nota o mantener abierta otra invitación.`,
        240
      ),
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `invitations/${invitation.invitationId}`);
  }
}

export async function saveDateReflection(
  invitationId: string,
  reflection: string
): Promise<void> {
  const invRef = doc(db, 'invitations', invitationId);
  const safeReflection = sanitizeText(reflection, 240);
  try {
    await updateDoc(invRef, {
      dateReflection: safeReflection,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `invitations/${invitationId}`);
  }
}

export async function startNextOutingCycle(
  invitation: Invitation,
  existingPlan: Plan | null
): Promise<void> {
  const batch = writeBatch(db);
  const invRef = doc(db, 'invitations', invitation.invitationId);

  batch.update(invRef, {
    status: 'accepted',
    planSent: false,
    dateCompletedAt: null,
    dateReflection: '',
    declinedAt: null,
    updatedAt: serverTimestamp(),
  });

  if (existingPlan) {
    const planRef = doc(db, 'plans', invitation.invitationId);
    batch.update(planRef, {
      status: 'draft',
      sentAt: null,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `invitations/${invitation.invitationId}`);
  }
}

export async function unlinkFromInvitation(
  user: User,
  invitation: Invitation,
  role: AppRole
): Promise<void> {
  const batch = writeBatch(db);
  const userRef = doc(db, 'users', user.uid);
  const invRef = doc(db, 'invitations', invitation.invitationId);

  batch.update(userRef, {
    activeInvitationId: null,
    updatedAt: serverTimestamp(),
  });

  if (role === 'guest') {
    batch.update(invRef, {
      invitedUserId: null,
      invitedName: null,
      status: 'pending',
      planSent: false,
      acceptedAt: null,
      declinedAt: null,
      dateCompletedAt: null,
      dateReflection: '',
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(invRef, {
      archived: true,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `invitations/${invitation.invitationId}`);
  }
}

export interface SaveGameOptions {
  isFullRound?: boolean;
  bloomsIncrement?: number;
}

export async function saveGameResult(
  user: User,
  invitationId: string,
  gameName: GameName,
  score: number,
  options: SaveGameOptions = {}
): Promise<void> {
  const gameResultId = `game_${generateToken(16, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')}`;
  const gameRef = doc(db, 'games', gameResultId);
  const statsRef = doc(db, 'invitations', invitationId, 'stats', user.uid);
  const boundedScore = Math.max(0, Math.min(1000, Math.round(score)));
  const isFullRound = options.isFullRound ?? true;
  const bloomsIncrement =
    options.bloomsIncrement ?? (gameName === 'haz_florecer' || gameName === 'riega_jardin' ? 1 : 0);

  try {
    // Check if cumulative stats doc exists yet; if not, seed once from any legacy games docs.
    const existingStatsSnap = await getDoc(statsRef);
    let legacySeed: Omit<PlayerGameStats, 'userId' | 'invitationId' | 'totalPoints' | 'updatedAt'> = {
      atrapaPoints: 0,
      florecerPoints: 0,
      riegaPoints: 0,
      mariposasPoints: 0,
      caminoPoints: 0,
      recuerdosPoints: 0,
      bestCatch: 0,
      catchRounds: 0,
      bloomsCount: 0,
    };

    if (!existingStatsSnap.exists()) {
      const legacyQuery = query(
        collection(db, 'games'),
        where('invitationId', '==', invitationId),
        where('userId', '==', user.uid),
        limit(500)
      );
      const legacySnap = await getDocs(legacyQuery);
      for (const d of legacySnap.docs) {
        const r = d.data() as GameResult;
        if (r.gameName === 'atrapa_girasoles') {
          legacySeed.atrapaPoints += r.score;
          legacySeed.catchRounds += 1;
          if (r.score > legacySeed.bestCatch) legacySeed.bestCatch = r.score;
        } else if (r.gameName === 'haz_florecer') {
          legacySeed.florecerPoints += r.score;
          legacySeed.bloomsCount += 1;
        } else if (r.gameName === 'riega_jardin') {
          legacySeed.riegaPoints = (legacySeed.riegaPoints ?? 0) + r.score;
          legacySeed.bloomsCount += 1;
        } else if (r.gameName === 'mariposas_viajeras') {
          legacySeed.mariposasPoints = (legacySeed.mariposasPoints ?? 0) + r.score;
        } else if (r.gameName === 'camino_del_sol') {
          legacySeed.caminoPoints = (legacySeed.caminoPoints ?? 0) + r.score;
        } else if (r.gameName === 'recuerdos_girasol') {
          legacySeed.recuerdosPoints = (legacySeed.recuerdosPoints ?? 0) + r.score;
        }
      }
    }

    await runTransaction(db, async (tx) => {
      const txStatsSnap = await tx.get(statsRef);
      const base = txStatsSnap.exists()
        ? (txStatsSnap.data() as PlayerGameStats)
        : legacySeed;

      const nextAtrapaPoints =
        base.atrapaPoints + (gameName === 'atrapa_girasoles' ? boundedScore : 0);
      const nextFlorecerPoints =
        base.florecerPoints + (gameName === 'haz_florecer' ? boundedScore : 0);
      const nextRiegaPoints =
        (base.riegaPoints ?? 0) + (gameName === 'riega_jardin' ? boundedScore : 0);
      const nextMariposasPoints =
        (base.mariposasPoints ?? 0) + (gameName === 'mariposas_viajeras' ? boundedScore : 0);
      const nextCaminoPoints =
        (base.caminoPoints ?? 0) + (gameName === 'camino_del_sol' ? boundedScore : 0);
      const nextRecuerdosPoints =
        (base.recuerdosPoints ?? 0) + (gameName === 'recuerdos_girasol' ? boundedScore : 0);

      const nextTotalPoints =
        nextAtrapaPoints +
        nextFlorecerPoints +
        nextRiegaPoints +
        nextMariposasPoints +
        nextCaminoPoints +
        nextRecuerdosPoints;

      const nextBestCatch =
        gameName === 'atrapa_girasoles'
          ? Math.max(base.bestCatch, boundedScore)
          : base.bestCatch;
      const nextCatchRounds =
        base.catchRounds + (gameName === 'atrapa_girasoles' && isFullRound ? 1 : 0);
      const nextBloomsCount =
        base.bloomsCount +
        (gameName === 'haz_florecer' || gameName === 'riega_jardin' ? bloomsIncrement : 0);

      tx.set(statsRef, {
        userId: user.uid,
        invitationId,
        totalPoints: nextTotalPoints,
        atrapaPoints: nextAtrapaPoints,
        florecerPoints: nextFlorecerPoints,
        riegaPoints: nextRiegaPoints,
        mariposasPoints: nextMariposasPoints,
        caminoPoints: nextCaminoPoints,
        recuerdosPoints: nextRecuerdosPoints,
        bestCatch: nextBestCatch,
        catchRounds: nextCatchRounds,
        bloomsCount: nextBloomsCount,
        updatedAt: serverTimestamp(),
      });

      tx.set(gameRef, {
        gameResultId,
        userId: user.uid,
        invitationId,
        gameName,
        score: boundedScore,
        completedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `invitations/${invitationId}/stats/${user.uid}`
    );
  }
}

export interface WallNoteStylePayload {
  paperId: NotePaperId;
  inkId: NoteInkId;
  fontId: NoteFontId;
  tiltIndex: number;
  sizeIndex: number;
}

export async function createWallNote(
  user: User,
  invitationId: string,
  authorName: string,
  rawText: string,
  style: WallNoteStylePayload,
  recipientId: string | null = null
): Promise<string> {
  const trimmed = rawText.trim();
  const safeText = Array.from(trimmed).slice(0, 13).join('');
  if (!safeText) {
    throw new Error('La nota no puede estar vacía.');
  }

  const cleanAuthor = sanitizeText(authorName, 80) || sanitizeDisplayName(user);
  const noteId = `note_${generateToken(16, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')}`;
  const noteRef = doc(db, 'invitations', invitationId, 'notes', noteId);
  const safeTilt = Math.max(0, Math.min(6, Math.round(style.tiltIndex)));
  const safeSize = Math.max(0, Math.min(3, Math.round(style.sizeIndex)));

  const batch = writeBatch(db);
  batch.set(noteRef, {
    noteId,
    invitationId,
    authorId: user.uid,
    authorName: cleanAuthor,
    text: safeText,
    paperId: style.paperId,
    inkId: style.inkId,
    fontId: style.fontId,
    tiltIndex: safeTilt,
    sizeIndex: safeSize,
    seenByPartnerId: null,
    seenByPartnerAt: null,
    createdAt: serverTimestamp(),
  });

  if (recipientId && recipientId !== user.uid) {
    const notificationId = `notif_${generateToken(16, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')}`;
    const notifRef = doc(db, 'notifications', notificationId);
    const notifBody = sanitizeText(`${cleanAuthor} pegó una nota: «${safeText}»`, 240);
    batch.set(notifRef, {
      notificationId,
      invitationId,
      recipientId,
      senderId: user.uid,
      type: 'WALL_NOTE_ADDED',
      title: 'Nueva nota en la pared',
      body: notifBody,
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return noteId;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `invitations/${invitationId}/notes/${noteId}`
    );
  }
}

export async function markWallNoteSeen(
  invitationId: string,
  noteId: string,
  uid: string
): Promise<void> {
  const noteRef = doc(db, 'invitations', invitationId, 'notes', noteId);
  try {
    await updateDoc(noteRef, {
      seenByPartnerId: uid,
      seenByPartnerAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `invitations/${invitationId}/notes/${noteId}`
    );
  }
}

export async function deleteWallNote(
  invitationId: string,
  noteId: string
): Promise<void> {
  const noteRef = doc(db, 'invitations', invitationId, 'notes', noteId);
  try {
    await deleteDoc(noteRef);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `invitations/${invitationId}/notes/${noteId}`
    );
  }
}

