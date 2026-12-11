import { describe, expect, it } from 'vitest';
import { STEP } from '../../../src/engine/constants.js';
import {
  FIGHT_BAR_CENTER_X,
  FIGHT_BAR_HALF_WIDTH,
  FIGHT_BAR_MISS_SENTINEL_X,
  FIGHT_BAR_SPEED_PX_PER_SEC,
  FIGHT_RETICLE_STAGGER_PX,
  createFightBarRuntime,
  getActiveReticleX,
  stepFightBar,
} from '../../../src/combat/index.js';
import { makeInputSnapshot, makeRng, makeSave } from './helpers.js';

describe('fightBar', () => {
  it('configures 1, 2, and 3 bars based on equipped weapon (Whiffle Bat, Neon Spray, Boombox Deck)', () => {
    const bat = createFightBarRuntime(makeSave({ weaponId: 'WEAPON_WHIFFLE_BAT' }), 0);
    const spray = createFightBarRuntime(makeSave({ weaponId: 'WEAPON_NEON_SPRAY' }), 2);
    const deck = createFightBarRuntime(makeSave({ weaponId: 'WEAPON_BOOMBOX_DECK' }), 4);

    expect(bat.state.barCount).toBe(1);
    expect(bat.state.centerX).toBe(FIGHT_BAR_CENTER_X);
    expect(bat.state.halfWidth).toBe(FIGHT_BAR_HALF_WIDTH);
    expect(bat.state.speedPxPerSec).toBe(FIGHT_BAR_SPEED_PX_PER_SEC);
    expect(spray.state.barCount).toBe(2);
    expect(deck.state.barCount).toBe(3);
  });

  it('scores golden CRIT (|d| <= 12 -> 2.2x) on 1-bar weapon with deterministic SeededRNG variance', () => {
    const save = makeSave({ weaponId: 'WEAPON_WHIFFLE_BAT', lv: 1 });
    const runtimeA = createFightBarRuntime(save, 0);
    const runtimeB = createFightBarRuntime(save, 0);

    // Position cursor near center before pressing CONFIRM
    runtimeA.state.cursorX = FIGHT_BAR_CENTER_X - FIGHT_BAR_SPEED_PX_PER_SEC * STEP;
    runtimeB.state.cursorX = runtimeA.state.cursorX;

    const resA = stepFightBar(
      runtimeA,
      STEP,
      makeInputSnapshot({ justPressed: ['CONFIRM'] }),
      makeRng(42),
    );
    const resB = stepFightBar(
      runtimeB,
      STEP,
      makeInputSnapshot({ justPressed: ['CONFIRM'] }),
      makeRng(42),
    );

    expect(resA.resolved).toBe(true);
    expect(resA.isCrit).toBe(true);
    expect(resA.missed).toBe(false);
    expect(resA.sfxEvents).toContain('SFX_CRIT');
    expect(resA.totalDamage).toBeGreaterThanOrEqual(30);
    expect(resA.totalDamage).toBe(resB.totalDamage);
    expect(runtimeA.state.hits).toHaveLength(1);
    expect(runtimeA.state.hits[0]).toBeCloseTo(FIGHT_BAR_CENTER_X, 6);
  });

  it('awards 1.8x all-crit multiplier on multi-bar weapon when all bars hit within 12 px of center', () => {
    const save = makeSave({ weaponId: 'WEAPON_BOOMBOX_DECK', lv: 1 });
    const runtimeCrit = createFightBarRuntime(save, 5);
    const runtimeNormal = createFightBarRuntime(save, 5);

    // Hit all 3 bars right on center
    for (let i = 0; i < 3; i += 1) {
      const neededCursor = FIGHT_BAR_CENTER_X + i * 64 - FIGHT_BAR_SPEED_PX_PER_SEC * STEP;
      runtimeCrit.state.cursorX = neededCursor;
      stepFightBar(runtimeCrit, STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), makeRng(77));
    }

    // Hit 2 bars on center, 1 bar slightly outside 12px crit window (e.g. 24px off)
    for (let i = 0; i < 3; i += 1) {
      const offset = i === 2 ? 24 : 0;
      const neededCursor = FIGHT_BAR_CENTER_X + offset + i * 64 - FIGHT_BAR_SPEED_PX_PER_SEC * STEP;
      runtimeNormal.state.cursorX = neededCursor;
      stepFightBar(
        runtimeNormal,
        STEP,
        makeInputSnapshot({ justPressed: ['CONFIRM'] }),
        makeRng(77),
      );
    }

    expect(runtimeCrit.state.resolved).toBe(true);
    expect(runtimeCrit.state.isCrit).toBe(true);
    expect(runtimeCrit.state.hits).toHaveLength(3);
    for (const hitX of runtimeCrit.state.hits) {
      expect(hitX).toBeCloseTo(FIGHT_BAR_CENTER_X, 6);
    }
    expect(runtimeNormal.state.resolved).toBe(true);
    expect(runtimeNormal.state.isCrit).toBe(false);
    expect(runtimeNormal.state.hits[2]).toBeCloseTo(FIGHT_BAR_CENTER_X + 24, 6);
    expect(runtimeCrit.state.totalDamage).toBeGreaterThan(runtimeNormal.state.totalDamage);
  });

  it('triggers MISS (0 damage, SFX_MISS, -100 off-canvas sentinel) when reticle passes right edge unpressed', () => {
    const runtime = createFightBarRuntime(makeSave({ weaponId: 'WEAPON_WHIFFLE_BAT' }), 0);

    let result = stepFightBar(runtime, STEP, makeInputSnapshot({}), makeRng(1));
    while (!result.resolved) {
      result = stepFightBar(runtime, STEP, makeInputSnapshot({}), makeRng(1));
    }

    expect(result.missed).toBe(true);
    expect(result.totalDamage).toBe(0);
    expect(result.isCrit).toBe(false);
    expect(result.sfxEvents).toContain('SFX_MISS');
    expect(runtime.state.hits).toEqual([FIGHT_BAR_MISS_SENTINEL_X]);
  });

  it('tracks staggered active reticle position and struck X coordinate via getActiveReticleX', () => {
    const runtime = createFightBarRuntime(makeSave({ weaponId: 'WEAPON_NEON_SPRAY' }), 2);
    runtime.state.cursorX = 320;
    expect(getActiveReticleX(runtime.state)).toBe(320);

    stepFightBar(runtime, STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), makeRng(9));
    expect(runtime.state.hits).toHaveLength(1);
    expect(runtime.state.hits[0]).toBeCloseTo(320 + FIGHT_BAR_SPEED_PX_PER_SEC * STEP, 6);
    expect(getActiveReticleX(runtime.state)).toBeLessThan(runtime.state.cursorX);
  });

  it('expires out-of-bounds reticles (> maxRightX) BEFORE processing CONFIRM on 1-bar and multi-bar weapons', () => {
    // 1-bar weapon: pressing CONFIRM on the exact tick reticle exits maxRightX (594) MUST MISS
    const oneBar = createFightBarRuntime(makeSave({ weaponId: 'WEAPON_WHIFFLE_BAT' }), 0);
    const maxRightX = oneBar.state.centerX + oneBar.state.halfWidth;
    oneBar.state.cursorX = maxRightX - 1; // +380 * STEP (~6.33) -> 599.33 > 594

    const oneBarRes = stepFightBar(
      oneBar,
      STEP,
      makeInputSnapshot({ justPressed: ['CONFIRM'] }),
      makeRng(15),
    );
    expect(oneBarRes.resolved).toBe(true);
    expect(oneBarRes.missed).toBe(true);
    expect(oneBarRes.totalDamage).toBe(0);
    expect(oneBarRes.sfxEvents).toEqual(['SFX_MISS']);
    expect(oneBar.state.hits).toEqual([FIGHT_BAR_MISS_SENTINEL_X]);
    expect(oneBar.barScores).toEqual([0]);

    // 3-bar weapon: Bar 0 exits > 594 while Bar 1 is in-bounds at cursorX - 64 -> expires Bar 0 & hits Bar 1
    const multiBar = createFightBarRuntime(makeSave({ weaponId: 'WEAPON_BOOMBOX_DECK', lv: 1 }), 2);
    multiBar.state.cursorX = maxRightX - 1;
    const expectedBar1X =
      multiBar.state.cursorX + FIGHT_BAR_SPEED_PX_PER_SEC * STEP - FIGHT_RETICLE_STAGGER_PX;

    const step1 = stepFightBar(
      multiBar,
      STEP,
      makeInputSnapshot({ justPressed: ['CONFIRM'] }),
      makeRng(16),
    );
    expect(step1.resolved).toBe(false);
    expect(multiBar.state.hits).toHaveLength(2);
    expect(multiBar.state.hits[0]).toBe(FIGHT_BAR_MISS_SENTINEL_X);
    expect(multiBar.state.hits[1]).toBeCloseTo(expectedBar1X, 6);
    expect(multiBar.barScores[0]).toBe(0);
    expect(multiBar.barScores[1]).toBeGreaterThan(0);

    // Strike final Bar 2 cleanly inside the bar
    const step2 = stepFightBar(
      multiBar,
      STEP,
      makeInputSnapshot({ justPressed: ['CONFIRM'] }),
      makeRng(16),
    );
    expect(step2.resolved).toBe(true);
    expect(step2.missed).toBe(false);
    expect(step2.totalDamage).toBeGreaterThan(0);
    expect(multiBar.state.hits).toHaveLength(3);
  });

  it('ignores early CONFIRM and pointer strikes for staggered multi-bar reticles while activeX < minLeftX (46 px)', () => {
    const runtime = createFightBarRuntime(makeSave({ weaponId: 'WEAPON_BOOMBOX_DECK', lv: 1 }), 2);
    const rng = makeRng(88);
    const minLeftX = runtime.state.centerX - runtime.state.halfWidth;
    const maxRightX = runtime.state.centerX + runtime.state.halfWidth;
    expect(minLeftX).toBe(46);

    // Tick 1: Bar 0 advances from 46 to ~52.33 >= 46 -> CONFIRM strikes Bar 0 cleanly
    const t1 = stepFightBar(runtime, STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), rng);
    expect(t1.resolved).toBe(false);
    expect(runtime.state.hits).toHaveLength(1);
    expect(runtime.state.hits[0]).toBeGreaterThanOrEqual(minLeftX);

    // Ticks 2-3: Bar 1 activeX is negative (-5.33, +1.00 < 46) -> rapid CONFIRM and pointerStrike MUST be ignored
    expect(getActiveReticleX(runtime.state)).toBeLessThan(0);
    stepFightBar(runtime, STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), rng);
    stepFightBar(runtime, STEP, makeInputSnapshot({}), rng, true);
    expect(runtime.state.hits).toHaveLength(1);
    expect(runtime.barScores).toHaveLength(1);

    // Advance until Bar 1 enters [minLeftX, maxRightX], then strike Bar 1
    while (getActiveReticleX(runtime.state) + FIGHT_BAR_SPEED_PX_PER_SEC * STEP < minLeftX) {
      stepFightBar(runtime, STEP, makeInputSnapshot({}), rng);
    }
    stepFightBar(runtime, STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), rng);
    expect(runtime.state.hits).toHaveLength(2);
    expect(runtime.state.hits[1]).toBeGreaterThanOrEqual(minLeftX);
    expect(runtime.state.hits[1]).toBeLessThanOrEqual(maxRightX);

    // Bar 2 starts < minLeftX on the immediate next tick; rapid press is ignored until it enters [46, 594]
    stepFightBar(runtime, STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), rng);
    expect(runtime.state.hits).toHaveLength(2);

    while (getActiveReticleX(runtime.state) + FIGHT_BAR_SPEED_PX_PER_SEC * STEP < minLeftX) {
      stepFightBar(runtime, STEP, makeInputSnapshot({}), rng);
    }
    const finalRes = stepFightBar(
      runtime,
      STEP,
      makeInputSnapshot({ justPressed: ['CONFIRM'] }),
      rng,
    );
    expect(finalRes.resolved).toBe(true);
    expect(finalRes.missed).toBe(false);
    expect(finalRes.totalDamage).toBeGreaterThan(0);
    expect(runtime.state.hits).toHaveLength(3);
    for (const hitX of runtime.state.hits) {
      expect(hitX).toBeGreaterThanOrEqual(minLeftX);
      expect(hitX).toBeLessThanOrEqual(maxRightX);
    }
  });
});
