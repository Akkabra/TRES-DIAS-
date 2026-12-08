import React, { useState } from 'react';
import { Check, Copy, ExternalLink, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const MobileInstallGuideModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { isInstallable, isInstalled, isInstalling, isIOS, isInAppBrowser, install } =
    usePWAInstall();
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!open || isInstalled) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#29252E]/35 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#F7F4EF] border border-[#29252E]/10 p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-[#29252E]/15 mx-auto mb-3 sm:hidden" />
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="p-2.5 rounded-2xl bg-[#F8E8A8]/75 text-[#29252E] shrink-0">
              <Smartphone className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-editorial text-2xl font-semibold text-[#29252E]">
                Descargar en tu móvil
              </h3>
              <p className="text-xs text-[#29252E]/60">Instalación directa sin tienda de apps</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#29252E]/5 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isInstallable && (
          <div className="mb-5">
            <button
              type="button"
              disabled={isInstalling}
              onClick={async () => {
                const outcome = await install();
                if (outcome === 'accepted') onClose();
              }}
              className="w-full py-3.5 rounded-2xl bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px] disabled:opacity-60"
            >
              {isInstalling ? 'Abriendo instalador…' : 'Instalar aplicación ahora'}
            </button>
          </div>
        )}

        <div className="space-y-4 text-xs sm:text-sm text-[#29252E]/80 leading-relaxed">
          {isInAppBrowser && (
            <div className="rounded-2xl bg-[#F8E8A8]/45 border border-[#29252E]/12 p-4">
              <p className="font-semibold text-[#29252E] mb-1 inline-flex items-center gap-1.5">
                <ExternalLink className="w-3.5 h-3.5" />
                Abre este enlace en tu navegador
              </p>
              <p className="text-xs text-[#29252E]/80">
                Los visores internos (como WhatsApp o Instagram) no permiten instalar apps. Copia el
                enlace de abajo y ábrelo directamente en{' '}
                <strong>{isIOS ? 'Safari' : 'Chrome'}</strong>.
              </p>
            </div>
          )}

          {!isIOS && (
            <div className="rounded-2xl bg-white/75 border border-[#29252E]/10 p-4">
              <p className="font-semibold text-[#29252E] mb-1.5">En Android (Chrome)</p>
              <ol className="space-y-1.5 list-decimal list-inside text-xs text-[#29252E]/75">
                <li>
                  Abre esta página en Chrome y toca el menú{' '}
                  <MoreVertical className="inline w-3.5 h-3.5 align-text-bottom" /> arriba a la derecha.
                </li>
                <li>
                  Elige <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong>.
                </li>
              </ol>
            </div>
          )}

          {(isIOS || !isInAppBrowser) && (
            <div className="rounded-2xl bg-white/75 border border-[#29252E]/10 p-4">
              <p className="font-semibold text-[#29252E] mb-1.5">En iPhone o iPad (Safari)</p>
              <ol className="space-y-1.5 list-decimal list-inside text-xs text-[#29252E]/75">
                <li>
                  Toca <Share className="inline w-3.5 h-3.5 mx-0.5 align-text-bottom" />{' '}
                  <strong>Compartir</strong> en la barra inferior de Safari.
                </li>
                <li>
                  Desliza y selecciona <strong>Añadir a pantalla de inicio</strong>.
                </li>
              </ol>
            </div>
          )}

          {appUrl && (
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              className="w-full py-2.5 px-4 rounded-2xl border border-[#29252E]/12 bg-white/70 hover:bg-white text-xs font-medium text-[#29252E] transition inline-flex items-center justify-center gap-2 min-h-[44px]"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUrl ? 'Enlace copiado para abrir en el navegador' : 'Copiar enlace para abrir en el móvil'}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-3 rounded-2xl bg-[#F8E8A8]/70 text-[#29252E] text-sm font-medium min-h-[44px]"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isInstalling, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        disabled={isInstalling}
        onClick={() => void handleClick()}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#F8E8A8]/85 hover:bg-[#F8E8A8] text-[#29252E] text-xs font-medium transition min-h-[40px] whitespace-nowrap shrink-0 disabled:opacity-60"
        title="Instalar en tu dispositivo"
      >
        <Smartphone className="w-3.5 h-3.5" />
        <span>{isInstalling ? 'Instalando…' : 'App móvil'}</span>
      </button>

      <MobileInstallGuideModal open={showGuide} onClose={() => setShowGuide(false)} />
    </>
  );
};
