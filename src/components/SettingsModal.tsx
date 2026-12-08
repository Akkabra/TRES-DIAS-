import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellOff,
  CalendarHeart,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  LogOut,
  Smartphone,
  Unlink2,
  UserRound,
  Vibrate,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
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
  const [unlinking, setUnlinking] = useState(false);
  const [cycleBusy, setCycleBusy] = useState(false);
  const [linkActionError, setLinkActionError] = useState<string | null>(null);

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
      setLinkActionError(null);
    }
  }, [open, profile?.displayName, user.displayName]);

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
      ? 'Espacio desvinculado'
      : invitation.dateCompletedAt
        ? 'Cita realizada'
        : invitation.status === 'accepted'
          ? 'Invitación aceptada'
          : invitation.status === 'declined'
            ? 'Invitación declinada'
            : 'Pendiente de respuesta';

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
    if (!invitation || !role) return;
    setUnlinking(true);
    setLinkActionError(null);
    try {
      await unlinkFromInvitation(user, invitation, role);
      setConfirmUnlink(false);
      onClose();
    } catch (err) {
      setLinkActionError(
        err instanceof Error ? err.message : 'No se pudo desvincular este espacio.'
      );
    } finally {
      setUnlinking(false);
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
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.98 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#F7F4EF] border border-[#29252E]/10 p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl text-left"
            >
              <div className="w-10 h-1 rounded-full bg-[#29252E]/15 mx-auto mb-3 sm:hidden" />
              <div className="flex items-center justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#29252E]">
                    Configuración
                  </h2>
                  <p className="text-xs text-[#29252E]/55">
                    Preferencias de tu perfil, vínculo y dispositivo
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

              <div className="space-y-6">
                {/* 1. Perfil */}
                <div className="space-y-3 pb-5 border-b border-[#29252E]/10">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#29252E]/75 uppercase tracking-wider">
                    <UserRound className="w-3.5 h-3.5" />
                    <span>Perfil</span>
                  </div>

                  <form onSubmit={(e) => void handleSaveName(e)} className="flex gap-2">
                    <input
                      type="text"
                      maxLength={80}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="Tu nombre"
                      aria-label="Nombre visible"
                      className="flex-1 min-w-0 rounded-2xl bg-white/80 border border-[#29252E]/12 px-3.5 py-2.5 text-base sm:text-sm text-[#29252E] focus:outline-none focus:border-[#29252E]/40"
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
                    <p className="text-xs text-[#29252E]/60 pt-1">Cuenta: {user.email}</p>
                  )}
                </div>

                {/* 2. Estado del vínculo compartido + Gestión de cita + Desvincular */}
                <div className="space-y-3 pb-5 border-b border-[#29252E]/10">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#29252E]/75 uppercase tracking-wider">
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Vínculo compartido</span>
                  </div>

                  {!invitation || !role ? (
                    <div className="rounded-2xl bg-white/75 border border-[#29252E]/10 p-4 text-xs text-[#29252E]/70 space-y-1">
                      <p className="font-medium text-[#29252E]">Sin vincular todavía</p>
                      <p>Crea un espacio o ingresa el código de invitación para conectar ambos perfiles.</p>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-white/75 border border-[#29252E]/10 p-4 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#29252E]/60">Estado de conexión</span>
                        <span className="font-semibold text-[#29252E]">
                          {invitation.archived
                            ? 'Archivado'
                            : isPaired
                              ? 'Vinculados'
                              : 'Esperando a tu invitada'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#29252E]/60">Tu rol</span>
                        <span className="font-medium text-[#29252E]">
                          {role === 'organizer' ? 'Organizador' : 'Invitada'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#29252E]/60">Pareja vinculada</span>
                        <span className="font-medium text-[#29252E] truncate max-w-[180px]">
                          {partnerName || 'Pendiente'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#29252E]/60">Cita actual</span>
                        <span className="font-medium text-[#29252E]">
                          {invitationStatusLabel}
                          {invitation.planSent && !invitation.dateCompletedAt ? ' · Carta enviada' : ''}
                        </span>
                      </div>
                      {completedCount > 0 && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#29252E]/60">Salidas vividas</span>
                          <span className="font-semibold text-[#29252E] tabular-nums">
                            {completedCount}
                          </span>
                        </div>
                      )}

                      {!isPaired && role === 'organizer' && (
                        <div className="pt-2.5 border-t border-[#29252E]/8 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono tracking-widest text-[#29252E] font-semibold">
                              {invitation.linkCode}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyLinkCode()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F8E8A8] text-[#29252E] font-medium hover:brightness-95 transition min-h-[36px]"
                            >
                              {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              <span>{copiedCode ? 'Copiado' : 'Copiar código'}</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleCopyInviteUrl()}
                            className="w-full py-2 px-3 rounded-xl border border-[#29252E]/12 bg-[#F7F4EF] hover:bg-white text-[#29252E] font-medium transition inline-flex items-center justify-center gap-1.5 min-h-[38px]"
                          >
                            {copiedInviteLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                            <span>
                              {copiedInviteLink ? 'Enlace directo copiado' : 'Copiar enlace directo de invitación'}
                            </span>
                          </button>
                        </div>
                      )}

                      {/* Quick Post-Date Actions */}
                      {!invitation.archived &&
                        invitation.status === 'accepted' &&
                        invitation.planSent &&
                        !invitation.dateCompletedAt && (
                          <div className="pt-2.5 border-t border-[#29252E]/8">
                            <button
                              type="button"
                              disabled={cycleBusy}
                              onClick={() => void handleMarkDateDone()}
                              className="w-full py-2.5 px-3 rounded-xl bg-[#F8E8A8] hover:brightness-95 text-[#29252E] font-semibold transition inline-flex items-center justify-center gap-1.5 min-h-[40px] disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{cycleBusy ? 'Guardando…' : 'Marcar cita como vivida'}</span>
                            </button>
                          </div>
                        )}

                      {!invitation.archived &&
                        role === 'organizer' &&
                        (Boolean(invitation.dateCompletedAt) || invitation.status === 'declined') && (
                          <div className="pt-2.5 border-t border-[#29252E]/8">
                            <button
                              type="button"
                              disabled={cycleBusy}
                              onClick={() => void handlePlanNextDate()}
                              className="w-full py-2.5 px-3 rounded-xl bg-[#B9D9F5]/75 hover:bg-[#B9D9F5] text-[#29252E] font-semibold transition inline-flex items-center justify-center gap-1.5 min-h-[40px] disabled:opacity-60"
                            >
                              <CalendarHeart className="w-3.5 h-3.5" />
                              <span>
                                {cycleBusy ? 'Abriendo…' : 'Planear siguiente cita'}
                              </span>
                            </button>
                          </div>
                        )}

                      {linkActionError && (
                        <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                          {linkActionError}
                        </p>
                      )}

                      {/* Unlink action with safe inline confirmation */}
                      <div className="pt-2.5 border-t border-[#29252E]/8">
                        {!confirmUnlink ? (
                          <button
                            type="button"
                            onClick={() => setConfirmUnlink(true)}
                            className="w-full py-2 px-3 rounded-xl border border-rose-200/80 bg-rose-50/60 hover:bg-rose-50 text-rose-700 font-medium transition inline-flex items-center justify-center gap-1.5 min-h-[40px]"
                          >
                            <Unlink2 className="w-3.5 h-3.5" />
                            <span>Desvincular espacio</span>
                          </button>
                        ) : (
                          <div className="rounded-xl bg-rose-50/80 border border-rose-200 p-3 space-y-2.5">
                            <p className="font-semibold text-rose-900">
                              ¿Seguro que deseas desvincular este espacio?
                            </p>
                            <p className="text-[11px] text-rose-800/80 leading-relaxed">
                              {role === 'organizer'
                                ? 'Se cerrará este vínculo y volverás a la pantalla inicial para crear o unirte a uno nuevo.'
                                : 'Saldrás de este vínculo y volverás a la pantalla inicial para ingresar otro código o crear uno propio.'}
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={unlinking}
                                onClick={() => setConfirmUnlink(false)}
                                className="flex-1 py-2 px-3 rounded-xl bg-white border border-[#29252E]/12 text-[#29252E] font-medium min-h-[38px]"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                disabled={unlinking}
                                onClick={() => void handleUnlink()}
                                className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold min-h-[38px] disabled:opacity-60"
                              >
                                {unlinking ? 'Desvinculando…' : 'Confirmar'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Preferencias: Sonidos, Vibración, Notificaciones */}
                <div className="space-y-3 pb-5 border-b border-[#29252E]/10">
                  <p className="text-xs font-semibold text-[#29252E]/75 uppercase tracking-wider">
                    Preferencias
                  </p>

                  <div className="flex items-center justify-between gap-3 py-1">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="p-2 rounded-xl bg-white/80 border border-[#29252E]/8">
                        {soundOn ? (
                          <Volume2 className="w-4 h-4 text-[#29252E]" />
                        ) : (
                          <VolumeX className="w-4 h-4 text-[#29252E]/50" />
                        )}
                      </span>
                      <div>
                        <p className="text-sm font-medium text-[#29252E]">Sonidos en minijuegos</p>
                        <p className="text-xs text-[#29252E]/55">
                          {soundOn ? 'Melodías suaves activadas' : 'Silenciado'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleSound}
                      aria-pressed={soundOn}
                      className={`px-3.5 py-2 rounded-full text-xs font-medium transition min-h-[38px] shrink-0 ${
                        soundOn
                          ? 'bg-[#F8E8A8] text-[#29252E]'
                          : 'bg-white/75 border border-[#29252E]/15 text-[#29252E]/65'
                      }`}
                    >
                      {soundOn ? 'Activado' : 'Apagado'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-1">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="p-2 rounded-xl bg-white/80 border border-[#29252E]/8">
                        <Vibrate
                          className={`w-4 h-4 ${
                            hapticsOn ? 'text-[#29252E]' : 'text-[#29252E]/45'
                          }`}
                        />
                      </span>
                      <div>
                        <p className="text-sm font-medium text-[#29252E]">Vibración táctil</p>
                        <p className="text-xs text-[#29252E]/55">
                          {hapticsOn ? 'Respuesta háptica al jugar y recibir avisos' : 'Desactivada'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleHaptics}
                      aria-pressed={hapticsOn}
                      className={`px-3.5 py-2 rounded-full text-xs font-medium transition min-h-[38px] shrink-0 ${
                        hapticsOn
                          ? 'bg-[#F8E8A8] text-[#29252E]'
                          : 'bg-white/75 border border-[#29252E]/15 text-[#29252E]/65'
                      }`}
                    >
                      {hapticsOn ? 'Activado' : 'Apagado'}
                    </button>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 py-1">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="p-2 rounded-xl bg-white/80 border border-[#29252E]/8 shrink-0">
                        {notifStatus === 'denied' || notifStatus === 'unsupported' ? (
                          <BellOff className="w-4 h-4 text-[#29252E]/55" />
                        ) : (
                          <Bell className="w-4 h-4 text-[#29252E]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#29252E]">Notificaciones externas</p>
                        <p className="text-xs text-[#29252E]/55">
                          {notifStatus === 'granted'
                            ? 'Activadas en este dispositivo'
                            : notifStatus === 'denied' && inIframe
                              ? 'Bloqueadas en vista previa integrada (avisos internos activos)'
                              : notifStatus === 'denied'
                                ? 'Permiso bloqueado en ajustes del sitio'
                                : notifStatus === 'unsupported'
                                  ? 'No compatible aquí (avisos internos activos)'
                                  : 'Pendiente de permiso del navegador'}
                        </p>
                      </div>
                    </div>

                    {notifStatus === 'default' && (
                      <button
                        type="button"
                        disabled={requestingNotif}
                        onClick={() => void handleEnableNotifications()}
                        className="px-3.5 py-2 rounded-full bg-[#B9D9F5]/75 hover:bg-[#B9D9F5] text-xs font-medium text-[#29252E] transition min-h-[40px] whitespace-nowrap shrink-0"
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
                        className="px-3 py-2 rounded-full bg-[#F8E8A8] text-xs font-medium text-[#29252E] transition min-h-[40px] whitespace-nowrap shrink-0"
                      >
                        {copiedUrl ? 'Copiado' : 'Abrir fuera'}
                      </button>
                    )}

                    {notifStatus === 'denied' && !inIframe && (
                      <button
                        type="button"
                        disabled={requestingNotif}
                        onClick={() => void handleEnableNotifications()}
                        className="px-3 py-2 rounded-full bg-[#F8E8A8] text-xs font-medium text-[#29252E] transition min-h-[40px] whitespace-nowrap shrink-0"
                      >
                        {requestingNotif ? 'Revisando…' : 'Comprobar'}
                      </button>
                    )}

                    {notifStatus === 'granted' && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#29252E]/65 pr-1 shrink-0">
                        <Check className="w-3.5 h-3.5" /> Listo
                      </span>
                    )}
                  </div>
                </div>

                {/* 4. Descargar para móviles */}
                <div className="space-y-3 pb-5 border-b border-[#29252E]/10">
                  <p className="text-xs font-semibold text-[#29252E]/75 uppercase tracking-wider">
                    Aplicación para móvil
                  </p>
                  <div className="rounded-2xl bg-white/75 border border-[#29252E]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="p-2 rounded-xl bg-[#F8E8A8]/70 text-[#29252E] shrink-0">
                        <Smartphone className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#29252E]">
                          {isInstalled ? 'Instalada en tu dispositivo' : 'Descargar en el teléfono'}
                        </p>
                        <p className="text-xs text-[#29252E]/60 mt-0.5">
                          {isInstalled
                            ? 'Estás usando la versión instalada en pantalla de inicio.'
                            : 'Úsala como app nativa en Android o iPhone.'}
                        </p>
                      </div>
                    </div>

                    {isInstalled ? (
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        className="w-full sm:w-auto px-4 py-2.5 rounded-full bg-[#29252E]/8 text-xs font-medium text-[#29252E]/50 cursor-not-allowed min-h-[44px] whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Instalada</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isInstalling}
                        onClick={() => void handleMobileDownload()}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-full bg-[#F8E8A8] text-xs font-semibold text-[#29252E] hover:brightness-95 transition min-h-[44px] whitespace-nowrap shrink-0 disabled:opacity-60"
                      >
                        {isInstalling ? 'Instalando…' : 'Instalar App'}
                      </button>
                    )}
                  </div>
                </div>

                {/* 5. Sesión */}
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLogOut();
                    }}
                    className="w-full py-3 rounded-2xl border border-[#29252E]/15 bg-white/70 hover:bg-white text-sm font-medium text-[#29252E] transition inline-flex items-center justify-center gap-2 min-h-[46px]"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Cerrar sesión</span>
                  </button>
                </div>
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
