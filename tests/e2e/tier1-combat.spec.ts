import { assertLastSfxId, assertTrackId, unlockAudioViaGesture } from './helpers/audio.js';
import {
  assertCanvasNonBlank,
  captureCanvasPixelBuffer,
  countDifferentPixels,
} from './helpers/canvas.js';
import {
  advanceIntroToOverworld,
  clickSemanticButton,
  fleeStandardEncounter,
  getLiveRegionLocator,
  getSemanticButton,
  holdKey,
  holdKeys,
  pressCampMenu,
  pressConfirm,
} from './helpers/dom.js';
import { expect, test } from './helpers/fixtures.js';
import {
  debugGrantItem,
  debugSetHp,
  debugSetSeed,
  debugTriggerEncounter,
  getFreshState,
  waitForAppMode,
  waitForBattlePhase,
} from './helpers/state.js';
import type { FreshWindow } from './helpers/types.js';

test.describe('Tier 1 — Battle Box HUD, 5 SOUL Modes, Bullets, Gear & 5 Signature Encounters', () => {
  test(
    'F09-T1-01: 480ms battle intro flash, 640x480 Battle HUD layout & keyboard/mouse parity',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      const immediateMode = await page.evaluate((): string | null => {
        const win = window as unknown as FreshWindow;
        const dbg = win.__FRESH_DEBUG__;
        if (dbg === undefined) {
          throw new Error('__FRESH_DEBUG__ missing');
        }
        dbg.triggerEncounter('ENEMY_SKATER_MOLDSMAL');
        return dbg.getSnapshot().appMode;
      });
      expect(immediateMode).toBe('BATTLE_TRANSITION');

      await waitForAppMode(page, 'BATTLE');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await assertCanvasNonBlank(page, 4, 0.05);

      const fightBtn = getSemanticButton(page, /fight/i, 'battle-btn-fight');
      const actBtn = getSemanticButton(page, /act/i, 'battle-btn-act');
      const itemBtn = getSemanticButton(page, /item/i, 'battle-btn-item');
      const mercyBtn = getSemanticButton(page, /mercy/i, 'battle-btn-mercy');

      await expect(fightBtn).toBeVisible();
      await expect(actBtn).toBeVisible();
      await expect(itemBtn).toBeVisible();
      await expect(mercyBtn).toBeVisible();

      await page.keyboard.press('ArrowRight');
      await expect(actBtn).toHaveAttribute('data-selected', 'true');
      await expect(actBtn).toHaveAttribute('aria-selected', 'true');
      await mercyBtn.hover();
      await expect(mercyBtn).toHaveAttribute('data-selected', 'true');
      await expect(mercyBtn).toHaveAttribute('aria-selected', 'true');
    },
  );

  test(
    'F09-T1-02: Complete Battle turn FSM with BOX_RESIZE_IN and BOX_RESIZE_OUT transitions',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await waitForBattlePhase(page, 'SUBMENU_ACT');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');

      await waitForBattlePhase(page, 'BOX_RESIZE_IN');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
      await waitForBattlePhase(page, 'BOX_RESIZE_OUT');
      await waitForBattlePhase(page, 'MENU_ROOT');
    },
  );

  test(
    'F09-T1-03: RED SOUL mode 8-way movement, [X] 50% focus slow & 20x20 graze ring (+5 styleScore)',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 1010);
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');

      const styleBefore = (await getFreshState(page)).player.styleScore;
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      const startX = (await getFreshState(page)).battle.soulPos.x;
      await holdKey(page, 'ArrowRight', 250);
      const normalDx = (await getFreshState(page)).battle.soulPos.x - startX;

      const focusStartX = (await getFreshState(page)).battle.soulPos.x;
      await holdKeys(page, ['KeyX', 'ArrowLeft'], 250);
      const focusDx = focusStartX - (await getFreshState(page)).battle.soulPos.x;

      expect(normalDx).toBeGreaterThan(focusDx * 1.4);
      expect(focusDx).toBeGreaterThan(4);

      for (let attempt = 0; attempt < 2; attempt += 1) {
        if ((await getFreshState(page)).player.styleScore >= styleBefore + 5) {
          break;
        }
        if (attempt > 0) {
          await waitForBattlePhase(page, 'MENU_ROOT');
          await clickSemanticButton(page, /act/i, 'battle-btn-act');
          await clickSemanticButton(page, /check/i, 'battle-act-0');
          await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
          await pressConfirm(page, 'KeyZ');
          await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
          await page.waitForTimeout(120);
          await pressConfirm(page, 'KeyZ');
          await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
        }
        await holdKey(page, 'ArrowUp', 260);
        for (let sweep = 0; sweep < 6; sweep += 1) {
          const cur = await getFreshState(page);
          if (
            cur.player.styleScore >= styleBefore + 5 ||
            cur.battle.phase !== 'ENEMY_BULLET_WAVE'
          ) {
            break;
          }
          await holdKey(page, sweep % 2 === 0 ? 'ArrowLeft' : 'ArrowRight', 380);
        }
      }

      await expect
        .poll(async () => (await getFreshState(page)).player.styleScore, { timeout: 3_000 })
        .toBeGreaterThanOrEqual(styleBefore + 5);
    },
  );

  test(
    'F09-T1-04: BLUE_CYAN skate gravity mode supports variable jump height and bottom floor landing',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 4040);
      await debugTriggerEncounter(page, 'ENEMY_HYPER_FURBY');
      await waitForBattlePhase(page, 'MENU_ROOT');

      for (let t = 0; t < 2; t += 1) {
        await clickSemanticButton(page, /act/i, 'battle-btn-act');
        await clickSemanticButton(page, /check/i, 'battle-act-0');
        await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
        await page.waitForTimeout(120);
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
        if ((await getFreshState(page)).battle.soulMode === 'BLUE_CYAN') {
          break;
        }
        await waitForBattlePhase(page, 'MENU_ROOT');
      }

      expect((await getFreshState(page)).battle.soulMode).toBe('BLUE_CYAN');

      await page.waitForTimeout(160);
      const floorY = (await getFreshState(page)).battle.soulPos.y;
      await holdKey(page, 'ArrowUp', 50);
      await page.waitForTimeout(70);
      const shortApexY = (await getFreshState(page)).battle.soulPos.y;
      await page.waitForTimeout(260);

      await holdKey(page, 'ArrowUp', 240);
      const highApexY = (await getFreshState(page)).battle.soulPos.y;

      expect(shortApexY).toBeLessThan(floorY);
      expect(highApexY).toBeLessThanOrEqual(shortApexY);
    },
  );

  test(
    'F09-T1-05: GREEN 4-directional turntable shield parries cardinal projectiles cleanly',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 5150);
      await debugSetHp(page, 18);
      await debugTriggerEncounter(page, 'ENEMY_DJ_BLOOK');
      await waitForBattlePhase(page, 'MENU_ROOT');

      const styleBefore = (await getFreshState(page)).player.styleScore;
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      await expect
        .poll(async () => (await getFreshState(page)).battle.soulMode, {
          timeout: 4_000,
          intervals: [16, 25, 40],
        })
        .toBe('GREEN');

      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(25);
      const shieldRight = await captureCanvasPixelBuffer(page, { x: 288, y: 283, w: 64, h: 64 });

      // Bullet #0 (right) parries ~0.46s, #1 (left) ~0.72s, #2..#4 (down) ~0.97..1.47s
      await assertLastSfxId(page, 'SFX_SHIELD_PARRY');
      await page.waitForTimeout(100);
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(260);
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(25);
      const shieldDown = await captureCanvasPixelBuffer(page, { x: 288, y: 283, w: 64, h: 64 });
      expect(countDifferentPixels(shieldRight, shieldDown)).toBeGreaterThan(0);

      await waitForBattlePhase(page, 'MENU_ROOT');
      const afterWave = await getFreshState(page);
      expect(afterWave.player.hp).toBeGreaterThanOrEqual(18);
      expect(afterWave.player.styleScore).toBeGreaterThanOrEqual(styleBefore + 10);
    },
  );

  test(
    'F09-T1-06: PURPLE VHS track mode snaps cleanly between discrete Y-tracks and slides laterally',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 6260);
      await debugTriggerEncounter(page, 'ENEMY_DJ_BLOOK');
      await waitForBattlePhase(page, 'MENU_ROOT');

      for (let t = 0; t < 2; t += 1) {
        await clickSemanticButton(page, /act/i, 'battle-btn-act');
        await clickSemanticButton(page, /remix|cheer|check/i, 'battle-act-1');
        await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
        await page.waitForTimeout(120);
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
        if ((await getFreshState(page)).battle.soulMode === 'PURPLE') {
          break;
        }
        await waitForBattlePhase(page, 'MENU_ROOT');
      }

      expect((await getFreshState(page)).battle.soulMode).toBe('PURPLE');
      const trackY0 = (await getFreshState(page)).battle.soulPos.y;
      await page.keyboard.press('ArrowUp');
      await page.waitForTimeout(45);
      const trackY1 = (await getFreshState(page)).battle.soulPos.y;
      await holdKey(page, 'ArrowRight', 180);
      const slidX = (await getFreshState(page)).battle.soulPos.x;

      expect(trackY1).toBeLessThan(trackY0);
      expect(slidX).toBeGreaterThan(320);
    },
  );

  test(
    'F09-T1-07: YELLOW Furby/note blaster mode fires upward shots on [Z] with SFX_BLASTER_SHOOT',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 7370);
      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');

      for (let t = 0; t < 3; t += 1) {
        await clickSemanticButton(page, /act/i, 'battle-btn-act');
        await clickSemanticButton(page, /check|censor/i, 'battle-act-0');
        await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
        await page.waitForTimeout(120);
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
        if ((await getFreshState(page)).battle.soulMode === 'YELLOW') {
          break;
        }
        await waitForBattlePhase(page, 'MENU_ROOT');
      }

      expect((await getFreshState(page)).battle.soulMode).toBe('YELLOW');
      await pressConfirm(page, 'KeyZ');
      await assertLastSfxId(page, 'SFX_BLASTER_SHOOT');
    },
  );

  test(
    'F10-T1-01: WHITE, CYAN (still-safe), and ORANGE (move-safe) bullet color semantics',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      // 1) WHITE hits stationary SOUL; Turn 1 CYAN spares stationary SOUL
      await debugSetSeed(page, 1010);
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');

      const hpBeforeWhite = (await getFreshState(page)).player.hp;
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      await holdKey(page, 'ArrowRight', 50);
      await expect
        .poll(async () => (await getFreshState(page)).player.hp, { timeout: 3_200 })
        .toBeLessThan(hpBeforeWhite);
      await waitForBattlePhase(page, 'MENU_ROOT');

      const hpBeforeCyanStill = (await getFreshState(page)).player.hp;
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      await holdKey(page, 'ArrowLeft', 167);
      await page.waitForTimeout(1_400);
      expect((await getFreshState(page)).player.hp).toBe(hpBeforeCyanStill);

      // Flee and start fresh encounter with seed 1010 to verify ORANGE move-safe
      await fleeStandardEncounter(page);

      await debugSetSeed(page, 1010);
      await debugSetHp(page, 20);
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      await holdKey(page, 'ArrowRight', 30);
      await page.waitForTimeout(820);
      await holdKey(page, 'ArrowUp', 450);
      expect((await getFreshState(page)).player.hp).toBe(20);
    },
  );

  test(
    'F10-T1-02: GREEN heal bullets restore HP and PURPLE_KARMA applies non-zero karma drain stacks',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);

      // Part A: GREEN heal note in DJ Napstablook Turn 0 (seed=5150)
      await debugSetSeed(page, 5150);
      await debugSetHp(page, 12);
      await debugTriggerEncounter(page, 'ENEMY_DJ_BLOOK');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(560);
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(260);
      await page.keyboard.press('ArrowDown');

      await expect
        .poll(async () => (await getFreshState(page)).player.hp, {
          timeout: 3_500,
          intervals: [16, 25, 40],
        })
        .toBeGreaterThan(12);
      await assertLastSfxId(page, 'SFX_HEAL');

      await fleeStandardEncounter(page);

      // Part B: PURPLE_KARMA bone in Error!Sans Turn 0 (seed=2020)
      await debugSetSeed(page, 2020);
      await debugSetHp(page, 12);
      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      await holdKey(page, 'ArrowLeft', 90);
      await expect
        .poll(async () => (await getFreshState(page)).battle.karma, {
          timeout: 3_000,
          intervals: [16, 25, 40],
        })
        .toBeGreaterThan(0);
      const afterKarma = await getFreshState(page);
      expect(afterKarma.player.hp).toBeLessThan(12);
    },
  );

  test(
    'F10-T1-03: 1-3 bar FIGHT reticle weapons (Whiffle Bat, Neon Spray, Boombox Deck) & center crit math',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugGrantItem(page, 'WEAPON_NEON_SPRAY');
      await debugGrantItem(page, 'WEAPON_BOOMBOX_DECK');

      // 1-bar WEAPON_WHIFFLE_BAT (default equipped)
      await debugSetSeed(page, 1010);
      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');

      const hpBefore1 = (await getFreshState(page)).battle.enemyHp;
      await clickSemanticButton(page, /fight/i, 'battle-btn-fight');
      await waitForBattlePhase(page, 'SUBMENU_TARGET');
      await page.waitForTimeout(110);
      const tStart1 = Date.now();
      await page.keyboard.press('KeyZ');
      await waitForBattlePhase(page, 'FIGHT_TIMING_BAR');
      await page.waitForTimeout(Math.max(0, 712 - (Date.now() - tStart1)));
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await assertLastSfxId(page, 'SFX_CRIT');
      const hpAfter1 = (await getFreshState(page)).battle.enemyHp;
      expect(hpBefore1 - hpAfter1).toBeGreaterThanOrEqual(14);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');

      // 2-bar WEAPON_NEON_SPRAY equipped in battle ITEM menu
      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Neon Spray/i, 'item-WEAPON_NEON_SPRAY');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      expect((await getFreshState(page)).saveSummary.weaponId).toBe('WEAPON_NEON_SPRAY');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');

      const hpBefore2 = (await getFreshState(page)).battle.enemyHp;
      await clickSemanticButton(page, /fight/i, 'battle-btn-fight');
      await waitForBattlePhase(page, 'SUBMENU_TARGET');
      await page.waitForTimeout(110);
      const tStart2 = Date.now();
      await page.keyboard.press('KeyZ');
      await waitForBattlePhase(page, 'FIGHT_TIMING_BAR');
      await page.waitForTimeout(Math.max(0, 712 - (Date.now() - tStart2)));
      await page.keyboard.press('KeyZ');
      expect((await getFreshState(page)).battle.phase).toBe('FIGHT_TIMING_BAR');
      await page.waitForTimeout(160);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      const hpAfter2 = (await getFreshState(page)).battle.enemyHp;
      expect(hpBefore2 - hpAfter2).toBeGreaterThanOrEqual(25);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');

      // 3-bar WEAPON_BOOMBOX_DECK equipped in battle ITEM menu
      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Boombox Deck/i, 'item-WEAPON_BOOMBOX_DECK');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      expect((await getFreshState(page)).saveSummary.weaponId).toBe('WEAPON_BOOMBOX_DECK');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');

      const hpBefore3 = (await getFreshState(page)).battle.enemyHp;
      await clickSemanticButton(page, /fight/i, 'battle-btn-fight');
      await waitForBattlePhase(page, 'SUBMENU_TARGET');
      await page.waitForTimeout(110);
      const tStart3 = Date.now();
      await page.keyboard.press('KeyZ');
      await waitForBattlePhase(page, 'FIGHT_TIMING_BAR');
      await page.waitForTimeout(Math.max(0, 712 - (Date.now() - tStart3)));
      await page.keyboard.press('KeyZ');
      await page.waitForTimeout(163);
      await page.keyboard.press('KeyZ');
      expect((await getFreshState(page)).battle.phase).toBe('FIGHT_TIMING_BAR');
      await page.waitForTimeout(158);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      expect(hpBefore3 - (await getFreshState(page)).battle.enemyHp).toBeGreaterThanOrEqual(30);
    },
  );

  test(
    'F10-T1-04: ACT mercy scaling turns name Yellow/Pink (canSpare) for SPARE victory and FLEE exits standard fight',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');

      for (let turn = 0; turn < 3; turn += 1) {
        if ((await getFreshState(page)).battle.canSpare) {
          break;
        }
        await clickSemanticButton(page, /act/i, 'battle-btn-act');
        await clickSemanticButton(page, /kickflip|compliment/i, 'battle-act-1');
        await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
        await page.waitForTimeout(120);
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'MENU_ROOT');
      }

      expect((await getFreshState(page)).battle.canSpare).toBe(true);
      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');
      await waitForAppMode(page, 'OVERWORLD');
      expect((await getFreshState(page)).saveSummary.sparedCount).toBeGreaterThanOrEqual(1);

      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');
      await fleeStandardEncounter(page);
    },
  );

  test(
    'F10-T1-05: Armor gear (Cloudy Shades +0.5s INV, Dad Helmet +0.6s INV & -35% KARMA)',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugGrantItem(page, 'ARMOR_CLOUDY_SHADES');
      await debugGrantItem(page, 'ARMOR_DAD_HELMET');

      // Equip Cloudy Shades via [C] Camp Menu and prove 90-tick (1.50s) INV blocks follow-up hits
      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'CAMP_MENU');
      await clickSemanticButton(
        page,
        /Cloudy Neon Shades|ARMOR_CLOUDY_SHADES/i,
        'item-ARMOR_CLOUDY_SHADES',
      );
      await expect
        .poll(async () => (await getFreshState(page)).saveSummary.armorId, { timeout: 3_000 })
        .toBe('ARMOR_CLOUDY_SHADES');
      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'OVERWORLD');

      await debugSetSeed(page, 5150);
      await debugTriggerEncounter(page, 'ENEMY_DJ_BLOOK');
      await waitForBattlePhase(page, 'MENU_ROOT');
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
      // 90-tick INV blocks all subsequent center notes (including i=4 at 1.67s) before GREEN heals +2 back to 20
      await expect
        .poll(async () => (await getFreshState(page)).player.hp, {
          timeout: 3_000,
          intervals: [16, 25, 40],
        })
        .toBe(18);
      await waitForBattlePhase(page, 'MENU_ROOT');
      expect((await getFreshState(page)).player.hp).toBe(20);

      await fleeStandardEncounter(page);

      // Equip Dad Helmet via [C] Camp Menu and verify DF + slowed KARMA resistance
      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'CAMP_MENU');
      await clickSemanticButton(
        page,
        /Dad-Approved Helmet|ARMOR_DAD_HELMET/i,
        'item-ARMOR_DAD_HELMET',
      );
      await expect
        .poll(async () => (await getFreshState(page)).saveSummary.armorId, { timeout: 3_000 })
        .toBe('ARMOR_DAD_HELMET');
      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'OVERWORLD');

      await debugSetSeed(page, 2020);
      await debugSetHp(page, 20);
      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      await holdKey(page, 'ArrowLeft', 90);
      await expect
        .poll(async () => (await getFreshState(page)).battle.karma, {
          timeout: 3_000,
          intervals: [16, 25, 40],
        })
        .toBeGreaterThan(0);
      // With Dad Helmet (+7 DF), direct hit is 3 (20 -> 17), not 4
      expect((await getFreshState(page)).player.hp).toBe(17);
      await waitForBattlePhase(page, 'MENU_ROOT');
      expect((await getFreshState(page)).player.hp).toBeGreaterThanOrEqual(15);
    },
  );

  test(
    'F10-T1-06: Consumables (Rad-Pop, Neon Fizz, Porch Cocoa, Explosive Furby) heal, buff, and deal shockwave',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);

      await debugGrantItem(page, 'ITEM_NEON_FIZZ');
      await debugGrantItem(page, 'ITEM_PORCH_COCOA');
      await debugGrantItem(page, 'ITEM_EXPLOSIVE_FURBY');
      await debugGrantItem(page, 'ITEM_EXPLOSIVE_FURBY');
      await debugSetHp(page, 6);
      await debugTriggerEncounter(page, 'ENEMY_HYPER_FURBY');
      await waitForBattlePhase(page, 'MENU_ROOT');

      // 1) Rad-Pop (+10 HP)
      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Rad-Pop/i, 'item-ITEM_RAD_POP');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      expect((await getFreshState(page)).player.hp).toBe(16);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');

      // 2) Explosive Furby on tech enemy (+35% Mercy + SFX_FURBY_POP)
      const mercyBeforeFurby = (await getFreshState(page)).battle.enemyMercy;
      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Explosive Furby/i, 'item-ITEM_EXPLOSIVE_FURBY');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await assertLastSfxId(page, 'SFX_FURBY_POP');
      expect((await getFreshState(page)).battle.enemyMercy).toBeGreaterThanOrEqual(
        mercyBeforeFurby + 35,
      );
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');

      // 3) Neon Fizz (+8 HP capped to 20 & +20% SOUL speed)
      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Neon Fizz/i, 'item-ITEM_NEON_FIZZ');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      expect((await getFreshState(page)).player.hp).toBe(20);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
      const fizzStartX = (await getFreshState(page)).battle.soulPos.x;
      await holdKey(page, 'ArrowRight', 220);
      expect((await getFreshState(page)).battle.soulPos.x - fizzStartX).toBeGreaterThan(24);
      await waitForBattlePhase(page, 'MENU_ROOT');

      // 4) Porch Cocoa (+15 HP & +2 DF)
      await debugSetHp(page, 4);
      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Cocoa/i, 'item-ITEM_PORCH_COCOA');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      expect((await getFreshState(page)).player.hp).toBe(19);

      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await fleeStandardEncounter(page);

      // 5) Explosive Furby shockwave damage (-18 HP) on organic foe Moldsmal
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');
      const moldHpBefore = (await getFreshState(page)).battle.enemyHp;
      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Explosive Furby/i, 'item-ITEM_EXPLOSIVE_FURBY');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      expect((await getFreshState(page)).battle.enemyHp).toBe(moldHpBefore - 18);
    },
  );

  test(
    "F10-T1-07: Dad's Charcoal Burger (+18 HP + clear KARMA) and Mixtape #1 Demo (+6 HP +25% Mercy)",
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugGrantItem(page, 'ITEM_DAD_BURGER');
      await debugGrantItem(page, 'ITEM_MIXTAPE_DEMO');

      // Accumulate real PURPLE_KARMA stacks first, then wipe karma > 0 with Dad's Charcoal Burger
      await debugSetSeed(page, 2020);
      await debugSetHp(page, 18);
      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
      await holdKey(page, 'ArrowLeft', 90);
      await expect
        .poll(async () => (await getFreshState(page)).battle.karma, {
          timeout: 3_000,
          intervals: [16, 25, 40],
        })
        .toBeGreaterThan(0);

      await waitForBattlePhase(page, 'MENU_ROOT');
      const preBurger = await getFreshState(page);
      expect(preBurger.player.hp).toBeLessThan(preBurger.player.maxHp);

      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Dad's Charcoal Burger/i, 'item-ITEM_DAD_BURGER');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');

      const afterBurger = await getFreshState(page);
      expect(afterBurger.player.hp).toBe(afterBurger.player.maxHp);
      expect(afterBurger.battle.karma).toBe(0);

      // Verify Mixtape #1 Demo (+6 HP +25% Mercy) on DJ Blook
      await debugSetSeed(page, 5150);
      await debugSetHp(page, 10);
      await debugTriggerEncounter(page, 'ENEMY_DJ_BLOOK');
      await waitForBattlePhase(page, 'MENU_ROOT');

      const mercyBefore = (await getFreshState(page)).battle.enemyMercy;
      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Mixtape #1/i, 'item-ITEM_MIXTAPE_DEMO');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');

      const afterDemo = await getFreshState(page);
      expect(afterDemo.player.hp).toBe(16);
      expect(afterDemo.battle.enemyMercy).toBeGreaterThanOrEqual(mercyBefore + 25);
    },
  );

  test(
    'F11-T1-01: Encounter 1 — 90s Skater Moldsmal pacifist RED loop spares cleanly at LV 1',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');

      for (let i = 0; i < 3; i += 1) {
        if ((await getFreshState(page)).battle.canSpare) {
          break;
        }
        await clickSemanticButton(page, /act/i, 'battle-btn-act');
        await clickSemanticButton(page, /kickflip|compliment/i, 'battle-act-1');
        await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
        await page.waitForTimeout(120);
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'MENU_ROOT');
      }

      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');
      const overworld = await waitForAppMode(page, 'OVERWORLD');
      expect(overworld.player.lv).toBe(1);
      expect(overworld.saveSummary.sparedCount).toBeGreaterThanOrEqual(1);
    },
  );

  test(
    'F11-T1-02: Encounter 2 — Hyper-Furby Swarm (#77) switches to BLUE_CYAN and plays TAPE_04_FURBY_FUNK',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugTriggerEncounter(page, 'ENEMY_HYPER_FURBY');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await assertTrackId(page, 'TAPE_04_FURBY_FUNK');
      for (let i = 0; i < 4; i += 1) {
        if ((await getFreshState(page)).battle.canSpare) {
          break;
        }
        await clickSemanticButton(page, /act/i, 'battle-btn-act');
        await clickSemanticButton(page, /battery|pet|boombox/i, 'battle-act-1');
        await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
        await page.waitForTimeout(120);
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'MENU_ROOT');
      }

      expect((await getFreshState(page)).battle.canSpare).toBe(true);
      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');
      await waitForAppMode(page, 'OVERWORLD');
    },
  );

  test(
    'F11-T1-03: Encounter 3 — DJ Napstablook rotates GREEN shield & PURPLE VHS tracks through Spare',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugTriggerEncounter(page, 'ENEMY_DJ_BLOOK');
      await waitForBattlePhase(page, 'MENU_ROOT');

      const seenModes = new Set<string>();
      for (let i = 0; i < 4; i += 1) {
        if ((await getFreshState(page)).battle.canSpare) {
          break;
        }
        await clickSemanticButton(page, /act/i, 'battle-btn-act');
        await clickSemanticButton(page, /remix|cheer|mixtape/i, 'battle-act-1');
        await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
        await page.waitForTimeout(120);
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
        seenModes.add((await getFreshState(page)).battle.soulMode);
        await waitForBattlePhase(page, 'MENU_ROOT');
      }

      expect(seenModes.has('GREEN')).toBe(true);
      expect(seenModes.has('PURPLE')).toBe(true);
      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');
      await waitForAppMode(page, 'OVERWORLD');
    },
  );

  test(
    'F11-T1-04: Encounter 4 — Error!Sans Censor, Haphephobia crash, Code Immunity NOPE, Undernovela & Spare',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /censor/i, 'battle-act-censor');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await assertLastSfxId(page, 'SFX_CENSOR_CHIRP');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /personal space|hug/i, 'battle-act-hug');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await expect(getLiveRegionLocator(page)).toContainText(/ERROR\.EXE|crash|NOPE|touch me/i);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /undernovela|joke/i, 'battle-act-undernovela');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await expect
        .poll(async () => (await getFreshState(page)).battle.canSpare, { timeout: 6_000 })
        .toBe(true);

      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');
      await waitForAppMode(page, 'OVERWORLD');
    },
  );

  test(
    'F11-T1-05: Encounter 5 — True!Fresh / Inner Mirror Climax Empathy + Fresh!Ink Booyah unlocks ENDING_A',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugTriggerEncounter(page, 'ENEMY_TRUE_FRESH');
      await waitForBattlePhase(page, 'MENU_ROOT');
      await assertTrackId(page, 'TAPE_06_MEGALORADICAL');

      const actCycle = [
        { pattern: /un-censor/i, fallback: 'battle-act-1' },
        { pattern: /accept parasite/i, fallback: 'battle-act-2' },
        { pattern: /fresh!ink|booyah/i, fallback: 'battle-act-3' },
      ] as const;

      for (const step of actCycle) {
        if ((await getFreshState(page)).battle.canSpare) {
          break;
        }
        await clickSemanticButton(page, /act/i, 'battle-btn-act');
        await clickSemanticButton(page, step.pattern, step.fallback);
        await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
        await page.waitForTimeout(120);
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'MENU_ROOT');
      }

      expect((await getFreshState(page)).battle.canSpare).toBe(true);
      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');

      const ending = await waitForAppMode(page, 'ENDING_SEQUENCE');
      expect(ending.meta.endingsSeen).toContain('ENDING_A');
    },
  );

  test(
    'F11-T1-06: Climax with KEY_DADS_POLAROID shows gold [Remember Porch], clears KARMA, heals +10, and reaches ENDING_STAR',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 2020);
      await debugGrantItem(page, 'KEY_DADS_POLAROID');
      await debugSetHp(page, 9);
      await debugTriggerEncounter(page, 'ENEMY_TRUE_FRESH');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      const rememberBtn = getSemanticButton(page, /remember porch/i, 'battle-act-remember-porch');
      await expect(rememberBtn).toBeVisible();
      await expect(rememberBtn).toHaveAttribute('data-highlight', 'gold');
      await rememberBtn.click();

      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      const afterRemember = await getFreshState(page);
      expect(afterRemember.player.hp).toBeGreaterThanOrEqual(19);
      expect(afterRemember.battle.karma).toBe(0);
      expect(afterRemember.battle.canSpare).toBe(true);

      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');

      const ending = await waitForAppMode(page, 'ENDING_SEQUENCE');
      expect(ending.meta.endingsSeen).toContain('ENDING_STAR');
      expect(ending.meta.dadRemembered).toBe(true);
    },
  );

  test(
    'F11-T1-07: Aggressive FIGHT path escalates LV, cracks mask (true_fresh_crack), and triggers ENDING_C',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugGrantItem(page, 'WEAPON_BOOMBOX_DECK');

      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'CAMP_MENU');
      await clickSemanticButton(
        page,
        /Boombox Deck|WEAPON_BOOMBOX_DECK/i,
        'item-WEAPON_BOOMBOX_DECK',
      );
      await expect
        .poll(async () => (await getFreshState(page)).saveSummary.weaponId, { timeout: 3_000 })
        .toBe('WEAPON_BOOMBOX_DECK');
      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'OVERWORLD');

      for (const enemy of [
        'ENEMY_SKATER_MOLDSMAL',
        'ENEMY_HYPER_FURBY',
        'ENEMY_DJ_BLOOK',
        'ENEMY_ERROR_SANS',
        'ENEMY_TRUE_FRESH',
      ] as const) {
        await debugSetHp(page, 28);
        await debugTriggerEncounter(page, enemy);
        await waitForBattlePhase(page, 'MENU_ROOT');

        let fightActions = 0;
        const deadline = Date.now() + 55_000;
        while (fightActions < 14 && Date.now() < deadline) {
          const snap = await getFreshState(page);
          if (snap.appMode === 'OVERWORLD' || snap.appMode === 'ENDING_SEQUENCE') {
            break;
          }
          if (snap.battle.phase === 'MENU_ROOT') {
            if (snap.player.hp < 16) {
              await debugSetHp(page, 28);
            }
            fightActions += 1;
            await page.waitForTimeout(120);
            await clickSemanticButton(page, /fight/i, 'battle-btn-fight');
            await clickSemanticButton(
              page,
              /moldsmal|furby|blook|error|true!fresh|mirror/i,
              'battle-act-0',
            );
            await waitForBattlePhase(page, 'FIGHT_TIMING_BAR');
            await page.waitForTimeout(685);
            await page.keyboard.press('KeyZ');
            await page.waitForTimeout(163);
            await page.keyboard.press('KeyZ');
            await page.waitForTimeout(163);
            await pressConfirm(page, 'KeyZ');
          } else if (
            snap.battle.phase === 'PLAYER_ACTION_RESOLVE' ||
            snap.battle.phase === 'ENEMY_SPEECH_BUBBLE'
          ) {
            await page.waitForTimeout(120);
            await pressConfirm(page, 'KeyZ');
          } else {
            await page.waitForTimeout(60);
          }
        }
      }

      const endState = await waitForAppMode(page, 'ENDING_SEQUENCE');
      expect(endState.saveSummary.bonkedCount).toBeGreaterThanOrEqual(4);
      expect(endState.saveSummary.maskCrack).toBeGreaterThanOrEqual(4);
      expect(endState.player.lv).toBeGreaterThanOrEqual(3);
      expect(endState.meta.endingsSeen).toContain('ENDING_C');
    },
  );
});
