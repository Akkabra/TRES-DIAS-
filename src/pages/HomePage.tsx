import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  RotateCcw,
} from 'lucide-react';
import { AcceptanceButton } from '../components/AcceptanceButton';
import {
  ButterflyNavIcon,
  CompassPointIcon,
  DateLeafIcon,
  PaperNoteIcon,
  SealedLetterIcon,
  SproutLeafIcon,
  SunDialIcon,
} from '../components/BotanicalIcons';
import { Counter } from '../components/Counter';
import { NotificationPermissionBanner } from '../components/NotificationPrompt';
import {
  markDateCompleted,
  saveDateReflection,
  startNextOutingCycle,
  unlinkFromInvitation,
} from '../services/invitationService';
import type { AppRole, Invitation, NavTab, Plan } from '../types';
import { formatReadableDate } from '../utils/timeUtils';

interface HomePageProps {
  user: User;
  role: AppRole;
  invitation: Invitation;
  plan: Plan | null;
  onNavigate: (tab: NavTab) => void;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const HomePage: React.FC<HomePageProps> = ({
  user,
  role,
  invitation,
  plan,
  onNavigate,
}) => {
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reflectionInput, setReflectionInput] = useState(invitation.dateReflection ?? '');
  const [editingReflection, setEditingReflection] = useState(false);
  const [savingReflection, setSavingReflection] = useState(false);

  useEffect(() => {
    setReflectionInput(invitation.dateReflection ?? '');
    if (!invitation.dateCompletedAt) {
      setEditingReflection(false);
    }
  }, [invitation.dateReflection, invitation.dateCompletedAt]);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?code=${encodeURIComponent(invitation.linkCode)}`
      : `/?code=${invitation.linkCode}`;

  const handleCopy = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleMarkCompleted = async () => {
    setActionBusy(true);
    setActionError(null);
    try {
      await markDateCompleted(user, invitation);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo marcar la cita como vivida.'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveReflection = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingReflection(true);
    setActionError(null);
    try {
      await saveDateReflection(invitation.invitationId, reflectionInput);
      setEditingReflection(false);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo guardar el recuerdo.'
      );
    } finally {
      setSavingReflection(false);
    }
  };

  const handleStartNextCycle = async (goToPlanning = true) => {
    setActionBusy(true);
    setActionError(null);
    try {
      await startNextOutingCycle(invitation, plan);
      if (goToPlanning) {
        onNavigate('planning');
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo iniciar la siguiente salida.'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleLeaveArchived = async () => {
    setActionBusy(true);
    setActionError(null);
    try {
      await unlinkFromInvitation(user, invitation, role);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo salir del espacio archivado.'
      );
    } finally {
      setActionBusy(false);
    }
  };

  if (invitation.archived) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.38, ease: EASE_OUT_EXPO }}
          className="rounded-3xl bg-white/80 border border-[#29252E]/10 p-6 sm:p-8 text-center space-y-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#F8E8A8]/70 text-[#29252E] mx-auto flex items-center justify-center">
            <Archive className="w-5 h-5" />
          </div>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#29252E]">
            Este espacio fue desvinculado
          </h2>
          <p className="text-sm text-[#29252E]/65 leading-relaxed">
            La persona organizadora cerró este vínculo compartido. Puedes salir para crear uno
            nuevo o unirte con otro código.
          </p>
          {actionError && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-2.5">
              {actionError}
            </p>
          )}
          <motion.button
            type="button"
            disabled={actionBusy}
            whileTap={{ scale: 0.97 }}
            onClick={() => void handleLeaveArchived()}
            className="px-6 py-3 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px] disabled:opacity-60"
          >
            {actionBusy ? 'Saliendo…' : 'Salir de este espacio'}
          </motion.button>
        </motion.div>
      </div>
    );
  }

  const isCompleted = Boolean(invitation.dateCompletedAt);
  const completedCount = invitation.datesCount ?? 0;
  const hasSavedReflection = Boolean(invitation.dateReflection?.trim());

  const stateKey = !invitation.invitedUserId
    ? 'unpaired'
    : isCompleted
      ? 'completed'
      : invitation.status === 'accepted' && invitation.planSent
        ? 'confirmed'
        : `${role}-${invitation.status}`;

  const renderPostDateCard = () => (
    <div className="w-full max-w-md rounded-3xl bg-white/80 border border-[#29252E]/10 p-6 text-center space-y-4 shadow-[0_12px_32px_-20px_rgba(41,37,46,0.16)]">
      <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#29252E]/60">
        <SproutLeafIcon className="w-3.5 h-3.5 text-[#3F7050]" />
        <span>Encuentro realizado · N.º {Math.max(1, completedCount)}</span>
      </div>

      <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#29252E]">
        Gracias por darnos este tiempo
      </h2>

      {plan && (
        <p className="text-xs text-[#29252E]/60">
          {plan.restaurant} · {formatReadableDate(plan.date)}
        </p>
      )}

      {hasSavedReflection && !editingReflection ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
          className="rounded-2xl bg-[#F7F4EF] border border-[#29252E]/8 p-4 space-y-2"
        >
          <p className="font-editorial text-lg italic text-[#29252E]/90 leading-relaxed">
            “{invitation.dateReflection}”
          </p>
          <button
            type="button"
            onClick={() => setEditingReflection(true)}
            className="text-xs font-medium text-[#29252E]/60 hover:text-[#29252E] underline underline-offset-4 min-h-[32px]"
          >
            Editar nota
          </button>
        </motion.div>
      ) : (
        <form onSubmit={(e) => void handleSaveReflection(e)} className="space-y-2.5 text-left">
          <label
            htmlFor="date-reflection-input"
            className="block text-xs font-medium text-[#29252E]/70 text-center"
          >
            Dejen una nota breve sobre lo que hablaron
          </label>
          <textarea
            id="date-reflection-input"
            rows={2}
            maxLength={240}
            value={reflectionInput}
            onChange={(e) => setReflectionInput(e.target.value)}
            placeholder="Algo importante de esta conversación..."
            className="w-full rounded-2xl bg-[#F7F4EF] border border-[#29252E]/12 px-3.5 py-2.5 text-base sm:text-sm text-[#29252E] focus:outline-none focus:border-[#29252E]/35 resize-none"
          />
          <div className="flex items-center justify-end gap-2">
            {editingReflection && (
              <button
                type="button"
                onClick={() => {
                  setReflectionInput(invitation.dateReflection ?? '');
                  setEditingReflection(false);
                }}
                className="px-4 py-2 rounded-full border border-[#29252E]/12 text-xs font-medium text-[#29252E]/70 min-h-[40px]"
              >
                Cancelar
              </button>
            )}
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={savingReflection || !reflectionInput.trim()}
              className="px-4 py-2 rounded-full bg-[#B9D9F5]/75 hover:bg-[#B9D9F5] text-xs font-semibold text-[#29252E] transition min-h-[40px] disabled:opacity-50"
            >
              {savingReflection ? 'Guardando…' : 'Guardar nota'}
            </motion.button>
          </div>
        </form>
      )}

      <div className="pt-2 border-t border-[#29252E]/10 space-y-3">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#29252E]/50">
          ¿Qué sigue ahora?
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => onNavigate('wall')}
            className="px-3.5 py-2.5 rounded-2xl bg-[#F7F4EF] hover:bg-[#F8E8A8]/45 border border-[#29252E]/10 text-xs font-medium text-[#29252E] transition inline-flex items-center justify-center gap-1.5 min-h-[44px]"
          >
            <PaperNoteIcon className="w-3.5 h-3.5" />
            <span>Ir a notas</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => onNavigate('distractions')}
            className="px-3.5 py-2.5 rounded-2xl bg-[#F7F4EF] hover:bg-[#D5C2F0]/45 border border-[#29252E]/10 text-xs font-medium text-[#29252E] transition inline-flex items-center justify-center gap-1.5 min-h-[44px]"
          >
            <ButterflyNavIcon className="w-3.5 h-3.5" />
            <span>Minijuegos</span>
          </motion.button>
        </div>

        {role === 'organizer' ? (
          <motion.button
            type="button"
            disabled={actionBusy}
            whileTap={{ scale: 0.97 }}
            onClick={() => void handleStartNextCycle(true)}
            className="w-full px-6 py-3 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition inline-flex items-center justify-center gap-2 min-h-[48px] disabled:opacity-60"
          >
            <DateLeafIcon className="w-4 h-4" />
            <span>{actionBusy ? 'Preparando…' : 'Dejar abierta otra invitación'}</span>
          </motion.button>
        ) : (
          <div className="space-y-2">
            {plan && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigate('letter')}
                className="w-full px-5 py-2.5 rounded-full border border-[#29252E]/15 bg-white text-xs font-medium text-[#29252E] hover:bg-[#F7F4EF] transition inline-flex items-center justify-center gap-1.5 min-h-[42px]"
              >
                <SealedLetterIcon className="w-3.5 h-3.5" />
                <span>Volver a leer la invitación</span>
              </motion.button>
            )}
            <p className="text-xs text-[#29252E]/55">
              Si algún día hace falta volver a hablar, aquí voy a estar.
            </p>
          </div>
        )}
      </div>
    </div>
  );

  const renderConfirmedUpcomingCard = () => (
    <div className="w-full max-w-md rounded-3xl bg-white/80 border border-[#29252E]/10 p-6 text-center space-y-4">
      <p className="text-[11px] uppercase tracking-[0.18em] text-[#29252E]/55">
        Encuentro confirmado · Invitación enviada
      </p>

      {plan ? (
        <>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#29252E]">
            {plan.restaurant}
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[#29252E]/70">
            <span className="inline-flex items-center gap-1 capitalize">
              <SunDialIcon className="w-3.5 h-3.5" />
              {formatReadableDate(plan.date)} · {plan.time}
            </span>
            <span className="inline-flex items-center gap-1">
              <CompassPointIcon className="w-3.5 h-3.5" />
              {plan.meetingPoint}
            </span>
          </div>
        </>
      ) : (
        <h2 className="font-editorial text-2xl font-semibold text-[#29252E]">
          Todo listo para vernos y hablar
        </h2>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => onNavigate('letter')}
          className="flex-1 px-5 py-3 rounded-full bg-[#B9D9F5]/75 hover:bg-[#B9D9F5] text-xs sm:text-sm font-semibold text-[#29252E] transition inline-flex items-center justify-center gap-2 min-h-[46px]"
        >
          <SealedLetterIcon className="w-4 h-4" />
          <span>Abrir invitación</span>
        </motion.button>

        {role === 'organizer' && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => onNavigate('planning')}
            className="flex-1 px-5 py-3 rounded-full border border-[#29252E]/15 bg-white hover:bg-[#F7F4EF] text-xs sm:text-sm font-medium text-[#29252E] transition inline-flex items-center justify-center gap-2 min-h-[46px]"
          >
            <DateLeafIcon className="w-4 h-4" />
            <span>Detalles</span>
          </motion.button>
        )}
      </div>

      <div className="pt-2 border-t border-[#29252E]/8">
        <motion.button
          type="button"
          disabled={actionBusy}
          whileTap={{ scale: 0.97 }}
          onClick={() => void handleMarkCompleted()}
          className="w-full px-5 py-2.5 rounded-full bg-[#F8E8A8] hover:brightness-95 text-xs font-semibold text-[#29252E] transition inline-flex items-center justify-center gap-2 min-h-[44px] disabled:opacity-60"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{actionBusy ? 'Actualizando…' : 'Ya nos vimos'}</span>
        </motion.button>
      </div>
    </div>
  );

  return (
    <div className="max-w-xl mx-auto flex flex-col items-center">
      <Counter invitation={invitation} role={role} />

      <motion.div
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.18, ease: EASE_OUT_EXPO }}
        className="w-16 h-px bg-[#29252E]/12 my-4 origin-center"
      />

      {actionError && (
        <p className="mb-4 max-w-md w-full text-center text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-2.5">
          {actionError}
        </p>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={stateKey}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
          className="w-full flex flex-col items-center"
        >
          {role === 'guest' && (
            <div className="w-full flex flex-col items-center space-y-5">
              {invitation.contextNote && (
                <p className="font-editorial text-xl sm:text-2xl italic text-center text-[#29252E]/85 max-w-md leading-relaxed mt-2">
                  “{invitation.contextNote}”
                </p>
              )}

              {isCompleted ? (
                renderPostDateCard()
              ) : invitation.planSent ? (
                renderConfirmedUpcomingCard()
              ) : (
                <>
                  <AcceptanceButton user={user} invitation={invitation} />
                  {invitation.status === 'accepted' && (
                    <p className="text-xs text-[#29252E]/55 text-center max-w-sm">
                      {completedCount > 0
                        ? `Nos hemos visto ${completedCount} ${completedCount === 1 ? 'vez' : 'veces'}. Estoy preparando los detalles para volver a vernos…`
                        : 'Ya recibí tu sí; estoy preparando el lugar y la hora para hablar con calma…'}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {role === 'organizer' && (
            <div className="w-full max-w-md mt-2 space-y-5 flex flex-col items-center">
              {!invitation.invitedUserId ? (
                <div className="w-full rounded-3xl bg-white/75 border border-[#29252E]/10 p-6 text-center space-y-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-[#29252E]/50">
                    Esperando vinculación
                  </p>
                  <h2 className="font-editorial text-2xl font-semibold text-[#29252E]">
                    Comparte este código con ella
                  </h2>
                  <p className="text-xs text-[#29252E]/65 leading-relaxed">
                    En lugar de insistir cada día, cuando decida entrar podrá decidir libremente si quiere salir a hablar.
                  </p>

                  <div className="py-3 px-5 rounded-2xl bg-[#F7F4EF] border border-[#29252E]/10 inline-flex items-center gap-3">
                    <span className="font-mono text-xl tracking-[0.22em] font-semibold text-[#29252E]">
                      {invitation.linkCode}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => void handleCopy(invitation.linkCode, 'code')}
                      className="flex-1 py-2.5 px-4 rounded-2xl border border-[#29252E]/12 bg-white text-xs font-medium text-[#29252E] hover:bg-[#F7F4EF] transition inline-flex items-center justify-center gap-1.5 min-h-[44px]"
                    >
                      {copiedType === 'code' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedType === 'code' ? 'Código copiado' : 'Copiar código'}</span>
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => void handleCopy(shareUrl, 'link')}
                      className="flex-1 py-2.5 px-4 rounded-2xl bg-[#F8E8A8] text-xs font-semibold text-[#29252E] hover:brightness-95 transition inline-flex items-center justify-center gap-1.5 min-h-[44px]"
                    >
                      {copiedType === 'link' ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                      <span>{copiedType === 'link' ? 'Enlace copiado' : 'Copiar enlace'}</span>
                    </motion.button>
                  </div>
                </div>
              ) : isCompleted ? (
                renderPostDateCard()
              ) : invitation.status === 'accepted' && invitation.planSent ? (
                renderConfirmedUpcomingCard()
              ) : (
                <div className="w-full rounded-3xl bg-white/75 border border-[#29252E]/10 p-6 text-center space-y-4">
                  <p className="text-xs text-[#29252E]/55">
                    Vinculado con{' '}
                    <span className="font-medium text-[#29252E]">
                      {invitation.invitedName || 'Invitada'}
                    </span>
                    {completedCount > 0 ? ` · Encuentros realizados: ${completedCount}` : ''}
                  </p>

                  {invitation.status === 'pending' && (
                    <>
                      <h2 className="font-editorial text-2xl font-semibold text-[#29252E]">
                        La puerta sigue abierta
                      </h2>
                      <p className="text-xs text-[#29252E]/65 leading-relaxed">
                        Sin insistir todos los días: cuando ella lo decida, podrá tocar «Sí, tengamos una cita» desde su pantalla.
                      </p>
                    </>
                  )}

                  {invitation.status === 'accepted' && (
                    <>
                      <p className="text-xs uppercase tracking-[0.2em] text-[#29252E]/60">
                        SÍ, TENGAMOS UNA CITA
                      </p>
                      <h2 className="font-editorial text-3xl font-semibold text-[#29252E]">
                        {completedCount > 0
                          ? '¿Preparamos el próximo encuentro?'
                          : 'Aceptó salir a conversar'}
                      </h2>
                      <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => onNavigate('planning')}
                          className="px-6 py-3 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition inline-flex items-center justify-center gap-2 min-h-[48px]"
                        >
                          <DateLeafIcon className="w-4 h-4" />
                          <span>{plan ? 'Continuar borrador' : 'Preparar encuentro'}</span>
                        </motion.button>
                      </div>
                    </>
                  )}

                  {invitation.status === 'declined' && (
                    <>
                      <h2 className="font-editorial text-2xl font-medium text-[#29252E]">
                        Hoy prefiere no hablar todavía
                      </h2>
                      <p className="text-xs text-[#29252E]/65 leading-relaxed">
                        Su decisión queda respetada sin presiones. El contador sigue marcando el tiempo desde la separación.
                      </p>
                      <motion.button
                        type="button"
                        disabled={actionBusy}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => void handleStartNextCycle(true)}
                        className="px-5 py-2.5 rounded-full bg-[#F8E8A8] text-xs font-semibold text-[#29252E] hover:brightness-95 transition inline-flex items-center justify-center gap-1.5 min-h-[44px] disabled:opacity-60"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{actionBusy ? 'Reabriendo…' : 'Dejar abierta otra invitación'}</span>
                      </motion.button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <NotificationPermissionBanner uid={user.uid} email={user.email} role={role} />

      <div className="mt-10 max-w-md mx-auto px-2 text-center">
        <div className="w-10 h-px bg-[#29252E]/12 mx-auto mb-4" />
        <p className="font-editorial text-[15px] sm:text-base text-[#29252E]/68 leading-relaxed">
          El tiempo sigue pasando y cada día en silencio parece estirarse como si guardara
          estaciones enteras. Dejo de buscarte a diario para que este reloj corra en paz hasta
          cuando decidas hablar, sabiendo en cada hora que pasa lo cierto de esta frase:{' '}
          <span className="italic font-semibold text-[#29252E]/90">
            Un día sin ti dura tres otoños
          </span>
        </p>
      </div>

      <p
        aria-label="Dedicatoria discreta"
        className="mt-6 pb-2 text-center font-editorial italic text-[11px] tracking-[0.14em] text-[#29252E]/26 select-none"
      >
        Maria Fernanda Villegas
      </p>
    </div>
  );
};
