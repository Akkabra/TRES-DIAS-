import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { CalendarHeart, Check, Copy, Link2, Mail } from 'lucide-react';
import { AcceptanceButton } from '../components/AcceptanceButton';
import { Counter } from '../components/Counter';
import { NotificationPermissionBanner } from '../components/NotificationPrompt';
import type { AppRole, Invitation, NavTab } from '../types';

interface HomePageProps {
  user: User;
  role: AppRole;
  invitation: Invitation;
  onNavigate: (tab: NavTab) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ user, role, invitation, onNavigate }) => {
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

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

  return (
    <div className="max-w-xl mx-auto flex flex-col items-center">
      <Counter invitation={invitation} role={role} />

      <div className="w-16 h-px bg-[#29252E]/12 my-4" />

      {role === 'guest' && (
        <div className="w-full flex flex-col items-center">
          {invitation.contextNote && (
            <p className="font-editorial text-xl sm:text-2xl italic text-center text-[#29252E]/85 max-w-md leading-relaxed mt-2">
              “{invitation.contextNote}”
            </p>
          )}

          <AcceptanceButton user={user} invitation={invitation} />

          {invitation.planSent && (
            <button
              type="button"
              onClick={() => onNavigate('letter')}
              className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#B9D9F5]/65 hover:bg-[#B9D9F5] text-sm font-medium text-[#29252E] transition min-h-[44px]"
            >
              <Mail className="w-4 h-4" />
              <span>Abrir invitación digital</span>
            </button>
          )}
        </div>
      )}

      {role === 'organizer' && (
        <div className="w-full max-w-md mt-2 space-y-5">
          {!invitation.invitedUserId ? (
            <div className="rounded-3xl bg-white/75 border border-[#29252E]/10 p-6 text-center space-y-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[#29252E]/50">
                Esperando vinculación
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-[#29252E]">
                Comparte este código con tu invitada
              </h2>
              <p className="text-xs text-[#29252E]/65 leading-relaxed">
                Ella deberá aceptar la vinculación voluntariamente desde su teléfono antes de ver la invitación.
              </p>

              <div className="py-3 px-5 rounded-2xl bg-[#F7F4EF] border border-[#29252E]/10 inline-flex items-center gap-3">
                <span className="font-mono text-xl tracking-[0.22em] font-semibold text-[#29252E]">
                  {invitation.linkCode}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopy(invitation.linkCode, 'code')}
                  className="flex-1 py-2.5 px-4 rounded-2xl border border-[#29252E]/12 bg-white text-xs font-medium text-[#29252E] hover:bg-[#F7F4EF] transition inline-flex items-center justify-center gap-1.5 min-h-[44px]"
                >
                  {copiedType === 'code' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedType === 'code' ? 'Código copiado' : 'Copiar código'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy(shareUrl, 'link')}
                  className="flex-1 py-2.5 px-4 rounded-2xl bg-[#F8E8A8] text-xs font-semibold text-[#29252E] hover:brightness-95 transition inline-flex items-center justify-center gap-1.5 min-h-[44px]"
                >
                  {copiedType === 'link' ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>{copiedType === 'link' ? 'Enlace copiado' : 'Copiar enlace'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl bg-white/75 border border-[#29252E]/10 p-6 text-center space-y-4">
              <p className="text-xs text-[#29252E]/55">
                Vinculado con <span className="font-medium text-[#29252E]">{invitation.invitedName || 'Invitada'}</span>
              </p>

              {invitation.status === 'pending' && (
                <>
                  <h2 className="font-editorial text-2xl font-semibold text-[#29252E]">
                    Esperando su respuesta
                  </h2>
                  <p className="text-xs text-[#29252E]/65 leading-relaxed">
                    El panel de planificación se desbloqueará automáticamente cuando acepte la invitación.
                  </p>
                </>
              )}

              {invitation.status === 'accepted' && (
                <>
                  <p className="text-xs uppercase tracking-[0.2em] text-[#29252E]/60">
                    ACEPTO, SALGAMOS
                  </p>
                  <h2 className="font-editorial text-3xl font-semibold text-[#29252E]">
                    ¡Aceptó la invitación!
                  </h2>
                  <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
                    <button
                      type="button"
                      onClick={() => onNavigate('planning')}
                      className="px-6 py-3 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition inline-flex items-center justify-center gap-2 min-h-[48px]"
                    >
                      <CalendarHeart className="w-4 h-4" />
                      <span>{invitation.planSent ? 'Ver planificación' : 'Planificar salida'}</span>
                    </button>
                  </div>
                </>
              )}

              {invitation.status === 'declined' && (
                <>
                  <h2 className="font-editorial text-2xl font-medium text-[#29252E]">
                    Invitación declinada
                  </h2>
                  <p className="text-xs text-[#29252E]/65 leading-relaxed">
                    Ha elegido declinar esta invitación por ahora. El contador sigue sincronizado entre ambos.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <NotificationPermissionBanner uid={user.uid} email={user.email} role={role} />
    </div>
  );
};
