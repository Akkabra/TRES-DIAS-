import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVE_GAMES,
  CAMINO_LEVELS,
  checkCircleCollision,
  checkPerfectDashDodge,
  collectWaterDrop,
  computeButterflyCatchPoints,
  computeButterflyComboMultiplier,
  computeMagnetPullVelocity,
  computeSpeciesCatchPoints,
  createCaminoLevelState,
  createMemoryDeck,
  evaluateRiegaLevelOutcome,
  MEMORY_LEVELS,
  pickRandomActiveGame,
  pourWaterOnSprout,
  reflectDirection,
  resolveHazardCollision,
  RIEGA_GARDEN_LEVELS,
  rotateCaminoFacing,
  stepButterflyFlight,
  stepCaminoSun,
  tickSproutTimer,
  toggleCaminoMirror,
  traceSunbeam,
  type ButterflyFlightPattern,
  type CaminoState,
  type CaminoTile,
  type GardenSproutSlot,
} from '../gameEngines.ts';

describe('Random 5-game selector', () => {
  it('picks every active game across rng range and never repeats excluded game', () => {
    assert.equal(ACTIVE_GAMES.length, 5);

    const picked = new Set(
      [0.01, 0.25, 0.45, 0.65, 0.88].map((val) => pickRandomActiveGame(undefined, () => val))
    );
    assert.equal(picked.size, 5);

    for (const current of ACTIVE_GAMES) {
      for (const r of [0, 0.2, 0.5, 0.8, 0.99]) {
        const next = pickRandomActiveGame(current, () => r);
        assert.notEqual(next, current);
        assert.ok(ACTIVE_GAMES.includes(next));
      }
    }
  });
});

describe('Riega el jardín timed sprout & water-bar engine', () => {
  it('has 3 progressive levels with increasing difficulty', () => {
    assert.equal(RIEGA_GARDEN_LEVELS.length, 3);
    assert.ok(RIEGA_GARDEN_LEVELS[1].targetSaved > RIEGA_GARDEN_LEVELS[0].targetSaved);
    assert.ok(RIEGA_GARDEN_LEVELS[2].targetSaved > RIEGA_GARDEN_LEVELS[1].targetSaved);
    assert.ok(RIEGA_GARDEN_LEVELS[2].witherTimeSec < RIEGA_GARDEN_LEVELS[0].witherTimeSec);
  });

  it('refills 25% water per clicked drop without exceeding 100%', () => {
    assert.equal(collectWaterDrop(40, 25), 65);
    assert.equal(collectWaterDrop(90, 25), 100);
  });

  it('saves a sprout when watered sufficiently and drains water bar proportionally', () => {
    const slot: GardenSproutSlot = {
      id: 0,
      status: 'thirsty',
      hydrationPct: 0,
      witherElapsedSec: 1,
      witherLimitSec: 6.5,
      cooldownSec: 0,
    };
    const half = pourWaterOnSprout(slot, 100, 0.5, 16);
    assert.equal(half.newlySaved, false);
    assert.equal(half.slot.hydrationPct, 50);
    assert.equal(half.waterPct, 92);

    const full = pourWaterOnSprout(half.slot, half.waterPct, 0.5, 16);
    assert.equal(full.newlySaved, true);
    assert.equal(full.slot.status, 'saved');
    assert.equal(full.waterPct, 84);
  });

  it('withers unwatered sprouts when timer expires and evaluates pass/fail outcome', () => {
    let slot: GardenSproutSlot = {
      id: 1,
      status: 'thirsty',
      hydrationPct: 20,
      witherElapsedSec: 4.0,
      witherLimitSec: 4.2,
      cooldownSec: 0,
    };
    const ticked = tickSproutTimer(slot, 0.3);
    assert.equal(ticked.newlyWithered, true);
    assert.equal(ticked.slot.status, 'withered');

    assert.equal(evaluateRiegaLevelOutcome(5, 6).passed, false);
    assert.equal(evaluateRiegaLevelOutcome(6, 6).passed, true);
    assert.ok(evaluateRiegaLevelOutcome(8, 6).bonusPoints >= 6);
  });
});

describe('Mariposas viajeras collision & combo scoring', () => {
  it('checks circle collision accurately', () => {
    assert.equal(checkCircleCollision(100, 100, 19, 125, 100, 15), true);
    assert.equal(checkCircleCollision(100, 100, 19, 140, 100, 15), false);
  });

  it('awards golden bonus and 2x streak multiplier from combo >= 5', () => {
    assert.equal(computeButterflyCatchPoints(1, false), 2);
    assert.equal(computeButterflyCatchPoints(4, true), 4);
    assert.equal(computeButterflyCatchPoints(5, false), 4);
    assert.equal(computeButterflyCatchPoints(7, true), 8);
  });

  it('supports 3x combo tier, 4 butterfly species, magnet pull, dash dodge, and petal shield', () => {
    assert.equal(computeButterflyComboMultiplier(3), 1);
    assert.equal(computeButterflyComboMultiplier(6), 2);
    assert.equal(computeButterflyComboMultiplier(10), 3);

    assert.equal(computeSpeciesCatchPoints(1, 'common'), 2);
    assert.equal(computeSpeciesCatchPoints(1, 'swift'), 3);
    assert.equal(computeSpeciesCatchPoints(5, 'golden'), 10);
    assert.equal(computeSpeciesCatchPoints(10, 'nectar'), 9);

    const insidePull = computeMagnetPullVelocity(100, 100, 160, 100, 150, 200);
    assert.ok(insidePull.vx < 0);
    assert.equal(insidePull.vy, 0);

    const outsidePull = computeMagnetPullVelocity(100, 100, 320, 100, 150, 200);
    assert.equal(outsidePull.vx, 0);
    assert.equal(outsidePull.vy, 0);

    assert.equal(checkPerfectDashDodge(100, 100, 19, 134, 100, 13, true), true);
    assert.equal(checkPerfectDashDodge(100, 100, 19, 134, 100, 13, false), false);

    assert.deepEqual(resolveHazardCollision(3, true), { lives: 3, absorbedByShield: true });
    assert.deepEqual(resolveHazardCollision(3, false), { lives: 2, absorbedByShield: false });
  });

  it('integrates all 5 butterfly flight patterns cleanly for requestAnimationFrame loop', () => {
    const patterns: ButterflyFlightPattern[] = [
      'glide_wave',
      'figure_eight',
      'spiral_orbit',
      'flutter_dash',
      'petal_drift',
    ];
    for (const pattern of patterns) {
      const next = stepButterflyFlight({
        x: 100,
        y: 120,
        vx: 80,
        vy: 15,
        age: 0.4,
        phaseOffset: 0.5,
        pattern,
        dt: 0.016,
      });
      assert.ok(Math.abs(next.age - 0.416) < 1e-9);
      assert.ok(Number.isFinite(next.x) && next.x > 100);
      assert.ok(Number.isFinite(next.y));
    }

    const hoverStep = stepButterflyFlight({
      x: 50,
      y: 80,
      vx: 100,
      vy: 0,
      age: 0,
      phaseOffset: 0.1,
      pattern: 'flutter_dash',
      dt: 0.016,
    });
    const surgeStep = stepButterflyFlight({
      x: 50,
      y: 80,
      vx: 100,
      vy: 0,
      age: 0.5,
      phaseOffset: 0.1,
      pattern: 'flutter_dash',
      dt: 0.016,
    });
    assert.ok(surgeStep.headingVx > hoverStep.headingVx);
  });
});

describe('El camino del sol fog, reflection & all 4 levels', () => {
  it('reflects light beams properly across both mirror types and stops at hedges', () => {
    assert.equal(reflectDirection('up', 'mirror_slash'), 'right');
    assert.equal(reflectDirection('right', 'mirror_slash'), 'up');
    assert.equal(reflectDirection('down', 'mirror_slash'), 'left');
    assert.equal(reflectDirection('left', 'mirror_slash'), 'down');

    assert.equal(reflectDirection('up', 'mirror_backslash'), 'left');
    assert.equal(reflectDirection('left', 'mirror_backslash'), 'up');
    assert.equal(reflectDirection('down', 'mirror_backslash'), 'right');
    assert.equal(reflectDirection('right', 'mirror_backslash'), 'down');

    const grid: CaminoTile[][] = [
      ['empty', 'hedge', 'bud'],
      ['empty', 'empty', 'empty'],
      ['empty', 'empty', 'empty'],
    ];
    const blocked = traceSunbeam(grid, { row: 0, col: 0 }, 'right');
    assert.equal(blocked.litBudsCount, 0);
  });

  it('solves Level 1 (Primer rayo) and collects crystal', () => {
    let s: CaminoState = createCaminoLevelState(0);
    assert.equal(s.totalBuds, 1);
    s = stepCaminoSun(s, 'up'); // (3,0)
    s = stepCaminoSun(s, 'right'); // (3,1) crystal
    assert.equal(s.collectedCrystals.length, 1);
    s = stepCaminoSun(s, 'up'); // (2,1) facing up -> hits (1,1) '/' -> lights (1,4) B
    assert.equal(s.status, 'solved');
    assert.equal(s.litBuds, 1);
  });

  it('solves Level 2 (Niebla del valle)', () => {
    let s: CaminoState = createCaminoLevelState(1);
    assert.equal(s.totalBuds, 2);
    s = stepCaminoSun(s, 'left'); // (4,0)
    s = stepCaminoSun(s, 'up'); // (3,0)
    s = stepCaminoSun(s, 'up'); // (2,0) crystal
    s = stepCaminoSun(s, 'up'); // (1,0) reveals (0,1) mirror '\'
    s = toggleCaminoMirror(s, 0, 1); // becomes '/'
    s = stepCaminoSun(s, 'down'); // (2,0)
    s = stepCaminoSun(s, 'right'); // (2,1) facing right
    // Rotate from right -> down -> left -> up
    s = rotateCaminoFacing(s);
    s = rotateCaminoFacing(s);
    s = rotateCaminoFacing(s);
    assert.equal(s.facing, 'up');
    assert.equal(s.status, 'solved');
    assert.equal(s.litBuds, 2);
  });

  it('solves Level 3 (Espejos dormidos)', () => {
    let s: CaminoState = createCaminoLevelState(2);
    assert.equal(s.totalBuds, 2);
    s = stepCaminoSun(s, 'up'); // (3,0)
    s = stepCaminoSun(s, 'up'); // (2,0) crystal
    s = stepCaminoSun(s, 'right'); // (2,1)
    s = stepCaminoSun(s, 'right'); // (2,2)
    s = stepCaminoSun(s, 'right'); // (2,3)
    s = stepCaminoSun(s, 'right'); // (2,4) crystal
    s = stepCaminoSun(s, 'up'); // (1,4) reveals (0,4) '/'
    s = toggleCaminoMirror(s, 0, 4); // becomes '\'
    s = stepCaminoSun(s, 'down'); // (2,4)
    s = stepCaminoSun(s, 'left'); // (2,3)
    s = stepCaminoSun(s, 'left'); // (2,2)
    s = stepCaminoSun(s, 'left'); // (2,1)
    s = stepCaminoSun(s, 'left'); // (2,0)
    s = stepCaminoSun(s, 'up'); // (1,0) reveals (0,0) '\', facing up
    s = toggleCaminoMirror(s, 0, 0); // becomes '/'
    assert.equal(s.status, 'solved');
    assert.equal(s.litBuds, 2);
  });

  it('solves Level 4 (Jardín oculto)', () => {
    let s: CaminoState = createCaminoLevelState(3);
    assert.equal(CAMINO_LEVELS.length, 4);
    assert.equal(s.totalBuds, 2);
    // Start (2,0). Reveal & toggle (0,4) -> '\' and (4,4) -> '/'
    s = stepCaminoSun(s, 'up'); // (1,0) crystal
    s = stepCaminoSun(s, 'up'); // (0,0)
    s = stepCaminoSun(s, 'right'); // (0,1)
    s = stepCaminoSun(s, 'right'); // (0,2)
    s = stepCaminoSun(s, 'down'); // (1,2)
    s = stepCaminoSun(s, 'right'); // (1,3)
    s = stepCaminoSun(s, 'right'); // (1,4) crystal, reveals (0,4)
    s = toggleCaminoMirror(s, 0, 4); // '/' -> '\'
    s = stepCaminoSun(s, 'down'); // (2,4)
    s = stepCaminoSun(s, 'down'); // (3,4) reveals (4,4)
    s = toggleCaminoMirror(s, 4, 4); // '\' -> '/'
    // Return to (1,0) then down to (4,1) to toggle (4,2)
    s = stepCaminoSun(s, 'up'); // (2,4)
    s = stepCaminoSun(s, 'up'); // (1,4)
    s = stepCaminoSun(s, 'left'); // (1,3)
    s = stepCaminoSun(s, 'left'); // (1,2)
    s = stepCaminoSun(s, 'up'); // (0,2)
    s = stepCaminoSun(s, 'left'); // (0,1)
    s = stepCaminoSun(s, 'left'); // (0,0)
    s = stepCaminoSun(s, 'down'); // (1,0)
    s = stepCaminoSun(s, 'down'); // (2,0)
    s = stepCaminoSun(s, 'down'); // (3,0)
    s = stepCaminoSun(s, 'down'); // (4,0)
    s = stepCaminoSun(s, 'right'); // (4,1) reveals (4,2)
    s = toggleCaminoMirror(s, 4, 2); // '/' -> '\'
    // Walk up to (0,0) facing right
    s = stepCaminoSun(s, 'left'); // (4,0)
    s = stepCaminoSun(s, 'up'); // (3,0)
    s = stepCaminoSun(s, 'up'); // (2,0)
    s = stepCaminoSun(s, 'up'); // (1,0)
    s = stepCaminoSun(s, 'up'); // (0,0) facing up
    s = rotateCaminoFacing(s); // facing right!
    assert.equal(s.facing, 'right');
    assert.equal(s.status, 'solved');
    assert.equal(s.litBuds, 2);
  });
});

describe('Recuerdos de girasol memory deck', () => {
  it('generates exact pairs for every level', () => {
    for (const lvl of MEMORY_LEVELS) {
      const deck = createMemoryDeck(lvl.pairs, () => 0.42);
      assert.equal(deck.length, lvl.pairs * 2);
      const counts = new Map<string, number>();
      for (const card of deck) {
        counts.set(card.motif, (counts.get(card.motif) ?? 0) + 1);
      }
      assert.equal(counts.size, lvl.pairs);
      for (const count of counts.values()) {
        assert.equal(count, 2);
      }
    }
  });
});
