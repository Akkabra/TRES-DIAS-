import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowRight, Heart, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BreezeCurvesIcon,
  PetalShieldIcon,
  SproutLeafIcon,
} from '../components/BotanicalIcons';
import { saveGameResult } from '../services/invitationService';
import {
  checkCircleCollision,
  checkPerfectDashDodge,
  computeButterflyComboMultiplier,
  computeMagnetPullVelocity,
  computeSpeciesCatchPoints,
  resolveHazardCollision,
  stepButterflyFlight,
  type ButterflyFlightPattern,
  type ButterflySpecies,
} from './gameEngines';
import {
  playBloomChord,
  playDodgeWhoosh,
  playPowerupChime,
  playSoftNote,
  triggerHaptic,
} from './soundEffects';

interface MariposasViajerasProps {
  user: User;
  invitationId: string;
  committedTotalPoints: number;
  onPendingPointsChange?: (pending: number) => void;
}

type Phase = 'TITLE' | 'PLAYING' | 'WAVE_CLEAR' | 'ROUND_SUMMARY';

interface WavePalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunCore: string;
  sunHalo: string;
  farHill: string;
  midHill: string;
  nearHill: string;
  stemInk: string;
  moteColor: string;
  windTint: string;
}

interface WaveConfig {
  wave: number;
  name: string;
  subtitle: string;
  targetCatches: number;
  butterflyInterval: number;
  hazardInterval: number;
  hazardSpeed: number;
  butterflySpeed: number;
  windInterval: number;
  palette: WavePalette;
}

const WAVES: readonly WaveConfig[] = [
  {
    wave: 1,
    name: 'Brisa matinal',
    subtitle: 'Desliza con suavidad para guiar al girasol y enlazar mariposas.',
    targetCatches: 8,
    butterflyInterval: 0.9,
    hazardInterval: 2.3,
    hazardSpeed: 96,
    butterflySpeed: 72,
    windInterval: 99,
    palette: {
      skyTop: '#DDEBF6',
      skyMid: '#F3F2EC',
      skyBottom: '#E6EBDC',
      sunCore: '#F8E8A8',
      sunHalo: 'rgba(248, 232, 168, 0.34)',
      farHill: 'rgba(185, 217, 245, 0.28)',
      midHill: 'rgba(196, 212, 184, 0.55)',
      nearHill: 'rgba(176, 198, 165, 0.72)',
      stemInk: 'rgba(41, 37, 46, 0.22)',
      moteColor: 'rgba(248, 232, 168, 0.72)',
      windTint: 'rgba(185, 217, 245, 0.45)',
    },
  },
  {
    wave: 2,
    name: 'Luz de tarde',
    subtitle: 'Corrientes suaves cruzan el prado y las mariposas bailan en ocho.',
    targetCatches: 11,
    butterflyInterval: 0.78,
    hazardInterval: 1.78,
    hazardSpeed: 124,
    butterflySpeed: 90,
    windInterval: 6.5,
    palette: {
      skyTop: '#F9EBC8',
      skyMid: '#F7F4EF',
      skyBottom: '#E5E2CC',
      sunCore: '#F6DF93',
      sunHalo: 'rgba(248, 232, 168, 0.42)',
      farHill: 'rgba(213, 194, 240, 0.24)',
      midHill: 'rgba(209, 207, 174, 0.52)',
      nearHill: 'rgba(188, 192, 152, 0.72)',
      stemInk: 'rgba(41, 37, 46, 0.24)',
      moteColor: 'rgba(248, 224, 148, 0.78)',
      windTint: 'rgba(185, 217, 245, 0.48)',
    },
  },
  {
    wave: 3,
    name: 'Tres otoños',
    subtitle: 'Atardecer violeta entre luciérnagas doradas y rachas ×3.',
    targetCatches: 14,
    butterflyInterval: 0.68,
    hazardInterval: 1.45,
    hazardSpeed: 152,
    butterflySpeed: 108,
    windInterval: 5.0,
    palette: {
      skyTop: '#DED2EE',
      skyMid: '#F4EAE4',
      skyBottom: '#E2D8CA',
      sunCore: '#F6D8B8',
      sunHalo: 'rgba(213, 194, 240, 0.36)',
      farHill: 'rgba(213, 194, 240, 0.32)',
      midHill: 'rgba(194, 182, 188, 0.48)',
      nearHill: 'rgba(176, 166, 155, 0.68)',
      stemInk: 'rgba(41, 37, 46, 0.26)',
      moteColor: 'rgba(248, 232, 168, 0.85)',
      windTint: 'rgba(213, 194, 240, 0.48)',
    },
  },
];

interface ButterflySlot {
  active: boolean;
  species: ButterflySpecies;
  pattern: ButterflyFlightPattern;
  x: number;
  y: number;
  vx: number;
  vy: number;
  headingVx: number;
  headingVy: number;
  age: number;
  phaseOffset: number;
  radius: number;
  wingPhase: number;
  primaryColor: string;
  secondaryColor: string;
  trailAccum: number;
}

interface HazardSlot {
  active: boolean;
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  telegraph: number;
  maxTelegraph: number;
  spin: number;
  dodgedByDash: boolean;
}

interface WindStream {
  active: boolean;
  y: number;
  bandHalfHeight: number;
  dir: 1 | -1;
  telegraph: number;
  life: number;
  maxLife: number;
  strength: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'petal' | 'ripple' | 'mote';
}

interface FloatingTextSlot {
  active: boolean;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface RibbonPoint {
  x: number;
  y: number;
  age: number;
}

interface AmbientMote {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftPhase: number;
  alpha: number;
}

const PLAYER_RADIUS = 19;
const DASH_DURATION = 0.42;
const DASH_COOLDOWN = 2.1;
const COMBO_WINDOW_SEC = 4.6;
const MAGNET_DURATION_SEC = 6.0;
const MAGNET_RADIUS = 156;
const SHIELD_DURATION_SEC = 9.0;

export const MariposasViajeras: React.FC<MariposasViajerasProps> = ({
  user,
  invitationId,
  committedTotalPoints,
  onPendingPointsChange,
}) => {
  const [phase, setPhase] = useState<Phase>('TITLE');
  const [waveIdx, setWaveIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [comboPct, setComboPct] = useState(0);
  const [lives, setLives] = useState(3);
  const [waveCatches, setWaveCatches] = useState(0);
  const [perfectDodges, setPerfectDodges] = useState(0);
  const [dashReadyPct, setDashReadyPct] = useState(100);
  const [magnetSec, setMagnetSec] = useState(0);
  const [hasShield, setHasShield] = useState(false);
  const [saving, setSaving] = useState(false);

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const sizeRef = useRef({ width: 360, height: 360, dpr: 1 });
  const playerPosRef = useRef({ x: 180, y: 195 });
  const playerVelRef = useRef({ vx: 0, vy: 0 });
  const targetPosRef = useRef({ x: 180, y: 195 });
  const lastDirRef = useRef({ dx: 0, dy: -1 });
  const keysRef = useRef({ up: false, down: false, left: false, right: false });

  const dashTimeRef = useRef(0);
  const dashCooldownRef = useRef(0);
  const invulnRef = useRef(0);
  const magnetTimeRef = useRef(0);
  const shieldTimeRef = useRef(0);
  const shakeRef = useRef(0);
  const comboTimerRef = useRef(0);
  const lastTapTimeRef = useRef(0);

  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const bestComboRef = useRef(0);
  const livesRef = useRef(3);
  const catchesRef = useRef(0);
  const dodgesRef = useRef(0);
  const unbankedRef = useRef(0);
  const savedRef = useRef(false);

  const clampPos = useCallback((x: number, y: number, width: number, height: number) => {
    const pad = PLAYER_RADIUS + 10;
    return {
      x: Math.max(pad, Math.min(width - pad, x)),
      y: Math.max(pad, Math.min(height - pad, y)),
    };
  }, []);

  // Measure arena and configure crisp high-DPI canvas
  useEffect(() => {
    const arena = arenaRef.current;
    const canvas = canvasRef.current;
    if (!arena || !canvas) return;

    const updateSize = () => {
      const rect = arena.getBoundingClientRect();
      const width = Math.max(260, Math.round(rect.width));
      const height = Math.max(280, Math.round(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      sizeRef.current = { width, height, dpr };

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const clamped = clampPos(playerPosRef.current.x, playerPosRef.current.y, width, height);
      playerPosRef.current = clamped;
      targetPosRef.current = clampPos(targetPosRef.current.x, targetPosRef.current.y, width, height);
    };

    updateSize();
    const obs = new ResizeObserver(updateSize);
    obs.observe(arena);
    return () => obs.disconnect();
  }, [clampPos]);

  // Flush partial score on unmount
  useEffect(() => {
    return () => {
      const pending = unbankedRef.current;
      if (pending > 0 && !savedRef.current) {
        unbankedRef.current = 0;
        savedRef.current = true;
        void saveGameResult(user, invitationId, 'mariposas_viajeras', pending, {
          isFullRound: false,
        }).catch((err) => {
          console.error('Error guardando puntos parciales de Mariposas viajeras:', err);
        });
      }
      onPendingPointsChange?.(0);
    };
  }, [user, invitationId, onPendingPointsChange]);

  const persistFinalRound = useCallback(
    (points: number, isFullRound: boolean) => {
      if (savedRef.current) return;
      savedRef.current = true;
      unbankedRef.current = 0;
      setSaving(true);
      void saveGameResult(user, invitationId, 'mariposas_viajeras', points, {
        isFullRound,
      })
        .finally(() => {
          setSaving(false);
          onPendingPointsChange?.(0);
        })
        .catch((err) => {
          console.error('Error guardando ronda de Mariposas viajeras:', err);
        });
    },
    [user, invitationId, onPendingPointsChange]
  );

  const initWavePosition = useCallback(() => {
    const { width, height } = sizeRef.current;
    const center = { x: width * 0.5, y: height * 0.56 };
    playerPosRef.current = center;
    playerVelRef.current = { vx: 0, vy: 0 };
    targetPosRef.current = center;
    lastDirRef.current = { dx: 0, dy: -1 };
    dashTimeRef.current = 0;
    dashCooldownRef.current = 0;
    invulnRef.current = 0.85;
    shakeRef.current = 0;
    setDashReadyPct(100);
  }, []);

  const startNewRun = () => {
    scoreRef.current = 0;
    comboRef.current = 0;
    bestComboRef.current = 0;
    livesRef.current = 3;
    catchesRef.current = 0;
    dodgesRef.current = 0;
    unbankedRef.current = 0;
    savedRef.current = false;
    magnetTimeRef.current = 0;
    shieldTimeRef.current = 0;
    comboTimerRef.current = 0;

    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setComboPct(0);
    setLives(3);
    setWaveCatches(0);
    setPerfectDodges(0);
    setMagnetSec(0);
    setHasShield(false);
    setWaveIdx(0);
    setSaving(false);
    onPendingPointsChange?.(0);
    initWavePosition();
    setPhase('PLAYING');
    playSoftNote(587.33, 0.12);
    triggerHaptic(14);
  };

  const startNextWave = () => {
    const nextIdx = waveIdx + 1;
    catchesRef.current = 0;
    setWaveCatches(0);
    setWaveIdx(nextIdx);
    initWavePosition();
    setPhase('PLAYING');
    playSoftNote(659.25, 0.12);
    triggerHaptic(14);
  };

  const triggerDash = useCallback(() => {
    if (phase !== 'PLAYING' || dashCooldownRef.current > 0) return;
    dashTimeRef.current = DASH_DURATION;
    dashCooldownRef.current = DASH_COOLDOWN;
    invulnRef.current = Math.max(invulnRef.current, DASH_DURATION + 0.08);
    shakeRef.current = Math.max(shakeRef.current, 1.8);

    // Propel along current steering vector for responsive aerial dash
    const dx = targetPosRef.current.x - playerPosRef.current.x;
    const dy = targetPosRef.current.y - playerPosRef.current.y;
    const dist = Math.hypot(dx, dy);
    let dirX = lastDirRef.current.dx;
    let dirY = lastDirRef.current.dy;
    if (dist > 6) {
      dirX = dx / dist;
      dirY = dy / dist;
    }
    const { width, height } = sizeRef.current;
    targetPosRef.current = clampPos(
      playerPosRef.current.x + dirX * 92,
      playerPosRef.current.y + dirY * 92,
      width,
      height
    );
    playerVelRef.current = { vx: dirX * 420, vy: dirY * 420 };

    setDashReadyPct(0);
    triggerHaptic(15);
    playSoftNote(783.99, 0.09);
  }, [phase, clampPos]);

  // Non-passive 2D touch drag + double-tap dash with gentle input smoothing
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const arena = arenaRef.current;
    if (!arena) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      if (now - lastTapTimeRef.current < 260) {
        triggerDash();
        lastTapTimeRef.current = 0;
      } else {
        lastTapTimeRef.current = now;
      }
      const rect = arena.getBoundingClientRect();
      targetPosRef.current = clampPos(
        e.touches[0].clientX - rect.left,
        e.touches[0].clientY - rect.top,
        rect.width,
        rect.height
      );
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      if (e.cancelable) e.preventDefault();
      const rect = arena.getBoundingClientRect();
      const rawX = e.touches[0].clientX - rect.left;
      const rawY = e.touches[0].clientY - rect.top;
      // Low-pass smoothing eliminates finger micro-jitter
      const smoothX = targetPosRef.current.x * 0.25 + rawX * 0.75;
      const smoothY = targetPosRef.current.y * 0.25 + rawY * 0.75;
      targetPosRef.current = clampPos(smoothX, smoothY, rect.width, rect.height);
    };

    arena.addEventListener('touchstart', handleTouchStart, { passive: false });
    arena.addEventListener('touchmove', handleTouchMove, { passive: false });
    return () => {
      arena.removeEventListener('touchstart', handleTouchStart);
      arena.removeEventListener('touchmove', handleTouchMove);
    };
  }, [phase, clampPos, triggerDash]);

  // Primary requestAnimationFrame 60fps simulation & minimalist watercolor renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const waveCfg = WAVES[waveIdx];
    const isPlaying = phase === 'PLAYING';

    const butterflies: ButterflySlot[] = Array.from({ length: 14 }, () => ({
      active: false,
      species: 'common',
      pattern: 'glide_wave',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      headingVx: 0,
      headingVy: 0,
      age: 0,
      phaseOffset: 0,
      radius: 16,
      wingPhase: 0,
      primaryColor: '#B9D9F5',
      secondaryColor: '#E3EFFB',
      trailAccum: 0,
    }));

    const hazards: HazardSlot[] = Array.from({ length: 9 }, (_, i) => ({
      active: false,
      id: i,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 12,
      telegraph: 0,
      maxTelegraph: 0.75,
      spin: 0,
      dodgedByDash: false,
    }));

    const windStream: WindStream = {
      active: false,
      y: 120,
      bandHalfHeight: 30,
      dir: 1,
      telegraph: 0,
      life: 0,
      maxLife: 3.2,
      strength: 76,
    };

    const particles: ParticleSlot[] = Array.from({ length: 96 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 3,
      rot: 0,
      rotSpeed: 0,
      life: 0,
      maxLife: 0.7,
      color: '#F8E8A8',
      kind: 'petal',
    }));

    const floatingTexts: FloatingTextSlot[] = Array.from({ length: 10 }, () => ({
      active: false,
      x: 0,
      y: 0,
      text: '',
      color: '#29252E',
      life: 0,
      maxLife: 0.85,
      scale: 1,
    }));

    const ribbonTrail: RibbonPoint[] = [];

    const motes: AmbientMote[] = Array.from({ length: 22 }, (_, i) => ({
      x: ((i * 53) % 100) / 100,
      y: ((i * 37) % 100) / 100,
      r: 1.2 + (i % 3) * 0.75,
      speedY: 0.012 + (i % 4) * 0.007,
      driftPhase: i * 1.15,
      alpha: 0.32 + (i % 3) * 0.18,
    }));

    // Idle meadow butterflies for TITLE / WAVE_CLEAR / ROUND_SUMMARY screens
    if (!isPlaying) {
      const idlePatterns: ButterflyFlightPattern[] = [
        'figure_eight',
        'spiral_orbit',
        'glide_wave',
        'petal_drift',
      ];
      const idleSpecies: ButterflySpecies[] = ['golden', 'common', 'swift', 'nectar'];
      for (let i = 0; i < 4; i += 1) {
        const b = butterflies[i];
        b.active = true;
        b.species = idleSpecies[i];
        b.pattern = idlePatterns[i];
        b.x = 55 + i * 74;
        b.y = 85 + ((i * 42) % 130);
        b.vx = (i % 2 === 0 ? 1 : -1) * (34 + i * 5);
        b.vy = (i % 2 === 0 ? -1 : 1) * 10;
        b.headingVx = b.vx;
        b.headingVy = b.vy;
        b.age = i * 0.7;
        b.phaseOffset = i * 1.3;
        b.wingPhase = i * 1.4;
        b.primaryColor =
          b.species === 'golden'
            ? '#F3D26B'
            : b.species === 'swift'
            ? '#9CD6BE'
            : b.species === 'nectar'
            ? '#E9B5CC'
            : '#B9D9F5';
        b.secondaryColor =
          b.species === 'golden'
            ? '#FDF3CE'
            : b.species === 'swift'
            ? '#DAF2E8'
            : b.species === 'nectar'
            ? '#D5C2F0'
            : '#D5C2F0';
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isPlaying) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keysRef.current.down = true;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
      if (e.key === ' ') {
        e.preventDefault();
        triggerDash();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keysRef.current.down = false;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const spawnDelicateBurst = (
      x: number,
      y: number,
      color: string,
      petalCount: number,
      doubleRipple = false
    ) => {
      // Concentric water-like hairline ripple(s)
      const rings = doubleRipple ? 2 : 1;
      for (let r = 0; r < rings; r += 1) {
        const ringSlot = particles.find((p) => !p.active);
        if (ringSlot) {
          ringSlot.active = true;
          ringSlot.x = x;
          ringSlot.y = y;
          ringSlot.vx = 0;
          ringSlot.vy = 0;
          ringSlot.size = 9 + r * 6;
          ringSlot.rot = 0;
          ringSlot.rotSpeed = 0;
          ringSlot.life = 0;
          ringSlot.maxLife = 0.44 + r * 0.14;
          ringSlot.color = color;
          ringSlot.kind = 'ripple';
        }
      }

      // Soft floating petals that drift gently rather than harsh sparks
      let spawned = 0;
      for (let i = 0; i < particles.length && spawned < petalCount; i += 1) {
        const p = particles[i];
        if (p.active) continue;
        const angle = (Math.PI * 2 * spawned) / petalCount + (Math.random() - 0.5) * 0.45;
        const speed = 26 + Math.random() * 52;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed - 12;
        p.size = 2.6 + Math.random() * 2.2;
        p.rot = Math.random() * Math.PI * 2;
        p.rotSpeed = (Math.random() - 0.5) * 4.5;
        p.life = 0;
        p.maxLife = 0.62 + Math.random() * 0.28;
        p.color = color;
        p.kind = 'petal';
        spawned += 1;
      }
    };

    const spawnMoteParticle = (x: number, y: number, color: string) => {
      const p = particles.find((slot) => !slot.active);
      if (!p) return;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 7;
      p.y = y + (Math.random() - 0.5) * 7;
      p.vx = (Math.random() - 0.5) * 12;
      p.vy = -6 - Math.random() * 12;
      p.size = 1.9;
      p.rot = 0;
      p.rotSpeed = 0;
      p.life = 0;
      p.maxLife = 0.55;
      p.color = color;
      p.kind = 'mote';
    };

    const spawnFloatingText = (x: number, y: number, text: string, color: string, scale = 1) => {
      const ft = floatingTexts.find((slot) => !slot.active);
      if (!ft) return;
      ft.active = true;
      ft.x = x;
      ft.y = y - 14;
      ft.text = text;
      ft.color = color;
      ft.life = 0;
      ft.maxLife = 0.85;
      ft.scale = scale;
    };

    const pickPatternForSpecies = (species: ButterflySpecies): ButterflyFlightPattern => {
      const roll = Math.random();
      if (species === 'golden') {
        return roll < 0.55 ? 'spiral_orbit' : 'figure_eight';
      }
      if (species === 'swift') {
        return roll < 0.6 ? 'flutter_dash' : 'figure_eight';
      }
      if (species === 'nectar') {
        return roll < 0.5 ? 'spiral_orbit' : 'petal_drift';
      }
      if (roll < 0.42) return 'glide_wave';
      if (roll < 0.72) return 'petal_drift';
      return 'figure_eight';
    };

    const spawnButterfly = (w: number, h: number) => {
      const slot = butterflies.find((b) => !b.active);
      if (!slot) return;
      const fromLeft = Math.random() < 0.5;
      const roll = Math.random();
      let species: ButterflySpecies = 'common';
      if (roll < 0.12) {
        species = 'nectar';
      } else if (roll < 0.3) {
        species = 'golden';
      } else if (roll < (waveIdx >= 1 ? 0.55 : 0.44)) {
        species = 'swift';
      }

      const pattern = pickPatternForSpecies(species);
      slot.active = true;
      slot.species = species;
      slot.pattern = pattern;
      slot.x = fromLeft ? -22 : w + 22;
      slot.y = 48 + Math.random() * (h - 104);
      slot.age = 0;
      slot.phaseOffset = Math.random() * Math.PI * 2;
      slot.radius = species === 'golden' ? 18 : species === 'swift' ? 15 : 16;
      slot.wingPhase = Math.random() * Math.PI * 2;
      slot.trailAccum = 0;

      const baseSpeed =
        waveCfg.butterflySpeed *
        (species === 'swift'
          ? 1.24
          : species === 'golden'
          ? 1.1
          : species === 'nectar'
          ? 0.92
          : 0.9 + Math.random() * 0.2);

      slot.vx = (fromLeft ? 1 : -1) * baseSpeed;
      slot.vy = (Math.random() - 0.5) * baseSpeed * 0.45;
      slot.headingVx = slot.vx;
      slot.headingVy = slot.vy;

      if (species === 'golden') {
        slot.primaryColor = '#F3CE5E';
        slot.secondaryColor = '#FBF0C7';
      } else if (species === 'swift') {
        slot.primaryColor = '#8ACBAE';
        slot.secondaryColor = '#D6F0E4';
      } else if (species === 'nectar') {
        slot.primaryColor = '#E7AFC6';
        slot.secondaryColor = '#B9D9F5';
      } else if (Math.random() < 0.5) {
        slot.primaryColor = '#B9D9F5';
        slot.secondaryColor = '#E7F1FC';
      } else {
        slot.primaryColor = '#D5C2F0';
        slot.secondaryColor = '#EFE7FA';
      }
    };

    const spawnHazard = (w: number, h: number) => {
      const slot = hazards.find((hz) => !hz.active);
      if (!slot) return;
      const edge = Math.floor(Math.random() * 4);
      let sx = 24;
      let sy = 24;
      if (edge === 0) {
        sx = 30 + Math.random() * (w - 60);
        sy = 20;
      } else if (edge === 1) {
        sx = w - 20;
        sy = 30 + Math.random() * (h - 60);
      } else if (edge === 2) {
        sx = 30 + Math.random() * (w - 60);
        sy = h - 20;
      } else {
        sx = 20;
        sy = 30 + Math.random() * (h - 60);
      }

      const dx = playerPosRef.current.x - sx;
      const dy = playerPosRef.current.y - sy;
      const len = Math.max(1, Math.hypot(dx, dy));
      slot.active = true;
      slot.x = sx;
      slot.y = sy;
      slot.vx = (dx / len) * waveCfg.hazardSpeed;
      slot.vy = (dy / len) * waveCfg.hazardSpeed;
      slot.telegraph = 0.75;
      slot.maxTelegraph = 0.75;
      slot.spin = 0;
      slot.dodgedByDash = false;
    };

    const spawnWindStream = (h: number) => {
      if (windStream.active || waveIdx === 0) return;
      windStream.active = true;
      windStream.y = 78 + Math.random() * (h - 156);
      windStream.dir = Math.random() < 0.5 ? 1 : -1;
      windStream.telegraph = 0.9;
      windStream.life = 0;
      windStream.maxLife = 3.2;
      windStream.strength = waveIdx === 2 ? 96 : 72;
    };

    let lastTime = performance.now();
    let butterflyTimer = 0.2;
    let hazardTimer = 1.1;
    let windTimer = waveIdx === 0 ? 999 : 3.4;
    let uiSyncAccum = 0;
    let hazardSeq = 10;
    let rafId = 0;

    // Minimalist watercolor & hairline meadow renderer
    const drawBackground = (w: number, h: number, timeSec: number, px: number, py: number) => {
      const pal = waveCfg.palette;
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, pal.skyTop);
      skyGrad.addColorStop(0.55, pal.skyMid);
      skyGrad.addColorStop(1, pal.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      const parX = ((px - w * 0.5) / Math.max(1, w)) * -12;
      const parY = ((py - h * 0.5) / Math.max(1, h)) * -6;

      // Soft sun halo
      const sunX = w * 0.82 + parX * 0.35;
      const sunY = h * 0.17 + parY * 0.35;
      const sunRadial = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 74);
      sunRadial.addColorStop(0, pal.sunCore);
      sunRadial.addColorStop(0.45, pal.sunHalo);
      sunRadial.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sunRadial;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 74, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.sunCore;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 19, 0, Math.PI * 2);
      ctx.fill();

      // Gossamer sky wisps (minimalist thin cloud ribbons)
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 253, 248, 0.55)';
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i += 1) {
        const cx = ((timeSec * (7 + i * 2.5) + i * 150) % (w + 130)) - 65 + parX * 0.25;
        const cy = 34 + i * 24;
        ctx.lineWidth = 7 - i * 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - 24, cy);
        ctx.quadraticCurveTo(cx, cy - 6, cx + 26, cy);
        ctx.stroke();
      }
      ctx.restore();

      // Parallax watercolor hills
      const drawHill = (
        baseY: number,
        amp: number,
        freq: number,
        shiftX: number,
        color: string
      ) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w + 16; x += 16) {
          const y = baseY + Math.sin(x * freq + shiftX) * amp + Math.cos(x * freq * 0.5) * (amp * 0.35);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      };

      drawHill(h * 0.78, 12, 0.015, parX * 0.02, pal.farHill);
      drawHill(h * 0.85, 10, 0.02, 1.8 + parX * 0.04, pal.midHill);
      drawHill(h * 0.91, 7, 0.025, 3.2 + parX * 0.06, pal.nearHill);

      // Delicate swaying botanical stems & tiny blossoms
      ctx.save();
      ctx.strokeStyle = pal.stemInk;
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      const step = Math.max(20, Math.round(w / 16));
      for (let gx = 12; gx < w; gx += step) {
        const sway = Math.sin(timeSec * 1.9 + gx * 0.07) * 3.8;
        const baseGY = h - 3;
        ctx.beginPath();
        ctx.moveTo(gx, baseGY);
        ctx.quadraticCurveTo(gx + sway * 0.5, baseGY - 10, gx + sway, baseGY - 16 - (gx % 6));
        ctx.stroke();

        if (gx % (step * 3) === 12) {
          ctx.fillStyle = waveIdx === 2 ? 'rgba(213, 194, 240, 0.85)' : 'rgba(255, 253, 248, 0.85)';
          ctx.beginPath();
          ctx.arc(gx + sway, baseGY - 17 - (gx % 6), 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Delicate floating pollen / evening motes
      for (let i = 0; i < motes.length; i += 1) {
        const m = motes[i];
        m.y -= m.speedY * 0.016;
        if (m.y < 0) m.y = 1;
        const mx = m.x * w + Math.sin(timeSec * 1.2 + m.driftPhase) * 14;
        const my = m.y * h;
        ctx.save();
        ctx.globalAlpha = m.alpha * (0.6 + 0.4 * Math.sin(timeSec * 2.4 + m.driftPhase));
        ctx.fillStyle = pal.moteColor;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    // Delicate gossamer wind filaments instead of blocky rectangles
    const drawWindStream = (w: number, timeSec: number) => {
      if (!windStream.active) return;
      const top = windStream.y - windStream.bandHalfHeight;
      const height = windStream.bandHalfHeight * 2;
      ctx.save();

      if (windStream.telegraph > 0) {
        const pulse = 0.25 + 0.18 * Math.sin(timeSec * 14);
        ctx.strokeStyle = `rgba(41, 37, 46, ${(pulse * 0.55).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 8]);
        ctx.beginPath();
        ctx.moveTo(0, windStream.y);
        ctx.lineTo(w, windStream.y);
        ctx.stroke();
      } else {
        const fade = Math.min(1, windStream.life * 3.5, (windStream.maxLife - windStream.life) * 2.8);
        ctx.fillStyle = waveCfg.palette.windTint;
        ctx.globalAlpha = 0.18 * fade;
        ctx.fillRect(0, top, w, height);

        // Curved hairline wind filaments
        ctx.globalAlpha = 0.65 * fade;
        ctx.strokeStyle = '#FFFDF8';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        for (let i = 0; i < 5; i += 1) {
          const offset =
            (((timeSec * 185 * windStream.dir + i * 86) % (w + 100)) + (w + 100)) % (w + 100) - 50;
          const sy = top + 12 + (i % 3) * 18;
          ctx.beginPath();
          ctx.moveTo(offset, sy);
          ctx.quadraticCurveTo(
            offset + 20 * windStream.dir,
            sy + Math.sin(timeSec * 5 + i) * 5,
            offset + 42 * windStream.dir,
            sy
          );
          ctx.stroke();
        }
      }

      ctx.restore();
    };

    const drawButterfly = (b: ButterflySlot) => {
      ctx.save();
      ctx.translate(b.x, b.y);
      const heading = Math.atan2(b.headingVy, b.headingVx);
      const tilt = Math.max(-0.34, Math.min(0.34, Math.sin(heading) * 0.24));
      ctx.rotate(tilt);

      const flap = 0.34 + Math.abs(Math.cos(b.wingPhase)) * 0.72;

      if (b.species === 'golden' || b.species === 'nectar') {
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
        glow.addColorStop(
          0,
          b.species === 'golden' ? 'rgba(248, 232, 168, 0.48)' : 'rgba(213, 194, 240, 0.46)'
        );
        glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.scale(flap, 1);

      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);

        // Delicate translucent forewing
        ctx.fillStyle = b.primaryColor;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.moveTo(1, -1);
        ctx.bezierCurveTo(9, -15, 20, -10.5, 16, -0.5);
        ctx.bezierCurveTo(14.5, 4, 6, 3.8, 1, 2);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(41, 37, 46, 0.18)';
        ctx.lineWidth = 0.85;
        ctx.stroke();

        // Delicate hindwing
        ctx.fillStyle = b.secondaryColor;
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.moveTo(1, 2);
        ctx.bezierCurveTo(12, 3, 13.5, 13.5, 5, 12.5);
        ctx.bezierCurveTo(1.2, 11.8, 1, 6, 1, 2);
        ctx.closePath();
        ctx.fill();

        // Fine wing accent dot
        ctx.fillStyle = 'rgba(255, 253, 248, 0.78)';
        ctx.beginPath();
        ctx.arc(9.2, -4, b.species === 'swift' ? 1.5 : 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      ctx.restore();

      // Slender body & curved antennae
      ctx.fillStyle = '#29252E';
      ctx.beginPath();
      ctx.ellipse(0, 1, 1.5, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(41, 37, 46, 0.75)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(-0.6, -5.2);
      ctx.quadraticCurveTo(-3.2, -9.8, -4.8, -9.2);
      ctx.moveTo(0.6, -5.2);
      ctx.quadraticCurveTo(3.2, -9.8, 4.8, -9.2);
      ctx.stroke();

      if (b.species === 'nectar') {
        ctx.fillStyle = '#FFFDF8';
        ctx.beginPath();
        ctx.arc(0, 1, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    // Botanical thistle hazard with whisper-clean telegraph thread
    const drawHazard = (hz: HazardSlot, timeSec: number) => {
      ctx.save();
      if (hz.telegraph > 0) {
        const progress = 1 - hz.telegraph / hz.maxTelegraph;
        const pulse = 0.85 + Math.sin(timeSec * 18) * 0.15;

        ctx.strokeStyle = 'rgba(140, 73, 67, 0.34)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(hz.x, hz.y);
        const norm = Math.max(1, Math.hypot(hz.vx, hz.vy));
        ctx.lineTo(hz.x + (hz.vx / norm) * 76, hz.y + (hz.vy / norm) * 76);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(140, 73, 67, 0.72)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, 13.5 * pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(140, 73, 67, 0.16)';
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, 11 * progress, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.translate(hz.x, hz.y);
        ctx.rotate(hz.spin);

        ctx.fillStyle = '#8C4943';
        for (let i = 0; i < 8; i += 1) {
          const ang = (Math.PI * 2 * i) / 8;
          ctx.save();
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(-2.1, -6.5);
          ctx.lineTo(0, -13);
          ctx.lineTo(2.1, -6.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        ctx.fillStyle = '#A85C54';
        ctx.beginPath();
        ctx.arc(0, 0, 7.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(41, 37, 46, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = 'rgba(247, 244, 239, 0.65)';
        ctx.beginPath();
        ctx.arc(-2, -2, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawRibbonTrail = () => {
      if (ribbonTrail.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const isDashing = dashTimeRef.current > 0;
      for (let i = 1; i < ribbonTrail.length; i += 1) {
        const p0 = ribbonTrail[i - 1];
        const p1 = ribbonTrail[i];
        const ratio = i / ribbonTrail.length;
        ctx.strokeStyle = isDashing
          ? `rgba(185, 217, 245, ${(ratio * 0.55).toFixed(3)})`
          : `rgba(248, 232, 168, ${(ratio * 0.45).toFixed(3)})`;
        ctx.lineWidth = ratio * (isDashing ? 9 : 6);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawSunflowerPlayer = (
      x: number,
      y: number,
      tilt: number,
      scaleX: number,
      scaleY: number,
      alpha: number,
      timeSec: number,
      showMagnet: boolean,
      showShield: boolean
    ) => {
      if (showMagnet) {
        ctx.save();
        ctx.strokeStyle = 'rgba(92, 158, 224, 0.36)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 7]);
        ctx.lineDashOffset = -timeSec * 24;
        ctx.beginPath();
        ctx.arc(x, y, MAGNET_RADIUS, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (showShield) {
        ctx.save();
        ctx.strokeStyle = 'rgba(63, 112, 80, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, PLAYER_RADIUS + 7 + Math.sin(timeSec * 4.5) * 1.2, 0, Math.PI * 2);
        ctx.stroke();

        for (let i = 0; i < 4; i += 1) {
          const ang = timeSec * 2.2 + (Math.PI * i) / 2;
          const ox = x + Math.cos(ang) * (PLAYER_RADIUS + 7);
          const oy = y + Math.sin(ang) * (PLAYER_RADIUS + 7);
          ctx.fillStyle = '#9CD6BE';
          ctx.beginPath();
          ctx.arc(ox, oy, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.scale(scaleX, scaleY);

      // Soft warm ground shadow
      ctx.fillStyle = 'rgba(41, 37, 46, 0.08)';
      ctx.beginPath();
      ctx.ellipse(0, 15, 12, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // 12 sunlit petals
      const petalSpin = Math.sin(timeSec * 1.7) * 0.07;
      for (let i = 0; i < 12; i += 1) {
        const ang = petalSpin + (Math.PI * 2 * i) / 12;
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = i % 2 === 0 ? '#F9D862' : '#F2C544';
        ctx.beginPath();
        ctx.ellipse(0, -13.2, 3.9, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Warm cocoa center
      ctx.fillStyle = '#8F5934';
      ctx.beginPath();
      ctx.arc(0, 0, 10.4, 0, Math.PI * 2);
      ctx.fill();

      // Cobalt blue signature glasses
      ctx.strokeStyle = '#1E73D8';
      ctx.lineWidth = 1.9;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';

      const drawLens = (lx: number) => {
        ctx.beginPath();
        ctx.roundRect(lx - 4, -3.2, 8, 6, 2);
        ctx.fill();
        ctx.stroke();
      };
      drawLens(-5);
      drawLens(5);

      ctx.beginPath();
      ctx.moveTo(-1, -0.4);
      ctx.lineTo(1, -0.4);
      ctx.stroke();

      // Calm happy eyes & smile
      ctx.strokeStyle = '#2B1B12';
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-5, -0.2, 1.7, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5, -0.2, 1.7, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 2.2, 2.3, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.stroke();

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const timeSec = now * 0.001;
      const { width, height, dpr } = sizeRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      let px = playerPosRef.current.x;
      let py = playerPosRef.current.y;

      if (isPlaying) {
        if (dashTimeRef.current > 0) dashTimeRef.current = Math.max(0, dashTimeRef.current - dt);
        if (dashCooldownRef.current > 0) dashCooldownRef.current = Math.max(0, dashCooldownRef.current - dt);
        if (invulnRef.current > 0) invulnRef.current = Math.max(0, invulnRef.current - dt);
        if (magnetTimeRef.current > 0) magnetTimeRef.current = Math.max(0, magnetTimeRef.current - dt);
        if (shieldTimeRef.current > 0) shieldTimeRef.current = Math.max(0, shieldTimeRef.current - dt);
        if (shakeRef.current > 0) shakeRef.current = Math.max(0, shakeRef.current - dt * 15);

        if (comboRef.current > 0 && comboTimerRef.current > 0) {
          comboTimerRef.current = Math.max(0, comboTimerRef.current - dt);
          if (comboTimerRef.current === 0) {
            comboRef.current = 0;
            setCombo(0);
          }
        }

        uiSyncAccum += dt;
        if (uiSyncAccum >= 0.08) {
          uiSyncAccum = 0;
          const pct = Math.round(((DASH_COOLDOWN - dashCooldownRef.current) / DASH_COOLDOWN) * 100);
          setDashReadyPct(Math.max(0, Math.min(100, pct)));
          setComboPct(
            comboRef.current > 0 ? Math.round((comboTimerRef.current / COMBO_WINDOW_SEC) * 100) : 0
          );
          setMagnetSec(Math.ceil(magnetTimeRef.current));
          setHasShield(shieldTimeRef.current > 0);
        }

        // Keyboard movement
        const keySpeed = 250 * (dashTimeRef.current > 0 ? 1.65 : 1);
        if (keysRef.current.left) targetPosRef.current.x -= keySpeed * dt;
        if (keysRef.current.right) targetPosRef.current.x += keySpeed * dt;
        if (keysRef.current.up) targetPosRef.current.y -= keySpeed * dt;
        if (keysRef.current.down) targetPosRef.current.y += keySpeed * dt;
        targetPosRef.current = clampPos(targetPosRef.current.x, targetPosRef.current.y, width, height);

        // Critically-damped spring physics for fluid gliding motion
        const stiffness = dashTimeRef.current > 0 ? 310 : 195;
        const damping = dashTimeRef.current > 0 ? 22 : 24;
        let vx = playerVelRef.current.vx;
        let vy = playerVelRef.current.vy;

        const ax = (targetPosRef.current.x - px) * stiffness - vx * damping;
        const ay = (targetPosRef.current.y - py) * stiffness - vy * damping;
        vx += ax * dt;
        vy += ay * dt;

        // Gentle push from lateral wind streams when not dashing
        if (
          windStream.active &&
          windStream.telegraph <= 0 &&
          dashTimeRef.current <= 0 &&
          Math.abs(py - windStream.y) <= windStream.bandHalfHeight
        ) {
          vx += windStream.dir * windStream.strength * 2.2 * dt;
        }

        const clamped = clampPos(px + vx * dt, py + vy * dt, width, height);
        const speedSq = vx * vx + vy * vy;
        if (speedSq > 25) {
          const sp = Math.sqrt(speedSq);
          lastDirRef.current = { dx: vx / sp, dy: vy / sp };
        }

        px = clamped.x;
        py = clamped.y;
        playerPosRef.current = clamped;
        playerVelRef.current = { vx, vy };

        // Record silk ribbon trail
        ribbonTrail.push({ x: px, y: py, age: 0 });
        if (ribbonTrail.length > 14) {
          ribbonTrail.shift();
        }

        // Spawns
        butterflyTimer += dt;
        if (butterflyTimer >= waveCfg.butterflyInterval) {
          butterflyTimer = 0;
          spawnButterfly(width, height);
        }

        hazardTimer += dt;
        if (hazardTimer >= waveCfg.hazardInterval) {
          hazardTimer = 0;
          spawnHazard(width, height);
        }

        windTimer -= dt;
        if (windTimer <= 0) {
          windTimer = waveCfg.windInterval;
          spawnWindStream(height);
        }

        if (windStream.active) {
          if (windStream.telegraph > 0) {
            windStream.telegraph = Math.max(0, windStream.telegraph - dt);
          } else {
            windStream.life += dt;
            if (windStream.life >= windStream.maxLife) {
              windStream.active = false;
            }
          }
        }
      }

      ctx.save();
      if (shakeRef.current > 0.1) {
        const sx = (Math.random() - 0.5) * shakeRef.current * 1.8;
        const sy = (Math.random() - 0.5) * shakeRef.current * 1.8;
        ctx.translate(sx, sy);
      }

      drawBackground(width, height, timeSec, px, py);
      if (isPlaying) {
        drawWindStream(width, timeSec);
        drawRibbonTrail();
      }

      // Butterflies stepped via pure flight-pattern engine
      for (let i = 0; i < butterflies.length; i += 1) {
        const b = butterflies[i];
        if (!b.active) continue;

        b.wingPhase += dt * (b.species === 'swift' ? 14.5 : 10.5);

        const step = stepButterflyFlight({
          x: b.x,
          y: b.y,
          vx: b.vx,
          vy: b.vy,
          age: b.age,
          phaseOffset: b.phaseOffset,
          pattern: b.pattern,
          dt,
        });
        b.age = step.age;
        b.headingVx = step.headingVx;
        b.headingVy = step.headingVy;

        let nextX = step.x;
        let nextY = step.y;

        if (isPlaying && magnetTimeRef.current > 0) {
          const pull = computeMagnetPullVelocity(px, py, nextX, nextY, MAGNET_RADIUS, 215);
          nextX += pull.vx * dt;
          nextY += pull.vy * dt;
        }

        if (
          isPlaying &&
          windStream.active &&
          windStream.telegraph <= 0 &&
          Math.abs(nextY - windStream.y) <= windStream.bandHalfHeight
        ) {
          nextX += windStream.dir * windStream.strength * 0.52 * dt;
        }

        if (nextY < 26 || nextY > height - 28) {
          b.vy *= -1;
          nextY = Math.max(26, Math.min(height - 28, nextY));
        }

        b.x = nextX;
        b.y = nextY;

        if (!isPlaying) {
          if (b.x < -34) b.x = width + 26;
          if (b.x > width + 34) b.x = -26;
          drawButterfly(b);
          continue;
        }

        if (b.species === 'golden' || b.species === 'nectar') {
          b.trailAccum += dt;
          if (b.trailAccum >= 0.095) {
            b.trailAccum = 0;
            spawnMoteParticle(
              b.x,
              b.y,
              b.species === 'golden' ? 'rgba(248, 224, 148, 0.85)' : 'rgba(213, 194, 240, 0.85)'
            );
          }
        }

        const catchRadius = PLAYER_RADIUS + (dashTimeRef.current > 0 ? 4 : 2);
        if (checkCircleCollision(px, py, catchRadius, b.x, b.y, b.radius)) {
          b.active = false;

          const nextCombo = comboRef.current + 1;
          comboRef.current = nextCombo;
          comboTimerRef.current = COMBO_WINDOW_SEC;
          if (nextCombo > bestComboRef.current) {
            bestComboRef.current = nextCombo;
            setBestCombo(nextCombo);
          }

          const pts = computeSpeciesCatchPoints(nextCombo, b.species);
          scoreRef.current += pts;
          unbankedRef.current = scoreRef.current;
          catchesRef.current += 1;

          setCombo(nextCombo);
          setComboPct(100);
          setScore(scoreRef.current);
          setWaveCatches(catchesRef.current);
          onPendingPointsChange?.(scoreRef.current);

          spawnDelicateBurst(
            b.x,
            b.y,
            b.primaryColor,
            b.species === 'golden' ? 9 : 6,
            b.species !== 'common'
          );

          const mult = computeButterflyComboMultiplier(nextCombo);
          const label =
            b.species === 'golden'
              ? `Dorada +${pts}`
              : mult > 1
              ? `+${pts} · ×${mult}`
              : `+${pts}`;
          spawnFloatingText(
            b.x,
            b.y,
            label,
            b.species === 'golden' ? '#9B6512' : '#29252E',
            b.species === 'golden' ? 1.12 : 1
          );

          if (b.species === 'nectar') {
            playPowerupChime();
            if (livesRef.current < 3 && Math.random() < 0.45) {
              livesRef.current += 1;
              setLives(livesRef.current);
              spawnFloatingText(px, py - 14, '+1 Vida', '#8C4943', 1.08);
            } else if (magnetTimeRef.current <= shieldTimeRef.current) {
              magnetTimeRef.current = MAGNET_DURATION_SEC;
              setMagnetSec(Math.ceil(MAGNET_DURATION_SEC));
              spawnFloatingText(px, py - 14, 'Imán de brisa', '#2B6CB8', 1.05);
            } else {
              shieldTimeRef.current = SHIELD_DURATION_SEC;
              setHasShield(true);
              spawnFloatingText(px, py - 14, 'Escudo de pétalo', '#3F7050', 1.05);
            }
          } else {
            const pitch = b.species === 'golden' ? 880 : 587.33 + Math.min(8, nextCombo) * 44;
            playSoftNote(pitch, 0.11);
          }

          triggerHaptic(b.species === 'golden' ? [12, 16, 12] : 13);

          if (catchesRef.current >= waveCfg.targetCatches) {
            const waveBonus = 5 + waveCfg.wave * 3;
            scoreRef.current += waveBonus;
            unbankedRef.current = scoreRef.current;
            setScore(scoreRef.current);
            onPendingPointsChange?.(scoreRef.current);
            playBloomChord();
            triggerHaptic(24);

            if (waveIdx + 1 >= WAVES.length) {
              setPhase('ROUND_SUMMARY');
              persistFinalRound(scoreRef.current, true);
            } else {
              setPhase('WAVE_CLEAR');
            }
            ctx.restore();
            return;
          }
          continue;
        }

        if (b.x < -44 || b.x > width + 44) {
          b.active = false;
          continue;
        }

        drawButterfly(b);
      }

      // Hazards
      if (isPlaying) {
        for (let i = 0; i < hazards.length; i += 1) {
          const hz = hazards[i];
          if (!hz.active) continue;

          if (hz.telegraph > 0) {
            hz.telegraph = Math.max(0, hz.telegraph - dt);
            drawHazard(hz, timeSec);
            continue;
          }

          hz.spin += dt * 5.2;
          hz.x += hz.vx * dt;
          hz.y += hz.vy * dt;

          const isDashing = dashTimeRef.current > 0;
          if (
            !hz.dodgedByDash &&
            checkPerfectDashDodge(px, py, PLAYER_RADIUS, hz.x, hz.y, hz.radius, isDashing)
          ) {
            hz.dodgedByDash = true;
            dodgesRef.current += 1;
            scoreRef.current += 2;
            unbankedRef.current = scoreRef.current;
            setPerfectDodges(dodgesRef.current);
            setScore(scoreRef.current);
            onPendingPointsChange?.(scoreRef.current);
            spawnDelicateBurst(hz.x, hz.y, '#B9D9F5', 5, true);
            spawnFloatingText(px, py - 10, 'Esquiva +2', '#2B6CB8', 1.05);
            playDodgeWhoosh();
            triggerHaptic(16);
          } else if (
            invulnRef.current <= 0 &&
            checkCircleCollision(px, py, PLAYER_RADIUS - 5, hz.x, hz.y, hz.radius)
          ) {
            hz.active = false;
            hazardSeq += 1;
            hz.id = hazardSeq;

            const outcome = resolveHazardCollision(livesRef.current, shieldTimeRef.current > 0);
            if (outcome.absorbedByShield) {
              shieldTimeRef.current = 0;
              invulnRef.current = 0.8;
              shakeRef.current = 2.4;
              setHasShield(false);
              spawnDelicateBurst(px, py, '#9CD6BE', 8, true);
              spawnFloatingText(px, py, 'Escudo', '#3F7050', 1.08);
              playPowerupChime();
              triggerHaptic(20);
            } else {
              comboRef.current = 0;
              comboTimerRef.current = 0;
              livesRef.current = outcome.lives;
              invulnRef.current = 1.25;
              shakeRef.current = 4.2;

              setCombo(0);
              setComboPct(0);
              setLives(livesRef.current);
              spawnDelicateBurst(px, py, '#C88D88', 7, true);
              spawnFloatingText(px, py, '¡Ay!', '#8C4943', 1.05);
              triggerHaptic([30, 22, 30]);
              playSoftNote(210, 0.16);

              if (livesRef.current <= 0) {
                setPhase('ROUND_SUMMARY');
                persistFinalRound(scoreRef.current, false);
                ctx.restore();
                return;
              }
            }
            continue;
          }

          if (hz.x < -38 || hz.x > width + 38 || hz.y < -38 || hz.y > height + 38) {
            hz.active = false;
            continue;
          }

          drawHazard(hz, timeSec);
        }

        const speedMag = Math.hypot(playerVelRef.current.vx, playerVelRef.current.vy);
        const stretch = dashTimeRef.current > 0 ? 1.12 : 1 + Math.min(0.07, speedMag / 3600);
        const squash = 1 / Math.sqrt(stretch);
        const tilt = Math.max(-0.26, Math.min(0.26, playerVelRef.current.vx * 0.00065));
        const blinkAlpha =
          invulnRef.current > 0 && dashTimeRef.current <= 0
            ? 0.48 + 0.48 * Math.abs(Math.sin(timeSec * 20))
            : 1;

        drawSunflowerPlayer(
          px,
          py,
          tilt,
          stretch,
          squash,
          blinkAlpha,
          timeSec,
          magnetTimeRef.current > 0,
          shieldTimeRef.current > 0
        );
      }

      // Delicate ripples, floating petals & motes
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        const t = p.life / p.maxLife;
        if (p.kind === 'ripple') {
          ctx.save();
          ctx.globalAlpha = (1 - t) * 0.65;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.4 * (1 - t * 0.4);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size + t * 28, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (p.kind === 'petal') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.96;
          p.vy += 26 * dt;
          p.rot += p.rotSpeed * dt;
          ctx.save();
          ctx.globalAlpha = (1 - t) * 0.88;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.25, p.size * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          ctx.save();
          ctx.globalAlpha = (1 - t) * 0.78;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - t * 0.3), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Delicate editorial floating callouts
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < floatingTexts.length; i += 1) {
        const ft = floatingTexts[i];
        if (!ft.active) continue;
        ft.life += dt;
        if (ft.life >= ft.maxLife) {
          ft.active = false;
          continue;
        }
        const t = ft.life / ft.maxLife;
        ft.y -= 26 * dt;
        ctx.save();
        ctx.globalAlpha = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
        ctx.font = `600 ${Math.round(13 * ft.scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(247, 244, 239, 0.88)';
        ctx.fillText(ft.text, ft.x + 0.6, ft.y + 0.8);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
      ctx.restore();

      ctx.restore();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [phase, waveIdx, clampPos, onPendingPointsChange, persistFinalRound, triggerDash]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'PLAYING' || e.pointerType === 'touch') return;
    const arena = arenaRef.current;
    if (!arena) return;
    const rect = arena.getBoundingClientRect();
    targetPosRef.current = clampPos(
      e.clientX - rect.left,
      e.clientY - rect.top,
      rect.width,
      rect.height
    );
  };

  const waveCfg = WAVES[waveIdx];
  const liveGeneralTotal =
    committedTotalPoints + (phase !== 'ROUND_SUMMARY' || saving ? score : 0);
  const activeMult = computeButterflyComboMultiplier(combo);

  return (
    <div className="max-w-lg mx-auto">
      {/* Minimalist Header Telemetry */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 sm:mb-3 px-1">
        <div className="min-w-0">
          <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#29252E]">
            Mariposas viajeras
          </h2>
          <p className="text-[11px] sm:text-xs text-[#29252E]/60">
            Oleada {waveCfg.wave}/{WAVES.length} · {waveCfg.name}
          </p>
        </div>

        <div className="flex items-center gap-3.5 text-right tabular-nums shrink-0">
          {phase === 'PLAYING' && (
            <>
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#29252E]/50">Meta</p>
                <p className="text-xs sm:text-sm font-semibold text-[#29252E]">
                  {waveCatches}/{waveCfg.targetCatches}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#29252E]/50">Vidas</p>
                <div className="text-xs sm:text-sm font-semibold text-[#8C4943] flex items-center justify-end gap-0.5">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <Heart
                      key={idx}
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        idx < lives ? 'fill-[#B8564B] text-[#B8564B] scale-100' : 'text-[#29252E]/20 scale-90'
                      }`}
                    />
                  ))}
                  {hasShield && <PetalShieldIcon className="w-3.5 h-3.5 text-[#3F7050] ml-0.5" />}
                </div>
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

      {/* Interactive Meadow Canvas */}
      <div
        ref={arenaRef}
        onPointerDown={handlePointerMove}
        onPointerMove={handlePointerMove}
        className="relative w-full h-[clamp(320px,50dvh,430px)] rounded-3xl overflow-hidden border border-[#29252E]/10 bg-[#F7F4EF] select-none shadow-sm touch-none overscroll-none"
      >
        <canvas ref={canvasRef} className="block w-full h-full pointer-events-none" />

        {/* Subtle Unboxed Streak & Active Blessings */}
        {phase === 'PLAYING' && (combo > 0 || magnetSec > 0 || hasShield) && (
          <div className="absolute top-3 left-3.5 right-3.5 flex items-start justify-between gap-2 pointer-events-none">
            {combo > 0 ? (
              <div className="bg-[#F7F4EF]/82 backdrop-blur-xs border border-[#29252E]/10 rounded-xl px-2.5 py-1.5 min-w-[92px]">
                <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#29252E] tabular-nums">
                  <span>Racha ×{activeMult}</span>
                  <span className="text-[#29252E]/60">{combo}</span>
                </div>
                <div className="mt-1 h-[2px] w-full rounded-full bg-[#29252E]/10 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${
                      activeMult >= 3
                        ? 'bg-[#C48322]'
                        : activeMult >= 2
                        ? 'bg-[#E2AF3B]'
                        : 'bg-[#6E9FD4]'
                    }`}
                    style={{ width: `${comboPct}%` }}
                  />
                </div>
              </div>
            ) : (
              <span />
            )}

            {(magnetSec > 0 || hasShield) && (
              <div className="flex items-center gap-2.5 bg-[#F7F4EF]/82 backdrop-blur-xs border border-[#29252E]/10 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-[#29252E] tabular-nums">
                {magnetSec > 0 && (
                  <span className="inline-flex items-center gap-1 text-[#2B6CB8]">
                    <BreezeCurvesIcon className="w-3.5 h-3.5" />
                    {magnetSec}s
                  </span>
                )}
                {hasShield && (
                  <span className="inline-flex items-center gap-1 text-[#3F7050]">
                    <PetalShieldIcon className="w-3.5 h-3.5" />
                    Escudo
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Delicate Editorial Overlays */}
        <AnimatePresence mode="wait">
          {phase === 'TITLE' && (
            <motion.div
              key="title"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="absolute inset-0 bg-[#F7F4EF]/80 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center z-10"
            >
              <h3 className="font-editorial text-3xl font-semibold text-[#29252E]">
                Mariposas viajeras
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-[#29252E]/75 max-w-xs leading-relaxed">
                Desliza por el prado para atrapar mariposas en vuelo, enlaza tu racha hasta ×3 y atraviesa espinas con el impulso de brisa.
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2 w-full max-w-xs text-left text-[11px] text-[#29252E]/80 border-y border-[#29252E]/10 py-2.5">
                <div>
                  <p className="font-semibold text-[#9B6512]">Doradas</p>
                  <p className="text-[#29252E]/60">Vuelo en espiral</p>
                </div>
                <div>
                  <p className="font-semibold text-[#8C496B]">Néctar</p>
                  <p className="text-[#29252E]/60">Imán o escudo</p>
                </div>
                <div>
                  <p className="font-semibold text-[#2B6CB8]">Impulso</p>
                  <p className="text-[#29252E]/60">Esquiva +2 pts</p>
                </div>
              </div>

              <button
                type="button"
                onClick={startNewRun}
                className="mt-5 px-8 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 active:scale-[0.98] transition min-h-[48px] shadow-xs"
              >
                Volar por el prado
              </button>
            </motion.div>
          )}

          {phase === 'WAVE_CLEAR' && (
            <motion.div
              key="wave-clear"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24 }}
              className="absolute inset-0 bg-[#F7F4EF]/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10"
            >
              <p className="text-xs uppercase tracking-[0.2em] text-[#3F7050]">
                Oleada {waveCfg.wave} superada
              </p>
              <h3 className="font-editorial text-3xl font-semibold text-[#29252E] mt-2 tabular-nums">
                {score} pts acumulados
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-[#29252E]/70 max-w-xs">
                {WAVES[waveIdx + 1]?.subtitle ?? 'Prepárate para el siguiente tramo.'}
              </p>
              <button
                type="button"
                onClick={startNextWave}
                className="mt-6 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 active:scale-[0.98] transition min-h-[48px] shadow-xs"
              >
                <span>Siguiente oleada</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}

          {phase === 'ROUND_SUMMARY' && (
            <motion.div
              key="summary"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="absolute inset-0 bg-[#F7F4EF]/88 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10"
            >
              <p className="text-xs uppercase tracking-[0.2em] text-[#29252E]/55">
                {lives > 0 ? '¡Prado completado!' : 'Fin del vuelo'}
              </p>
              <h3 className="font-editorial text-4xl font-semibold text-[#29252E] mt-1.5 tabular-nums">
                +{score} pts
              </h3>

              <div className="mt-4 flex items-center justify-center gap-5 text-xs text-[#29252E]/75 tabular-nums border-y border-[#29252E]/10 py-2.5 px-4">
                <span>
                  Mejor racha: <strong className="text-[#29252E]">{bestCombo}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Esquivas: <strong className="text-[#29252E]">{perfectDodges}</strong>
                </span>
              </div>

              <p className="mt-3 text-sm text-[#29252E]/70 tabular-nums">
                Puntaje general:{' '}
                <strong className="font-semibold text-[#29252E]">{liveGeneralTotal} pts</strong>
              </p>

              <button
                type="button"
                onClick={startNewRun}
                className="mt-5 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 active:scale-[0.98] transition min-h-[48px] shadow-xs"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Jugar de nuevo</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Breeze Dash Touch Control */}
      {phase === 'PLAYING' && (
        <div className="mt-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={triggerDash}
            disabled={dashReadyPct < 100}
            className="w-full py-3 rounded-2xl bg-[#FFFDF8]/90 border border-[#29252E]/10 flex items-center justify-center gap-2 text-sm font-medium text-[#29252E] active:scale-[0.99] active:bg-[#DCECF8] disabled:opacity-65 min-h-[50px] relative overflow-hidden touch-manipulation select-none transition"
          >
            <span
              aria-hidden="true"
              className="absolute left-0 top-0 bottom-0 bg-[#B9D9F5]/45 transition-all duration-100 pointer-events-none"
              style={{ width: `${dashReadyPct}%` }}
            />
            {dashReadyPct >= 100 ? (
              <SproutLeafIcon className="w-4 h-4 relative z-10 text-[#2B6CB8]" />
            ) : (
              <BreezeCurvesIcon className="w-4 h-4 relative z-10 text-[#29252E]/55" />
            )}
            <span className="relative z-10">
              {dashReadyPct >= 100
                ? 'Impulso de brisa (esquiva y atraviesa espinas)'
                : `Recargando brisa (${dashReadyPct}%)`}
            </span>
          </button>
          <p className="text-[11px] text-center text-[#29252E]/45">
            Doble toque en el prado o Espacio para impulsarte
          </p>
        </div>
      )}
    </div>
  );
};
