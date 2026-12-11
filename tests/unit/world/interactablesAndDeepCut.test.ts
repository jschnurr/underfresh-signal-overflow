import { describe, expect, it } from 'vitest';
import { COLLECTIBLE_IDS, MAX_INVENTORY_SLOTS, STEP } from '../../../src/engine/constants.js';
import { InputManager } from '../../../src/engine/InputManager.js';
import { createDefaultSaveData } from '../../../src/engine/SaveManager.js';
import type { CollectibleId } from '../../../src/types/game.js';
import {
  ALLEY_DEAD_END_CONE_POS,
  FM_DEFAULT_MHZ,
  FM_MAX_MHZ,
  FM_MIN_MHZ,
  OverworldEngine,
  SNOWDIN_DEAD_END_CONE_POS,
  WORLD_DIALOGUE_SCRIPTS,
  getRoomDefinition,
} from '../../../src/world/index.js';

describe('Overworld Interactables, SAVE Stars, Deep-Cut 89.4 FM, Curb Jump & Lore Secrets', () => {
  it('detects targets strictly in 24 px facing cone and ignores back-turned or empty air CONFIRM', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const input = new InputManager();

    // Empty air at (320, 240) => no-op
    input.handleKeyDown('KeyZ');
    const emptyRes = engine.update(STEP, input.getSnapshot(), save);
    expect(emptyRes.dialogueTrigger).toBeUndefined();
    expect(emptyRes.saveStarTriggered).toBeUndefined();
    expect(engine.getPlayerState().activePrompt).toBeNull();
    input.handleKeyUp('KeyZ');
    input.advanceFrame(STEP * 1000);

    // Stand below crib_save_star (bounds { x: 448, y: 320, w: 32, h: 32 }), facing DOWN (back-turned)
    engine.loadRoom('ROOM_FRESH_CRIB', { x: 464, y: 368 }, 'down');
    engine.update(STEP, input.getSnapshot(), save);
    expect(engine.getPlayerState().activePrompt).toBeNull();

    // Turn UP facing the SAVE star within 24 px -> prompt appears and SAVE star activates
    save.hp = 5;
    input.handleKeyDown('KeyW');
    engine.update(STEP, input.getSnapshot(), save);
    input.handleKeyUp('KeyW');
    input.advanceFrame(STEP * 1000);
    expect(engine.getPlayerState().activePrompt).toBe('SAVE (Rad-Point)');

    input.handleKeyDown('KeyZ');
    const saveRes = engine.update(STEP, input.getSnapshot(), save);
    expect(saveRes.saveStarTriggered).toBe(true);
    expect(saveRes.sfxEvents).toContain('SFX_SAVE_STAR');
    expect(saveRes.shadeEvent).toBe('RAD!');
    expect(save.hp).toBe(save.maxHp);
    expect(save.roomId).toBe('ROOM_FRESH_CRIB');
  });

  it('collects all 11 collectibles idempotently in any order and sets clue flags', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const input = new InputManager();

    const reversedIds: CollectibleId[] = [...COLLECTIBLE_IDS].reverse();
    for (const collectibleId of reversedIds) {
      let targetRoomId = save.roomId;
      let targetBounds = { x: 0, y: 0, w: 32, h: 32 };
      for (const roomId of [
        'ROOM_DOODLE_SPHERE',
        'ROOM_ANTI_VOID',
        'ROOM_CARPET_ALLEY',
        'ROOM_NEON_SNOWDIN',
        'ROOM_FRESH_CRIB',
      ] as const) {
        const found = getRoomDefinition(roomId).interactables.find(
          (i) => i.collectibleId === collectibleId,
        );
        if (found !== undefined) {
          targetRoomId = roomId;
          targetBounds = found.bounds;
          break;
        }
      }

      // Stand just south of the prop facing up
      engine.loadRoom(
        targetRoomId,
        { x: targetBounds.x + targetBounds.w / 2, y: targetBounds.y + targetBounds.h + 12 },
        'up',
      );
      input.advanceFrame(STEP * 1000);
      input.handleKeyDown('KeyZ');
      const first = engine.update(STEP, input.getSnapshot(), save);
      expect(first.collectibleGranted).toBe(collectibleId);
      expect(first.dialogueTrigger).toBeDefined();
      input.handleKeyUp('KeyZ');
      input.advanceFrame(STEP * 1000);

      // Re-inspecting is idempotent: dialogue opens, collectibleGranted is undefined, zero duplicates
      input.handleKeyDown('KeyZ');
      const second = engine.update(STEP, input.getSnapshot(), save);
      expect(second.collectibleGranted).toBeUndefined();
      expect(second.dialogueTrigger).toBeDefined();
      input.handleKeyUp('KeyZ');
      input.advanceFrame(STEP * 1000);
    }

    expect(save.collectibles).toHaveLength(11);
    expect(new Set(save.collectibles).size).toBe(11);
    expect(save.flags.clue1CassetteNote).toBe(true);
    expect(save.flags.clue2AlphysFm).toBe(true);
  });

  it('guards 8/8 full inventory overflow safely without dropping or overwriting items', () => {
    const save = createDefaultSaveData();
    save.inventory = [
      'ITEM_RAD_POP',
      'ITEM_RAD_POP',
      'ITEM_RAD_POP',
      'ITEM_RAD_POP',
      'ITEM_RAD_POP',
      'ITEM_RAD_POP',
      'ITEM_RAD_POP',
      'ITEM_RAD_POP',
    ];
    expect(save.inventory).toHaveLength(MAX_INVENTORY_SLOTS);

    const engine = new OverworldEngine(save);
    const input = new InputManager();
    // Stand south of alley_cloudy_shades_crate ({ x: 112, y: 112, w: 32, h: 32 }) facing up
    engine.loadRoom('ROOM_CARPET_ALLEY', { x: 128, y: 156 }, 'up');
    input.handleKeyDown('KeyZ');
    const fullRes = engine.update(STEP, input.getSnapshot(), save);
    expect(save.inventory).toHaveLength(MAX_INVENTORY_SLOTS);
    expect(save.inventory).not.toContain('ARMOR_CLOUDY_SHADES');
    expect(fullRes.dialogueTrigger?.scriptId).toBe('dlg_bag_full');
    expect(fullRes.sfxEvents).toContain('SFX_MENU_CANCEL');
    input.handleKeyUp('KeyZ');
    input.advanceFrame(STEP * 1000);

    // Simulate stashing 1 item into dimensionalBox -> pickup succeeds cleanly
    const stashed = save.inventory.pop();
    if (stashed !== undefined) {
      save.dimensionalBox.push(stashed);
    }
    input.handleKeyDown('KeyZ');
    const okRes = engine.update(STEP, input.getSnapshot(), save);
    expect(save.inventory).toHaveLength(MAX_INVENTORY_SLOTS);
    expect(save.inventory).toContain('ARMOR_CLOUDY_SHADES');
    expect(okRes.dialogueTrigger?.scriptId).toBe('dlg_alley_cloudy_shades');
    expect(okRes.sfxEvents).toContain('SFX_EQUIP');
  });

  it('clamps FM dial [87.5, 108.0], rejects wrong frequencies & out-of-range 89.4 FM, and unlocks Porch at Snowdin & Alley Dead-End Cones', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);

    // Dial bounds clamping under extreme inputs & step spam
    expect(engine.tuneBoomboxFrequency(Number.NaN, save).unlocked).toBe(false);
    expect(engine.getBoomboxFrequency()).toBe(FM_MIN_MHZ);

    for (let i = 0; i < 40; i += 1) {
      engine.stepBoomboxFrequency(-1);
    }
    expect(engine.getBoomboxFrequency()).toBe(FM_MIN_MHZ);

    for (let i = 0; i < 400; i += 1) {
      engine.stepBoomboxFrequency(0.1);
    }
    expect(engine.getBoomboxFrequency()).toBe(FM_MAX_MHZ);

    // 89.4 FM outside cone range (e.g., Fresh's Crib or center of Snowdin) does not warp
    engine.loadRoom('ROOM_FRESH_CRIB', { x: 320, y: 240 }, 'down');
    const farTune = engine.tuneBoomboxFrequency(89.4, save);
    expect(farTune.unlocked).toBe(false);
    expect(farTune.shadeEvent).toBe('WAIT');
    expect(engine.getCurrentRoom().id).toBe('ROOM_FRESH_CRIB');

    engine.loadRoom('ROOM_NEON_SNOWDIN', { x: 320, y: 240 }, 'down');
    expect(engine.tuneBoomboxFrequency(89.4, save).unlocked).toBe(false);

    // Wrong frequencies at Alley Dead-End Cone stay locked with static hint
    engine.loadRoom(
      'ROOM_CARPET_ALLEY',
      { x: ALLEY_DEAD_END_CONE_POS.x - 28, y: ALLEY_DEAD_END_CONE_POS.y },
      'right',
    );
    for (const wrongMhz of [88.5, 89.3, 89.5, 101.9]) {
      const wrongRes = engine.tuneBoomboxFrequency(wrongMhz, save);
      expect(wrongRes.unlocked).toBe(false);
      expect(wrongRes.sfxEvents).toContain('SFX_TUNER_STATIC');
      expect(wrongRes.shadeEvent).toBe('NOPE');
      expect(engine.getCurrentRoom().id).toBe('ROOM_CARPET_ALLEY');
    }

    // 89.4 FM at Alley Dead-End Cone unlocks ROOM_DAD_PORCH + TAPE_05_PORCH_LIGHT
    const alleyUnlock = engine.tuneBoomboxFrequency(89.4, save);
    expect(alleyUnlock.unlocked).toBe(true);
    expect(alleyUnlock.sfxEvents).toContain('SFX_SAVE_STAR');
    expect(alleyUnlock.shadeEvent).toBe('RAD!');
    expect(engine.getCurrentRoom().id).toBe('ROOM_DAD_PORCH');
    expect(save.dadState.discovered).toBe(true);
    expect(save.unlockedTapes).toContain('TAPE_05_PORCH_LIGHT');
    expect(save.activeTapeId).toBe('TAPE_05_PORCH_LIGHT');

    // Also verify Snowdin-side Dead-End Cone post unlocks Porch with 89.4 FM
    const save2 = createDefaultSaveData();
    const engine2 = new OverworldEngine(save2);
    engine2.loadRoom(
      'ROOM_NEON_SNOWDIN',
      { x: SNOWDIN_DEAD_END_CONE_POS.x - 28, y: SNOWDIN_DEAD_END_CONE_POS.y },
      'right',
    );
    const snowdinUnlock = engine2.tuneBoomboxFrequency(89.4, save2);
    expect(snowdinUnlock.unlocked).toBe(true);
    expect(engine2.getCurrentRoom().id).toBe('ROOM_DAD_PORCH');
  });

  it('BUG-09: resets boomboxFreqMhz to FM_DEFAULT_MHZ (88.5) on syncFromSave and resetTransientState while preserving across loadRoom', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    expect(FM_DEFAULT_MHZ).toBe(88.5);
    expect(engine.getBoomboxFrequency()).toBe(FM_DEFAULT_MHZ);

    // Normal room transitions preserve the player's current FM dial setting
    expect(engine.stepBoomboxFrequency(0.9)).toBe(89.4);
    engine.loadRoom('ROOM_CARPET_ALLEY');
    expect(engine.getBoomboxFrequency()).toBe(89.4);
    engine.loadRoom('ROOM_ANTI_VOID');
    expect(engine.getBoomboxFrequency()).toBe(89.4);

    // resetTransientState() restores FM_DEFAULT_MHZ
    engine.resetTransientState();
    expect(engine.getBoomboxFrequency()).toBe(FM_DEFAULT_MHZ);

    // syncFromSave() restores FM_DEFAULT_MHZ even after manual tuning or 89.4 Porch unlock
    engine.loadRoom(
      'ROOM_CARPET_ALLEY',
      { x: ALLEY_DEAD_END_CONE_POS.x - 28, y: ALLEY_DEAD_END_CONE_POS.y },
      'right',
    );
    expect(engine.tuneBoomboxFrequency(89.4, save).unlocked).toBe(true);
    expect(engine.getBoomboxFrequency()).toBe(89.4);

    engine.syncFromSave(createDefaultSaveData());
    expect(engine.getBoomboxFrequency()).toBe(FM_DEFAULT_MHZ);

    engine.stepBoomboxFrequency(5);
    expect(engine.getBoomboxFrequency()).toBe(93.5);
    engine.syncFromSave(createDefaultSaveData());
    expect(engine.getBoomboxFrequency()).toBe(FM_DEFAULT_MHZ);
  });

  it('opens ROOM_DAD_PORCH via Alley Curb Kickflip jump while blocking walking & un-jumped skating cleanly', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const input = new InputManager();

    // Walk south into CURB_GAP (row 16, y = 512..544, cols 21..22 => x = 672..736)
    engine.loadRoom('ROOM_CARPET_ALLEY', { x: 704, y: 496 }, 'down');
    input.handleKeyDown('KeyS');
    for (let f = 0; f < 30; f += 1) {
      engine.update(STEP, input.getSnapshot(), save);
      input.advanceFrame(STEP * 1000);
    }
    expect(engine.getCurrentRoom().id).toBe('ROOM_CARPET_ALLEY');
    expect(engine.getPlayerState().y).toBeLessThanOrEqual(502.1);

    // Grounded SKATE_CRUISE into CURB_GAP triggers harmless WIPEOUT_BONK and cannot cross
    input.handleKeyDown('KeyK');
    engine.update(STEP, input.getSnapshot(), save);
    input.handleKeyUp('KeyK');
    for (let f = 0; f < 10; f += 1) {
      input.advanceFrame(STEP * 1000);
      engine.update(STEP, input.getSnapshot(), save);
    }
    expect(engine.getCurrentRoom().id).toBe('ROOM_CARPET_ALLEY');
    expect(save.hp).toBe(save.maxHp);
    expect(save.bonkedCount).toBe(0);

    // Now perform airborne OLLIE_KICKFLIP south from x = 704, y = 492 -> enters ROOM_DAD_PORCH
    const saveJump = createDefaultSaveData();
    const jumpEngine = new OverworldEngine(saveJump);
    const jumpInput = new InputManager();
    jumpEngine.loadRoom('ROOM_CARPET_ALLEY', { x: 704, y: 492 }, 'down');

    jumpInput.handleKeyDown('KeyK');
    jumpEngine.update(STEP, jumpInput.getSnapshot(), saveJump);
    jumpInput.handleKeyUp('KeyK');
    jumpInput.advanceFrame(STEP * 1000);

    jumpInput.handleKeyDown('KeyS');
    jumpInput.handleKeyDown('Space');

    let enteredPorch = false;
    for (let f = 0; f < 25; f += 1) {
      const res = jumpEngine.update(STEP, jumpInput.getSnapshot(), saveJump);
      jumpInput.handleKeyUp('Space');
      jumpInput.advanceFrame(STEP * 1000);
      if (res.roomChanged?.to === 'ROOM_DAD_PORCH') {
        enteredPorch = true;
        expect(res.roomChanged.transitionKind).toBe('AMBER');
        expect(res.tapeUnlocked).toBe('TAPE_05_PORCH_LIGHT');
        expect(res.shadeEvent).toBe('RAD!');
        expect(res.dialogueTrigger?.scriptId).toBe('dlg_porch_walk_guard');
        expect(jumpEngine.getPlayerState().isSkating).toBe(false);
        expect(jumpEngine.getPlayerState().moveState).toBe('WALK_IDLE');
        break;
      }
    }

    expect(enteredPorch).toBe(true);
    expect(saveJump.dadState.discovered).toBe(true);
    expect(saveJump.unlockedTapes).toContain('TAPE_05_PORCH_LIGHT');
  });

  it('handles COOL DUDE Papyrus, Error haphephobia <48 px proximity, PJ platonic cameo, and main-path non-blocking climax', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const input = new InputManager();

    // Papyrus in Neon Snowdin (bounds { x: 352, y: 144, w: 36, h: 40 })
    engine.loadRoom('ROOM_NEON_SNOWDIN', { x: 370, y: 196 }, 'up');
    input.handleKeyDown('KeyZ');
    const papRes = engine.update(STEP, input.getSnapshot(), save);
    expect(save.flags.lorePurist).toBe(true);
    expect(papRes.dialogueTrigger?.scriptId).toBe('dlg_snowdin_papyrus');
    const papScript = WORLD_DIALOGUE_SCRIPTS.dlg_snowdin_papyrus;
    expect(papScript?.beats[0]?.text).not.toContain('*');
    input.handleKeyUp('KeyZ');
    input.advanceFrame(STEP * 1000);

    // Error!Sans <48 px proximity haphephobia banter in Anti-Void
    engine.loadRoom('ROOM_ANTI_VOID', { x: 598, y: 274 }, 'right');
    const errorProx = engine.update(STEP, input.getSnapshot(), save);
    expect(errorProx.dialogueTrigger?.scriptId).toBe('dlg_error_haphephobia_proximity');
    expect(errorProx.sfxEvents).toContain('SFX_ERROR_GLITCH');
    expect(errorProx.shadeEvent).toBe('OOPS');

    // Cooldown suppresses repeated spam on immediately following frame
    const errorProxRepeat = engine.update(STEP, input.getSnapshot(), save);
    expect(errorProxRepeat.dialogueTrigger).toBeUndefined();

    // Geno Clue #3 in SAVE Screen
    engine.loadRoom('ROOM_SAVE_SCREEN', { x: 386, y: 202 }, 'up');
    input.handleKeyDown('KeyZ');
    const genoRes = engine.update(STEP, input.getSnapshot(), save);
    expect(save.flags.clue3GenoPorchlight).toBe(true);
    expect(genoRes.dialogueTrigger?.scriptId).toBe('dlg_savescreen_geno');
    input.handleKeyUp('KeyZ');
    input.advanceFrame(STEP * 1000);

    // PJ strictly platonic cameo in Doodle Sphere
    engine.loadRoom('ROOM_DOODLE_SPHERE', { x: 560, y: 486 }, 'up');
    input.handleKeyDown('KeyZ');
    const pjRes = engine.update(STEP, input.getSnapshot(), save);
    expect(pjRes.dialogueTrigger?.scriptId).toBe('dlg_doodle_pj');
    input.handleKeyUp('KeyZ');
    input.advanceFrame(STEP * 1000);

    // Skipping Dad completely never blocks Doodle Sphere ending portal once climaxResolved is true
    expect(save.dadState.discovered).toBe(false);
    save.flags.climaxResolved = true;
    engine.loadRoom('ROOM_DOODLE_SPHERE', { x: 754, y: 272 }, 'right');
    input.handleKeyDown('KeyZ');
    const endRes = engine.update(STEP, input.getSnapshot(), save);
    expect(endRes.endingTriggered).toBe('ENDING_A');
  });

  it('traverses interconnected WarpZones, triggers all 5 EnemyId encounters, unlocks tapes, and opens DAD_PORCH_TRIGGER', () => {
    const save = createDefaultSaveData();
    const engine = new OverworldEngine(save);
    const input = new InputManager();

    // Walk south across ROOM_FRESH_CRIB exit -> ROOM_NEON_SNOWDIN
    engine.loadRoom('ROOM_FRESH_CRIB', { x: 320, y: 440 }, 'down');
    input.handleKeyDown('KeyS');
    let transitionedToSnowdin = false;
    for (let f = 0; f < 10; f += 1) {
      const res = engine.update(STEP, input.getSnapshot(), save);
      input.advanceFrame(STEP * 1000);
      if (res.roomChanged?.to === 'ROOM_NEON_SNOWDIN') {
        transitionedToSnowdin = true;
        expect(res.roomChanged.transitionKind).toBe('POOF');
        break;
      }
    }
    input.handleKeyUp('KeyS');
    expect(transitionedToSnowdin).toBe(true);
    expect(engine.getCurrentRoom().id).toBe('ROOM_NEON_SNOWDIN');

    // Trigger all 5 EnemyIds + verify TAPE_03, TAPE_04, TAPE_06 unlocks
    const enemyTargets = [
      { room: 'ROOM_NEON_SNOWDIN', x: 882, y: 274, enemyId: 'ENEMY_SKATER_MOLDSMAL', boss: false },
      { room: 'ROOM_CARPET_ALLEY', x: 418, y: 274, enemyId: 'ENEMY_HYPER_FURBY', boss: true },
      { room: 'ROOM_CARPET_ALLEY', x: 778, y: 258, enemyId: 'ENEMY_DJ_BLOOK', boss: false },
      { room: 'ROOM_ANTI_VOID', x: 606, y: 274, enemyId: 'ENEMY_ERROR_SANS', boss: true },
      { room: 'ROOM_DOODLE_SPHERE', x: 666, y: 272, enemyId: 'ENEMY_TRUE_FRESH', boss: true },
    ] as const;

    for (const target of enemyTargets) {
      engine.loadRoom(target.room, { x: target.x, y: target.y }, 'right');
      input.advanceFrame(STEP * 1000);
      if (target.enemyId === 'ENEMY_ERROR_SANS') {
        // Consume initial <48 px proximity banter first so CONFIRM reaches encounter
        engine.update(STEP, input.getSnapshot(), save);
        input.advanceFrame(STEP * 1000);
      }
      input.handleKeyDown('KeyZ');
      const res = engine.update(STEP, input.getSnapshot(), save);
      expect(res.encounterTrigger?.enemyId).toBe(target.enemyId);
      expect(res.encounterTrigger?.isBoss).toBe(target.boss);
      input.handleKeyUp('KeyZ');
      input.advanceFrame(STEP * 1000);
    }

    expect(save.unlockedTapes).toContain('TAPE_04_FURBY_FUNK');
    expect(save.unlockedTapes).toContain('TAPE_03_STATIC_ERROR');
    expect(save.unlockedTapes).toContain('TAPE_06_MEGALORADICAL');

    // Pops DAD_PORCH_TRIGGER + boardwalk return warp back to Carpet Alley
    engine.loadRoom('ROOM_DAD_PORCH', { x: 352, y: 210 }, 'up');
    input.handleKeyDown('KeyZ');
    const dadRes = engine.update(STEP, input.getSnapshot(), save);
    expect(dadRes.dadHangoutTrigger).toBe(true);
    input.handleKeyUp('KeyZ');
    input.advanceFrame(STEP * 1000);

    engine.loadRoom('ROOM_DAD_PORCH', { x: 112, y: 472 }, 'down');
    input.handleKeyDown('KeyS');
    let returnedToAlley = false;
    for (let f = 0; f < 10; f += 1) {
      const res = engine.update(STEP, input.getSnapshot(), save);
      input.advanceFrame(STEP * 1000);
      if (res.roomChanged?.to === 'ROOM_CARPET_ALLEY') {
        returnedToAlley = true;
        expect(res.roomChanged.transitionKind).toBe('AMBER');
        break;
      }
    }
    expect(returnedToAlley).toBe(true);
  });
});
