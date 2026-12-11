import { assertLastSfxId, assertTrackId, unlockAudioViaGesture } from './helpers/audio.js';
import {
  advanceIntroToOverworld,
  clickSemanticButton,
  getDialogueBoxLocator,
  getLiveRegionLocator,
  getSemanticButton,
  holdKey,
  holdKeys,
  pressBoombox,
  pressCampMenu,
  pressConfirm,
} from './helpers/dom.js';
import { expect, test } from './helpers/fixtures.js';
import {
  createDefaultSaveData,
  debugGrantItem,
  debugSetHp,
  debugSetSeed,
  debugTriggerEncounter,
  debugUnlockAllTapes,
  debugWarp,
  getFreshState,
  seedSaveData,
  waitForAppMode,
  waitForBattlePhase,
} from './helpers/state.js';

test.describe('Tier 2 — Battle FSM, SOUL Bounds, Bullets, Inventory & Boss Boundaries', () => {
  test(
    'F09-T2-01: 100ms anti-mash transition guard drops premature [Z] inputs on MENU_ROOT and ENEMY_SPEECH_BUBBLE',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');

      await expect
        .poll(async () => (await getFreshState(page)).battle.phase, {
          intervals: [10, 10, 10],
          timeout: 4_000,
        })
        .toBe('MENU_ROOT');

      await pressConfirm(page, 'KeyZ');
      expect((await getFreshState(page)).battle.phase).toBe('MENU_ROOT');

      await page.waitForTimeout(130);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'SUBMENU_TARGET');

      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'FIGHT_TIMING_BAR');

      await expect
        .poll(async () => (await getFreshState(page)).battle.phase, {
          intervals: [10, 10, 10],
          timeout: 4_000,
        })
        .toBe('ENEMY_SPEECH_BUBBLE');

      await pressConfirm(page, 'KeyZ');
      expect((await getFreshState(page)).battle.phase).toBe('ENEMY_SPEECH_BUBBLE');

      await page.waitForTimeout(130);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'BOX_RESIZE_IN');
    },
  );

  test(
    'F09-T2-02: Simultaneous opposite keys yield 0px SOUL drift and diagonal obeys 1/sqrt(2) cap',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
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

      const start = (await getFreshState(page)).battle.soulPos;
      await holdKeys(page, ['ArrowLeft', 'ArrowRight'], 250);
      await holdKeys(page, ['ArrowUp', 'ArrowDown'], 250);
      const afterOpposite = (await getFreshState(page)).battle.soulPos;
      expect(afterOpposite.x).toBe(start.x);
      expect(afterOpposite.y).toBe(start.y);

      await holdKeys(page, ['ArrowRight', 'ArrowDown'], 250);
      const afterDiag = (await getFreshState(page)).battle.soulPos;
      const dist = Math.hypot(afterDiag.x - start.x, afterDiag.y - start.y);
      expect(dist).toBeGreaterThan(15);
      expect(dist).toBeLessThanOrEqual(42);
    },
  );

  test(
    'F09-T2-03: Bullet Board wall clamp keeps SOUL inside arena bounds under corner hold',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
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

      await holdKeys(page, ['ArrowLeft', 'ArrowUp'], 1200);
      const clamped = (await getFreshState(page)).battle.soulPos;
      expect(clamped.x).toBeGreaterThanOrEqual(235);
      expect(clamped.x).toBeLessThanOrEqual(246);
      expect(clamped.y).toBeGreaterThanOrEqual(250);
      expect(clamped.y).toBeLessThanOrEqual(262);
    },
  );

  test(
    'F09-T2-04: [X] submenu cancel returns to MENU_ROOT and empty ITEM bag handles gracefully',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await seedSaveData(page, createDefaultSaveData({ inventory: [] }));

      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      await waitForAppMode(page, 'OVERWORLD');
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await waitForBattlePhase(page, 'SUBMENU_ACT');
      await page.keyboard.press('KeyX');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await page.waitForTimeout(80);
      expect((await getFreshState(page)).battle.phase).toBe('MENU_ROOT');
      await assertLastSfxId(page, 'SFX_MENU_CANCEL');
      await expect(getLiveRegionLocator(page)).toContainText(/empty|fanny pack/i);
    },
  );

  test(
    'F09-T2-05: Fixed-step dt <= 66.7ms clamp inside ENEMY_BULLET_WAVE prevents SOUL teleportation',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.addInitScript(() => {
        const origRaf = window.requestAnimationFrame.bind(window);
        let offset = 0;
        const win = window as unknown as { __BATTLE_STALL__?: (ms: number) => void };
        win.__BATTLE_STALL__ = (ms: number) => {
          offset += ms;
        };
        window.requestAnimationFrame = (cb: FrameRequestCallback): number => {
          return origRaf((ts) => cb(ts + offset));
        };
      });

      await page.goto('/');
      await advanceIntroToOverworld(page);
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

      const pos0 = (await getFreshState(page)).battle.soulPos;
      await page.keyboard.down('ArrowRight');
      await page.evaluate(() => {
        const win = window as unknown as { __BATTLE_STALL__?: (ms: number) => void };
        win.__BATTLE_STALL__?.(500);
      });
      await page.waitForTimeout(80);
      await page.keyboard.up('ArrowRight');

      const pos1 = (await getFreshState(page)).battle.soulPos;
      expect(pos1.x - pos0.x).toBeGreaterThan(0);
      expect(pos1.x - pos0.x).toBeLessThanOrEqual(26);
    },
  );

  test(
    'F09-T2-06: GREEN unshielded hit takes damage and PURPLE VHS track index clamps within valid tracks',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 5150);
      await debugSetHp(page, 20);
      await debugTriggerEncounter(page, 'ENEMY_DJ_BLOOK');
      await waitForBattlePhase(page, 'MENU_ROOT');

      // Turn 0 (GREEN): aim shield UP while Bullet #1 arrives from RIGHT -> unshielded hit takes damage
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
      expect((await getFreshState(page)).battle.soulMode).toBe('GREEN');

      await page.keyboard.press('ArrowUp');
      await expect
        .poll(async () => (await getFreshState(page)).player.hp, { timeout: 3_000 })
        .toBeLessThan(20);
      await waitForBattlePhase(page, 'MENU_ROOT');

      // Turn 1 (PURPLE): verify track index clamping at top (280) and bottom (350)
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /remix|check/i, 'battle-act-1');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
      expect((await getFreshState(page)).battle.soulMode).toBe('PURPLE');

      for (let i = 0; i < 6; i += 1) {
        await page.keyboard.press('ArrowUp');
        await page.waitForTimeout(25);
      }
      const topPos = (await getFreshState(page)).battle.soulPos;
      await page.keyboard.press('ArrowUp');
      await page.waitForTimeout(25);
      const topClamped = (await getFreshState(page)).battle.soulPos;
      expect(topClamped.y).toBe(topPos.y);
      expect(topPos.y).toBeGreaterThanOrEqual(270);
      expect(topPos.y).toBeLessThanOrEqual(290);

      for (let i = 0; i < 6; i += 1) {
        await page.keyboard.press('ArrowDown');
        await page.waitForTimeout(25);
      }
      const botPos = (await getFreshState(page)).battle.soulPos;
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(25);
      const botClamped = (await getFreshState(page)).battle.soulPos;
      expect(botClamped.y).toBe(botPos.y);
      expect(botPos.y).toBeGreaterThan(topPos.y);
      expect(botPos.y).toBeGreaterThanOrEqual(340);
      expect(botPos.y).toBeLessThanOrEqual(360);
    },
  );

  test(
    'F10-T2-01: PURPLE_KARMA non-lethal floor stops draining at >= 1 HP without direct hit',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 2020);
      await debugSetHp(page, 6);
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

      // Take PURPLE_KARMA hit at x=309 (6 -> 2 HP, karma = 2), then move right to avoid other bullets
      await holdKey(page, 'ArrowLeft', 90);
      await expect
        .poll(async () => (await getFreshState(page)).battle.karma, {
          timeout: 3_000,
          intervals: [16, 25, 40],
        })
        .toBeGreaterThan(0);

      await holdKey(page, 'ArrowRight', 180);
      await expect
        .poll(async () => (await getFreshState(page)).battle.karma, { timeout: 4_000 })
        .toBe(0);

      const state = await getFreshState(page);
      expect(state.appMode).toBe('BATTLE');
      expect(state.player.hp).toBe(1);
    },
  );

  test(
    'F10-T2-02: Invulnerability ticks (invTicks) ignore multi-bullet overlap burst within single frame window',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugGrantItem(page, 'ARMOR_CLOUDY_SHADES');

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
      await debugSetHp(page, 20);
      await debugTriggerEncounter(page, 'ENEMY_DJ_BLOOK');
      await waitForBattlePhase(page, 'MENU_ROOT');

      // Turn 0 (GREEN) sends 4 center notes across 0.66s..1.67s; 90-tick INV blocks i=1..4 after first -2 hit before GREEN heals +2
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      await page.keyboard.press('ArrowUp');
      await expect
        .poll(async () => (await getFreshState(page)).player.hp, {
          timeout: 3_000,
          intervals: [16, 25, 40],
        })
        .toBe(18);
      await waitForBattlePhase(page, 'MENU_ROOT');
      expect((await getFreshState(page)).player.hp).toBe(20);
    },
  );

  test(
    'F10-T2-03: FIGHT timing bar full sweep miss deals 0 damage and transitions to ENEMY_SPEECH_BUBBLE',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');

      const hpBefore = (await getFreshState(page)).battle.enemyHp;
      await clickSemanticButton(page, /fight/i, 'battle-btn-fight');
      await clickSemanticButton(page, /moldsmal/i, 'battle-act-0');
      await waitForBattlePhase(page, 'FIGHT_TIMING_BAR');

      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await assertLastSfxId(page, 'SFX_MISS');
      expect((await getFreshState(page)).battle.enemyHp).toBe(hpBefore);
    },
  );

  test(
    'F10-T2-04: Premature SPARE (!canSpare) and Boss FLEE refusal keep battle active cleanly',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
      expect((await getFreshState(page)).battle.active).toBe(true);

      await waitForBattlePhase(page, 'MENU_ROOT');
      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      const bossFleeBtn = getSemanticButton(page, /flee/i, 'battle-mercy-flee').first();
      await expect(bossFleeBtn).toBeVisible();
      await expect(bossFleeBtn).toHaveAttribute('aria-disabled', 'true');
      await bossFleeBtn.click({ force: true });
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await assertLastSfxId(page, 'SFX_ERROR_GLITCH');
      expect((await getFreshState(page)).battle.active).toBe(true);
    },
  );

  test(
    'F10-T2-05: 8/8 full inventory prevents silent overwrite on Dad Porch Grill burger pickup',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await seedSaveData(
        page,
        createDefaultSaveData({
          roomId: 'ROOM_DAD_PORCH',
          x: 352,
          y: 126,
          facing: 'down',
          inventory: [
            'ITEM_RAD_POP',
            'ITEM_RAD_POP',
            'ITEM_RAD_POP',
            'ITEM_RAD_POP',
            'ITEM_RAD_POP',
            'ITEM_RAD_POP',
            'ITEM_RAD_POP',
            'ITEM_RAD_POP',
          ],
        }),
      );

      await page.goto('/');
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      await waitForAppMode(page, 'OVERWORLD');

      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await clickSemanticButton(page, /burger|grill/i, 'btn-dad-burger');
      await expect(getDialogueBoxLocator(page)).toContainText(/full|8|room|packed|fanny pack/i);

      const state = await getFreshState(page);
      expect(state.saveSummary.inventory).toHaveLength(8);
      expect(state.saveSummary.inventory).not.toContain('ITEM_DAD_BURGER');
    },
  );

  test(
    'F10-T2-06: Max-HP heal clamps at maxHp and Key Items (Polaroid, Badge) resist DROP/destruction',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await seedSaveData(
        page,
        createDefaultSaveData({
          hp: 20,
          maxHp: 20,
          inventory: ['ITEM_RAD_POP', 'KEY_DADS_POLAROID', 'KEY_RAD_SON_BADGE'],
          dadState: {
            discovered: true,
            visits: 3,
            jokesHeard: ['JOKE_01', 'JOKE_02', 'JOKE_03'],
            affection: 3,
            hasPolaroid: true,
            hasHelmet: true,
            hasBadge: true,
          },
        }),
      );

      await page.goto('/');
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      await waitForAppMode(page, 'OVERWORLD');

      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'CAMP_MENU');
      await clickSemanticButton(page, /Rad-Pop/i, 'item-ITEM_RAD_POP');
      await expect
        .poll(async () => (await getFreshState(page)).saveSummary.inventory.length, {
          timeout: 3_000,
        })
        .toBe(2);
      expect((await getFreshState(page)).player.hp).toBe(20);

      await clickSemanticButton(page, /Polaroid/i, 'item-KEY_DADS_POLAROID');
      const dropBtn = page
        .getByTestId('camp-drop-btn')
        .or(page.getByRole('button', { name: /drop/i }))
        .first();
      await expect(dropBtn).toBeVisible();
      await expect(dropBtn).toBeDisabled();

      await clickSemanticButton(page, /Rad Son Badge|Badge/i, 'item-KEY_RAD_SON_BADGE');
      await expect(dropBtn).toBeDisabled();

      const after = await getFreshState(page);
      expect(after.saveSummary.inventory).toContain('KEY_DADS_POLAROID');
      expect(after.saveSummary.inventory).toContain('KEY_RAD_SON_BADGE');
    },
  );

  test(
    'F10-T2-07: Minimum 1 damage floor applies on direct WHITE hit even with maximum DF buffs',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugGrantItem(page, 'ARMOR_DAD_HELMET');
      await debugGrantItem(page, 'ITEM_PORCH_COCOA');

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

      await debugSetSeed(page, 1010);
      await debugSetHp(page, 20);
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Cocoa/i, 'item-ITEM_PORCH_COCOA');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      // Bullet #2 (WHITE) hits stationary (320, 315) at ~1.17s -> max(1, 4 - round(19/5)) = 1 damage (20 -> 19)
      await expect
        .poll(async () => (await getFreshState(page)).player.hp, { timeout: 3_500 })
        .toBe(19);
    },
  );

  test(
    'F11-T2-01: Error!Sans haphephobia stun cooldown prevents infinite consecutive stun-lock',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /personal space|hug/i, 'battle-act-hug');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await expect(getLiveRegionLocator(page)).toContainText(/ERROR\.EXE|touch me/i);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /personal space|hug/i, 'battle-act-hug');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await expect(getDialogueBoxLocator(page)).toContainText(/stunlock|three feet|strings|nope/i);
    },
  );

  test(
    'F11-T2-02: [ACT -> Remember Porch] is strictly absent when hasPolaroid === false',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      expect((await getFreshState(page)).dadState.hasPolaroid).toBe(false);

      await debugTriggerEncounter(page, 'ENEMY_TRUE_FRESH');
      await waitForBattlePhase(page, 'MENU_ROOT');
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await waitForBattlePhase(page, 'SUBMENU_ACT');

      await expect(getSemanticButton(page, /remember porch/i)).toHaveCount(0);
    },
  );

  test(
    'F11-T2-03: Swapping to TAPE_05_PORCH_LIGHT during Error!Sans encounter reacts safely without crashing FSM',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugUnlockAllTapes(page);
      await debugWarp(page, 'ROOM_ANTI_VOID', 300, 240);

      await pressBoombox(page);
      await clickSemanticButton(page, /TAPE 05|PORCH LIGHT/i, 'tape-TAPE_05_PORCH_LIGHT');
      await assertTrackId(page, 'TAPE_05_PORCH_LIGHT');
      await pressConfirm(page, 'KeyZ');

      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');
      await assertLastSfxId(page, 'SFX_ERROR_GLITCH');
      await expect(getLiveRegionLocator(page)).toContainText(/COZY SIGNAL|DELETE IT/i);
      const state = await getFreshState(page);
      expect(state.appMode).toBe('BATTLE');
      expect(state.battle.active).toBe(true);
    },
  );

  test(
    'F11-T2-04: Error!Sans refuses Mixtape #1 Demo Mercy shortcut while still healing +6 HP',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugGrantItem(page, 'ITEM_MIXTAPE_DEMO');
      await debugSetHp(page, 10);
      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');

      const mercyBefore = (await getFreshState(page)).battle.enemyMercy;
      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Mixtape #1/i, 'item-ITEM_MIXTAPE_DEMO');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');

      const after = await getFreshState(page);
      expect(after.player.hp).toBe(16);
      expect(after.battle.enemyMercy).toBe(mercyBefore);
    },
  );

  test(
    'F11-T2-05: High-crit Boombox Deck burst enforces Climax phase transition cleanly before KO',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      test.setTimeout(60_000);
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

      await debugTriggerEncounter(page, 'ENEMY_TRUE_FRESH');
      await waitForBattlePhase(page, 'MENU_ROOT');

      for (const expectedFloor of [135, 90, 45] as const) {
        for (let swing = 0; swing < 3; swing += 1) {
          await debugSetHp(page, 20);
          await clickSemanticButton(page, /fight/i, 'battle-btn-fight');
          await waitForBattlePhase(page, 'SUBMENU_TARGET');
          await page.waitForTimeout(110);
          const tStart = Date.now();
          await page.keyboard.press('KeyZ');
          await waitForBattlePhase(page, 'FIGHT_TIMING_BAR');
          await page.waitForTimeout(Math.max(0, 712 - (Date.now() - tStart)));
          await page.keyboard.press('KeyZ');
          await page.waitForTimeout(163);
          await page.keyboard.press('KeyZ');
          await page.waitForTimeout(163);
          await pressConfirm(page, 'KeyZ');
          await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');

          const afterStrike = await getFreshState(page);
          expect(afterStrike.battle.enemyHp).toBeGreaterThanOrEqual(expectedFloor);
          expect(afterStrike.battle.active).toBe(true);

          await pressConfirm(page, 'KeyZ');
          await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
          await page.waitForTimeout(120);
          await pressConfirm(page, 'KeyZ');
          await waitForBattlePhase(page, 'MENU_ROOT');

          if ((await getFreshState(page)).battle.enemyHp === expectedFloor) {
            break;
          }
        }
        expect((await getFreshState(page)).battle.enemyHp).toBe(expectedFloor);
      }
    },
  );

  test(
    'F11-T2-06: Boss GAME_OVER reload clears krStacks and battle state cleanly',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 2020);
      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');
      await debugSetHp(page, 1);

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
        .poll(async () => (await getFreshState(page)).appMode, { timeout: 14_000 })
        .toBe('GAME_OVER');

      await clickSemanticButton(page, /stay fresh|reload|retry/i, 'btn-gameover-reload');
      const overworld = await waitForAppMode(page, 'OVERWORLD');
      expect(overworld.battle.active).toBe(false);
      expect(overworld.battle.karma).toBe(0);
    },
  );
});
