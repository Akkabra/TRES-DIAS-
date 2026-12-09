import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { motion } from 'motion/react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { SproutLeafIcon } from '../components/BotanicalIcons';
import { saveGameResult } from '../services/invitationService';
import { SunWithBlueGlasses } from './ElCaminoDelSol';
import {
  createMemoryDeck,
  MEMORY_LEVELS,
  type MemoryCard,
  type MemoryMotifId,
} from './gameEngines';
import { playBloomChord, playSoftNote, triggerHaptic } from './soundEffects';

interface RecuerdosDeGirasolProps {
  user: User;
  invitationId: string;
  committedTotalPoints: number;
  onPendingPointsChange?: (pending: number) => void;
}

type Phase = 'TITLE' | 'PLAYING' | 'LEVEL_CLEAR' | 'ALL_CLEAR';


const MotifGraphic: React.FC<{ motif: MemoryMotifId }> = ({ motif }) => {
  switch (motif) {
    case 'sol_gafas':
      return <SunWithBlueGlasses facing="up" sizeClass="w-11 h-11" />;
    case 'girasol':
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10">
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <ellipse key={deg} cx="20" cy="8" rx="2.6" ry="5.5" fill="#F5CB4C" transform={`rotate(${deg} 20 20)`} />
          ))}
          <circle cx="20" cy="20" r="6.5" fill="#5A3E2E" />
        </svg>
      );
    case 'mariposa':
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10">
          <path
            d="M20 20 C12 8 4 11 7 20 C4 28 12 31 20 22 C28 31 36 28 33 20 C36 11 28 8 20 20 Z"
            fill="#8EAEE0"
          />
          <ellipse cx="20" cy="20" rx="1.8" ry="7.5" fill="#29252E" />
        </svg>
      );
    case 'regadera':
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10">
          <rect x="13" y="16" width="15" height="12" rx="3" fill="#6BA4C4" />
          <path d="M13 20 L6 14 L8 12 L15 18" fill="#578EAD" />
          <path d="M28 18 C34 17 34 26 28 25" fill="none" stroke="#4D809E" strokeWidth="2.5" />
          <circle cx="5" cy="12" r="2" fill="#90C7E6" />
        </svg>
      );
    case 'carta':
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10">
          <rect x="6" y="11" width="28" height="18" rx="3" fill="#F5E4C8" stroke="#B68B61" strokeWidth="1.5" />
          <path d="M7 12 L20 22 L33 12" fill="none" stroke="#B68B61" strokeWidth="1.5" />
          <circle cx="20" cy="21" r="2.2" fill="#C96F5D" />
        </svg>
      );
    case 'molino':
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10">
          <polygon points="15,34 25,34 22,15 18,15" fill="#EDE4D5" stroke="#8C7B6A" strokeWidth="1.3" />
          <line x1="20" y1="6" x2="20" y2="24" stroke="#5A4B40" strokeWidth="2" />
          <line x1="11" y1="15" x2="29" y2="15" stroke="#5A4B40" strokeWidth="2" />
          <circle cx="20" cy="15" r="2.2" fill="#E6B84D" />
        </svg>
      );
  }
};

export const RecuerdosDeGirasol: React.FC<RecuerdosDeGirasolProps> = ({
  user,
  invitationId,
  committedTotalPoints,
  onPendingPointsChange,
}) => {
  const [phase, setPhase] = useState<Phase>('TITLE');
  const [levelIdx, setLevelIdx] = useState(0);
  const [cards, setCards] = useState<MemoryCard[]>(() => createMemoryDeck(MEMORY_LEVELS[0].pairs));
  const [flippedUids, setFlippedUids] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [streak, setStreak] = useState(0);
  const [moves, setMoves] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const [saving, setSaving] = useState(false);

  const unbankedRef = useRef(0);
  const flushedRef = useRef(false);
  const mismatchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (mismatchTimerRef.current !== null) {
        window.clearTimeout(mismatchTimerRef.current);
      }
      const pending = unbankedRef.current;
      if (pending > 0 && !flushedRef.current) {
        unbankedRef.current = 0;
        flushedRef.current = true;
        void saveGameResult(user, invitationId, 'recuerdos_girasol', pending, {
          isFullRound: false,
        }).catch((err) => {
          console.error('Error guardando progreso parcial de Recuerdos de girasol:', err);
        });
      }
      onPendingPointsChange?.(0);
    };
  }, [user, invitationId, onPendingPointsChange]);

  const persistFinal = useCallback(
    (points: number, isFullRound: boolean) => {
      if (points <= 0) {
        onPendingPointsChange?.(0);
        return;
      }
      flushedRef.current = true;
      unbankedRef.current = 0;
      setSaving(true);
      void saveGameResult(user, invitationId, 'recuerdos_girasol', points, {
        isFullRound,
      })
        .finally(() => {
          setSaving(false);
          onPendingPointsChange?.(0);
        })
        .catch((err) => {
          console.error('Error guardando puntaje de Recuerdos de girasol:', err);
        });
    },
    [user, invitationId, onPendingPointsChange]
  );

  const startNewRun = () => {
    if (mismatchTimerRef.current !== null) {
      window.clearTimeout(mismatchTimerRef.current);
    }
    flushedRef.current = false;
    unbankedRef.current = 0;
    setLevelIdx(0);
    setSessionScore(0);
    setStreak(0);
    setMoves(0);
    setFlippedUids([]);
    setLocked(false);
    setCards(createMemoryDeck(MEMORY_LEVELS[0].pairs));
    onPendingPointsChange?.(0);
    setPhase('PLAYING');
    playSoftNote(523.25, 0.12);
  };

  const advanceLevel = () => {
    const nextIdx = levelIdx + 1;
    setLevelIdx(nextIdx);
    setStreak(0);
    setMoves(0);
    setFlippedUids([]);
    setLocked(false);
    setCards(createMemoryDeck(MEMORY_LEVELS[nextIdx].pairs));
    setPhase('PLAYING');
    playSoftNote(587.33, 0.12);
  };

  const handleCardPress = (uid: number) => {
    if (phase !== 'PLAYING' || locked) return;
    const card = cards.find((c) => c.uid === uid);
    if (!card || card.matched || flippedUids.includes(uid)) return;

    const nextFlipped = [...flippedUids, uid];
    setFlippedUids(nextFlipped);
    playSoftNote(493.88, 0.06);

    if (nextFlipped.length < 2) return;

    setMoves((m) => m + 1);
    const [firstUid, secondUid] = nextFlipped;
    const first = cards.find((c) => c.uid === firstUid);
    const second = cards.find((c) => c.uid === secondUid);

    if (first && second && first.motif === second.motif) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      const pts = 3 + (nextStreak >= 2 ? 2 : 0);
      const nextCards = cards.map((c) =>
        c.uid === firstUid || c.uid === secondUid ? { ...c, matched: true } : c
      );
      setCards(nextCards);
      setFlippedUids([]);
      triggerHaptic(18);
      playSoftNote(783.99, 0.12);

      const allMatched = nextCards.every((c) => c.matched);
      const levelClearBonus = allMatched ? 6 : 0;
      const updatedTotal = sessionScore + pts + levelClearBonus;
      setSessionScore(updatedTotal);
      unbankedRef.current = updatedTotal;
      onPendingPointsChange?.(updatedTotal);

      if (allMatched) {
        playBloomChord();
        triggerHaptic(28);
        if (levelIdx + 1 >= MEMORY_LEVELS.length) {
          setPhase('ALL_CLEAR');
          persistFinal(updatedTotal, true);
        } else {
          setPhase('LEVEL_CLEAR');
        }
      }
      return;
    }

    setLocked(true);
    setStreak(0);
    mismatchTimerRef.current = window.setTimeout(() => {
      setFlippedUids([]);
      setLocked(false);
    }, 680);
  };

  const spec = MEMORY_LEVELS[levelIdx];
  const liveGeneralTotal =
    committedTotalPoints + (phase !== 'ALL_CLEAR' || saving ? sessionScore : 0);

  return (
    <div className="max-w-lg mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 sm:mb-3 px-1">
        <div className="min-w-0">
          <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#29252E]">
            Recuerdos de girasol
          </h2>
          <p className="text-[11px] sm:text-xs text-[#29252E]/60">
            Nivel {spec.level}/{MEMORY_LEVELS.length} · {spec.name}
          </p>
        </div>
        <div className="flex items-center gap-3 text-right tabular-nums shrink-0">
          {phase === 'PLAYING' && (
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#29252E]/50">Intentos</p>
              <p className="text-xs sm:text-sm font-semibold text-[#29252E]">{moves}</p>
            </div>
          )}
          <div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#29252E]/50">General</p>
            <p className="text-xs sm:text-sm font-semibold text-[#29252E]">
              {liveGeneralTotal} pts
            </p>
          </div>
        </div>
      </div>

      <div className="relative rounded-3xl overflow-hidden border border-[#29252E]/10 bg-gradient-to-b from-[#FAF5EE] to-[#F3ECDF] p-3.5 sm:p-5 shadow-sm min-h-[330px] flex flex-col justify-center">
        <div
          className={`grid gap-2.5 sm:gap-3 mx-auto w-full ${
            spec.cols === 3 ? 'grid-cols-3 max-w-[300px]' : 'grid-cols-4 max-w-[340px]'
          }`}
        >
          {cards.map((card) => {
            const isFaceUp = card.matched || flippedUids.includes(card.uid);
            return (
              <motion.button
                key={card.uid}
                type="button"
                onClick={() => handleCardPress(card.uid)}
                whileTap={{ scale: 0.95 }}
                className={`aspect-square rounded-2xl border flex items-center justify-center transition-colors select-none touch-manipulation ${
                  card.matched
                    ? 'bg-[#FEF3C7]/85 border-[#D9B64E]/60'
                    : isFaceUp
                      ? 'bg-white border-[#29252E]/20 shadow-xs'
                      : 'bg-[#E6DFD2] border-[#29252E]/10 hover:bg-[#DDD5C5]'
                }`}
              >
                {isFaceUp ? (
                  <motion.div
                    initial={{ scale: 0.72, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.16 }}
                  >
                    <MotifGraphic motif={card.motif} />
                  </motion.div>
                ) : (
                  <SproutLeafIcon className="w-5 h-5 text-[#29252E]/25" />
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Title Overlay */}
        {phase === 'TITLE' && (
          <div className="absolute inset-0 bg-[#F7F4EF]/90 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10">
            <h3 className="font-editorial text-3xl font-semibold text-[#29252E]">
              Recuerdos de girasol
            </h3>
            <p className="mt-2 text-sm text-[#29252E]/75 max-w-xs leading-relaxed">
              Voltea las tarjetas del jardín, encuentra cada par sin prisa y encadena aciertos seguidos para sumar puntos extra.
            </p>
            <button
              type="button"
              onClick={startNewRun}
              className="mt-6 px-8 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
            >
              Abrir álbum
            </button>
          </div>
        )}

        {/* Level Clear Overlay */}
        {phase === 'LEVEL_CLEAR' && (
          <div className="absolute inset-0 bg-[#F7F4EF]/92 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10">
            <p className="text-xs uppercase tracking-[0.2em] text-[#3F7050]">
              Página completada
            </p>
            <h3 className="font-editorial text-3xl font-semibold text-[#29252E] mt-2 tabular-nums">
              {sessionScore} pts acumulados
            </h3>
            <p className="mt-2 text-sm text-[#29252E]/70">
              Pares encontrados en {moves} intentos.
            </p>
            <button
              type="button"
              onClick={advanceLevel}
              className="mt-6 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
            >
              <span>Siguiente página</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* All Clear Overlay */}
        {phase === 'ALL_CLEAR' && (
          <div className="absolute inset-0 bg-[#F7F4EF]/92 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10">
            <p className="text-xs uppercase tracking-[0.2em] text-[#C48216]">
              Álbum completo
            </p>
            <h3 className="font-editorial text-4xl font-semibold text-[#29252E] mt-2 tabular-nums">
              +{sessionScore} pts
            </h3>
            <p className="mt-2 text-sm text-[#29252E]/70 tabular-nums">
              Puntaje general acumulado:{' '}
              <strong className="font-semibold text-[#29252E]">{liveGeneralTotal} pts</strong>
            </p>
            <button
              type="button"
              onClick={startNewRun}
              className="mt-6 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Jugar otra vez</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
