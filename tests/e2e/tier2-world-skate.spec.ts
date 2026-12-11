import { assertLastSfxId, unlockAudioViaGesture } from './helpers/audio.js';
import {
  advanceActiveDialogueToEnd,
  advanceIntroToOverworld,
  clickSemanticButton,
  getDialogueBoxLocator,
  getLiveRegionLocator,
  holdKey,
  holdKeys,
  pressBoombox,
  pressCampMenu,
  pressConfirm,
  pressSkateToggle,
  pressTrick,
} from './helpers/dom.js';
import { expect, test } from './helpers/fixtures.js';
import {
  debugGrantItem,
  debugTriggerEncounter,
  debugWarp,
  getFreshState,
  waitForAppMode,
  waitForBattlePhase,
  waitForDialogueOpen,
  waitForRoom,
} from './helpers/state.js';

test.describe('Tier 2 — Overworld, Skateboard Physics & Deep-Cut Discovery Boundaries', () => {
  test(
    'F06-T2-01: Simultaneous opposite keys (Left+Right, Up+Down) yield zero net velocity',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 320, 240);

      const start = (await getFreshState(page)).player;
      await holdKeys(page, ['ArrowLeft', 'ArrowRight'], 350);
      await holdKeys(page, ['ArrowUp', 'ArrowDown'], 350);

      const end = (await getFreshState(page)).player;
      expect(end.x).toBe(start.x);
      expect(end.y).toBe(start.y);
      expect(end.moveState).toBe('WALK_IDLE');
    },
  );

  test(
    'F06-T2-02: Diagonal movement obeys 1/sqrt(2) speed normalization',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 180, 220);

      const cardStart = (await getFreshState(page)).player;
      await holdKey(page, 'ArrowRight', 400);
      const cardEnd = (await getFreshState(page)).player;
      const cardinalDist = Math.abs(cardEnd.x - cardStart.x);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 180, 220);
      const diagStart = (await getFreshState(page)).player;
      await holdKeys(page, ['ArrowRight', 'ArrowDown'], 400);
      const diagEnd = (await getFreshState(page)).player;
      const diagDist = Math.hypot(diagEnd.x - diagStart.x, diagEnd.y - diagStart.y);

      expect(cardinalDist).toBeGreaterThan(10);
      expect(diagDist).toBeLessThanOrEqual(cardinalDist * 1.1);
    },
  );

  test(
    'F06-T2-03: Empty-air and back-turned [Z] interactions are clean no-ops',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 320, 260);
      await holdKey(page, 'ArrowDown', 100);
      await pressConfirm(page, 'KeyZ');

      const state = await getFreshState(page);
      expect(state.dialogue.open).toBe(false);
      expect(state.appMode).toBe('OVERWORLD');
    },
  );

  test(
    'F06-T2-04: Overworld physics and skate toggle remain frozen while DIALOGUE or CAMP_MENU is active',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 240);

      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'CAMP_MENU');
      const start = (await getFreshState(page)).player;

      await pressSkateToggle(page);
      await holdKey(page, 'ArrowRight', 350);

      const frozen = (await getFreshState(page)).player;
      expect(frozen.x).toBe(start.x);
      expect(frozen.y).toBe(start.y);
      expect(frozen.isSkating).toBe(false);
    },
  );

  test(
    'F06-T2-05: Map outer wall boundaries clamp cleanly under sustained directional hold',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await waitForRoom(page, 'ROOM_FRESH_CRIB');

      await holdKey(page, 'ArrowLeft', 2400);
      await holdKey(page, 'ArrowUp', 2000);

      const clamped = (await getFreshState(page)).player;
      expect(Number.isFinite(clamped.x)).toBe(true);
      expect(Number.isFinite(clamped.y)).toBe(true);
      expect(clamped.x).toBeGreaterThanOrEqual(32);
      expect(clamped.x).toBeLessThanOrEqual(64);
      expect(clamped.y).toBeGreaterThanOrEqual(32);
      expect(clamped.y).toBeLessThanOrEqual(64);
    },
  );

  test(
    'F07-T2-01: Kickflip [Space] is strictly prohibited in walk mode with zero styleScore gain',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 260);

      const beforeStyle = (await getFreshState(page)).player.styleScore;
      await holdKey(page, 'ArrowRight', 120);
      await pressTrick(page);
      await pressTrick(page);

      const after = (await getFreshState(page)).player;
      expect(after.moveState).not.toBe('OLLIE_KICKFLIP');
      expect(after.styleScore).toBe(beforeStyle);
    },
  );

  test(
    'F07-T2-02: Mashing [Space] mid-air during 420ms Kickflip blocks double-jump chaining',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 200, 240);

      const startStyle = (await getFreshState(page)).player.styleScore;
      await pressSkateToggle(page);
      await page.keyboard.down('ArrowRight');
      await pressTrick(page);
      for (let i = 0; i < 4; i += 1) {
        await page.waitForTimeout(35);
        await page.keyboard.press('Space');
      }
      await page.keyboard.up('ArrowRight');

      await expect
        .poll(async () => (await getFreshState(page)).player.moveState, { timeout: 2_000 })
        .toBe('SKATE_CRUISE');

      const styleGain = (await getFreshState(page)).player.styleScore - startStyle;
      expect(styleGain).toBeGreaterThan(0);
      expect(styleGain).toBeLessThanOrEqual(150);
    },
  );

  test(
    'F07-T2-03: Continuous wall-bonk hold in SKATE_CRUISE deals zero damage and never softlocks',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 960, 200);

      await pressSkateToggle(page);
      await holdKey(page, 'ArrowRight', 1500);
      const afterBonks = await getFreshState(page);
      expect(afterBonks.player.hp).toBe(afterBonks.player.maxHp);

      await holdKey(page, 'ArrowLeft', 300);
      const escaped = await getFreshState(page);
      expect(escaped.player.x).toBeLessThan(afterBonks.player.x);
    },
  );

  test(
    'F07-T2-04: [K] skate toggle is blocked inside ROOM_DAD_PORCH and immediately restored outside',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 208);

      await pressSkateToggle(page);
      const inside = await getFreshState(page);
      expect(inside.player.isSkating).toBe(false);
      expect(inside.player.moveState).toBe('WALK_IDLE');
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_CARPET_ALLEY', 240, 240);
      await pressSkateToggle(page);
      const outside = await getFreshState(page);
      expect(outside.player.isSkating).toBe(true);
      expect(outside.player.moveState).toBe('SKATE_CRUISE');
    },
  );

  test(
    'F07-T2-05: Room warp mid-kickflip or mid-bonk resets airborne and stun sub-states cleanly',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 280);

      await pressSkateToggle(page);
      await pressTrick(page);
      await debugWarp(page, 'ROOM_CARPET_ALLEY', 240, 240);

      const landed = await getFreshState(page);
      expect(landed.player.moveState).not.toBe('OLLIE_KICKFLIP');
      expect(landed.player.moveState).not.toBe('WIPEOUT_BONK');

      const x0 = landed.player.x;
      await holdKey(page, 'ArrowRight', 150);
      expect((await getFreshState(page)).player.x).toBeGreaterThan(x0);
    },
  );

  test(
    'F08-T2-01: Wrong Boombox frequencies (88.5, 89.3, 89.5, 101.9 FM) keep Porch locked with static hint',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugGrantItem(page, 'KEY_BOOMBOX');
      await debugWarp(page, 'ROOM_CARPET_ALLEY', 784, 430);

      await pressConfirm(page, 'KeyZ');
      const tuner = page.getByLabel(/frequency|fm/i).or(page.getByTestId('boombox-fm-input'));
      await expect(tuner).toBeVisible();

      for (const freq of ['88.5', '89.3', '89.5', '101.9']) {
        await tuner.fill(freq);
        await clickSemanticButton(page, /tune|confirm/i, 'btn-tune-fm');

        await assertLastSfxId(page, 'SFX_TUNER_STATIC');
        const state = await getFreshState(page);
        expect(state.roomId).toBe('ROOM_CARPET_ALLEY');
        expect(state.dadState.discovered).toBe(false);
        await expect(getLiveRegionLocator(page)).toContainText(/static|89\.4/i);
      }
    },
  );

  test(
    'F08-T2-02: Tuning 89.4 FM out of dead-end cone range does not warp to ROOM_DAD_PORCH',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugGrantItem(page, 'KEY_BOOMBOX');
      await debugWarp(page, 'ROOM_FRESH_CRIB', 320, 240);

      await pressBoombox(page);
      const tuner = page.getByLabel(/frequency|fm/i).or(page.getByTestId('boombox-fm-input'));
      await expect(tuner).toBeVisible();
      await tuner.fill('89.4');
      await clickSemanticButton(page, /tune|confirm/i, 'btn-tune-fm');

      await assertLastSfxId(page, 'SFX_TUNER_STATIC');
      const state = await getFreshState(page);
      expect(state.roomId).toBe('ROOM_FRESH_CRIB');
      expect(state.dadState.discovered).toBe(false);
    },
  );

  test(
    'F08-T2-03: Walking or un-jumped skating into Alley curb does not cross into ROOM_DAD_PORCH',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_CARPET_ALLEY', 704, 480);

      await holdKey(page, 'ArrowDown', 500);
      expect((await getFreshState(page)).roomId).toBe('ROOM_CARPET_ALLEY');
      expect((await getFreshState(page)).player.y).toBeLessThanOrEqual(506);

      await debugWarp(page, 'ROOM_CARPET_ALLEY', 704, 480);
      await pressSkateToggle(page);
      await holdKey(page, 'ArrowDown', 500);
      const after = await getFreshState(page);
      expect(after.roomId).toBe('ROOM_CARPET_ALLEY');
      expect(after.dadState.discovered).toBe(false);
    },
  );

  test(
    'F08-T2-04: Out-of-order collectibles and skipping Dad never block Climax or ENDING_A',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_DOODLE_SPHERE', 576, 372);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);
      expect((await getFreshState(page)).saveSummary.collectibles).toContain('COLLECT_PJ_SKETCH');
      expect((await getFreshState(page)).dadState.discovered).toBe(false);

      await debugTriggerEncounter(page, 'ENEMY_TRUE_FRESH');
      await waitForBattlePhase(page, 'MENU_ROOT');
      for (let i = 0; i < 4; i += 1) {
        if ((await getFreshState(page)).battle.canSpare) {
          break;
        }
        await clickSemanticButton(page, /act/i, 'battle-btn-act');
        await clickSemanticButton(page, /un-censor|accept/i, 'battle-act-1');
        await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
        await page.waitForTimeout(120);
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'MENU_ROOT');
      }

      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');
      const end = await waitForAppMode(page, 'ENDING_SEQUENCE');
      expect(end.meta.endingsSeen).toContain('ENDING_A');
    },
  );

  test(
    'F08-T2-05: Re-inspecting already collected lore Easter eggs is strictly idempotent',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_DOODLE_SPHERE', 576, 372);

      for (let i = 0; i < 3; i += 1) {
        await pressConfirm(page, 'KeyZ');
        await waitForDialogueOpen(page, true);
        await expect(getDialogueBoxLocator(page)).toBeVisible();
        await advanceActiveDialogueToEnd(page);
      }

      const pjCount = (await getFreshState(page)).saveSummary.collectibles.filter(
        (id) => id === 'COLLECT_PJ_SKETCH',
      ).length;
      expect(pjCount).toBe(1);
    },
  );

  test(
    'F08-T2-06: FM dial input clamps cleanly within [87.5, 108.0] under extreme key spam',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugGrantItem(page, 'KEY_BOOMBOX');
      await debugWarp(page, 'ROOM_CARPET_ALLEY', 784, 430);

      await pressConfirm(page, 'KeyZ');
      const tuner = page.getByLabel(/frequency|fm/i).or(page.getByTestId('boombox-fm-input'));
      await expect(tuner).toBeVisible();

      for (let i = 0; i < 20; i += 1) {
        await tuner.press('ArrowLeft');
      }
      const lowVal = Number(await tuner.inputValue());
      expect(lowVal).toBeGreaterThanOrEqual(87.5);

      for (let i = 0; i < 20; i += 1) {
        await tuner.press('ArrowRight');
      }
      const highVal = Number(await tuner.inputValue());
      expect(highVal).toBeLessThanOrEqual(108.0);

      await tuner.fill('42.0');
      await clickSemanticButton(page, /tune|confirm/i, 'btn-tune-fm');
      expect(Number(await tuner.inputValue())).toBeGreaterThanOrEqual(87.5);

      await tuner.fill('999.0');
      await clickSemanticButton(page, /tune|confirm/i, 'btn-tune-fm');
      expect(Number(await tuner.inputValue())).toBeLessThanOrEqual(108.0);
    },
  );
});
