import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';
import {
  CaféCupIcon,
  CompassPointIcon,
  DateLeafIcon,
  SunDialIcon,
} from './BotanicalIcons';
import type { Invitation, Plan, PlanFormValues } from '../types';
import { formatReadableDate } from '../utils/timeUtils';

interface DigitalLetterProps {
  data: PlanFormValues | Plan;
  sentAt?: Plan['sentAt'];
  isPreview?: boolean;
  isSent?: boolean;
  datesCount?: number;
  dateCompletedAt?: Invitation['dateCompletedAt'];
  dateReflection?: string;
  canMarkDateCompleted?: boolean;
  onMarkDateCompleted?: () => Promise<void> | void;
  markingCompleted?: boolean;
}

export const DigitalLetter: React.FC<DigitalLetterProps> = ({
  data,
  sentAt,
  isPreview = false,
  isSent = false,
  datesCount,
  dateCompletedAt,
  dateReflection,
  canMarkDateCompleted = false,
  onMarkDateCompleted,
  markingCompleted = false,
}) => {
  return (
    <motion.article
      initial={{ opacity: 0, y: 16, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="max-w-lg mx-auto my-2 rounded-3xl bg-[#F7F4EF] border border-[#29252E]/12 shadow-[0_12px_40px_-16px_rgba(41,37,46,0.12)] overflow-hidden"
    >
      <div className="h-2 w-full flex">
        <div className="flex-1 bg-[#F8E8A8]" />
        <div className="flex-1 bg-[#B9D9F5]" />
        <div className="flex-1 bg-[#D5C2F0]" />
      </div>

      <div className="px-5 sm:px-10 py-7 sm:py-11">
        <div className="flex flex-col items-center text-center mb-7 sm:mb-8">
          <img
            src="/assets/aistudio/Girasol_feliz_con_gafas_azules__1__e266380e.png"
            alt="Girasol 一日三秋"
            className="w-14 h-14 sm:w-16 sm:h-16 object-contain mb-3 sm:mb-4"
          />
          {isPreview && (
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#29252E]/50 mb-2">
              Vista previa de la carta
            </p>
          )}
          <h2 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#29252E]">
            Una invitación para vernos
          </h2>
          <div className="mt-3.5 sm:mt-4 w-16 h-px bg-[#29252E]/15" />
        </div>

        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-[#29252E]/8">
            <div className="flex items-start gap-3 min-w-0">
              <span className="mt-0.5 p-2 rounded-xl bg-[#F8E8A8]/55 text-[#29252E] shrink-0">
                <DateLeafIcon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-[#29252E]/50">Fecha</p>
                <p className="font-medium text-[#29252E] capitalize mt-0.5">
                  {formatReadableDate(data.date)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 min-w-0">
              <span className="mt-0.5 p-2 rounded-xl bg-[#B9D9F5]/55 text-[#29252E] shrink-0">
                <SunDialIcon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-[#29252E]/50">Hora</p>
                <p className="font-medium text-[#29252E] tabular-nums mt-0.5">{data.time}</p>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 py-2 border-b border-[#29252E]/8">
            <span className="mt-0.5 p-2 rounded-xl bg-[#D5C2F0]/45 text-[#29252E] shrink-0">
              <CaféCupIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-[#29252E]/50">Lugar</p>
              <p className="font-editorial text-xl font-semibold text-[#29252E] mt-0.5 break-words">
                {data.restaurant}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 py-2 border-b border-[#29252E]/8">
            <span className="mt-0.5 p-2 rounded-xl bg-[#B9D9F5]/45 text-[#29252E] shrink-0">
              <CompassPointIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-[#29252E]/50">Dirección</p>
              <p className="text-[#29252E]/85 leading-relaxed mt-0.5 break-words">{data.address}</p>
            </div>
          </div>

          <div className="flex items-start gap-3 py-2 border-b border-[#29252E]/8">
            <span className="mt-0.5 p-2 rounded-xl bg-[#F8E8A8]/50 text-[#29252E] shrink-0">
              <CompassPointIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-[#29252E]/50">
                Punto de encuentro
              </p>
              <p className="text-[#29252E]/85 leading-relaxed mt-0.5 break-words">{data.meetingPoint}</p>
            </div>
          </div>

          <div className="pt-3">
            <p className="text-[11px] uppercase tracking-wider text-[#29252E]/50 mb-2">
              Mensaje personal
            </p>
            <blockquote className="font-editorial text-lg sm:text-xl italic text-[#29252E]/90 leading-relaxed whitespace-pre-wrap break-words bg-white/55 rounded-2xl p-4 sm:p-5 border border-[#29252E]/8">
              “{data.personalMessage}”
            </blockquote>
          </div>
        </div>

        <div className="mt-9 pt-6 border-t border-[#29252E]/10 flex flex-col items-center text-center">
          <p className="font-editorial text-2xl font-semibold tracking-wider text-[#29252E]">
            # 一日三秋
          </p>
          {isSent && sentAt && (
            <p className="mt-2 text-[11px] text-[#29252E]/45">
              Enviada el{' '}
              {new Intl.DateTimeFormat('es-ES', {
                day: 'numeric',
                month: 'long',
                hour: '2-digit',
                minute: '2-digit',
              }).format(sentAt.toDate())}
            </p>
          )}

          {dateCompletedAt && (
            <div className="mt-4 w-full rounded-2xl bg-white/70 border border-[#29252E]/10 px-4 py-3.5 text-center space-y-1.5">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#29252E]/60 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                <span>Encuentro realizado · N.º {Math.max(1, datesCount ?? 1)}</span>
              </p>
              {dateReflection && (
                <p className="font-editorial text-base italic text-[#29252E]/85">
                  “{dateReflection}”
                </p>
              )}
            </div>
          )}

          {!dateCompletedAt && isSent && canMarkDateCompleted && onMarkDateCompleted && (
            <motion.button
              type="button"
              disabled={markingCompleted}
              whileTap={{ scale: 0.96 }}
              onClick={() => void onMarkDateCompleted()}
              className="mt-5 px-5 py-2.5 rounded-full bg-[#F8E8A8] hover:brightness-95 text-xs font-semibold text-[#29252E] transition min-h-[44px] inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{markingCompleted ? 'Guardando…' : 'Ya nos vimos'}</span>
            </motion.button>
          )}
        </div>
      </div>
    </motion.article>
  );
};
