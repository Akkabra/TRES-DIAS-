import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import { Check, CheckCheck, X } from 'lucide-react';
import { FinePinIcon } from '../components/BotanicalIcons';
import { db } from '../firebase/config';
import { OperationType, handleFirestoreError } from '../firebase/errorHandler';
import {
  createWallNote,
  deleteWallNote,
  markWallNoteSeen,
  type WallNoteStylePayload,
} from '../services/invitationService';
import type {
  Invitation,
  NoteFontId,
  NoteInkId,
  NotePaperId,
  UserProfile,
  WallNote,
} from '../types';

interface WallPageProps {
  user: User;
  profile: UserProfile | null;
  invitation: Invitation;
}

const PAPER_OPTIONS: readonly NotePaperId[] = [
  'yellow',
  'blue',
  'purple',
  'peach',
  'sage',
  'ivory',
  'charcoal',
];

const LIGHT_INKS: readonly NoteInkId[] = [
  'ink',
  'navy',
  'plum',
  'terracotta',
  'forest',
  'burgundy',
];

const DARK_INKS: readonly NoteInkId[] = ['cream', 'sun', 'sky'];

const FONT_OPTIONS: readonly NoteFontId[] = ['editorial', 'hand', 'sans', 'mono'];

const PAPER_CLASSES: Record<NotePaperId, string> = {
  yellow: 'bg-[#F8E8A8] border-[#E4CE7B]/80',
  blue: 'bg-[#CBE2F7] border-[#9EC3E8]/80',
  purple: 'bg-[#DFD0F5] border-[#BFA8E5]/80',
  peach: 'bg-[#F7D7C4] border-[#E6B89D]/80',
  sage: 'bg-[#D3E5CE] border-[#AECBA6]/80',
  ivory: 'bg-[#FCF9F2] border-[#DED5C6]/90',
  charcoal: 'bg-[#2C2832] border-[#423D4A]',
};

const INK_CLASSES: Record<NoteInkId, string> = {
  ink: 'text-[#29252E]',
  navy: 'text-[#1E3A5F]',
  plum: 'text-[#4B2C5E]',
  terracotta: 'text-[#8C3B2B]',
  forest: 'text-[#244D36]',
  burgundy: 'text-[#6E2233]',
  cream: 'text-[#F7F4EF]',
  sun: 'text-[#F8E8A8]',
  sky: 'text-[#B9D9F5]',
};

const PLACEHOLDER_INK_CLASSES: Record<NoteInkId, string> = {
  ink: 'placeholder:text-[#29252E]/35',
  navy: 'placeholder:text-[#1E3A5F]/35',
  plum: 'placeholder:text-[#4B2C5E]/35',
  terracotta: 'placeholder:text-[#8C3B2B]/40',
  forest: 'placeholder:text-[#244D36]/35',
  burgundy: 'placeholder:text-[#6E2233]/35',
  cream: 'placeholder:text-[#F7F4EF]/40',
  sun: 'placeholder:text-[#F8E8A8]/40',
  sky: 'placeholder:text-[#B9D9F5]/40',
};

const FONT_FAMILY_CLASSES: Record<NoteFontId, string> = {
  editorial: 'font-editorial font-semibold tracking-wide',
  hand: 'font-hand font-semibold tracking-wide',
  sans: 'font-sans font-semibold tracking-tight',
  mono: 'font-note-mono font-medium tracking-tight',
};

// Size presets 0..3 where 3 is the maximum (original) note size
const SIZE_CARD_CLASSES: readonly string[] = [
  'w-[80%] p-2.5 pt-3',
  'w-[87%] p-2.5 pt-3.5',
  'w-[93%] p-3 pt-4',
  'w-full p-3.5 pt-4',
];

const SIZE_BODY_CLASSES: readonly string[] = [
  'min-h-[2.1rem] px-2 py-1',
  'min-h-[2.5rem] px-2 py-1',
  'min-h-[2.9rem] px-2 py-1.5',
  'min-h-[3.25rem] px-2 py-2',
];

const FONT_SIZE_BY_PRESET: readonly Record<NoteFontId, string>[] = [
  {
    editorial: 'text-base sm:text-lg',
    hand: 'text-lg sm:text-xl',
    sans: 'text-sm sm:text-base',
    mono: 'text-xs sm:text-sm',
  },
  {
    editorial: 'text-lg sm:text-xl',
    hand: 'text-xl sm:text-2xl',
    sans: 'text-base sm:text-lg',
    mono: 'text-sm sm:text-base',
  },
  {
    editorial: 'text-[19px] sm:text-[22px]',
    hand: 'text-[22px] sm:text-2xl',
    sans: 'text-[17px] sm:text-lg',
    mono: 'text-[15px] sm:text-base',
  },
  {
    editorial: 'text-xl sm:text-2xl',
    hand: 'text-2xl sm:text-[26px]',
    sans: 'text-lg sm:text-xl',
    mono: 'text-base sm:text-lg',
  },
];

const TILT_CLASSES: readonly string[] = [
  '-rotate-3',
  '-rotate-2',
  '-rotate-1',
  'rotate-0',
  'rotate-1',
  'rotate-2',
  'rotate-3',
];

function randomUint(maxExclusive: number): number {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return bytes[0] % maxExclusive;
}

function randomItem<T>(items: readonly T[]): T {
  return items[randomUint(items.length)];
}

function pickRandomStyle(previous?: WallNoteStylePayload): WallNoteStylePayload {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const paperId = randomItem(PAPER_OPTIONS);
    const inkPool = paperId === 'charcoal' ? DARK_INKS : LIGHT_INKS;
    const inkId = randomItem(inkPool);
    const fontId = randomItem(FONT_OPTIONS);
    const tiltIndex = randomUint(TILT_CLASSES.length);
    const sizeIndex = randomUint(SIZE_CARD_CLASSES.length);

    if (
      !previous ||
      (paperId !== previous.paperId && sizeIndex !== previous.sizeIndex) ||
      (inkId !== previous.inkId && fontId !== previous.fontId)
    ) {
      return { paperId, inkId, fontId, tiltIndex, sizeIndex };
    }
  }

  const paperId = randomItem(PAPER_OPTIONS);
  const inkId = randomItem(paperId === 'charcoal' ? DARK_INKS : LIGHT_INKS);
  return {
    paperId,
    inkId,
    fontId: randomItem(FONT_OPTIONS),
    tiltIndex: randomUint(TILT_CLASSES.length),
    sizeIndex: randomUint(SIZE_CARD_CLASSES.length),
  };
}

function getSafeSizeIndex(rawSize?: number): number {
  if (typeof rawSize !== 'number' || Number.isNaN(rawSize)) {
    return SIZE_CARD_CLASSES.length - 1;
  }
  return Math.max(0, Math.min(SIZE_CARD_CLASSES.length - 1, Math.round(rawSize)));
}

export const WallPage: React.FC<WallPageProps> = ({
  user,
  profile,
  invitation,
}) => {
  const [notes, setNotes] = useState<WallNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [draftStyle, setDraftStyle] = useState<WallNoteStylePayload>(() =>
    pickRandomStyle()
  );
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const markedSeenRef = useRef<Set<string>>(new Set());

  const markVisiblePartnerNotes = useCallback(
    (items: WallNote[]) => {
      if (document.visibilityState !== 'visible') return;
      for (const note of items) {
        if (
          note.authorId !== user.uid &&
          note.seenByPartnerAt === null &&
          !markedSeenRef.current.has(note.noteId)
        ) {
          markedSeenRef.current.add(note.noteId);
          void markWallNoteSeen(
            invitation.invitationId,
            note.noteId,
            user.uid
          ).catch(() => {
            markedSeenRef.current.delete(note.noteId);
          });
        }
      }
    },
    [invitation.invitationId, user.uid]
  );

  useEffect(() => {
    setLoading(true);
    const notesQuery = query(
      collection(db, 'invitations', invitation.invitationId, 'notes'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );

    const unsubscribe = onSnapshot(
      notesQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as WallNote);
        setNotes(list);
        setLoading(false);
        markVisiblePartnerNotes(list);
      },
      (error) => {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `invitations/${invitation.invitationId}/notes`
        );
      }
    );

    return () => unsubscribe();
  }, [invitation.invitationId, markVisiblePartnerNotes]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        markVisiblePartnerNotes(notes);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [notes, markVisiblePartnerNotes]);

  const charCount = Array.from(draft).length;

  const handleDraftChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const clipped = Array.from(e.target.value).slice(0, 13).join('');
    setDraft(clipped);
    if (errorMsg) setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = Array.from(draft.trim()).slice(0, 13).join('');
    if (!cleaned || submitting) return;

    setSubmitting(true);
    setErrorMsg(null);
    const authorName =
      profile?.displayName ||
      user.displayName ||
      user.email?.split('@')[0] ||
      'Perfil';

    const partnerId =
      invitation.organizerId === user.uid
        ? invitation.invitedUserId
        : invitation.organizerId;

    try {
      await createWallNote(
        user,
        invitation.invitationId,
        authorName,
        cleaned,
        draftStyle,
        partnerId
      );
      setDraft('');
      setDraftStyle((prev) => pickRandomStyle(prev));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No pudimos pegar tu nota. Intenta de nuevo.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveNote = async (noteId: string) => {
    if (deletingId) return;
    setDeletingId(noteId);
    setErrorMsg(null);
    try {
      await deleteWallNote(invitation.invitationId, noteId);
    } catch {
      setErrorMsg('No se pudo quitar la nota. Intenta de nuevo.');
    } finally {
      setDeletingId(null);
    }
  };

  const composerSize = getSafeSizeIndex(draftStyle.sizeIndex);

  return (
    <div className="space-y-4 sm:space-y-6 pb-4">
      <header className="text-center space-y-1 pt-1">
        <p className="text-[11px] uppercase tracking-[0.24em] text-[#29252E]/50">
          Pared compartida
        </p>
        <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#29252E]">
          Notas en la pared
        </h2>
        <p className="text-xs sm:text-sm text-[#29252E]/65 max-w-md mx-auto px-2">
          Mensajes breves de hasta 13 caracteres. Se quedan aquí hasta que alguno los quite.
        </p>
      </header>

      <section className="wall-surface rounded-3xl border border-[#29252E]/12 p-3.5 sm:p-6 shadow-[inset_0_2px_22px_rgba(41,37,46,0.08)] space-y-5 sm:space-y-6">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="max-w-sm mx-auto space-y-3"
        >
          <div
            className={`relative mx-auto rounded-xl border shadow-[0_10px_24px_-8px_rgba(41,37,46,0.2)] transition-all duration-200 ${SIZE_CARD_CLASSES[composerSize]} ${PAPER_CLASSES[draftStyle.paperId]}`}
          >
            <div
              aria-hidden="true"
              className="w-12 sm:w-14 h-2.5 sm:h-3 bg-[#F7F4EF]/75 border border-[#29252E]/10 shadow-xs mx-auto -mt-5 sm:-mt-6 mb-2.5 -rotate-1 rounded-[2px]"
            />

            <label htmlFor="wall-note-input" className="sr-only">
              Escribe una nota corta de hasta 13 caracteres
            </label>
            <input
              id="wall-note-input"
              type="text"
              value={draft}
              onChange={handleDraftChange}
              maxLength={13}
              placeholder="Máx. 13 letras"
              autoComplete="off"
              className={`w-full bg-transparent text-center focus:outline-none py-1.5 ${INK_CLASSES[draftStyle.inkId]} ${PLACEHOLDER_INK_CLASSES[draftStyle.inkId]} ${FONT_FAMILY_CLASSES[draftStyle.fontId]} ${FONT_SIZE_BY_PRESET[composerSize][draftStyle.fontId]}`}
            />

            <div
              className={`mt-2 pt-2 border-t border-current/12 flex items-center justify-between text-[11px] ${INK_CLASSES[draftStyle.inkId]} opacity-75`}
            >
              <span>Estilo al azar</span>
              <span className="tabular-nums font-medium">{charCount}/13</span>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-[#8C3B2B] text-center font-medium">
              {errorMsg}
            </p>
          )}

          <div className="flex justify-center">
            <button
              type="submit"
              disabled={!draft.trim() || submitting}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#29252E] text-[#F7F4EF] text-sm font-medium hover:bg-[#3A3540] disabled:opacity-40 disabled:cursor-not-allowed transition min-h-[44px]"
            >
              <FinePinIcon className="w-4 h-4" />
              {submitting ? 'Pegando…' : 'Pegar en la pared'}
            </button>
          </div>
        </form>

        <div className="border-t border-[#29252E]/10 pt-5">
          {loading ? (
            <div className="py-10 text-center text-sm text-[#29252E]/55">
              Cargando notas de la pared…
            </div>
          ) : notes.length === 0 ? (
            <div className="py-10 text-center space-y-1.5 px-2">
              <p className="font-editorial text-xl text-[#29252E]/70">
                La pared aún está libre
              </p>
              <p className="text-xs text-[#29252E]/50">
                Pega la primera nota y se quedará guardada aquí para ambos.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-5 items-center justify-items-center">
              <AnimatePresence initial={false}>
                {notes.map((note) => {
                  const isOwn = note.authorId === user.uid;
                  const isSeen = note.seenByPartnerAt !== null;
                  const sizeIdx = getSafeSizeIndex(note.sizeIndex);
                  const paperClass = PAPER_CLASSES[note.paperId] ?? PAPER_CLASSES.yellow;
                  const inkClass = INK_CLASSES[note.inkId] ?? INK_CLASSES.ink;
                  const fontFamilyClass =
                    FONT_FAMILY_CLASSES[note.fontId] ?? FONT_FAMILY_CLASSES.sans;
                  const fontSizeClass =
                    FONT_SIZE_BY_PRESET[sizeIdx][note.fontId] ??
                    FONT_SIZE_BY_PRESET[sizeIdx].sans;
                  const tiltClass =
                    TILT_CLASSES[
                      Math.max(0, Math.min(TILT_CLASSES.length - 1, note.tiltIndex ?? 3))
                    ];

                  return (
                    <motion.article
                      key={note.noteId}
                      layout
                      initial={{ opacity: 0, scale: 0.9, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.84, y: -6 }}
                      transition={{ duration: 0.22 }}
                      className={`relative rounded-xl border shadow-[0_10px_22px_-8px_rgba(41,37,46,0.24),0_2px_6px_-1px_rgba(41,37,46,0.1)] ${SIZE_CARD_CLASSES[sizeIdx]} ${paperClass} ${inkClass} ${tiltClass}`}
                    >
                      <div
                        aria-hidden="true"
                        className="w-10 sm:w-11 h-2.5 bg-[#F7F4EF]/75 border border-[#29252E]/10 shadow-xs mx-auto -mt-5 sm:-mt-6 mb-2 rounded-[2px]"
                      />

                      <button
                        type="button"
                        onClick={() => void handleRemoveNote(note.noteId)}
                        disabled={deletingId === note.noteId}
                        aria-label={`Quitar nota ${note.text}`}
                        title="Quitar nota"
                        className="absolute top-0.5 right-0.5 w-8 h-8 rounded-full flex items-center justify-center opacity-60 hover:opacity-100 active:opacity-100 hover:bg-black/8 transition disabled:opacity-30"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>

                      <p
                        className={`flex items-center justify-center text-center break-words leading-tight ${SIZE_BODY_CLASSES[sizeIdx]} ${fontFamilyClass} ${fontSizeClass}`}
                      >
                        {note.text}
                      </p>

                      <div className="mt-1.5 pt-1.5 border-t border-current/12 flex items-center justify-between gap-1 text-[10px] sm:text-[11px] opacity-80">
                        <span className="truncate max-w-[64px] sm:max-w-[78px]">
                          {isOwn ? 'Tú' : note.authorName}
                        </span>

                        {isSeen ? (
                          <span
                            title="Nota vista"
                            className="inline-flex items-center gap-0.5 sm:gap-1 font-medium shrink-0"
                          >
                            <CheckCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                            <span>Visto</span>
                          </span>
                        ) : isOwn ? (
                          <span
                            title="Aún sin ver"
                            className="inline-flex items-center gap-0.5 sm:gap-1 opacity-70 shrink-0"
                          >
                            <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                            <span>Sin ver</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium shrink-0">
                            <span>Nuevo</span>
                          </span>
                        )}
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
