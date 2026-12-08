import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { Check, X } from 'lucide-react';
import { respondToInvitation } from '../services/invitationService';
import type { Invitation } from '../types';

interface AcceptanceButtonProps {
  user: User;
  invitation: Invitation;
}

export const AcceptanceButton: React.FC<AcceptanceButtonProps> = ({ user, invitation }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [justAccepted, setJustAccepted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDecision = async (decision: 'accepted' | 'declined') => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await respondToInvitation(user, invitation, decision);
      setModalOpen(false);
      if (decision === 'accepted') {
        setJustAccepted(true);
      }
    } catch {
      setErrorMsg('No se pudo registrar tu respuesta. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  if (invitation.status === 'accepted') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="mt-8 flex flex-col items-center text-center"
      >
        <div className="relative flex items-center justify-center">
          <motion.div
            initial={justAccepted ? { scale: 0.85, opacity: 0.9 } : false}
            animate={justAccepted ? { scale: 1.45, opacity: 0 } : {}}
            transition={{ duration: 1.2, ease: 'easeOut' }}
            className="absolute w-36 h-36 rounded-full bg-[#F8E8A8]"
          />
          <div className="w-32 h-32 rounded-full bg-[#F8E8A8] shadow-[0_0_40px_rgba(248,232,168,0.85)] flex flex-col items-center justify-center p-4 border border-[#29252E]/10">
            <img
              src="/assets/aistudio/Girasol_feliz_con_gafas_azules__1__e266380e.png"
              alt="Girasol"
              className="w-10 h-10 object-contain mb-1.5"
            />
            <span className="text-[11px] font-medium text-[#29252E]/80 flex items-center gap-1">
              <Check className="w-3 h-3" /> Confirmado
            </span>
          </div>
        </div>

        <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#29252E] mt-6">
          ¡Tenemos una cita!
        </h2>
        <p className="mt-2 text-sm text-[#29252E]/70 max-w-xs leading-relaxed">
          {invitation.planSent
            ? 'Tu invitación digital ya está lista en la pestaña Invitación.'
            : 'Tu respuesta fue enviada con éxito. Pronto llegará tu invitación.'}
        </p>
      </motion.div>
    );
  }

  if (invitation.status === 'declined') {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="mt-8 max-w-sm mx-auto text-center rounded-3xl bg-white/60 border border-[#29252E]/10 px-6 py-5"
      >
        <p className="font-editorial text-xl font-medium text-[#29252E]">
          Respuesta registrada con calma
        </p>
        <p className="mt-1.5 text-xs text-[#29252E]/65 leading-relaxed">
          Has elegido declinar esta invitación por ahora. El espacio y sus distracciones siguen abiertos para ti.
        </p>
      </motion.div>
    );
  }

  return (
    <div className="mt-6 sm:mt-8 flex flex-col items-center">
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute w-44 h-44 sm:w-48 sm:h-48 rounded-full bg-[#F8E8A8]/55 blur-md animate-soft-glow-ring pointer-events-none"
        />
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="relative w-40 h-40 sm:w-48 sm:h-48 rounded-full bg-[#F8E8A8] text-[#29252E] border border-[#29252E]/10 flex flex-col items-center justify-center p-5 sm:p-6 text-center animate-gentle-breathe transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#29252E]"
        >
          <span className="font-editorial text-xl sm:text-2xl font-semibold leading-snug">
            ¿Aceptamos la invitación?
          </span>
          <span className="mt-2 text-[11px] tracking-wide text-[#29252E]/65">
            Toca para responder
          </span>
        </button>
      </div>

      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#29252E]/35 backdrop-blur-xs p-0 sm:p-4"
          >
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 16, opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#F7F4EF] border border-[#29252E]/10 p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl text-center"
            >
              <div className="w-10 h-1 rounded-full bg-[#29252E]/15 mx-auto mb-2 sm:hidden" />
              <div className="flex justify-end -mt-1 -mr-1">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-2 rounded-full hover:bg-[#29252E]/5 min-h-[44px] min-w-[44px] flex items-center justify-center"
                  aria-label="Cerrar sin responder"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <img
                src="/assets/aistudio/Girasol_feliz_con_gafas_azules__1__e266380e.png"
                alt="Girasol"
                className="w-12 h-12 mx-auto mb-3 object-contain"
              />

              <h3 className="font-editorial text-2xl font-semibold text-[#29252E]">
                Tu respuesta es completamente tuya
              </h3>
              <p className="mt-2 text-xs text-[#29252E]/65 leading-relaxed">
                Puedes aceptar, declinar o simplemente cerrar esta ventana y pensarlo con tranquilidad.
              </p>

              {errorMsg && <p className="mt-3 text-xs text-rose-700">{errorMsg}</p>}

              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleDecision('accepted')}
                  className="w-full py-3.5 rounded-2xl bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
                >
                  {submitting ? 'Registrando…' : 'Aceptar invitación'}
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleDecision('declined')}
                  className="w-full py-3 rounded-2xl bg-white/75 border border-[#29252E]/12 text-sm font-medium text-[#29252E]/80 hover:bg-white transition min-h-[44px]"
                >
                  Rechazar invitación
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setModalOpen(false)}
                  className="w-full py-2.5 text-xs text-[#29252E]/55 hover:text-[#29252E] transition min-h-[40px]"
                >
                  Dejar sin responder por ahora
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
