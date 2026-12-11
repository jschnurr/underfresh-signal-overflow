import {
  assertAudioAdvancingAndActive,
  assertLastSfxId,
  assertMuteSilencesAudio,
  assertTrackId,
  unlockAudioViaGesture,
} from './helpers/audio.js';
import {
  assertCanvasNonBlank,
  assertRegionPixelsStable,
  assertWebGLUnavailable,
} from './helpers/canvas.js';
import {
  advanceActiveDialogueToEnd,
  advanceIntroToOverworld,
  assertCanvasAspectRatio,
  assertNoHorizontalOverflow,
  assertShellSettingsAttributes,
  clickSemanticButton,
  getDialogueBoxLocator,
  getDialogueTextLocator,
  getLiveRegionLocator,
  getMixtapeDeckLocator,
  getSemanticButton,
  holdKey,
  pressBoombox,
  pressCancel,
  pressConfirm,
} from './helpers/dom.js';
import { expect, test } from './helpers/fixtures.js';
import {
  createDefaultMetaData,
  createDefaultSettings,
  debugSetSeed,
  debugTriggerEncounter,
  debugUnlockAllTapes,
  debugWarp,
  getFreshState,
  readMetaData,
  seedMetaData,
  seedPoisonedSaveAndMeta,
  waitForAppMode,
  waitForAppReady,
  waitForBattlePhase,
  waitForDialogueOpen,
  writeCorruptMetaNow,
} from './helpers/state.js';
import { TAPE_IDS } from './helpers/types.js';

test.describe('Tier 2 — Audio DSP, Canvas 2D Renderer & Typewriter Boundaries', () => {
  test(
    'F04-T2-01: Pre-gesture hover/focus audio queues never throw and play cleanly upon first gesture',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppMode(page, 'TITLE_SCREEN');

      const newGameBtn = getSemanticButton(page, /new game/i, 'btn-new-game').first();
      await newGameBtn.hover();
      await newGameBtn.focus();
      await page.waitForTimeout(200);
      expect((await getFreshState(page)).audio.unlocked).toBe(false);

      await unlockAudioViaGesture(page, 'click');
      await assertAudioAdvancingAndActive(page, 240);
    },
  );

  test(
    'F04-T2-02: Out-of-bounds audio volumes clamp safely to [0, 1] without RangeError',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await seedPoisonedSaveAndMeta(
        page,
        'null',
        JSON.stringify({
          version: 1,
          resetCount: 0,
          endingsSeen: [],
          dadRemembered: false,
          settings: {
            ...createDefaultSettings(),
            masterVol: -2,
            bgmVol: 99,
            sfxVol: 1.5,
            voiceVol: -0.4,
          },
        }),
      );

      await page.goto('/');
      const state = await waitForAppReady(page);
      expect(state.settings.masterVol).toBeGreaterThanOrEqual(0);
      expect(state.settings.masterVol).toBeLessThanOrEqual(1);
      expect(state.settings.bgmVol).toBeGreaterThanOrEqual(0);
      expect(state.settings.bgmVol).toBeLessThanOrEqual(1);

      await unlockAudioViaGesture(page, 'click');
      expect((await getFreshState(page)).audio.contextState).toBe('running');
    },
  );

  test(
    'F04-T2-03: Selecting a locked Mixtape slot is rejected cleanly without changing active track',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);

      await pressBoombox(page);
      const deck = getMixtapeDeckLocator(page);
      await expect(deck).toBeVisible();

      const lockedBtn = page.getByTestId('tape-TAPE_06_MEGALORADICAL');
      await expect(lockedBtn).toBeVisible();
      await expect(lockedBtn).toHaveAttribute('aria-disabled', 'true');
      await lockedBtn.click({ force: true });
      await assertLastSfxId(page, 'SFX_TAPE_LOCKED');
      await assertTrackId(page, 'TAPE_01_RADICAL_CHILL');
    },
  );

  test(
    'F04-T2-04: Rapid consecutive switching across all 6 Mixtapes stays leak-free on final track',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugUnlockAllTapes(page);

      await pressBoombox(page);
      await expect(getMixtapeDeckLocator(page)).toBeVisible();

      for (const tapeId of TAPE_IDS) {
        await clickSemanticButton(page, new RegExp(tapeId, 'i'), `tape-${tapeId}`);
        await page.waitForTimeout(45);
      }

      await assertTrackId(page, 'TAPE_06_MEGALORADICAL');
      await assertAudioAdvancingAndActive(page, 260);
    },
  );

  test(
    'F04-T2-05: Reloading with muted=true keeps analyserEnergy <= 0.001 even after user gesture unlock',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await seedMetaData(
        page,
        createDefaultMetaData({
          settings: createDefaultSettings({ muted: true }),
        }),
      );

      await page.goto('/');
      await waitForAppReady(page);
      await unlockAudioViaGesture(page, 'click');
      await assertMuteSilencesAudio(page, 250);
    },
  );

  test(
    'F05-T2-01: Reduced Motion = ON suppresses canvas screen shake and chromatic tearing',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await seedMetaData(
        page,
        createDefaultMetaData({
          settings: createDefaultSettings({ reducedMotion: true, shake: false }),
        }),
      );

      await page.goto('/');
      await advanceIntroToOverworld(page);
      await assertShellSettingsAttributes(page, createDefaultSettings({ reducedMotion: true }));

      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);
      await holdKey(page, 'ArrowDown', 100);
      await waitForDialogueOpen(page, true);

      await assertRegionPixelsStable(page, { x: 8, y: 8, w: 60, h: 60 }, 220, 0);
    },
  );

  test(
    'F05-T2-02: Missing or narrator portrait metadata falls back safely without Canvas errors',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      await expect(getDialogueTextLocator(page)).toContainText(/determination saved|hp maxed/i);

      await assertCanvasNonBlank(page, 4, 0.05);
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F05-T2-03: 4:3 Canvas geometry and overflow containment hold at both 390x844 and 1920x1080',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await page.setViewportSize({ width: 390, height: 844 });
      await assertCanvasAspectRatio(page);
      await assertNoHorizontalOverflow(page);

      await page.setViewportSize({ width: 1920, height: 1080 });
      await assertCanvasAspectRatio(page);
      await assertNoHorizontalOverflow(page);
    },
  );

  test(
    'F05-T2-04: Zero-WebGL resilience renders full Overworld & Battle purely on Canvas 2D',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.addInitScript(() => {
        const proto = HTMLCanvasElement.prototype;
        const origDesc = Object.getOwnPropertyDescriptor(proto, 'getContext');
        const origFn =
          typeof origDesc?.value === 'function'
            ? (origDesc.value as (
                this: HTMLCanvasElement,
                contextId: string,
                options?: unknown,
              ) => RenderingContext | null)
            : null;
        if (origFn !== null) {
          Object.defineProperty(proto, 'getContext', {
            configurable: true,
            writable: true,
            value(
              this: HTMLCanvasElement,
              contextId: string,
              options?: unknown,
            ): RenderingContext | null {
              if (contextId === 'webgl' || contextId === 'webgl2') {
                return null;
              }
              return origFn.call(this, contextId, options);
            },
          });
        }
      });

      await page.goto('/');
      expect(await assertWebGLUnavailable(page)).toBe(true);
      await advanceIntroToOverworld(page);
      await assertCanvasNonBlank(page, 6, 0.1);

      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');
      await assertCanvasNonBlank(page, 4, 0.05);
    },
  );

  test(
    'F05-T2-05: Rapid consecutive room warps clear stale fade overlays without black-screen lock',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 320, 240);
      await debugWarp(page, 'ROOM_ANTI_VOID', 320, 240);
      await debugWarp(page, 'ROOM_SAVE_SCREEN', 320, 240);
      await debugWarp(page, 'ROOM_CARPET_ALLEY', 320, 240);

      await page.waitForTimeout(550);
      await assertCanvasNonBlank(page, 6, 0.1);
    },
  );

  test(
    'F13-T2-01: Mid-reveal [Z] completes current typewriter page before advancing to next page',
    { tag: ['@full-game', '@tier2'] },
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
      await pressConfirm(page, 'KeyZ');

      const completedPage1 = await getFreshState(page);
      expect(completedPage1.dialogue.open).toBe(true);
      expect(completedPage1.dialogue.text.length).toBeGreaterThan(partialLen);
      expect(completedPage1.dialogue.text).toContain('COOL DUDE');

      await pressConfirm(page, 'KeyZ');
      await expect
        .poll(
          async () => {
            const d = (await getFreshState(page)).dialogue;
            return d.open && d.text !== completedPage1.dialogue.text;
          },
          { timeout: 3_000 },
        )
        .toBe(true);
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F13-T2-02: Reduced Motion = ON replaces strobe censor FX with calm static badge fallback',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await seedMetaData(
        page,
        createDefaultMetaData({
          settings: createDefaultSettings({ reducedMotion: true }),
        }),
      );

      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_ANTI_VOID', 640, 224);

      await holdKey(page, 'ArrowDown', 100);
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');

      const glitchBadge = getDialogueBoxLocator(page).locator('.censor-glitch').first();
      await expect(glitchBadge).toBeVisible();
      const textShadow = await glitchBadge.evaluate(
        (el: Element): string => window.getComputedStyle(el).textShadow,
      );
      expect(textShadow).toBe('none');
      await expect(getLiveRegionLocator(page)).not.toContainText('{{censor:');
    },
  );

  test(
    'F13-T2-03: Death before first SAVE star reloads safely into initial starting room',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 1010);
      await debugTriggerEncounter(page, 'ENEMY_SKATER_MOLDSMAL');
      await waitForBattlePhase(page, 'MENU_ROOT');
      await page.evaluate(() => {
        const win = window as unknown as { __FRESH_DEBUG__?: { setHp(hp: number): void } };
        win.__FRESH_DEBUG__?.setHp(1);
      });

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

      await clickSemanticButton(page, /stay fresh|reload|retry/i, 'btn-gameover-reload');
      const reloaded = await waitForAppMode(page, 'OVERWORLD');
      expect(reloaded.roomId).toBe('ROOM_FRESH_CRIB');
      expect(reloaded.player.hp).toBe(reloaded.player.maxHp);
      expect(reloaded.battle.active).toBe(false);
    },
  );

  test(
    'F13-T2-04: Long dialogue wrapping respects 112x112 portrait margin without horizontal overflow',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 370, 126);

      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressConfirm(page, 'KeyZ');
      await pressCancel(page, 'KeyX');

      const box = getDialogueBoxLocator(page);
      const metrics = await box.evaluate((el: Element) => ({
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
      }));
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 2);
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F13-T2-05: Corrupt fresh_rpg_meta_v1 during reset flow recovers cleanly without blocking NEW GAME',
    { tag: ['@full-game', '@tier2'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppMode(page, 'TITLE_SCREEN');
      await writeCorruptMetaNow(page, 'CORRUPT_META_STRING');

      await advanceIntroToOverworld(page);
      await waitForAppMode(page, 'OVERWORLD');

      const recoveredMeta = await readMetaData(page);
      expect(recoveredMeta).not.toBeNull();
      expect(recoveredMeta?.version).toBe(1);
      expect(recoveredMeta?.resetCount).toBe(0);
      expect(recoveredMeta?.endingsSeen).toEqual([]);
    },
  );
});
