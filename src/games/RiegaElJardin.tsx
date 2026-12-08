import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowRight, Droplets, RotateCcw } from 'lucide-react';
import { saveGameResult } from '../services/invitationService';
import {
  collectWaterDrop,
  evaluateRiegaLevelOutcome,
  pourWaterOnSprout,
  RIEGA_GARDEN_LEVELS,
  tickSproutTimer,
  type GardenSproutSlot,
} from './gameEngines';
import { playBloomChord, playSoftNote, triggerHaptic } from './soundEffects';

interface RiegaElJardinProps {
  user: User;
  invitationId: string;
  committedTotalPoints: number;
  onPendingPointsChange?: (pending: number) => void;
}

type Phase = 'TITLE' | 'PLAYING' | 'LEVEL_CLEAR' | 'LEVEL_LOST' | 'ALL_CLEAR';

interface FallingDrop {
  id: number;
  xPct: number; // 12..88
  yPct: number; // 0..100
  speedPctPerSec: number;
}

interface FloatingBadge {
  id: number;
  xPct: number;
  yPct: number;
  text: string;
  tone: 'water' | 'save';
}

const PLOT_CENTERS: ReadonlyArray<{ xPct: number; yPct: number }> = [
  { xPct: 20, yPct: 34 },
  { xPct: 50, yPct: 34 },
  { xPct: 80, yPct: 34 },
  { xPct: 20, yPct: 73 },
  { xPct: 50, yPct: 73 },
  { xPct: 80, yPct: 73 },
];

function createEmptySlots(witherLimitSec: number): GardenSproutSlot[] {
  return PLOT_CENTERS.map((_, id) => ({
    id,
    status: 'empty',
    hydrationPct: 0,
    witherElapsedSec: 0,
    witherLimitSec,
    cooldownSec: 0,
  }));
}

/** Custom SVG Watering Can wearing the same semi-square cobalt-blue glasses */
const WateringCanWithBlueGlasses: React.FC<{ pouring: boolean; hasWater: boolean }> = ({
  pouring,
  hasWater,
}) => (
  <svg
    viewBox="0 0 84 64"
    className={`w-16 h-12 sm:w-[72px] sm:h-[54px] overflow-visible transition-transform duration-150 ${
      pouring && hasWater ? '-rotate-[18deg] scale-105' : 'rotate-0'
    }`}
  >
    {/* Handle */}
    <path
      d="M53 20 C67 16 70 42 54 42"
      fill="none"
      stroke="#5C7E69"
      strokeWidth="4.5"
      strokeLinecap="round"
    />
    {/* Spout */}
    <path d="M23 35 L7 22 L10 17 L25 27 Z" fill="#6F947C" />
    <ellipse cx="7.5" cy="19.5" rx="2.6" ry="4" transform="rotate(-35 7.5 19.5)" fill="#D9B664" />

    {/* Pouring water droplets */}
    {pouring && hasWater && (
      <g>
        <circle cx="3" cy="28" r="2.2" fill="#3B82F6" opacity="0.9" />
        <circle cx="0" cy="36" r="2.4" fill="#60A5FA" opacity="0.85" />
        <circle cx="5" cy="43" r="2" fill="#3B82F6" opacity="0.75" />
      </g>
    )}

    {/* Can Body */}
    <rect x="22" y="18" width="33" height="29" rx="7" fill="#82A88F" stroke="#4D6E59" strokeWidth="1.6" />
    <ellipse cx="38.5" cy="18" rx="14" ry="3.2" fill="#688D75" />

    {/* Same semi-square cobalt-blue glasses on the watering can */}
    <g transform="translate(0, 1)">
      <line x1="22.5" y1="29.5" x2="26.5" y2="29.5" stroke="#1D4ED8" strokeWidth="2" strokeLinecap="round" />
      <line x1="50.5" y1="29.5" x2="54.5" y2="29.5" stroke="#1D4ED8" strokeWidth="2" strokeLinecap="round" />
      <path d="M36.8 29.8 Q38.5 28.4 40.2 29.8" stroke="#1D4ED8" strokeWidth="2" fill="none" strokeLinecap="round" />
      <rect
        x="26"
        y="25.8"
        width="10.8"
        height="8.8"
        rx="2.6"
        fill="#60A5FA"
        fillOpacity="0.58"
        stroke="#1D4ED8"
        strokeWidth="2.2"
      />
      <rect
        x="40.2"
        y="25.8"
        width="10.8"
        height="8.8"
        rx="2.6"
        fill="#60A5FA"
        fillOpacity="0.58"
        stroke="#1D4ED8"
        strokeWidth="2.2"
      />
      <line x1="28.2" y1="28" x2="30.8" y2="30.5" stroke="#EFF6FF" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="42.4" y1="28" x2="45" y2="30.5" stroke="#EFF6FF" strokeWidth="1.2" strokeLinecap="round" />
    </g>

    {/* Smile */}
    <path
      d="M34 38.8 Q38.5 41.8 43 38.8"
      fill="none"
      stroke="#2B4234"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const SproutGraphic: React.FC<{ slot: GardenSproutSlot }> = ({ slot }) => {
  const witherRatio =
    slot.status === 'thirsty' ? Math.min(1, slot.witherElapsedSec / slot.witherLimitSec) : 0;

  return (
    <svg viewBox="0 0 64 56" className="w-12 h-11 sm:w-14 sm:h-12 overflow-visible mx-auto">
      {/* Soil mound */}
      <ellipse cx="32" cy="49" rx="22" ry="6" fill="#7D5C45" />
      <ellipse cx="32" cy="48" rx="15" ry="3.5" fill="#694B37" opacity="0.55" />

      {slot.status === 'thirsty' && (
        <g>
          {/* Stem */}
          <path
            d={witherRatio > 0.65 ? 'M32 47 Q36 35 40 28' : 'M32 47 Q31 35 32 24'}
            stroke={witherRatio > 0.72 ? '#8B7D4B' : '#578752'}
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M32 38 C24 35 23 29 30 33" fill="#6FA468" />
          <path d="M32 34 C40 31 41 25 34 29" fill="#5E9258" />
          {/* Emerging sunflower head */}
          <g transform={witherRatio > 0.65 ? 'translate(40, 25) rotate(22)' : 'translate(32, 20)'}>
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-8.5"
                rx="2.6"
                ry="5"
                fill={witherRatio > 0.7 ? '#D9B15F' : '#F4C948'}
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx="0" cy="0" r="5.5" fill="#5E4230" />
          </g>
        </g>
      )}

      {slot.status === 'saved' && (
        <g>
          <path d="M32 47 Q32 34 32 19" stroke="#4D7C49" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M32 37 C23 33 22 27 30 31" fill="#6FA468" />
          <path d="M32 33 C41 29 42 23 34 27" fill="#5E9258" />
          <g transform="translate(32, 16) scale(1.12)">
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
              <ellipse key={deg} cx="0" cy="-9.5" rx="2.6" ry="5.5" fill="#F6CE46" transform={`rotate(${deg})`} />
            ))}
            <circle cx="0" cy="0" r="6" fill="#5A3E2E" />
          </g>
        </g>
      )}

      {slot.status === 'withered' && (
        <g opacity="0.85">
          <path d="M32 47 Q39 39 44 43" stroke="#6E5D4A" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <ellipse cx="45" cy="44" rx="5" ry="3.5" fill="#5E4A3A" />
          <ellipse cx="49" cy="47" rx="3" ry="1.6" fill="#8C6E48" />
        </g>
      )}
    </svg>
  );
};

export const RiegaElJardin: React.FC<RiegaElJardinProps> = ({
  user,
  invitationId,
  committedTotalPoints,
  onPendingPointsChange,
}) => {
  const [phase, setPhase] = useState<Phase>('TITLE');
  const [levelIdx, setLevelIdx] = useState(0);
  const [slots, setSlots] = useState<GardenSproutSlot[]>(() =>
    createEmptySlots(RIEGA_GARDEN_LEVELS[0].witherTimeSec)
  );
  const [waterPct, setWaterPct] = useState(100);
  const [timeLeft, setTimeLeft] = useState(RIEGA_GARDEN_LEVELS[0].durationSec);
  const [savedCount, setSavedCount] = useState(0);
  const [witheredCount, setWitheredCount] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const [lastLevelBonus, setLastLevelBonus] = useState(0);
  const [drops, setDrops] = useState<FallingDrop[]>([]);
  const [badges, setBadges] = useState<FloatingBadge[]>([]);
  const [isPouring, setIsPouring] = useState(false);
  const [saving, setSaving] = useState(false);

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const canWrapperRef = useRef<HTMLDivElement | null>(null);
  const arenaSizeRef = useRef({ width: 300, height: 340 });
  const slotsRef = useRef<GardenSproutSlot[]>(slots);
  const waterRef = useRef(100);
  const savedCountRef = useRef(0);
  const witheredCountRef = useRef(0);
  const sessionScoreRef = useRef(0);
  const dropsRef = useRef<FallingDrop[]>([]);
  const badgesRef = useRef<FloatingBadge[]>([]);
  const activePlotRef = useRef<number | null>(null);
  const pointerDownRef = useRef(false);
  const tapPourTimerRef = useRef(0);
  const canPosRef = useRef({ xPct: 50, yPct: 45 });
  const targetCanPosRef = useRef({ xPct: 50, yPct: 45 });
  const nextDropIdRef = useRef(1);
  const nextBadgeIdRef = useRef(1);
  const unbankedRef = useRef(0);
  const flushedRef = useRef(false);

  const applyCanTransform = useCallback((xPct: number, yPct: number) => {
    const el = canWrapperRef.current;
    if (!el) return;
    const { width, height } = arenaSizeRef.current;
    const px = (xPct / 100) * width - 14;
    const py = (yPct / 100) * height - 42;
    el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
  }, []);

  // Track arena dimensions cleanly via ResizeObserver
  useEffect(() => {
    const arena = arenaRef.current;
    if (!arena) return;
    const syncSize = () => {
      const rect = arena.getBoundingClientRect();
      arenaSizeRef.current = {
        width: Math.max(200, rect.width),
        height: Math.max(220, rect.height),
      };
      applyCanTransform(canPosRef.current.xPct, canPosRef.current.yPct);
    };
    syncSize();
    const obs = new ResizeObserver(syncSize);
    obs.observe(arena);
    return () => obs.disconnect();
  }, [applyCanTransform]);

  // Flush partial score if user switches away mid-run
  useEffect(() => {
    return () => {
      const pending = unbankedRef.current;
      if (pending > 0 && !flushedRef.current) {
        unbankedRef.current = 0;
        flushedRef.current = true;
        void saveGameResult(user, invitationId, 'riega_jardin', pending, {
          isFullRound: false,
        }).catch((err) => {
          console.error('Error guardando progreso parcial de Riega el jardín:', err);
        });
      }
      onPendingPointsChange?.(0);
    };
  }, [user, invitationId, onPendingPointsChange]);

  const persistRound = useCallback(
    (points: number, isFullRound: boolean) => {
      if (points <= 0) {
        onPendingPointsChange?.(0);
        return;
      }
      flushedRef.current = true;
      unbankedRef.current = 0;
      setSaving(true);
      void saveGameResult(user, invitationId, 'riega_jardin', points, {
        isFullRound,
      })
        .finally(() => {
          setSaving(false);
          onPendingPointsChange?.(0);
        })
        .catch((err) => {
          console.error('Error guardando puntaje de Riega el jardín:', err);
        });
    },
    [user, invitationId, onPendingPointsChange]
  );

  const initLevel = useCallback((idx: number, resetTotal: boolean) => {
    const spec = RIEGA_GARDEN_LEVELS[idx];
    const empty = createEmptySlots(spec.witherTimeSec);
    // Spawn 2 initial sprouts right away so play starts immediately
    empty[1].status = 'thirsty';
    empty[4].status = 'thirsty';

    slotsRef.current = empty;
    waterRef.current = 100;
    savedCountRef.current = 0;
    witheredCountRef.current = 0;
    dropsRef.current = [];
    badgesRef.current = [];
    activePlotRef.current = null;
    pointerDownRef.current = false;
    tapPourTimerRef.current = 0;
    canPosRef.current = { xPct: 50, yPct: 45 };
    targetCanPosRef.current = { xPct: 50, yPct: 45 };

    if (resetTotal) {
      flushedRef.current = false;
      unbankedRef.current = 0;
      sessionScoreRef.current = 0;
      setSessionScore(0);
      onPendingPointsChange?.(0);
    }

    setLevelIdx(idx);
    setSlots([...empty]);
    setWaterPct(100);
    setTimeLeft(spec.durationSec);
    setSavedCount(0);
    setWitheredCount(0);
    setLastLevelBonus(0);
    setDrops([]);
    setBadges([]);
    setIsPouring(false);
    setPhase('PLAYING');
    window.requestAnimationFrame(() => applyCanTransform(50, 45));
  }, [onPendingPointsChange, applyCanTransform]);

  const addBadge = useCallback((xPct: number, yPct: number, text: string, tone: 'water' | 'save') => {
    const badge: FloatingBadge = {
      id: nextBadgeIdRef.current++,
      xPct,
      yPct,
      text,
      tone,
    };
    badgesRef.current = [...badgesRef.current.slice(-5), badge];
    setBadges(badgesRef.current);
    window.setTimeout(() => {
      badgesRef.current = badgesRef.current.filter((b) => b.id !== badge.id);
      setBadges([...badgesRef.current]);
    }, 700);
  }, []);

  const handleCollectDrop = (drop: FallingDrop, e: React.SyntheticEvent) => {
    e.stopPropagation();
    if (phase !== 'PLAYING') return;
    if (!dropsRef.current.some((d) => d.id === drop.id)) return;
    const spec = RIEGA_GARDEN_LEVELS[levelIdx];
    const nextWater = collectWaterDrop(waterRef.current, spec.dropRefillPct);
    waterRef.current = nextWater;
    setWaterPct(Math.round(nextWater));

    dropsRef.current = dropsRef.current.filter((d) => d.id !== drop.id);
    setDrops([...dropsRef.current]);

    addBadge(drop.xPct, drop.yPct, `+${spec.dropRefillPct}%💧`, 'water');
    triggerHaptic(16);
    playSoftNote(880, 0.11);
  };

  const findNearestPlot = useCallback((xPct: number, yPct: number): number | null => {
    let bestIdx: number | null = null;
    let bestDist = Infinity;
    PLOT_CENTERS.forEach((center, idx) => {
      const dist = Math.hypot(center.xPct - xPct, center.yPct - yPct);
      if (dist < 28 && dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, []);

  const updateCanFromClient = useCallback(
    (clientX: number, clientY: number, startTapPour: boolean) => {
      const arena = arenaRef.current;
      if (!arena || phase !== 'PLAYING') return;
      const rect = arena.getBoundingClientRect();
      const xPct = Math.max(6, Math.min(94, ((clientX - rect.left) / rect.width) * 100));
      const yPct = Math.max(8, Math.min(92, ((clientY - rect.top) / rect.height) * 100));
      targetCanPosRef.current = { xPct, yPct };
      const nearest = findNearestPlot(xPct, yPct);
      activePlotRef.current = nearest;
      if (startTapPour && nearest !== null) {
        tapPourTimerRef.current = 0.44;
      }
    },
    [phase, findNearestPlot]
  );

  // Non-passive touch listeners for zero-lag mobile watering-can control
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const arena = arenaRef.current;
    if (!arena) return;

    const onTouchStart = (e: TouchEvent) => {
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      if (e.touches.length === 0) return;
      if (e.cancelable) e.preventDefault();
      pointerDownRef.current = true;
      updateCanFromClient(e.touches[0].clientX, e.touches[0].clientY, true);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      if (e.cancelable) e.preventDefault();
      pointerDownRef.current = true;
      updateCanFromClient(e.touches[0].clientX, e.touches[0].clientY, false);
    };

    const onTouchEnd = () => {
      pointerDownRef.current = false;
    };

    arena.addEventListener('touchstart', onTouchStart, { passive: false });
    arena.addEventListener('touchmove', onTouchMove, { passive: false });
    arena.addEventListener('touchend', onTouchEnd);
    arena.addEventListener('touchcancel', onTouchEnd);
    return () => {
      arena.removeEventListener('touchstart', onTouchStart);
      arena.removeEventListener('touchmove', onTouchMove);
      arena.removeEventListener('touchend', onTouchEnd);
      arena.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [phase, updateCanFromClient]);

  // Main real-time loop driving sprouts, watering, goteras & level timer
  useEffect(() => {
    if (phase !== 'PLAYING') return;

    const spec = RIEGA_GARDEN_LEVELS[levelIdx];
    const startTime = performance.now();
    let lastFrame = startTime;
    let spawnTimer = 0.4;
    let dropTimer = spec.dropIntervalSec * 0.65;
    let lastWholeSecond = spec.durationSec;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
      lastFrame = now;

      const elapsed = (now - startTime) / 1000;
      const remaining = Math.max(0, Math.ceil(spec.durationSec - elapsed));
      if (remaining !== lastWholeSecond) {
        lastWholeSecond = remaining;
        setTimeLeft(remaining);
      }

      if (elapsed >= spec.durationSec) {
        const outcome = evaluateRiegaLevelOutcome(savedCountRef.current, spec.targetSaved);
        if (outcome.passed) {
          const totalAfter = sessionScoreRef.current + outcome.bonusPoints;
          sessionScoreRef.current = totalAfter;
          unbankedRef.current = totalAfter;
          setLastLevelBonus(outcome.bonusPoints);
          setSessionScore(totalAfter);
          onPendingPointsChange?.(totalAfter);
          playBloomChord();
          triggerHaptic(28);

          if (levelIdx + 1 >= RIEGA_GARDEN_LEVELS.length) {
            setPhase('ALL_CLEAR');
            persistRound(totalAfter, true);
          } else {
            setPhase('LEVEL_CLEAR');
          }
        } else {
          playSoftNote(246.94, 0.2);
          triggerHaptic([30, 20, 30]);
          setPhase('LEVEL_LOST');
        }
        return;
      }

      // Smoothly interpolate watering can across the full arena via pixel translate3d
      const follow = 1 - Math.exp(-32 * dt);
      canPosRef.current = {
        xPct: canPosRef.current.xPct + (targetCanPosRef.current.xPct - canPosRef.current.xPct) * follow,
        yPct: canPosRef.current.yPct + (targetCanPosRef.current.yPct - canPosRef.current.yPct) * follow,
      };
      applyCanTransform(canPosRef.current.xPct, canPosRef.current.yPct);

      // Tick tap momentum & pouring
      if (tapPourTimerRef.current > 0) {
        tapPourTimerRef.current = Math.max(0, tapPourTimerRef.current - dt);
      }
      const currentlyPouring =
        (pointerDownRef.current || tapPourTimerRef.current > 0) &&
        activePlotRef.current !== null &&
        waterRef.current > 0.2;
      setIsPouring(currentlyPouring);

      // Spawn thirsty sprouts in empty slots
      spawnTimer += dt;
      if (spawnTimer >= spec.spawnIntervalSec) {
        spawnTimer = 0;
        const activeCount = slotsRef.current.filter((s) => s.status === 'thirsty').length;
        if (activeCount < spec.maxActiveSprouts) {
          const emptySlots = slotsRef.current.filter((s) => s.status === 'empty');
          if (emptySlots.length > 0) {
            const pick = emptySlots[Math.floor(Math.random() * emptySlots.length)];
            slotsRef.current[pick.id] = {
              id: pick.id,
              status: 'thirsty',
              hydrationPct: 0,
              witherElapsedSec: 0,
              witherLimitSec: spec.witherTimeSec,
              cooldownSec: 0,
            };
          }
        }
      }

      // Spawn falling gotera (+25% water drop)
      dropTimer += dt;
      if (dropTimer >= spec.dropIntervalSec) {
        dropTimer = 0;
        if (dropsRef.current.length < 2) {
          dropsRef.current.push({
            id: nextDropIdRef.current++,
            xPct: 14 + Math.random() * 72,
            yPct: 4,
            speedPctPerSec: 17 + levelIdx * 3,
          });
        }
      }

      // Move goteras
      if (dropsRef.current.length > 0) {
        dropsRef.current = dropsRef.current
          .map((d) => ({ ...d, yPct: d.yPct + d.speedPctPerSec * dt }))
          .filter((d) => d.yPct <= 95);
        setDrops([...dropsRef.current]);
      }

      // Tick sprout timers & active pouring
      const nextSlots = [...slotsRef.current];
      const targetIdx = activePlotRef.current;

      for (let i = 0; i < nextSlots.length; i += 1) {
        let slot = nextSlots[i];

        if (currentlyPouring && targetIdx === i && slot.status === 'thirsty') {
          const poured = pourWaterOnSprout(slot, waterRef.current, dt * 1.45, spec.waterToSavePct);
          slot = poured.slot;
          waterRef.current = poured.waterPct;
          if (poured.newlySaved) {
            savedCountRef.current += 1;
            const gained = 2;
            sessionScoreRef.current += gained;
            unbankedRef.current = sessionScoreRef.current;
            setSavedCount(savedCountRef.current);
            setSessionScore(sessionScoreRef.current);
            onPendingPointsChange?.(sessionScoreRef.current);
            addBadge(PLOT_CENTERS[i].xPct, PLOT_CENTERS[i].yPct - 10, '+2 🌻', 'save');
            triggerHaptic(18);
            playSoftNote(659.25 + (savedCountRef.current % 4) * 55, 0.11);
          }
        }

        const ticked = tickSproutTimer(slot, dt);
        slot = ticked.slot;
        if (ticked.newlyWithered) {
          witheredCountRef.current += 1;
          setWitheredCount(witheredCountRef.current);
          playSoftNote(261.63, 0.1);
        }

        nextSlots[i] = slot;
      }

      slotsRef.current = nextSlots;
      setSlots(nextSlots);
      setWaterPct(Math.round(waterRef.current));

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, levelIdx, addBadge, applyCanTransform, onPendingPointsChange, persistRound]);

  const spec = RIEGA_GARDEN_LEVELS[levelIdx];
  const liveGeneralTotal =
    committedTotalPoints + (phase !== 'ALL_CLEAR' || saving ? sessionScore : 0);

  return (
    <div className="max-w-lg mx-auto">
      {/* Header stats */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 sm:mb-3 px-1">
        <div className="min-w-0">
          <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#29252E]">
            Riega el jardín
          </h2>
          <p className="text-[11px] sm:text-xs text-[#29252E]/60">
            Nivel {spec.level}/{RIEGA_GARDEN_LEVELS.length} · {spec.name}
          </p>
        </div>

        <div className="flex items-center gap-3 text-right tabular-nums shrink-0">
          {phase === 'PLAYING' && (
            <>
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#29252E]/50">Salvados</p>
                <p
                  className={`text-xs sm:text-sm font-semibold ${
                    savedCount >= spec.targetSaved ? 'text-[#3F7050]' : 'text-[#29252E]'
                  }`}
                >
                  {savedCount}/{spec.targetSaved} 🌻
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#29252E]/50">Tiempo</p>
                <p className="text-xs sm:text-sm font-semibold text-[#29252E]">{timeLeft}s</p>
              </div>
            </>
          )}
          <div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#29252E]/50">General</p>
            <p className="text-xs sm:text-sm font-semibold text-[#29252E]">
              {liveGeneralTotal} pts
            </p>
          </div>
        </div>
      </div>

      {/* Main row: Garden Arena + Side Vertical Water Tank Bar */}
      <div className="flex items-stretch gap-2.5 sm:gap-3">
        <div
          ref={arenaRef}
          onPointerDown={(e) => {
            if (phase !== 'PLAYING' || e.pointerType === 'touch') return;
            if ((e.target as HTMLElement | null)?.closest('button')) return;
            pointerDownRef.current = true;
            updateCanFromClient(e.clientX, e.clientY, true);
          }}
          onPointerMove={(e) => {
            if (phase !== 'PLAYING' || e.pointerType === 'touch') return;
            updateCanFromClient(e.clientX, e.clientY, false);
          }}
          onPointerUp={() => {
            pointerDownRef.current = false;
          }}
          onPointerCancel={() => {
            pointerDownRef.current = false;
          }}
          onPointerLeave={() => {
            pointerDownRef.current = false;
          }}
          className="relative flex-1 h-[clamp(300px,48dvh,385px)] rounded-3xl overflow-hidden border border-[#29252E]/10 bg-gradient-to-b from-[#DCEEF9] via-[#EEF4E5] to-[#D4E2C6] select-none shadow-sm touch-none overscroll-none"
        >
          {/* 6 Soil Plots */}
          <div className="grid grid-cols-3 grid-rows-2 gap-2 h-full p-3 sm:p-4 pt-9">
            {slots.map((slot) => {
              const witherProgress =
                slot.status === 'thirsty'
                  ? Math.min(100, (slot.witherElapsedSec / slot.witherLimitSec) * 100)
                  : 0;
              return (
                <div
                  key={slot.id}
                  className="flex flex-col items-center justify-end pb-1 relative"
                >
                  <SproutGraphic slot={slot} />

                  {/* Hydration progress + Wither countdown bars */}
                  <div className="w-14 sm:w-16 mt-1 space-y-1 h-4">
                    {slot.status === 'thirsty' && (
                      <>
                        <div className="w-full h-1.5 rounded-full bg-white/80 overflow-hidden border border-[#29252E]/10">
                          <div
                            className="h-full bg-[#3B82F6] transition-all duration-75"
                            style={{ width: `${Math.round(slot.hydrationPct)}%` }}
                          />
                        </div>
                        <div className="w-full h-1 rounded-full bg-black/10 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-75 ${
                              witherProgress > 70
                                ? 'bg-[#C95248]'
                                : witherProgress > 42
                                  ? 'bg-[#D99B26]'
                                  : 'bg-[#5B8E55]'
                            }`}
                            style={{ width: `${Math.round(100 - witherProgress)}%` }}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Watering Can with semi-square blue glasses (positioned in pixels via rAF) */}
          {phase === 'PLAYING' && (
            <div
              ref={canWrapperRef}
              aria-hidden="true"
              className="absolute left-0 top-0 pointer-events-none z-10 will-change-transform"
            >
              <WateringCanWithBlueGlasses pouring={isPouring} hasWater={waterPct > 0} />
              {waterPct <= 0 && (
                <span className="block -mt-1 text-[10px] font-semibold text-[#B8564B] bg-white/90 px-1.5 py-0.5 rounded-md text-center shadow-xs">
                  ¡Toca una gotera!
                </span>
              )}
            </div>
          )}

          {/* Falling Goteras (+25% water tap targets) */}
          {phase === 'PLAYING' &&
            drops.map((drop) => (
              <button
                key={drop.id}
                type="button"
                aria-label="Recoger gotera (+25% de agua)"
                onTouchStart={(e) => {
                  e.stopPropagation();
                  handleCollectDrop(drop, e);
                }}
                onPointerDown={(e) => handleCollectDrop(drop, e)}
                onClick={(e) => handleCollectDrop(drop, e)}
                style={{
                  left: `${drop.xPct}%`,
                  top: `${drop.yPct}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute z-20 w-12 h-12 flex items-center justify-center rounded-full touch-manipulation active:scale-90 transition-transform"
              >
                <span className="w-8 h-8 rounded-full bg-[#EFF6FF]/95 border border-[#2563EB]/45 shadow-sm flex items-center justify-center">
                  <svg viewBox="0 0 24 28" className="w-4 h-5">
                    <path
                      d="M12 2 C12 2 20 12 20 18 A8 8 0 0 1 4 18 C4 12 12 2 12 2 Z"
                      fill="#2563EB"
                    />
                    <circle cx="9.5" cy="17.5" r="1.8" fill="#BAE6FD" />
                  </svg>
                </span>
              </button>
            ))}

          {/* Floating popups (+2 🌻 / +25%💧) */}
          {badges.map((b) => (
            <span
              key={b.id}
              aria-hidden="true"
              style={{
                left: `${b.xPct}%`,
                top: `${b.yPct}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute z-30 pointer-events-none text-xs font-bold px-2 py-0.5 rounded-md shadow-xs animate-bounce ${
                b.tone === 'water'
                  ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                  : 'bg-[#FEF3C7] text-[#78350F]'
              }`}
            >
              {b.text}
            </span>
          ))}

          {/* Title Overlay */}
          {phase === 'TITLE' && (
            <div className="absolute inset-0 bg-[#F7F4EF]/92 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center z-30">
              <WateringCanWithBlueGlasses pouring={false} hasWater />
              <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#29252E] mt-2">
                Riega el jardín
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-[#29252E]/75 max-w-xs leading-relaxed">
                Desliza o toca los brotes para regarlos antes de que se marchiten. Vigila tu barra de agua lateral y toca cada gotera que cae para recargar +25%.
              </p>
              <button
                type="button"
                onClick={() => initLevel(0, true)}
                className="mt-5 px-8 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
              >
                Comenzar nivel 1
              </button>
            </div>
          )}

          {/* Level Clear Overlay */}
          {phase === 'LEVEL_CLEAR' && (
            <div className="absolute inset-0 bg-[#F7F4EF]/92 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center z-30">
              <p className="text-xs uppercase tracking-[0.2em] text-[#3F7050]">
                ¡Nivel {spec.level} superado!
              </p>
              <h3 className="font-editorial text-3xl font-semibold text-[#29252E] mt-1.5 tabular-nums">
                {savedCount} girasoles salvados
              </h3>
              <p className="mt-2 text-sm text-[#29252E]/70">
                Bono de nivel: +{lastLevelBonus} pts · Marchitos: {witheredCount}
              </p>
              <button
                type="button"
                onClick={() => initLevel(levelIdx + 1, false)}
                className="mt-5 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
              >
                <span>Nivel {levelIdx + 2}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Level Lost Overlay */}
          {phase === 'LEVEL_LOST' && (
            <div className="absolute inset-0 bg-[#F7F4EF]/94 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center z-30">
              <p className="text-xs uppercase tracking-[0.2em] text-[#B8564B]">
                Perdiste el nivel
              </p>
              <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#29252E] mt-1.5 tabular-nums">
                Salvaste {savedCount} de {spec.targetSaved}
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-[#29252E]/70 max-w-xs">
                No alcanzaron los girasoles salvados para avanzar. Intenta priorizar los brotes en rojo y no dejes pasar las goteras de +25%.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => initLevel(levelIdx, false)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold min-h-[48px]"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reintentar nivel</span>
                </button>
                {sessionScore > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      persistRound(sessionScore, false);
                      setPhase('ALL_CLEAR');
                    }}
                    className="px-5 py-3 rounded-full border border-[#29252E]/15 bg-white text-[#29252E] text-sm font-medium min-h-[48px]"
                  >
                    Guardar {sessionScore} pts
                  </button>
                )}
              </div>
            </div>
          )}

          {/* All Clear Overlay */}
          {phase === 'ALL_CLEAR' && (
            <div className="absolute inset-0 bg-[#F7F4EF]/92 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center z-30">
              <WateringCanWithBlueGlasses pouring={false} hasWater />
              <p className="text-xs uppercase tracking-[0.2em] text-[#3F7050] mt-2">
                {savedCount >= spec.targetSaved ? '¡Los 3 niveles completados!' : 'Partida guardada'}
              </p>
              <h3 className="font-editorial text-4xl font-semibold text-[#29252E] mt-1.5 tabular-nums">
                +{sessionScore} pts
              </h3>
              <p className="mt-2 text-sm text-[#29252E]/70 tabular-nums">
                Puntaje general acumulado:{' '}
                <strong className="font-semibold text-[#29252E]">{liveGeneralTotal} pts</strong>
              </p>
              <button
                type="button"
                onClick={() => initLevel(0, true)}
                className="mt-5 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Jugar de nuevo</span>
              </button>
            </div>
          )}
        </div>

        {/* Side Water Gauge Bar ("barra al lado") */}
        <aside
          aria-label="Barra de agua restante"
          className="w-12 sm:w-14 rounded-3xl border border-[#29252E]/10 bg-white/80 py-3 px-2 flex flex-col items-center justify-between shrink-0 shadow-xs"
        >
          <Droplets
            className={`w-4 h-4 shrink-0 ${
              waterPct <= 25 ? 'text-[#B8564B] animate-pulse' : 'text-[#2563EB]'
            }`}
          />

          <div className="relative w-5 sm:w-6 flex-1 my-2 rounded-full bg-[#E5EFF8] overflow-hidden border border-[#29252E]/10">
            <div
              className={`absolute bottom-0 left-0 right-0 transition-all duration-100 rounded-b-full ${
                waterPct <= 25
                  ? 'bg-gradient-to-t from-[#DC2626] to-[#F87171]'
                  : 'bg-gradient-to-t from-[#1D4ED8] to-[#60A5FA]'
              }`}
              style={{ height: `${waterPct}%` }}
            />
            {/* 25% / 50% / 75% gauge ticks */}
            <div className="absolute inset-x-0 bottom-1/4 h-px bg-white/60 pointer-events-none" />
            <div className="absolute inset-x-0 bottom-1/2 h-px bg-white/60 pointer-events-none" />
            <div className="absolute inset-x-0 bottom-3/4 h-px bg-white/60 pointer-events-none" />
          </div>

          <span className="text-[11px] font-semibold text-[#29252E] tabular-nums shrink-0">
            {waterPct}%
          </span>
        </aside>
      </div>

      {phase === 'PLAYING' && (
        <p className="mt-2 text-[11px] text-[#29252E]/60 text-center px-2">
          Mantén presionado o desliza sobre un girasol para regarlo · Toca las goteras azules para sumar +25% de agua
        </p>
      )}
    </div>
  );
};
