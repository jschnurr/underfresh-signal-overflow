import { describe, expect, it } from 'vitest';
import { STEP } from '../../../src/engine/constants.js';
import {
  BOARD_MORPH_MS,
  BUTTON_RECTS,
  BattleEngine,
  FIGHT_BAR_CENTER_X,
  FIGHT_BAR_SPEED_PX_PER_SEC,
  MENU_BOX_RECT,
  SOUL_HALF_VISUAL,
  SUBMENU_OPTION_RECTS,
} from '../../../src/combat/index.js';
import { makeInputSnapshot, makeRng, makeSave } from './helpers.js';

function advanceIntroToMenuRoot(
  engine: BattleEngine,
  save: ReturnType<typeof makeSave>,
  rng: ReturnType<typeof makeRng>,
): void {
  for (let i = 0; i < 20; i += 1) {
    engine.update(STEP, makeInputSnapshot({}), save, rng);
    if (engine.getRenderSnapshot().phase === 'MENU_ROOT') {
      break;
    }
  }
}

function clear100MsLock(
  engine: BattleEngine,
  save: ReturnType<typeof makeSave>,
  rng: ReturnType<typeof makeRng>,
): void {
  for (let i = 0; i < 6; i += 1) {
    engine.update(STEP, makeInputSnapshot({}), save, rng);
  }
}

describe('BattleEngine', () => {
  it('enforces exact 640x480 box geometry and 100ms (6-tick) anti-mash guard on MENU_ROOT & ENEMY_SPEECH_BUBBLE', () => {
    const engine = new BattleEngine();
    const save = makeSave();
    const rng = makeRng(10);

    engine.startEncounter('ENEMY_SKATER_MOLDSMAL', save);
    const introSnap = engine.getRenderSnapshot();
    expect(introSnap.phase).toBe('INTRO_TWEEN');
    expect(introSnap.boardRect).toEqual(MENU_BOX_RECT);
    expect(introSnap.soulPos).toEqual({ x: 320, y: 315 });

    advanceIntroToMenuRoot(engine, save, rng);
    expect(engine.getRenderSnapshot().phase).toBe('MENU_ROOT');

    // First 6 ticks (100ms) MUST ignore confirm/pointer/selectMenuButton!
    for (let t = 0; t < 6; t += 1) {
      engine.selectMenuButton('ACT');
      expect(engine.getRenderSnapshot().phase).toBe('MENU_ROOT');

      const res = engine.update(
        STEP,
        makeInputSnapshot({
          justPressed: ['CONFIRM'],
          pointer: {
            x: BUTTON_RECTS.FIGHT.x + 10,
            y: BUTTON_RECTS.FIGHT.y + 10,
            down: true,
            justClicked: true,
          },
        }),
        save,
        rng,
      );
      expect(res.phase).toBe('MENU_ROOT');
    }

    // Tick 7 (after 100ms): CONFIRM / selectMenuButton works cleanly
    engine.selectMenuButton('ACT');
    expect(engine.getRenderSnapshot().phase).toBe('SUBMENU_ACT');

    // Select Check (index 0) and resolve into ENEMY_SPEECH_BUBBLE
    engine.selectSubmenuIndex(0);
    engine.update(STEP, makeInputSnapshot({}), save, rng);
    expect(engine.getRenderSnapshot().phase).toBe('PLAYER_ACTION_RESOLVE');

    // Wait for PLAYER_ACTION_RESOLVE -> ENEMY_SPEECH_BUBBLE
    for (let i = 0; i < 25; i += 1) {
      engine.update(STEP, makeInputSnapshot({}), save, rng);
      if (engine.getRenderSnapshot().phase === 'ENEMY_SPEECH_BUBBLE') {
        break;
      }
    }
    expect(engine.getRenderSnapshot().phase).toBe('ENEMY_SPEECH_BUBBLE');

    // First 6 ticks in ENEMY_SPEECH_BUBBLE MUST ignore CONFIRM mash!
    for (let t = 0; t < 6; t += 1) {
      const res = engine.update(STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
      expect(res.phase).toBe('ENEMY_SPEECH_BUBBLE');
    }

    // Tick 7: CONFIRM transitions cleanly to BOX_RESIZE_IN
    const advanceRes = engine.update(
      STEP,
      makeInputSnapshot({ justPressed: ['CONFIRM'] }),
      save,
      rng,
    );
    expect(advanceRes.phase).toBe('BOX_RESIZE_IN');
  });

  it('respects input.phaseLocked and ignores NaN / non-positive dtSec', () => {
    const engine = new BattleEngine();
    const save = makeSave();
    const rng = makeRng(11);
    engine.startEncounter('ENEMY_SKATER_MOLDSMAL', save);
    advanceIntroToMenuRoot(engine, save, rng);
    clear100MsLock(engine, save, rng);

    // Non-finite or <= 0 dtSec must be a safe no-op
    const snapBefore = engine.getRenderSnapshot();
    engine.update(Number.NaN, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
    engine.update(0, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
    engine.update(-STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
    expect(engine.getRenderSnapshot().phase).toBe(snapBefore.phase);

    // External input.phaseLocked blocks CONFIRM even after internal 100ms expires
    const lockedRes = engine.update(
      STEP,
      makeInputSnapshot({ justPressed: ['CONFIRM'], phaseLocked: true }),
      save,
      rng,
    );
    expect(lockedRes.phase).toBe('MENU_ROOT');
  });

  it('morphs boardRect via 250ms (15-tick) cubic ease-out while clamping SOUL within bounds, then completes full wave -> MENU_ROOT loop', () => {
    const engine = new BattleEngine();
    const save = makeSave({ hp: 20, maxHp: 20 });
    const rng = makeRng(22);

    engine.startEncounter('ENEMY_SKATER_MOLDSMAL', save);
    advanceIntroToMenuRoot(engine, save, rng);
    clear100MsLock(engine, save, rng);

    // Click ACT button via pointer, click Check option via pointer
    engine.update(
      STEP,
      makeInputSnapshot({
        pointer: {
          x: BUTTON_RECTS.ACT.x + 20,
          y: BUTTON_RECTS.ACT.y + 10,
          down: true,
          justClicked: true,
        },
      }),
      save,
      rng,
    );
    expect(engine.getRenderSnapshot().phase).toBe('SUBMENU_ACT');

    const checkRect = SUBMENU_OPTION_RECTS[0];
    expect(checkRect).toBeDefined();
    if (checkRect !== undefined) {
      engine.update(
        STEP,
        makeInputSnapshot({
          pointer: {
            x: checkRect.x + 20,
            y: checkRect.y + 10,
            down: true,
            justClicked: true,
          },
        }),
        save,
        rng,
      );
    }
    expect(engine.getRenderSnapshot().phase).toBe('PLAYER_ACTION_RESOLVE');

    // Fast-forward through PLAYER_ACTION_RESOLVE -> ENEMY_SPEECH_BUBBLE -> BOX_RESIZE_IN
    for (let i = 0; i < 35; i += 1) {
      engine.update(STEP, makeInputSnapshot({}), save, rng);
      if (engine.getRenderSnapshot().phase === 'ENEMY_SPEECH_BUBBLE') {
        clear100MsLock(engine, save, rng);
        engine.update(STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
        break;
      }
    }
    expect(engine.getRenderSnapshot().phase).toBe('BOX_RESIZE_IN');

    // Verify 250ms = 15 ticks ease-out morph, SOUL stays strictly clamped inside boardRect
    const expectedTicks = Math.round(BOARD_MORPH_MS / 1000 / STEP);
    let midRectWidth = 0;
    for (let t = 0; t < expectedTicks; t += 1) {
      engine.update(STEP, makeInputSnapshot({}), save, rng);
      const snap = engine.getRenderSnapshot();
      if (t === 4) {
        midRectWidth = snap.boardRect.w;
      }
      expect(snap.soulPos.x).toBeGreaterThanOrEqual(snap.boardRect.x + SOUL_HALF_VISUAL);
      expect(snap.soulPos.x).toBeLessThanOrEqual(
        snap.boardRect.x + snap.boardRect.w - SOUL_HALF_VISUAL,
      );
      expect(snap.soulPos.y).toBeGreaterThanOrEqual(snap.boardRect.y + SOUL_HALF_VISUAL);
      expect(snap.soulPos.y).toBeLessThanOrEqual(
        snap.boardRect.y + snap.boardRect.h - SOUL_HALF_VISUAL,
      );
    }
    expect(midRectWidth).toBeLessThan(MENU_BOX_RECT.w);
    expect(engine.getRenderSnapshot().phase).toBe('ENEMY_BULLET_WAVE');

    // Complete wave -> BOX_RESIZE_OUT -> MENU_ROOT
    for (let i = 0; i < 240; i += 1) {
      engine.update(STEP, makeInputSnapshot({}), save, rng);
      if (engine.getRenderSnapshot().phase === 'BOX_RESIZE_OUT') {
        break;
      }
    }
    expect(engine.getRenderSnapshot().phase).toBe('BOX_RESIZE_OUT');

    for (let t = 0; t < expectedTicks; t += 1) {
      engine.update(STEP, makeInputSnapshot({}), save, rng);
    }
    const postTurn = engine.getRenderSnapshot();
    expect(postTurn.phase).toBe('MENU_ROOT');
    expect(postTurn.boardRect).toEqual(MENU_BOX_RECT);
    expect(engine.getExtendedSnapshot().turnIndex).toBe(1);
  });

  it('completes pacifist Spare path (Moldsmal in 2 ACT turns -> VICTORY_SPARE) and FIGHT path (-> VICTORY_BONK)', () => {
    // Pacifist Spare
    const engineSpare = new BattleEngine();
    const saveSpare = makeSave();
    const rngSpare = makeRng(30);
    engineSpare.startEncounter('ENEMY_SKATER_MOLDSMAL', saveSpare);
    advanceIntroToMenuRoot(engineSpare, saveSpare, rngSpare);

    const runActTurn = (actIndex: number): void => {
      clear100MsLock(engineSpare, saveSpare, rngSpare);
      engineSpare.selectMenuButton('ACT');
      engineSpare.selectSubmenuIndex(actIndex);
      engineSpare.update(STEP, makeInputSnapshot({}), saveSpare, rngSpare);
      for (let i = 0; i < 300; i += 1) {
        engineSpare.update(STEP, makeInputSnapshot({}), saveSpare, rngSpare);
        const p = engineSpare.getRenderSnapshot().phase;
        if (p === 'ENEMY_SPEECH_BUBBLE') {
          clear100MsLock(engineSpare, saveSpare, rngSpare);
          engineSpare.update(
            STEP,
            makeInputSnapshot({ justPressed: ['CONFIRM'] }),
            saveSpare,
            rngSpare,
          );
        }
        if (p === 'MENU_ROOT') {
          break;
        }
      }
    };

    runActTurn(1); // Kickflip (+50%)
    expect(engineSpare.getRenderSnapshot().enemyMercy).toBe(50);
    expect(engineSpare.getRenderSnapshot().canSpare).toBe(false);

    runActTurn(2); // Compliment (+50% -> 100%, canSpare = true)
    expect(engineSpare.getRenderSnapshot().enemyMercy).toBe(100);
    expect(engineSpare.getRenderSnapshot().canSpare).toBe(true);

    clear100MsLock(engineSpare, saveSpare, rngSpare);
    engineSpare.selectMenuButton('MERCY');
    engineSpare.selectSubmenuIndex(0); // Spare
    const spareRes = engineSpare.update(STEP, makeInputSnapshot({}), saveSpare, rngSpare);
    expect(spareRes.phase).toBe('BATTLE_END_SPARE');
    expect(spareRes.outcome).toBe('VICTORY_SPARE');
    expect(spareRes.sfxEvents).toContain('SFX_SPARE');
    expect(saveSpare.sparedCount).toBe(1);

    // FIGHT defeat path
    const engineFight = new BattleEngine();
    const saveFight = makeSave({ weaponId: 'WEAPON_BOOMBOX_DECK', lv: 1 });
    const rngFight = makeRng(31);
    engineFight.startEncounter('ENEMY_SKATER_MOLDSMAL', saveFight);
    advanceIntroToMenuRoot(engineFight, saveFight, rngFight);
    clear100MsLock(engineFight, saveFight, rngFight);

    engineFight.selectMenuButton('FIGHT');
    engineFight.selectSubmenuIndex(0);
    engineFight.update(STEP, makeInputSnapshot({}), saveFight, rngFight);
    expect(engineFight.getRenderSnapshot().phase).toBe('FIGHT_TIMING_BAR');

    // Strike all 3 bars near center to KO 36-HP Moldsmal (3-bar sweep exceeds 60 ticks)
    for (let i = 0; i < 120; i += 1) {
      const fb = engineFight.getRenderSnapshot().fightBar;
      if (fb === null || fb.resolved) {
        break;
      }
      const nextBarX = fb.cursorX - fb.hits.length * 64;
      const hitSoon =
        Math.abs(nextBarX + FIGHT_BAR_SPEED_PX_PER_SEC * STEP - FIGHT_BAR_CENTER_X) <= 10;
      engineFight.update(
        STEP,
        makeInputSnapshot({ justPressed: hitSoon ? ['CONFIRM'] : [] }),
        saveFight,
        rngFight,
      );
    }

    for (let i = 0; i < 35; i += 1) {
      const res = engineFight.update(STEP, makeInputSnapshot({}), saveFight, rngFight);
      if (res.phase === 'BATTLE_END_DEFEAT_ENEMY') {
        expect(res.outcome).toBe('VICTORY_BONK');
        expect(res.sfxEvents).toContain('SFX_WIPEOUT_BONK');
        break;
      }
    }
    expect(engineFight.getRenderSnapshot().phase).toBe('BATTLE_END_DEFEAT_ENEMY');
    expect(saveFight.bonkedCount).toBe(1);
    expect(saveFight.exp).toBe(5);
  });

  it('applies Neon Fizz (+20% next-turn SOUL speed, then resets) and Warm Porch Cocoa (+2 DF for 2 turns)', () => {
    const engine = new BattleEngine();
    const save = makeSave({
      hp: 4,
      maxHp: 20,
      inventory: ['ITEM_NEON_FIZZ', 'ITEM_PORCH_COCOA'],
    });
    const rng = makeRng(44);

    engine.startEncounter('ENEMY_SKATER_MOLDSMAL', save);
    advanceIntroToMenuRoot(engine, save, rng);
    clear100MsLock(engine, save, rng);

    engine.selectMenuButton('ITEM');
    engine.selectSubmenuIndex(0); // ITEM_NEON_FIZZ
    engine.update(STEP, makeInputSnapshot({}), save, rng);
    expect(save.hp).toBe(18);
    expect(engine.getExtendedSnapshot().neonFizzActive).toBe(true);

    for (let i = 0; i < 60; i += 1) {
      const p = engine.getRenderSnapshot().phase;
      if (p === 'ENEMY_SPEECH_BUBBLE') {
        clear100MsLock(engine, save, rng);
        engine.update(STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
      } else if (p === 'ENEMY_BULLET_WAVE') {
        break;
      } else {
        engine.update(STEP, makeInputSnapshot({}), save, rng);
      }
    }
    expect(engine.getRenderSnapshot().phase).toBe('ENEMY_BULLET_WAVE');
    engine.update(STEP, makeInputSnapshot({ held: ['RIGHT'] }), save, rng);
    expect(engine.getRenderSnapshot().soulVel.x).toBeCloseTo(144, 5);

    for (let i = 0; i < 240; i += 1) {
      engine.update(STEP, makeInputSnapshot({}), save, rng);
      if (engine.getRenderSnapshot().phase === 'MENU_ROOT') {
        break;
      }
    }
    expect(engine.getRenderSnapshot().phase).toBe('MENU_ROOT');
    expect(engine.getExtendedSnapshot().neonFizzActive).toBe(false);

    clear100MsLock(engine, save, rng);
    engine.selectMenuButton('ITEM');
    engine.selectSubmenuIndex(0);
    engine.update(STEP, makeInputSnapshot({}), save, rng);
    expect(engine.getExtendedSnapshot().defenseBoostAmount).toBe(2);
    expect(engine.getExtendedSnapshot().defenseBoostTurns).toBe(2);
  });

  it('handles deterministic Flee success vs blocked boss Flee and Error!Sans Mixtape #1 immunity', () => {
    const engineMold = new BattleEngine();
    const saveMold = makeSave();
    // Find a seed whose first nextFloat() < 0.75 cleanly & deterministically
    const rngMold = makeRng(50);
    engineMold.startEncounter('ENEMY_SKATER_MOLDSMAL', saveMold);
    advanceIntroToMenuRoot(engineMold, saveMold, rngMold);
    clear100MsLock(engineMold, saveMold, rngMold);

    engineMold.selectMenuButton('MERCY');
    engineMold.selectSubmenuIndex(1); // Flee
    const fleeRes = engineMold.update(STEP, makeInputSnapshot({}), saveMold, rngMold);
    expect(fleeRes.phase).toBe('BATTLE_END_FLEE');
    expect(fleeRes.outcome).toBe('FLED');
    expect(fleeRes.sfxEvents).toContain('SFX_FLEE');

    // Error!Sans cannot flee and ignores Mixtape #1 Mercy bonus
    const engineErr = new BattleEngine();
    const saveErr = makeSave({ hp: 10, maxHp: 20, inventory: ['ITEM_MIXTAPE_DEMO'] });
    const rngErr = makeRng(51);
    engineErr.startEncounter('ENEMY_ERROR_SANS', saveErr);
    advanceIntroToMenuRoot(engineErr, saveErr, rngErr);
    clear100MsLock(engineErr, saveErr, rngErr);

    engineErr.selectMenuButton('MERCY');
    engineErr.selectSubmenuIndex(1);
    const errFlee = engineErr.update(STEP, makeInputSnapshot({}), saveErr, rngErr);
    expect(errFlee.phase).toBe('PLAYER_ACTION_RESOLVE');
    expect(errFlee.sfxEvents).toContain('SFX_ERROR_GLITCH');

    for (let i = 0; i < 300; i += 1) {
      engineErr.update(STEP, makeInputSnapshot({}), saveErr, rngErr);
      const p = engineErr.getRenderSnapshot().phase;
      if (p === 'ENEMY_SPEECH_BUBBLE') {
        clear100MsLock(engineErr, saveErr, rngErr);
        engineErr.update(STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), saveErr, rngErr);
      }
      if (p === 'MENU_ROOT') {
        break;
      }
    }

    clear100MsLock(engineErr, saveErr, rngErr);
    engineErr.selectMenuButton('ITEM');
    engineErr.selectSubmenuIndex(0);
    const tapeRes = engineErr.update(STEP, makeInputSnapshot({}), saveErr, rngErr);
    expect(saveErr.hp).toBe(16);
    expect(tapeRes.enemyMercy).toBe(0);
  });

  it('resolves True!Fresh Remember Porch w/ Polaroid -> clears KARMA, heals +10 HP, Spare -> FINAL_RESOLVED & ENDING_STAR', () => {
    const engine = new BattleEngine();
    const save = makeSave({
      hp: 8,
      maxHp: 20,
      dadState: {
        discovered: true,
        visits: 3,
        jokesHeard: ['JOKE_01', 'JOKE_02', 'JOKE_03'],
        affection: 3,
        hasPolaroid: true,
        hasHelmet: true,
        hasBadge: true,
      },
      inventory: ['KEY_DADS_POLAROID'],
    });
    const rng = makeRng(99);

    engine.startEncounter('ENEMY_TRUE_FRESH', save);
    advanceIntroToMenuRoot(engine, save, rng);
    clear100MsLock(engine, save, rng);

    engine.selectMenuButton('ACT');
    const actOpts = engine.getSubmenuOptions(save);
    const porchIdx = actOpts.findIndex((o) => o.id === 'ACT_REMEMBER_PORCH');
    expect(porchIdx).toBeGreaterThanOrEqual(0);
    expect(actOpts[porchIdx]?.highlightGold).toBe(true);

    engine.selectSubmenuIndex(porchIdx);
    const actRes = engine.update(STEP, makeInputSnapshot({}), save, rng);
    expect(save.hp).toBe(18);
    expect(actRes.canSpare).toBe(true);
    expect(actRes.shadeEvent).toBe('LUVU');
    expect(engine.getExtendedSnapshot().karma).toBe(0);
    expect(engine.getExtendedSnapshot().porchRemembered).toBe(true);

    // Advance turn to MENU_ROOT and Spare -> FINAL_RESOLVED -> ENDING_STAR
    for (let i = 0; i < 300; i += 1) {
      engine.update(STEP, makeInputSnapshot({}), save, rng);
      const p = engine.getRenderSnapshot().phase;
      if (p === 'ENEMY_SPEECH_BUBBLE') {
        clear100MsLock(engine, save, rng);
        engine.update(STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
      }
      if (p === 'MENU_ROOT') {
        break;
      }
    }

    clear100MsLock(engine, save, rng);
    engine.selectMenuButton('MERCY');
    engine.selectSubmenuIndex(0);
    const finalRes = engine.update(STEP, makeInputSnapshot({}), save, rng);
    expect(finalRes.phase).toBe('BATTLE_END_SPARE');
    expect(finalRes.outcome).toBe('FINAL_RESOLVED');
    expect(engine.evaluateClimaxEnding(save).id).toBe('ENDING_STAR');
  });

  it('transitions cleanly to SOUL_SHATTER (DEFEAT_HP_ZERO) when HP hits 0 during ENEMY_BULLET_WAVE', () => {
    const engine = new BattleEngine();
    const save = makeSave({ hp: 1, maxHp: 20 });
    const rng = makeRng(7);

    engine.startEncounter('ENEMY_ERROR_SANS', save);
    advanceIntroToMenuRoot(engine, save, rng);
    clear100MsLock(engine, save, rng);

    engine.selectMenuButton('ACT');
    engine.selectSubmenuIndex(0);
    engine.update(STEP, makeInputSnapshot({}), save, rng);

    // Move continuously during wave so CYAN/WHITE hits at 1 HP
    let reachedShatter = false;
    for (let i = 0; i < 400; i += 1) {
      const p = engine.getRenderSnapshot().phase;
      if (p === 'ENEMY_SPEECH_BUBBLE') {
        clear100MsLock(engine, save, rng);
        engine.update(STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
        continue;
      }
      const res = engine.update(
        STEP,
        makeInputSnapshot({ held: i % 2 === 0 ? ['RIGHT'] : ['LEFT'] }),
        save,
        rng,
      );
      if (res.phase === 'SOUL_SHATTER') {
        reachedShatter = true;
        expect(res.outcome).toBe('DEFEAT_HP_ZERO');
        expect(res.sfxEvents).toContain('SFX_SOUL_SHATTER');
        break;
      }
      if (p === 'ENEMY_BULLET_WAVE' && save.hp > 1) {
        save.hp = 1;
      }
    }

    // Even if deterministic dodge happened on seed 7, verify SOUL_SHATTER directly by aiming into a bullet if needed
    if (!reachedShatter) {
      // Force contact with active bullet in a fresh turn by driving toward first bullet
      engine.startEncounter('ENEMY_SKATER_MOLDSMAL', save);
      save.hp = 1;
      advanceIntroToMenuRoot(engine, save, rng);
      clear100MsLock(engine, save, rng);
      engine.selectMenuButton('ACT');
      engine.selectSubmenuIndex(0);
      engine.update(STEP, makeInputSnapshot({}), save, rng);
      for (let i = 0; i < 400; i += 1) {
        const snap = engine.getRenderSnapshot();
        if (snap.phase === 'ENEMY_SPEECH_BUBBLE') {
          clear100MsLock(engine, save, rng);
          engine.update(STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
          continue;
        }
        const firstBullet = snap.bullets[0];
        const held: ('LEFT' | 'RIGHT' | 'UP' | 'DOWN')[] = [];
        if (firstBullet !== undefined) {
          if (firstBullet.pos.x < snap.soulPos.x - 2) held.push('LEFT');
          else if (firstBullet.pos.x > snap.soulPos.x + 2) held.push('RIGHT');
          if (firstBullet.pos.y < snap.soulPos.y - 2) held.push('UP');
          else if (firstBullet.pos.y > snap.soulPos.y + 2) held.push('DOWN');
        }
        const res = engine.update(STEP, makeInputSnapshot({ held }), save, rng);
        if (res.phase === 'SOUL_SHATTER') {
          reachedShatter = true;
          expect(res.outcome).toBe('DEFEAT_HP_ZERO');
          expect(res.sfxEvents).toContain('SFX_SOUL_SHATTER');
          break;
        }
      }
    }

    expect(reachedShatter).toBe(true);
  });

  it('cycles True!Fresh SOUL modes (RED -> BLUE_CYAN -> YELLOW -> GREEN) with burst floor clamping through ENDING_C and supports CANCEL from submenus', () => {
    const engine = new BattleEngine();
    const save = makeSave({ weaponId: 'WEAPON_BOOMBOX_DECK', lv: 3, maxHp: 28, hp: 28 });
    const rng = makeRng(88);

    engine.startEncounter('ENEMY_TRUE_FRESH', save);
    advanceIntroToMenuRoot(engine, save, rng);
    clear100MsLock(engine, save, rng);

    // Submenu CANCEL back to MENU_ROOT
    engine.selectMenuButton('ACT');
    expect(engine.getRenderSnapshot().phase).toBe('SUBMENU_ACT');
    engine.update(STEP, makeInputSnapshot({ justPressed: ['CANCEL'] }), save, rng);
    expect(engine.getRenderSnapshot().phase).toBe('MENU_ROOT');
    clear100MsLock(engine, save, rng);

    const observedSoulModes: string[] = [];
    const expectedFloors = [135, 90, 45, 0, 0];

    // Turns 0..2: FIGHT hits clamped at 135, 90, 45 and execute RED -> BLUE_CYAN -> YELLOW
    // Turn 3: Check (non-lethal) executes GREEN phase 3 wave before Turn 4 FIGHT delivers KO
    for (let turn = 0; turn < 5; turn += 1) {
      if (turn === 3) {
        engine.selectMenuButton('ACT');
        expect(engine.getRenderSnapshot().phase).toBe('SUBMENU_ACT');
        engine.selectSubmenuIndex(0); // ACT_CHECK
        engine.update(STEP, makeInputSnapshot({}), save, rng);
      } else {
        engine.selectMenuButton('FIGHT');
        expect(engine.getRenderSnapshot().phase).toBe('SUBMENU_TARGET');
        engine.selectSubmenuIndex(0);
        engine.update(STEP, makeInputSnapshot({}), save, rng);
        expect(engine.getRenderSnapshot().phase).toBe('FIGHT_TIMING_BAR');

        // Hit all 3 bars near center
        for (let i = 0; i < 120; i += 1) {
          const fb = engine.getRenderSnapshot().fightBar;
          if (fb === null || fb.resolved) {
            break;
          }
          const nextBarX = fb.cursorX - fb.hits.length * 64;
          const hitSoon =
            Math.abs(nextBarX + FIGHT_BAR_SPEED_PX_PER_SEC * STEP - FIGHT_BAR_CENTER_X) <= 10;
          engine.update(
            STEP,
            makeInputSnapshot({ justPressed: hitSoon ? ['CONFIRM'] : [] }),
            save,
            rng,
          );
        }
      }

      // Verify HP never dropped below the current phase floor
      expect(engine.getRenderSnapshot().enemyHp).toBeGreaterThanOrEqual(expectedFloors[turn] ?? 0);

      for (let i = 0; i < 360; i += 1) {
        save.hp = 28; // keep alive across climax waves
        const p = engine.getRenderSnapshot().phase;
        if (p === 'ENEMY_SPEECH_BUBBLE') {
          clear100MsLock(engine, save, rng);
          engine.update(STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
          continue;
        }
        const res = engine.update(STEP, makeInputSnapshot({}), save, rng);
        if (res.phase === 'ENEMY_BULLET_WAVE' && !observedSoulModes.includes(res.soulMode)) {
          observedSoulModes.push(res.soulMode);
        }
        if (res.phase === 'MENU_ROOT' || res.phase === 'BATTLE_END_DEFEAT_ENEMY') {
          break;
        }
      }
      if (engine.getRenderSnapshot().phase === 'MENU_ROOT') {
        clear100MsLock(engine, save, rng);
      }
    }

    expect(engine.getRenderSnapshot().phase).toBe('BATTLE_END_DEFEAT_ENEMY');
    expect(engine.getExtendedSnapshot().outcome).toBe('FINAL_RESOLVED');
    expect(engine.evaluateClimaxEnding(save).id).toBe('ENDING_C');
    expect(observedSoulModes).toEqual(['RED', 'BLUE_CYAN', 'YELLOW', 'GREEN']);

    // Also verify 4-turn straight FIGHT rush runs RED on Turn 0 -> BLUE_CYAN -> YELLOW before Turn 3 KO
    const rushEngine = new BattleEngine();
    const rushSave = makeSave({ weaponId: 'WEAPON_BOOMBOX_DECK', lv: 3, maxHp: 28, hp: 28 });
    const rushRng = makeRng(89);
    rushEngine.startEncounter('ENEMY_TRUE_FRESH', rushSave);
    advanceIntroToMenuRoot(rushEngine, rushSave, rushRng);
    clear100MsLock(rushEngine, rushSave, rushRng);

    const rushModes: string[] = [];
    for (let turn = 0; turn < 4; turn += 1) {
      rushEngine.selectMenuButton('FIGHT');
      rushEngine.selectSubmenuIndex(0);
      rushEngine.update(STEP, makeInputSnapshot({}), rushSave, rushRng);
      for (let i = 0; i < 120; i += 1) {
        const fb = rushEngine.getRenderSnapshot().fightBar;
        if (fb === null || fb.resolved) {
          break;
        }
        const nextBarX = fb.cursorX - fb.hits.length * 64;
        const hitSoon =
          Math.abs(nextBarX + FIGHT_BAR_SPEED_PX_PER_SEC * STEP - FIGHT_BAR_CENTER_X) <= 10;
        rushEngine.update(
          STEP,
          makeInputSnapshot({ justPressed: hitSoon ? ['CONFIRM'] : [] }),
          rushSave,
          rushRng,
        );
      }
      for (let i = 0; i < 360; i += 1) {
        rushSave.hp = 28;
        const p = rushEngine.getRenderSnapshot().phase;
        if (p === 'ENEMY_SPEECH_BUBBLE') {
          clear100MsLock(rushEngine, rushSave, rushRng);
          rushEngine.update(
            STEP,
            makeInputSnapshot({ justPressed: ['CONFIRM'] }),
            rushSave,
            rushRng,
          );
          continue;
        }
        const res = rushEngine.update(STEP, makeInputSnapshot({}), rushSave, rushRng);
        if (res.phase === 'ENEMY_BULLET_WAVE' && !rushModes.includes(res.soulMode)) {
          rushModes.push(res.soulMode);
        }
        if (res.phase === 'MENU_ROOT' || res.phase === 'BATTLE_END_DEFEAT_ENEMY') {
          break;
        }
      }
      if (rushEngine.getRenderSnapshot().phase === 'MENU_ROOT') {
        clear100MsLock(rushEngine, rushSave, rushRng);
      }
    }
    expect(rushEngine.getRenderSnapshot().phase).toBe('BATTLE_END_DEFEAT_ENEMY');
    expect(rushModes).toEqual(['RED', 'BLUE_CYAN', 'YELLOW']);
  });

  it('runs Turn 0 RED through GREEN in order on Pacifist True!Fresh route -> ENDING_A', () => {
    const engine = new BattleEngine();
    const save = makeSave({ hp: 20, maxHp: 20 });
    const rng = makeRng(90);

    engine.startEncounter('ENEMY_TRUE_FRESH', save);
    advanceIntroToMenuRoot(engine, save, rng);
    clear100MsLock(engine, save, rng);

    const observedModes: string[] = [];
    // Turn 0: Un-censor Truth (+35%), Turn 1: Accept Parasite (+35%), Turn 2: Fresh!Ink Assist (+35%), Turn 3: Check (witness GREEN)
    const actIndices = [1, 2, 3, 0];
    for (const actIndex of actIndices) {
      engine.selectMenuButton('ACT');
      engine.selectSubmenuIndex(actIndex);
      engine.update(STEP, makeInputSnapshot({}), save, rng);
      for (let i = 0; i < 360; i += 1) {
        save.hp = 20;
        const p = engine.getRenderSnapshot().phase;
        if (p === 'ENEMY_SPEECH_BUBBLE') {
          clear100MsLock(engine, save, rng);
          engine.update(STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
          continue;
        }
        const res = engine.update(STEP, makeInputSnapshot({}), save, rng);
        if (res.phase === 'ENEMY_BULLET_WAVE' && !observedModes.includes(res.soulMode)) {
          observedModes.push(res.soulMode);
        }
        if (res.phase === 'MENU_ROOT') {
          break;
        }
      }
      clear100MsLock(engine, save, rng);
    }

    expect(observedModes).toEqual(['RED', 'BLUE_CYAN', 'YELLOW', 'GREEN']);
    expect(engine.getRenderSnapshot().canSpare).toBe(true);
    engine.selectMenuButton('MERCY');
    engine.selectSubmenuIndex(0);
    const spareRes = engine.update(STEP, makeInputSnapshot({}), save, rng);
    expect(spareRes.phase).toBe('BATTLE_END_SPARE');
    expect(spareRes.outcome).toBe('FINAL_RESOLVED');
    expect(engine.evaluateClimaxEnding(save).id).toBe('ENDING_A');
  });

  it('reports actual clamped damage and PHASE GUARD for ITEM_EXPLOSIVE_FURBY against True!Fresh phase floors', () => {
    const engine = new BattleEngine();
    const save = makeSave({
      hp: 20,
      maxHp: 20,
      inventory: [
        'ITEM_EXPLOSIVE_FURBY',
        'ITEM_EXPLOSIVE_FURBY',
        'ITEM_EXPLOSIVE_FURBY',
        'ITEM_EXPLOSIVE_FURBY',
      ],
    });
    const rng = makeRng(91);

    engine.startEncounter('ENEMY_TRUE_FRESH', save);
    advanceIntroToMenuRoot(engine, save, rng);
    clear100MsLock(engine, save, rng);

    const runWaveToMenuRoot = (): void => {
      for (let i = 0; i < 360; i += 1) {
        save.hp = 20;
        const p = engine.getRenderSnapshot().phase;
        if (p === 'ENEMY_SPEECH_BUBBLE') {
          clear100MsLock(engine, save, rng);
          engine.update(STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
          continue;
        }
        engine.update(STEP, makeInputSnapshot({}), save, rng);
        if (engine.getRenderSnapshot().phase === 'MENU_ROOT') {
          break;
        }
      }
      clear100MsLock(engine, save, rng);
    };

    // Furby #1: 180 -> 162 (unclamped 18)
    engine.selectMenuButton('ITEM');
    engine.selectSubmenuIndex(0);
    const r1 = engine.update(STEP, makeInputSnapshot({}), save, rng);
    expect(r1.enemyHp).toBe(162);
    expect(engine.getRenderSnapshot().popups.at(-1)?.text).toBe('-18');
    runWaveToMenuRoot();

    // Furby #2: 162 -> 144 (still bossPhase 0 since HP > 135; unclamped 18)
    engine.selectMenuButton('ITEM');
    engine.selectSubmenuIndex(0);
    const r2 = engine.update(STEP, makeInputSnapshot({}), save, rng);
    expect(r2.enemyHp).toBe(144);
    runWaveToMenuRoot();

    // Furby #3: 144 -> 135 (clamped by Phase 0 floor to 9 actual damage!)
    engine.selectMenuButton('ITEM');
    engine.selectSubmenuIndex(0);
    const r3 = engine.update(STEP, makeInputSnapshot({}), save, rng);
    expect(r3.enemyHp).toBe(135);
    const snap3 = engine.getRenderSnapshot();
    expect(snap3.popups.at(-1)?.text).toBe('-9');
    expect(snap3.menuText).toContain('9 confetti damage');
    expect(snap3.menuText).not.toContain('18');
    expect(r3.dialogueLines?.join(' ')).toContain('9 confetti damage');
    expect(r3.dialogueLines?.join(' ')).toContain('phase floor');
    expect(r3.dialogueLines?.join(' ')).not.toContain('18');
    expect(r3.sfxEvents).toContain('SFX_FURBY_POP');
  });

  it('guards BattleEngine.selectSubmenuIndex against NaN, Infinity, negative, and fractional indices while clamping positive out-of-range integers', () => {
    const engine = new BattleEngine();
    const save = makeSave({ hp: 20, maxHp: 20 });
    const rng = makeRng(93);

    engine.startEncounter('ENEMY_SKATER_MOLDSMAL', save);
    advanceIntroToMenuRoot(engine, save, rng);
    clear100MsLock(engine, save, rng);

    engine.selectMenuButton('MERCY');
    expect(engine.getRenderSnapshot().phase).toBe('SUBMENU_MERCY');

    // Invalid indices must be rejected without committing Flee or corrupting submenuCursor
    for (const invalidIndex of [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      -1,
      1.5,
    ]) {
      engine.selectSubmenuIndex(invalidIndex);
      const res = engine.update(STEP, makeInputSnapshot({}), save, rng);
      expect(res.phase).toBe('SUBMENU_MERCY');
      expect(res.outcome).toBeUndefined();
      expect(engine.getRenderSnapshot().submenuCursor).toBe(0);
    }

    // Positive out-of-range integer clamps cleanly to the last valid option (Flee, index 1)
    engine.selectSubmenuIndex(99);
    const fleeRes = engine.update(STEP, makeInputSnapshot({}), save, rng);
    expect(fleeRes.phase).toBe('BATTLE_END_FLEE');
    expect(fleeRes.outcome).toBe('FLED');
  });

  it('emits actual clamped damage popup (CRIT -45 and non-crit -27) instead of raw uncapped damage when FIGHT_TIMING_BAR hits True!Fresh phase floor', () => {
    // 1. Crit burst against 180 HP -> clamped at Phase 0 floor 135 (actualDelta = 45)
    const engine = new BattleEngine();
    const save = makeSave({ weaponId: 'WEAPON_BOOMBOX_DECK', lv: 3, hp: 28, maxHp: 28 });
    const rng = makeRng(104);

    engine.startEncounter('ENEMY_TRUE_FRESH', save);
    advanceIntroToMenuRoot(engine, save, rng);
    clear100MsLock(engine, save, rng);

    engine.selectMenuButton('FIGHT');
    engine.selectSubmenuIndex(0);
    engine.update(STEP, makeInputSnapshot({}), save, rng);
    expect(engine.getRenderSnapshot().phase).toBe('FIGHT_TIMING_BAR');

    for (let i = 0; i < 120; i += 1) {
      const fb = engine.getRenderSnapshot().fightBar;
      if (fb === null || fb.resolved) {
        break;
      }
      const nextBarX = fb.cursorX - fb.hits.length * 64;
      const hitSoon =
        Math.abs(nextBarX + FIGHT_BAR_SPEED_PX_PER_SEC * STEP - FIGHT_BAR_CENTER_X) <= 10;
      engine.update(
        STEP,
        makeInputSnapshot({ justPressed: hitSoon ? ['CONFIRM'] : [] }),
        save,
        rng,
      );
    }

    const snap = engine.getRenderSnapshot();
    expect(snap.phase).toBe('PLAYER_ACTION_RESOLVE');
    expect(snap.enemyHp).toBe(135);
    expect(snap.menuText).toContain('Static mirror braced!');
    expect(snap.popups.at(-1)?.text).toBe('CRIT -45');
    expect(snap.popups.at(-1)?.text).not.toContain('80');
    expect(snap.popups.at(-1)?.text).not.toContain('81');
    expect(snap.popups.at(-1)?.text).not.toContain('85');

    // 2. Non-crit clamped hit: Furby lowers HP 180 -> 162 (still bossPhase 0), then off-center 3-bar FIGHT hits -> clamped to 135 (-27)
    const nonCritEngine = new BattleEngine();
    const nonCritSave = makeSave({
      weaponId: 'WEAPON_BOOMBOX_DECK',
      lv: 3,
      hp: 28,
      maxHp: 28,
      inventory: ['ITEM_EXPLOSIVE_FURBY'],
    });
    const nonCritRng = makeRng(105);

    nonCritEngine.startEncounter('ENEMY_TRUE_FRESH', nonCritSave);
    advanceIntroToMenuRoot(nonCritEngine, nonCritSave, nonCritRng);
    clear100MsLock(nonCritEngine, nonCritSave, nonCritRng);

    nonCritEngine.selectMenuButton('ITEM');
    nonCritEngine.selectSubmenuIndex(0);
    nonCritEngine.update(STEP, makeInputSnapshot({}), nonCritSave, nonCritRng);
    expect(nonCritEngine.getRenderSnapshot().enemyHp).toBe(162);

    for (let i = 0; i < 360; i += 1) {
      nonCritSave.hp = 28;
      const p = nonCritEngine.getRenderSnapshot().phase;
      if (p === 'ENEMY_SPEECH_BUBBLE') {
        clear100MsLock(nonCritEngine, nonCritSave, nonCritRng);
        nonCritEngine.update(
          STEP,
          makeInputSnapshot({ justPressed: ['CONFIRM'] }),
          nonCritSave,
          nonCritRng,
        );
        continue;
      }
      nonCritEngine.update(STEP, makeInputSnapshot({}), nonCritSave, nonCritRng);
      if (nonCritEngine.getRenderSnapshot().phase === 'MENU_ROOT') {
        break;
      }
    }
    clear100MsLock(nonCritEngine, nonCritSave, nonCritRng);
    expect(nonCritEngine.getExtendedSnapshot().bossPhase).toBe(0);

    nonCritEngine.selectMenuButton('FIGHT');
    nonCritEngine.selectSubmenuIndex(0);
    nonCritEngine.update(STEP, makeInputSnapshot({}), nonCritSave, nonCritRng);

    // Hit first two bars near center (+0 px), third bar at +24 px (breaks all-crit -> ~43 raw damage > 27 remaining)
    for (let i = 0; i < 120; i += 1) {
      const fb = nonCritEngine.getRenderSnapshot().fightBar;
      if (fb === null || fb.resolved) {
        break;
      }
      const nextBarX = fb.cursorX - fb.hits.length * 64;
      const targetOffset = fb.hits.length === 2 ? 24 : 0;
      const hitSoon =
        Math.abs(
          nextBarX + FIGHT_BAR_SPEED_PX_PER_SEC * STEP - (FIGHT_BAR_CENTER_X + targetOffset),
        ) <= 10;
      nonCritEngine.update(
        STEP,
        makeInputSnapshot({ justPressed: hitSoon ? ['CONFIRM'] : [] }),
        nonCritSave,
        nonCritRng,
      );
    }

    const nonCritSnap = nonCritEngine.getRenderSnapshot();
    expect(nonCritSnap.phase).toBe('PLAYER_ACTION_RESOLVE');
    expect(nonCritSnap.enemyHp).toBe(135);
    expect(nonCritSnap.menuText).toContain('Static mirror braced!');
    expect(nonCritSnap.popups.at(-1)?.text).toBe('-27');
  });
});
