import type { Timestamp } from 'firebase/firestore';

export type AppRole = 'organizer' | 'guest';

export type InvitationStatus = 'pending' | 'accepted' | 'declined';

export type PlanStatus = 'draft' | 'sent';

export type GameName =
  | 'atrapa_girasoles'
  | 'haz_florecer'
  | 'riega_jardin'
  | 'mariposas_viajeras'
  | 'camino_del_sol'
  | 'recuerdos_girasol';

export type ActiveGameName =
  | 'atrapa_girasoles'
  | 'riega_jardin'
  | 'mariposas_viajeras'
  | 'camino_del_sol'
  | 'recuerdos_girasol';

export type NavTab = 'home' | 'planning' | 'letter' | 'distractions' | 'wall';

export interface UserProfile {
  uid: string;
  displayName: string;
  activeInvitationId: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserPrivateInfo {
  email: string | null;
  notificationToken: string | null;
  notificationsEnabled: boolean;
  updatedAt: Timestamp;
}

export interface LinkCode {
  code: string;
  invitationId: string;
  organizerId: string;
  organizerName: string;
  claimedBy: string | null;
  createdAt: Timestamp;
  claimedAt: Timestamp | null;
}

export interface Invitation {
  invitationId: string;
  organizerId: string;
  organizerName: string;
  invitedUserId: string | null;
  invitedName: string | null;
  linkCode: string;
  startTimestamp: Timestamp;
  contextNote: string;
  status: InvitationStatus;
  planSent: boolean;
  acceptedAt: Timestamp | null;
  declinedAt: Timestamp | null;
  dateCompletedAt?: Timestamp | null;
  dateReflection?: string;
  datesCount?: number;
  archived?: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Plan {
  planId: string;
  invitationId: string;
  organizerId: string;
  date: string;
  time: string;
  restaurant: string;
  address: string;
  meetingPoint: string;
  personalMessage: string;
  status: PlanStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  sentAt: Timestamp | null;
}

export interface PlanFormValues {
  date: string;
  time: string;
  restaurant: string;
  address: string;
  meetingPoint: string;
  personalMessage: string;
}

export interface NotificationEvent {
  notificationId: string;
  invitationId: string;
  recipientId: string;
  senderId: string;
  type: 'INVITATION_ACCEPTED' | 'LETTER_SENT' | 'WALL_NOTE_ADDED' | 'DATE_COMPLETED';
  title: string;
  body: string;
  read: boolean;
  createdAt: Timestamp;
}

export interface GameResult {
  gameResultId: string;
  userId: string;
  invitationId: string;
  gameName: GameName;
  score: number;
  completedAt: Timestamp;
}

export interface PlayerGameStats {
  userId: string;
  invitationId: string;
  totalPoints: number;
  atrapaPoints: number;
  florecerPoints: number;
  riegaPoints?: number;
  mariposasPoints?: number;
  caminoPoints?: number;
  recuerdosPoints?: number;
  bestCatch: number;
  catchRounds: number;
  bloomsCount: number;
  updatedAt: Timestamp;
}

export type NotePaperId =
  | 'yellow'
  | 'blue'
  | 'purple'
  | 'peach'
  | 'sage'
  | 'ivory'
  | 'charcoal';

export type NoteInkId =
  | 'ink'
  | 'navy'
  | 'plum'
  | 'terracotta'
  | 'forest'
  | 'burgundy'
  | 'cream'
  | 'sun'
  | 'sky';

export type NoteFontId = 'editorial' | 'hand' | 'sans' | 'mono';

export interface WallNote {
  noteId: string;
  invitationId: string;
  authorId: string;
  authorName: string;
  text: string;
  paperId: NotePaperId;
  inkId: NoteInkId;
  fontId: NoteFontId;
  tiltIndex: number;
  sizeIndex?: number;
  seenByPartnerId: string | null;
  seenByPartnerAt: Timestamp | null;
  createdAt: Timestamp;
}

export interface ElapsedTimeParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isFuture: boolean;
}
