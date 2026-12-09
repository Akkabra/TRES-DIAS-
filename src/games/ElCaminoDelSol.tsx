import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import { CompassPointIcon, SproutLeafIcon } from '../components/BotanicalIcons';
import { saveGameResult } from '../services/invitationService';
import {
  CAMINO_LEVELS,
  createCaminoLevelState,
  rotateCaminoFacing,
  stepCaminoSun,
  toggleCaminoMirror,
  type CaminoState,
  type Direction,
} from './gameEngines';
import { playBloomChord, playSoftNote, triggerHaptic } from './soundEffects';

interface ElCaminoDelSolProps {
  user: User;
  invitationId: string;
  committedTotalPoints: number;
  onPendingPointsChange?: (pending: number) => void;
}

type Phase = 'TITLE' | 'PLAYING' | 'LEVEL_CLEAR' | 'ALL_CLEAR';


/** Custom SVG Sun wearing semi-square cobalt-blue glasses */
export const SunWithBlueGlasses: React.FC<{
  facing?: Direction;
  sizeClass?: string;
}> = ({ facing = 'up', sizeClass = 'w-10 h-10' }) => {
  const beamRotation =
    facing === 'up' ? 0 : facing === 'right' ? 90 : facing === 'down' ? 180 : 270;

  return (
    <svg viewBox="0 0 64 64" className={`${sizeClass} overflow-visible select-none`}>
      {/* Facing beam emitter indicator */}
      <g transform={`rotate(${beamRotation} 32 32)`}>
        <polygon points="32,-2 26,8 38,8" fill="#F59E0B" opacity="0.92" />
      </g>

      {/* Warm sun rays */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <line
          key={deg}
          x1="32"
          y1="7"
          x2="32"
          y2="13"
          stroke="#F4B740"
          strokeWidth="3.2"
          strokeLinecap="round"
          transform={`rotate(${deg} 32 32)`}
        />
      ))}

      {/* Sun face */}
      <circle cx="32" cy="32" r="17.5" fill="#F9DA6B" stroke="#E2A42B" strokeWidth="1.6" />

      {/* Semi-square cobalt-blue glasses (tribute) */}
      <g>
        {/* Left & right temple arms */}
        <line x1="14.5" y1="28.5" x2="18.2" y2="28.5" stroke="#1D4ED8" strokeWidth="2.3" strokeLinecap="round" />
        <line x1="45.8" y1="28.5" x2="49.5" y2="28.5" stroke="#1D4ED8" strokeWidth="2.3" strokeLinecap="round" />
        {/* Bridge */}
        <path d="M29.8 28.8 Q32 27.2 34.2 28.8" stroke="#1D4ED8" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        {/* Left semi-square blue frame */}
        <rect
          x="17.5"
          y="24.2"
          width="12.5"
          height="10.2"
          rx="3"
          fill="#60A5FA"
          fillOpacity="0.48"
          stroke="#1D4ED8"
          strokeWidth="2.4"
        />
        {/* Right semi-square blue frame */}
        <rect
          x="34"
          y="24.2"
          width="12.5"
          height="10.2"
          rx="3"
          fill="#60A5FA"
          fillOpacity="0.48"
          stroke="#1D4ED8"
          strokeWidth="2.4"
        />
        {/* Subtle lens gleam */}
        <line x1="20" y1="26.5" x2="23" y2="29.5" stroke="#EFF6FF" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />
        <line x1="36.5" y1="26.5" x2="39.5" y2="29.5" stroke="#EFF6FF" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />
      </g>

      {/* Warm gentle smile */}
      <path
        d="M26.5 39.2 Q32 43.2 37.5 39.2"
        fill="none"
        stroke="#7C4F1D"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
};

export const ElCaminoDelSol: React.FC<ElCaminoDelSolProps> = ({
  user,
  invitationId,
  committedTotalPoints,
  onPendingPointsChange,
}) => {
  const [phase, setPhase] = useState<Phase>('TITLE');
  const [levelIdx, setLevelIdx] = useState(0);
  const [camino, setCamino] = useState<CaminoState>(() => createCaminoLevelState(0));
  const [sessionScore, setSessionScore] = useState(0);
  const [lastLevelPoints, setLastLevelPoints] = useState(0);
  const [saving, setSaving] = useState(false);

  const unbankedRef = useRef(0);
  const flushedRef = useRef(false);
  const awardedLevelsRef = useRef<Set<number>>(new Set());

  // Flush partial progress on unmount
  useEffect(() => {
    return () => {
      const pending = unbankedRef.current;
      if (pending > 0 && !flushedRef.current) {
        unbankedRef.current = 0;
        flushedRef.current = true;
        void saveGameResult(user, invitationId, 'camino_del_sol', pending, {
          isFullRound: false,
        }).catch((err) => {
          console.error('Error guardando progreso parcial de El camino del sol:', err);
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
      void saveGameResult(user, invitationId, 'camino_del_sol', points, {
        isFullRound,
      })
        .finally(() => {
          setSaving(false);
          onPendingPointsChange?.(0);
        })
        .catch((err) => {
          console.error('Error guardando puntaje de El camino del sol:', err);
        });
    },
    [user, invitationId, onPendingPointsChange]
  );

  const handleStateTransition = useCallback(
    (prev: CaminoState, next: CaminoState) => {
      let gainedNow = 0;
      const newCrystals = next.collectedCrystals.length - prev.collectedCrystals.length;
      if (newCrystals > 0) {
        gainedNow += newCrystals * 2;
        playSoftNote(880, 0.12);
        triggerHaptic(18);
      }

      if (next.status === 'solved' && !awardedLevelsRef.current.has(next.levelIndex)) {
        awardedLevelsRef.current.add(next.levelIndex);
        const solveBonus = 8 + next.levelIndex * 2;
        gainedNow += solveBonus;
        const totalAfter = sessionScore + gainedNow;
        setLastLevelPoints(solveBonus + next.collectedCrystals.length * 2);
        setSessionScore(totalAfter);
        unbankedRef.current = totalAfter;
        onPendingPointsChange?.(totalAfter);
        playBloomChord();
        triggerHaptic(30);

        if (levelIdx + 1 >= CAMINO_LEVELS.length) {
          setPhase('ALL_CLEAR');
          persistFinal(totalAfter, true);
        } else {
          setPhase('LEVEL_CLEAR');
        }
        return;
      }

      if (gainedNow > 0) {
        const totalAfter = sessionScore + gainedNow;
        setSessionScore(totalAfter);
        unbankedRef.current = totalAfter;
        onPendingPointsChange?.(totalAfter);
      } else if (next.moves !== prev.moves || next.facing !== prev.facing) {
        playSoftNote(523.25, 0.06);
        triggerHaptic(10);
      }
    },
    [levelIdx, onPendingPointsChange, persistFinal, sessionScore]
  );

  const moveSun = useCallback(
    (dir: Direction) => {
      if (phase !== 'PLAYING') return;
      const next = stepCaminoSun(camino, dir);
      setCamino(next);
      handleStateTransition(camino, next);
    },
    [camino, handleStateTransition, phase]
  );

  const rotateBeam = useCallback(() => {
    if (phase !== 'PLAYING') return;
    const next = rotateCaminoFacing(camino);
    setCamino(next);
    handleStateTransition(camino, next);
  }, [camino, handleStateTransition, phase]);

  const flipMirror = useCallback(
    (row: number, col: number) => {
      if (phase !== 'PLAYING') return;
      const next = toggleCaminoMirror(camino, row, col);
      if (next === camino) return;
      setCamino(next);
      handleStateTransition(camino, next);
    },
    [camino, handleStateTransition, phase]
  );

  // Keyboard support for desktop convenience
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        moveSun('up');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        moveSun('down');
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        moveSun('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        moveSun('right');
      } else if (e.key === ' ' || e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        rotateBeam();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, moveSun, rotateBeam]);

  const startNewRun = () => {
    flushedRef.current = false;
    unbankedRef.current = 0;
    awardedLevelsRef.current = new Set();
    setSessionScore(0);
    setLastLevelPoints(0);
    setLevelIdx(0);
    setCamino(createCaminoLevelState(0));
    onPendingPointsChange?.(0);
    setPhase('PLAYING');
    playSoftNote(587.33, 0.12);
  };

  const resetCurrentPuzzle = () => {
    setCamino(createCaminoLevelState(levelIdx));
    playSoftNote(440, 0.08);
  };

  const advanceNextLevel = () => {
    const nextIdx = levelIdx + 1;
    setLevelIdx(nextIdx);
    setCamino(createCaminoLevelState(nextIdx));
    setPhase('PLAYING');
    playSoftNote(659.25, 0.12);
  };

  const litSet = useMemo(() => new Set(camino.litCells), [camino.litCells]);
  const spec = CAMINO_LEVELS[levelIdx];
  const liveGeneralTotal =
    committedTotalPoints + (phase !== 'ALL_CLEAR' || saving ? sessionScore : 0);

  const handleTileTap = (r: number, c: number) => {
    if (phase !== 'PLAYING') return;
    const tile = camino.tiles[r][c];
    const isRevealed = camino.revealed[r][c];

    if (isRevealed && (tile === 'mirror_slash' || tile === 'mirror_backslash')) {
      flipMirror(r, c);
      return;
    }

    const dr = r - camino.sunPos.row;
    const dc = c - camino.sunPos.col;
    if (Math.abs(dr) + Math.abs(dc) === 1) {
      if (dr === -1) moveSun('up');
      else if (dr === 1) moveSun('down');
      else if (dc === -1) moveSun('left');
      else if (dc === 1) moveSun('right');
    } else if (r === camino.sunPos.row && c === camino.sunPos.col) {
      rotateBeam();
    }
  };

  return (
    <div className="max-w-lg mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 sm:mb-3 px-1">
        <div className="min-w-0">
          <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#29252E]">
            El camino del sol
          </h2>
          <p className="text-[11px] sm:text-xs text-[#29252E]/60">
            Nivel {spec.level}/{CAMINO_LEVELS.length} · {spec.name}
          </p>
        </div>
        <div className="flex items-center gap-3 text-right tabular-nums shrink-0">
          {phase === 'PLAYING' && (
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#29252E]/50">Brotes</p>
              <p className="text-xs sm:text-sm font-semibold text-[#C48216]">
                {camino.litBuds}/{camino.totalBuds} 🌻
              </p>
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

      <div className="relative rounded-3xl overflow-hidden border border-[#29252E]/10 bg-gradient-to-b from-[#FAF7EF] to-[#EDF3EC] p-3.5 sm:p-5 shadow-sm">
        {/* Top helper strip */}
        <div className="flex items-center justify-between gap-2 mb-3 text-[11px] text-[#29252E]/70">
          <span>Despeja la niebla · Toca espejos para girarlos</span>
          {phase === 'PLAYING' && (
            <button
              type="button"
              onClick={resetCurrentPuzzle}
              className="inline-flex items-center gap-1 text-[#29252E]/70 hover:text-[#29252E] px-2 py-1 rounded-lg bg-white/70 border border-[#29252E]/10"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reiniciar</span>
            </button>
          )}
        </div>

        {/* 5x5 Puzzle Grid */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2 aspect-square max-w-[320px] mx-auto w-full">
          {camino.tiles.map((rowArr, rIdx) =>
            rowArr.map((tile, cIdx) => {
              const key = `${rIdx},${cIdx}`;
              const isSun = camino.sunPos.row === rIdx && camino.sunPos.col === cIdx;
              const isRevealed = camino.revealed[rIdx][cIdx];
              const isLit = litSet.has(key);
              const isBudLit = tile === 'bud' && isLit;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleTileTap(rIdx, cIdx)}
                  aria-label={`Casilla ${rIdx + 1}-${cIdx + 1}`}
                  className={`relative rounded-xl border flex items-center justify-center transition touch-manipulation select-none overflow-hidden ${
                    !isRevealed
                      ? 'bg-[#D9E2D7] border-[#29252E]/10'
                      : isSun
                        ? 'bg-[#FEF3C7] border-[#D97706]/50 shadow-xs'
                        : isBudLit
                          ? 'bg-[#FDE68A] border-[#D97706]/60'
                          : isLit
                            ? 'bg-[#FEF9C3]/90 border-[#EAB308]/45'
                            : tile === 'hedge'
                              ? 'bg-[#6F8F6A] border-[#577453]'
                              : 'bg-white/85 border-[#29252E]/10 active:scale-95'
                  }`}
                >
                  {/* Fog pattern */}
                  {!isRevealed && (
                    <span className="w-2 h-2 rounded-full bg-[#29252E]/12" aria-hidden="true" />
                  )}

                  {/* Sun protagonist with semi-square blue glasses */}
                  {isRevealed && isSun && (
                    <SunWithBlueGlasses facing={camino.facing} sizeClass="w-10 h-10 sm:w-11 sm:h-11" />
                  )}

                  {/* Hedge */}
                  {isRevealed && !isSun && tile === 'hedge' && (
                    <svg viewBox="0 0 32 32" className="w-7 h-7">
                      <circle cx="11" cy="18" r="7" fill="#547350" />
                      <circle cx="21" cy="17" r="7" fill="#5D7D59" />
                      <circle cx="16" cy="12" r="7" fill="#678962" />
                    </svg>
                  )}

                  {/* Mirrors */}
                  {isRevealed && !isSun && (tile === 'mirror_slash' || tile === 'mirror_backslash') && (
                    <svg viewBox="0 0 36 36" className="w-8 h-8">
                      <rect x="4" y="4" width="28" height="28" rx="6" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.2" />
                      {tile === 'mirror_slash' ? (
                        <line x1="9" y1="27" x2="27" y2="9" stroke="#1D4ED8" strokeWidth="3.2" strokeLinecap="round" />
                      ) : (
                        <line x1="9" y1="9" x2="27" y2="27" stroke="#1D4ED8" strokeWidth="3.2" strokeLinecap="round" />
                      )}
                    </svg>
                  )}

                  {/* Crystal */}
                  {isRevealed && !isSun && tile === 'crystal' && (
                    <SproutLeafIcon className="w-5 h-5 text-[#2563EB]" />
                  )}

                  {/* Sleeping / Blooming Sunflower Bud */}
                  {isRevealed && !isSun && tile === 'bud' && (
                    <svg viewBox="0 0 36 36" className="w-8 h-8">
                      <line x1="18" y1="20" x2="18" y2="31" stroke="#4D7C49" strokeWidth="2.5" strokeLinecap="round" />
                      {isBudLit ? (
                        <g transform="translate(18, 14)">
                          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                            <ellipse key={deg} cx="0" cy="-7" rx="2.3" ry="4.5" fill="#F59E0B" transform={`rotate(${deg})`} />
                          ))}
                          <circle cx="0" cy="0" r="4.5" fill="#5A3E2E" />
                        </g>
                      ) : (
                        <g>
                          <circle cx="18" cy="16" r="5" fill="#6D8E54" />
                          <path d="M14 14 Q18 9 22 14" fill="#E6C96E" />
                        </g>
                      )}
                    </svg>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Tactile Explorer Controls (Step + Rotate Ray) */}
        {phase === 'PLAYING' && (
          <div className="mt-4 flex items-center justify-between gap-3 max-w-[320px] mx-auto">
            <div className="grid grid-cols-3 gap-1.5 flex-1">
              <div />
              <button
                type="button"
                onClick={() => moveSun('up')}
                aria-label="Mover arriba"
                className="h-11 rounded-xl bg-white/85 border border-[#29252E]/10 flex items-center justify-center text-[#29252E] active:bg-[#F8E8A8]/80"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <div />
              <button
                type="button"
                onClick={() => moveSun('left')}
                aria-label="Mover izquierda"
                className="h-11 rounded-xl bg-white/85 border border-[#29252E]/10 flex items-center justify-center text-[#29252E] active:bg-[#F8E8A8]/80"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => moveSun('down')}
                aria-label="Mover abajo"
                className="h-11 rounded-xl bg-white/85 border border-[#29252E]/10 flex items-center justify-center text-[#29252E] active:bg-[#F8E8A8]/80"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => moveSun('right')}
                aria-label="Mover derecha"
                className="h-11 rounded-xl bg-white/85 border border-[#29252E]/10 flex items-center justify-center text-[#29252E] active:bg-[#F8E8A8]/80"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={rotateBeam}
              className="px-4 py-3 rounded-2xl bg-[#DBEAFE] border border-[#2563EB]/25 text-[#1E3A8A] text-xs font-semibold flex flex-col items-center justify-center gap-1 min-h-[92px] active:scale-95 transition shrink-0"
            >
              <RotateCw className="w-5 h-5" />
              <span>Girar rayo</span>
            </button>
          </div>
        )}

        {/* Title Overlay */}
        {phase === 'TITLE' && (
          <div className="absolute inset-0 bg-[#F7F4EF]/92 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10">
            <SunWithBlueGlasses facing="up" sizeClass="w-16 h-16 mb-3" />
            <h3 className="font-editorial text-3xl font-semibold text-[#29252E]">
              El camino del sol
            </h3>
            <p className="mt-2 text-sm text-[#29252E]/75 max-w-xs leading-relaxed">
              Explora el jardín cubierto de niebla, recoge destellos azules y orienta los espejos para despertar todos los brotes con la luz del sol.
            </p>
            <button
              type="button"
              onClick={startNewRun}
              className="mt-6 inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
            >
              <CompassPointIcon className="w-4 h-4" />
              <span>Explorar nivel 1</span>
            </button>
          </div>
        )}

        {/* Level Clear Overlay */}
        {phase === 'LEVEL_CLEAR' && (
          <div className="absolute inset-0 bg-[#F7F4EF]/92 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10">
            <SunWithBlueGlasses facing="up" sizeClass="w-14 h-14 mb-2" />
            <p className="text-xs uppercase tracking-[0.2em] text-[#3F7050]">
              Sendero iluminado
            </p>
            <h3 className="font-editorial text-3xl font-semibold text-[#29252E] mt-2 tabular-nums">
              +{lastLevelPoints} pts
            </h3>
            <p className="mt-2 text-sm text-[#29252E]/70">
              Todos los brotes de {spec.name} despertaron.
            </p>
            <button
              type="button"
              onClick={advanceNextLevel}
              className="mt-6 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
            >
              <span>Siguiente mapa</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* All Clear Overlay */}
        {phase === 'ALL_CLEAR' && (
          <div className="absolute inset-0 bg-[#F7F4EF]/92 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10">
            <SunWithBlueGlasses facing="up" sizeClass="w-16 h-16 mb-2" />
            <p className="text-xs uppercase tracking-[0.2em] text-[#C48216]">
              Horizonte despejado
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
              <span>Explorar de nuevo</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
