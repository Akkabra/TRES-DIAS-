import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { SunDialIcon } from './BotanicalIcons';
import { updateCounterConfig } from '../services/invitationService';
import type { AppRole, Invitation } from '../types';
import {
  calculateElapsedParts,
  padTwoDigits,
  toLocalDateTimeInputValue,
} from '../utils/timeUtils';

interface CounterProps {
  invitation: Invitation;
  role: AppRole;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const Counter: React.FC<CounterProps> = ({ invitation, role }) => {
  const startDate = invitation.startTimestamp.toDate();
  const [now, setNow] = useState<Date>(() => new Date());
  const [editing, setEditing] = useState(false);
  const [dateTimeInput, setDateTimeInput] = useState(() => toLocalDateTimeInputValue(startDate));
  const [contextInput, setContextInput] = useState(invitation.contextNote || '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [invitation.startTimestamp]);

  const parts = calculateElapsedParts(startDate, now);

  const openEditor = () => {
    setDateTimeInput(toLocalDateTimeInputValue(invitation.startTimestamp.toDate()));
    setContextInput(invitation.contextNote || '');
    setSaveError(null);
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = new Date(dateTimeInput);
    if (Number.isNaN(parsed.getTime())) {
      setSaveError('Ingresa una fecha y hora válidas.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await updateCounterConfig(invitation.invitationId, parsed, contextInput);
      setEditing(false);
    } catch {
      setSaveError('No se pudieron guardar los cambios.');
    } finally {
      setSaving(false);
    }
  };

  const timeUnits = [
    { label: 'días', value: String(parts.days) },
    { label: 'horas', value: padTwoDigits(parts.hours) },
    { label: 'minutos', value: padTwoDigits(parts.minutes) },
    { label: 'segundos', value: padTwoDigits(parts.seconds) },
  ];

  return (
    <section aria-label="Contador desde el cierre de etapa" className="w-full py-2 sm:py-6 text-center">
      <div className="flex flex-col items-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
          className="mb-3 sm:mb-5 relative"
        >
          <motion.img
            src="/assets/aistudio/Girasol_feliz_con_gafas_azules__1__e266380e.png"
            alt="Girasol feliz con gafas azules · 一日三秋"
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
            className="w-36 h-36 sm:w-44 sm:h-44 object-contain mx-auto"
          />
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: EASE_OUT_EXPO }}
          className="text-[11px] sm:text-xs tracking-[0.2em] uppercase text-[#29252E]/55 mb-3 sm:mb-4 px-2"
        >
          Un día sin ti dura tres otoños
        </motion.p>

        <div className="flex items-start justify-center gap-1.5 sm:gap-4 max-w-2xl mx-auto px-1">
          {timeUnits.map((unit, idx) => (
            <React.Fragment key={unit.label}>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.4,
                  delay: 0.12 + idx * 0.05,
                  ease: EASE_OUT_EXPO,
                }}
                className="min-w-[3.1rem] sm:min-w-[4.5rem] flex flex-col items-center"
              >
                <span className="font-editorial tabular-nums text-[2.25rem] leading-none sm:text-6xl font-medium tracking-tight text-[#29252E]">
                  {unit.value}
                </span>
                <span className="text-[10px] sm:text-xs text-[#29252E]/60 mt-1.5">
                  {unit.label}
                </span>
              </motion.div>
              {idx < timeUnits.length - 1 && (
                <span className="font-editorial text-2xl sm:text-4xl text-[#29252E]/30 pt-0.5 sm:pt-1.5 px-0.5">
                  :
                </span>
              )}
            </React.Fragment>
          ))}
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.28 }}
          className="mt-4 sm:mt-5 text-[11px] sm:text-xs text-[#29252E]/50 tabular-nums px-2"
        >
          Desde el{' '}
          {new Intl.DateTimeFormat('es-ES', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }).format(startDate)}
        </motion.p>

        {role === 'organizer' && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={openEditor}
            className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#29252E]/65 hover:text-[#29252E] underline underline-offset-4 decoration-[#29252E]/25 transition py-2 px-3 min-h-[44px]"
          >
            <SunDialIcon className="w-3.5 h-3.5" />
            <span>Configurar fecha de inicio y nota</span>
          </motion.button>
        )}
      </div>

      <AnimatePresence>
        {editing && role === 'organizer' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setEditing(false)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#29252E]/35 backdrop-blur-xs p-0 sm:p-4 text-left"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#F7F4EF] border border-[#29252E]/10 p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl"
            >
              <div className="w-10 h-1 rounded-full bg-[#29252E]/15 mx-auto mb-3 sm:hidden" />
              <div className="flex items-center justify-between mb-4 sm:mb-5">
                <h3 className="font-editorial text-2xl font-semibold text-[#29252E]">
                  Momento de partida
                </h3>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="p-2 rounded-full hover:bg-[#29252E]/5 min-h-[44px] min-w-[44px] flex items-center justify-center"
                  aria-label="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="counter-start-dt"
                  className="block text-xs font-medium text-[#29252E]/75 mb-1.5"
                >
                  Fecha y hora en que terminó la relación
                </label>
                <input
                  id="counter-start-dt"
                  type="datetime-local"
                  value={dateTimeInput}
                  onChange={(e) => setDateTimeInput(e.target.value)}
                  className="w-full min-w-0 max-w-full rounded-2xl bg-white/80 border border-[#29252E]/15 px-3.5 py-3 text-base sm:text-sm text-[#29252E] focus:outline-none focus:border-[#29252E]/40"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="counter-context-note"
                  className="block text-xs font-medium text-[#29252E]/75 mb-1.5"
                >
                  Nota breve visible en la pantalla principal
                </label>
                <textarea
                  id="counter-context-note"
                  rows={3}
                  maxLength={400}
                  value={contextInput}
                  onChange={(e) => setContextInput(e.target.value)}
                  placeholder="Ej. Seis años y nuestro bebé merecen hablar con calma cuando tú decidas..."
                  className="w-full min-w-0 rounded-2xl bg-white/80 border border-[#29252E]/15 px-3.5 py-3 text-base sm:text-sm text-[#29252E] focus:outline-none focus:border-[#29252E]/40 resize-none"
                />
              </div>

              {saveError && <p className="text-xs text-rose-700">{saveError}</p>}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="flex-1 py-3 rounded-2xl border border-[#29252E]/15 text-sm font-medium text-[#29252E]/80 hover:bg-[#29252E]/5 transition min-h-[46px]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-3 rounded-2xl bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[46px]"
                >
                  {saving ? 'Guardando…' : 'Guardar'}
                </button>
              </div>
            </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
