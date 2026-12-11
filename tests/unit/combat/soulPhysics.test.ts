import { describe, expect, it } from 'vitest';
import { MAX_FRAME_DT, STEP } from '../../../src/engine/constants.js';
import {
  BLUE_GRAVITY,
  BLUE_JUMP_CUT_MULT,
  BLUE_JUMP_VY,
  SOUL_BLUE_SPEED_FOCUSED,
  SOUL_BLUE_SPEED_NORMAL,
  SOUL_HALF_VISUAL,
  SOUL_SPEED_FOCUSED,
  SOUL_SPEED_NORMAL,
  WAVE_BOARD_RECTS,
  YELLOW_SHOT_COOLDOWN_TICKS,
  clampDeltaSec,
  createSoulPhysicsState,
  stepSoulPhysics,
} from '../../../src/combat/index.js';
import { makeInputSnapshot } from './helpers.js';

describe('soulPhysics', () => {
  it('ignores non-finite, zero, and negative dtSec and clamps large dt to MAX_FRAME_DT (66.7ms)', () => {
    expect(clampDeltaSec(Number.NaN)).toBe(0);
    expect(clampDeltaSec(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampDeltaSec(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(clampDeltaSec(0)).toBe(0);
    expect(clampDeltaSec(-0.5)).toBe(0);
    expect(clampDeltaSec(5)).toBe(MAX_FRAME_DT);

    const rect = WAVE_BOARD_RECTS.RED;
    const state = createSoulPhysicsState('RED', rect);
    const startPos = { ...state.pos };

    stepSoulPhysics(state, Number.NaN, makeInputSnapshot({ held: ['RIGHT'] }), rect);
    stepSoulPhysics(state, -1, makeInputSnapshot({ held: ['RIGHT'] }), rect);
    stepSoulPhysics(state, 0, makeInputSnapshot({ held: ['RIGHT'] }), rect);
    expect(state.pos).toEqual(startPos);

    stepSoulPhysics(state, 2.5, makeInputSnapshot({ held: ['RIGHT'] }), rect);
    expect(state.pos.x).toBeCloseTo(startPos.x + SOUL_SPEED_NORMAL * MAX_FRAME_DT, 6);
  });

  it('zeros opposite keys, normalizes diagonal speed by 1/sqrt(2), halves speed on CANCEL focus, and clamps 16x16 visual inside boardRect', () => {
    const rect = WAVE_BOARD_RECTS.RED;
    const state = createSoulPhysicsState('RED', rect);
    const start = { ...state.pos };

    // Opposite keys -> net velocity 0
    stepSoulPhysics(
      state,
      STEP,
      makeInputSnapshot({ held: ['LEFT', 'RIGHT', 'UP', 'DOWN'] }),
      rect,
    );
    expect(state.vel).toEqual({ x: 0, y: 0 });
    expect(state.pos).toEqual(start);

    // Diagonal movement normalized by 1/sqrt(2)
    stepSoulPhysics(state, STEP, makeInputSnapshot({ held: ['RIGHT', 'DOWN'] }), rect);
    expect(Math.hypot(state.vel.x, state.vel.y)).toBeCloseTo(SOUL_SPEED_NORMAL, 6);
    expect(state.vel.x).toBeCloseTo(SOUL_SPEED_NORMAL * Math.SQRT1_2, 6);
    expect(state.vel.y).toBeCloseTo(SOUL_SPEED_NORMAL * Math.SQRT1_2, 6);

    // Focused speed via CANCEL held
    stepSoulPhysics(state, STEP, makeInputSnapshot({ held: ['LEFT', 'CANCEL'] }), rect);
    expect(state.vel.x).toBeCloseTo(-SOUL_SPEED_FOCUSED, 6);

    // Clamp inside boardRect even under long movement
    for (let i = 0; i < 60; i += 1) {
      stepSoulPhysics(state, STEP, makeInputSnapshot({ held: ['RIGHT', 'DOWN'] }), rect);
    }
    expect(state.pos.x).toBe(rect.x + rect.w - SOUL_HALF_VISUAL);
    expect(state.pos.y).toBe(rect.y + rect.h - SOUL_HALF_VISUAL);
  });

  it('implements BLUE_CYAN gravity jump, single-trigger variable jump cut (vy *= 0.45), and moving rail platform carry', () => {
    const rect = WAVE_BOARD_RECTS.BLUE_CYAN;
    const state = createSoulPhysicsState('BLUE_CYAN', rect, {
      platforms: [
        {
          id: 1,
          x: rect.x + 80,
          y: rect.y + 84,
          w: 90,
          h: 8,
          vx: 60,
          minX: rect.x + 10,
          maxX: rect.x + rect.w - 10,
        },
      ],
    });

    expect(state.grounded).toBe(true);
    expect(state.pos.y).toBe(rect.y + rect.h - SOUL_HALF_VISUAL);

    // Focus horizontal speed check in BLUE_CYAN
    stepSoulPhysics(state, STEP, makeInputSnapshot({ held: ['RIGHT', 'CANCEL'] }), rect);
    expect(state.vel.x).toBeCloseTo(SOUL_BLUE_SPEED_FOCUSED, 6);
    stepSoulPhysics(state, STEP, makeInputSnapshot({ held: ['LEFT'] }), rect);
    expect(state.vel.x).toBeCloseTo(-SOUL_BLUE_SPEED_NORMAL, 6);

    // Jump upward
    stepSoulPhysics(state, STEP, makeInputSnapshot({ held: ['UP'], justPressed: ['UP'] }), rect);
    expect(state.grounded).toBe(false);
    const vyAfterJumpTick = BLUE_JUMP_VY + BLUE_GRAVITY * STEP;
    expect(state.vel.y).toBeCloseTo(vyAfterJumpTick, 5);

    // Release UP -> single-trigger variable jump cut vy *= 0.45
    stepSoulPhysics(state, STEP, makeInputSnapshot({}), rect);
    const expectedAfterCut = vyAfterJumpTick * BLUE_JUMP_CUT_MULT + BLUE_GRAVITY * STEP;
    expect(state.jumpCutApplied).toBe(true);
    expect(state.vel.y).toBeCloseTo(expectedAfterCut, 5);

    // Subsequent tick while UP still released does NOT cut vy a second time
    stepSoulPhysics(state, STEP, makeInputSnapshot({}), rect);
    expect(state.vel.y).toBeCloseTo(expectedAfterCut + BLUE_GRAVITY * STEP, 5);

    // Place SOUL above moving rail platform to test one-way landing and horizontal carry
    const plat = state.platforms[0];
    expect(plat).toBeDefined();
    if (plat !== undefined) {
      state.pos = { x: plat.x + plat.w / 2, y: plat.y - SOUL_HALF_VISUAL - 2 };
      state.vel = { x: 0, y: 120 };
      state.grounded = false;

      stepSoulPhysics(state, STEP, makeInputSnapshot({}), rect);
      expect(state.grounded).toBe(true);
      expect(state.ridingPlatformId).toBe(plat.id);
      expect(state.pos.y).toBeCloseTo(plat.y - SOUL_HALF_VISUAL, 5);

      const xOnLand = state.pos.x;
      stepSoulPhysics(state, STEP, makeInputSnapshot({}), rect);
      expect(state.pos.x).toBeCloseTo(xOnLand + plat.vx * STEP, 5);
    }
  });

  it('pins GREEN SOUL to center and updates 4-direction turntable parry shield facing', () => {
    const rect = WAVE_BOARD_RECTS.GREEN;
    const state = createSoulPhysicsState('GREEN', rect);

    stepSoulPhysics(
      state,
      STEP,
      makeInputSnapshot({ justPressed: ['LEFT'], held: ['LEFT'] }),
      rect,
    );
    expect(state.pos).toEqual({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });
    expect(state.vel).toEqual({ x: 0, y: 0 });
    expect(state.shieldFacing).toBe('left');

    stepSoulPhysics(state, STEP, makeInputSnapshot({ justPressed: ['DOWN'] }), rect);
    expect(state.shieldFacing).toBe('down');
    stepSoulPhysics(state, STEP, makeInputSnapshot({ justPressed: ['RIGHT'] }), rect);
    expect(state.shieldFacing).toBe('right');
    stepSoulPhysics(state, STEP, makeInputSnapshot({ justPressed: ['UP'] }), rect);
    expect(state.shieldFacing).toBe('up');
  });

  it('clamps PURPLE SOUL strictly to discrete VHS tracks [0, trackCount - 1] with vy = 0', () => {
    const rect = WAVE_BOARD_RECTS.PURPLE;
    const tracks = [280, 315, 350];
    const state = createSoulPhysicsState('PURPLE', rect, { purpleTrackYs: tracks });

    expect(state.purpleTrackIndex).toBe(1);
    expect(state.pos.y).toBe(315);

    stepSoulPhysics(state, STEP, makeInputSnapshot({ justPressed: ['UP'] }), rect);
    expect(state.purpleTrackIndex).toBe(0);
    expect(state.pos.y).toBe(280);
    expect(state.vel.y).toBe(0);

    // Clamp at top track
    stepSoulPhysics(state, STEP, makeInputSnapshot({ justPressed: ['UP'] }), rect);
    expect(state.purpleTrackIndex).toBe(0);
    expect(state.pos.y).toBe(280);

    // Step down past bottom track -> clamp at trackCount - 1
    stepSoulPhysics(state, STEP, makeInputSnapshot({ justPressed: ['DOWN'] }), rect);
    stepSoulPhysics(state, STEP, makeInputSnapshot({ justPressed: ['DOWN'] }), rect);
    stepSoulPhysics(state, STEP, makeInputSnapshot({ justPressed: ['DOWN'] }), rect);
    expect(state.purpleTrackIndex).toBe(2);
    expect(state.pos.y).toBe(350);
    expect(state.vel.y).toBe(0);
  });

  it('fires upward blaster shots on CONFIRM with cooldown in YELLOW SOUL mode', () => {
    const rect = WAVE_BOARD_RECTS.YELLOW;
    const state = createSoulPhysicsState('YELLOW', rect);
    state.pos.y = rect.y + rect.h - SOUL_HALF_VISUAL;

    const res1 = stepSoulPhysics(
      state,
      STEP,
      makeInputSnapshot({ justPressed: ['CONFIRM'] }),
      rect,
    );
    expect(res1.sfxEvents).toContain('SFX_BLASTER_SHOOT');
    expect(state.playerShots).toHaveLength(1);
    expect(state.playerShots[0]?.vel.y).toBeLessThan(0);
    expect(state.blasterCooldownTicks).toBe(YELLOW_SHOT_COOLDOWN_TICKS);

    // Immediate next tick cannot fire due to cooldown
    const res2 = stepSoulPhysics(
      state,
      STEP,
      makeInputSnapshot({ justPressed: ['CONFIRM'] }),
      rect,
    );
    expect(res2.sfxEvents).not.toContain('SFX_BLASTER_SHOOT');
    expect(state.playerShots).toHaveLength(1);

    // Wait out remaining cooldown (9 more ticks -> total 10) and fire again while shot 1 is still in flight
    for (let i = 0; i < YELLOW_SHOT_COOLDOWN_TICKS - 1; i += 1) {
      stepSoulPhysics(state, STEP, makeInputSnapshot({}), rect);
    }
    const res3 = stepSoulPhysics(
      state,
      STEP,
      makeInputSnapshot({ justPressed: ['CONFIRM'] }),
      rect,
    );
    expect(res3.sfxEvents).toContain('SFX_BLASTER_SHOOT');
    expect(state.playerShots).toHaveLength(2);
  });
});
