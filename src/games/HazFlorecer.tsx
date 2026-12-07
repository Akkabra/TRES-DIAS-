import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { Droplets, Hand, RotateCcw, Sun } from 'lucide-react';
import { saveGameResult } from '../services/invitationService';
import { playBloomChord, playSoftNote } from './soundEffects';

interface HazFlorecerProps {
  user: User;
  invitationId: string;
  committedTotalPoints: number;
  onPendingPointsChange?: (pending: number) => void;
}

const STAGES = [
  {
    step: 1,
    title: 'Semilla',
    hint: 'Una pequeña semilla descansa en la tierra tibia.',
    actionLabel: 'Tocar la maceta',
    icon: 'hand' as const,
  },
  {
    step: 2,
    title: 'Primer brote',
    hint: 'Un diminuto brote asoma buscando el día.',
    actionLabel: 'Regar con calma',
    icon: 'water' as const,
  },
  {
    step: 3,
    title: 'Pequeño tallo',
    hint: 'El tallo se estira suave hacia la luz.',
    actionLabel: 'Acompañar el brote',
    icon: 'hand' as const,
  },
  {
    step: 4,
    title: 'Crecimiento de hojas',
    hint: 'Sus primeras hojas se abren para respirar.',
    actionLabel: 'Regar suavemente',
    icon: 'water' as const,
  },
  {
    step: 5,
    title: 'Formación del capullo',
    hint: 'Un capullo dorado comienza a tomar forma.',
    actionLabel: 'Dar un poco de sol',
    icon: 'sun' as const,
  },
  {
    step: 6,
    title: 'Girasol completamente florecido',
    hint: 'Ha florecido por completo.',
    actionLabel: 'Cultivar otro',
    icon: 'reset' as const,
  },
];

export const HazFlorecer: React.FC<HazFlorecerProps> = ({
  user,
  invitationId,
  committedTotalPoints,
  onPendingPointsChange,
}) => {
  const [stageIndex, setStageIndex] = useState(0);
  const [waterPulse, setWaterPulse] = useState(false);
  const [unbankedPoints, setUnbankedPoints] = useState(0);
  const [lastEarnedText, setLastEarnedText] = useState<string | null>(null);

  const unbankedRef = useRef(0);

  useEffect(() => {
    onPendingPointsChange?.(unbankedPoints);
  }, [unbankedPoints, onPendingPointsChange]);

  // Persist any partial progress if the user switches games or leaves the tab before finishing stage 6
  useEffect(() => {
    return () => {
      const pending = unbankedRef.current;
      if (pending > 0) {
        unbankedRef.current = 0;
        void saveGameResult(user, invitationId, 'haz_florecer', pending, {
          bloomsIncrement: 0,
        }).catch((err) => {
          console.error('Error guardando progreso parcial de Haz florecer:', err);
        });
      }
      onPendingPointsChange?.(0);
    };
  }, [user, invitationId, onPendingPointsChange]);

  const currentStage = STAGES[stageIndex];
  const isComplete = stageIndex === STAGES.length - 1;

  const handleAdvance = () => {
    if (isComplete) {
      setStageIndex(0);
      setLastEarnedText(null);
      playSoftNote(440, 0.12);
      return;
    }

    const nextIndex = stageIndex + 1;
    setStageIndex(nextIndex);

    if (currentStage.icon === 'water') {
      setWaterPulse(true);
      window.setTimeout(() => setWaterPulse(false), 650);
    }

    const stepPoints = nextIndex === STAGES.length - 1 ? 2 : 1;
    const nextUnbanked = unbankedRef.current + stepPoints;

    if (nextIndex === STAGES.length - 1) {
      unbankedRef.current = 0;
      setUnbankedPoints(0);
      setLastEarnedText(`+${nextUnbanked} pts al marcador`);
      playBloomChord();
      void saveGameResult(user, invitationId, 'haz_florecer', nextUnbanked, {
        bloomsIncrement: 1,
      }).catch((err) => {
        console.error('Error guardando puntos de Haz florecer:', err);
      });
    } else {
      unbankedRef.current = nextUnbanked;
      setUnbankedPoints(nextUnbanked);
      setLastEarnedText(`+${stepPoints} pt`);
      playSoftNote(440 + nextIndex * 65, 0.16);
    }
  };

  return (
    <div className="max-w-lg mx-auto">
      <div className="mb-2.5 sm:mb-3 px-1 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#29252E]">Haz florecer</h2>
          <p className="text-[11px] sm:text-xs text-[#29252E]/60 truncate">
            Paso {currentStage.step} de 6
            {lastEarnedText ? ` · ${lastEarnedText}` : ''}
          </p>
        </div>
        <div className="text-right tabular-nums shrink-0">
          <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-[#29252E]/50">General</p>
          <p className="text-xs sm:text-sm font-semibold text-[#29252E]">
            {committedTotalPoints + unbankedPoints} pts
          </p>
        </div>
      </div>

      <div className="relative w-full h-[clamp(320px,54dvh,450px)] rounded-3xl overflow-hidden border border-[#29252E]/10 bg-gradient-to-b from-[#B9D9F5]/45 via-[#F7F4EF] to-[#F8E8A8]/30 flex flex-col items-center justify-between p-4 sm:p-6 select-none shadow-sm">
        {/* Top stage description */}
        <div className="text-center max-w-xs z-10">
          <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#29252E]">
            {currentStage.title}
          </h3>
          <p className="mt-1 text-xs text-[#29252E]/70 leading-relaxed">{currentStage.hint}</p>
        </div>

        {/* Celebration petals when fully bloomed */}
        <AnimatePresence>
          {isComplete && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 pointer-events-none overflow-hidden"
            >
              {[15, 28, 42, 58, 74, 86].map((leftPct, idx) => (
                <motion.div
                  key={leftPct}
                  initial={{ y: -20, opacity: 0, rotate: 0 }}
                  animate={{
                    y: 420,
                    opacity: [0, 0.9, 0.9, 0],
                    rotate: idx % 2 === 0 ? 140 : -140,
                  }}
                  transition={{
                    duration: 3.6 + idx * 0.3,
                    repeat: Infinity,
                    delay: idx * 0.4,
                    ease: 'linear',
                  }}
                  style={{ left: `${leftPct}%` }}
                  className="absolute w-3 h-4 rounded-full bg-[#F8E8A8] border border-[#E5B842]/30"
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Water droplets */}
        <AnimatePresence>
          {waterPulse && (
            <motion.div
              initial={{ opacity: 0, y: -24 }}
              animate={{ opacity: [0, 1, 0], y: 40 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="absolute top-28 flex gap-3 pointer-events-none"
            >
              <span className="w-2 h-3 rounded-full bg-[#B9D9F5]" />
              <span className="w-2 h-3 rounded-full bg-[#7FB3E3]" />
              <span className="w-2 h-3 rounded-full bg-[#B9D9F5]" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Center interactive terracotta pot + botanical growth */}
        <button
          type="button"
          onClick={handleAdvance}
          aria-label={currentStage.actionLabel}
          className="relative flex flex-col items-center justify-end h-52 sm:h-64 w-52 sm:w-56 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#29252E] rounded-3xl touch-manipulation"
        >
          <div className="relative flex flex-col items-center justify-end h-36 sm:h-44 w-full">
            {/* Stage 1: Seed */}
            {stageIndex === 0 && (
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-4 h-5 rounded-full bg-[#6B4E3D] mb-[-4px] shadow-xs"
              />
            )}

            {/* Stage 2+: Stem & Leaves */}
            {stageIndex >= 1 && (
              <motion.svg
                viewBox="0 0 120 150"
                className="w-32 h-40 overflow-visible mb-[-8px]"
                initial={{ scaleY: 0.4, opacity: 0 }}
                animate={{ scaleY: 1, opacity: 1 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformOrigin: 'bottom center' }}
              >
                {/* Stem */}
                <motion.path
                  d={
                    stageIndex === 1
                      ? 'M60,150 Q60,132 62,124'
                      : stageIndex === 2
                        ? 'M60,150 Q56,115 60,92'
                        : 'M60,150 Q54,105 60,55'
                  }
                  fill="none"
                  stroke="#6C9461"
                  strokeWidth={stageIndex >= 3 ? '5.5' : '4'}
                  strokeLinecap="round"
                />

                {/* First tiny sprout leaves (Stage 2+) */}
                {stageIndex === 1 && (
                  <path d="M62,124 Q72,116 74,124 Q68,128 62,124 Z" fill="#89B37D" />
                )}

                {/* Leaves (Stage 3+) */}
                {stageIndex >= 2 && (
                  <motion.path
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    d="M58,118 C40,112 36,96 52,100 C56,101 58,110 58,118 Z"
                    fill="#7FA973"
                  />
                )}
                {stageIndex >= 3 && (
                  <>
                    <motion.path
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      d="M60,96 C80,90 86,72 68,78 C62,80 60,88 60,96 Z"
                      fill="#6C9461"
                    />
                    <motion.path
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      d="M58,82 C42,74 38,58 54,64 C58,66 58,74 58,82 Z"
                      fill="#8CB880"
                    />
                  </>
                )}

                {/* Bud (Stage 5) */}
                {stageIndex === 4 && (
                  <motion.g
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transform="translate(60, 48)"
                  >
                    <circle cx="0" cy="0" r="12" fill="#F8E8A8" />
                    <path d="M-12,2 Q0,16 12,2 Q0,10 -12,2 Z" fill="#6C9461" />
                  </motion.g>
                )}
              </motion.svg>
            )}

            {/* Fully bloomed project sunflower (Stage 6) */}
            {isComplete && (
              <motion.img
                src="/assets/aistudio/Girasol_dorado_sobre_fondo_negro_437ba984.png"
                alt="Girasol florecido"
                initial={{ scale: 0.25, opacity: 0, rotate: -15 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="absolute top-0 w-28 h-28 object-contain drop-shadow-sm"
              />
            )}
          </div>

          {/* Terracotta Pot */}
          <svg viewBox="0 0 120 76" className="w-28 h-20 drop-shadow-sm shrink-0">
            <ellipse cx="60" cy="12" rx="46" ry="7" fill="#5D4438" />
            <rect x="10" y="10" width="100" height="14" rx="5" fill="#C97353" />
            <polygon points="18,24 102,24 90,72 30,72" fill="#B86243" />
            <rect x="16" y="24" width="88" height="4" fill="#9E4F33" fillOpacity="0.3" />
          </svg>
        </button>

        {/* Action Button */}
        <button
          type="button"
          onClick={handleAdvance}
          className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px] z-10 shadow-xs"
        >
          {currentStage.icon === 'hand' && <Hand className="w-4 h-4" />}
          {currentStage.icon === 'water' && <Droplets className="w-4 h-4" />}
          {currentStage.icon === 'sun' && <Sun className="w-4 h-4" />}
          {currentStage.icon === 'reset' && <RotateCcw className="w-4 h-4" />}
          <span>{currentStage.actionLabel}</span>
        </button>
      </div>
    </div>
  );
};
