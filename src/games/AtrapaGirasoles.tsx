import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { saveGameResult } from '../services/invitationService';
import { playBloomChord, playSoftNote, triggerHaptic } from './soundEffects';

interface AtrapaGirasolesProps {
  user: User;
  invitationId: string;
  committedTotalPoints: number;
  onPendingPointsChange?: (pending: number) => void;
}

interface PooledSunflower {
  active: boolean;
  xNorm: number; // normalized 0.09..0.91 of arena width
  y: number; // px from top
  speed: number; // px per second
  size: number; // px
  rotation: number; // radians
  spinSpeed: number; // radians per second
  el: HTMLImageElement;
}

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  el: HTMLSpanElement;
}

interface PooledPopup {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  el: HTMLSpanElement;
}

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';

const GAME_DURATION_SECONDS = 30;
const POT_WIDTH = 82;
const POT_HEIGHT = 54;
const POT_BOTTOM_OFFSET = 28;
const SUNFLOWER_ASSET = '/assets/aistudio/Girasol_dorado_sobre_fondo_negro_437ba984.png';

const DutchBackdrop = memo(function DutchBackdrop() {
  return (
    <>
      {/* Subtle Dutch tricolor pennant */}
      <div
        aria-hidden="true"
        className="absolute top-4 left-4 flex flex-col w-7 h-4 rounded-xs overflow-hidden border border-[#29252E]/10 opacity-85 pointer-events-none"
      >
        <div className="flex-1 bg-[#AE1C28]" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-[#21468B]" />
      </div>

      {/* Minimalist Dutch Windmills */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 180"
        className="absolute bottom-14 left-0 right-0 w-full h-36 pointer-events-none opacity-85"
        preserveAspectRatio="xMidYMax slice"
      >
        <path d="M0 140 Q100 115 220 138 T400 130 L400 180 L0 180 Z" fill="#C9DEC2" />
        <path d="M0 155 Q150 135 280 154 T400 148 L400 180 L0 180 Z" fill="#B5D0AE" />

        <g transform="translate(76, 84)">
          <polygon points="-11,55 11,55 7,12 -7,12" fill="#F7F4EF" stroke="#29252E" strokeOpacity="0.2" />
          <polygon points="-9,12 9,12 0,2" fill="#29252E" fillOpacity="0.72" />
          <g className="animate-[spin_14s_linear_infinite] [transform-origin:0px_14px]">
            <line x1="0" y1="-22" x2="0" y2="50" stroke="#29252E" strokeWidth="2" strokeOpacity="0.45" />
            <line x1="-36" y1="14" x2="36" y2="14" stroke="#29252E" strokeWidth="2" strokeOpacity="0.45" />
            <rect x="1" y="-20" width="6" height="24" fill="#F8E8A8" fillOpacity="0.7" />
            <rect x="-7" y="24" width="6" height="24" fill="#F8E8A8" fillOpacity="0.7" />
          </g>
        </g>

        <g transform="translate(318, 96) scale(0.8)">
          <polygon points="-11,55 11,55 7,12 -7,12" fill="#F7F4EF" stroke="#29252E" strokeOpacity="0.2" />
          <polygon points="-9,12 9,12 0,2" fill="#29252E" fillOpacity="0.68" />
          <g className="animate-[spin_18s_linear_infinite] [transform-origin:0px_14px]">
            <line x1="0" y1="-22" x2="0" y2="50" stroke="#29252E" strokeWidth="2" strokeOpacity="0.45" />
            <line x1="-36" y1="14" x2="36" y2="14" stroke="#29252E" strokeWidth="2" strokeOpacity="0.45" />
          </g>
        </g>
      </svg>

      {/* Tulip field strip */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 56"
        className="absolute bottom-0 left-0 right-0 w-full h-16 pointer-events-none"
        preserveAspectRatio="xMidYMax slice"
      >
        <rect x="0" y="16" width="400" height="40" fill="#A9C7A1" />
        {[18, 44, 72, 102, 134, 166, 198, 228, 258, 290, 322, 354, 382].map((x, idx) => {
          const colors = ['#F8E8A8', '#E59A8B', '#D5C2F0'];
          const color = colors[idx % colors.length];
          return (
            <g key={x} transform={`translate(${x}, 18)`}>
              <line x1="0" y1="0" x2="0" y2="16" stroke="#6E9468" strokeWidth="1.8" />
              <path d="M-5,0 C-5,-8 5,-8 5,0 C5,4 -5,4 -5,0 Z" fill={color} />
            </g>
          );
        })}
      </svg>
    </>
  );
});

export const AtrapaGirasoles: React.FC<AtrapaGirasolesProps> = ({
  user,
  invitationId,
  committedTotalPoints,
  onPendingPointsChange,
}) => {
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION_SECONDS);
  const [savingRound, setSavingRound] = useState(false);

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const entityLayerRef = useRef<HTMLDivElement | null>(null);
  const potElRef = useRef<HTMLDivElement | null>(null);

  const sizeRef = useRef<{ width: number; height: number }>({ width: 380, height: 450 });
  const potXRef = useRef(190); // px center X
  const targetPotXRef = useRef(190); // px target center X
  const potVelRef = useRef(0);
  const potBounceRef = useRef(0);

  const activePointerIdRef = useRef<number | null>(null);
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });

  const scoreRef = useRef(0);
  const unbankedRef = useRef(0);
  const savedRoundRef = useRef(false);

  const clampPotX = useCallback((x: number, width: number) => {
    const margin = POT_WIDTH * 0.5 + 8;
    return Math.max(margin, Math.min(width - margin, x));
  }, []);

  const applyCatcherTransform = useCallback(
    (centerX: number, tiltRad: number, bounce: number) => {
      const potEl = potElRef.current;
      if (!potEl) return;
      const tx = centerX - POT_WIDTH * 0.5;
      const sx = (1 + bounce * 0.08).toFixed(4);
      const sy = (1 - bounce * 0.08).toFixed(4);
      potEl.style.transform = `translate3d(${tx.toFixed(2)}px, 0, 0) rotate(${tiltRad.toFixed(4)}rad) scale(${sx}, ${sy})`;
    },
    []
  );

  // Track arena dimensions cleanly via ResizeObserver
  useEffect(() => {
    const arena = arenaRef.current;
    if (!arena) return;

    const updateArenaSize = () => {
      const rect = arena.getBoundingClientRect();
      const width = Math.max(240, rect.width);
      const height = Math.max(300, rect.height);
      const prevWidth = sizeRef.current.width;
      sizeRef.current = { width, height };

      if (prevWidth > 0 && prevWidth !== width) {
        const ratio = width / prevWidth;
        potXRef.current = clampPotX(potXRef.current * ratio, width);
        targetPotXRef.current = clampPotX(targetPotXRef.current * ratio, width);
        applyCatcherTransform(potXRef.current, 0, 0);
      }
    };

    updateArenaSize();
    const observer = new ResizeObserver(updateArenaSize);
    observer.observe(arena);
    return () => observer.disconnect();
  }, [clampPotX, applyCatcherTransform]);

  // Flush any unbanked points if the user leaves or switches games mid-round
  useEffect(() => {
    return () => {
      const pending = unbankedRef.current;
      if (pending > 0 && !savedRoundRef.current) {
        unbankedRef.current = 0;
        savedRoundRef.current = true;
        void saveGameResult(user, invitationId, 'atrapa_girasoles', pending, {
          isFullRound: false,
        }).catch((err) => {
          console.error('Error guardando puntos parciales de Atrapa girasoles:', err);
        });
      }
      onPendingPointsChange?.(0);
    };
  }, [user, invitationId, onPendingPointsChange]);

  const startGame = useCallback(() => {
    const { width } = sizeRef.current;
    const center = width / 2;

    scoreRef.current = 0;
    unbankedRef.current = 0;
    savedRoundRef.current = false;
    potXRef.current = center;
    targetPotXRef.current = center;
    potVelRef.current = 0;
    potBounceRef.current = 0;
    keysRef.current = { left: false, right: false };

    setScore(0);
    setTimeLeft(GAME_DURATION_SECONDS);
    setSavingRound(false);
    onPendingPointsChange?.(0);
    setPhase('PLAYING');
    playSoftNote(523.25, 0.12);
  }, [onPendingPointsChange]);

  // Persist completed round once
  useEffect(() => {
    if (phase !== 'ROUND_SUMMARY' || savedRoundRef.current) return;
    savedRoundRef.current = true;
    const roundPoints = scoreRef.current;
    unbankedRef.current = 0;
    setSavingRound(true);
    playBloomChord();

    void saveGameResult(user, invitationId, 'atrapa_girasoles', roundPoints, {
      isFullRound: true,
    })
      .finally(() => {
        setSavingRound(false);
        onPendingPointsChange?.(0);
      })
      .catch((err) => {
        console.error('Error guardando ronda de Atrapa girasoles:', err);
      });
  }, [phase, user, invitationId, onPendingPointsChange]);

  // Native non-passive touch listeners for zero-lag iOS/Android drag tracking
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const arena = arenaRef.current;
    if (!arena) return;

    const updateFromTouch = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      if (e.cancelable) {
        e.preventDefault();
      }
      const rect = arena.getBoundingClientRect();
      const relX = e.touches[0].clientX - rect.left;
      targetPotXRef.current = clampPotX(relX, rect.width);
    };

    arena.addEventListener('touchstart', updateFromTouch, { passive: false });
    arena.addEventListener('touchmove', updateFromTouch, { passive: false });

    return () => {
      arena.removeEventListener('touchstart', updateFromTouch);
      arena.removeEventListener('touchmove', updateFromTouch);
    };
  }, [phase, clampPotX]);

  // 60fps requestAnimationFrame loop driving hardware-accelerated translate3d entities & catcher
  useEffect(() => {
    const entityLayer = entityLayerRef.current;
    if (phase !== 'PLAYING' || !entityLayer) {
      if (entityLayer) entityLayer.replaceChildren();
      return;
    }

    // Build pre-warmed DOM object pools positioned solely via CSS translate3d (zero top/left mutations)
    const sunflowerPool: PooledSunflower[] = [];
    for (let i = 0; i < 16; i += 1) {
      const img = document.createElement('img');
      img.src = SUNFLOWER_ASSET;
      img.alt = '';
      img.draggable = false;
      img.decoding = 'async';
      img.className =
        'absolute left-0 top-0 object-contain pointer-events-none select-none will-change-transform';
      img.style.visibility = 'hidden';
      img.style.transform = 'translate3d(-200px, -200px, 0)';
      entityLayer.appendChild(img);
      sunflowerPool.push({
        active: false,
        xNorm: 0.5,
        y: -40,
        speed: 140,
        size: 40,
        rotation: 0,
        spinSpeed: 0,
        el: img,
      });
    }

    const particlePool: PooledParticle[] = [];
    for (let i = 0; i < 25; i += 1) {
      const dot = document.createElement('span');
      dot.className =
        'absolute left-0 top-0 w-1.5 h-1.5 rounded-full bg-[#F8D666] pointer-events-none select-none will-change-transform';
      dot.style.visibility = 'hidden';
      dot.style.transform = 'translate3d(-200px, -200px, 0)';
      entityLayer.appendChild(dot);
      particlePool.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.42,
        el: dot,
      });
    }

    const popupPool: PooledPopup[] = [];
    for (let i = 0; i < 8; i += 1) {
      const label = document.createElement('span');
      label.textContent = '+1';
      label.className =
        'absolute left-0 top-0 text-sm font-semibold text-[#29252E] pointer-events-none select-none will-change-transform';
      label.style.visibility = 'hidden';
      label.style.transform = 'translate3d(-200px, -200px, 0)';
      entityLayer.appendChild(label);
      popupPool.push({
        active: false,
        x: 0,
        y: 0,
        life: 0,
        maxLife: 0.55,
        el: label,
      });
    }

    applyCatcherTransform(potXRef.current, 0, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    const resetInputs = () => {
      keysRef.current.left = false;
      keysRef.current.right = false;
      activePointerIdRef.current = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', resetInputs);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const startTime = performance.now();
    let lastFrame = startTime;
    let spawnAccum = 0.55;
    let lastWholeSecond = GAME_DURATION_SECONDS;
    let rafId = 0;

    const spawnSunflower = (height: number) => {
      const slot = sunflowerPool.find((s) => !s.active);
      if (!slot) return;
      slot.active = true;
      slot.xNorm = 0.09 + Math.random() * 0.82;
      slot.y = -28;
      slot.speed = height * (0.31 + Math.random() * 0.14);
      slot.size = Math.round(38 + Math.random() * 8);
      slot.rotation = prefersReducedMotion ? 0 : -0.25 + Math.random() * 0.5;
      slot.spinSpeed = prefersReducedMotion ? 0 : -0.8 + Math.random() * 1.6;
      slot.el.style.width = `${slot.size}px`;
      slot.el.style.height = `${slot.size}px`;
      slot.el.style.visibility = 'visible';
    };

    const spawnCatchFeedback = (x: number, y: number) => {
      if (!prefersReducedMotion) {
        let spawnedDots = 0;
        for (let i = 0; i < particlePool.length && spawnedDots < 5; i += 1) {
          const pt = particlePool[i];
          if (pt.active) continue;
          const angle = -Math.PI + (spawnedDots / 4) * Math.PI + (Math.random() - 0.5) * 0.35;
          const speed = 55 + Math.random() * 75;
          pt.active = true;
          pt.x = x;
          pt.y = y;
          pt.vx = Math.cos(angle) * speed;
          pt.vy = Math.sin(angle) * speed - 20;
          pt.life = 0;
          pt.el.style.opacity = '1';
          pt.el.style.visibility = 'visible';
          spawnedDots += 1;
        }
      }

      const pop = popupPool.find((p) => !p.active);
      if (pop) {
        pop.active = true;
        pop.x = x;
        pop.y = y - 14;
        pop.life = 0;
        pop.el.style.opacity = '0.9';
        pop.el.style.visibility = 'visible';
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
      lastFrame = now;

      const elapsedSec = (now - startTime) / 1000;
      const remaining = Math.max(0, Math.ceil(GAME_DURATION_SECONDS - elapsedSec));
      if (remaining !== lastWholeSecond) {
        lastWholeSecond = remaining;
        setTimeLeft(remaining);
      }
      if (elapsedSec >= GAME_DURATION_SECONDS) {
        setPhase('ROUND_SUMMARY');
        return;
      }

      const { width, height } = sizeRef.current;
      const potTopY = height - POT_BOTTOM_OFFSET - POT_HEIGHT;

      // Keyboard & on-screen directional button velocity
      const buttonSpeed = width * 1.25;
      if (keysRef.current.left) {
        targetPotXRef.current = clampPotX(targetPotXRef.current - buttonSpeed * dt, width);
      }
      if (keysRef.current.right) {
        targetPotXRef.current = clampPotX(targetPotXRef.current + buttonSpeed * dt, width);
      }

      // Smooth GPU-composited catcher interpolation via translate3d
      const prevPotX = potXRef.current;
      const followFactor = 1 - Math.exp(-48 * dt);
      const nextPotX = prevPotX + (targetPotXRef.current - prevPotX) * followFactor;
      potXRef.current = nextPotX;
      potVelRef.current = (nextPotX - prevPotX) / dt;
      potBounceRef.current = Math.max(0, potBounceRef.current - dt * 4.5);

      const tilt = prefersReducedMotion
        ? 0
        : Math.max(-0.14, Math.min(0.14, potVelRef.current / 2200));
      applyCatcherTransform(nextPotX, tilt, prefersReducedMotion ? 0 : potBounceRef.current);

      // Spawn falling sunflowers
      spawnAccum += dt;
      if (spawnAccum >= 0.72) {
        spawnAccum = 0;
        spawnSunflower(height);
      }

      // Sunflower movement, collision detection, and translate3d updates
      const catchMinY = potTopY - 8;
      const catchMaxY = potTopY + 26;
      const catchHalfW = POT_WIDTH * 0.52;

      for (let i = 0; i < sunflowerPool.length; i += 1) {
        const f = sunflowerPool[i];
        if (!f.active) continue;

        f.y += f.speed * dt;
        f.rotation += f.spinSpeed * dt;
        const fx = f.xNorm * width;

        const caught =
          f.y >= catchMinY &&
          f.y <= catchMaxY &&
          Math.abs(fx - nextPotX) <= catchHalfW + f.size * 0.18;

        if (caught) {
          f.active = false;
          f.el.style.visibility = 'hidden';
          f.el.style.transform = 'translate3d(-200px, -200px, 0)';
          scoreRef.current += 1;
          unbankedRef.current = scoreRef.current;
          potBounceRef.current = 1;
          setScore(scoreRef.current);
          onPendingPointsChange?.(scoreRef.current);
          playSoftNote(659.25 + (scoreRef.current % 5) * 45, 0.11);
          triggerHaptic(18);
          spawnCatchFeedback(nextPotX, potTopY + 4);
          continue;
        }

        if (f.y > height + 36) {
          f.active = false;
          f.el.style.visibility = 'hidden';
          f.el.style.transform = 'translate3d(-200px, -200px, 0)';
          continue;
        }

        const tx = fx - f.size * 0.5;
        const ty = f.y - f.size * 0.5;
        f.el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${f.rotation.toFixed(3)}rad)`;
      }

      // Update pooled particles via translate3d & opacity
      for (let i = 0; i < particlePool.length; i += 1) {
        const pt = particlePool[i];
        if (!pt.active) continue;
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          pt.active = false;
          pt.el.style.visibility = 'hidden';
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 180 * dt;
        pt.el.style.opacity = (1 - pt.life / pt.maxLife).toFixed(2);
        pt.el.style.transform = `translate3d(${pt.x.toFixed(2)}px, ${pt.y.toFixed(2)}px, 0)`;
      }

      // Update pooled "+1" popups via translate3d & opacity
      for (let i = 0; i < popupPool.length; i += 1) {
        const pop = popupPool[i];
        if (!pop.active) continue;
        pop.life += dt;
        if (pop.life >= pop.maxLife) {
          pop.active = false;
          pop.el.style.visibility = 'hidden';
          continue;
        }
        pop.y -= 34 * dt;
        pop.el.style.opacity = ((1 - pop.life / pop.maxLife) * 0.9).toFixed(2);
        pop.el.style.transform = `translate3d(${(pop.x - 9).toFixed(2)}px, ${pop.y.toFixed(2)}px, 0)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', resetInputs);
      entityLayer.replaceChildren();
    };
  }, [phase, clampPotX, applyCatcherTransform, onPendingPointsChange]);

  const updateTargetFromClientX = (clientX: number) => {
    const arena = arenaRef.current;
    if (!arena) return;
    const rect = arena.getBoundingClientRect();
    targetPotXRef.current = clampPotX(clientX - rect.left, rect.width);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'PLAYING' || e.pointerType === 'touch') return;
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without pointer capture
    }
    updateTargetFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'PLAYING' || e.pointerType === 'touch') return;
    if (e.pointerType === 'mouse' || activePointerIdRef.current === e.pointerId) {
      updateTargetFromClientX(e.clientX);
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current === e.pointerId) {
      activePointerIdRef.current = null;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
    }
  };

  const nudgePot = (deltaPx: number) => {
    const { width } = sizeRef.current;
    targetPotXRef.current = clampPotX(targetPotXRef.current + deltaPx, width);
  };

  const liveGeneralTotal =
    committedTotalPoints +
    (phase === 'PLAYING' || (phase === 'ROUND_SUMMARY' && savingRound) ? score : 0);

  return (
    <div className="max-w-lg mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 sm:mb-3 px-1">
        <div className="min-w-0">
          <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#29252E]">
            Atrapa girasoles
          </h2>
          <p className="text-[11px] sm:text-xs text-[#29252E]/60">Campos de Países Bajos · 30s</p>
        </div>
        <div className="flex items-center gap-3 sm:gap-4 text-right tabular-nums shrink-0">
          {phase === 'PLAYING' && (
            <>
              <div>
                <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#29252E]/50">Ronda</p>
                <p className="text-xs sm:text-sm font-semibold text-[#29252E]">{score}</p>
              </div>
              <div>
                <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#29252E]/50">Tiempo</p>
                <p className="text-xs sm:text-sm font-medium text-[#29252E]/75">{timeLeft}s</p>
              </div>
            </>
          )}
          <div>
            <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#29252E]/50">General</p>
            <p className="text-xs sm:text-sm font-semibold text-[#29252E]">{liveGeneralTotal} pts</p>
          </div>
        </div>
      </div>

      <div
        ref={arenaRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="relative w-full h-[clamp(300px,50dvh,450px)] rounded-3xl overflow-hidden border border-[#29252E]/10 bg-gradient-to-b from-[#B9D9F5] via-[#D8EAFB] to-[#F7F4EF] select-none shadow-sm touch-none overscroll-none cursor-ew-resize"
      >
        <DutchBackdrop />

        {/* Pooled GPU-composited Sunflower Entities, Particles & Popups (strictly translate3d) */}
        <div
          ref={entityLayerRef}
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none overflow-hidden"
        />

        {/* GPU-composited Terracotta Pot Catcher driven strictly via CSS translate3d in rAF */}
        {phase === 'PLAYING' && (
          <div
            ref={potElRef}
            aria-hidden="true"
            className="absolute left-0 bottom-7 w-[82px] h-[54px] pointer-events-none will-change-transform"
          >
            <svg viewBox="0 0 82 54" className="w-full h-full drop-shadow-sm overflow-visible">
              <ellipse cx="41" cy="54" rx="29" ry="4.5" fill="rgba(41, 37, 46, 0.14)" />
              <polygon points="12,15 70,15 62,52 20,52" fill="#B86243" />
              <rect x="10" y="14" width="62" height="3.5" fill="rgba(158, 79, 51, 0.35)" />
              <rect x="5" y="3" width="72" height="12" rx="5" fill="#C97353" />
              <rect x="10" y="5" width="62" height="3" rx="1.5" fill="rgba(255, 248, 236, 0.25)" />
            </svg>
          </div>
        )}

        {/* Title overlay */}
        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#F7F4EF]/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center">
            <img
              src={SUNFLOWER_ASSET}
              alt="Girasol"
              className="w-14 h-14 object-contain mb-3"
            />
            <h3 className="font-editorial text-3xl font-semibold text-[#29252E]">
              Atrapa girasoles
            </h3>
            <p className="mt-2 text-sm text-[#29252E]/75 max-w-xs leading-relaxed">
              Desliza el dedo de izquierda a derecha para mover la maceta con fluidez y sumar puntos a tu marcador general.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-6 px-8 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
            >
              Comenzar
            </button>
          </div>
        )}

        {/* Summary overlay */}
        {phase === 'ROUND_SUMMARY' && (
          <div className="absolute inset-0 bg-[#F7F4EF]/88 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center">
            <img
              src={SUNFLOWER_ASSET}
              alt="Girasol"
              className="w-14 h-14 object-contain mb-3"
            />
            <p className="text-xs uppercase tracking-[0.2em] text-[#29252E]/55">Tiempo cumplido</p>
            <h3 className="font-editorial text-4xl font-semibold text-[#29252E] mt-2 tabular-nums">
              +{score} {score === 1 ? 'punto' : 'puntos'}
            </h3>
            <p className="mt-2 text-sm text-[#29252E]/70 tabular-nums">
              Puntaje general acumulado: <strong className="font-semibold text-[#29252E]">{liveGeneralTotal} pts</strong>
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-6 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition min-h-[48px]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Jugar de nuevo</span>
            </button>
          </div>
        )}
      </div>

      {/* Accessible touch buttons below arena for one-handed tap control */}
      {phase === 'PLAYING' && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button
            type="button"
            onPointerDown={() => {
              keysRef.current.left = true;
              nudgePot(-18);
            }}
            onPointerUp={() => {
              keysRef.current.left = false;
            }}
            onPointerLeave={() => {
              keysRef.current.left = false;
            }}
            onPointerCancel={() => {
              keysRef.current.left = false;
            }}
            className="py-3 rounded-2xl bg-white/75 border border-[#29252E]/10 flex items-center justify-center gap-1.5 text-sm font-medium text-[#29252E] active:bg-[#F8E8A8]/60 min-h-[48px] touch-none select-none"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Izquierda</span>
          </button>
          <button
            type="button"
            onPointerDown={() => {
              keysRef.current.right = true;
              nudgePot(18);
            }}
            onPointerUp={() => {
              keysRef.current.right = false;
            }}
            onPointerLeave={() => {
              keysRef.current.right = false;
            }}
            onPointerCancel={() => {
              keysRef.current.right = false;
            }}
            className="py-3 rounded-2xl bg-white/75 border border-[#29252E]/10 flex items-center justify-center gap-1.5 text-sm font-medium text-[#29252E] active:bg-[#F8E8A8]/60 min-h-[48px] touch-none select-none"
          >
            <span>Derecha</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
