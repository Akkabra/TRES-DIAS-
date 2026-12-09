import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { SproutLeafIcon, TwinLinkIcon } from '../components/BotanicalIcons';
import {
  acceptLinkCode,
  createInvitationSpace,
  lookupLinkCode,
} from '../services/invitationService';
import type { LinkCode } from '../types';
import { getDefaultStartDate } from '../utils/timeUtils';

interface PairingPageProps {
  user: User;
  initialCode: string | null;
  onClearInitialCode: () => void;
}

export const PairingPage: React.FC<PairingPageProps> = ({
  user,
  initialCode,
  onClearInitialCode,
}) => {
  const [mode, setMode] = useState<'choose' | 'join' | 'create'>(initialCode ? 'join' : 'choose');
  const [codeInput, setCodeInput] = useState(initialCode || '');
  const [foundLink, setFoundLink] = useState<LinkCode | null>(null);
  const [contextNote, setContextNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!initialCode) return;
    let active = true;
    setMode('join');
    setCodeInput(initialCode);
    setLoading(true);
    setErrorMsg(null);

    void lookupLinkCode(initialCode)
      .then((res) => {
        if (!active) return;
        if (!res) {
          setErrorMsg('No encontramos ese código de vinculación.');
        } else if (res.claimedBy && res.claimedBy !== user.uid) {
          setErrorMsg('Este código ya fue utilizado por otro perfil.');
        } else if (res.organizerId === user.uid) {
          setErrorMsg('Este enlace pertenece a tu propio perfil de organizador.');
        } else {
          setFoundLink(res);
        }
      })
      .catch(() => {
        if (active) setErrorMsg('No se pudo verificar el código en este momento.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialCode, user.uid]);

  const handleSearchCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setFoundLink(null);
    try {
      const res = await lookupLinkCode(codeInput);
      if (!res) {
        setErrorMsg('No encontramos ese código. Verifica las letras e inténtalo de nuevo.');
      } else if (res.claimedBy && res.claimedBy !== user.uid) {
        setErrorMsg('Este código ya fue vinculado anteriormente.');
      } else if (res.organizerId === user.uid) {
        setErrorMsg('No puedes vincularte como invitada a tu propia invitación.');
      } else {
        setFoundLink(res);
      }
    } catch {
      setErrorMsg('Ocurrió un problema al consultar el código.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmLink = async () => {
    if (!foundLink) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await acceptLinkCode(user, foundLink);
      onClearInitialCode();
    } catch {
      setErrorMsg('No se pudo completar la vinculación. Verifica el código.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeclineLink = () => {
    setFoundLink(null);
    setCodeInput('');
    setMode('choose');
    onClearInitialCode();
  };

  const handleCreateOrganizerSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const defaultStart = getDefaultStartDate();
      await createInvitationSpace(user, defaultStart, contextNote);
    } catch {
      setErrorMsg('No se pudo crear el espacio privado. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  const stepKey = mode === 'join' && foundLink ? 'join-confirm' : mode;

  return (
    <section className="max-w-md mx-auto py-4 sm:py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="text-center mb-6 sm:mb-8"
      >
        <img
          src="/assets/aistudio/Girasol_sonriente_con_gafas_azules__1__7e5c230e.png"
          alt="Girasol 一日三秋"
          className="w-24 h-24 mx-auto mb-3 object-contain"
        />
        <h1 className="font-editorial text-3xl font-semibold text-[#29252E]">
          Entrar a este espacio
        </h1>
        <p className="mt-2 text-sm text-[#29252E]/65 leading-relaxed">
          Hola, {user.displayName?.split(' ')[0] || 'bienvenida'}. Si te pasé un código, úsalo aquí para abrir lo que dejé para ti.
        </p>
      </motion.div>

      <AnimatePresence mode="wait" initial={false}>
        {stepKey === 'choose' && (
          <motion.div
            key="choose"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-3.5"
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                setErrorMsg(null);
                setMode('join');
              }}
              className="w-full text-left rounded-3xl bg-white/80 border border-[#29252E]/10 p-5 hover:bg-white transition flex items-center justify-between gap-4 min-h-[72px]"
            >
              <div className="flex items-start gap-3.5">
                <span className="p-2.5 rounded-2xl bg-[#F8E8A8]/70 text-[#29252E]">
                  <TwinLinkIcon className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#29252E]">
                    Tengo el código que me enviaste
                  </p>
                  <p className="text-xs text-[#29252E]/60 mt-0.5">
                    Entra a nuestro reloj y decide a tu tiempo cuándo hablar
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#29252E]/50 shrink-0" />
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                setErrorMsg(null);
                setMode('create');
              }}
              className="w-full text-left rounded-3xl bg-white/80 border border-[#29252E]/10 p-5 hover:bg-white transition flex items-center justify-between gap-4 min-h-[72px]"
            >
              <div className="flex items-start gap-3.5">
                <span className="p-2.5 rounded-2xl bg-[#B9D9F5]/65 text-[#29252E]">
                  <SproutLeafIcon className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#29252E]">
                    Preparar este lugar para ti
                  </p>
                  <p className="text-xs text-[#29252E]/60 mt-0.5">
                    Configura la fecha en que terminamos y genera el código
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#29252E]/50 shrink-0" />
            </motion.button>
          </motion.div>
        )}

        {(stepKey === 'join' || stepKey === 'join-confirm') && (
          <motion.div
            key={stepKey}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-3xl bg-white/80 border border-[#29252E]/10 p-6 sm:p-7 space-y-5"
          >
          {!foundLink ? (
            <form onSubmit={(e) => void handleSearchCode(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="link-code-input"
                  className="block text-xs font-medium text-[#29252E]/75 mb-1.5"
                >
                  Código de vinculación
                </label>
                <input
                  id="link-code-input"
                  type="text"
                  maxLength={32}
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="Ej. TRES8K4M"
                  className="w-full rounded-2xl bg-[#F7F4EF] border border-[#29252E]/15 px-4 py-3 text-base tracking-widest uppercase font-medium text-[#29252E] focus:outline-none focus:border-[#29252E]/40"
                  required
                />
              </div>

              {errorMsg && <p className="text-xs text-rose-700">{errorMsg}</p>}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleDeclineLink}
                  className="flex-1 py-3 rounded-2xl border border-[#29252E]/12 text-sm text-[#29252E]/75 min-h-[44px]"
                >
                  Volver
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-3 rounded-2xl bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[44px]"
                >
                  {loading ? 'Buscando…' : 'Continuar'}
                </button>
              </div>
            </form>
          ) : (
            <div className="text-center space-y-4">
              <p className="text-xs uppercase tracking-[0.2em] text-[#29252E]/50">
                Antes de entrar
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-[#29252E]">
                {foundLink.organizerName} dejó este espacio abierto para ti en 一日三秋
              </h2>
              <p className="text-xs text-[#29252E]/65 leading-relaxed">
                Aquí veremos el tiempo desde que terminamos y solo tú tendrás el botón para decidir si un día salimos a hablar las cosas.
              </p>

              {errorMsg && <p className="text-xs text-rose-700">{errorMsg}</p>}

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleConfirmLink()}
                  className="w-full py-3.5 rounded-2xl bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
                >
                  {loading ? 'Vinculando…' : 'Aceptar vinculación'}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleDeclineLink}
                  className="w-full py-3 rounded-2xl border border-[#29252E]/12 text-xs text-[#29252E]/70 hover:bg-[#29252E]/5 transition min-h-[44px]"
                >
                  No vincular
                </button>
              </div>
            </div>
          )}
          </motion.div>
        )}

        {stepKey === 'create' && (
          <motion.form
            key="create"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            onSubmit={(e) => void handleCreateOrganizerSpace(e)}
            className="rounded-3xl bg-white/80 border border-[#29252E]/10 p-6 sm:p-7 space-y-4"
          >
          <p className="font-editorial text-2xl font-semibold text-[#29252E]">
            Preparar nuestro espacio
          </p>
          <p className="text-xs text-[#29252E]/65 leading-relaxed">
            El contador iniciará con una fecha de referencia que podrás ajustar al día y hora exactos en que terminamos.
          </p>

          <div>
            <label
              htmlFor="init-context-note"
              className="block text-xs font-medium text-[#29252E]/75 mb-1.5"
            >
              Unas palabras iniciales para ella (opcional)
            </label>
            <textarea
              id="init-context-note"
              rows={3}
              maxLength={400}
              value={contextNote}
              onChange={(e) => setContextNote(e.target.value)}
              placeholder="Ej. Seis años y nuestro bebé merecen una conversación tranquila cuando tú decidas..."
              className="w-full min-w-0 rounded-2xl bg-[#F7F4EF] border border-[#29252E]/15 px-4 py-3 text-base sm:text-sm text-[#29252E] focus:outline-none focus:border-[#29252E]/40 resize-none"
            />
          </div>

          {errorMsg && <p className="text-xs text-rose-700">{errorMsg}</p>}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={() => setMode('choose')}
              className="flex-1 py-3 rounded-2xl border border-[#29252E]/12 text-sm text-[#29252E]/75 min-h-[44px]"
            >
              Volver
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 rounded-2xl bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[44px]"
            >
              {loading ? 'Creando…' : 'Crear espacio'}
            </button>
          </div>
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  );
};
