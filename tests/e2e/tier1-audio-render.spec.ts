import {
  assertAudioAdvancingAndActive,
  assertLastSfxId,
  assertMuteSilencesAudio,
  assertPreGestureAudioLocked,
  assertTrackId,
  unlockAudioViaGesture,
} from './helpers/audio.js';
import {
  PORTRAIT_CANVAS_RECT,
  assertCanvasNonBlank,
  assertFrameAnimationDiff,
  assertImageSmoothingDisabled,
  assertPaletteShift,
  captureCanvasPixelBuffer,
  capturePortraitPixelBuffer,
  countDifferentPixels,
  sampleRegionStats,
} from './helpers/canvas.js';
import {
  advanceActiveDialogueToEnd,
  advanceIntroToOverworld,
  assertNoHorizontalOverflow,
  assertShellTheme,
  clickSemanticButton,
  getDialogueBoxLocator,
  getLiveRegionLocator,
  getMixtapeDeckLocator,
  getSemanticButton,
  holdKey,
  pressBoombox,
  pressCancel,
  pressConfirm,
  pressPause,
  pressSkateToggle,
  pressTrick,
} from './helpers/dom.js';
import { expect, test } from './helpers/fixtures.js';
import {
  createDefaultMetaData,
  createDefaultSettings,
  debugSetHp,
  debugSetSeed,
  debugTriggerEncounter,
  debugUnlockAllTapes,
  debugWarp,
  getFreshState,
  readMetaData,
  seedMetaData,
  waitForAppMode,
  waitForAppReady,
  waitForBattlePhase,
  waitForDialogueOpen,
  waitForRoom,
} from './helpers/state.js';
import { TAPE_IDS } from './helpers/types.js';

test.describe('Tier 1 — Audio DSP, Canvas 2D Renderer & Typewriter/GameOver', () => {
  test(
    'F04-T1-01: Pre-gesture AudioContext stays locked with zero autoplay console warnings',
    { tag: ['@m1', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppReady(page);
      await page.waitForTimeout(500);
      await assertPreGestureAudioLocked(page);
    },
  );

  test(
    'F04-T1-02: Real user gesture unlocks AudioContext to running with advancing time and AnalyserNode energy',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppReady(page);
      await assertPreGestureAudioLocked(page);

      await unlockAudioViaGesture(page, 'click');
      await assertAudioAdvancingAndActive(page, 300);
    },
  );

  test(
    'F04-T1-03: All 6 procedural Mixtape tracks play cleanly with non-zero AnalyserNode energy',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugUnlockAllTapes(page);

      for (const tapeId of TAPE_IDS) {
        await pressBoombox(page);
        await expect(getMixtapeDeckLocator(page)).toBeVisible();
        await clickSemanticButton(page, new RegExp(tapeId, 'i'), `tape-${tapeId}`);
        await assertTrackId(page, tapeId);
        await assertAudioAdvancingAndActive(page, 280);
        await pressCancel(page, 'KeyX');
      }
    },
  );

  test(
    'F04-T1-04: Per-character voice blips synthesize isolated audio energy during dialogue typing',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await seedMetaData(
        page,
        createDefaultMetaData({
          settings: createDefaultSettings({
            bgmVol: 0,
            sfxVol: 0,
            voiceVol: 1,
            textSpeed: 'normal',
          }),
        }),
      );

      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 370, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await assertAudioAdvancingAndActive(page, 240);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
      await clickSemanticButton(page, /check in|chat/i, 'btn-dad-chat');
      await waitForDialogueOpen(page, true);
      await assertAudioAdvancingAndActive(page, 240);
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F04-T1-05: Retro SFX synthesis updates lastSfxId and emits real AnalyserNode energy',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await seedMetaData(
        page,
        createDefaultMetaData({
          settings: createDefaultSettings({ bgmVol: 0, sfxVol: 1, voiceVol: 0 }),
        }),
      );

      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');

      await page.keyboard.press('ArrowDown');
      await assertLastSfxId(page, 'SFX_MENU_MOVE');
      await advanceIntroToOverworld(page);

      await pressSkateToggle(page);
      await holdKey(page, 'ArrowRight', 150);
      await pressTrick(page);
      await assertLastSfxId(page, 'SFX_KICKFLIP');
      await assertAudioAdvancingAndActive(page, 200);

      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);
      await holdKey(page, 'ArrowDown', 100);
      await waitForDialogueOpen(page, true);
      await assertLastSfxId(page, 'SFX_CENSOR_CHIRP');
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await assertLastSfxId(page, 'SFX_SAVE_STAR');
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F04-T1-06: Volume mixer channels and Mute toggle silence Web Audio and persist across reload',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await assertAudioAdvancingAndActive(page, 250);

      await pressPause(page);
      await waitForAppMode(page, 'SETTINGS_OVERLAY');

      const masterSlider = page
        .getByLabel(/master volume/i)
        .or(page.getByTestId('slider-master-vol'))
        .first();
      const bgmSlider = page
        .getByLabel(/bgm volume/i)
        .or(page.getByTestId('slider-bgm-vol'))
        .first();
      const sfxSlider = page
        .getByLabel(/sfx volume/i)
        .or(page.getByTestId('slider-sfx-vol'))
        .first();
      const voiceSlider = page
        .getByLabel(/voice volume/i)
        .or(page.getByTestId('slider-voice-vol'))
        .first();

      await expect(masterSlider).toBeVisible();
      await expect(bgmSlider).toBeVisible();
      await expect(sfxSlider).toBeVisible();
      await expect(voiceSlider).toBeVisible();

      await masterSlider.fill('0.4');
      await bgmSlider.fill('0.5');
      await sfxSlider.fill('0.6');
      await voiceSlider.fill('0.7');
      await expect
        .poll(async () => (await getFreshState(page)).settings.masterVol)
        .toBeCloseTo(0.4, 2);
      await expect
        .poll(async () => (await getFreshState(page)).settings.bgmVol)
        .toBeCloseTo(0.5, 2);

      await clickSemanticButton(page, /mute/i, 'toggle-mute');
      await assertMuteSilencesAudio(page, 250);

      await clickSemanticButton(page, /mute/i, 'toggle-mute');
      await assertAudioAdvancingAndActive(page, 250);

      await clickSemanticButton(page, /mute/i, 'toggle-mute');
      await assertMuteSilencesAudio(page, 200);

      const meta = await readMetaData(page);
      expect(meta?.settings.muted).toBe(true);
      expect(meta?.settings.masterVol).toBeCloseTo(0.4, 2);
      expect(meta?.settings.bgmVol).toBeCloseTo(0.5, 2);
      expect(meta?.settings.sfxVol).toBeCloseTo(0.6, 2);
      expect(meta?.settings.voiceVol).toBeCloseTo(0.7, 2);

      await page.reload();
      await waitForAppReady(page);
      const reloadedMeta = await readMetaData(page);
      expect(reloadedMeta?.settings.muted).toBe(true);
      expect(reloadedMeta?.settings.masterVol).toBeCloseTo(0.4, 2);
      expect(reloadedMeta?.settings.bgmVol).toBeCloseTo(0.5, 2);
    },
  );

  test(
    'F05-T1-01: Canvas 2D 640x480 nearest-neighbor renderer draws rich non-blank overworld pixels',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await assertImageSmoothingDisabled(page);
      const stats = await assertCanvasNonBlank(page, 8, 0.15);
      expect(stats.neonRatio).toBeGreaterThan(0);
    },
  );

  test(
    'F05-T1-02: Live 60Hz Canvas 2D loop animates rendered frame pixels continuously',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_DAD_PORCH', 320, 240);
      await waitForRoom(page, 'ROOM_DAD_PORCH');

      const diffPixels = await assertFrameAnimationDiff(page, 350);
      expect(diffPixels).toBeGreaterThan(0);
    },
  );

  test(
    'F05-T1-03: 112x112 portraits render Fresh expressions, cast faces, and dynamic shade lens pixels',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'DAD_PORCH_HANGOUT');

      await clickSemanticButton(page, /check in|chat/i, 'btn-dad-chat');
      await waitForDialogueOpen(page, true);
      const portraitCanvas = page.getByTestId('portrait-canvas');
      await expect(portraitCanvas).toBeVisible();
      const popsStats = await sampleRegionStats(
        page,
        PORTRAIT_CANVAS_RECT,
        '[data-testid="portrait-canvas"]',
      );
      expect(popsStats.nonBlackCount).toBeGreaterThan(50);
      expect(popsStats.uniqueColors).toBeGreaterThanOrEqual(4);
      const popsPortrait = await capturePortraitPixelBuffer(page);

      // Beat 3 of Visit 1 renders FRESH chill_yolo
      await pressCancel(page, 'KeyX');
      await pressConfirm(page, 'KeyZ');
      await pressCancel(page, 'KeyX');
      await pressConfirm(page, 'KeyZ');
      await expect.poll(async () => (await getFreshState(page)).dialogue.speaker).toBe('FRESH');
      const freshChillPortrait = await capturePortraitPixelBuffer(page);
      expect(countDifferentPixels(popsPortrait, freshChillPortrait)).toBeGreaterThan(20);
      await advanceActiveDialogueToEnd(page);

      await clickSemanticButton(page, /swap dad jokes|joke/i, 'btn-dad-joke');
      await expect
        .poll(
          async () =>
            ['HAHA', 'STAHP', 'DED', 'LMAO', 'RAD!', 'REAL', 'THX', 'LUVU'].includes(
              (await getFreshState(page)).shadesWord,
            ),
          { timeout: 4_000 },
        )
        .toBe(true);
      const laughPortrait = await capturePortraitPixelBuffer(page);
      expect(countDifferentPixels(popsPortrait, laughPortrait)).toBeGreaterThan(20);
      expect(countDifferentPixels(freshChillPortrait, laughPortrait)).toBeGreaterThan(20);
    },
  );

  test(
    'F05-T1-04: Zone palette differentiation (Neon Snowdin, Anti-Void, SAVE Screen, Dad Porch) and 1280x720 borders',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await assertNoHorizontalOverflow(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 320, 240);
      await waitForRoom(page, 'ROOM_NEON_SNOWDIN');
      await assertShellTheme(page, 'underfresh');
      const snowdinStats = await sampleRegionStats(page);
      expect(snowdinStats.neonRatio).toBeGreaterThan(0.005);

      await debugWarp(page, 'ROOM_ANTI_VOID', 320, 240);
      await waitForRoom(page, 'ROOM_ANTI_VOID');
      await assertShellTheme(page, 'antivoid');
      const antiVoidStats = await sampleRegionStats(page);
      assertPaletteShift(snowdinStats, antiVoidStats, 'antivoid');

      await debugWarp(page, 'ROOM_SAVE_SCREEN', 320, 240);
      await waitForRoom(page, 'ROOM_SAVE_SCREEN');
      const saveScreenStats = await sampleRegionStats(page);
      assertPaletteShift(antiVoidStats, saveScreenStats, 'save_screen');

      await debugWarp(page, 'ROOM_DAD_PORCH', 320, 240);
      await waitForRoom(page, 'ROOM_DAD_PORCH');
      await assertShellTheme(page, 'porch');
      const porchStats = await sampleRegionStats(page);
      assertPaletteShift(snowdinStats, porchStats, 'porch');
    },
  );

  test(
    'F05-T1-05: FRESH POOF teleport cloud and chromatic censor glitch render cleanly and settle',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 320, 240);

      const preBuffer = await captureCanvasPixelBuffer(page);
      await debugWarp(page, 'ROOM_CARPET_ALLEY', 200, 240);
      await page.waitForTimeout(80);
      const midBuffer = await captureCanvasPixelBuffer(page);
      expect(countDifferentPixels(preBuffer, midBuffer)).toBeGreaterThan(20);

      await page.waitForTimeout(450);
      const settledStats = await assertCanvasNonBlank(page, 6, 0.05);
      expect(settledStats.nonBlackRatio).toBeGreaterThan(0.05);
    },
  );

  test(
    'F13-T1-01: Typewriter stream, [X] instant line fill, and [Z] multi-page dialogue advance',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 370, 126);

      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);

      await expect
        .poll(
          async () => {
            const d = (await getFreshState(page)).dialogue;
            return d.open && d.text.length >= 4 && d.text.length < 30;
          },
          { timeout: 3_000 },
        )
        .toBe(true);
      const partialLen = (await getFreshState(page)).dialogue.text.length;

      await pressCancel(page, 'KeyX');
      const filledSnap = await getFreshState(page);
      expect(filledSnap.dialogue.open).toBe(true);
      expect(filledSnap.dialogue.text.length).toBeGreaterThan(partialLen);
      expect(filledSnap.dialogue.text).toContain('COOL DUDE');

      await pressConfirm(page, 'KeyZ');
      await expect
        .poll(
          async () => {
            const s = await getFreshState(page);
            return s.dialogue.open && s.dialogue.text !== filledSnap.dialogue.text;
          },
          { timeout: 4_000 },
        )
        .toBe(true);
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F13-T1-02: Overworld dialogue box auto-flips between bottom and top based on player screenY',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_FRESH_CRIB', 82, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      const upperBoxRect = await getDialogueBoxLocator(page).boundingBox();
      if (upperBoxRect === null) {
        throw new Error('Expected upper dialogue box boundingBox to be non-null');
      }
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_FRESH_CRIB', 464, 366);
      await holdKey(page, 'ArrowUp', 50);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      const lowerBoxRect = await getDialogueBoxLocator(page).boundingBox();
      if (lowerBoxRect === null) {
        throw new Error('Expected lower dialogue box boundingBox to be non-null');
      }
      await advanceActiveDialogueToEnd(page);

      expect(upperBoxRect.y).toBeGreaterThan(lowerBoxRect.y);
    },
  );

  test(
    'F13-T1-03: Semantic ARIA live region and portrait/shade beats stay synchronized across dialogue pages',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 370, 126);

      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');

      const beat1Snap = await getFreshState(page);
      const liveText1 = await getLiveRegionLocator(page).innerText();
      expect(liveText1).toContain(beat1Snap.dialogue.text.slice(0, 16));
      expect(liveText1).not.toContain('{{censor:');
      const portraitStats = await sampleRegionStats(
        page,
        PORTRAIT_CANVAS_RECT,
        '[data-testid="portrait-canvas"]',
      );
      expect(portraitStats.nonBlackCount).toBeGreaterThan(20);

      await pressConfirm(page, 'KeyZ');
      await pressCancel(page, 'KeyX');
      const beat2Snap = await getFreshState(page);
      expect(beat2Snap.dialogue.text).not.toBe(beat1Snap.dialogue.text);
      const liveText2 = await getLiveRegionLocator(page).innerText();
      expect(liveText2).toContain(beat2Snap.dialogue.text.slice(0, 16));
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F13-T1-04: "STAY FRESH" Game Over reload restores saved checkpoint and clears battle state',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);
      await waitForAppMode(page, 'OVERWORLD');

      await debugSetSeed(page, 1010);
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForAppMode(page, 'BATTLE');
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

      await expect
        .poll(async () => (await getFreshState(page)).appMode, { timeout: 12_000 })
        .toBe('GAME_OVER');

      await expect(page.getByTestId('ui-overlay')).toContainText(/STAY FRESH/i);
      await clickSemanticButton(page, /stay fresh|reload|retry/i, 'btn-gameover-reload');

      const restored = await waitForAppMode(page, 'OVERWORLD');
      expect(restored.roomId).toBe('ROOM_NEON_SNOWDIN');
      expect(restored.player.hp).toBe(restored.player.maxHp);
      expect(restored.battle.active).toBe(false);
    },
  );

  test(
    'F13-T1-05: Cross-reset meta-memory increments resetCount and triggers meta-aware greeting',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await seedMetaData(
        page,
        createDefaultMetaData({
          resetCount: 0,
          endingsSeen: ['ENDING_A'],
          dadRemembered: false,
        }),
      );

      await page.goto('/');
      await waitForAppMode(page, 'TITLE_SCREEN');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await page.reload();
      await waitForAppMode(page, 'TITLE_SCREEN');

      await clickSemanticButton(page, /new game/i, 'btn-new-game');
      const confirmReset = getSemanticButton(page, /confirm|yes|reset/i, 'btn-confirm-reset');
      await expect(confirmReset).toBeVisible();
      await confirmReset.click();

      await waitForAppMode(page, 'HOST_INTRO');
      await pressCancel(page, 'KeyX');
      const dialogueText = await getDialogueBoxLocator(page).innerText();
      expect(dialogueText).toMatch(/Run #2|reset #1|again|welcome back/i);

      const meta = await readMetaData(page);
      expect(meta?.resetCount).toBe(1);
      expect(meta?.endingsSeen).toEqual(['ENDING_A']);
    },
  );
});
