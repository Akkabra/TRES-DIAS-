import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, BellOff, Check, Copy, RefreshCw, X } from 'lucide-react';
import {
  getBrowserNotificationStatus,
  isRunningInIframe,
  requestAndRegisterNotifications,
  subscribeNotificationPermissionChange,
  type NotificationSupportStatus,
} from '../services/notificationsService';
import type { AppRole, NotificationEvent } from '../types';

interface NotificationControlProps {
  uid: string;
  email: string | null;
}

export const NotificationControl: React.FC<NotificationControlProps> = ({ uid, email }) => {
  const [status, setStatus] = useState<NotificationSupportStatus>(() =>
    getBrowserNotificationStatus()
  );
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    setStatus(getBrowserNotificationStatus());
    return subscribeNotificationPermissionChange(setStatus);
  }, []);

  if (status === 'unsupported') {
    return null;
  }

  if (status === 'granted') {
    return (
      <span
        className="inline-flex items-center gap-1 text-xs text-[#29252E]/55 px-2 py-1 whitespace-nowrap"
        title="Avisos activados en este dispositivo"
      >
        <Check className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Avisos activos</span>
      </span>
    );
  }

  const handleEnable = async () => {
    setRequesting(true);
    try {
      const result = await requestAndRegisterNotifications(uid, email);
      setStatus(result.permission);
    } finally {
      setRequesting(false);
    }
  };

  if (status === 'denied') {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs text-[#29252E]/50 px-2 py-1 whitespace-nowrap"
        title="Notificaciones bloqueadas en el navegador"
      >
        <BellOff className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Avisos silenciados</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={requesting}
      onClick={() => void handleEnable()}
      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-[#29252E]/12 bg-white/60 hover:bg-white text-xs font-medium text-[#29252E] transition min-h-[40px] whitespace-nowrap shrink-0"
    >
      <Bell className="w-3.5 h-3.5 text-[#29252E]/75" />
      <span>{requesting ? 'Activando…' : 'Activar avisos'}</span>
    </button>
  );
};

interface NotificationPermissionBannerProps {
  uid: string;
  email: string | null;
  role: AppRole;
}

export const NotificationPermissionBanner: React.FC<NotificationPermissionBannerProps> = ({
  uid,
  email,
  role,
}) => {
  const [status, setStatus] = useState<NotificationSupportStatus>(() =>
    getBrowserNotificationStatus()
  );
  const [requesting, setRequesting] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('tres-otonos-notif-banner-dismissed') === '1';
    } catch {
      return false;
    }
  });

  const inIframe = isRunningInIframe();

  useEffect(() => {
    setStatus(getBrowserNotificationStatus());
    return subscribeNotificationPermissionChange(setStatus);
  }, []);

  if (dismissed || status === 'unsupported' || status === 'granted') {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('tres-otonos-notif-banner-dismissed', '1');
    } catch {
      // Ignore storage failures
    }
  };

  const handleEnable = async () => {
    setRequesting(true);
    try {
      const result = await requestAndRegisterNotifications(uid, email);
      setStatus(result.permission);
    } finally {
      setRequesting(false);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // Ignore clipboard error
    }
  };

  const title =
    status === 'denied' && inIframe
      ? 'Notificaciones externas bloqueadas por la vista previa'
      : status === 'denied'
        ? 'Permiso del navegador requerido'
        : 'Activar avisos en este dispositivo';

  const description =
    status === 'denied' && inIframe
      ? 'Tu navegador bloquea las notificaciones push dentro de ventanas integradas. Abre la app directamente en tu navegador o instálala en tu teléfono para activarlas; mientras tanto, los avisos y sonidos dentro de la app ya funcionan.'
      : status === 'denied'
        ? 'El navegador mantiene bloqueado el permiso para este sitio. Toca el ícono junto a la dirección URL, permite «Notificaciones» y pulsa Comprobar.'
        : role === 'organizer'
          ? 'Activa los avisos para recibir la notificación «ACEPTO, SALGAMOS» incluso fuera de la app.'
          : 'Activa los avisos para enterarte en cuanto llegue tu invitación digital.';

  return (
    <div className="w-full max-w-md mt-4 rounded-3xl bg-[#B9D9F5]/25 border border-[#29252E]/10 px-4 sm:px-5 py-3.5 sm:py-4 text-left flex items-start gap-3">
      <span className="p-2 rounded-2xl bg-[#F8E8A8]/75 text-[#29252E] shrink-0 mt-0.5">
        {status === 'denied' ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
      </span>

      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-[#29252E]">{title}</p>
        <p className="mt-1 text-xs text-[#29252E]/70 leading-relaxed">{description}</p>

        {status === 'default' && (
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={requesting}
              onClick={() => void handleEnable()}
              className="px-4 py-2 rounded-full bg-[#F8E8A8] text-xs font-semibold text-[#29252E] hover:brightness-95 transition min-h-[40px]"
            >
              {requesting ? 'Solicitando permiso…' : 'Permitir notificaciones'}
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="text-xs text-[#29252E]/55 hover:text-[#29252E] py-2 px-2.5 min-h-[40px]"
            >
              Ahora no
            </button>
          </div>
        )}

        {status === 'denied' && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {inIframe ? (
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F8E8A8] text-xs font-semibold text-[#29252E] hover:brightness-95 transition min-h-[40px]"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Enlace copiado' : 'Copiar enlace para abrir directo'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={requesting}
                onClick={() => void handleEnable()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F8E8A8] text-xs font-semibold text-[#29252E] hover:brightness-95 transition min-h-[40px]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{requesting ? 'Comprobando…' : 'Comprobar de nuevo'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Ocultar aviso"
        className="p-2 -mr-1 -mt-1 rounded-full hover:bg-[#29252E]/5 text-[#29252E]/50 shrink-0 min-h-[36px] min-w-[36px] flex items-center justify-center"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

interface NotificationToastProps {
  alert: NotificationEvent | null;
  onDismiss: () => void;
}

const TOAST_AUTO_DISMISS_MS = 5000;

export const NotificationToast: React.FC<NotificationToastProps> = ({ alert, onDismiss }) => {
  const alertId = alert?.notificationId ?? null;

  useEffect(() => {
    if (!alertId) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, TOAST_AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [alertId, onDismiss]);

  return (
    <AnimatePresence>
      {alert && (
        <motion.div
          key={alert.notificationId}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -32, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -24, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28, mass: 0.85 }}
          className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md"
        >
          <div className="relative overflow-hidden rounded-3xl bg-[#F7F4EF]/98 backdrop-blur-md border border-[#29252E]/15 shadow-[0_18px_38px_-12px_rgba(41,37,46,0.28)] px-4 sm:px-5 py-3.5 sm:py-4 flex items-center gap-3.5 sm:gap-4">
            <motion.div
              initial={{ scale: 0.75, rotate: -14 }}
              animate={{ scale: [1, 1.1, 1], rotate: [0, -8, 8, -4, 0] }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              className="w-10 h-10 rounded-2xl bg-[#F8E8A8]/70 border border-[#E4CE7B]/60 flex items-center justify-center shrink-0"
            >
              <img
                src="/assets/aistudio/Girasol_feliz_con_gafas_azules__1__e266380e.png"
                alt="Girasol"
                className="w-8 h-8 object-contain"
              />
            </motion.div>

            <div className="flex-1 min-w-0">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#29252E]/55 font-semibold truncate">
                {alert.title}
              </p>
              <p className="font-editorial text-lg font-semibold text-[#29252E] leading-snug break-words">
                {alert.body}
              </p>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              className="p-2 rounded-full hover:bg-[#29252E]/5 min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
              aria-label="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>

            <motion.div
              aria-hidden="true"
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: TOAST_AUTO_DISMISS_MS / 1000, ease: 'linear' }}
              className="absolute bottom-0 left-0 right-0 h-[3px] origin-left bg-[#E2B74B]/75"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
