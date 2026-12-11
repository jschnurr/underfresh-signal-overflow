import { assertLastSfxId, assertTrackId, unlockAudioViaGesture } from './helpers/audio.js';
import {
  assertPaletteShift,
  captureCanvasPixelBuffer,
  countDifferentPixels,
  sampleRegionStats,
} from './helpers/canvas.js';
import {
  advanceActiveDialogueToEnd,
  advanceIntroToOverworld,
  assertShellTheme,
  clickSemanticButton,
  getDialogueBoxLocator,
  getDialogueTextLocator,
  getLiveRegionLocator,
  holdKey,
  pressCancel,
  pressConfirm,
  pressSkateToggle,
  pressTrick,
} from './helpers/dom.js';
import { expect, test } from './helpers/fixtures.js';
import {
  debugGrantItem,
  debugWarp,
  getFreshState,
  readSaveData,
  waitForAppMode,
  waitForDialogueOpen,
  waitForRoom,
} from './helpers/state.js';

test.describe('Tier 1 — Overworld Tilemap, Skateboard Physics & Deep-Cut Discovery', () => {
  test(
    'F06-T1-01: 4-way movement and clamped camera across ROOM_NEON_SNOWDIN',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 240);
      await waitForRoom(page, 'ROOM_NEON_SNOWDIN');

      const start = (await getFreshState(page)).player;
      const beforeFrame = await captureCanvasPixelBuffer(page);

      await holdKey(page, 'ArrowRight', 350);
      const afterRight = (await getFreshState(page)).player;
      expect(afterRight.x).toBeGreaterThan(start.x);
      expect(afterRight.facing).toBe('right');

      await holdKey(page, 'ArrowDown', 350);
      const afterDown = (await getFreshState(page)).player;
      expect(afterDown.y).toBeGreaterThan(afterRight.y);
      expect(afterDown.facing).toBe('down');

      await holdKey(page, 'ArrowLeft', 350);
      const afterLeft = (await getFreshState(page)).player;
      expect(afterLeft.x).toBeLessThan(afterDown.x);

      await holdKey(page, 'ArrowUp', 350);
      const afterUp = (await getFreshState(page)).player;
      expect(afterUp.y).toBeLessThan(afterLeft.y);

      const afterFrame = await captureCanvasPixelBuffer(page);
      expect(countDifferentPixels(beforeFrame, afterFrame)).toBeGreaterThan(0);
    },
  );

  test(
    'F06-T1-02: Interconnected room traversal updates RoomId, theme, BGM, and valid spawn coords',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);

      await expect
        .poll(async () => (await getFreshState(page)).roomId, { timeout: 5_000 })
        .toBe('ROOM_FRESH_CRIB');

      await holdKey(page, 'ArrowDown', 1800);
      await waitForRoom(page, 'ROOM_NEON_SNOWDIN');
      await assertTrackId(page, 'TAPE_01_RADICAL_CHILL');

      await debugWarp(page, 'ROOM_CARPET_ALLEY', 320, 240);
      await waitForRoom(page, 'ROOM_CARPET_ALLEY');

      await debugWarp(page, 'ROOM_ANTI_VOID', 320, 240);
      await waitForRoom(page, 'ROOM_ANTI_VOID');
      await assertShellTheme(page, 'antivoid');

      await debugWarp(page, 'ROOM_SAVE_SCREEN', 320, 240);
      await waitForRoom(page, 'ROOM_SAVE_SCREEN');

      await debugWarp(page, 'ROOM_DOODLE_SPHERE', 320, 240);
      await waitForRoom(page, 'ROOM_DOODLE_SPHERE');

      await debugWarp(page, 'ROOM_DAD_PORCH', 320, 240);
      await waitForRoom(page, 'ROOM_DAD_PORCH');
      await assertShellTheme(page, 'porch');
      await assertTrackId(page, 'TAPE_05_PORCH_LIGHT');
    },
  );

  test(
    'F06-T1-03: 24px facing-cone interactables trigger Peach, Fanny Pack, and Cassette Beacon',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await waitForRoom(page, 'ROOM_FRESH_CRIB');

      await debugWarp(page, 'ROOM_FRESH_CRIB', 496, 48);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await expect(getDialogueBoxLocator(page)).toContainText(/furby|peach|meh-tah/i);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_FRESH_CRIB', 224, 302);
      await pressConfirm(page, 'KeyZ');
      const fannyOverlay = page.getByTestId('fanny-pack-overlay');
      await expect(fannyOverlay).toBeVisible();
      await clickSemanticButton(page, /close/i, 'btn-close-fanny-pack');
      await waitForAppMode(page, 'OVERWORLD');

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 960, 110);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await assertLastSfxId(page, 'SFX_POOF');
      await expect(getDialogueBoxLocator(page)).toContainText(/cassette beacon|fresh poof/i);
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F06-T1-04: Rad-Point SAVE star heals HP to maxHp, plays SFX_SAVE_STAR, and writes fresh_rpg_save_v1',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 240, 126);

      await page.evaluate(() => {
        const win = window as unknown as { __FRESH_DEBUG__?: { setHp(hp: number): void } };
        win.__FRESH_DEBUG__?.setHp(6);
      });
      expect((await getFreshState(page)).player.hp).toBe(6);

      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await assertLastSfxId(page, 'SFX_SAVE_STAR');
      await expect(getDialogueBoxLocator(page)).toContainText(/saved|hp maxed|determination/i);
      await advanceActiveDialogueToEnd(page);

      const stateAfter = await getFreshState(page);
      expect(stateAfter.player.hp).toBe(stateAfter.player.maxHp);
      const saved = await readSaveData(page);
      expect(saved).not.toBeNull();
      expect(saved?.hp).toBe(saved?.maxHp);
    },
  );

  test(
    'F06-T1-05: Solid prop collision blocks walk-through and maintains Y-sorted depth order',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_FRESH_CRIB', 148, 294);

      await holdKey(page, 'ArrowDown', 700);
      const blockedPos = (await getFreshState(page)).player;
      expect(blockedPos.y).toBeGreaterThanOrEqual(306);
      expect(blockedPos.y).toBeLessThanOrEqual(314);

      const overlapRect = { x: 136, y: 318, w: 24, h: 32 };
      await debugWarp(page, 'ROOM_FRESH_CRIB', 148, 310);
      const behindBuf = await captureCanvasPixelBuffer(page, overlapRect);

      await debugWarp(page, 'ROOM_FRESH_CRIB', 148, 360);
      const frontBuf = await captureCanvasPixelBuffer(page, overlapRect);

      expect(countDifferentPixels(behindBuf, frontBuf)).toBeGreaterThan(15);
    },
  );

  test(
    'F07-T1-01: [K] Skateboard toggle ramps speed (135 -> 225 px/s) and draws neon wheel sparks',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 160, 280);

      const walkStart = (await getFreshState(page)).player.x;
      await holdKey(page, 'ArrowRight', 450);
      const walkDelta = (await getFreshState(page)).player.x - walkStart;

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 160, 280);
      await pressSkateToggle(page);
      expect((await getFreshState(page)).player.moveState).toBe('SKATE_CRUISE');

      const preSkatePixels = await captureCanvasPixelBuffer(page);
      const skateStart = (await getFreshState(page)).player.x;
      await holdKey(page, 'ArrowRight', 450);
      const skateDelta = (await getFreshState(page)).player.x - skateStart;
      const postSkatePixels = await captureCanvasPixelBuffer(page);

      expect(skateDelta).toBeGreaterThan(walkDelta * 1.3);
      expect(countDifferentPixels(preSkatePixels, postSkatePixels)).toBeGreaterThan(10);
    },
  );

  test(
    'F07-T1-02: [Space] Kickflip clears low cone obstacle, awards styleScore, flashes RAD!, and plays SFX_KICKFLIP',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 470, 288);

      const initialStyle = (await getFreshState(page)).player.styleScore;
      await pressSkateToggle(page);
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(60);
      await pressTrick(page);
      await expect
        .poll(async () => (await getFreshState(page)).player.moveState, { timeout: 2_000 })
        .toBe('OLLIE_KICKFLIP');

      await expect
        .poll(async () => (await getFreshState(page)).player.moveState, { timeout: 2_000 })
        .toBe('SKATE_CRUISE');
      await page.keyboard.up('ArrowRight');

      const after = await getFreshState(page);
      expect(after.player.x).toBeGreaterThan(544);
      expect(after.player.styleScore).toBeGreaterThanOrEqual(initialStyle + 100);
      expect(after.shadesWord).toBe('RAD!');
      await assertLastSfxId(page, 'SFX_KICKFLIP');
    },
  );

  test(
    'F07-T1-03: Neon Rail Grind tracks along rail path, boosts styleScore, and exits smoothly',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_CARPET_ALLEY', 330, 176);

      const startStyle = (await getFreshState(page)).player.styleScore;
      await pressSkateToggle(page);
      await page.keyboard.down('ArrowRight');

      await expect
        .poll(async () => (await getFreshState(page)).player.moveState, { timeout: 3_000 })
        .toBe('RAIL_GRIND');

      await expect
        .poll(
          async () => {
            const p = (await getFreshState(page)).player;
            return p.x > 672 && p.moveState === 'SKATE_CRUISE';
          },
          { timeout: 5_000 },
        )
        .toBe(true);
      await page.keyboard.up('ArrowRight');

      const endState = await getFreshState(page);
      expect(endState.player.styleScore).toBeGreaterThan(startStyle);
      expect(endState.player.moveState).toBe('SKATE_CRUISE');
      expect(endState.saveSummary.unlockedTapes).toContain('TAPE_02_SKATE_OR_BE_SK8D');
      await assertLastSfxId(page, 'SFX_RAIL_GRIND');
    },
  );

  test(
    'F07-T1-04: PaRappa rhythm combo pad awards RAD! style combos and triggers reactive NPC praise',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 480, 400);

      const beforeStyle = (await getFreshState(page)).player.styleScore;
      await pressSkateToggle(page);
      await pressTrick(page);
      await page.waitForTimeout(80);
      await pressTrick(page);
      await page.waitForTimeout(80);
      await pressTrick(page);

      await expect
        .poll(async () => (await getFreshState(page)).player.moveState, { timeout: 2_000 })
        .toBe('SKATE_CRUISE');

      const afterCombo = await getFreshState(page);
      expect(afterCombo.player.styleScore).toBeGreaterThanOrEqual(beforeStyle + 450);
      expect(afterCombo.shadesWord).toBe('RAD!');
      await assertLastSfxId(page, 'SFX_AIRHORN_TINY');

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 626, 366);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      await expect(getDialogueTextLocator(page)).toContainText(/PARAPPA COMBO|STYLE SCORE/i);
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F07-T1-05: Harmless WIPEOUT_BONK (OOF!, 0 dmg) and ROOM_DAD_PORCH walk-only guard',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 990, 200);

      await pressSkateToggle(page);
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

      await assertLastSfxId(page, 'SFX_WIPEOUT_BONK');
      const bonkSnap = await getFreshState(page);
      expect(bonkSnap.player.hp).toBe(bonkSnap.player.maxHp);

      await debugWarp(page, 'ROOM_DAD_PORCH', 352, 208);
      await waitForRoom(page, 'ROOM_DAD_PORCH');
      await advanceActiveDialogueToEnd(page);
      const porchSnap = await getFreshState(page);
      expect(porchSnap.player.moveState).toBe('WALK_IDLE');
      expect(porchSnap.player.isSkating).toBe(false);
    },
  );

  test(
    'F08-T1-01: 3-Clue deep-cut discovery trail (Cassette Vol. 3 - P, Alphys 89.4 FM, Geno porchlight)',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_FRESH_CRIB', 192, 82);
      await holdKey(page, 'ArrowUp', 50);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      await expect(getLiveRegionLocator(page)).toContainText(/- P|VOL\. 3|CASSETTE/i);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 772, 94);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      await expect(getLiveRegionLocator(page)).toContainText(/89\.4 FM/i);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_SAVE_SCREEN', 386, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressCancel(page, 'KeyX');
      await pressConfirm(page, 'KeyZ');
      await pressCancel(page, 'KeyX');
      await expect(getLiveRegionLocator(page)).toContainText(
        /porch light|dead channel|carpet alley/i,
      );
      await advanceActiveDialogueToEnd(page);
    },
  );

  test(
    'F08-T1-02: Tuning Boombox to 89.4 FM at Snowdin/Alley Dead-End Cone opens ROOM_DAD_PORCH',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugGrantItem(page, 'KEY_BOOMBOX');
      await debugWarp(page, 'ROOM_CARPET_ALLEY', 784, 430);

      const neonStats = await sampleRegionStats(page);
      await pressConfirm(page, 'KeyZ');

      const tunerInput = page.getByLabel(/frequency|fm/i).or(page.getByTestId('boombox-fm-input'));
      await expect(tunerInput).toBeVisible();
      await tunerInput.fill('89.4');
      await clickSemanticButton(page, /tune|confirm/i, 'btn-tune-fm');

      const porchState = await waitForRoom(page, 'ROOM_DAD_PORCH');
      expect(porchState.dadState.discovered).toBe(true);
      await assertTrackId(page, 'TAPE_05_PORCH_LIGHT');
      await assertLastSfxId(page, 'SFX_SAVE_STAR');

      const porchStats = await sampleRegionStats(page);
      assertPaletteShift(neonStats, porchStats, 'porch');
    },
  );

  test(
    'F08-T1-03: Hidden Alley Curb Kickflip shortcut opens ROOM_DAD_PORCH directly',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugWarp(page, 'ROOM_CARPET_ALLEY', 704, 480);

      await pressSkateToggle(page);
      await page.keyboard.down('ArrowDown');
      await page.waitForTimeout(55);
      await pressTrick(page);

      const porch = await waitForRoom(page, 'ROOM_DAD_PORCH');
      await page.keyboard.up('ArrowDown');
      await advanceActiveDialogueToEnd(page);
      expect(porch.dadState.discovered).toBe(true);
      await assertTrackId(page, 'TAPE_05_PORCH_LIGHT');
    },
  );

  test(
    'F08-T1-04: Fresh Crib collectibles (April 1/20 Calendar, Furby Shrine + Peach, Smooch Log)',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);
      await waitForRoom(page, 'ROOM_FRESH_CRIB');

      await debugWarp(page, 'ROOM_FRESH_CRIB', 80, 78);
      await holdKey(page, 'ArrowUp', 50);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await expect(getDialogueBoxLocator(page)).toContainText(/APRIL/i);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_FRESH_CRIB', 416, 82);
      await holdKey(page, 'ArrowUp', 50);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await expect(getDialogueBoxLocator(page)).toContainText(/furby|peach|meh-tah/i);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_FRESH_CRIB', 496, 48);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await expect(getDialogueBoxLocator(page)).toContainText(/furby|peach|meh-tah/i);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_FRESH_CRIB', 548, 142);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await expect(getDialogueBoxLocator(page)).toContainText(/smooch|cheek-boops/i);
      await advanceActiveDialogueToEnd(page);

      const state = await getFreshState(page);
      expect(state.saveSummary.collectibles).toContain('COLLECT_APRIL_CALENDAR');
      expect(state.saveSummary.collectibles).toContain('COLLECT_FURBY_SHRINE');
      expect(state.saveSummary.collectibles).toContain('COLLECT_SMOOCH_LOG');
      expect(state.saveSummary.inventory).toContain('ITEM_EXPLOSIVE_FURBY');
      expect(state.saveSummary.inventory).toContain('KEY_SMOOCH_LOG');
    },
  );

  test(
    'F08-T1-05: 90s VHS collectibles (Captain Planet, DuckTales, Sailor Moon) & Pinkie Pie board decal',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_FRESH_CRIB', 82, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await expect(getDialogueBoxLocator(page)).toContainText(/pinkie pie/i);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 448, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await expect(getDialogueBoxLocator(page)).toContainText(/ducktales/i);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 304, 398);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await expect(getDialogueBoxLocator(page)).toContainText(/power is yours|planet/i);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_CARPET_ALLEY', 256, 94);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await expect(getDialogueBoxLocator(page)).toContainText(/sailor moon/i);
      await advanceActiveDialogueToEnd(page);

      const collectibles = (await getFreshState(page)).saveSummary.collectibles;
      expect(collectibles).toContain('COLLECT_PINKIE_DECAL');
      expect(collectibles).toContain('COLLECT_DUCKTALES_TAPE');
      expect(collectibles).toContain('COLLECT_CAPTAIN_PLANET_VHS');
      expect(collectibles).toContain('COLLECT_SAILOR_MOON_VHS');
    },
  );

  test(
    'F08-T1-06: CPAU Blueberry postcard ("Frienchman") and COOL DUDE Papyrus canon interaction',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_ANTI_VOID', 240, 318);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await expect(getDialogueBoxLocator(page)).toContainText(/FRIENCHMAN|BLUEBERRY|CPAU/i);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_NEON_SNOWDIN', 370, 126);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await pressConfirm(page, 'KeyZ');
      await expect(getDialogueBoxLocator(page)).toContainText(/COOL DUDE|NO NEON WINDBREAKER/i);
      await advanceActiveDialogueToEnd(page);
      expect((await getFreshState(page)).saveSummary.collectibles).toContain(
        'COLLECT_CPAU_POSTCARD',
      );
    },
  );

  test(
    'F08-T1-07: PaperJam (PJ) platonic Doodle Sphere cameo unlocks PJ collectible cleanly',
    { tag: ['@full-game', '@tier1'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      await debugWarp(page, 'ROOM_DOODLE_SPHERE', 532, 452);
      await waitForRoom(page, 'ROOM_DOODLE_SPHERE');
      await holdKey(page, 'ArrowRight', 50);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);

      const npcBox = getDialogueBoxLocator(page);
      await expect(npcBox).toContainText(/splatter-skateboard|mr\. fresh/i);
      await pressCancel(page, 'KeyX');
      await pressConfirm(page, 'KeyZ');
      await pressCancel(page, 'KeyX');
      await expect(npcBox).toContainText(/rad art|ink-squirt|knuckle/i);
      const text = await npcBox.innerText();
      expect(text).not.toMatch(/kiss|romance|date/i);
      await advanceActiveDialogueToEnd(page);

      await debugWarp(page, 'ROOM_DOODLE_SPHERE', 576, 372);
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      expect((await getFreshState(page)).saveSummary.collectibles).toContain('COLLECT_PJ_SKETCH');
    },
  );
});
