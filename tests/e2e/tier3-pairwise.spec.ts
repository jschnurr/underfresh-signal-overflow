import {
  assertAudioAdvancingAndActive,
  assertLastSfxId,
  assertMuteSilencesAudio,
  assertTrackId,
  unlockAudioViaGesture,
} from './helpers/audio.js';
import {
  assertPaletteShift,
  assertRegionPixelsStable,
  sampleRegionStats,
} from './helpers/canvas.js';
import {
  advanceActiveDialogueToEnd,
  advanceIntroToOverworld,
  assertNoHorizontalOverflow,
  assertShellSettingsAttributes,
  assertTouchTargetsNonOverlapping,
  clickSemanticButton,
  getDialogueBoxLocator,
  getDialogueTextLocator,
  getLiveRegionLocator,
  getMixtapeDeckLocator,
  getSemanticButton,
  getTitleBannerLocator,
  holdKey,
  holdKeys,
  pressBoombox,
  pressCancel,
  pressConfirm,
  pressSkateToggle,
  pressTrick,
  tapSemanticButton,
} from './helpers/dom.js';
import {
  assertRuntimeGuardsClean,
  attachRuntimeGuards,
  expect,
  installAudioContextSpy,
  test,
} from './helpers/fixtures.js';
import {
  createDefaultMetaData,
  createDefaultSaveData,
  createDefaultSettings,
  debugGrantItem,
  debugSetHp,
  debugSetSeed,
  debugTriggerEncounter,
  debugUnlockAllTapes,
  debugWarp,
  getFreshState,
  readMetaData,
  readSaveData,
  seedCorruptSave,
  seedMetaData,
  seedSaveData,
  waitForAppMode,
  waitForAppReady,
  waitForBattlePhase,
  waitForDialogueOpen,
  waitForRoom,
} from './helpers/state.js';

test.describe('Tier 3 — Cross-Feature Pairwise Matrix (16 Pairs)', () => {
  test(
    'T3-01: RadCensor (F-02) x Reduced Motion (F-12) censors text + chirp while suppressing RGB jitter/shake',
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await seedMetaData(
        page,
        createDefaultMetaData({ settings: createDefaultSettings({ reducedMotion: true }) }),
      );
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);

      await holdKey(page, 'ArrowDown', 100);
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      await assertLastSfxId(page, 'SFX_CENSOR_CHIRP');
      await assertRegionPixelsStable(page, { x: 8, y: 8, w: 60, h: 60 }, 200, 0);

      const glitchShadow = await getDialogueBoxLocator(page)
        .locator('.censor-glitch')
        .first()
        .evaluate((el: Element): string => window.getComputedStyle(el).textShadow);
      expect(glitchShadow).toBe('none');
      await expect(getLiveRegionLocator(page)).toContainText('funky');
      await expect(getLiveRegionLocator(page)).not.toContainText('{{censor:');
    },
  );

  test(
    'T3-02: RadCensor (F-02) x [X] Fast-Forward (F-13) renders censored text atomically with zero raw markup',
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);

      await holdKey(page, 'ArrowDown', 100);
      await waitForDialogueOpen(page, true);
      await page.waitForTimeout(40);
      await pressCancel(page, 'KeyX');

      const snap = await getFreshState(page);
      expect(snap.dialogue.censoredCount).toBeGreaterThanOrEqual(1);
      expect(snap.dialogue.text).toContain('funky');
      expect(snap.dialogue.text).toContain('[ULTIMATE PARTY GUEST]');
      expect(snap.dialogue.text).not.toContain('{{censor:');
      expect(snap.dialogue.text).not.toContain('{{sincere:');
      await expect(getLiveRegionLocator(page)).not.toContainText('{{censor:');
    },
  );

  test(
    'T3-03: Skateboard (F-07) x Curb Jump -> ROOM_DAD_PORCH (F-08/F-14) enforces WALK_IDLE inside and restores outside',
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_CARPET_ALLEY', 704, 480);

      await pressSkateToggle(page);
      await page.keyboard.down('ArrowDown');
      await page.waitForTimeout(55);
      await pressTrick(page);
      await waitForRoom(page, 'ROOM_DAD_PORCH');
      await page.keyboard.up('ArrowDown');
      await advanceActiveDialogueToEnd(page);

      const porch = await getFreshState(page);
      expect(porch.player.moveState).toBe('WALK_IDLE');
      expect(porch.player.isSkating).toBe(false);

      await debugWarp(page, 'ROOM_CARPET_ALLEY', 320, 240);
      await pressSkateToggle(page);
      expect((await getFreshState(page)).player.moveState).toBe('SKATE_CRUISE');
    },
  );

  test(
    'T3-04: [M] Mixtapes (F-04) x Error!Sans vs Pops (F-11/F-14) trigger distinct contextual reactions',
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugUnlockAllTapes(page);

      // 1) Pops reacts calmly to TAPE_03_STATIC_ERROR on ROOM_DAD_PORCH
      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);
      await pressBoombox(page);
      await expect(getMixtapeDeckLocator(page)).toBeVisible();
      await clickSemanticButton(page, /TAPE 03|STATIC ERROR/i, 'tape-TAPE_03_STATIC_ERROR');
      await assertTrackId(page, 'TAPE_03_STATIC_ERROR');
      await expect(page.getByTestId('mixtape-toast')).toContainText(/STATIC ERROR/i);
      await pressCancel(page, 'KeyX');
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await clickSemanticButton(page, /check in|chat/i, 'btn-dad-chat');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);
      await clickSemanticButton(page, /leave/i, 'btn-dad-leave');
      await waitForAppMode(page, 'OVERWORLD');

      // 2) Error!Sans panics over TAPE_05_PORCH_LIGHT
      await debugWarp(page, 'ROOM_ANTI_VOID', 300, 240);
      await pressBoombox(page);
      await expect(getMixtapeDeckLocator(page)).toBeVisible();
      await clickSemanticButton(page, /TAPE 05|PORCH LIGHT/i, 'tape-TAPE_05_PORCH_LIGHT');
      await assertTrackId(page, 'TAPE_05_PORCH_LIGHT');
      await pressCancel(page, 'KeyX');

      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');
      await assertLastSfxId(page, 'SFX_ERROR_GLITCH');
      await expect(getLiveRegionLocator(page)).toContainText(/COZY SIGNAL|DELETE IT/i);
    },
  );

  test(
    "T3-05: Armor Gear (F-10) x PURPLE_KARMA (F-10) x Dad's Charcoal Burger (F-14)",
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await seedSaveData(
        page,
        createDefaultSaveData({
          hp: 16,
          armorId: 'ARMOR_DAD_HELMET',
          inventory: ['ITEM_DAD_BURGER'],
          dadState: {
            discovered: true,
            visits: 2,
            jokesHeard: ['JOKE_01'],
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

      await debugSetSeed(page, 2020);
      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');

      // Turn 0: dodge right (x = 380) cleanly through initial RED wave
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
      await holdKey(page, 'ArrowRight', 500);
      await waitForBattlePhase(page, 'MENU_ROOT');

      // Turn 1 (PURPLE): wait safely on center track at x=440, then step onto top track to catch late i=4 PURPLE_KARMA (t=2.76s)
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      await holdKey(page, 'ArrowRight', 1000);
      await page.waitForTimeout(1400);
      await page.keyboard.press('ArrowUp');
      await expect
        .poll(async () => (await getFreshState(page)).battle.karma, {
          timeout: 3_000,
          intervals: [16, 25, 40],
        })
        .toBeGreaterThan(0);
      // Dad Helmet (+7 DF) reduces direct hit from 4 to 3 (16 -> 13)
      expect((await getFreshState(page)).player.hp).toBe(13);

      await waitForBattlePhase(page, 'MENU_ROOT');
      expect((await getFreshState(page)).battle.karma).toBeGreaterThan(0);

      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Dad's Charcoal Burger/i, 'item-ITEM_DAD_BURGER');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');

      const state = await getFreshState(page);
      expect(state.player.hp).toBe(state.player.maxHp);
      expect(state.battle.karma).toBe(0);
    },
  );

  test(
    'T3-06: #1 Rad Son Badge (F-14) x Kickflip Combo (F-07) grants +1 initial Style tier outside Porch',
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugGrantItem(page, 'KEY_RAD_SON_BADGE');
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 240);

      const styleBefore = (await getFreshState(page)).player.styleScore;
      await pressSkateToggle(page);
      await pressTrick(page);
      await expect
        .poll(async () => (await getFreshState(page)).player.moveState, { timeout: 2_000 })
        .toBe('SKATE_CRUISE');

      // With Badge (+1 initial style tier), first kickflip grants 150 pts instead of 100
      expect((await getFreshState(page)).player.styleScore).toBe(styleBefore + 150);

      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 208);
      await advanceActiveDialogueToEnd(page);
      await pressSkateToggle(page);
      expect((await getFreshState(page)).player.isSkating).toBe(false);
    },
  );

  test(
    "T3-07: Dad's Polaroid (F-14) x Climax (F-11) x Reduced Motion (F-12) delivers ENDING_STAR calmly",
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await seedMetaData(
        page,
        createDefaultMetaData({ settings: createDefaultSettings({ reducedMotion: true }) }),
      );
      await seedSaveData(
        page,
        createDefaultSaveData({
          hp: 10,
          inventory: ['KEY_DADS_POLAROID', 'KEY_RAD_SON_BADGE'],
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
      await debugSetSeed(page, 2020);
      await debugTriggerEncounter(page, 'ENEMY_TRUE_FRESH');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /remember porch/i, 'battle-act-remember-porch');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      expect((await getFreshState(page)).player.hp).toBe(20);

      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');
      await assertRegionPixelsStable(page, { x: 8, y: 8, w: 60, h: 60 }, 200, 0);
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');

      const ending = await waitForAppMode(page, 'ENDING_SEQUENCE');
      expect(ending.meta.endingsSeen).toContain('ENDING_STAR');
      expect(ending.meta.dadRemembered).toBe(true);
    },
  );

  test(
    'T3-08: 8/8 Bag Full (F-10) x Porch Grill (F-14) x Dimensional Fanny Pack (F-06)',
    { tag: ['@full-game', '@tier3'] },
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
          dimensionalBox: [],
        }),
      );

      await page.goto('/');
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      await waitForAppMode(page, 'OVERWORLD');
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');

      await clickSemanticButton(page, /burger|grill/i, 'btn-dad-burger');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);
      expect((await getFreshState(page)).saveSummary.inventory).toHaveLength(8);
      expect((await getFreshState(page)).saveSummary.inventory).not.toContain('ITEM_DAD_BURGER');

      await clickSemanticButton(page, /leave/i, 'btn-dad-leave');
      await waitForAppMode(page, 'OVERWORLD');

      // Stash 1 Rad-Pop in Crib Dimensional Fanny Pack, then claim Dad's Charcoal Burger cleanly
      await debugWarp(page, 'ROOM_FRESH_CRIB', 224, 302);
      await pressConfirm(page, 'KeyZ');
      await expect(page.getByTestId('fanny-pack-overlay')).toBeVisible();
      await clickSemanticButton(page, /stash|rad-pop/i, 'box-stash-ITEM_RAD_POP');
      await expect
        .poll(async () => (await getFreshState(page)).saveSummary.inventory.length, {
          timeout: 3_000,
        })
        .toBe(7);
      await clickSemanticButton(page, /close/i, 'btn-close-fanny-pack');
      await waitForAppMode(page, 'OVERWORLD');

      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await clickSemanticButton(page, /burger|grill/i, 'btn-dad-burger');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      const afterClaim = await getFreshState(page);
      expect(afterClaim.saveSummary.inventory).toHaveLength(8);
      expect(afterClaim.saveSummary.inventory).toContain('ITEM_DAD_BURGER');
    },
  );

  test(
    'T3-09: Neon Fizz +20% speed (F-10) x [X] 0.5x Focus (F-09) x CYAN/ORANGE bullets',
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 1010);
      await debugGrantItem(page, 'ITEM_NEON_FIZZ');
      await debugSetHp(page, 6);
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');

      // Turn 0 baseline [X] Focus speed
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /check/i, 'battle-act-0');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      const baseStartX = (await getFreshState(page)).battle.soulPos.x;
      await holdKeys(page, ['KeyX', 'ArrowRight'], 240);
      const baseFocusDx = (await getFreshState(page)).battle.soulPos.x - baseStartX;
      await waitForBattlePhase(page, 'MENU_ROOT');

      // Turn 1 with ITEM_NEON_FIZZ (+14 HP heal & +20% SOUL speed + CYAN/ORANGE bullets)
      await debugSetHp(page, 4);
      await clickSemanticButton(page, /item/i, 'battle-btn-item');
      await clickSemanticButton(page, /Neon Fizz/i, 'item-ITEM_NEON_FIZZ');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      expect((await getFreshState(page)).player.hp).toBe(18);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_BULLET_WAVE');

      const buffStartX = (await getFreshState(page)).battle.soulPos.x;
      await holdKeys(page, ['KeyX', 'ArrowRight'], 240);
      const buffFocusDx = (await getFreshState(page)).battle.soulPos.x - buffStartX;
      expect(buffFocusDx).toBeGreaterThan(baseFocusDx);
    },
  );

  test(
    'T3-10: Mercy Color = Pink (F-12) x SPARE (F-10) x ARIA Live Announcement (F-13)',
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await seedMetaData(
        page,
        createDefaultMetaData({ settings: createDefaultSettings({ spareColor: 'pink' }) }),
      );
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await assertShellSettingsAttributes(page, createDefaultSettings({ spareColor: 'pink' }));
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
      const spareBtn = getSemanticButton(page, /spare/i, 'battle-mercy-spare');
      await expect(spareBtn).toHaveAttribute('data-mercy-color', 'pink');
      await spareBtn.click();
      await waitForAppMode(page, 'OVERWORLD');
      await expect(getLiveRegionLocator(page)).toContainText(/spared|won|victory|rad/i);
    },
  );

  test(
    'T3-11: Corrupt Save JSON (F-01) x Meta-Reset (F-13) x Title Hub (F-12) preserves endingsSeen & resetCount',
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await seedCorruptSave(page, '{corrupt_json');
      await seedMetaData(
        page,
        createDefaultMetaData({
          resetCount: 2,
          endingsSeen: ['ENDING_A', 'ENDING_STAR'],
          dadRemembered: true,
        }),
      );

      await page.goto('/');
      const state = await waitForAppReady(page);
      expect(state.saveSummary.corruptedRecovered).toBe(true);
      expect(state.meta.resetCount).toBe(2);
      expect(state.meta.endingsSeen).toEqual(['ENDING_A', 'ENDING_STAR']);
      expect(state.meta.dadRemembered).toBe(true);
      await expect(getTitleBannerLocator(page)).toBeVisible();
    },
  );

  test(
    'T3-12: Mobile 390x844 (F-12) x Battle + Dialogue + Dad Porch (F-09/F-13/F-14) touch parity',
    { tag: ['@full-game', '@tier3'] },
    async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      const mobilePage = await context.newPage();
      const guards = attachRuntimeGuards(mobilePage);
      await installAudioContextSpy(mobilePage);

      try {
        await mobilePage.goto('/');
        await unlockAudioViaGesture(mobilePage, 'tap');
        await advanceIntroToOverworld(mobilePage);
        await assertNoHorizontalOverflow(mobilePage);

        // 1) Dad Porch + Dialogue on touch
        await debugWarp(mobilePage, 'ROOM_DAD_PORCH', 352, 126);
        await tapSemanticButton(mobilePage, /^z$|confirm/i, 'touch-z');
        await waitForAppMode(mobilePage, 'DAD_PORCH_HANGOUT');
        await assertNoHorizontalOverflow(mobilePage);

        const porchButtons = [
          getSemanticButton(mobilePage, /joke/i, 'btn-dad-joke'),
          getSemanticButton(mobilePage, /chat/i, 'btn-dad-chat'),
          getSemanticButton(mobilePage, /burger/i, 'btn-dad-burger'),
          getSemanticButton(mobilePage, /leave/i, 'btn-dad-leave'),
        ];
        await assertTouchTargetsNonOverlapping(porchButtons, 44);

        await tapSemanticButton(mobilePage, /chat/i, 'btn-dad-chat');
        await waitForDialogueOpen(mobilePage, true);
        await expect(getDialogueBoxLocator(mobilePage)).toBeVisible();
        await assertNoHorizontalOverflow(mobilePage);
        await advanceActiveDialogueToEnd(mobilePage);
        await tapSemanticButton(mobilePage, /leave/i, 'btn-dad-leave');
        await waitForAppMode(mobilePage, 'OVERWORLD');

        // 2) Battle touch controls parity
        await debugTriggerEncounter(mobilePage, 'ENEMY_SKATER_MOLDSMAL');
        await waitForBattlePhase(mobilePage, 'MENU_ROOT');
        await assertNoHorizontalOverflow(mobilePage);
        const battleBtns = [
          getSemanticButton(mobilePage, /fight/i, 'battle-btn-fight'),
          getSemanticButton(mobilePage, /act/i, 'battle-btn-act'),
          getSemanticButton(mobilePage, /item/i, 'battle-btn-item'),
          getSemanticButton(mobilePage, /mercy/i, 'battle-btn-mercy'),
        ];
        await assertTouchTargetsNonOverlapping(battleBtns, 44);
        await tapSemanticButton(mobilePage, /mercy/i, 'battle-btn-mercy');
        await tapSemanticButton(mobilePage, /flee/i, 'battle-mercy-flee');
        await waitForAppMode(mobilePage, 'OVERWORLD');
      } finally {
        assertRuntimeGuardsClean(guards);
        await context.close();
      }
    },
  );

  test(
    'T3-13: Visit 3 Uncensoring (F-14) x RadCensor (F-02) x Error!Sans Profanity (F-11)',
    { tag: ['@full-game', '@tier3'] },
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
            visits: 2,
            jokesHeard: ['JOKE_01', 'JOKE_02', 'JOKE_03'],
            affection: 3,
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
      await clickSemanticButton(page, /leave/i, 'btn-dad-leave');
      await waitForAppMode(page, 'OVERWORLD');

      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);
      await holdKey(page, 'ArrowDown', 100);
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      const errorText = await getDialogueTextLocator(page).innerText();
      expect(errorText).toContain('funky');
      expect(errorText).not.toMatch(/\b(fuck|fucking|shit|damn|bitch)\b/i);
    },
  );

  test(
    'T3-14: Widescreen Borders & Palettes (F-05) x 4 Zones (F-06) at 1280x720',
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await assertNoHorizontalOverflow(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 320, 240);
      await waitForRoom(page, 'ROOM_NEON_SNOWDIN');
      const neon = await sampleRegionStats(page);

      await debugWarp(page, 'ROOM_ANTI_VOID', 320, 240);
      await waitForRoom(page, 'ROOM_ANTI_VOID');
      const antivoid = await sampleRegionStats(page);
      assertPaletteShift(neon, antivoid, 'antivoid');

      await debugWarp(page, 'ROOM_SAVE_SCREEN', 320, 240);
      await waitForRoom(page, 'ROOM_SAVE_SCREEN');
      const saveScreen = await sampleRegionStats(page);
      assertPaletteShift(antivoid, saveScreen, 'save_screen');

      await debugWarp(page, 'ROOM_DAD_PORCH', 320, 240);
      await waitForRoom(page, 'ROOM_DAD_PORCH');
      const porch = await sampleRegionStats(page);
      assertPaletteShift(neon, porch, 'porch');
    },
  );

  test(
    'T3-15: Kickflip + Wall Bonk (F-07) x Rad-Point SAVE (F-06) heals and persists styleScore',
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 240);

      await pressSkateToggle(page);
      await pressTrick(page);
      await expect
        .poll(async () => (await getFreshState(page)).player.moveState, { timeout: 2_000 })
        .toBe('SKATE_CRUISE');

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 990, 200);
      await page.keyboard.down('ArrowRight');
      await expect
        .poll(
          async () => {
            const s = await getFreshState(page);
            return s.player.moveState === 'WIPEOUT_BONK' || s.shadesWord === 'OOF!';
          },
          { timeout: 3_000 },
        )
        .toBe(true);
      await page.keyboard.up('ArrowRight');

      const styleAfterTrick = (await getFreshState(page)).player.styleScore;
      expect(styleAfterTrick).toBeGreaterThan(0);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 126);
      await debugSetHp(page, 12);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);
      await expect
        .poll(async () => (await getFreshState(page)).player.hp, { timeout: 3_000 })
        .toBe(20);
      const saved = await readSaveData(page);
      expect(saved?.styleScore).toBe(styleAfterTrick);
    },
  );

  test(
    'T3-16: Settings Mute (F-12) x Gesture Unlock + Reload (F-04) silences then unmutes cleanly',
    { tag: ['@full-game', '@tier3'] },
    async ({ page }) => {
      await seedMetaData(
        page,
        createDefaultMetaData({ settings: createDefaultSettings({ muted: true }) }),
      );
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await assertMuteSilencesAudio(page, 250);

      await page.keyboard.press('Escape');
      await waitForAppMode(page, 'SETTINGS_OVERLAY');
      await clickSemanticButton(page, /mute/i, 'toggle-mute');
      await assertAudioAdvancingAndActive(page, 250);

      const meta = await readMetaData(page);
      expect(meta?.settings.muted).toBe(false);
    },
  );
});
