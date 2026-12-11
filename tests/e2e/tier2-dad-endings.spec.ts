import {
  advanceActiveDialogueToEnd,
  advanceIntroToOverworld,
  clickSemanticButton,
  getDialogueBoxLocator,
  pressCancel,
  pressConfirm,
  pressSkateToggle,
} from './helpers/dom.js';
import { expect, test } from './helpers/fixtures.js';
import {
  createDefaultSaveData,
  debugWarp,
  getFreshState,
  seedSaveData,
  waitForAppMode,
  waitForDialogueOpen,
  waitForRoom,
} from './helpers/state.js';
import { JOKE_IDS } from './helpers/types.js';

test.describe('Tier 2 — Deep-Cut Dad ("Pops") & Endings Boundaries', () => {
  test(
    'F14-T2-01: Entering ROOM_DAD_PORCH in SKATE_CRUISE disengages cleanly to WALK_IDLE without bonk',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_CARPET_ALLEY', 320, 240);

      await pressSkateToggle(page);
      expect((await getFreshState(page)).player.moveState).toBe('SKATE_CRUISE');

      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 208);
      await waitForRoom(page, 'ROOM_DAD_PORCH');
      await advanceActiveDialogueToEnd(page);

      const porch = await getFreshState(page);
      expect(porch.player.moveState).toBe('WALK_IDLE');
      expect(porch.player.isSkating).toBe(false);
    },
  );

  test(
    'F14-T2-02: 19th+ Dad joke request after exhausting all 18 jokes cycles warm banter cleanly',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await seedSaveData(
        page,
        createDefaultSaveData({
          roomId: 'ROOM_DAD_PORCH',
          x: 352,
          y: 126,
          facing: 'down',
          dadState: {
            discovered: true,
            visits: 3,
            jokesHeard: [...JOKE_IDS],
            affection: 5,
            hasPolaroid: true,
            hasHelmet: true,
            hasBadge: true,
          },
        }),
      );

      await page.goto('/');
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      await waitForAppMode(page, 'OVERWORLD');
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');

      for (let i = 0; i < 3; i += 1) {
        await clickSemanticButton(page, /swap dad jokes|joke/i, 'btn-dad-joke');
        await waitForDialogueOpen(page, true);
        await pressCancel(page, 'KeyX');
        await expect(getDialogueBoxLocator(page)).toContainText(
          /cassette|fumes|eighteen|cardigan|champ/i,
        );
        const text = await getDialogueBoxLocator(page).innerText();
        expect(text).not.toContain('undefined');
        expect((await getFreshState(page)).dadState.jokesHeard).toHaveLength(18);
        await advanceActiveDialogueToEnd(page);
      }
    },
  );

  test(
    'F14-T2-03: Repeat Visit 4+ never duplicates KEY_DADS_POLAROID, KEY_RAD_SON_BADGE, or ARMOR_DAD_HELMET',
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
            'KEY_DADS_POLAROID',
            'KEY_RAD_SON_BADGE',
            'ARMOR_DAD_HELMET',
            'ITEM_DAD_BURGER',
          ],
          dadState: {
            discovered: true,
            visits: 4,
            jokesHeard: [...JOKE_IDS],
            affection: 5,
            hasPolaroid: true,
            hasHelmet: true,
            hasBadge: true,
          },
        }),
      );

      await page.goto('/');
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      await waitForAppMode(page, 'OVERWORLD');
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');

      await clickSemanticButton(page, /check in|chat/i, 'btn-dad-chat');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await clickSemanticButton(page, /burger|grill/i, 'btn-dad-burger');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      const state = await getFreshState(page);
      expect(state.saveSummary.inventory.filter((id) => id === 'KEY_DADS_POLAROID')).toHaveLength(
        1,
      );
      expect(state.saveSummary.inventory.filter((id) => id === 'KEY_RAD_SON_BADGE')).toHaveLength(
        1,
      );
      expect(state.saveSummary.inventory.filter((id) => id === 'ARMOR_DAD_HELMET')).toHaveLength(1);
      expect(state.saveSummary.inventory).toHaveLength(5);
    },
  );

  test(
    'F14-T2-04: Visit 3 "Shades Off" is gated until prior visits and affection/jokes prerequisites are earned',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);

      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await clickSemanticButton(page, /check in|chat/i, 'btn-dad-chat');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      const state = await getFreshState(page);
      expect(state.dadState.hasPolaroid).toBe(false);
      expect(state.dadState.hasBadge).toBe(false);
      expect(state.dialogue.uncensoredOverride).toBe(false);
    },
  );

  test(
    'F14-T2-05: Aggressive history (maskCrack >= 2) never locks out Pops love or Visit 3 keepsakes',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await seedSaveData(
        page,
        createDefaultSaveData({
          roomId: 'ROOM_DAD_PORCH',
          x: 352,
          y: 126,
          facing: 'down',
          bonkedCount: 3,
          maskCrack: 2,
          dadState: {
            discovered: true,
            visits: 2,
            jokesHeard: ['JOKE_01', 'JOKE_02', 'JOKE_03'],
            affection: 2,
            hasPolaroid: false,
            hasHelmet: true,
            hasBadge: false,
          },
        }),
      );

      await page.goto('/');
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      await waitForAppMode(page, 'OVERWORLD');
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await clickSemanticButton(page, /check in|chat/i, 'btn-dad-chat');
      await waitForDialogueOpen(page, true);
      await expect
        .poll(async () => (await getFreshState(page)).dialogue.uncensoredOverride, {
          timeout: 6_000,
        })
        .toBe(true);
      await advanceActiveDialogueToEnd(page);

      const state = await getFreshState(page);
      expect(state.dadState.hasPolaroid).toBe(true);
      expect(state.dadState.hasBadge).toBe(true);
    },
  );

  test(
    'F14-T2-06: Mashing [Z]/[X] during 450ms joke setup beat does not corrupt jokesHeard or shade state',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);

      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      const countBefore = (await getFreshState(page)).dadState.jokesHeard.length;

      await clickSemanticButton(page, /swap dad jokes|joke/i, 'btn-dad-joke');
      for (let i = 0; i < 6; i += 1) {
        await page.waitForTimeout(50);
        await page.keyboard.press(i % 2 === 0 ? 'KeyZ' : 'KeyX');
      }

      await expect
        .poll(async () => (await getFreshState(page)).dadState.jokesHeard.length, {
          timeout: 4_000,
        })
        .toBe(countBefore + 1);

      await advanceActiveDialogueToEnd(page);
      await clickSemanticButton(page, /leave/i, 'btn-dad-leave');
      await waitForAppMode(page, 'OVERWORLD');
    },
  );
});
