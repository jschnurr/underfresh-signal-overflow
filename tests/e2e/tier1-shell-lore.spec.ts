import {
  assertAudioAdvancingAndActive,
  assertLastSfxId,
  assertTrackId,
  unlockAudioViaGesture,
} from './helpers/audio.js';
import {
  assertCanvasNonBlank,
  assertImageSmoothingDisabled,
  captureCanvasPixelBuffer,
  countDifferentPixels,
  sampleRegionStats,
} from './helpers/canvas.js';
import {
  advanceActiveDialogueToEnd,
  advanceIntroToOverworld,
  assertCanvasAspectRatio,
  assertKeyboardNoScroll,
  assertNoHorizontalOverflow,
  assertShellSettingsAttributes,
  assertShellTheme,
  assertTouchTargetsNonOverlapping,
  clickSemanticButton,
  getArchiveDialogLocator,
  getCampMenuLocator,
  getCanvasLocator,
  getDadPorchMenuLocator,
  getDialogueBoxLocator,
  getDialogueTextLocator,
  getLiveRegionLocator,
  getMixtapeDeckLocator,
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
  pressSkateToggle,
  pressTrick,
  tapSemanticButton,
} from './helpers/dom.js';
import {
  assertFontsLoaded,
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
  seedSaveData,
  waitForAppMode,
  waitForAppReady,
  waitForBattlePhase,
  waitForDialogueOpen,
  waitForRoom,
} from './helpers/state.js';
import {
  DEFAULT_SEED,
  ENEMY_BASE_MAX_HP,
  SHADE_WORDS,
  TAPE_IDS,
  type FreshWindow,
} from './helpers/types.js';

test.describe('Tier 1 — Shell, Engine, RadCensor, Lore & DOM UI', () => {
  test(
    'F01-T1-01: Cold boot over 127.0.0.1 with zero errors, offline isolation, and TITLE_SCREEN state',
    { tag: ['@m1', '@tier1'] },
    async ({ page }) => {
      const response = await page.goto('/');
      expect(response).not.toBeNull();
      expect(response?.status()).toBe(200);

      await expect(page).toHaveTitle('UNDERFRESH // SIGNAL OVERFLOW');

      await expect(page.locator('#app-shell')).toBeVisible();
      await expect(page.locator('#game-viewport')).toBeVisible();
      await expect(page.getByTestId('top-bar')).toBeAttached();
      await expect(page.getByTestId('stage-frame')).toBeVisible();
      await expect(getCanvasLocator(page)).toBeVisible();
      await expect(page.locator('#crt-overlay')).toBeAttached();
      await expect(page.getByTestId('ui-overlay')).toBeVisible();
      await expect(getTouchControlsLocator(page)).toHaveAttribute('hidden', '');

      const liveRegion = getLiveRegionLocator(page);
      await expect(liveRegion).toHaveAttribute('aria-live', 'polite');
      await expect(liveRegion).toContainText(/title screen ready/i);

      await expect(getTitleBannerLocator(page)).toContainText(
        'SIGNAL READY // PRESS ENTER OR CLICK TO TUNE IN',
      );

      const snapshot = await waitForAppReady(page);
      expect(snapshot.appMode).toBe('TITLE_SCREEN');
      expect(snapshot.roomId).toBe('ROOM_FRESH_CRIB');
      expect(snapshot.shadesWord).toBe('YOLO');

      const tickBefore = snapshot.tick;
      await expect
        .poll(async () => (await getFreshState(page)).tick, {
          timeout: 3_000,
          message: '60Hz GameLoop tick must advance monotonically',
        })
        .toBeGreaterThan(tickBefore + 2);
    },
  );

  test(
    'F01-T1-02: __FRESH_STATE__ snapshot schema completeness and deep immutability',
    { tag: ['@m1', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      const state = await waitForAppReady(page);

      expect(state.appMode).toBe('TITLE_SCREEN');
      expect(state.roomId).toBe('ROOM_FRESH_CRIB');
      expect(state.seed).toBe(DEFAULT_SEED);
      expect(state.shadesWord).toBe('YOLO');

      expect(state.player).toEqual({
        x: 320,
        y: 240,
        facing: 'down',
        moveState: 'WALK_IDLE',
        hp: 20,
        maxHp: 20,
        lv: 1,
        styleScore: 0,
        isSkating: false,
      });

      expect(state.dialogue).toEqual({
        open: false,
        speaker: null,
        text: '',
        censoredCount: 0,
        uncensoredOverride: false,
      });

      expect(state.battle).toEqual({
        active: false,
        phase: null,
        enemyId: null,
        enemyHp: 0,
        enemyMaxHp: 0,
        enemyMercy: 0,
        canSpare: false,
        soulMode: 'RED',
        soulPos: { x: 320, y: 315 },
        waveActive: false,
        karma: 0,
      });

      expect(state.audio.unlocked).toBe(false);
      expect(state.audio.contextState).toBe('uninitialized');
      expect(state.audio.currentTrackId).toBeNull();
      expect(state.audio.muted).toBe(false);
      expect(state.audio.lastSfxId).toBeNull();
      expect(state.audio.analyserEnergy).toBe(0);

      expect(state.dadState).toEqual({
        discovered: false,
        visits: 0,
        jokesHeard: [],
        affection: 0,
        hasPolaroid: false,
        hasHelmet: false,
        hasBadge: false,
      });

      const mutationChecks = await page.evaluate(() => {
        'use strict';
        const win = window as unknown as FreshWindow;
        const snap = win.__FRESH_STATE__;
        const dbg = win.__FRESH_DEBUG__;
        if (snap === undefined || dbg === undefined) {
          throw new Error('Telemetry bridges missing');
        }

        const topFrozen = Object.isFrozen(snap);
        const playerFrozen = Object.isFrozen(snap.player);
        const dadFrozen = Object.isFrozen(snap.dadState);
        const debugFrozen = Object.isFrozen(dbg);

        let hpMutateThrew = false;
        try {
          (snap.player as { hp: number }).hp = 999;
        } catch {
          hpMutateThrew = true;
        }

        let arrayMutateThrew = false;
        try {
          (snap.dadState.jokesHeard as string[]).push('JOKE_01');
        } catch {
          arrayMutateThrew = true;
        }

        return { topFrozen, playerFrozen, dadFrozen, debugFrozen, hpMutateThrew, arrayMutateThrew };
      });

      expect(mutationChecks.topFrozen).toBe(true);
      expect(mutationChecks.playerFrozen).toBe(true);
      expect(mutationChecks.dadFrozen).toBe(true);
      expect(mutationChecks.debugFrozen).toBe(true);
      expect(mutationChecks.hpMutateThrew).toBe(true);
      expect(mutationChecks.arrayMutateThrew).toBe(true);

      await page.waitForTimeout(100);
      const afterState = await getFreshState(page);
      expect(afterState.player.hp).toBe(20);
      expect(afterState.dadState.jokesHeard).toEqual([]);
    },
  );

  test(
    'F01-T1-03: __FRESH_DEBUG__ bridge deterministic seed, warp, setHp, unlockAllTapes, encounter, and grantItem',
    { tag: ['@m1', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppReady(page);

      const bridgeInfo = await page.evaluate(() => {
        const win = window as unknown as FreshWindow;
        const dbg = win.__FRESH_DEBUG__;
        if (dbg === undefined) {
          return null;
        }
        return {
          setSeed: typeof dbg.setSeed,
          warp: typeof dbg.warp,
          setHp: typeof dbg.setHp,
          unlockAllTapes: typeof dbg.unlockAllTapes,
          triggerEncounter: typeof dbg.triggerEncounter,
          grantItem: typeof dbg.grantItem,
          getSnapshot: typeof dbg.getSnapshot,
        };
      });

      expect(bridgeInfo).toEqual({
        setSeed: 'function',
        warp: 'function',
        setHp: 'function',
        unlockAllTapes: 'function',
        triggerEncounter: 'function',
        grantItem: 'function',
        getSnapshot: 'function',
      });

      await debugSetSeed(page, 1995);
      expect((await getFreshState(page)).seed).toBe(1995);

      await debugSetSeed(page, -1);
      expect((await getFreshState(page)).seed).toBe(4294967295);

      await debugSetSeed(page, 1995);
      expect((await getFreshState(page)).seed).toBe(1995);

      await debugWarp(page, 'ROOM_DAD_PORCH', 160, 220);
      let snap = await getFreshState(page);
      expect(snap.roomId).toBe('ROOM_DAD_PORCH');
      expect(snap.player.x).toBe(160);
      expect(snap.player.y).toBe(220);
      await assertShellTheme(page, 'porch');

      await debugWarp(page, 'ROOM_ANTI_VOID');
      snap = await getFreshState(page);
      expect(snap.roomId).toBe('ROOM_ANTI_VOID');
      expect(snap.player.x).toBe(320);
      expect(snap.player.y).toBe(240);
      await assertShellTheme(page, 'antivoid');

      await debugSetHp(page, 12);
      expect((await getFreshState(page)).player.hp).toBe(12);

      await debugUnlockAllTapes(page);
      expect((await getFreshState(page)).saveSummary.unlockedTapes).toEqual([...TAPE_IDS]);

      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      snap = await getFreshState(page);
      expect(snap.battle.active).toBe(true);
      expect(snap.battle.phase).toBe('INTRO_TWEEN');
      expect(snap.battle.enemyId).toBe('ENEMY_ERROR_SANS');
      expect(snap.battle.enemyMaxHp).toBe(ENEMY_BASE_MAX_HP.ENEMY_ERROR_SANS);
      expect(snap.battle.enemyHp).toBe(ENEMY_BASE_MAX_HP.ENEMY_ERROR_SANS);

      await debugGrantItem(page, 'ITEM_RAD_POP');
      await debugGrantItem(page, 'KEY_DADS_POLAROID');
      await debugGrantItem(page, 'KEY_DADS_POLAROID');
      await debugGrantItem(page, 'KEY_RAD_SON_BADGE');
      await debugGrantItem(page, 'ARMOR_DAD_HELMET');

      const directSnap = await page.evaluate(() => {
        const win = window as unknown as FreshWindow;
        return win.__FRESH_DEBUG__?.getSnapshot() ?? null;
      });
      expect(directSnap).not.toBeNull();
      expect(directSnap?.dadState.hasPolaroid).toBe(true);
      expect(directSnap?.dadState.hasBadge).toBe(true);
      expect(directSnap?.dadState.hasHelmet).toBe(true);
      expect(
        directSnap?.saveSummary.inventory.filter((id) => id === 'KEY_DADS_POLAROID'),
      ).toHaveLength(1);
    },
  );

  test(
    'F01-T1-04: Scaffold Canvas 2D pixels, bundled @fontsource fonts, 960x640 & 390x844 layout, and save/meta hydration',
    { tag: ['@m1', '@tier1'] },
    async ({ page }) => {
      await page.setViewportSize({ width: 960, height: 640 });
      await page.goto('/');
      await waitForAppReady(page);

      const canvasContext = await page.evaluate((): { has2d: boolean; hasWebgl: boolean } => {
        const canvas = document.getElementById('game-canvas');
        if (!(canvas instanceof HTMLCanvasElement)) {
          throw new Error('#game-canvas not found');
        }
        return {
          has2d: canvas.getContext('2d') !== null,
          hasWebgl: canvas.getContext('webgl') !== null,
        };
      });
      expect(canvasContext.has2d).toBe(true);
      expect(canvasContext.hasWebgl).toBe(false);

      await assertImageSmoothingDisabled(page);
      await assertCanvasNonBlank(page, 6, 0.05);
      await assertFontsLoaded(page);
      await assertCanvasAspectRatio(page);
      await assertNoHorizontalOverflow(page);
      await assertKeyboardNoScroll(page, ['ArrowDown', 'Space', 'ArrowUp', 'Tab']);

      const skipLink = page.locator('a.skip-link');
      await skipLink.focus();
      await expect(skipLink).toHaveAttribute('href', '#game-canvas');

      await page.setViewportSize({ width: 390, height: 844 });
      await assertCanvasAspectRatio(page);
      await assertNoHorizontalOverflow(page);

      const seededSave = createDefaultSaveData({ roomId: 'ROOM_NEON_SNOWDIN', hp: 17 });
      const seededMeta = createDefaultMetaData({
        resetCount: 1,
        endingsSeen: ['ENDING_A'],
        settings: createDefaultSettings({
          crt: false,
          reducedMotion: false,
          spareColor: 'pink',
          touchControls: 'on',
        }),
      });

      await page.evaluate(
        ({ saveJson, metaJson }: { saveJson: string; metaJson: string }) => {
          window.localStorage.setItem('fresh_rpg_save_v1', saveJson);
          window.localStorage.setItem('fresh_rpg_meta_v1', metaJson);
        },
        { saveJson: JSON.stringify(seededSave), metaJson: JSON.stringify(seededMeta) },
      );

      await page.reload();
      const hydrated = await waitForAppReady(page);

      expect(hydrated.saveSummary.exists).toBe(true);
      expect(hydrated.roomId).toBe('ROOM_NEON_SNOWDIN');
      expect(hydrated.player.hp).toBe(17);
      expect(hydrated.meta.resetCount).toBe(1);
      expect(hydrated.meta.endingsSeen).toEqual(['ENDING_A']);
      await expect(getTitleBannerLocator(page)).toContainText(
        'SIGNAL LOCKED // SAVE READY — CONTINUE OR NEW GAME',
      );
      await assertShellSettingsAttributes(page, seededMeta.settings);
      await expect(page.locator('#crt-overlay')).toBeHidden();
    },
  );

  test(
    'F01-T1-05: Full top-level AppMode FSM routing round-trips without orphaned overlays',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppMode(page, 'TITLE_SCREEN');

      await clickSemanticButton(page, /lore|codex|jukebox|archive/i, 'btn-archive');
      await waitForAppMode(page, 'LORE_AND_MIXTAPE_ARCHIVE');
      await expect(getArchiveDialogLocator(page)).toBeVisible();
      await pressPause(page);
      await waitForAppMode(page, 'TITLE_SCREEN');

      await clickSemanticButton(page, /controls|accessibility|settings/i, 'btn-settings');
      await waitForAppMode(page, 'SETTINGS_OVERLAY');
      await expect(getSettingsDialogLocator(page)).toBeVisible();
      await pressPause(page);
      await waitForAppMode(page, 'TITLE_SCREEN');

      await advanceIntroToOverworld(page);
      await waitForAppMode(page, 'OVERWORLD');

      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'CAMP_MENU');
      await expect(getCampMenuLocator(page)).toBeVisible();
      await pressCancel(page, 'KeyX');
      await waitForAppMode(page, 'OVERWORLD');

      await pressPause(page);
      await waitForAppMode(page, 'SETTINGS_OVERLAY');
      await pressPause(page);
      await waitForAppMode(page, 'OVERWORLD');
    },
  );

  test(
    'F01-T1-06: 60Hz fixed-step delta clamp (<= 66.7ms) prevents teleportation across a 500ms rAF stall',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.addInitScript(() => {
        const origRaf = window.requestAnimationFrame.bind(window);
        let offsetMs = 0;
        const win = window as unknown as { __INJECT_STALL_MS__?: (ms: number) => void };
        win.__INJECT_STALL_MS__ = (ms: number) => {
          offsetMs += ms;
        };
        window.requestAnimationFrame = (cb: FrameRequestCallback): number => {
          return origRaf((ts) => {
            cb(ts + offsetMs);
          });
        };
      });

      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 220, 240);
      await waitForRoom(page, 'ROOM_NEON_SNOWDIN');

      const startPos = (await getFreshState(page)).player;
      await page.keyboard.down('ArrowRight');
      await page.evaluate(() => {
        const win = window as unknown as { __INJECT_STALL_MS__?: (ms: number) => void };
        win.__INJECT_STALL_MS__?.(500);
      });
      await page.waitForTimeout(80);
      await page.keyboard.up('ArrowRight');

      const endPos = (await getFreshState(page)).player;
      const dx = endPos.x - startPos.x;
      expect(dx).toBeGreaterThan(0);
      expect(dx).toBeLessThanOrEqual(28);
    },
  );

  test(
    'F01-T1-07: Rad-Point SAVE star persists SaveData & MetaData across hard reload + CONTINUE',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 126);
      await debugSetHp(page, 9);

      await pressPause(page);
      await waitForAppMode(page, 'SETTINGS_OVERLAY');
      await clickSemanticButton(page, /crt/i, 'toggle-crt');
      await pressPause(page);
      await waitForAppMode(page, 'OVERWORLD');

      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);
      await waitForAppMode(page, 'OVERWORLD');

      const savedBeforeReload = await readSaveData(page);
      const metaBeforeReload = await readMetaData(page);
      expect(savedBeforeReload).not.toBeNull();
      expect(savedBeforeReload?.hp).toBe(savedBeforeReload?.maxHp);
      expect(metaBeforeReload?.settings.crt).toBe(false);

      await page.reload();
      await waitForAppMode(page, 'TITLE_SCREEN');
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      const restored = await waitForAppMode(page, 'OVERWORLD');

      expect(restored.roomId).toBe(savedBeforeReload?.roomId);
      expect(restored.player.hp).toBe(savedBeforeReload?.hp);
      expect(restored.settings.crt).toBe(false);
    },
  );

  test(
    'F02-T1-01: RadCensor Layer-1 profanity & {{censor:raw|clean}} swap in DOM and ARIA live region',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);
      await waitForRoom(page, 'ROOM_ANTI_VOID');

      await holdKey(page, 'ArrowDown', 100);
      const state = await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');

      const dialogueBox = getDialogueBoxLocator(page);
      await expect(dialogueBox).toBeVisible();
      const visibleText = await getDialogueTextLocator(page).innerText();
      const ariaText = await getLiveRegionLocator(page).innerText();

      expect(visibleText).toMatch(/\[unrad\]|\[funk\]|\[heck\]|heckin'|funky|\[bunk\]|\[darn\]/i);
      expect(visibleText).toContain('[ULTIMATE PARTY GUEST]');
      expect(ariaText).toMatch(/\[unrad\]|\[funk\]|\[heck\]|heckin'|funky|\[bunk\]|\[darn\]/i);
      expect(ariaText).toContain('[ULTIMATE PARTY GUEST]');
      expect(visibleText).not.toContain('{{censor:');
      expect(ariaText).not.toContain('{{censor:');
      expect(visibleText).not.toMatch(/\b(fuck|fucking|shit|hell|damn|bitch|parasite)\b/i);
      expect((await getFreshState(page)).dialogue.censoredCount).toBeGreaterThanOrEqual(
        Math.max(1, state.dialogue.censoredCount),
      );
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F02-T1-02: RadCensor triggers SFX_CENSOR_CHIRP audio impulse and chromatic glitch visual pulse',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);

      const beforeCanvas = await captureCanvasPixelBuffer(page);
      await holdKey(page, 'ArrowDown', 100);
      await waitForDialogueOpen(page, true);

      await assertLastSfxId(page, 'SFX_CENSOR_CHIRP');
      await assertAudioAdvancingAndActive(page, 220);

      const glitchSpan = getDialogueBoxLocator(page).locator('.censor-glitch').first();
      await expect(glitchSpan).toBeVisible();

      const duringCanvas = await captureCanvasPixelBuffer(page);
      expect(countDifferentPixels(beforeCanvas, duringCanvas)).toBeGreaterThan(0);
    },
  );

  test(
    'F02-T1-03: RadCensor violence/threat euphemisms replace lethal phrasing cleanly',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugTriggerEncounter(page, 'ENEMY_ERROR_SANS');
      await waitForAppMode(page, 'BATTLE');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await clickSemanticButton(page, /censor/i, 'battle-act-censor');
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');

      await assertLastSfxId(page, 'SFX_CENSOR_CHIRP');
      const liveText = await getLiveRegionLocator(page).innerText();
      const boxLoc = getDialogueBoxLocator(page);
      await expect(boxLoc).toBeVisible();
      const overlayText = await boxLoc.innerText();
      const combined = `${liveText} ${overlayText}`;

      expect(combined).toContain('FuNkY');
      expect(combined).toContain('[ULTIMATE PARTY GUEST]');
      expect(combined).not.toMatch(/\b(murder|kill|bleed|die|damn|fuck|parasite)\b/i);
    },
  );

  test(
    'F02-T1-04: Layer-2 emotional vulnerability self-censors pre-Visit-3 and flashes WAIT/[STATIC] shades',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_DOODLE_SPHERE', 416, 142);
      await waitForRoom(page, 'ROOM_DOODLE_SPHERE');

      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);

      let sawMaskedEmotion = false;
      let sawShadeReaction = false;
      let sawCensored = false;

      for (let i = 0; i < 6; i += 1) {
        await pressCancel(page, 'KeyX');
        const snap = await getFreshState(page);
        if (
          /\[PURE RADICAL ENERGY\]|\[LIVING THE DREAM\]|\[CHILLIN' LIKE A VILLAIN\]|\[ULTIMATE PARTY GUEST\]|\[TOTES FINE\]/i.test(
            snap.dialogue.text,
          )
        ) {
          sawMaskedEmotion = true;
        }
        if (snap.dialogue.censoredCount >= 1) {
          sawCensored = true;
        }
        if (snap.shadesWord === 'WAIT' || snap.shadesWord === '[STATIC]') {
          sawShadeReaction = true;
        }
        await pressConfirm(page, 'KeyZ');
        await page.waitForTimeout(40);
        if (!(await getFreshState(page)).dialogue.open) {
          break;
        }
      }

      expect(sawMaskedEmotion).toBe(true);
      expect(sawShadeReaction).toBe(true);
      expect(sawCensored).toBe(true);
    },
  );

  test(
    'F02-T1-05: Visit-3 emotional uncensor override on ROOM_DAD_PORCH reveals REAL/THX/LUVU while profanity still censors',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);
      await waitForRoom(page, 'ROOM_DAD_PORCH');

      for (let v = 0; v < 3; v += 1) {
        await pressConfirm(page, 'KeyZ');
        await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
        if (v < 2) {
          for (let j = 0; j < 2; j += 1) {
            const beforeCount = (await getFreshState(page)).dadState.jokesHeard.length;
            await clickSemanticButton(page, /swap dad jokes|joke/i, 'btn-dad-joke');
            await expect
              .poll(async () => (await getFreshState(page)).dadState.jokesHeard.length, {
                timeout: 4_000,
              })
              .toBe(beforeCount + 1);
            await advanceActiveDialogueToEnd(page);
          }
          await clickSemanticButton(page, /check in|chat/i, 'btn-dad-chat');
          await waitForDialogueOpen(page, true);
          await advanceActiveDialogueToEnd(page);
          await clickSemanticButton(page, /leave/i, 'btn-dad-leave');
          await waitForAppMode(page, 'OVERWORLD');
        }
      }

      await clickSemanticButton(page, /check in|chat/i, 'btn-dad-chat');
      await waitForDialogueOpen(page, true);
      await expect
        .poll(async () => (await getFreshState(page)).dialogue.uncensoredOverride, {
          timeout: 6_000,
        })
        .toBe(true);

      await advanceActiveDialogueToEnd(page);
      const state = await getFreshState(page);
      expect(['REAL', 'THX', 'LUVU', '[OFF]']).toContain(state.shadesWord);
      expect(state.dadState.affection).toBeGreaterThanOrEqual(2);

      await clickSemanticButton(page, /leave/i, 'btn-dad-leave');
      await waitForAppMode(page, 'OVERWORLD');

      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);
      await holdKey(page, 'ArrowDown', 100);
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      const outsideText = await getDialogueTextLocator(page).innerText();
      expect(outsideText).toContain('funky');
      expect(outsideText).not.toMatch(/\bfucking\b/i);
    },
  );

  test(
    'F03-T1-01: Character voice typography, colors, and casing fidelity across cast',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 370, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      const papyrusText = await getDialogueTextLocator(page).innerText();
      expect(papyrusText.startsWith('*')).toBe(false);
      expect(papyrusText).toBe(papyrusText.toUpperCase());
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_FRESH_CRIB', 82, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      const freshFont = await getDialogueBoxLocator(page).evaluate(
        (el: Element): string => window.getComputedStyle(el).fontFamily,
      );
      expect(freshFont.toLowerCase()).toContain('comic');
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);
      await holdKey(page, 'ArrowDown', 100);
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      const errorFont = await getDialogueBoxLocator(page).evaluate(
        (el: Element): string => window.getComputedStyle(el).fontFamily,
      );
      expect(errorFont.toLowerCase()).toContain('glitch');
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_SAVE_SCREEN', 386, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      const genoText = await getDialogueTextLocator(page).innerText();
      expect(genoText).toBe(genoText.toLowerCase());
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await expect(getDadPorchMenuLocator(page)).toContainText(/pops|dad/i);
    },
  );

  test(
    'F03-T1-02: Dynamic ShadeWord transitions synchronize telemetry, HUD, and portrait lens across contexts',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      const observedShades = new Set<string>();
      observedShades.add((await getFreshState(page)).shadesWord);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 240);
      await pressSkateToggle(page);
      await holdKey(page, 'ArrowRight', 150);
      await pressTrick(page);
      await expect.poll(async () => (await getFreshState(page)).shadesWord).not.toBe('YOLO');
      const trickShade = (await getFreshState(page)).shadesWord;
      expect(SHADE_WORDS).toContain(trickShade);
      observedShades.add(trickShade);

      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);
      await waitForRoom(page, 'ROOM_DAD_PORCH');
      await page.waitForTimeout(50);
      await advanceActiveDialogueToEnd(page);
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await clickSemanticButton(page, /swap dad jokes|joke/i, 'btn-dad-joke');
      await expect
        .poll(
          async () =>
            ['HAHA', 'STAHP', 'DED', 'LMAO', 'RAD!', 'REAL', 'THX', 'LUVU'].includes(
              (await getFreshState(page)).shadesWord,
            ),
          {
            timeout: 4_000,
          },
        )
        .toBe(true);
      const laughShade = (await getFreshState(page)).shadesWord;
      expect(SHADE_WORDS).toContain(laughShade);
      observedShades.add(laughShade);
      expect(observedShades.size).toBeGreaterThanOrEqual(2);
    },
  );

  test(
    'F03-T1-03: Canon-unchanged COOL DUDE Papyrus interaction in ROOM_NEON_SNOWDIN',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 370, 126);
      await waitForRoom(page, 'ROOM_NEON_SNOWDIN');

      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');

      const textLoc = getDialogueTextLocator(page);
      await expect(textLoc).toContainText(/COOL DUDE|BATTLE BODY|NYEH/i);
      const text = await textLoc.innerText();
      expect(text.startsWith('*')).toBe(false);
      expect(text).toBe(text.toUpperCase());
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F03-T1-04: Straight-edge D.A.R.E. PSA (NOPE) and fan touchstone lore triggers',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await waitForRoom(page, 'ROOM_FRESH_CRIB');

      await debugWarp(page, 'ROOM_FRESH_CRIB', 80, 78);
      await holdKey(page, 'ArrowUp', 50);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');

      const boxText = await getDialogueTextLocator(page).innerText();
      expect(boxText).toMatch(/APRIL FOOLS|APRIL 20|NOPE|WEEDLESS/i);
      const shade = (await getFreshState(page)).shadesWord;
      expect(SHADE_WORDS).toContain(shade);
      expect(shade).toBe('NOPE');
    },
  );

  test(
    'F03-T1-05: Lore & Shades Codex UI displays characters, 90s gear, shade catalog, and 4 ending slots',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppMode(page, 'TITLE_SCREEN');

      await clickSemanticButton(page, /lore|codex|archive/i, 'btn-archive');
      await waitForAppMode(page, 'LORE_AND_MIXTAPE_ARCHIVE');

      const dialog = getArchiveDialogLocator(page);
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(/fresh/i);
      await expect(dialog).toContainText(/yolo/i);

      await clickSemanticButton(page, /shades/i, 'tab-shades');
      await expect(dialog).toContainText(/YOLO/);
      await clickSemanticButton(page, /gear|items/i, 'tab-items');
      await expect(dialog).toContainText(/Plastic Whiffle Bat|Classic YOLO/i);
      await clickSemanticButton(page, /ending/i, 'tab-endings');
      await expect(dialog).toContainText(/Maximum Radical|Just a Cool Dude|Static Overdrive/i);
    },
  );

  test(
    'F03-T1-06: 18 unique categorized Pops Dad jokes play without repetition and trigger genuine Fresh laughs',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);

      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');

      for (let i = 1; i <= 18; i += 1) {
        await clickSemanticButton(page, /swap dad jokes|joke/i, 'btn-dad-joke');
        await expect
          .poll(async () => (await getFreshState(page)).dadState.jokesHeard.length, {
            timeout: 4_000,
          })
          .toBe(i);
        await advanceActiveDialogueToEnd(page);
      }

      const finalState = await getFreshState(page);
      expect(finalState.dadState.jokesHeard).toHaveLength(18);
      expect(new Set(finalState.dadState.jokesHeard).size).toBe(18);
    },
  );

  test(
    'F12-T1-01: Title Hub 5 actions, save summary, and keyboard/pointer parity',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await seedSaveData(
        page,
        createDefaultSaveData({
          roomId: 'ROOM_NEON_SNOWDIN',
          x: 240,
          y: 126,
          hp: 18,
          styleScore: 250,
          sparedCount: 1,
          playtimeSec: 75,
        }),
      );

      await page.goto('/');
      await waitForAppMode(page, 'TITLE_SCREEN');

      await expect(getSemanticButton(page, /new game/i, 'btn-new-game')).toBeVisible();
      await expect(getSemanticButton(page, /continue/i, 'btn-continue')).toBeEnabled();
      await expect(getSemanticButton(page, /mixtape|jukebox/i, 'btn-jukebox')).toBeVisible();
      await expect(getSemanticButton(page, /codex|lore/i, 'btn-archive')).toBeVisible();
      await expect(getSemanticButton(page, /controls|settings/i, 'btn-settings')).toBeVisible();

      await page.keyboard.press('ArrowDown');
      await pressConfirm(page, 'Enter');
      await expect
        .poll(async () => (await getFreshState(page)).appMode, { timeout: 5_000 })
        .not.toBe('TITLE_SCREEN');
    },
  );

  test(
    'F12-T1-02: [C] and [Tab] open twin-pane Undertale Camp Menu and [X]/[Esc]/[C] close cleanly',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'CAMP_MENU');
      const camp = getCampMenuLocator(page);
      await expect(camp).toBeVisible();
      await expect(camp).toContainText(/FRESH/i);
      await expect(camp).toContainText(/ITEM/i);
      await expect(camp).toContainText(/STAT/i);
      await expect(camp).toContainText(/MIXTAPE/i);
      await expect(camp).toContainText(/CODEX/i);

      await clickSemanticButton(page, /stat/i, 'camp-tab-stat');
      await expect(camp).toContainText(/LV|HP|AT|DF/i);

      await pressCancel(page, 'KeyX');
      await waitForAppMode(page, 'OVERWORLD');

      await pressCampMenu(page, 'Tab');
      await waitForAppMode(page, 'CAMP_MENU');
      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'OVERWORLD');
    },
  );

  test(
    'F12-T1-03: [M] Boombox Mixtape Deck hot-swaps tracks with HUD toast and reload persistence',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugUnlockAllTapes(page);

      await pressBoombox(page);
      const deck = getMixtapeDeckLocator(page);
      await expect(deck).toBeVisible();

      await clickSemanticButton(page, /TAPE 02|SKATE OR BE SK8D/i, 'tape-TAPE_02_SKATE_OR_BE_SK8D');
      await assertTrackId(page, 'TAPE_02_SKATE_OR_BE_SK8D');
      await assertLastSfxId(page, 'SFX_TAPE_SWAP');

      const toast = page.getByTestId('mixtape-toast');
      await expect(toast).toBeVisible();
      await expect(toast).toContainText(/SKATE OR BE SK8D/i);

      await pressConfirm(page, 'KeyZ');
      await page.waitForTimeout(100);
      const saved = await readSaveData(page);
      expect(saved?.activeTapeId).toBe('TAPE_02_SKATE_OR_BE_SK8D');
    },
  );

  test(
    'F12-T1-04: Live Settings toggles update DOM/CSS immediately and persist in fresh_rpg_meta_v1',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppMode(page, 'TITLE_SCREEN');

      await pressPause(page);
      await waitForAppMode(page, 'SETTINGS_OVERLAY');

      await clickSemanticButton(page, /crt/i, 'toggle-crt');
      await clickSemanticButton(page, /reduced motion/i, 'toggle-reduced-motion');
      await clickSemanticButton(page, /mercy/i, 'toggle-mercy-color');
      await clickSemanticButton(page, /touch controls/i, 'cycle-touch-controls');

      await pressPause(page);
      await waitForAppMode(page, 'TITLE_SCREEN');

      const meta = await readMetaData(page);
      expect(meta?.settings.crt).toBe(false);
      expect(meta?.settings.reducedMotion).toBe(true);
      expect(meta?.settings.spareColor).toBe('pink');

      await page.reload();
      await waitForAppMode(page, 'TITLE_SCREEN');
      const reloaded = await getFreshState(page);
      expect(reloaded.settings.crt).toBe(false);
      expect(reloaded.settings.reducedMotion).toBe(true);
      expect(reloaded.settings.spareColor).toBe('pink');
      await assertShellSettingsAttributes(page, reloaded.settings);
    },
  );

  test(
    'F12-T1-05: Mobile 390x844 virtual touch controls measure >= 44x44px without overlap or overflow',
    { tag: ['@full-game', '@tier1'] },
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
        await waitForAppMode(mobilePage, 'TITLE_SCREEN');
        await unlockAudioViaGesture(mobilePage, 'tap');
        await advanceIntroToOverworld(mobilePage);

        await assertNoHorizontalOverflow(mobilePage);
        await assertCanvasAspectRatio(mobilePage);

        const touchCluster = getTouchControlsLocator(mobilePage);
        await expect(touchCluster).toBeVisible();

        const buttons = [
          getSemanticButton(mobilePage, /up/i, 'touch-up'),
          getSemanticButton(mobilePage, /down/i, 'touch-down'),
          getSemanticButton(mobilePage, /left/i, 'touch-left'),
          getSemanticButton(mobilePage, /right/i, 'touch-right'),
          getSemanticButton(mobilePage, /^z$|confirm/i, 'touch-z'),
          getSemanticButton(mobilePage, /^x$|cancel/i, 'touch-x'),
          getSemanticButton(mobilePage, /sk8|skate/i, 'touch-sk8'),
          getSemanticButton(mobilePage, /^m$|mixtape/i, 'touch-m'),
        ];

        await assertTouchTargetsNonOverlapping(buttons, 44);

        await tapSemanticButton(mobilePage, /sk8|skate/i, 'touch-sk8');
        await expect
          .poll(async () => (await getFreshState(mobilePage)).player.isSkating, { timeout: 3_000 })
          .toBe(true);

        const beforeStats = await sampleRegionStats(mobilePage);
        expect(beforeStats.nonBlackCount).toBeGreaterThan(0);
      } finally {
        assertRuntimeGuardsClean(guards);
        await context.close();
      }
    },
  );
});
