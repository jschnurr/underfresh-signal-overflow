import { describe, expect, it } from 'vitest';
import { STEP } from '../../../src/engine/constants.js';
import { InputManager } from '../../../src/engine/InputManager.js';
import { createDefaultSaveData } from '../../../src/engine/SaveManager.js';
import type { InputAction, InputSnapshot, SaveData } from '../../../src/types/game.js';
import {
  OverworldEngine,
  WALK_SPEED_PX_PER_SEC,
  computeClampedCamera,
  getRoomDefinition,
  isPositionWalkable,
  isSolidTile,
  moveWithCollision,
  normalizeMovementInput,
  sortEntitiesByY,
  sortRenderablesByY,
} from '../../../src/world/index.js';

function createSyntheticSnapshot(opts: {
  moveX?: number;
  moveY?: number;
  held?: readonly InputAction[];
  justPressed?: readonly InputAction[];
}): InputSnapshot {
  const heldSet = new Set<InputAction>(opts.held ?? []);
  const justPressedSet = new Set<InputAction>(opts.justPressed ?? []);
  return {
    moveX: opts.moveX ?? 0,
    moveY: opts.moveY ?? 0,
    rawX: 0,
    rawY: 0,
    phaseLocked: false,
    pointer: { x: 0, y: 0, down: false, justClicked: false },
    isHeld: (a) => heldSet.has(a),
    isJustPressed: (a) => justPressedSet.has(a),
    consumeJustPressed: (a) => {
      if (!justPressedSet.has(a)) {
        return false;
      }
      justPressedSet.delete(a);
      return true;
    },
  };
}

describe('Overworld 60Hz Movement, Swept AABB Collision, Camera & Freeze Guard', () => {
  it('moves smoothly in all 4 cardinal directions at WALK_SPEED_PX_PER_SEC (135 px/s)', () => {
    const save: SaveData = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const input = new InputManager();

    input.handleKeyDown('KeyD');
    engine.update(1 / 60, input.getSnapshot(), save);
    const afterRight = engine.getPlayerState();
    expect(afterRight.x).toBeCloseTo(320 + WALK_SPEED_PX_PER_SEC * STEP, 4);
    expect(afterRight.y).toBe(240);
    expect(afterRight.facing).toBe('right');
    expect(afterRight.moveState).toBe('WALK_MOVE');
    input.handleKeyUp('KeyD');

    input.handleKeyDown('KeyA');
    engine.update(1 / 60, input.getSnapshot(), save);
    expect(engine.getPlayerState().x).toBeCloseTo(320, 4);
    expect(engine.getPlayerState().facing).toBe('left');
    input.handleKeyUp('KeyA');

    input.handleKeyDown('KeyS');
    engine.update(1 / 60, input.getSnapshot(), save);
    expect(engine.getPlayerState().y).toBeCloseTo(240 + WALK_SPEED_PX_PER_SEC * STEP, 4);
    expect(engine.getPlayerState().facing).toBe('down');
    input.handleKeyUp('KeyS');

    input.handleKeyDown('KeyW');
    engine.update(1 / 60, input.getSnapshot(), save);
    expect(engine.getPlayerState().y).toBeCloseTo(240, 4);
    expect(engine.getPlayerState().facing).toBe('up');
    input.handleKeyUp('KeyW');
  });

  it('produces zero drift on simultaneous opposite keys (LEFT+RIGHT, UP+DOWN)', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const input = new InputManager();

    input.handleKeyDown('ArrowLeft');
    input.handleKeyDown('ArrowRight');
    const resLR = engine.update(STEP, input.getSnapshot(), save);
    expect(resLR.moved).toBe(false);
    expect(engine.getPlayerState().x).toBe(320);
    expect(engine.getPlayerState().y).toBe(240);
    input.clearAll();

    input.handleKeyDown('ArrowUp');
    input.handleKeyDown('ArrowDown');
    const resUD = engine.update(STEP, input.getSnapshot(), save);
    expect(resUD.moved).toBe(false);
    expect(engine.getPlayerState().x).toBe(320);
    expect(engine.getPlayerState().y).toBe(240);

    // Even a malformed mock snapshot claiming held opposite keys with non-zero moveX/moveY cancels to 0
    const badMock = createSyntheticSnapshot({
      moveX: 1,
      moveY: -1,
      held: ['LEFT', 'RIGHT', 'UP', 'DOWN'],
    });
    const resMock = engine.update(STEP, badMock, save);
    expect(resMock.moved).toBe(false);
    expect(engine.getPlayerState().x).toBe(320);
    expect(engine.getPlayerState().y).toBe(240);
  });

  it('normalizes diagonal velocity by 1/sqrt(2) so diagonal speed never exceeds cardinal speed', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const unnormalizedMock = createSyntheticSnapshot({
      moveX: 1,
      moveY: 1,
      held: ['RIGHT', 'DOWN'],
    });

    engine.update(STEP, unnormalizedMock, save);
    const state = engine.getPlayerState();
    const dx = state.x - 320;
    const dy = state.y - 240;
    const expectedAxis = (WALK_SPEED_PX_PER_SEC * STEP) / Math.SQRT2;
    expect(dx).toBeCloseTo(expectedAxis, 4);
    expect(dy).toBeCloseTo(expectedAxis, 4);
    expect(Math.hypot(dx, dy)).toBeCloseTo(WALK_SPEED_PX_PER_SEC * STEP, 4);
  });

  it('clamps oversized or invalid dtSec to [0, MAX_FRAME_DT] so player never tunnels through walls', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const rightHeld = createSyntheticSnapshot({ moveX: 1, held: ['RIGHT'] });

    // 10-second lag spike clamped to MAX_FRAME_DT (4/60s) => max displacement is 135 * 4/60 = 9 px
    engine.update(10, rightHeld, save);
    expect(engine.getPlayerState().x).toBeCloseTo(320 + WALK_SPEED_PX_PER_SEC * (4 * STEP), 4);
    expect(save.playtimeSec).toBeCloseTo(4 * STEP, 5);

    const prevX = engine.getPlayerState().x;
    engine.update(-1, rightHeld, save);
    engine.update(Number.NaN, rightHeld, save);
    engine.update(Number.POSITIVE_INFINITY, rightHeld, save);
    expect(engine.getPlayerState().x).toBe(prevX);
  });

  it('clamps movement cleanly inside outer walls under sustained key holds without tunneling', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const leftHeld = createSyntheticSnapshot({ moveX: -1, held: ['LEFT'] });

    for (let i = 0; i < 300; i += 1) {
      engine.update(STEP, leftHeld, save);
    }
    const atLeftWall = engine.getPlayerState();
    // Perimeter col 0 ends at x = 32; player half-width = 10 => stopped cleanly at x = 42
    expect(atLeftWall.x).toBe(42);
    expect(atLeftWall.y).toBe(240);

    const upHeld = createSyntheticSnapshot({ moveY: -1, held: ['UP'] });
    for (let i = 0; i < 300; i += 1) {
      engine.update(STEP, upHeld, save);
    }
    expect(engine.getPlayerState().y).toBe(42);
  });

  it('clamps 640x480 camera within room bounds and sorts entities & player deterministically by Y foot', () => {
    expect(computeClampedCamera({ x: 50, y: 50 }, 640, 480)).toEqual({ x: 0, y: 0 });
    expect(computeClampedCamera({ x: 600, y: 450 }, 640, 480)).toEqual({ x: 0, y: 0 });
    expect(computeClampedCamera({ x: 50, y: 50 }, 1088, 576)).toEqual({ x: 0, y: 0 });
    expect(computeClampedCamera({ x: 544, y: 288 }, 1088, 576)).toEqual({ x: 224, y: 48 });
    expect(computeClampedCamera({ x: 1080, y: 570 }, 1088, 576)).toEqual({ x: 448, y: 96 });

    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    engine.loadRoom('ROOM_NEON_SNOWDIN', { x: 1050, y: 530 }, 'down');
    expect(engine.getCameraPosition()).toEqual({ x: 448, y: 96 });

    const sorted = sortEntitiesByY([
      { id: 'b', y: 200, h: 40 }, // foot 240
      { id: 'a', y: 120, h: 30 }, // foot 150
      { id: 'c', y: 200, h: 40 }, // foot 240
    ]);
    expect(sorted.map((e) => e.id)).toEqual(['a', 'b', 'c']);

    const snap = engine.getRenderSnapshot();
    const renderOrderAbove = sortRenderablesByY(
      [
        {
          id: 'prop',
          kind: 'CHECK',
          label: 'p',
          spriteKey: 'p',
          x: 100,
          y: 200,
          w: 32,
          h: 40,
          facing: 'down',
          highlighted: false,
        },
      ],
      { x: 116, y: 210 }, // footY = 220 < prop footY 240 => player draws before prop
    );
    expect(renderOrderAbove[0]?.kind).toBe('player');

    const renderOrderBelow = sortRenderablesByY(
      [
        {
          id: 'prop',
          kind: 'CHECK',
          label: 'p',
          spriteKey: 'p',
          x: 100,
          y: 200,
          w: 32,
          h: 40,
          facing: 'down',
          highlighted: false,
        },
      ],
      { x: 116, y: 245 }, // footY = 255 > prop footY 240 => prop draws before player
    );
    expect(renderOrderBelow[0]?.kind).toBe('entity');
    expect(snap.entities.length).toBeGreaterThan(0);
  });

  it('freezes 100% of simulation whenever AppMode !== OVERWORLD', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const rightHeld = createSyntheticSnapshot({ moveX: 1, held: ['RIGHT'] });

    engine.setAppMode('DIALOGUE');
    expect(engine.isFrozen()).toBe(true);
    const frozenRes = engine.update(STEP, rightHeld, save);
    expect(frozenRes).toEqual({ moved: false, sfxEvents: [] });
    expect(engine.getPlayerState().x).toBe(320);
    expect(save.playtimeSec).toBe(0);

    const campRes = engine.update(STEP, rightHeld, save, 'CAMP_MENU');
    expect(campRes).toEqual({ moved: false, sfxEvents: [] });
    expect(engine.getPlayerState().x).toBe(320);

    engine.setAppMode('OVERWORLD');
    expect(engine.isFrozen()).toBe(false);
    const activeRes = engine.update(STEP, rightHeld, save);
    expect(activeRes.moved).toBe(true);
    expect(engine.getPlayerState().x).toBeGreaterThan(320);
  });

  it('BUG-03: clamps finite moveX/moveY strictly to [-1, 1] across all held branches before diagonal normalization', () => {
    const rightSkew = normalizeMovementInput(
      createSyntheticSnapshot({ moveX: 99, moveY: 99, held: ['RIGHT'] }),
    );
    expect(rightSkew.x).toBeCloseTo(Math.SQRT1_2, 10);
    expect(rightSkew.y).toBeCloseTo(Math.SQRT1_2, 10);

    const leftUpSkew = normalizeMovementInput(
      createSyntheticSnapshot({ moveX: -99, moveY: -99, held: ['LEFT', 'UP'] }),
    );
    expect(leftUpSkew.x).toBeCloseTo(-Math.SQRT1_2, 10);
    expect(leftUpSkew.y).toBeCloseTo(-Math.SQRT1_2, 10);

    const rightDownSkew = normalizeMovementInput(
      createSyntheticSnapshot({ moveX: 99, moveY: 1, held: ['RIGHT', 'DOWN'] }),
    );
    expect(rightDownSkew.x).toBeCloseTo(Math.SQRT1_2, 10);
    expect(rightDownSkew.y).toBeCloseTo(Math.SQRT1_2, 10);

    const analogSubUnit = normalizeMovementInput(
      createSyntheticSnapshot({ moveX: 0.4, moveY: 0, held: ['RIGHT'] }),
    );
    expect(analogSubUnit).toEqual({ x: 0.4, y: 0 });
  });

  it('BUG-05: ignores zero/negative/non-finite dtSec completely without expiring popups, cooldowns, or consuming inputs', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);

    // Engage skate and trigger a kickflip popup + active cooldown state
    engine.update(STEP, createSyntheticSnapshot({ justPressed: ['SKATE'] }), save);
    engine.update(STEP, createSyntheticSnapshot({ justPressed: ['TRICK'] }), save);
    const initialScore = save.styleScore;
    const initialPlaytime = save.playtimeSec;
    const initialPopup = engine.getRenderSnapshot().stylePopup;
    expect(initialPopup).not.toBeNull();

    // Run 50 zero/invalid dt frames with hostile inputs pressed
    const hostilePress = createSyntheticSnapshot({
      moveX: 1,
      held: ['RIGHT'],
      justPressed: ['SKATE', 'TRICK', 'CONFIRM'],
    });
    for (const badDt of [
      0,
      -0,
      -1,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ]) {
      const res = engine.update(badDt, hostilePress, save);
      expect(res).toEqual({ moved: false, sfxEvents: [] });
    }
    for (let i = 0; i < 50; i += 1) {
      const res = engine.update(0, createSyntheticSnapshot({ justPressed: ['CONFIRM'] }), save);
      expect(res).toEqual({ moved: false, sfxEvents: [] });
    }

    // State, popup ticks, score, playtime, and unconsumed inputs remain completely intact
    expect(save.styleScore).toBe(initialScore);
    expect(save.playtimeSec).toBe(initialPlaytime);
    expect(engine.getRenderSnapshot().stylePopup).toEqual(initialPopup);
    expect(hostilePress.isJustPressed('SKATE')).toBe(true);
    expect(hostilePress.isJustPressed('TRICK')).toBe(true);
    expect(hostilePress.isJustPressed('CONFIRM')).toBe(true);
  });

  it('BUG-07: treats non-finite z as solid for low obstacles and guards non-finite or huge deltas in direct helpers', () => {
    const save = createDefaultSaveData();
    const snowdin = getRoomDefinition('ROOM_NEON_SNOWDIN');

    expect(isSolidTile('HAZARD_CONE', Number.NaN)).toBe(true);
    expect(isSolidTile('CURB_GAP', Number.POSITIVE_INFINITY)).toBe(true);
    expect(isSolidTile('CURB_GAP', Number.NEGATIVE_INFINITY)).toBe(true);
    expect(isSolidTile('HAZARD_CONE', 1)).toBe(false);
    expect(isSolidTile('FLOOR', Number.NaN)).toBe(false);

    expect(isPositionWalkable({ x: Number.NaN, y: 240 }, snowdin, 0, save)).toBe(false);
    expect(isPositionWalkable({ x: 320, y: Number.POSITIVE_INFINITY }, snowdin, 0, save)).toBe(
      false,
    );

    const nanMove = moveWithCollision({ x: 320, y: 240 }, Number.NaN, 0, snowdin, 0, save);
    expect(nanMove.moved).toBe(false);
    expect(nanMove.pos).toEqual({ x: 320, y: 240 });

    const infMove = moveWithCollision(
      { x: 320, y: 240 },
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      snowdin,
      0,
      save,
    );
    expect(infMove.moved).toBe(false);
    expect(infMove.pos).toEqual({ x: 320, y: 240 });

    const nanPosMove = moveWithCollision(
      { x: Number.NaN, y: Number.POSITIVE_INFINITY },
      10,
      10,
      snowdin,
      0,
      save,
    );
    expect(nanPosMove.moved).toBe(false);
    expect(Number.isFinite(nanPosMove.pos.x)).toBe(true);
    expect(Number.isFinite(nanPosMove.pos.y)).toBe(true);

    // Huge finite delta must be bounded without hanging or tunneling past left/right walls
    const hugeMove = moveWithCollision({ x: 320, y: 240 }, 1e12, 0, snowdin, 0, save);
    expect(Number.isFinite(hugeMove.pos.x)).toBe(true);
    expect(isPositionWalkable(hugeMove.pos, snowdin, 0, save)).toBe(true);
  });
});
