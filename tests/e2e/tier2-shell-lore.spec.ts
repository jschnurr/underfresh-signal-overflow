import {
  advanceActiveDialogueToEnd,
  advanceIntroToOverworld,
  assertFocusTrappedInDialog,
  assertNoHorizontalOverflow,
  assertShellSettingsAttributes,
  assertTouchTargetsNonOverlapping,
  clickSemanticButton,
  getArchiveDialogLocator,
  getCampMenuLocator,
  getDialogueTextLocator,
  getLiveRegionLocator,
  getSemanticButton,
  getSettingsDialogLocator,
  getTitleBannerLocator,
  getTouchControlsLocator,
  holdKey,
  pressBoombox,
  pressCampMenu,
  pressCancel,
  pressConfirm,
  pressPause,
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
  debugSetHp,
  debugTriggerEncounter,
  debugWarp,
  getFreshState,
  readMetaData,
  readRawSaveString,
  seedCorruptSave,
  seedMetaData,
  seedPoisonedSaveAndMeta,
  seedSaveData,
  waitForAppMode,
  waitForAppReady,
  waitForBattlePhase,
  waitForDialogueOpen,
} from './helpers/state.js';
import { SHADE_WORDS, type FreshWindow, type RoomId } from './helpers/types.js';

test.describe('Tier 2 — Shell, Engine, RadCensor, Lore & DOM Boundaries', () => {
  test(
    'F01-T2-01: Malformed JSON in fresh_rpg_save_v1 recovers safely while preserving intact fresh_rpg_meta_v1',
    { tag: ['@m1', '@tier2'] },
    async ({ page }) => {
      const validMeta = createDefaultMetaData({
        resetCount: 2,
        endingsSeen: ['ENDING_A'],
        dadRemembered: true,
        settings: createDefaultSettings({ spareColor: 'pink', crt: false }),
      });

      await seedCorruptSave(page, '{not_valid_json!!!');
      await seedMetaData(page, validMeta);

      await page.goto('/');
      const state = await waitForAppReady(page);

      expect(state.appMode).toBe('TITLE_SCREEN');
      expect(state.saveSummary.corruptedRecovered).toBe(true);
      expect(state.saveSummary.exists).toBe(false);
      await expect(getTitleBannerLocator(page)).toContainText(
        'SIGNAL READY // PRESS ENTER OR CLICK TO TUNE IN',
      );

      expect(await readRawSaveString(page)).toBeNull();

      const intactMeta = await readMetaData(page);
      expect(intactMeta?.resetCount).toBe(2);
      expect(intactMeta?.endingsSeen).toEqual(['ENDING_A']);
      expect(intactMeta?.dadRemembered).toBe(true);
      expect(intactMeta?.settings.spareColor).toBe('pink');
      expect(intactMeta?.settings.crt).toBe(false);
      await assertShellSettingsAttributes(page, validMeta.settings);
    },
  );

  test(
    'F01-T2-02: Poisoned schema types/versions in both save and meta normalize safely with zero NaN propagation',
    { tag: ['@m1', '@tier2'] },
    async ({ page }) => {
      const poisonedSave = JSON.stringify({
        version: 99,
        hp: 'nan',
        maxHp: -10,
        roomId: 42,
        inventory: null,
      });
      const poisonedMeta = JSON.stringify({
        version: 'bad',
        resetCount: -99,
        settings: {
          masterVol: 999,
          bgmVol: -5,
          crt: 'invalid-bool',
        },
      });

      await seedPoisonedSaveAndMeta(page, poisonedSave, poisonedMeta);

      await page.goto('/');
      const state = await waitForAppReady(page);

      expect(state.appMode).toBe('TITLE_SCREEN');
      expect(state.saveSummary.corruptedRecovered).toBe(true);
      expect(state.saveSummary.exists).toBe(false);
      expect(state.roomId).toBe('ROOM_FRESH_CRIB');
      expect(Number.isFinite(state.player.hp)).toBe(true);
      expect(state.player.hp).toBe(20);
      expect(state.player.maxHp).toBe(20);
      expect(state.meta.resetCount).toBe(0);
      expect(state.settings.masterVol).toBeGreaterThanOrEqual(0);
      expect(state.settings.masterVol).toBeLessThanOrEqual(1);
      expect(state.settings.crt).toBe(true);

      const normalizedMeta = await readMetaData(page);
      expect(normalizedMeta).not.toBeNull();
      expect(normalizedMeta?.version).toBe(1);
      expect(normalizedMeta?.resetCount).toBe(0);
    },
  );

  test(
    'F01-T2-03: __FRESH_DEBUG__.setHp clamps [0, maxHp] and invalid debug args synchronously throw RangeError',
    { tag: ['@m1', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppReady(page);

      await debugSetHp(page, 99999);
      let state = await getFreshState(page);
      expect(state.player.hp).toBe(state.player.maxHp);

      await debugSetHp(page, -25);
      state = await getFreshState(page);
      expect(state.player.hp).toBe(0);

      await debugSetHp(page, 14);
      state = await getFreshState(page);
      expect(state.player.hp).toBe(14);

      const errorNames = await page.evaluate(() => {
        const win = window as unknown as FreshWindow;
        const dbg = win.__FRESH_DEBUG__;
        if (dbg === undefined) {
          throw new Error('__FRESH_DEBUG__ missing');
        }

        const captureErrorName = (fn: () => void): string => {
          try {
            fn();
            return 'NO_ERROR';
          } catch (err: unknown) {
            return err instanceof Error ? err.name : 'NON_ERROR';
          }
        };

        return {
          nanHp: captureErrorName(() => dbg.setHp(Number.NaN)),
          infSeed: captureErrorName(() => dbg.setSeed(Number.POSITIVE_INFINITY)),
          badRoom: captureErrorName(() => dbg.warp('ROOM_INVALID' as unknown as RoomId)),
          badItem: captureErrorName(() => dbg.grantItem('BAD_ITEM' as unknown as 'ITEM_RAD_POP')),
          badEnemy: captureErrorName(() =>
            dbg.triggerEncounter('ENEMY_NOPE' as unknown as 'ENEMY_SKATER_MOLDSMAL'),
          ),
        };
      });

      expect(errorNames).toEqual({
        nanHp: 'RangeError',
        infSeed: 'RangeError',
        badRoom: 'RangeError',
        badItem: 'RangeError',
        badEnemy: 'RangeError',
      });

      const intact = await getFreshState(page);
      expect(intact.player.hp).toBe(14);
      expect(intact.roomId).toBe('ROOM_FRESH_CRIB');
    },
  );

  test(
    'F01-T2-04: localStorage QuotaExceededError degrades gracefully to in-memory runtime without crash',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await page.evaluate(() => {
        Storage.prototype.setItem = (): void => {
          throw new DOMException('QuotaExceededError', 'QuotaExceededError');
        };
      });

      await pressPause(page);
      await waitForAppMode(page, 'SETTINGS_OVERLAY');
      await clickSemanticButton(page, /crt/i, 'toggle-crt');
      expect((await getFreshState(page)).settings.crt).toBe(false);
      await pressPause(page);
      await waitForAppMode(page, 'OVERWORLD');
    },
  );

  test(
    'F01-T2-05: Invalid warp(ROOM_INVALID) and grantItem(BAD_ITEM) throw RangeError and keep valid state intact',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      const before = await getFreshState(page);

      const results = await page.evaluate(() => {
        const win = window as unknown as FreshWindow;
        const dbg = win.__FRESH_DEBUG__;
        if (dbg === undefined) {
          throw new Error('__FRESH_DEBUG__ missing');
        }
        const resultsOut: string[] = [];
        try {
          dbg.warp('ROOM_INVALID' as unknown as RoomId);
        } catch (err: unknown) {
          resultsOut.push(err instanceof Error ? err.name : 'ERR');
        }
        try {
          dbg.grantItem('BAD_ITEM' as unknown as 'ITEM_RAD_POP');
        } catch (err: unknown) {
          resultsOut.push(err instanceof Error ? err.name : 'ERR');
        }
        return resultsOut;
      });

      expect(results).toEqual(['RangeError', 'RangeError']);
      const after = await getFreshState(page);
      expect(after.roomId).toBe(before.roomId);
      expect(after.saveSummary.inventory).toEqual(before.saveSummary.inventory);
    },
  );

  test(
    'F01-T2-06: Rapid modal shortcuts ([C]/[Tab]/[M]/[Esc]) prevent re-entrant stacking or movement leaks',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      const startPos = (await getFreshState(page)).player;
      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'CAMP_MENU');

      // Non-closing overlay shortcut [M] must not stack inside CAMP_MENU and movement remains frozen
      await pressBoombox(page);
      await holdKey(page, 'ArrowRight', 200);
      expect((await getFreshState(page)).appMode).toBe('CAMP_MENU');
      expect((await getFreshState(page)).player.x).toBe(startPos.x);
      expect((await getFreshState(page)).player.y).toBe(startPos.y);
      expect(await page.getByRole('dialog').count()).toBeLessThanOrEqual(1);

      // [Esc] closes CAMP_MENU, then [M] opens MIXTAPE_DECK while [Tab]/[C] remain guarded
      await pressPause(page);
      await waitForAppMode(page, 'OVERWORLD');
      await pressBoombox(page);
      await pressCampMenu(page, 'Tab');
      await pressCampMenu(page, 'KeyC');
      await holdKey(page, 'ArrowRight', 200);

      const duringModal = await getFreshState(page);
      expect(duringModal.player.x).toBe(startPos.x);
      expect(duringModal.player.y).toBe(startPos.y);

      const openDialogs = await page.getByRole('dialog').count();
      expect(openDialogs).toBeLessThanOrEqual(1);

      await pressPause(page);
      await waitForAppMode(page, 'OVERWORLD');
    },
  );

  test(
    'F02-T2-01: RadCensor single-pass stability prevents double-bracketing on output words like rad/funk',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 370, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      const papText = await getDialogueTextLocator(page).innerText();
      expect(papText).not.toMatch(/\[\[|\]\]/);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);
      await holdKey(page, 'ArrowDown', 100);
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      const errorText = await getDialogueTextLocator(page).innerText();
      expect(errorText).toContain('funky');
      expect(errorText).toContain('[ULTIMATE PARTY GUEST]');
      expect(errorText).not.toMatch(/\[\[|\]\]/);
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F02-T2-02: Combined profanity and emotional vulnerability collision censors both layers cleanly',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);

      await holdKey(page, 'ArrowDown', 100);
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');

      const text = await getDialogueTextLocator(page).innerText();
      const aria = await getLiveRegionLocator(page).innerText();
      expect(text).toContain('funky');
      expect(text).toContain('[ULTIMATE PARTY GUEST]');
      expect(aria).toContain('funky');
      expect(aria).toContain('[ULTIMATE PARTY GUEST]');
      expect(text).not.toContain('{{censor:');
      expect(text).not.toContain('{{sincere:');
      expect(aria).not.toContain('{{censor:');
      expect(aria).not.toMatch(/\b(fuck|fucking|shit|damn|bitch|parasite)\b/i);
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F02-T2-03: Mid-typewriter [X] fast-forward never leaks raw {{censor: or {{sincere: markup',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);

      await holdKey(page, 'ArrowDown', 100);
      await waitForDialogueOpen(page, true);
      await page.waitForTimeout(45);
      await pressCancel(page, 'KeyX');

      const snap = await getFreshState(page);
      const boxText = await getDialogueTextLocator(page).innerText();
      const ariaText = await getLiveRegionLocator(page).innerText();

      expect(snap.dialogue.text).toContain('funky');
      expect(snap.dialogue.text).toContain('[ULTIMATE PARTY GUEST]');
      expect(snap.dialogue.text).not.toContain('{{censor:');
      expect(snap.dialogue.text).not.toContain('{{sincere:');
      expect(boxText).not.toContain('{{censor:');
      expect(ariaText).not.toContain('{{censor:');
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F02-T2-04: Clean lore passthrough keeps censoredCount unchanged on benign descriptions',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      const countBefore = (await getFreshState(page)).dialogue.censoredCount;

      await debugWarp(page, 'ROOM_FRESH_CRIB', 82, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      await expect(getDialogueTextLocator(page)).toContainText(/pinkie pie/i);

      const countAfter = (await getFreshState(page)).dialogue.censoredCount;
      expect(countAfter).toBe(countBefore);
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F02-T2-05: Word-boundary safety preserves hello, grass, shell, cassette while censoring mixed-case profanity',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 960, 110);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      const beaconText = await getDialogueTextLocator(page).innerText();
      expect(beaconText).toMatch(/\bcassette\b/i);
      expect(beaconText).not.toMatch(/\[heck\]o|gr\[gluteus\]|c\[gluteus\]ette/i);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_FRESH_CRIB', 192, 82);
      await holdKey(page, 'ArrowUp', 50);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      await pressConfirm(page, 'KeyZ');
      await pressCancel(page, 'KeyX');
      const shelfText = await getDialogueTextLocator(page).innerText();
      expect(shelfText).toMatch(/\btape\b|\bcassette\b|sticky/i);
      expect(shelfText).not.toMatch(/c\[gluteus\]ette/i);
      await advanceActiveDialogueToEnd(page);

      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForBattlePhase(page, 'MENU_ROOT');
      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /censor/i, 'battle-act-censor');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      const liveText = await getLiveRegionLocator(page).innerText();
      expect(liveText).toContain('FuNkY');
      expect(liveText).not.toMatch(/\bdamn\b/i);
    },
  );

  test(
    'F03-T2-01: Unknown or fallback ShadeWord never renders undefined or null strings',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      const state = await getFreshState(page);
      expect(SHADE_WORDS).toContain(state.shadesWord);
      expect(state.shadesWord).not.toBe('undefined');
      expect(state.shadesWord).not.toBe('null');
    },
  );

  test(
    'F03-T2-02: Underfresh Papyrus rejects 90s neon makeover and honors COOL DUDE canon',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 370, 126);

      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await expect(page.getByRole('button', { name: /windbreaker|makeover/i })).toHaveCount(0);

      await pressCancel(page, 'KeyX');
      await expect(getDialogueTextLocator(page)).toContainText(/NYEH|COOL DUDE/i);
      await pressConfirm(page, 'KeyZ');
      await pressCancel(page, 'KeyX');
      await expect(getDialogueTextLocator(page)).toContainText(/NO NEON WINDBREAKER|COOLEST/i);
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F03-T2-03: PaperJam (PJ) cameo strictly enforces platonic boundary',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_DOODLE_SPHERE', 532, 452);
      await holdKey(page, 'ArrowRight', 50);

      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      const beat1 = await getDialogueTextLocator(page).innerText();
      expect(beat1).toContain('Mr. Fresh');
      expect(beat1).not.toMatch(/flirt|romance|kiss|crush/i);

      await pressConfirm(page, 'KeyZ');
      await pressCancel(page, 'KeyX');
      const beat2 = await getDialogueTextLocator(page).innerText();
      expect(beat2).toContain('little bro');
      expect(beat2).not.toMatch(/flirt|romance|kiss|crush/i);
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F03-T2-04: Fresh save Codex masks unvisited Channel 04 / Polaroid / secret ending spoilers',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppMode(page, 'TITLE_SCREEN');

      await clickSemanticButton(page, /lore|codex|archive/i, 'btn-archive');
      await waitForAppMode(page, 'LORE_AND_MIXTAPE_ARCHIVE');

      const archive = getArchiveDialogLocator(page);
      const charText = await archive.innerText();
      expect(charText).not.toContain('undefined');
      expect(charText).not.toContain('Shades Off on the Porch');

      await clickSemanticButton(page, /ending/i, 'tab-endings');
      const endingsText = await archive.innerText();
      expect(endingsText).not.toContain('Porchlight Frequency');
      expect(endingsText).not.toContain('undefined');
    },
  );

  test(
    'F03-T2-05: ROOM_DAD_PORCH suppresses True!Fresh horror glitch override even with maskCrack >= 2',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await seedSaveData(
        page,
        createDefaultSaveData({
          roomId: 'ROOM_DAD_PORCH',
          x: 352,
          y: 126,
          facing: 'down',
          maskCrack: 2,
          bonkedCount: 2,
          dadState: {
            discovered: true,
            visits: 1,
            jokesHeard: ['JOKE_01'],
            affection: 1,
            hasPolaroid: false,
            hasHelmet: false,
            hasBadge: false,
          },
        }),
      );

      await page.goto('/');
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      const overworldState = await waitForAppMode(page, 'OVERWORLD');
      expect(overworldState.saveSummary.maskCrack).toBeGreaterThanOrEqual(2);

      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await clickSemanticButton(page, /swap dad jokes|joke/i, 'btn-dad-joke');
      await expect
        .poll(async () => (await getFreshState(page)).dadState.jokesHeard.length, {
          timeout: 4_000,
        })
        .toBe(2);

      const porchState = await getFreshState(page);
      expect(porchState.shadesWord).not.toBe('[STATIC]');
      expect(SHADE_WORDS).toContain(porchState.shadesWord);
    },
  );

  test(
    'F12-T2-01: Empty save disables/guards CONTINUE button without entering broken OVERWORLD',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppMode(page, 'TITLE_SCREEN');

      const continueBtn = getSemanticButton(page, /continue/i, 'btn-continue').first();
      await expect(continueBtn).toBeVisible();
      await expect(continueBtn).toBeDisabled();
      expect((await getFreshState(page)).appMode).toBe('TITLE_SCREEN');
    },
  );

  test(
    'F12-T2-02: [C], [Tab], and [M] are blocked cleanly inside BATTLE and DIALOGUE',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      // Blocked during DIALOGUE
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 370, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCampMenu(page, 'KeyC');
      await pressCampMenu(page, 'Tab');
      await pressBoombox(page);
      expect((await getFreshState(page)).appMode).toBe('DIALOGUE');
      await expect(getCampMenuLocator(page)).toHaveCount(0);
      await advanceActiveDialogueToEnd(page);

      // Blocked during BATTLE
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForAppMode(page, 'BATTLE');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await pressCampMenu(page, 'KeyC');
      await pressCampMenu(page, 'Tab');
      await pressBoombox(page);

      expect((await getFreshState(page)).appMode).toBe('BATTLE');
      await expect(getCampMenuLocator(page)).toHaveCount(0);
    },
  );

  test(
    'F12-T2-03: Explicit Touch Controls = OFF hides mobile gamepad cleanly on 390x844 viewport',
    { tag: ['@full-game', '@tier2'] },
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
        await seedMetaData(
          mobilePage,
          createDefaultMetaData({
            settings: createDefaultSettings({ touchControls: 'off' }),
          }),
        );
        await mobilePage.goto('/');
        await advanceIntroToOverworld(mobilePage);

        await expect(getTouchControlsLocator(mobilePage)).toBeHidden();
        await assertNoHorizontalOverflow(mobilePage);
      } finally {
        assertRuntimeGuardsClean(guards);
        await context.close();
      }
    },
  );

  test(
    'F12-T2-04: Settings modal traps Tab focus and [Esc] returns to exact caller mode',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppMode(page, 'TITLE_SCREEN');

      await pressPause(page);
      await waitForAppMode(page, 'SETTINGS_OVERLAY');
      await assertFocusTrappedInDialog(page, getSettingsDialogLocator(page), 6);
      await pressPause(page);
      await waitForAppMode(page, 'TITLE_SCREEN');

      await advanceIntroToOverworld(page);
      await pressPause(page);
      await waitForAppMode(page, 'SETTINGS_OVERLAY');
      await assertFocusTrappedInDialog(page, getSettingsDialogLocator(page), 6);
      await pressPause(page);
      await waitForAppMode(page, 'OVERWORLD');
    },
  );

  test(
    'F12-T2-05: Combined visual flags (CRT=ON, PINK Mercy, Touch=ON) maintain overlap-free clickable layout',
    { tag: ['@full-game', '@tier2'] },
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
        const expectedSettings = createDefaultSettings({
          crt: true,
          spareColor: 'pink',
          touchControls: 'on',
        });
        await seedMetaData(mobilePage, createDefaultMetaData({ settings: expectedSettings }));
        await mobilePage.goto('/');
        await advanceIntroToOverworld(mobilePage);

        await assertShellSettingsAttributes(mobilePage, expectedSettings);
        const crtPointerEvents = await mobilePage
          .locator('#crt-overlay')
          .evaluate((el: Element): string => window.getComputedStyle(el).pointerEvents);
        expect(crtPointerEvents).toBe('none');
        await assertNoHorizontalOverflow(mobilePage);

        const padButtons = [
          getSemanticButton(mobilePage, /up/i, 'touch-up'),
          getSemanticButton(mobilePage, /down/i, 'touch-down'),
          getSemanticButton(mobilePage, /left/i, 'touch-left'),
          getSemanticButton(mobilePage, /right/i, 'touch-right'),
          getSemanticButton(mobilePage, /^z$|confirm/i, 'touch-z'),
          getSemanticButton(mobilePage, /^x$|cancel/i, 'touch-x'),
          getSemanticButton(mobilePage, /sk8|skate/i, 'touch-sk8'),
          getSemanticButton(mobilePage, /^m$|mixtape/i, 'touch-m'),
        ];
        await assertTouchTargetsNonOverlapping(padButtons, 44);
      } finally {
        assertRuntimeGuardsClean(guards);
        await context.close();
      }
    },
  );
});
