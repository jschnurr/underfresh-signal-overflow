import {
  assertAudioAdvancingAndActive,
  assertLastSfxId,
  assertTrackId,
  unlockAudioViaGesture,
} from './helpers/audio.js';
import { assertPaletteShift, sampleRegionStats } from './helpers/canvas.js';
import {
  advanceActiveDialogueToEnd,
  advanceIntroToOverworld,
  assertShellTheme,
  clickSemanticButton,
  getDadPorchMenuLocator,
  getDialogueBoxLocator,
  pressCancel,
  pressConfirm,
} from './helpers/dom.js';
import { expect, test } from './helpers/fixtures.js';
import {
  createDefaultSaveData,
  debugSetHp,
  debugSetSeed,
  debugTriggerEncounter,
  debugWarp,
  getFreshState,
  readMetaData,
  readSaveData,
  seedSaveData,
  waitForAppMode,
  waitForBattlePhase,
  waitForDialogueOpen,
  waitForRoom,
} from './helpers/state.js';
import { JOKE_IDS } from './helpers/types.js';

test.describe('Tier 1 — Deep-Cut Dad ("Pops") Porch Hangout, 18 Jokes, Visit 1-4+ & 4 Endings', () => {
  test(
    'F14-T1-01: Warm amber #FFB347 porch pixels, TAPE_05_PORCH_LIGHT, and DAD_PORCH_HANGOUT menu',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);

      const snowdinStats = await sampleRegionStats(page);
      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);
      await waitForRoom(page, 'ROOM_DAD_PORCH');
      await assertShellTheme(page, 'porch');
      await assertTrackId(page, 'TAPE_05_PORCH_LIGHT');
      await assertAudioAdvancingAndActive(page, 250);

      const porchStats = await sampleRegionStats(page);
      assertPaletteShift(snowdinStats, porchStats, 'porch');

      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      const menu = getDadPorchMenuLocator(page);
      await expect(menu).toContainText(/joke/i);
      await expect(menu).toContainText(/chat|check in/i);
      await expect(menu).toContainText(/burger/i);
      await expect(menu).toContainText(/leave/i);
    },
  );

  test(
    'F14-T1-02: All 18 unique non-repeating Pops jokes with setup pause, SFX_DAD_CHUCKLE/SFX_FRESH_LAUGH & HAHA/STAHP/DED shades',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      test.setTimeout(60_000);
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);

      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');

      const seenLaughShades = new Set<string>();
      for (let i = 1; i <= 18; i += 1) {
        await clickSemanticButton(page, /swap dad jokes|joke/i, 'btn-dad-joke');
        await expect
          .poll(async () => (await getFreshState(page)).dadState.jokesHeard.length, {
            timeout: 4_000,
          })
          .toBe(i);

        const stateDuringJoke = await getFreshState(page);
        seenLaughShades.add(stateDuringJoke.shadesWord);
        expect(['SFX_DAD_CHUCKLE', 'SFX_FRESH_LAUGH']).toContain(stateDuringJoke.audio.lastSfxId);
        await advanceActiveDialogueToEnd(page);
      }

      const finalState = await getFreshState(page);
      expect(finalState.dadState.jokesHeard).toHaveLength(18);
      expect(new Set(finalState.dadState.jokesHeard).size).toBe(18);
      for (const jokeId of JOKE_IDS) {
        expect(finalState.dadState.jokesHeard).toContain(jokeId);
      }
      expect(seenLaughShades.size).toBeGreaterThanOrEqual(2);
    },
  );

  test(
    "F14-T1-03: Porch Grill grants Dad's Charcoal Burger (ITEM_DAD_BURGER), restores full HP, and checks kneepads",
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugSetHp(page, 7);
      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);

      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await clickSemanticButton(page, /burger|grill/i, 'btn-dad-burger');
      await waitForDialogueOpen(page, true);
      await expect(getDialogueBoxLocator(page)).toContainText(/ate|burger|kneepad|surge/i);
      await advanceActiveDialogueToEnd(page);

      const state = await getFreshState(page);
      expect(state.player.hp).toBe(state.player.maxHp);
      expect(state.saveSummary.inventory).toContain('ITEM_DAD_BURGER');

      const saved = await readSaveData(page);
      expect(saved?.inventory).toContain('ITEM_DAD_BURGER');
    },
  );

  test(
    'F14-T1-04: Visit 1 -> Visit 2 (ARMOR_DAD_HELMET + Shoebox) -> Visit 3 ("Shades Off on the Porch" + Polaroid + Badge + LUVU)',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);

      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await clickSemanticButton(page, /swap dad jokes|joke/i, 'btn-dad-joke');
      await expect.poll(async () => (await getFreshState(page)).dadState.jokesHeard.length).toBe(1);
      await advanceActiveDialogueToEnd(page);
      await clickSemanticButton(page, /check in|chat/i, 'btn-dad-chat');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);
      await clickSemanticButton(page, /leave/i, 'btn-dad-leave');
      await waitForAppMode(page, 'OVERWORLD');

      expect((await getFreshState(page)).dadState.visits).toBeGreaterThanOrEqual(1);

      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await clickSemanticButton(page, /check in|chat/i, 'btn-dad-chat');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);
      for (let j = 2; j <= 3; j += 1) {
        await clickSemanticButton(page, /swap dad jokes|joke/i, 'btn-dad-joke');
        await expect
          .poll(async () => (await getFreshState(page)).dadState.jokesHeard.length)
          .toBe(j);
        await advanceActiveDialogueToEnd(page);
      }
      await clickSemanticButton(page, /leave/i, 'btn-dad-leave');
      await waitForAppMode(page, 'OVERWORLD');

      expect((await getFreshState(page)).dadState.hasHelmet).toBe(true);

      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await clickSemanticButton(page, /check in|chat/i, 'btn-dad-chat');
      await waitForDialogueOpen(page, true);
      await expect
        .poll(async () => (await getFreshState(page)).dialogue.uncensoredOverride, {
          timeout: 6_000,
        })
        .toBe(true);
      await assertLastSfxId(page, 'SFX_SAVE_STAR');
      await advanceActiveDialogueToEnd(page);

      const v3 = await getFreshState(page);
      expect(v3.dadState.hasPolaroid).toBe(true);
      expect(v3.dadState.hasBadge).toBe(true);
      expect(v3.dialogue.uncensoredOverride).toBe(true);
      expect(['REAL', 'THX', 'LUVU', '[OFF]']).toContain(v3.shadesWord);
    },
  );

  test(
    'F14-T1-05: Visit 4+ open porch hangout loop welcomes Fresh home without duplicating keepsakes',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await seedSaveData(
        page,
        createDefaultSaveData({
          roomId: 'ROOM_DAD_PORCH',
          x: 352,
          y: 126,
          facing: 'down',
          inventory: ['KEY_DADS_POLAROID', 'KEY_RAD_SON_BADGE', 'ARMOR_DAD_HELMET'],
          dadState: {
            discovered: true,
            visits: 3,
            jokesHeard: ['JOKE_01', 'JOKE_02', 'JOKE_03', 'JOKE_04'],
            affection: 4,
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
      await pressCancel(page, 'KeyX');
      await expect(getDialogueBoxLocator(page)).toContainText(/peach|slipper|porch|burger|champ/i);
      await advanceActiveDialogueToEnd(page);

      const state = await getFreshState(page);
      expect(state.dadState.visits).toBeGreaterThanOrEqual(4);
      expect(state.saveSummary.inventory.filter((id) => id === 'KEY_DADS_POLAROID')).toHaveLength(
        1,
      );
    },
  );

  test(
    'F14-T1-06: Endings ENDING_A, ENDING_B, and ENDING_C resolve distinctly and append to fresh_rpg_meta_v1',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      test.setTimeout(120_000);

      // 1) Resolve ENDING_A (Pacifist)
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 1010);
      await debugTriggerEncounter(page, 'ENEMY_TRUE_FRESH');
      await waitForBattlePhase(page, 'MENU_ROOT');

      for (let i = 0; i < 4; i += 1) {
        if ((await getFreshState(page)).battle.canSpare) {
          break;
        }
        await clickSemanticButton(page, /act/i, 'battle-btn-act');
        await clickSemanticButton(page, /un-censor/i, 'battle-act-1');
        await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
        await page.waitForTimeout(120);
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'MENU_ROOT');
      }
      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');
      await waitForAppMode(page, 'ENDING_SEQUENCE');
      await expect(page.getByTestId('ui-overlay')).toContainText(/maximum radical|ending a/i);
      expect((await readMetaData(page))?.endingsSeen).toContain('ENDING_A');

      // 2) Resolve ENDING_B (Neutral / Masked)
      await page.evaluate(
        (saveJson: string) => {
          window.localStorage.setItem('fresh_rpg_save_v1', saveJson);
        },
        JSON.stringify(createDefaultSaveData({ bonkedCount: 2, maskCrack: 3 })),
      );
      await page.reload();
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      await waitForAppMode(page, 'OVERWORLD');
      await debugTriggerEncounter(page, 'ENEMY_TRUE_FRESH');
      await waitForBattlePhase(page, 'MENU_ROOT');

      for (let i = 0; i < 4; i += 1) {
        if ((await getFreshState(page)).battle.canSpare) {
          break;
        }
        await clickSemanticButton(page, /act/i, 'battle-btn-act');
        await clickSemanticButton(page, /un-censor/i, 'battle-act-1');
        await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
        await page.waitForTimeout(120);
        await pressConfirm(page, 'KeyZ');
        await waitForBattlePhase(page, 'MENU_ROOT');
      }
      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');
      await waitForAppMode(page, 'ENDING_SEQUENCE');
      await expect(page.getByTestId('ui-overlay')).toContainText(/just a cool dude|ending b/i);

      // 3) Resolve ENDING_C (Aggressive FIGHT KO)
      await page.evaluate(
        (saveJson: string) => {
          window.localStorage.setItem('fresh_rpg_save_v1', saveJson);
        },
        JSON.stringify(
          createDefaultSaveData({
            weaponId: 'WEAPON_BOOMBOX_DECK',
            lv: 3,
            hp: 28,
            maxHp: 28,
            bonkedCount: 4,
            maskCrack: 4,
          }),
        ),
      );
      await page.reload();
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      await waitForAppMode(page, 'OVERWORLD');
      await debugTriggerEncounter(page, 'ENEMY_TRUE_FRESH');
      await waitForBattlePhase(page, 'MENU_ROOT');

      let fightActions = 0;
      const climaxDeadline = Date.now() + 55_000;
      while (fightActions < 14 && Date.now() < climaxDeadline) {
        const snap = await getFreshState(page);
        if (snap.appMode === 'ENDING_SEQUENCE') {
          break;
        }
        if (snap.battle.phase === 'MENU_ROOT') {
          fightActions += 1;
          await debugSetHp(page, 28);
          await page.waitForTimeout(120);
          await clickSemanticButton(page, /fight/i, 'battle-btn-fight');
          await clickSemanticButton(page, /true!fresh|mirror/i, 'battle-act-0');
          await waitForBattlePhase(page, 'FIGHT_TIMING_BAR');
          await page.waitForTimeout(580);
          await page.keyboard.press('KeyZ');
          await page.waitForTimeout(145);
          await page.keyboard.press('KeyZ');
          await page.waitForTimeout(145);
          await pressConfirm(page, 'KeyZ');
        } else if (snap.battle.phase === 'FIGHT_TIMING_BAR') {
          await pressConfirm(page, 'KeyZ');
        } else if (
          snap.battle.phase === 'PLAYER_ACTION_RESOLVE' ||
          snap.battle.phase === 'ENEMY_SPEECH_BUBBLE'
        ) {
          await page.waitForTimeout(120);
          await pressConfirm(page, 'KeyZ');
        } else {
          await page.waitForTimeout(120);
        }
      }

      await waitForAppMode(page, 'ENDING_SEQUENCE');
      await expect(page.getByTestId('ui-overlay')).toContainText(/static overdrive|ending c/i);

      const finalMeta = await readMetaData(page);
      expect(finalMeta?.endingsSeen).toContain('ENDING_A');
      expect(finalMeta?.endingsSeen).toContain('ENDING_B');
      expect(finalMeta?.endingsSeen).toContain('ENDING_C');
    },
  );

  test(
    'F14-T1-07: Secret Ending ENDING_STAR ("Porchlight Frequency") plays twilight coda and sets dadRemembered = true',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await seedSaveData(
        page,
        createDefaultSaveData({
          dadState: {
            discovered: true,
            visits: 3,
            jokesHeard: ['JOKE_01', 'JOKE_02', 'JOKE_03', 'JOKE_18'],
            affection: 4,
            hasPolaroid: true,
            hasHelmet: true,
            hasBadge: true,
          },
          inventory: ['KEY_DADS_POLAROID', 'KEY_RAD_SON_BADGE', 'ARMOR_DAD_HELMET'],
        }),
      );

      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      await waitForAppMode(page, 'OVERWORLD');

      await debugTriggerEncounter(page, 'ENEMY_TRUE_FRESH');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /remember porch/i, 'battle-act-remember-porch');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');

      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');

      const ending = await waitForAppMode(page, 'ENDING_SEQUENCE');
      await assertTrackId(page, 'TAPE_05_PORCH_LIGHT');
      expect(ending.meta.endingsSeen).toContain('ENDING_STAR');
      expect(ending.meta.dadRemembered).toBe(true);

      const meta = await readMetaData(page);
      expect(meta?.dadRemembered).toBe(true);
      expect(meta?.endingsSeen).toContain('ENDING_STAR');
    },
  );
});
