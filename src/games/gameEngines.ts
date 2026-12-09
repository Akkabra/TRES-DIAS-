import type { ActiveGameName } from '../types';

export const ACTIVE_GAMES: readonly ActiveGameName[] = [
  'atrapa_girasoles',
  'riega_jardin',
  'mariposas_viajeras',
  'camino_del_sol',
  'recuerdos_girasol',
];

export const GAME_LABELS: Record<ActiveGameName, { title: string; subtitle: string }> = {
  atrapa_girasoles: {
    title: 'Atrapa girasoles',
    subtitle: 'Campos de Países Bajos · Reflejos',
  },
  riega_jardin: {
    title: 'Riega el jardín',
    subtitle: 'Estrategia · Administra agua y turnos',
  },
  mariposas_viajeras: {
    title: 'Mariposas viajeras',
    subtitle: 'Acción · Muévete y reacciona en el prado',
  },
  camino_del_sol: {
    title: 'El camino del sol',
    subtitle: 'Exploración · Despeja la niebla y guía la luz',
  },
  recuerdos_girasol: {
    title: 'Recuerdos de girasol',
    subtitle: 'Memoria · Encuentra los pares del jardín',
  },
};

export function pickRandomActiveGame(
  exclude?: ActiveGameName,
  rng: () => number = Math.random
): ActiveGameName {
  const pool = exclude ? ACTIVE_GAMES.filter((g) => g !== exclude) : ACTIVE_GAMES;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[idx];
}

// ============================================================================
// 1. RIEGA EL JARDÍN (Administrar agua limitada, goteras +25% y evitar marchitez)
// ============================================================================

export interface RiegaGardenLevelSpec {
  level: number;
  name: string;
  durationSec: number;
  targetSaved: number;
  witherTimeSec: number;
  spawnIntervalSec: number;
  maxActiveSprouts: number;
  waterToSavePct: number; // % of water bar required to save one sunflower
  dropIntervalSec: number;
  dropRefillPct: number; // 25%
}

export const RIEGA_GARDEN_LEVELS: readonly RiegaGardenLevelSpec[] = [
  {
    level: 1,
    name: 'Brote del alba',
    durationSec: 25,
    targetSaved: 6,
    witherTimeSec: 6.5,
    spawnIntervalSec: 1.9,
    maxActiveSprouts: 3,
    waterToSavePct: 16,
    dropIntervalSec: 4.2,
    dropRefillPct: 25,
  },
  {
    level: 2,
    name: 'Sol de mediodía',
    durationSec: 28,
    targetSaved: 9,
    witherTimeSec: 5.2,
    spawnIntervalSec: 1.5,
    maxActiveSprouts: 4,
    waterToSavePct: 18,
    dropIntervalSec: 4.5,
    dropRefillPct: 25,
  },
  {
    level: 3,
    name: 'Tarde de verano',
    durationSec: 30,
    targetSaved: 12,
    witherTimeSec: 4.2,
    spawnIntervalSec: 1.25,
    maxActiveSprouts: 5,
    waterToSavePct: 20,
    dropIntervalSec: 4.8,
    dropRefillPct: 25,
  },
];

export type SproutStatus = 'empty' | 'thirsty' | 'saved' | 'withered';

export interface GardenSproutSlot {
  id: number;
  status: SproutStatus;
  hydrationPct: number; // 0..100 needed to bloom
  witherElapsedSec: number;
  witherLimitSec: number;
  cooldownSec: number; // brief display after saved/withered before returning to empty
}

export function clampWaterLevel(waterPct: number): number {
  return Math.max(0, Math.min(100, waterPct));
}

export function collectWaterDrop(waterPct: number, refillPct = 25): number {
  return clampWaterLevel(waterPct + refillPct);
}

export function pourWaterOnSprout(
  slot: GardenSproutSlot,
  waterPct: number,
  pourFraction: number, // e.g. 0..1 of needed hydration added this tick
  waterCostPct: number
): { slot: GardenSproutSlot; waterPct: number; newlySaved: boolean } {
  if (slot.status !== 'thirsty' || waterPct <= 0.1 || pourFraction <= 0) {
    return { slot, waterPct, newlySaved: false };
  }

  const maxAffordableFraction = waterPct / Math.max(1, waterCostPct);
  const actualFraction = Math.min(
    pourFraction,
    (100 - slot.hydrationPct) / 100,
    maxAffordableFraction
  );
  if (actualFraction <= 0) {
    return { slot, waterPct, newlySaved: false };
  }

  const nextHydration = Math.min(100, slot.hydrationPct + actualFraction * 100);
  const nextWater = clampWaterLevel(waterPct - actualFraction * waterCostPct);
  const savedNow = nextHydration >= 99.5;

  return {
    slot: {
      ...slot,
      hydrationPct: savedNow ? 100 : nextHydration,
      status: savedNow ? 'saved' : 'thirsty',
      cooldownSec: savedNow ? 0.7 : 0,
    },
    waterPct: nextWater,
    newlySaved: savedNow,
  };
}

export function tickSproutTimer(
  slot: GardenSproutSlot,
  dtSec: number
): { slot: GardenSproutSlot; newlyWithered: boolean } {
  if (slot.status === 'thirsty') {
    const nextElapsed = slot.witherElapsedSec + dtSec;
    if (nextElapsed >= slot.witherLimitSec) {
      return {
        slot: {
          ...slot,
          status: 'withered',
          witherElapsedSec: slot.witherLimitSec,
          cooldownSec: 0.85,
        },
        newlyWithered: true,
      };
    }
    return {
      slot: { ...slot, witherElapsedSec: nextElapsed },
      newlyWithered: false,
    };
  }

  if (slot.status === 'saved' || slot.status === 'withered') {
    const nextCd = slot.cooldownSec - dtSec;
    if (nextCd <= 0) {
      return {
        slot: {
          ...slot,
          status: 'empty',
          hydrationPct: 0,
          witherElapsedSec: 0,
          cooldownSec: 0,
        },
        newlyWithered: false,
      };
    }
    return {
      slot: { ...slot, cooldownSec: nextCd },
      newlyWithered: false,
    };
  }

  return { slot, newlyWithered: false };
}

export function evaluateRiegaLevelOutcome(
  savedCount: number,
  targetSaved: number
): { passed: boolean; bonusPoints: number } {
  const passed = savedCount >= targetSaved;
  const bonusPoints = passed ? 4 + Math.max(0, savedCount - targetSaved) : 0;
  return { passed, bonusPoints };
}

// ============================================================================
// 2. EL CAMINO DEL SOL (Explorar y resolver · Sol con gafas semi cuadradas azules)
// ============================================================================

export type Direction = 'up' | 'down' | 'left' | 'right';
export type CaminoTile =
  | 'empty'
  | 'hedge'
  | 'mirror_slash' // '/'
  | 'mirror_backslash' // '\'
  | 'crystal'
  | 'bud';

export interface CaminoLevelSpec {
  level: number;
  name: string;
  size: number;
  start: { row: number; col: number; facing: Direction };
  grid: readonly string[]; // '#' hedge, '.' empty, '/' mirror_slash, '\' mirror_backslash, '*' crystal, 'B' bud
}

export const CAMINO_LEVELS: readonly CaminoLevelSpec[] = [
  {
    level: 1,
    name: 'Primer rayo',
    size: 5,
    start: { row: 4, col: 0, facing: 'up' },
    grid: [
      '..#..',
      './..B',
      '..#..',
      '.*...',
      '.....',
    ],
  },
  {
    level: 2,
    name: 'Niebla del valle',
    size: 5,
    start: { row: 4, col: 1, facing: 'up' },
    grid: [
      '.\\..B',
      '.B.#.',
      '*....',
      '...#*',
      '.....',
    ],
  },
  {
    level: 3,
    name: 'Espejos dormidos',
    size: 5,
    start: { row: 4, col: 0, facing: 'up' },
    grid: [
      '\\.B./',
      '.###.',
      '*...*',
      '.#.#.',
      '....B',
    ],
  },
  {
    level: 4,
    name: 'Jardín oculto',
    size: 5,
    start: { row: 2, col: 0, facing: 'right' },
    grid: [
      '...B/',
      '*#..*',
      '../..',
      '.#B#.',
      '../.\\',
    ],
  },
];

export interface CaminoState {
  levelIndex: number;
  size: number;
  tiles: CaminoTile[][];
  revealed: boolean[][];
  collectedCrystals: string[];
  sunPos: { row: number; col: number };
  facing: Direction;
  litCells: string[];
  litBuds: number;
  totalBuds: number;
  moves: number;
  status: 'playing' | 'solved';
}

function charToTile(ch: string): CaminoTile {
  if (ch === '#') return 'hedge';
  if (ch === '/') return 'mirror_slash';
  if (ch === '\\') return 'mirror_backslash';
  if (ch === '*') return 'crystal';
  if (ch === 'B') return 'bud';
  return 'empty';
}

export function reflectDirection(dir: Direction, mirror: 'mirror_slash' | 'mirror_backslash'): Direction {
  if (mirror === 'mirror_slash') {
    if (dir === 'right') return 'up';
    if (dir === 'up') return 'right';
    if (dir === 'left') return 'down';
    return 'left';
  }
  // mirror_backslash '\'
  if (dir === 'right') return 'down';
  if (dir === 'down') return 'right';
  if (dir === 'left') return 'up';
  return 'left';
}

export function traceSunbeam(
  tiles: CaminoTile[][],
  start: { row: number; col: number },
  facing: Direction
): { litCells: string[]; litBudsCount: number } {
  const size = tiles.length;
  const deltas: Record<Direction, [number, number]> = {
    up: [-1, 0],
    down: [1, 0],
    left: [0, -1],
    right: [0, 1],
  };

  let r = start.row;
  let c = start.col;
  let dir = facing;
  const visitedStates = new Set<string>();
  const litSet = new Set<string>();
  const litBudSet = new Set<string>();

  for (let step = 0; step < size * size * 4; step += 1) {
    const [dr, dc] = deltas[dir];
    r += dr;
    c += dc;
    if (r < 0 || r >= size || c < 0 || c >= size) break;

    const tile = tiles[r][c];
    if (tile === 'hedge') break;

    const stateKey = `${r},${c},${dir}`;
    if (visitedStates.has(stateKey)) break;
    visitedStates.add(stateKey);

    const cellKey = `${r},${c}`;
    litSet.add(cellKey);
    if (tile === 'bud') {
      litBudSet.add(cellKey);
    }

    if (tile === 'mirror_slash' || tile === 'mirror_backslash') {
      dir = reflectDirection(dir, tile);
    }
  }

  return {
    litCells: Array.from(litSet),
    litBudsCount: litBudSet.size,
  };
}

function revealAround(revealed: boolean[][], row: number, col: number): boolean[][] {
  const size = revealed.length;
  const next = revealed.map((r) => [...r]);
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        next[nr][nc] = true;
      }
    }
  }
  return next;
}

export function createCaminoLevelState(levelIndex: number): CaminoState {
  const spec = CAMINO_LEVELS[Math.max(0, Math.min(CAMINO_LEVELS.length - 1, levelIndex))];
  const tiles = spec.grid.map((rowStr) => Array.from(rowStr).map(charToTile));
  let totalBuds = 0;
  for (let r = 0; r < spec.size; r += 1) {
    for (let c = 0; c < spec.size; c += 1) {
      if (tiles[r][c] === 'bud') totalBuds += 1;
    }
  }

  const initialRevealed = revealAround(
    Array.from({ length: spec.size }, () => Array(spec.size).fill(false)),
    spec.start.row,
    spec.start.col
  );

  const beam = traceSunbeam(tiles, spec.start, spec.start.facing);

  return {
    levelIndex: spec.level - 1,
    size: spec.size,
    tiles,
    revealed: initialRevealed,
    collectedCrystals: [],
    sunPos: { row: spec.start.row, col: spec.start.col },
    facing: spec.start.facing,
    litCells: beam.litCells,
    litBuds: beam.litBudsCount,
    totalBuds,
    moves: 0,
    status: beam.litBudsCount >= totalBuds ? 'solved' : 'playing',
  };
}

export function stepCaminoSun(state: CaminoState, dir: Direction): CaminoState {
  if (state.status === 'solved') return state;
  const deltas: Record<Direction, [number, number]> = {
    up: [-1, 0],
    down: [1, 0],
    left: [0, -1],
    right: [0, 1],
  };

  const [dr, dc] = deltas[dir];
  const nr = state.sunPos.row + dr;
  const nc = state.sunPos.col + dc;

  let nextPos = state.sunPos;
  let nextTiles = state.tiles;
  let nextCrystals = state.collectedCrystals;
  let nextMoves = state.moves;

  if (nr >= 0 && nr < state.size && nc >= 0 && nc < state.size) {
    const destTile = state.tiles[nr][nc];
    if (destTile === 'empty' || destTile === 'crystal') {
      nextPos = { row: nr, col: nc };
      nextMoves += 1;
      if (destTile === 'crystal') {
        const key = `${nr},${nc}`;
        if (!nextCrystals.includes(key)) {
          nextCrystals = [...nextCrystals, key];
        }
        nextTiles = state.tiles.map((rowArr, rIdx) =>
          rIdx === nr
            ? rowArr.map((t, cIdx) => (cIdx === nc ? 'empty' : t))
            : rowArr
        );
      }
    }
  }

  const nextRevealed = revealAround(state.revealed, nextPos.row, nextPos.col);
  const beam = traceSunbeam(nextTiles, nextPos, dir);
  const solved = beam.litBudsCount >= state.totalBuds;

  return {
    ...state,
    tiles: nextTiles,
    revealed: nextRevealed,
    collectedCrystals: nextCrystals,
    sunPos: nextPos,
    facing: dir,
    litCells: beam.litCells,
    litBuds: beam.litBudsCount,
    moves: nextMoves,
    status: solved ? 'solved' : 'playing',
  };
}

export function rotateCaminoFacing(state: CaminoState): CaminoState {
  if (state.status === 'solved') return state;
  const order: Direction[] = ['up', 'right', 'down', 'left'];
  const nextFacing = order[(order.indexOf(state.facing) + 1) % order.length];
  const beam = traceSunbeam(state.tiles, state.sunPos, nextFacing);
  return {
    ...state,
    facing: nextFacing,
    litCells: beam.litCells,
    litBuds: beam.litBudsCount,
    status: beam.litBudsCount >= state.totalBuds ? 'solved' : 'playing',
  };
}

export function toggleCaminoMirror(state: CaminoState, row: number, col: number): CaminoState {
  if (state.status === 'solved') return state;
  if (!state.revealed[row]?.[col]) return state;
  const current = state.tiles[row]?.[col];
  if (current !== 'mirror_slash' && current !== 'mirror_backslash') return state;

  const toggled: CaminoTile = current === 'mirror_slash' ? 'mirror_backslash' : 'mirror_slash';
  const nextTiles = state.tiles.map((rowArr, rIdx) =>
    rIdx === row ? rowArr.map((t, cIdx) => (cIdx === col ? toggled : t)) : rowArr
  );

  const beam = traceSunbeam(nextTiles, state.sunPos, state.facing);
  return {
    ...state,
    tiles: nextTiles,
    moves: state.moves + 1,
    litCells: beam.litCells,
    litBuds: beam.litBudsCount,
    status: beam.litBudsCount >= state.totalBuds ? 'solved' : 'playing',
  };
}

// ============================================================================
// 3. RECUERDOS DE GIRASOL (Memoria afectiva)
// ============================================================================

export type MemoryMotifId =
  | 'girasol'
  | 'sol_gafas'
  | 'mariposa'
  | 'regadera'
  | 'carta'
  | 'molino';

export interface MemoryCard {
  uid: number;
  motif: MemoryMotifId;
  matched: boolean;
}

export const MEMORY_LEVELS = [
  { level: 1, name: 'Primeros trazos', pairs: 3, cols: 3 },
  { level: 2, name: 'Tarde dorada', pairs: 4, cols: 4 },
  { level: 3, name: 'Álbum completo', pairs: 6, cols: 4 },
] as const;

const ALL_MOTIFS: readonly MemoryMotifId[] = [
  'girasol',
  'sol_gafas',
  'mariposa',
  'regadera',
  'carta',
  'molino',
];

export function createMemoryDeck(pairsCount: number, rng: () => number = Math.random): MemoryCard[] {
  const chosen = ALL_MOTIFS.slice(0, Math.min(ALL_MOTIFS.length, Math.max(2, pairsCount)));
  const doubled = [...chosen, ...chosen];
  for (let i = doubled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = doubled[i];
    doubled[i] = doubled[j];
    doubled[j] = tmp;
  }
  return doubled.map((motif, idx) => ({
    uid: idx,
    motif,
    matched: false,
  }));
}

// ============================================================================
// 4. MARIPOSAS VIAJERAS (Moverse y reaccionar · Pure Collision & Combo Helpers)
// ============================================================================

export type ButterflySpecies = 'common' | 'swift' | 'golden' | 'nectar';

export type ButterflyFlightPattern =
  | 'glide_wave'
  | 'figure_eight'
  | 'spiral_orbit'
  | 'flutter_dash'
  | 'petal_drift';

export interface ButterflyFlightInput {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  phaseOffset: number;
  pattern: ButterflyFlightPattern;
  dt: number;
}

export interface ButterflyFlightStep {
  x: number;
  y: number;
  headingVx: number;
  headingVy: number;
  age: number;
}

/**
 * Pure 60fps trajectory integrator supporting 5 distinct graceful flight patterns
 * driven by the requestAnimationFrame delta-time loop.
 */
export function stepButterflyFlight(input: ButterflyFlightInput): ButterflyFlightStep {
  const { pattern, dt, phaseOffset } = input;
  const nextAge = input.age + dt;
  const t = nextAge + phaseOffset;

  let dx = input.vx;
  let dy = input.vy;

  switch (pattern) {
    case 'figure_eight': {
      // Lemniscate ribbon superimposed onto steady forward drift
      dx = input.vx * 0.85 + Math.cos(t * 2.1) * 34;
      dy = input.vy * 0.5 + Math.sin(t * 4.2) * 46;
      break;
    }
    case 'spiral_orbit': {
      // Gentle looping spiral orbit while drifting across the meadow
      const radiusVel = 44;
      dx = input.vx * 0.72 + Math.cos(t * 2.9) * radiusVel;
      dy = input.vy * 0.45 + Math.sin(t * 2.9) * radiusVel;
      break;
    }
    case 'flutter_dash': {
      // Rhythmic hover-then-glide cadence like a butterfly resting mid-air
      const cycle = (t * 1.15) % 1;
      const surge = cycle < 0.35 ? 0.28 : 1.48;
      dx = input.vx * surge;
      dy = input.vy * surge + Math.sin(t * 5.2) * 24;
      break;
    }
    case 'petal_drift': {
      // Soft diagonal breeze sway
      dx = input.vx * 0.92 + Math.sin(t * 1.6) * 20;
      dy = input.vy * 0.85 + Math.cos(t * 2.3) * 30;
      break;
    }
    case 'glide_wave':
    default: {
      dx = input.vx;
      dy = input.vy + Math.sin(t * 2.8) * 30;
      break;
    }
  }

  return {
    x: input.x + dx * dt,
    y: input.y + dy * dt,
    headingVx: dx,
    headingVy: dy,
    age: nextAge,
  };
}

export function checkCircleCollision(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const dx = ax - bx;
  const dy = ay - by;
  const distSq = dx * dx + dy * dy;
  const radSum = ar + br;
  return distSq <= radSum * radSum;
}

export function computeButterflyComboMultiplier(combo: number): number {
  if (combo >= 10) return 3;
  if (combo >= 5) return 2;
  return 1;
}

export function computeButterflyCatchPoints(combo: number, isGolden: boolean): number {
  const base = isGolden ? 4 : 2;
  const multiplier = combo >= 5 ? 2 : 1;
  return base * multiplier;
}

export function computeSpeciesCatchPoints(combo: number, species: ButterflySpecies): number {
  const baseMap: Record<ButterflySpecies, number> = {
    common: 2,
    swift: 3,
    golden: 5,
    nectar: 3,
  };
  return baseMap[species] * computeButterflyComboMultiplier(combo);
}

export function computeMagnetPullVelocity(
  px: number,
  py: number,
  bx: number,
  by: number,
  radius: number,
  maxPullSpeed: number
): { vx: number; vy: number } {
  const dx = px - bx;
  const dy = py - by;
  const dist = Math.hypot(dx, dy);
  if (dist <= 0.001 || dist > radius) {
    return { vx: 0, vy: 0 };
  }
  const strength = 1 - dist / radius;
  const speed = maxPullSpeed * (0.35 + 0.65 * strength);
  return {
    vx: (dx / dist) * speed,
    vy: (dy / dist) * speed,
  };
}

export function checkPerfectDashDodge(
  px: number,
  py: number,
  pr: number,
  hx: number,
  hy: number,
  hr: number,
  isDashing: boolean
): boolean {
  if (!isDashing) return false;
  return checkCircleCollision(px, py, pr + 6, hx, hy, hr);
}

export function resolveHazardCollision(
  lives: number,
  hasShield: boolean
): { lives: number; absorbedByShield: boolean } {
  if (hasShield) {
    return { lives, absorbedByShield: true };
  }
  return {
    lives: Math.max(0, lives - 1),
    absorbedByShield: false,
  };
}

