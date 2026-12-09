import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  LogOut,
  ShieldAlert,
  Smartphone,
  Unlink2,
  UserRound,
  Vibrate,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DateLeafIcon, SunDialIcon } from './BotanicalIcons';
import {
  isHapticsEnabled,
  isSoundEnabled,
  playSoftNote,
  setHapticsEnabled,
  setSoundEnabled,
  triggerHaptic,
} from '../games/soundEffects';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  markDateCompleted,
  startNextOutingCycle,
  unlinkFromInvitation,
  updateCounterStartTimestamp,
  updateUserDisplayName,
} from '../services/invitationService';
import {
  getBrowserNotificationStatus,
  isRunningInIframe,
  requestAndRegisterNotifications,
  subscribeNotificationPermissionChange,
  type NotificationSupportStatus,
} from '../services/notificationsService';
import type { AppRole, Invitation, NavTab, Plan, UserProfile } from '../types';
import {
  calculateElapsedParts,
  padTwoDigits,
  parseLocalDateAndTime,
  toLocalDateInputValue,
  toLocalTimeWithSecondsInputValue,
} from '../utils/timeUtils';
import { MobileInstallGuideModal } from './PWAInstallButton';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  user: User;
  profile: UserProfile | null;
  role: AppRole | null;
  invitation: Invitation | null;
  plan?: Plan | null;
  onNavigate?: (tab: NavTab) => void;
  onLogOut: () => void;
}

const MinimalSwitch: React.FC<{
  checked: boolean;
  onToggle: () => void;
  label: string;
}> = ({ checked, onToggle, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onToggle}
    className="min-h-[44px] min-w-[52px] flex items-center justify-end shrink-0 cursor-pointer"
  >
    <span
      className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
        checked ? 'bg-[#F8E8A8] border border-[#29252E]/15' : 'bg-[#29252E]/12'
      }`}
    >
      <span
        className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </span>
  </button>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  user,
  profile,
  role,
  invitation,
  plan = null,
  onNavigate,
  onLogOut,
}) => {
  const [nameInput, setNameInput] = useState(profile?.displayName || user.displayName || '');
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);

  const [notifStatus, setNotifStatus] = useState<NotificationSupportStatus>(() =>
    getBrowserNotificationStatus()
  );
  const [requestingNotif, setRequestingNotif] = useState(false);

  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [hapticsOn, setHapticsOn] = useState<boolean>(() => isHapticsEnabled());
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);

  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [unlinkAcknowledged, setUnlinkAcknowledged] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [cycleBusy, setCycleBusy] = useState(false);
  const [linkActionError, setLinkActionError] = useState<string | null>(null);

  const [refDateInput, setRefDateInput] = useState(() =>
    invitation ? toLocalDateInputValue(invitation.startTimestamp.toDate()) : ''
  );
  const [refTimeInput, setRefTimeInput] = useState(() =>
    invitation ? toLocalTimeWithSecondsInputValue(invitation.startTimestamp.toDate()) : '00:00:00'
  );
  const [savingCounterDate, setSavingCounterDate] = useState(false);
  const [counterDateFeedback, setCounterDateFeedback] = useState<string | null>(null);

  const { isInstallable, isInstalled, isInstalling, install } = usePWAInstall();
  const inIframe = isRunningInIframe();

  useEffect(() => {
    if (open) {
      setNameInput(profile?.displayName || user.displayName || '');
      setNameFeedback(null);
      setSoundOn(isSoundEnabled());
      setHapticsOn(isHapticsEnabled());
      setNotifStatus(getBrowserNotificationStatus());
      setConfirmUnlink(false);
      setUnlinkAcknowledged(false);
      setLinkActionError(null);
      setCounterDateFeedback(null);
      if (invitation?.startTimestamp) {
        const currentStart = invitation.startTimestamp.toDate();
        setRefDateInput(toLocalDateInputValue(currentStart));
        setRefTimeInput(toLocalTimeWithSecondsInputValue(currentStart));
      }
    }
  }, [open, profile?.displayName, user.displayName, invitation?.startTimestamp]);

  useEffect(() => {
    return subscribeNotificationPermissionChange(setNotifStatus);
  }, []);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameFeedback('Ingresa un nombre válido.');
      return;
    }
    setSavingName(true);
    setNameFeedback(null);
    try {
      await updateUserDisplayName(user.uid, trimmed);
      setNameFeedback('Nombre actualizado.');
    } catch {
      setNameFeedback('No se pudo actualizar el nombre.');
    } finally {
      setSavingName(false);
    }
  };

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      playSoftNote(587.33, 0.12);
    }
  };

  const handleToggleHaptics = () => {
    const next = !hapticsOn;
    setHapticsOn(next);
    setHapticsEnabled(next);
    if (next) {
      triggerHaptic(22);
    }
  };

  const handleEnableNotifications = async () => {
    setRequestingNotif(true);
    try {
      const res = await requestAndRegisterNotifications(user.uid, user.email);
      setNotifStatus(res.permission);
    } finally {
      setRequestingNotif(false);
    }
  };

  const handleMobileDownload = async () => {
    if (isInstalled) return;
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted' || outcome === 'dismissed') {
        return;
      }
    }
    setShowInstallGuide(true);
  };

  const partnerName =
    role === 'organizer'
      ? invitation?.invitedName || null
      : role === 'guest'
        ? invitation?.organizerName || null
        : null;

  const isPaired = Boolean(invitation && invitation.invitedUserId);
  const completedCount = invitation?.datesCount ?? 0;

  const invitationStatusLabel = !invitation
    ? 'Sin vínculo activo'
    : invitation.archived
      ? 'Desvinculado'
      : invitation.dateCompletedAt
        ? 'Encuentro realizado'
        : invitation.status === 'accepted'
          ? 'Aceptada'
          : invitation.status === 'declined'
            ? 'Por ahora no'
            : 'Puerta abierta';

  const inviteShareUrl =
    invitation?.linkCode && typeof window !== 'undefined'
      ? `${window.location.origin}/?code=${encodeURIComponent(invitation.linkCode)}`
      : '';

  const handleCopyLinkCode = async () => {
    if (!invitation?.linkCode) return;
    try {
      await navigator.clipboard.writeText(invitation.linkCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopyInviteUrl = async () => {
    if (!inviteShareUrl) return;
    try {
      await navigator.clipboard.writeText(inviteShareUrl);
      setCopiedInviteLink(true);
      window.setTimeout(() => setCopiedInviteLink(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleMarkDateDone = async () => {
    if (!invitation) return;
    setCycleBusy(true);
    setLinkActionError(null);
    try {
      await markDateCompleted(user, invitation);
    } catch (err) {
      setLinkActionError(
        err instanceof Error ? err.message : 'No se pudo actualizar el estado de la cita.'
      );
    } finally {
      setCycleBusy(false);
    }
  };

  const handlePlanNextDate = async () => {
    if (!invitation) return;
    setCycleBusy(true);
    setLinkActionError(null);
    try {
      await startNextOutingCycle(invitation, plan);
      onClose();
      onNavigate?.('planning');
    } catch (err) {
      setLinkActionError(
        err instanceof Error ? err.message : 'No se pudo iniciar la siguiente cita.'
      );
    } finally {
      setCycleBusy(false);
    }
  };

  const handleUnlink = async () => {
    if (!invitation || !role || !unlinkAcknowledged) return;
    setUnlinking(true);
    setLinkActionError(null);
    try {
      await unlinkFromInvitation(user, invitation, role);
      setConfirmUnlink(false);
      setUnlinkAcknowledged(false);
      onClose();
    } catch (err) {
      setLinkActionError(
        err instanceof Error ? err.message : 'No se pudo desvincular los perfiles.'
      );
    } finally {
      setUnlinking(false);
    }
  };

  const parsedPreviewDate = parseLocalDateAndTime(refDateInput, refTimeInput);
  const previewElapsed = parsedPreviewDate ? calculateElapsedParts(parsedPreviewDate) : null;

  const handleUseNowReference = () => {
    const now = new Date();
    setRefDateInput(toLocalDateInputValue(now));
    setRefTimeInput(toLocalTimeWithSecondsInputValue(now));
    setCounterDateFeedback(null);
  };

  const handleSaveCounterDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invitation) return;
    const parsed = parseLocalDateAndTime(refDateInput, refTimeInput);
    if (!parsed) {
      setCounterDateFeedback('Selecciona una fecha y hora exacta válidas.');
      return;
    }
    setSavingCounterDate(true);
    setCounterDateFeedback(null);
    try {
      await updateCounterStartTimestamp(invitation.invitationId, parsed);
      setCounterDateFeedback('Fecha de referencia guardada y sincronizada.');
    } catch {
      setCounterDateFeedback('No se pudo actualizar la fecha del contador.');
    } finally {
      setSavingCounterDate(false);
    }
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#29252E]/35 backdrop-blur-xs p-0 sm:p-4"
            onClick={onClose}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="settings-modal-title"
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.98 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#F7F4EF] border border-[#29252E]/10 p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl text-left"
            >
              <div className="w-10 h-1 rounded-full bg-[#29252E]/15 mx-auto mb-3 sm:hidden" />

              <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#29252E]/8">
                <div>
                  <h2
                    id="settings-modal-title"
                    className="font-editorial text-2xl sm:text-3xl font-semibold text-[#29252E]"
                  >
                    Configuración
                  </h2>
                  <p className="text-xs text-[#29252E]/50">
                    Perfil, vínculo y preferencias
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar configuración"
                  className="p-2 rounded-full hover:bg-[#29252E]/5 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="divide-y divide-[#29252E]/8">
                {/* 1. Perfil */}
                <section className="py-5 space-y-3">
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-[#29252E]/60 uppercase tracking-[0.16em]">
                    <UserRound className="w-3.5 h-3.5" />
                    <span>Tu perfil</span>
                  </div>

                  <form onSubmit={(e) => void handleSaveName(e)} className="flex gap-2">
                    <input
                      type="text"
                      maxLength={80}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="Tu nombre"
                      aria-label="Nombre visible"
                      className="flex-1 min-w-0 rounded-2xl bg-white/80 border border-[#29252E]/10 px-3.5 py-2.5 text-base sm:text-sm text-[#29252E] focus:outline-none focus:border-[#29252E]/35"
                    />
                    <button
                      type="submit"
                      disabled={savingName}
                      className="px-4 py-2.5 rounded-2xl bg-[#F8E8A8] text-xs font-semibold text-[#29252E] hover:brightness-95 transition min-h-[44px] whitespace-nowrap shrink-0"
                    >
                      {savingName ? 'Guardando…' : 'Guardar'}
                    </button>
                  </form>

                  {nameFeedback && (
                    <p className="text-xs text-[#29252E]/70">{nameFeedback}</p>
                  )}

                  {user.email && (
                    <p className="text-xs text-[#29252E]/50 truncate">{user.email}</p>
                  )}
                </section>

                {/* 2. Preferencias */}
                <section className="py-5 space-y-2">
                  <p className="text-[11px] font-semibold text-[#29252E]/60 uppercase tracking-[0.16em] mb-2">
                    Preferencias
                  </p>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="p-2 rounded-xl bg-white/75 border border-[#29252E]/8 shrink-0">
                        {soundOn ? (
                          <Volume2 className="w-4 h-4 text-[#29252E]" />
                        ) : (
                          <VolumeX className="w-4 h-4 text-[#29252E]/45" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#29252E]">Sonidos suaves</p>
                        <p className="text-xs text-[#29252E]/50">
                          {soundOn ? 'Activados en minijuegos' : 'Silenciados'}
                        </p>
                      </div>
                    </div>
                    <MinimalSwitch
                      checked={soundOn}
                      onToggle={handleToggleSound}
                      label="Alternar sonidos en minijuegos"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="p-2 rounded-xl bg-white/75 border border-[#29252E]/8 shrink-0">
                        <Vibrate
                          className={`w-4 h-4 ${
                            hapticsOn ? 'text-[#29252E]' : 'text-[#29252E]/45'
                          }`}
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#29252E]">Vibración táctil</p>
                        <p className="text-xs text-[#29252E]/50">
                          {hapticsOn ? 'Respuesta háptica activa' : 'Desactivada'}
                        </p>
                      </div>
                    </div>
                    <MinimalSwitch
                      checked={hapticsOn}
                      onToggle={handleToggleHaptics}
                      label="Alternar vibración táctil"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="p-2 rounded-xl bg-white/75 border border-[#29252E]/8 shrink-0">
                        {notifStatus === 'denied' || notifStatus === 'unsupported' ? (
                          <BellOff className="w-4 h-4 text-[#29252E]/50" />
                        ) : (
                          <Bell className="w-4 h-4 text-[#29252E]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#29252E]">Notificaciones</p>
                        <p className="text-xs text-[#29252E]/50 truncate">
                          {notifStatus === 'granted'
                            ? 'Activadas en este dispositivo'
                            : notifStatus === 'denied' && inIframe
                              ? 'Avisos internos activos'
                              : notifStatus === 'denied'
                                ? 'Bloqueadas en el navegador'
                                : notifStatus === 'unsupported'
                                  ? 'Solo avisos dentro de la app'
                                  : 'Pendiente de permiso'}
                        </p>
                      </div>
                    </div>

                    {notifStatus === 'default' && (
                      <button
                        type="button"
                        disabled={requestingNotif}
                        onClick={() => void handleEnableNotifications()}
                        className="px-3.5 py-2 rounded-full bg-[#B9D9F5]/75 hover:bg-[#B9D9F5] text-xs font-medium text-[#29252E] transition min-h-[38px] whitespace-nowrap shrink-0"
                      >
                        {requestingNotif ? 'Activando…' : 'Activar'}
                      </button>
                    )}

                    {notifStatus === 'denied' && inIframe && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(window.location.href).then(() => {
                            setCopiedUrl(true);
                            window.setTimeout(() => setCopiedUrl(false), 2000);
                          });
                        }}
                        className="px-3 py-2 rounded-full bg-[#F8E8A8] text-xs font-medium text-[#29252E] transition min-h-[38px] whitespace-nowrap shrink-0"
                      >
                        {copiedUrl ? 'Copiado' : 'Abrir fuera'}
                      </button>
                    )}

                    {notifStatus === 'denied' && !inIframe && (
                      <button
                        type="button"
                        disabled={requestingNotif}
                        onClick={() => void handleEnableNotifications()}
                        className="px-3 py-2 rounded-full bg-[#F8E8A8] text-xs font-medium text-[#29252E] transition min-h-[38px] whitespace-nowrap shrink-0"
                      >
                        {requestingNotif ? 'Revisando…' : 'Comprobar'}
                      </button>
                    )}

                    {notifStatus === 'granted' && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#29252E]/60 pr-1 shrink-0">
                        <Check className="w-3.5 h-3.5" /> Listo
                      </span>
                    )}
                  </div>

                  {!isInstalled && (
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="p-2 rounded-xl bg-white/75 border border-[#29252E]/8 shrink-0">
                          <Smartphone className="w-4 h-4 text-[#29252E]" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#29252E]">App en el teléfono</p>
                          <p className="text-xs text-[#29252E]/50">
                            Acceso directo en pantalla de inicio
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isInstalling}
                        onClick={() => void handleMobileDownload()}
                        className="px-3.5 py-2 rounded-full bg-[#F8E8A8] text-xs font-semibold text-[#29252E] hover:brightness-95 transition min-h-[38px] whitespace-nowrap shrink-0 disabled:opacity-60"
                      >
                        {isInstalling ? 'Instalando…' : 'Instalar'}
                      </button>
                    </div>
                  )}
                </section>

                {/* 2b. Fecha exacta del contador compartido */}
                {invitation && role && !invitation.archived && (
                  <section className="py-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[11px] font-semibold text-[#29252E]/60 uppercase tracking-[0.16em]">
                        <SunDialIcon className="w-3.5 h-3.5" />
                        <span>Inicio del contador</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleUseNowReference}
                        className="text-[11px] font-medium text-[#29252E]/65 hover:text-[#29252E] underline underline-offset-4 py-1"
                      >
                        Usar ahora
                      </button>
                    </div>

                    <form onSubmit={(e) => void handleSaveCounterDate(e)} className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="min-w-0">
                          <label
                            htmlFor="settings-counter-date"
                            className="block text-[11px] text-[#29252E]/55 mb-1"
                          >
                            Fecha
                          </label>
                          <input
                            id="settings-counter-date"
                            type="date"
                            value={refDateInput}
                            onChange={(e) => {
                              setRefDateInput(e.target.value);
                              setCounterDateFeedback(null);
                            }}
                            className="w-full min-w-0 rounded-2xl bg-white/80 border border-[#29252E]/10 px-3 py-2 text-base sm:text-xs text-[#29252E] focus:outline-none focus:border-[#29252E]/35"
                            required
                          />
                        </div>

                        <div className="min-w-0">
                          <label
                            htmlFor="settings-counter-time"
                            className="block text-[11px] text-[#29252E]/55 mb-1"
                          >
                            Hora exacta
                          </label>
                          <input
                            id="settings-counter-time"
                            type="time"
                            step="1"
                            value={refTimeInput}
                            onChange={(e) => {
                              setRefTimeInput(e.target.value);
                              setCounterDateFeedback(null);
                            }}
                            className="w-full min-w-0 rounded-2xl bg-white/80 border border-[#29252E]/10 px-3 py-2 text-base sm:text-xs text-[#29252E] tabular-nums focus:outline-none focus:border-[#29252E]/35"
                            required
                          />
                        </div>
                      </div>

                      {previewElapsed && (
                        <p className="text-[11px] text-[#29252E]/60 tabular-nums">
                          {previewElapsed.isFuture
                            ? 'Esa fecha está en el futuro; el contador permanecerá en 00 hasta entonces.'
                            : `Tiempo calculado: ${previewElapsed.days}d · ${padTwoDigits(previewElapsed.hours)}h · ${padTwoDigits(previewElapsed.minutes)}m · ${padTwoDigits(previewElapsed.seconds)}s`}
                        </p>
                      )}

                      {counterDateFeedback && (
                        <p className="text-xs text-[#29252E]/75">{counterDateFeedback}</p>
                      )}

                      <button
                        type="submit"
                        disabled={savingCounterDate}
                        className="w-full py-2.5 px-4 rounded-2xl bg-[#F8E8A8] hover:brightness-95 text-xs font-semibold text-[#29252E] transition min-h-[42px] disabled:opacity-60"
                      >
                        {savingCounterDate ? 'Guardando fecha…' : 'Guardar fecha y hora'}
                      </button>
                    </form>
                  </section>
                )}

                {/* 3. Vínculo entre perfiles y desvinculación segura */}
                <section className="py-5 space-y-3">
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-[#29252E]/60 uppercase tracking-[0.16em]">
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Vínculo entre perfiles</span>
                  </div>

                  {!invitation || !role ? (
                    <p className="text-xs text-[#29252E]/60 leading-relaxed">
                      No hay perfiles vinculados todavía. Usa un código de invitación para conectar ambos perfiles.
                    </p>
                  ) : (
                    <div className="rounded-2xl bg-white/75 border border-[#29252E]/8 p-4 space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#29252E]/55">Conectado con</span>
                        <span className="font-semibold text-[#29252E] truncate max-w-[190px]">
                          {partnerName || 'Esperando invitada'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[#29252E]/70">
                        <span>
                          {role === 'organizer' ? 'Organizador' : 'Invitada'} · {invitationStatusLabel}
                        </span>
                        {completedCount > 0 && (
                          <span className="tabular-nums font-medium text-[#29252E]">
                            {completedCount} {completedCount === 1 ? 'encuentro' : 'encuentros'}
                          </span>
                        )}
                      </div>

                      {!isPaired && role === 'organizer' && (
                        <div className="pt-2 border-t border-[#29252E]/8 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono tracking-widest text-[#29252E] font-semibold">
                              {invitation.linkCode}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyLinkCode()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F8E8A8] text-[#29252E] font-medium hover:brightness-95 transition min-h-[34px]"
                            >
                              {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              <span>{copiedCode ? 'Copiado' : 'Copiar código'}</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleCopyInviteUrl()}
                            className="w-full py-2 px-3 rounded-xl border border-[#29252E]/10 bg-[#F7F4EF] hover:bg-white text-[#29252E] font-medium transition inline-flex items-center justify-center gap-1.5 min-h-[38px]"
                          >
                            {copiedInviteLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                            <span>
                              {copiedInviteLink ? 'Enlace directo copiado' : 'Copiar enlace directo'}
                            </span>
                          </button>
                        </div>
                      )}

                      {!invitation.archived &&
                        invitation.status === 'accepted' &&
                        invitation.planSent &&
                        !invitation.dateCompletedAt && (
                          <button
                            type="button"
                            disabled={cycleBusy}
                            onClick={() => void handleMarkDateDone()}
                            className="w-full py-2.5 px-3 rounded-xl bg-[#F8E8A8] hover:brightness-95 text-[#29252E] font-semibold transition inline-flex items-center justify-center gap-1.5 min-h-[40px] disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{cycleBusy ? 'Guardando…' : 'Marcar encuentro realizado'}</span>
                          </button>
                        )}

                      {!invitation.archived &&
                        role === 'organizer' &&
                        (Boolean(invitation.dateCompletedAt) || invitation.status === 'declined') && (
                          <button
                            type="button"
                            disabled={cycleBusy}
                            onClick={() => void handlePlanNextDate()}
                            className="w-full py-2.5 px-3 rounded-xl bg-[#B9D9F5]/75 hover:bg-[#B9D9F5] text-[#29252E] font-semibold transition inline-flex items-center justify-center gap-1.5 min-h-[40px] disabled:opacity-60"
                          >
                            <DateLeafIcon className="w-3.5 h-3.5" />
                            <span>{cycleBusy ? 'Abriendo…' : 'Dejar abierta otra invitación'}</span>
                          </button>
                        )}

                      {linkActionError && (
                        <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                          {linkActionError}
                        </p>
                      )}

                      <div className="pt-2 border-t border-[#29252E]/8">
                        {!confirmUnlink ? (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmUnlink(true);
                              setUnlinkAcknowledged(false);
                              setLinkActionError(null);
                            }}
                            className="w-full py-2 px-3 rounded-xl border border-rose-200/80 bg-rose-50/50 hover:bg-rose-50 text-rose-700 font-medium transition inline-flex items-center justify-center gap-1.5 min-h-[42px]"
                          >
                            <Unlink2 className="w-3.5 h-3.5" />
                            <span>Desvincular perfiles</span>
                          </button>
                        ) : (
                          <div className="rounded-xl bg-rose-50/90 border border-rose-200 p-3.5 space-y-3">
                            <div className="flex items-start gap-2 text-rose-900">
                              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                              <div>
                                <p className="font-semibold">
                                  Confirmar desvinculación
                                </p>
                                <p className="text-[11px] text-rose-800/80 leading-relaxed mt-0.5">
                                  {role === 'organizer'
                                    ? 'Se cerrará este espacio actual y volverás al inicio para emparejar un nuevo código.'
                                    : 'Saldrás de este espacio y volverás al inicio para ingresar otro código o crear uno nuevo.'}
                                </p>
                              </div>
                            </div>

                            <label className="flex items-start gap-2 cursor-pointer text-[11px] text-rose-900 select-none">
                              <input
                                type="checkbox"
                                checked={unlinkAcknowledged}
                                onChange={(e) => setUnlinkAcknowledged(e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-rose-300 accent-rose-600 shrink-0"
                              />
                              <span>
                                Entiendo que ambos perfiles dejarán de compartir este espacio actual.
                              </span>
                            </label>

                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={unlinking}
                                onClick={() => {
                                  setConfirmUnlink(false);
                                  setUnlinkAcknowledged(false);
                                }}
                                className="flex-1 py-2 px-3 rounded-xl bg-white border border-[#29252E]/12 text-[#29252E] font-medium min-h-[40px]"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                disabled={unlinking || !unlinkAcknowledged}
                                onClick={() => void handleUnlink()}
                                className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold min-h-[40px] disabled:opacity-45"
                              >
                                {unlinking ? 'Desvinculando…' : 'Desvincular'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </section>

                {/* 4. Sesión y cierre */}
                <section className="pt-4 space-y-5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLogOut();
                    }}
                    className="w-full py-3 rounded-2xl border border-[#29252E]/12 bg-white/70 hover:bg-white text-sm font-medium text-[#29252E] transition inline-flex items-center justify-center gap-2 min-h-[46px]"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Cerrar sesión</span>
                  </button>

                  <p className="px-2 text-center font-editorial text-sm text-[#29252E]/58 leading-relaxed">
                    El tiempo sigue pasando y cada día en silencio parece estirarse en estaciones
                    enteras. Dejo este reloj corriendo en paz hasta que quieras hablar:{' '}
                    <span className="italic font-semibold text-[#29252E]/85">
                      Un día sin ti dura tres otoños
                    </span>
                  </p>
                </section>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <MobileInstallGuideModal
        open={showInstallGuide}
        onClose={() => setShowInstallGuide(false)}
      />
    </>
  );
};
