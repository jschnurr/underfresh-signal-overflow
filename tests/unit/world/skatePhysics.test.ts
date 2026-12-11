import { describe, expect, it } from 'vitest';
import { MAX_FRAME_DT, STEP } from '../../../src/engine/constants.js';
import { InputManager } from '../../../src/engine/InputManager.js';
import { createDefaultSaveData } from '../../../src/engine/SaveManager.js';
import type {
  InputAction,
  InputSnapshot,
  PlayerMoveState,
  RoomId,
  Vec2,
} from '../../../src/types/game.js';
import {
  ALLEY_CURB_GAP_WARP_ID,
  ALLEY_DEAD_END_CONE_POS,
  BONK_SPEED_THRESHOLD_PX_PER_SEC,
  OverworldEngine,
  PARAPPA_PAD_RECT,
  RAIL_GRIND_SPEED_PX_PER_SEC,
  SKATE_SPEED_PX_PER_SEC,
  SkatePhysicsController,
  WALK_SPEED_PX_PER_SEC,
  getPlayerAabb,
  getRoomDefinition,
  isPositionWalkable,
  rectsOverlap,
} from '../../../src/world/index.js';

function makeSyntheticSkateInput(opts: {
  moveX?: number;
  moveY?: number;
  held?: readonly InputAction[];
  justPressed?: readonly InputAction[];
}): InputSnapshot {
  const heldSet = new Set<InputAction>(opts.held ?? []);
  const justSet = new Set<InputAction>(opts.justPressed ?? []);
  return {
    moveX: opts.moveX ?? 0,
    moveY: opts.moveY ?? 0,
    rawX: 0,
    rawY: 0,
    phaseLocked: false,
    pointer: { x: 0, y: 0, down: false, justClicked: false },
    isHeld: (a) => heldSet.has(a),
    isJustPressed: (a) => justSet.has(a),
    consumeJustPressed: (a) => {
      if (!justSet.has(a)) {
        return false;
      }
      justSet.delete(a);
      return true;
    },
  };
}

interface CurbDirectionSpec {
  readonly label: 'DOWN' | 'RIGHT+DOWN' | 'LEFT+DOWN';
  readonly moveX: number;
  readonly moveY: number;
  readonly held: readonly InputAction[];
}

interface DtScheduleSpec {
  readonly label: string;
  readonly dts: readonly number[];
}

interface CurbJumpRunSummary {
  readonly warpedToPorch: boolean;
  readonly completed: boolean;
  readonly sawAirborne: boolean;
  readonly sawWipeoutBonk: boolean;
  readonly finalRoomId: RoomId;
  readonly finalPos: Vec2;
  readonly finalZ: number;
  readonly finalMoveState: PlayerMoveState;
  readonly finalIsSkating: boolean;
  readonly transitionKind: 'POOF' | 'FADE' | 'AMBER' | undefined;
  readonly discoveredDad: boolean;
  readonly unlockedPorchTape: boolean;
  readonly skateWipeouts: number | boolean | undefined;
}

const CURB_DIRECTIONS: readonly CurbDirectionSpec[] = [
  { label: 'DOWN', moveX: 0, moveY: 1, held: ['DOWN'] },
  { label: 'RIGHT+DOWN', moveX: 1, moveY: 1, held: ['RIGHT', 'DOWN'] },
  { label: 'LEFT+DOWN', moveX: -1, moveY: 1, held: ['LEFT', 'DOWN'] },
];

const CURB_DT_SCHEDULES: readonly DtScheduleSpec[] = [
  { label: '1/60', dts: [STEP] },
  { label: '2/60', dts: [2 * STEP] },
  { label: '4/60', dts: [MAX_FRAME_DT] },
  { label: 'mixed_4_1', dts: [MAX_FRAME_DT, STEP] },
  { label: 'mixed_1_2_4', dts: [STEP, 2 * STEP, MAX_FRAME_DT] },
];

function makeSweepInput(
  moveX: number,
  moveY: number,
  held: readonly InputAction[],
  justAction: InputAction | null,
): InputSnapshot {
  let pendingJust: InputAction | null = justAction;
  return {
    moveX,
    moveY,
    rawX: 0,
    rawY: 0,
    phaseLocked: false,
    pointer: { x: 0, y: 0, down: false, justClicked: false },
    isHeld: (a) => held.includes(a),
    isJustPressed: (a) => pendingJust === a,
    consumeJustPressed: (a) => {
      if (pendingJust !== a) {
        return false;
      }
      pendingJust = null;
      return true;
    },
  };
}

function runAlleyCurbJump(
  startX: number,
  startY: number,
  dir: CurbDirectionSpec,
  dts: readonly number[],
  reusedEngine?: OverworldEngine,
): CurbJumpRunSummary {
  const save = createDefaultSaveData();
  save.roomId = 'ROOM_CARPET_ALLEY';
  save.x = startX;
  save.y = startY;
  save.facing = 'down';
  const engine = reusedEngine ?? new OverworldEngine(save);
  if (reusedEngine !== undefined) {
    engine.syncFromSave(save);
  }
  engine.update(STEP, makeSweepInput(0, 0, [], 'SKATE'), save);

  let warpedToPorch = false;
  let completed = false;
  let sawAirborne = false;
  let sawWipeoutBonk = false;
  let transitionKind: 'POOF' | 'FADE' | 'AMBER' | undefined;

  for (let f = 0; f < 35; f += 1) {
    const dt = dts[f % dts.length] ?? STEP;
    const res = engine.update(
      dt,
      makeSweepInput(dir.moveX, dir.moveY, dir.held, f === 0 ? 'TRICK' : null),
      save,
    );
    const state = engine.getPlayerState();
    if (state.moveState === 'OLLIE_KICKFLIP' || state.z > 0) {
      sawAirborne = true;
    }
    if (res.sfxEvents.includes('SFX_WIPEOUT_BONK') || state.moveState === 'WIPEOUT_BONK') {
      sawWipeoutBonk = true;
    }
    if (res.roomChanged?.to === 'ROOM_DAD_PORCH') {
      warpedToPorch = true;
      completed = true;
      transitionKind = res.roomChanged.transitionKind;
      break;
    }
    if (state.moveState !== 'OLLIE_KICKFLIP') {
      completed = true;
      break;
    }
  }

  const finalState = engine.getPlayerState();
  return {
    warpedToPorch,
    completed,
    sawAirborne,
    sawWipeoutBonk,
    finalRoomId: engine.getCurrentRoom().id,
    finalPos: { x: finalState.x, y: finalState.y },
    finalZ: finalState.z,
    finalMoveState: finalState.moveState,
    finalIsSkating: finalState.isSkating,
    transitionKind,
    discoveredDad: save.dadState.discovered,
    unlockedPorchTape: save.unlockedTapes.includes('TAPE_05_PORCH_LIGHT'),
    skateWipeouts: save.flags.skateWipeouts,
  };
}

describe('Skateboard / Heelies Physics, Kickflip, Rail Grind, PaRappa, Wipeout & Porch Guard', () => {
  it('ramps speed 135 -> 225 px/s on [K] toggle and applies #1 Rad Son Badge +1 initial tier', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const input = new InputManager();

    // Baseline walk speed
    input.handleKeyDown('KeyD');
    engine.update(STEP, input.getSnapshot(), save);
    const walkDelta = engine.getPlayerState().x - 320;
    expect(walkDelta).toBeCloseTo(WALK_SPEED_PX_PER_SEC * STEP, 4);
    input.advanceFrame(STEP * 1000);

    // Toggle Skate ON
    input.handleKeyDown('KeyK');
    engine.update(STEP, input.getSnapshot(), save);
    const skateState = engine.getPlayerState();
    expect(skateState.isSkating).toBe(true);
    expect(skateState.moveState).toBe('SKATE_CRUISE');
    expect(skateState.x - (320 + walkDelta)).toBeCloseTo(SKATE_SPEED_PX_PER_SEC * STEP, 4);
    expect(engine.getStyleComboTier(save)).toBe(0);
    input.handleKeyUp('KeyK');
    input.advanceFrame(STEP * 1000);

    // First kickflip without badge => +100
    input.handleKeyDown('Space');
    engine.update(STEP, input.getSnapshot(), save);
    expect(save.styleScore).toBe(100);
    input.handleKeyUp('Space');

    // Now test with #1 Rad Son Badge equipped
    const badgeSave = createDefaultSaveData();
    badgeSave.dadState.hasBadge = true;
    const badgeEngine = new OverworldEngine(badgeSave);
    const badgeInput = new InputManager();

    badgeInput.handleKeyDown('KeyK');
    badgeEngine.update(STEP, badgeInput.getSnapshot(), badgeSave);
    expect(badgeEngine.getStyleComboTier(badgeSave)).toBe(1);
    badgeInput.handleKeyUp('KeyK');
    badgeInput.advanceFrame(STEP * 1000);

    badgeInput.handleKeyDown('Space');
    badgeEngine.update(STEP, badgeInput.getSnapshot(), badgeSave);
    // Initial tier 1 gives 100 + 1*50 = 150 on first kickflip
    expect(badgeSave.styleScore).toBe(150);
  });

  it('blocks walk-mode kickflips and mid-air double-jump mashing across 420 ms arc', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const input = new InputManager();

    // Walk mode: Space does nothing
    input.handleKeyDown('Space');
    engine.update(STEP, input.getSnapshot(), save);
    expect(engine.getPlayerState().z).toBe(0);
    expect(engine.getPlayerState().moveState).toBe('WALK_IDLE');
    expect(save.styleScore).toBe(0);
    input.handleKeyUp('Space');
    input.advanceFrame(STEP * 1000);

    // Engage skate, press Space once
    input.handleKeyDown('KeyK');
    engine.update(STEP, input.getSnapshot(), save);
    input.handleKeyUp('KeyK');
    input.advanceFrame(STEP * 1000);

    input.handleKeyDown('Space');
    const jumpRes = engine.update(STEP, input.getSnapshot(), save);
    expect(jumpRes.sfxEvents).toContain('SFX_KICKFLIP');
    expect(jumpRes.shadeEvent).toBe('RAD!');
    expect(engine.getPlayerState().moveState).toBe('OLLIE_KICKFLIP');
    expect(engine.getPlayerState().z).toBeGreaterThan(0);
    expect(save.styleScore).toBe(100);
    input.handleKeyUp('Space');
    input.advanceFrame(STEP * 1000);

    // Mash Space mid-air: ignored until 420 ms finishes
    for (let f = 0; f < 10; f += 1) {
      input.handleKeyDown('Space');
      engine.update(STEP, input.getSnapshot(), save);
      input.handleKeyUp('Space');
      input.advanceFrame(STEP * 1000);
      expect(save.styleScore).toBe(100);
      expect(engine.getPlayerState().moveState).toBe('OLLIE_KICKFLIP');
    }

    // Complete remaining frames of 420 ms arc -> lands back into SKATE_CRUISE
    for (let f = 0; f < 20; f += 1) {
      engine.update(STEP, input.getSnapshot(), save);
      input.advanceFrame(STEP * 1000);
    }
    expect(engine.getPlayerState().z).toBe(0);
    expect(engine.getPlayerState().moveState).toBe('SKATE_CRUISE');
  });

  it('clears Snowdin HAZARD_CONE mid-kickflip without getting trapped inside cone tiles', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    // Cones in Snowdin are at col 16, rows 8..9 (x = 512..544, y = 256..320)
    engine.loadRoom('ROOM_NEON_SNOWDIN', { x: 486, y: 272 }, 'right');
    const input = new InputManager();

    input.handleKeyDown('KeyK');
    engine.update(STEP, input.getSnapshot(), save);
    input.handleKeyUp('KeyK');
    input.advanceFrame(STEP * 1000);

    input.handleKeyDown('KeyD');
    input.handleKeyDown('Space');
    for (let f = 0; f < 28; f += 1) {
      engine.update(STEP, input.getSnapshot(), save);
      input.handleKeyUp('Space');
      input.advanceFrame(STEP * 1000);
    }
    expect(engine.getPlayerState().x).toBeGreaterThan(544);
    expect(engine.getPlayerState().z).toBe(0);
  });

  it('grinds Carpet Alley neon rail at 240 px/s, awards style points, and unlocks TAPE_02_SKATE_OR_BE_SK8D', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    engine.loadRoom('ROOM_CARPET_ALLEY', { x: 356, y: 176 }, 'right');
    const input = new InputManager();

    input.handleKeyDown('KeyK');
    input.handleKeyDown('KeyD');
    const latchRes = engine.update(STEP, input.getSnapshot(), save);
    expect(engine.getPlayerState().moveState).toBe('RAIL_GRIND');
    expect(engine.getPlayerState().z).toBe(8);
    expect(latchRes.sfxEvents).toContain('SFX_RAIL_GRIND');
    expect(latchRes.tapeUnlocked).toBe('TAPE_02_SKATE_OR_BE_SK8D');
    expect(save.unlockedTapes).toContain('TAPE_02_SKATE_OR_BE_SK8D');
    expect(save.flags.alleyRailCleared).toBe(true);
    input.handleKeyUp('KeyK');

    const startX = engine.getPlayerState().x;
    for (let f = 0; f < 10; f += 1) {
      input.advanceFrame(STEP * 1000);
      engine.update(STEP, input.getSnapshot(), save);
    }
    expect(engine.getPlayerState().x - startX).toBeCloseTo(
      RAIL_GRIND_SPEED_PX_PER_SEC * 10 * STEP,
      2,
    );
    expect(save.styleScore).toBeGreaterThan(0);

    // Ride off the far end smoothly
    for (let f = 0; f < 80; f += 1) {
      input.advanceFrame(STEP * 1000);
      engine.update(STEP, input.getSnapshot(), save);
    }
    expect(engine.getPlayerState().moveState).toBe('SKATE_CRUISE');
    expect(engine.getPlayerState().z).toBe(0);
  });

  it('triggers 3-step PaRappa rhythm combo on Snowdin pad and flips Undyne dialogue praise', () => {
    // Talk to Undyne before PaRappa combo on a fresh save => standard dialogue
    const preSave = createDefaultSaveData();
    const preEngine = new OverworldEngine(preSave);
    const preInput = new InputManager();
    preEngine.loadRoom('ROOM_NEON_SNOWDIN', { x: 594, y: 406 }, 'right');
    preInput.handleKeyDown('KeyZ');
    const preUndyneRes = preEngine.update(STEP, preInput.getSnapshot(), preSave);
    expect(preUndyneRes.dialogueTrigger?.scriptId).toBe('dlg_snowdin_undyne');

    // Complete 3-step PaRappa rhythm combo on Snowdin pad
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    engine.loadRoom(
      'ROOM_NEON_SNOWDIN',
      { x: PARAPPA_PAD_RECT.x + 40, y: PARAPPA_PAD_RECT.y + 16 },
      'right',
    );
    const input = new InputManager();

    input.handleKeyDown('KeyK');
    engine.update(STEP, input.getSnapshot(), save);
    input.handleKeyUp('KeyK');
    input.advanceFrame(STEP * 1000);

    for (let stepIdx = 0; stepIdx < 3; stepIdx += 1) {
      input.handleKeyDown('Space');
      const r = engine.update(STEP, input.getSnapshot(), save);
      expect(r.sfxEvents).toContain('SFX_KICKFLIP');
      input.handleKeyUp('Space');
      input.advanceFrame(STEP * 1000);
    }

    expect(save.flags.parappaComboDone).toBe(true);
    expect(save.styleScore).toBeGreaterThanOrEqual(500);

    // Wait out landing, walk/skate to Undyne (bounds { x: 608, y: 384, w: 36, h: 44 }), press CONFIRM
    for (let f = 0; f < 30; f += 1) {
      engine.update(STEP, input.getSnapshot(), save);
      input.advanceFrame(STEP * 1000);
    }
    engine.loadRoom('ROOM_NEON_SNOWDIN', { x: 594, y: 406 }, 'right');
    input.handleKeyDown('KeyZ');
    const praisedUndyneRes = engine.update(STEP, input.getSnapshot(), save);
    expect(praisedUndyneRes.dialogueTrigger?.scriptId).toBe('dlg_snowdin_undyne_impressed');
    expect(praisedUndyneRes.shadeEvent).toBe('RAD!');
  });

  it('handles harmless WIPEOUT_BONK with 0 HP damage, unchanged bonkedCount, and anti-softlock reversal', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    engine.loadRoom('ROOM_FRESH_CRIB', { x: 52, y: 240 }, 'left');
    const input = new InputManager();

    input.handleKeyDown('KeyK');
    input.handleKeyDown('KeyA');

    let bonked = false;
    for (let f = 0; f < 30; f += 1) {
      const res = engine.update(STEP, input.getSnapshot(), save);
      input.handleKeyUp('KeyK');
      input.advanceFrame(STEP * 1000);
      if (res.sfxEvents.includes('SFX_WIPEOUT_BONK')) {
        bonked = true;
        expect(res.shadeEvent).toBe('OOF!');
        expect(engine.getPlayerState().moveState).toBe('WIPEOUT_BONK');
        break;
      }
    }
    expect(bonked).toBe(true);
    expect(save.hp).toBe(save.maxHp);
    expect(save.bonkedCount).toBe(0);
    expect(save.flags.skateWipeouts).toBe(1);

    // Wait out 350 ms stun while still holding LEFT against wall -> returns to SKATE_CRUISE, 0 dmg
    for (let f = 0; f < 25; f += 1) {
      engine.update(STEP, input.getSnapshot(), save);
      input.advanceFrame(STEP * 1000);
    }
    expect(save.hp).toBe(save.maxHp);
    expect(save.bonkedCount).toBe(0);

    // Reverse direction -> immediately escapes wall with zero softlock
    input.handleKeyUp('KeyA');
    input.handleKeyDown('KeyD');
    const xBeforeEscape = engine.getPlayerState().x;
    const escapeRes = engine.update(STEP, input.getSnapshot(), save);
    expect(escapeRes.moved).toBe(true);
    expect(engine.getPlayerState().x).toBeGreaterThan(xBeforeEscape);
  });

  it('enforces Porch Walk-Mode Guard on entry & [K] block while resetting airborne/stun on warps', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const input = new InputManager();

    // Start skating & mid-kickflip in Fresh's Crib, then warp to Snowdin => resets z=0 & moveState
    input.handleKeyDown('KeyK');
    engine.update(STEP, input.getSnapshot(), save);
    input.handleKeyUp('KeyK');
    input.advanceFrame(STEP * 1000);

    input.handleKeyDown('Space');
    engine.update(STEP, input.getSnapshot(), save);
    input.handleKeyUp('Space');
    expect(engine.getPlayerState().z).toBeGreaterThan(0);

    engine.loadRoom('ROOM_NEON_SNOWDIN');
    expect(engine.getPlayerState().z).toBe(0);
    expect(engine.getPlayerState().moveState).toBe('SKATE_CRUISE');

    // Entering ROOM_DAD_PORCH forces WALK_IDLE and emits floorboard notice
    engine.loadRoom('ROOM_DAD_PORCH');
    expect(engine.getPlayerState().isSkating).toBe(false);
    expect(engine.getPlayerState().moveState).toBe('WALK_IDLE');
    expect(engine.getPlayerState().z).toBe(0);

    input.advanceFrame(STEP * 1000);
    const enterRes = engine.update(STEP, input.getSnapshot(), save);
    expect(enterRes.dialogueTrigger?.scriptId).toBe('dlg_porch_walk_guard');

    // Pressing [K] inside Porch stays WALK_IDLE and emits floorboard warning
    input.advanceFrame(STEP * 1000);
    input.handleKeyDown('KeyK');
    const blockedRes = engine.update(STEP, input.getSnapshot(), save);
    expect(engine.getPlayerState().isSkating).toBe(false);
    expect(engine.getPlayerState().moveState).toBe('WALK_IDLE');
    expect(blockedRes.dialogueTrigger?.scriptId).toBe('dlg_porch_walk_guard');
    expect(blockedRes.sfxEvents).toContain('SFX_MENU_CANCEL');
    input.handleKeyUp('KeyK');

    // Walking off Porch into Carpet Alley restores skate capability
    engine.loadRoom('ROOM_CARPET_ALLEY');
    input.advanceFrame(STEP * 1000);
    input.handleKeyDown('KeyK');
    engine.update(STEP, input.getSnapshot(), save);
    expect(engine.getPlayerState().isSkating).toBe(true);
    expect(engine.getPlayerState().moveState).toBe('SKATE_CRUISE');
  });

  it('BUG-01: clears pendingPorchWalkNotice when leaving ROOM_DAD_PORCH before tick and never swallows CONFIRM outside Porch', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    engine.loadRoom(
      'ROOM_CARPET_ALLEY',
      { x: ALLEY_DEAD_END_CONE_POS.x - 28, y: ALLEY_DEAD_END_CONE_POS.y },
      'right',
    );
    engine.update(STEP, makeSyntheticSkateInput({ justPressed: ['SKATE'] }), save);
    expect(engine.getPlayerState().isSkating).toBe(true);

    // Unlock Porch via 89.4 FM while skating, then immediately warp to Doodle Sphere before any tick runs on Porch
    const tuneRes = engine.tuneBoomboxFrequency(89.4, save);
    expect(tuneRes.unlocked).toBe(true);
    expect(engine.getCurrentRoom().id).toBe('ROOM_DAD_PORCH');

    engine.loadRoom('ROOM_DOODLE_SPHERE', { x: 666, y: 272 }, 'right');
    const res = engine.update(STEP, makeSyntheticSkateInput({ justPressed: ['CONFIRM'] }), save);
    expect(res.dialogueTrigger).toBeUndefined();
    expect(res.encounterTrigger?.enemyId).toBe('ENEMY_TRUE_FRESH');

    // Also test direct loadRoom('ROOM_DAD_PORCH') -> loadRoom('ROOM_CARPET_ALLEY') -> update
    engine.loadRoom('ROOM_DAD_PORCH');
    engine.loadRoom('ROOM_CARPET_ALLEY');
    const alleyRes = engine.update(STEP, makeSyntheticSkateInput({}), save);
    expect(alleyRes.dialogueTrigger).toBeUndefined();

    // Entering ROOM_DAD_PORCH while skating and ticking inside Porch still emits dlg_porch_walk_guard
    engine.update(STEP, makeSyntheticSkateInput({ justPressed: ['SKATE'] }), save);
    expect(engine.getPlayerState().isSkating).toBe(true);
    engine.loadRoom('ROOM_DAD_PORCH');
    const porchRes = engine.update(STEP, makeSyntheticSkateInput({}), save);
    expect(porchRes.dialogueTrigger?.scriptId).toBe('dlg_porch_walk_guard');
  });

  it('BUG-02 & BUG-04: resets full skate/popup/tier/cooldown state on syncFromSave & resetTransientState while clearing stylePopup across loadRoom', () => {
    const save1 = createDefaultSaveData();
    const engine = new OverworldEngine(save1);

    // Engage skate, kickflip for popup + combo tier, and trigger Error proximity cooldown
    engine.update(STEP, makeSyntheticSkateInput({ justPressed: ['SKATE'] }), save1);
    engine.update(
      STEP,
      makeSyntheticSkateInput({ moveX: 1, held: ['RIGHT'], justPressed: ['TRICK'] }),
      save1,
    );
    expect(engine.getPlayerState().isSkating).toBe(true);
    expect(engine.getStyleComboTier(save1)).toBeGreaterThanOrEqual(1);
    expect(engine.getRenderSnapshot().stylePopup?.text).toBe('KICKFLIP!');

    // BUG-04: loadRoom preserves isSkating across main rooms, but clears transient stylePopup
    engine.loadRoom('ROOM_ANTI_VOID', { x: 598, y: 274 }, 'right');
    expect(engine.getPlayerState().isSkating).toBe(true);
    expect(engine.getRenderSnapshot().stylePopup).toBeNull();
    const errRes = engine.update(STEP, makeSyntheticSkateInput({}), save1);
    expect(errRes.dialogueTrigger?.scriptId).toBe('dlg_error_haphephobia_proximity');

    // Trigger RAIL GRIND! popup before syncFromSave
    engine.loadRoom('ROOM_CARPET_ALLEY', { x: 356, y: 176 }, 'right');
    engine.update(STEP, makeSyntheticSkateInput({ moveX: 1, held: ['RIGHT'] }), save1);
    expect(engine.getRenderSnapshot().stylePopup?.text).toBe('RAIL GRIND!');

    // Syncing a save in ROOM_DOODLE_SPHERE with climaxResolved=true refreshes lastFlags immediately
    const resolvedSave = createDefaultSaveData();
    resolvedSave.roomId = 'ROOM_DOODLE_SPHERE';
    resolvedSave.flags.climaxResolved = true;
    engine.syncFromSave(resolvedSave);
    expect(engine.getRenderSnapshot().entities.some((e) => e.id === 'doodle_ending_portal')).toBe(
      true,
    );

    // BUG-02: syncFromSave with fresh save completely resets skate, moveState, combo tier, popup, flags, and cooldowns
    const freshSave = createDefaultSaveData();
    freshSave.roomId = 'ROOM_DOODLE_SPHERE';
    engine.syncFromSave(freshSave);
    expect(engine.getCurrentRoom().id).toBe('ROOM_DOODLE_SPHERE');
    expect(engine.getPlayerState().isSkating).toBe(false);
    expect(engine.getPlayerState().moveState).toBe('WALK_IDLE');
    expect(engine.getStyleComboTier(freshSave)).toBe(0);
    expect(engine.getRenderSnapshot().stylePopup).toBeNull();
    expect(engine.getRenderSnapshot().entities.some((e) => e.id === 'doodle_ending_portal')).toBe(
      false,
    );

    // Reloading into Anti-Void immediately permits Error proximity check (cooldown reset)
    freshSave.roomId = 'ROOM_ANTI_VOID';
    freshSave.x = 598;
    freshSave.y = 274;
    engine.syncFromSave(freshSave);
    const errAfterSync = engine.update(STEP, makeSyntheticSkateInput({}), freshSave);
    expect(errAfterSync.dialogueTrigger?.scriptId).toBe('dlg_error_haphephobia_proximity');

    // OverworldEngine.resetTransientState() performs full session reset
    engine.update(STEP, makeSyntheticSkateInput({ justPressed: ['SKATE'] }), freshSave);
    expect(engine.getPlayerState().isSkating).toBe(true);
    engine.resetTransientState();
    expect(engine.getPlayerState().isSkating).toBe(false);
    expect(engine.getPlayerState().moveState).toBe('WALK_IDLE');
    expect(engine.getStyleComboTier(freshSave)).toBe(0);
    expect(engine.getRenderSnapshot().stylePopup).toBeNull();
  });

  it('BUG-06: clears curbKickflipPrimed on OLLIE_KICKFLIP landing and SKATE toggle off while preserving Alley Curb Kickflip warp', () => {
    const save = createDefaultSaveData();
    const snowdin = getRoomDefinition('ROOM_NEON_SNOWDIN');
    const skate = new SkatePhysicsController();

    // Engage skate and jump across Snowdin HAZARD_CONE (col 16 => x = 512..544, y = 272)
    skate.step(
      STEP,
      { x: 500, y: 272 },
      'right',
      { x: 0, y: 0 },
      makeSyntheticSkateInput({ justPressed: ['SKATE'] }),
      snowdin,
      save,
    );

    let pos = { x: 500, y: 272 };
    let sawPrimedAirborne = false;
    for (let f = 0; f < 30; f += 1) {
      const res = skate.step(
        STEP,
        pos,
        'right',
        { x: 1, y: 0 },
        makeSyntheticSkateInput(f === 0 ? { justPressed: ['TRICK'] } : {}),
        snowdin,
        save,
      );
      pos = res.pos;
      if (skate.z > 0 && skate.curbKickflipPrimed) {
        sawPrimedAirborne = true;
      }
      if (f > 0 && skate.z === 0) {
        break;
      }
    }
    expect(sawPrimedAirborne).toBe(true);
    expect(skate.z).toBe(0);
    expect(skate.moveState).toBe('SKATE_CRUISE');
    expect(skate.curbKickflipPrimed).toBe(false);

    // Also verify toggling SKATE off clears curbKickflipPrimed cleanly
    skate.curbKickflipPrimed = true;
    skate.step(
      STEP,
      pos,
      'right',
      { x: 0, y: 0 },
      makeSyntheticSkateInput({ justPressed: ['SKATE'] }),
      snowdin,
      save,
    );
    expect(skate.isSkating).toBe(false);
    expect(skate.curbKickflipPrimed).toBe(false);

    // Verify Alley Curb Kickflip warp across CURB_GAP width sweep still triggers ROOM_DAD_PORCH cleanly
    for (const startX of [680, 704, 728]) {
      const jumpSave = createDefaultSaveData();
      const jumpEngine = new OverworldEngine(jumpSave);
      jumpEngine.loadRoom('ROOM_CARPET_ALLEY', { x: startX, y: 496 }, 'down');
      jumpEngine.update(STEP, makeSyntheticSkateInput({ justPressed: ['SKATE'] }), jumpSave);
      let warped = false;
      for (let f = 0; f < 25; f += 1) {
        const stepRes = jumpEngine.update(
          STEP,
          makeSyntheticSkateInput({
            moveY: 1,
            held: ['DOWN'],
            justPressed: f === 0 ? ['TRICK'] : [],
          }),
          jumpSave,
        );
        if (stepRes.roomChanged?.to === 'ROOM_DAD_PORCH') {
          warped = true;
          break;
        }
      }
      expect(warped).toBe(true);
    }
  });

  it('enforces BONK_SPEED_THRESHOLD_PX_PER_SEC (200 px/s) so gentle analog skating slides without bonking while >= 200 px/s bonks', () => {
    expect(BONK_SPEED_THRESHOLD_PX_PER_SEC).toBe(200);
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    engine.loadRoom('ROOM_FRESH_CRIB', { x: 42, y: 240 }, 'left');

    engine.update(STEP, makeSyntheticSkateInput({ justPressed: ['SKATE'] }), save);
    expect(engine.getPlayerState().isSkating).toBe(true);

    // Gentle analog push into left wall + sliding UP: 0.5 * 225 = 112.5 px/s < 200 px/s -> slides without bonk
    const gentleSlide = engine.update(
      STEP,
      makeSyntheticSkateInput({ moveX: -0.4, moveY: -0.4 }),
      save,
    );
    expect(engine.getPlayerState().moveState).toBe('SKATE_CRUISE');
    expect(gentleSlide.sfxEvents).not.toContain('SFX_WIPEOUT_BONK');
    expect(gentleSlide.moved).toBe(true);
    expect(save.flags.skateWipeouts).toBeUndefined();

    // High sub-unit push just under threshold: 0.88 * 225 = 198 px/s < 200 px/s -> no bonk
    const underThreshold = engine.update(STEP, makeSyntheticSkateInput({ moveX: -0.88 }), save);
    expect(engine.getPlayerState().moveState).toBe('SKATE_CRUISE');
    expect(underThreshold.sfxEvents).not.toContain('SFX_WIPEOUT_BONK');

    // Push at >= 200 px/s (0.89 * 225 = 200.25 px/s) -> triggers harmless WIPEOUT_BONK
    const overThreshold = engine.update(STEP, makeSyntheticSkateInput({ moveX: -0.89 }), save);
    expect(engine.getPlayerState().moveState).toBe('WIPEOUT_BONK');
    expect(overThreshold.sfxEvents).toContain('SFX_WIPEOUT_BONK');
    expect(overThreshold.shadeEvent).toBe('OOF!');
    expect(save.hp).toBe(save.maxHp);
    expect(save.bonkedCount).toBe(0);
    expect(save.flags.skateWipeouts).toBe(1);
  });

  it('BUG-08: clears critical Alley Curb Kickflip trajectories across startY=444..480, lag spikes, diagonals, and corner-slides without stranding or bonking', () => {
    const alleyRoom = getRoomDefinition('ROOM_CARPET_ALLEY');
    const curbWarp = alleyRoom.warps.find((w) => w.id === ALLEY_CURB_GAP_WARP_ID);
    expect(curbWarp).toBeDefined();
    if (curbWarp === undefined) {
      throw new Error('Expected ALLEY_CURB_GAP_WARP_ID warp in ROOM_CARPET_ALLEY');
    }

    const downDir: CurbDirectionSpec = { label: 'DOWN', moveX: 0, moveY: 1, held: ['DOWN'] };
    const rightDownDir: CurbDirectionSpec = {
      label: 'RIGHT+DOWN',
      moveX: 1,
      moveY: 1,
      held: ['RIGHT', 'DOWN'],
    };
    const leftDownDir: CurbDirectionSpec = {
      label: 'LEFT+DOWN',
      moveX: -1,
      moveY: 1,
      held: ['LEFT', 'DOWN'],
    };

    // Return spawn warp_porch_to_alley (688, 448) MUST warp across 1/60, 2/60, 4/60, and mixed dtSec
    for (const schedule of CURB_DT_SCHEDULES) {
      const spawnRun = runAlleyCurbJump(688, 448, downDir, schedule.dts);
      expect(spawnRun.completed).toBe(true);
      expect(spawnRun.sawAirborne).toBe(true);
      expect(spawnRun.sawWipeoutBonk).toBe(false);
      expect(spawnRun.skateWipeouts).toBeUndefined();
      expect(spawnRun.warpedToPorch).toBe(true);
      expect(spawnRun.finalRoomId).toBe('ROOM_DAD_PORCH');
      expect(spawnRun.transitionKind).toBe('AMBER');
      expect(spawnRun.finalIsSkating).toBe(false);
      expect(spawnRun.finalMoveState).toBe('WALK_IDLE');
      expect(spawnRun.discoveredDad).toBe(true);
      expect(spawnRun.unlockedPorchTape).toBe(true);
    }

    // Clear diagonal approaches across row 16 MUST warp without false landing bonks
    for (const dir of [rightDownDir, leftDownDir]) {
      for (const dts of [[STEP], [2 * STEP], [MAX_FRAME_DT]]) {
        const diagClear = runAlleyCurbJump(704, 480, dir, dts);
        expect(diagClear.completed).toBe(true);
        expect(diagClear.sawWipeoutBonk).toBe(false);
        expect(diagClear.skateWipeouts).toBeUndefined();
        expect(diagClear.warpedToPorch).toBe(true);
      }
    }

    // Boundary & corner-slide repros: zero alcove stranding, zero landing-frame WIPEOUT_BONK
    interface CurbReproCase {
      readonly x: number;
      readonly y: number;
      readonly dir: CurbDirectionSpec;
      readonly dts: readonly number[];
    }
    const reproCases: readonly CurbReproCase[] = [
      { x: 704, y: 444, dir: downDir, dts: [STEP] },
      { x: 704, y: 470, dir: rightDownDir, dts: [STEP] },
      { x: 704, y: 470, dir: rightDownDir, dts: [2 * STEP] },
      { x: 704, y: 470, dir: rightDownDir, dts: [MAX_FRAME_DT] },
      { x: 704, y: 470, dir: leftDownDir, dts: [STEP] },
      { x: 704, y: 470, dir: leftDownDir, dts: [2 * STEP] },
      { x: 704, y: 470, dir: leftDownDir, dts: [MAX_FRAME_DT] },
      { x: 612, y: 500, dir: rightDownDir, dts: [STEP] },
      { x: 612, y: 500, dir: rightDownDir, dts: [MAX_FRAME_DT] },
      { x: 796, y: 500, dir: leftDownDir, dts: [STEP] },
      { x: 796, y: 500, dir: leftDownDir, dts: [MAX_FRAME_DT] },
    ];

    for (const tc of reproCases) {
      const run = runAlleyCurbJump(tc.x, tc.y, tc.dir, tc.dts);
      expect(run.completed).toBe(true);
      expect(run.sawAirborne).toBe(true);
      expect(run.sawWipeoutBonk).toBe(false);
      expect(run.skateWipeouts).toBeUndefined();
      if (!run.warpedToPorch) {
        expect(run.finalRoomId).toBe('ROOM_CARPET_ALLEY');
        expect(run.finalPos.y).toBeLessThanOrEqual(502);
        expect(rectsOverlap(getPlayerAabb(run.finalPos), curbWarp.rect)).toBe(false);
      }
    }
  });

  it('BUG-08: dense sweep across startY=420..502, col 20..23 + corners, diagonals, and lag spikes never strands or false-bonks', () => {
    const alleyRoom = getRoomDefinition('ROOM_CARPET_ALLEY');
    const curbWarp = alleyRoom.warps.find((w) => w.id === ALLEY_CURB_GAP_WARP_ID);
    expect(curbWarp).toBeDefined();
    if (curbWarp === undefined) {
      throw new Error('Expected ALLEY_CURB_GAP_WARP_ID warp in ROOM_CARPET_ALLEY');
    }

    const probeSave = createDefaultSaveData();
    const startPoints: Vec2[] = [];
    for (const x of [650, 656, 688, 704, 728, 752, 758]) {
      for (let y = 420; y <= 502; y += 1) {
        startPoints.push({ x, y });
      }
    }
    for (const x of [612, 632]) {
      for (let y = 470; y <= 502; y += 1) {
        startPoints.push({ x, y });
      }
    }
    for (const x of [780, 796]) {
      for (let y = 490; y <= 502; y += 1) {
        startPoints.push({ x, y });
      }
    }

    const sharedEngine = new OverworldEngine(probeSave);
    let porchWarpCount = 0;
    let stayedNorthCount = 0;
    const failures: string[] = [];

    for (const pt of startPoints) {
      expect(isPositionWalkable(pt, alleyRoom, 0, probeSave)).toBe(true);
      for (const dir of CURB_DIRECTIONS) {
        for (const schedule of CURB_DT_SCHEDULES) {
          const run = runAlleyCurbJump(pt.x, pt.y, dir, schedule.dts, sharedEngine);
          if (!run.completed || !run.sawAirborne) {
            failures.push(
              `incomplete (${pt.x},${pt.y}) ${dir.label} ${schedule.label}: ${run.finalMoveState}`,
            );
            continue;
          }
          if (run.sawWipeoutBonk || run.skateWipeouts !== undefined) {
            failures.push(
              `false bonk (${pt.x},${pt.y}) ${dir.label} ${schedule.label} at (${run.finalPos.x},${run.finalPos.y})`,
            );
          }
          if (run.warpedToPorch) {
            porchWarpCount += 1;
            if (
              run.finalRoomId !== 'ROOM_DAD_PORCH' ||
              run.finalIsSkating ||
              run.finalZ !== 0 ||
              !run.discoveredDad ||
              !run.unlockedPorchTape
            ) {
              failures.push(`bad porch state (${pt.x},${pt.y}) ${dir.label} ${schedule.label}`);
            }
          } else {
            stayedNorthCount += 1;
            const overlapsWarp = rectsOverlap(getPlayerAabb(run.finalPos), curbWarp.rect);
            const walkable = isPositionWalkable(run.finalPos, alleyRoom, 0, probeSave);
            if (
              run.finalRoomId !== 'ROOM_CARPET_ALLEY' ||
              run.finalPos.y > 502 ||
              overlapsWarp ||
              !walkable
            ) {
              failures.push(
                `stranded (${pt.x},${pt.y}) ${dir.label} ${schedule.label} -> ${run.finalRoomId} (${run.finalPos.x},${run.finalPos.y})`,
              );
            }
          }
        }
      }
    }

    expect(failures.slice(0, 10)).toEqual([]);
    expect(porchWarpCount).toBeGreaterThan(0);
    expect(stayedNorthCount).toBeGreaterThan(0);
  }, 30_000);

  it('BUG-08: clears curbKickflipPrimed after aborted curb jumps north of row 16 without enabling later warp', () => {
    const save = createDefaultSaveData();
    const alley = getRoomDefinition('ROOM_CARPET_ALLEY');
    const skate = new SkatePhysicsController();

    skate.step(
      STEP,
      { x: 704, y: 420 },
      'down',
      { x: 0, y: 0 },
      makeSyntheticSkateInput({ justPressed: ['SKATE'] }),
      alley,
      save,
    );

    let pos: Vec2 = { x: 704, y: 420 };
    let sawPrimedAirborne = false;
    for (let f = 0; f < 35; f += 1) {
      const res = skate.step(
        STEP,
        pos,
        'down',
        { x: 0, y: 1 },
        makeSyntheticSkateInput(f === 0 ? { justPressed: ['TRICK'] } : {}),
        alley,
        save,
      );
      pos = res.pos;
      if (skate.z > 0 && skate.curbKickflipPrimed) {
        sawPrimedAirborne = true;
      }
      if (f > 0 && skate.z === 0) {
        break;
      }
    }

    expect(sawPrimedAirborne).toBe(true);
    expect(skate.z).toBe(0);
    expect(skate.moveState).toBe('SKATE_CRUISE');
    expect(skate.curbKickflipPrimed).toBe(false);
    expect(pos.y).toBeLessThanOrEqual(502);

    // Mid-air reversal check: jump onto row 16 (primed = true), steer UP, land north cleanly without warp
    const reverseSave = createDefaultSaveData();
    const reverseEngine = new OverworldEngine(reverseSave);
    reverseEngine.loadRoom('ROOM_CARPET_ALLEY', { x: 704, y: 496 }, 'down');
    reverseEngine.update(STEP, makeSyntheticSkateInput({ justPressed: ['SKATE'] }), reverseSave);
    for (let f = 0; f < 35; f += 1) {
      const steerUp = f >= 3;
      const revRes = reverseEngine.update(
        STEP,
        makeSyntheticSkateInput({
          moveY: steerUp ? -1 : 1,
          held: steerUp ? ['UP'] : ['DOWN'],
          justPressed: f === 0 ? ['TRICK'] : [],
        }),
        reverseSave,
      );
      expect(revRes.roomChanged).toBeUndefined();
      if (f > 0 && reverseEngine.getPlayerState().moveState !== 'OLLIE_KICKFLIP') {
        break;
      }
    }
    expect(reverseEngine.getCurrentRoom().id).toBe('ROOM_CARPET_ALLEY');
    expect(reverseEngine.getPlayerState().y).toBeLessThanOrEqual(502);

    // OverworldEngine check across 1/60 and 4/60: subsequent grounded movement stays north
    for (const dt of [STEP, MAX_FRAME_DT]) {
      const engineSave = createDefaultSaveData();
      const engine = new OverworldEngine(engineSave);
      engine.loadRoom('ROOM_CARPET_ALLEY', { x: 704, y: 420 }, 'down');
      engine.update(STEP, makeSyntheticSkateInput({ justPressed: ['SKATE'] }), engineSave);

      for (let f = 0; f < 35; f += 1) {
        const res = engine.update(
          dt,
          makeSyntheticSkateInput({
            moveY: 1,
            held: ['DOWN'],
            justPressed: f === 0 ? ['TRICK'] : [],
          }),
          engineSave,
        );
        expect(res.roomChanged).toBeUndefined();
        if (f > 0 && engine.getPlayerState().moveState !== 'OLLIE_KICKFLIP') {
          break;
        }
      }
      expect(engine.getCurrentRoom().id).toBe('ROOM_CARPET_ALLEY');
      expect(engine.getPlayerState().y).toBeLessThanOrEqual(502);

      // Push south grounded without TRICK -> never warps to Porch
      for (let f = 0; f < 15; f += 1) {
        const groundRes = engine.update(
          dt,
          makeSyntheticSkateInput({ moveY: 1, held: ['DOWN'] }),
          engineSave,
        );
        expect(groundRes.roomChanged).toBeUndefined();
        expect(engine.getCurrentRoom().id).toBe('ROOM_CARPET_ALLEY');
        expect(engine.getPlayerState().y).toBeLessThanOrEqual(502);
      }
    }
  });

  it('BUG-08: blocks Walk and Ground-Skate from breaching rows 17..18 or Porch under 4/60 s lag spikes and diagonals', () => {
    const alleyRoom = getRoomDefinition('ROOM_CARPET_ALLEY');
    const curbWarp = alleyRoom.warps.find((w) => w.id === ALLEY_CURB_GAP_WARP_ID);
    expect(curbWarp).toBeDefined();
    if (curbWarp === undefined) {
      throw new Error('Expected ALLEY_CURB_GAP_WARP_ID warp in ROOM_CARPET_ALLEY');
    }

    const startPoints: Vec2[] = [];
    for (const x of [650, 688, 704, 728, 758]) {
      for (const y of [448, 470, 490, 502]) {
        startPoints.push({ x, y });
      }
    }
    for (const x of [612, 632]) {
      for (const y of [470, 490, 502]) {
        startPoints.push({ x, y });
      }
    }
    for (const x of [780, 796]) {
      for (const y of [490, 502]) {
        startPoints.push({ x, y });
      }
    }

    const sharedEngine = new OverworldEngine(createDefaultSaveData());
    for (const skating of [false, true]) {
      for (const pt of startPoints) {
        for (const dir of CURB_DIRECTIONS) {
          const save = createDefaultSaveData();
          save.roomId = 'ROOM_CARPET_ALLEY';
          save.x = pt.x;
          save.y = pt.y;
          save.facing = 'down';
          sharedEngine.syncFromSave(save);
          if (skating) {
            sharedEngine.update(STEP, makeSweepInput(0, 0, [], 'SKATE'), save);
          }

          for (let f = 0; f < 20; f += 1) {
            const res = sharedEngine.update(
              MAX_FRAME_DT,
              makeSweepInput(dir.moveX, dir.moveY, dir.held, null),
              save,
            );
            const state = sharedEngine.getPlayerState();
            expect(res.roomChanged).toBeUndefined();
            expect(sharedEngine.getCurrentRoom().id).toBe('ROOM_CARPET_ALLEY');
            expect(state.y).toBeLessThanOrEqual(502);
            expect(rectsOverlap(getPlayerAabb(state), curbWarp.rect)).toBe(false);
            if (!skating) {
              expect(state.moveState).not.toBe('WIPEOUT_BONK');
              expect(save.flags.skateWipeouts).toBeUndefined();
            }
          }
          expect(save.hp).toBe(save.maxHp);
          expect(save.bonkedCount).toBe(0);
        }
      }
    }
  }, 15_000);

  it('BUG-08: prevents false landing-frame WIPEOUT_BONK during ROOM_FRESH_CRIB LEFT+DOWN wall-slide kickflip', () => {
    for (const startX of [46, 50, 58]) {
      for (const dt of [STEP, 2 * STEP, MAX_FRAME_DT]) {
        const save = createDefaultSaveData();
        const engine = new OverworldEngine(save);
        engine.loadRoom('ROOM_FRESH_CRIB', { x: startX, y: 240 }, 'left');
        engine.update(STEP, makeSyntheticSkateInput({ justPressed: ['SKATE'] }), save);

        let landed = false;
        for (let f = 0; f < 35; f += 1) {
          const res = engine.update(
            dt,
            makeSyntheticSkateInput({
              moveX: -1,
              moveY: 1,
              held: ['LEFT', 'DOWN'],
              justPressed: f === 0 ? ['TRICK'] : [],
            }),
            save,
          );
          const state = engine.getPlayerState();
          expect(res.sfxEvents).not.toContain('SFX_WIPEOUT_BONK');
          expect(res.shadeEvent).not.toBe('OOF!');
          expect(state.moveState).not.toBe('WIPEOUT_BONK');
          expect(save.flags.skateWipeouts).toBeUndefined();

          if (state.moveState !== 'OLLIE_KICKFLIP') {
            landed = true;
            expect(state.z).toBe(0);
            expect(state.moveState).toBe('SKATE_CRUISE');
            expect(state.x).toBe(42);
            expect(state.y).toBeGreaterThan(240);
            break;
          }
        }
        expect(landed).toBe(true);

        // Grounded wall-slide after landing still triggers genuine WIPEOUT_BONK normally
        const nextGround = engine.update(
          dt,
          makeSyntheticSkateInput({
            moveX: -1,
            moveY: 1,
            held: ['LEFT', 'DOWN'],
          }),
          save,
        );
        expect(nextGround.sfxEvents).toContain('SFX_WIPEOUT_BONK');
        expect(engine.getPlayerState().moveState).toBe('WIPEOUT_BONK');
        expect(save.flags.skateWipeouts).toBe(1);
      }
    }
  });
});
