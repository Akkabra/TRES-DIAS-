import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowRight, RotateCcw, Wind, Heart } from 'lucide-react';
import { saveGameResult } from '../services/invitationService';
import { checkCircleCollision, computeButterflyCatchPoints } from './gameEngines';
import { playBloomChord, playSoftNote, triggerHaptic } from './soundEffects';

interface MariposasViajerasProps {
  user: User;
  invitationId: string;
  committedTotalPoints: number;
  onPendingPointsChange?: (pending: number) => void;
}

type Phase = 'TITLE' | 'PLAYING' | 'WAVE_CLEAR' | 'ROUND_SUMMARY';

interface WaveConfig {
  wave: number;
  name: string;
  targetCatches: number;
  butterflyInterval: number;
  hazardInterval: number;
  hazardSpeed: number;
  butterflySpeed: number;
}

const WAVES: readonly WaveConfig[] = [
  {
    wave: 1,
    name: 'Brisa matinal',
    targetCatches: 6,
    butterflyInterval: 1.05,
    hazardInterval: 2.3,
    hazardSpeed: 95,
    butterflySpeed: 68,
  },
  {
    wave: 2,
    name: 'Corriente tibia',
    targetCatches: 8,
    butterflyInterval: 0.9,
    hazardInterval: 1.75,
    hazardSpeed: 125,
    butterflySpeed: 88,
  },
  {
    wave: 3,
    name: 'Viento de otoño',
    targetCatches: 10,
    butterflyInterval: 0.78,
    hazardInterval: 1.4,
    hazardSpeed: 155,
    butterflySpeed: 108,
  },
];

interface PooledButterfly {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  golden: boolean;
  radius: number;
  wingPhase: number;
  el: HTMLDivElement;
}

interface PooledHazard {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  telegraph: number; // >0 means warning ring before active hitbox
  el: HTMLDivElement;
}

interface PooledSpark {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  el: HTMLSpanElement;
}

const PLAYER_RADIUS = 19;
const DASH_DURATION = 0.42;
const DASH_COOLDOWN = 2.4;

const triggerVibrate = triggerHaptic;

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
  const [lives, setLives] = useState(3);
  const [waveCatches, setWaveCatches] = useState(0);
  const [dashReadyPct, setDashReadyPct] = useState(100);
  const [saving, setSaving] = useState(false);

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const entityLayerRef = useRef<HTMLDivElement | null>(null);
  const playerElRef = useRef<HTMLDivElement | null>(null);

  const sizeRef = useRef({ width: 340, height: 340 });
  const playerPosRef = useRef({ x: 170, y: 170 });
  const targetPosRef = useRef({ x: 170, y: 170 });
  const keysRef = useRef({ up: false, down: false, left: false, right: false });

  const dashTimeRef = useRef(0);
  const dashCooldownRef = useRef(0);
  const invulnRef = useRef(0);

  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const livesRef = useRef(3);
  const catchesRef = useRef(0);
  const unbankedRef = useRef(0);
  const savedRef = useRef(false);

  const clampPos = useCallback((x: number, y: number, width: number, height: number) => {
    const pad = PLAYER_RADIUS + 8;
    return {
      x: Math.max(pad, Math.min(width - pad, x)),
      y: Math.max(pad, Math.min(height - pad, y)),
    };
  }, []);

  const applyPlayerTransform = useCallback((x: number, y: number, dashActive: boolean, invuln: boolean) => {
    const el = playerElRef.current;
    if (!el) return;
    const scale = dashActive ? 1.14 : 1;
    el.style.transform = `translate3d(${(x - PLAYER_RADIUS).toFixed(2)}px, ${(y - PLAYER_RADIUS).toFixed(2)}px, 0) scale(${scale})`;
    el.style.opacity = invuln && Math.floor(performance.now() / 70) % 2 === 0 ? '0.45' : '1';
  }, []);

  // Measure arena responsively
  useEffect(() => {
    const arena = arenaRef.current;
    if (!arena) return;
    const updateSize = () => {
      const rect = arena.getBoundingClientRect();
      const width = Math.max(240, rect.width);
      const height = Math.max(260, rect.height);
      sizeRef.current = { width, height };
      const clamped = clampPos(playerPosRef.current.x, playerPosRef.current.y, width, height);
      playerPosRef.current = clamped;
      targetPosRef.current = clampPos(targetPosRef.current.x, targetPosRef.current.y, width, height);
      applyPlayerTransform(clamped.x, clamped.y, false, false);
    };
    updateSize();
    const obs = new ResizeObserver(updateSize);
    obs.observe(arena);
    return () => obs.disconnect();
  }, [clampPos, applyPlayerTransform]);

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
    const center = { x: width * 0.5, y: height * 0.55 };
    playerPosRef.current = center;
    targetPosRef.current = center;
    dashTimeRef.current = 0;
    dashCooldownRef.current = 0;
    invulnRef.current = 0.8;
    setDashReadyPct(100);
    applyPlayerTransform(center.x, center.y, false, false);
  }, [applyPlayerTransform]);

  const startNewRun = () => {
    scoreRef.current = 0;
    comboRef.current = 0;
    livesRef.current = 3;
    catchesRef.current = 0;
    unbankedRef.current = 0;
    savedRef.current = false;

    setScore(0);
    setCombo(0);
    setLives(3);
    setWaveCatches(0);
    setWaveIdx(0);
    setSaving(false);
    onPendingPointsChange?.(0);
    initWavePosition();
    setPhase('PLAYING');
    playSoftNote(587.33, 0.12);
  };

  const startNextWave = () => {
    const nextIdx = waveIdx + 1;
    catchesRef.current = 0;
    setWaveCatches(0);
    setWaveIdx(nextIdx);
    initWavePosition();
    setPhase('PLAYING');
    playSoftNote(659.25, 0.12);
  };

  const triggerDash = useCallback(() => {
    if (phase !== 'PLAYING' || dashCooldownRef.current > 0) return;
    dashTimeRef.current = DASH_DURATION;
    dashCooldownRef.current = DASH_COOLDOWN;
    invulnRef.current = Math.max(invulnRef.current, DASH_DURATION);
    setDashReadyPct(0);
    triggerVibrate(12);
    playSoftNote(783.99, 0.08);
  }, [phase]);

  // Non-passive 2D touch drag tracking inside the meadow
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const arena = arenaRef.current;
    if (!arena) return;

    const handleTouch = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      if (e.cancelable) e.preventDefault();
      const rect = arena.getBoundingClientRect();
      const x = e.touches[0].clientX - rect.left;
      const y = e.touches[0].clientY - rect.top;
      targetPosRef.current = clampPos(x, y, rect.width, rect.height);
    };

    arena.addEventListener('touchstart', handleTouch, { passive: false });
    arena.addEventListener('touchmove', handleTouch, { passive: false });
    return () => {
      arena.removeEventListener('touchstart', handleTouch);
      arena.removeEventListener('touchmove', handleTouch);
    };
  }, [phase, clampPos]);

  // Main 60fps loop
  useEffect(() => {
    const layer = entityLayerRef.current;
    if (phase !== 'PLAYING' || !layer) {
      if (layer) layer.replaceChildren();
      return;
    }

    const waveCfg = WAVES[waveIdx];

    // Pre-warmed butterfly pool
    const butterflies: PooledButterfly[] = [];
    for (let i = 0; i < 10; i += 1) {
      const el = document.createElement('div');
      el.className =
        'absolute left-0 top-0 w-9 h-9 flex items-center justify-center pointer-events-none select-none will-change-transform';
      el.style.visibility = 'hidden';
      el.style.transform = 'translate3d(-200px, -200px, 0)';
      el.innerHTML =
        '<svg viewBox="0 0 36 36" class="w-8 h-8"><path d="M18 18 C11 7 3 9 6 18 C3 25 11 28 18 20 C25 28 33 25 30 18 C33 9 25 7 18 18 Z" fill="currentColor" opacity="0.9"/><ellipse cx="18" cy="18" rx="1.8" ry="7" fill="#29252E"/></svg>';
      layer.appendChild(el);
      butterflies.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        golden: false,
        radius: 15,
        wingPhase: 0,
        el,
      });
    }

    // Pre-warmed hazard pool (gust / thorny seed)
    const hazards: PooledHazard[] = [];
    for (let i = 0; i < 8; i += 1) {
      const el = document.createElement('div');
      el.className =
        'absolute left-0 top-0 w-8 h-8 flex items-center justify-center pointer-events-none select-none will-change-transform';
      el.style.visibility = 'hidden';
      el.style.transform = 'translate3d(-200px, -200px, 0)';
      el.innerHTML =
        '<svg viewBox="0 0 32 32" class="w-7 h-7"><circle cx="16" cy="16" r="10" fill="#B8564B" opacity="0.88"/><path d="M16 2 L18 8 L14 8 Z M16 30 L18 24 L14 24 Z M2 16 L8 18 L8 14 Z M30 16 L24 18 L24 14 Z" fill="#8C372E"/></svg>';
      layer.appendChild(el);
      hazards.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 12,
        telegraph: 0,
        el,
      });
    }

    // Pre-warmed score popups
    const sparks: PooledSpark[] = [];
    for (let i = 0; i < 8; i += 1) {
      const el = document.createElement('span');
      el.className =
        'absolute left-0 top-0 text-xs font-bold text-[#29252E] pointer-events-none select-none will-change-transform';
      el.style.visibility = 'hidden';
      el.style.transform = 'translate3d(-200px, -200px, 0)';
      layer.appendChild(el);
      sparks.push({ active: false, x: 0, y: 0, life: 0, maxLife: 0.55, el });
    }

    const onKeyDown = (e: KeyboardEvent) => {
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

    let lastTime = performance.now();
    let butterflyTimer = 0.35;
    let hazardTimer = 1.1;
    let rafId = 0;
    let uiSyncAccum = 0;

    const spawnButterfly = (w: number, h: number) => {
      const slot = butterflies.find((b) => !b.active);
      if (!slot) return;
      const fromLeft = Math.random() < 0.5;
      const golden = Math.random() < 0.24;
      slot.active = true;
      slot.golden = golden;
      slot.x = fromLeft ? -16 : w + 16;
      slot.y = 32 + Math.random() * (h - 64);
      const speed = waveCfg.butterflySpeed * (golden ? 1.25 : 0.9 + Math.random() * 0.25);
      slot.vx = (fromLeft ? 1 : -1) * speed;
      slot.vy = (Math.random() - 0.5) * speed * 0.7;
      slot.wingPhase = Math.random() * Math.PI * 2;
      slot.el.style.color = golden ? '#E6AC2E' : Math.random() < 0.5 ? '#7D9FD6' : '#A98BD1';
      slot.el.style.visibility = 'visible';
    };

    const spawnHazard = (w: number, h: number) => {
      const slot = hazards.find((hz) => !hz.active);
      if (!slot) return;
      const edge = Math.floor(Math.random() * 4);
      let sx = 24;
      let sy = 24;
      if (edge === 0) {
        sx = 24 + Math.random() * (w - 48);
        sy = 18;
      } else if (edge === 1) {
        sx = w - 18;
        sy = 24 + Math.random() * (h - 48);
      } else if (edge === 2) {
        sx = 24 + Math.random() * (w - 48);
        sy = h - 18;
      } else {
        sx = 18;
        sy = 24 + Math.random() * (h - 48);
      }

      const dx = playerPosRef.current.x - sx;
      const dy = playerPosRef.current.y - sy;
      const len = Math.max(1, Math.hypot(dx, dy));
      slot.active = true;
      slot.x = sx;
      slot.y = sy;
      slot.vx = (dx / len) * waveCfg.hazardSpeed;
      slot.vy = (dy / len) * waveCfg.hazardSpeed;
      slot.telegraph = 0.65;
      slot.el.style.opacity = '0.42';
      slot.el.style.visibility = 'visible';
    };

    const spawnSpark = (x: number, y: number, text: string) => {
      const sp = sparks.find((s) => !s.active);
      if (!sp) return;
      sp.active = true;
      sp.x = x;
      sp.y = y - 10;
      sp.life = 0;
      sp.el.textContent = text;
      sp.el.style.opacity = '1';
      sp.el.style.visibility = 'visible';
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const { width, height } = sizeRef.current;

      if (dashTimeRef.current > 0) dashTimeRef.current = Math.max(0, dashTimeRef.current - dt);
      if (dashCooldownRef.current > 0) dashCooldownRef.current = Math.max(0, dashCooldownRef.current - dt);
      if (invulnRef.current > 0) invulnRef.current = Math.max(0, invulnRef.current - dt);

      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.1) {
        uiSyncAccum = 0;
        const pct = Math.round(((DASH_COOLDOWN - dashCooldownRef.current) / DASH_COOLDOWN) * 100);
        setDashReadyPct(Math.max(0, Math.min(100, pct)));
      }

      const keySpeed = 230 * (dashTimeRef.current > 0 ? 1.7 : 1);
      if (keysRef.current.left) targetPosRef.current.x -= keySpeed * dt;
      if (keysRef.current.right) targetPosRef.current.x += keySpeed * dt;
      if (keysRef.current.up) targetPosRef.current.y -= keySpeed * dt;
      if (keysRef.current.down) targetPosRef.current.y += keySpeed * dt;
      targetPosRef.current = clampPos(targetPosRef.current.x, targetPosRef.current.y, width, height);

      const followRate = dashTimeRef.current > 0 ? 28 : 18;
      const alpha = 1 - Math.exp(-followRate * dt);
      const px = playerPosRef.current.x + (targetPosRef.current.x - playerPosRef.current.x) * alpha;
      const py = playerPosRef.current.y + (targetPosRef.current.y - playerPosRef.current.y) * alpha;
      playerPosRef.current = { x: px, y: py };

      applyPlayerTransform(px, py, dashTimeRef.current > 0, invulnRef.current > 0);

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

      // Update butterflies
      for (let i = 0; i < butterflies.length; i += 1) {
        const b = butterflies[i];
        if (!b.active) continue;

        b.wingPhase += dt * 11;
        b.x += b.vx * dt;
        b.y += b.vy * dt + Math.sin(b.wingPhase * 0.5) * 28 * dt;

        if (b.y < 20 || b.y > height - 20) b.vy *= -1;

        if (checkCircleCollision(px, py, PLAYER_RADIUS, b.x, b.y, b.radius)) {
          b.active = false;
          b.el.style.visibility = 'hidden';

          const nextCombo = comboRef.current + 1;
          comboRef.current = nextCombo;
          const pts = computeButterflyCatchPoints(nextCombo, b.golden);
          scoreRef.current += pts;
          unbankedRef.current = scoreRef.current;
          catchesRef.current += 1;

          setCombo(nextCombo);
          setScore(scoreRef.current);
          setWaveCatches(catchesRef.current);
          onPendingPointsChange?.(scoreRef.current);
          spawnSpark(b.x, b.y, `+${pts}`);
          triggerVibrate(16);
          playSoftNote(b.golden ? 880 : 659.25 + (nextCombo % 4) * 55, 0.1);

          if (catchesRef.current >= waveCfg.targetCatches) {
            const waveBonus = 4 + waveCfg.wave * 2;
            scoreRef.current += waveBonus;
            unbankedRef.current = scoreRef.current;
            setScore(scoreRef.current);
            onPendingPointsChange?.(scoreRef.current);
            playBloomChord();
            triggerVibrate(26);

            if (waveIdx + 1 >= WAVES.length) {
              setPhase('ROUND_SUMMARY');
              persistFinalRound(scoreRef.current, true);
            } else {
              setPhase('WAVE_CLEAR');
            }
            return;
          }
          continue;
        }

        if (b.x < -36 || b.x > width + 36) {
          b.active = false;
          b.el.style.visibility = 'hidden';
          continue;
        }

        const flap = 0.85 + Math.abs(Math.sin(b.wingPhase)) * 0.28;
        b.el.style.transform = `translate3d(${(b.x - 18).toFixed(2)}px, ${(b.y - 18).toFixed(2)}px, 0) scale(${flap.toFixed(3)}, 1)`;
      }

      // Update hazards
      for (let i = 0; i < hazards.length; i += 1) {
        const hz = hazards[i];
        if (!hz.active) continue;

        if (hz.telegraph > 0) {
          hz.telegraph = Math.max(0, hz.telegraph - dt);
          const pulse = 0.8 + Math.sin(now * 0.025) * 0.25;
          hz.el.style.opacity = '0.45';
          hz.el.style.transform = `translate3d(${(hz.x - 16).toFixed(2)}px, ${(hz.y - 16).toFixed(2)}px, 0) scale(${pulse.toFixed(2)})`;
          continue;
        }

        hz.el.style.opacity = '1';
        hz.x += hz.vx * dt;
        hz.y += hz.vy * dt;

        if (
          invulnRef.current <= 0 &&
          checkCircleCollision(px, py, PLAYER_RADIUS - 3, hz.x, hz.y, hz.radius)
        ) {
          hz.active = false;
          hz.el.style.visibility = 'hidden';

          comboRef.current = 0;
          livesRef.current -= 1;
          invulnRef.current = 1.15;
          setCombo(0);
          setLives(livesRef.current);
          spawnSpark(px, py, '¡Ay!');
          triggerVibrate([35, 25, 35]);
          playSoftNote(220, 0.16);

          if (livesRef.current <= 0) {
            setPhase('ROUND_SUMMARY');
            persistFinalRound(scoreRef.current, false);
            return;
          }
          continue;
        }

        if (hz.x < -32 || hz.x > width + 32 || hz.y < -32 || hz.y > height + 32) {
          hz.active = false;
          hz.el.style.visibility = 'hidden';
          continue;
        }

        hz.el.style.transform = `translate3d(${(hz.x - 16).toFixed(2)}px, ${(hz.y - 16).toFixed(2)}px, 0) rotate(${((now * 0.004) % (Math.PI * 2)).toFixed(2)}rad)`;
      }

      // Update sparks
      for (let i = 0; i < sparks.length; i += 1) {
        const sp = sparks[i];
        if (!sp.active) continue;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sp.active = false;
          sp.el.style.visibility = 'hidden';
          continue;
        }
        sp.y -= 28 * dt;
        sp.el.style.opacity = (1 - sp.life / sp.maxLife).toFixed(2);
        sp.el.style.transform = `translate3d(${(sp.x - 10).toFixed(2)}px, ${sp.y.toFixed(2)}px, 0)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      layer.replaceChildren();
    };
  }, [phase, waveIdx, clampPos, applyPlayerTransform, onPendingPointsChange, persistFinalRound, triggerDash]);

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

  return (
    <div className="max-w-lg mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 sm:mb-3 px-1">
        <div className="min-w-0">
          <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#29252E]">
            Mariposas viajeras
          </h2>
          <p className="text-[11px] sm:text-xs text-[#29252E]/60">
            Oleada {waveCfg.wave}/{WAVES.length} · {waveCfg.name}
          </p>
        </div>

        <div className="flex items-center gap-3 text-right tabular-nums shrink-0">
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
                <p className="text-xs sm:text-sm font-semibold text-[#B8564B] flex items-center justify-end gap-0.5">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <Heart
                      key={idx}
                      className={`w-3.5 h-3.5 ${
                        idx < lives ? 'fill-[#B8564B] text-[#B8564B]' : 'text-[#29252E]/20'
                      }`}
                    />
                  ))}
                </p>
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

      {/* Interactive 2D Meadow Arena */}
      <div
        ref={arenaRef}
        onPointerDown={handlePointerMove}
        onPointerMove={handlePointerMove}
        className="relative w-full h-[clamp(300px,48dvh,410px)] rounded-3xl overflow-hidden border border-[#29252E]/10 bg-gradient-to-b from-[#DCEEF7] via-[#EEF5E6] to-[#DDE9CE] select-none shadow-sm touch-none overscroll-none"
      >
        {/* Soft meadow background details */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 320"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-60"
          preserveAspectRatio="xMidYMid slice"
        >
          <circle cx="330" cy="54" r="24" fill="#F8E8A8" opacity="0.7" />
          <path d="M0 265 Q120 235 250 262 T400 250 L400 320 L0 320 Z" fill="#C6DCBA" />
          <path d="M0 288 Q170 268 310 292 T400 284 L400 320 L0 320 Z" fill="#B4CFAA" />
        </svg>

        {phase === 'PLAYING' && combo >= 5 && (
          <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#F8E8A8]/90 text-[#29252E] text-[11px] font-semibold tabular-nums pointer-events-none">
            Racha ×2 ({combo})
          </div>
        )}

        <div
          ref={entityLayerRef}
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none overflow-hidden"
        />

        {/* Agile Player Character */}
        {phase === 'PLAYING' && (
          <div
            ref={playerElRef}
            aria-hidden="true"
            className="absolute left-0 top-0 w-[38px] h-[38px] pointer-events-none will-change-transform flex items-center justify-center"
          >
            <svg viewBox="0 0 40 40" className="w-full h-full drop-shadow-xs">
              <circle cx="20" cy="20" r="16" fill="#F8E8A8" stroke="#29252E" strokeWidth="1.4" strokeOpacity="0.25" />
              <circle cx="20" cy="20" r="8" fill="#5E4534" />
              <circle cx="17.5" cy="18.5" r="1.2" fill="#FFFDF8" />
              <circle cx="22.5" cy="18.5" r="1.2" fill="#FFFDF8" />
            </svg>
          </div>
        )}

        {/* Title Overlay */}
        {phase === 'TITLE' && (
          <div className="absolute inset-0 bg-[#F7F4EF]/88 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10">
            <h3 className="font-editorial text-3xl font-semibold text-[#29252E]">
              Mariposas viajeras
            </h3>
            <p className="mt-2 text-sm text-[#29252E]/75 max-w-xs leading-relaxed">
              Muévete libremente por todo el prado deslizando el dedo. Atrapa mariposas para subir tu racha y esquiva las espinas del viento.
            </p>
            <button
              type="button"
              onClick={startNewRun}
              className="mt-6 px-8 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
            >
              Volar por el prado
            </button>
          </div>
        )}

        {/* Wave Clear Overlay */}
        {phase === 'WAVE_CLEAR' && (
          <div className="absolute inset-0 bg-[#F7F4EF]/90 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10">
            <p className="text-xs uppercase tracking-[0.2em] text-[#3F7050]">
              Oleada {waveCfg.wave} superada
            </p>
            <h3 className="font-editorial text-3xl font-semibold text-[#29252E] mt-2 tabular-nums">
              {score} pts acumulados
            </h3>
            <p className="mt-2 text-sm text-[#29252E]/70">
              El viento sopla más rápido en el siguiente tramo.
            </p>
            <button
              type="button"
              onClick={startNextWave}
              className="mt-6 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
            >
              <span>Siguiente oleada</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Round Summary Overlay */}
        {phase === 'ROUND_SUMMARY' && (
          <div className="absolute inset-0 bg-[#F7F4EF]/92 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10">
            <p className="text-xs uppercase tracking-[0.2em] text-[#29252E]/55">
              {lives > 0 ? '¡Prado completado!' : 'Fin del vuelo'}
            </p>
            <h3 className="font-editorial text-4xl font-semibold text-[#29252E] mt-2 tabular-nums">
              +{score} pts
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
              <span>Jugar de nuevo</span>
            </button>
          </div>
        )}
      </div>

      {/* Breeze Dash Touch Control */}
      {phase === 'PLAYING' && (
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={triggerDash}
            disabled={dashReadyPct < 100}
            className="w-full py-3 rounded-2xl bg-white/85 border border-[#29252E]/10 flex items-center justify-center gap-2 text-sm font-medium text-[#29252E] active:bg-[#DCECF8] disabled:opacity-65 min-h-[48px] relative overflow-hidden touch-manipulation select-none"
          >
            <span
              aria-hidden="true"
              className="absolute left-0 top-0 bottom-0 bg-[#DCECF8]/65 transition-all duration-100 pointer-events-none"
              style={{ width: `${dashReadyPct}%` }}
            />
            <Wind className="w-4 h-4 relative z-10" />
            <span className="relative z-10">
              {dashReadyPct >= 100 ? 'Impulso de brisa (esquiva)' : `Recargando brisa (${dashReadyPct}%)`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
