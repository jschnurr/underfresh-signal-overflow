import {
  assertAudioAdvancingAndActive,
  assertLastSfxId,
  assertPreGestureAudioLocked,
  assertTrackId,
  unlockAudioViaGesture,
} from './helpers/audio.js';
import {
  assertCanvasNonBlank,
  assertPaletteShift,
  assertRegionPixelsStable,
  sampleRegionStats,
} from './helpers/canvas.js';
import {
  advanceActiveDialogueToEnd,
  advanceIntroToOverworld,
  assertNoHorizontalOverflow,
  assertShellSettingsAttributes,
  assertShellTheme,
  assertTouchTargetsNonOverlapping,
  clickSemanticButton,
  getCampMenuLocator,
  getDadPorchMenuLocator,
  getDialogueBoxLocator,
  getLiveRegionLocator,
  getMixtapeDeckLocator,
  getSemanticButton,
  holdKey,
  pressBoombox,
  pressCampMenu,
  pressCancel,
  pressConfirm,
  pressPause,
  pressSkateToggle,
  pressTrick,
  steerPlayerTo,
  steerThroughWaypoints,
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
  debugSetSeed,
  getFreshState,
  readMetaData,
  readSaveData,
  waitForAppMode,
  waitForAppReady,
  waitForBattlePhase,
  waitForDialogueOpen,
  waitForRoom,
  writeCorruptSaveNow,
} from './helpers/state.js';
import { JOKE_IDS } from './helpers/types.js';

async function openBattleSubmenu(
  page: Parameters<typeof getFreshState>[0],
  namePattern: RegExp,
  testId: string,
  expectedPhase: 'SUBMENU_TARGET' | 'SUBMENU_ACT' | 'SUBMENU_ITEM' | 'SUBMENU_MERCY',
): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.waitForTimeout(130);
    await clickSemanticButton(page, namePattern, testId);
    const snap = await getFreshState(page);
    if (snap.battle.phase === expectedPhase) {
      return;
    }
  }
  await waitForBattlePhase(page, expectedPhase);
}

async function spareActiveEncounter(page: Parameters<typeof getFreshState>[0]): Promise<void> {
  await waitForAppMode(page, 'BATTLE');
  await waitForBattlePhase(page, 'MENU_ROOT');

  for (let turn = 0; turn < 8; turn += 1) {
    const current = await getFreshState(page);
    if (current.appMode === 'OVERWORLD' || current.appMode === 'ENDING_SEQUENCE') {
      return;
    }
    if (current.battle.canSpare) {
      await openBattleSubmenu(page, /mercy/i, 'battle-btn-mercy', 'SUBMENU_MERCY');
      await clickSemanticButton(page, /spare/i, 'battle-mercy-spare');
      await expect
        .poll(
          async () => {
            const m = (await getFreshState(page)).appMode;
            return m === 'OVERWORLD' || m === 'ENDING_SEQUENCE';
          },
          { timeout: 6_000 },
        )
        .toBe(true);
      return;
    }
    const healItem = current.saveSummary.inventory.includes('ITEM_DAD_BURGER')
      ? ('ITEM_DAD_BURGER' as const)
      : current.saveSummary.inventory.includes('ITEM_RAD_POP')
        ? ('ITEM_RAD_POP' as const)
        : null;
    if (current.player.hp <= 10 && healItem !== null) {
      await openBattleSubmenu(page, /item/i, 'battle-btn-item', 'SUBMENU_ITEM');
      await clickSemanticButton(
        page,
        healItem === 'ITEM_DAD_BURGER' ? /Dad's Charcoal Burger/i : /Rad-Pop/i,
        `item-${healItem}`,
      );
      await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');
      continue;
    }
    await openBattleSubmenu(page, /act/i, 'battle-btn-act', 'SUBMENU_ACT');
    await clickSemanticButton(
      page,
      /kickflip|compliment|battery|pet|boombox|remix|cheer|censor|personal space|undernovela|un-censor|accept/i,
      'battle-act-1',
    );
    await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
    await pressConfirm(page, 'KeyZ');
    await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
    await page.waitForTimeout(120);
    await pressConfirm(page, 'KeyZ');
    await waitForBattlePhase(page, 'MENU_ROOT');
  }
}

async function fightActiveEncounter(
  page: Parameters<typeof getFreshState>[0],
  bars: 1 | 3 = 1,
): Promise<void> {
  await waitForAppMode(page, 'BATTLE');
  await waitForBattlePhase(page, 'MENU_ROOT');

  let fightActions = 0;
  const deadline = Date.now() + 90_000;
  while (fightActions < 16 && Date.now() < deadline) {
    const snap = await getFreshState(page);
    if (snap.appMode === 'OVERWORLD' || snap.appMode === 'ENDING_SEQUENCE') {
      return;
    }
    if (snap.battle.phase === 'MENU_ROOT') {
      if (snap.player.hp <= 12) {
        const healItem = snap.saveSummary.inventory.includes('ITEM_DAD_BURGER')
          ? ('ITEM_DAD_BURGER' as const)
          : snap.saveSummary.inventory.includes('ITEM_NEON_FIZZ')
            ? ('ITEM_NEON_FIZZ' as const)
            : snap.saveSummary.inventory.includes('ITEM_RAD_POP')
              ? ('ITEM_RAD_POP' as const)
              : null;
        if (healItem !== null) {
          await openBattleSubmenu(page, /item/i, 'battle-btn-item', 'SUBMENU_ITEM');
          await clickSemanticButton(
            page,
            healItem === 'ITEM_DAD_BURGER'
              ? /Dad's Charcoal Burger/i
              : healItem === 'ITEM_NEON_FIZZ'
                ? /Neon Fizz/i
                : /Rad-Pop/i,
            `item-${healItem}`,
          );
          await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
          await pressConfirm(page, 'KeyZ');
          await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
          await page.waitForTimeout(120);
          await pressConfirm(page, 'KeyZ');
          await waitForBattlePhase(page, 'MENU_ROOT');
          continue;
        }
      }
      fightActions += 1;
      await openBattleSubmenu(page, /fight/i, 'battle-btn-fight', 'SUBMENU_TARGET');
      await page.waitForTimeout(110);
      const tStart = Date.now();
      await page.keyboard.press('KeyZ');
      await waitForBattlePhase(page, 'FIGHT_TIMING_BAR');
      await page.waitForTimeout(Math.max(0, 712 - (Date.now() - tStart)));
      if (bars === 3) {
        await page.keyboard.press('KeyZ');
        await page.waitForTimeout(163);
        await page.keyboard.press('KeyZ');
        await page.waitForTimeout(163);
      }
      await pressConfirm(page, 'KeyZ');
    } else if (
      snap.battle.phase === 'PLAYER_ACTION_RESOLVE' ||
      snap.battle.phase === 'ENEMY_SPEECH_BUBBLE'
    ) {
      await page.waitForTimeout(120);
      await pressConfirm(page, 'KeyZ');
    } else {
      await page.waitForTimeout(60);
    }
  }
}

async function traverseCribToSnowdin(page: Parameters<typeof getFreshState>[0]): Promise<void> {
  await waitForRoom(page, 'ROOM_FRESH_CRIB');
  await steerPlayerTo(page, 320, 446, { axisOrder: 'x-first' });
  await holdKey(page, 'ArrowDown', 120);
  await waitForRoom(page, 'ROOM_NEON_SNOWDIN');
}

async function traverseSnowdinToAlley(page: Parameters<typeof getFreshState>[0]): Promise<void> {
  await steerThroughWaypoints(page, 'ROOM_NEON_SNOWDIN', [
    { x: 956, y: 236, axisOrder: 'y-first', tolerancePx: 3 },
    { x: 956, y: 272, axisOrder: 'y-first', tolerancePx: 4 },
    { x: 1040, y: 272, axisOrder: 'x-first', tolerancePx: 4 },
  ]);
  await holdKey(page, 'ArrowRight', 320);
  await waitForRoom(page, 'ROOM_CARPET_ALLEY');
}

async function traverseAlleyToAntiVoid(page: Parameters<typeof getFreshState>[0]): Promise<void> {
  await steerThroughWaypoints(page, 'ROOM_CARPET_ALLEY', [
    { x: 876, y: 200, axisOrder: 'y-first', tolerancePx: 4 },
    { x: 876, y: 152, axisOrder: 'y-first', tolerancePx: 3 },
    { x: 928, y: 152, axisOrder: 'x-first', tolerancePx: 3 },
  ]);
  await holdDirectionSaveStar(page);
  await steerThroughWaypoints(page, 'ROOM_CARPET_ALLEY', [
    { x: 968, y: 152, axisOrder: 'x-first', tolerancePx: 3 },
    { x: 968, y: 272, axisOrder: 'y-first', tolerancePx: 4 },
  ]);
  await holdKey(page, 'ArrowRight', 320);
  await waitForRoom(page, 'ROOM_ANTI_VOID');
}

async function holdDirectionSaveStar(page: Parameters<typeof getFreshState>[0]): Promise<void> {
  await holdKey(page, 'ArrowDown', 24);
  await pressConfirm(page, 'KeyZ');
  await waitForDialogueOpen(page, true);
  await advanceActiveDialogueToEnd(page);
}

async function triggerErrorInAntiVoid(page: Parameters<typeof getFreshState>[0]): Promise<void> {
  await steerThroughWaypoints(page, 'ROOM_ANTI_VOID', [
    { x: 300, y: 274, axisOrder: 'y-first' },
    { x: 590, y: 274, axisOrder: 'x-first', tolerancePx: 4 },
  ]);
  await holdKey(page, 'ArrowRight', 120);
  await waitForDialogueOpen(page, true);
  await advanceActiveDialogueToEnd(page);
  await pressConfirm(page, 'KeyZ');
  await waitForAppMode(page, 'BATTLE');
}

async function traverseAntiVoidToDoodleSphere(
  page: Parameters<typeof getFreshState>[0],
): Promise<void> {
  await steerThroughWaypoints(page, 'ROOM_ANTI_VOID', [
    { x: 590, y: 216, axisOrder: 'y-first', tolerancePx: 4 },
    { x: 710, y: 216, axisOrder: 'x-first', tolerancePx: 4 },
    { x: 710, y: 256, axisOrder: 'y-first', tolerancePx: 4 },
    { x: 850, y: 256, axisOrder: 'x-first', tolerancePx: 4 },
  ]);
  await holdKey(page, 'ArrowRight', 260);
  await waitForRoom(page, 'ROOM_SAVE_SCREEN');

  await steerPlayerTo(page, 256, 200, {
    axisOrder: 'x-first',
    tolerancePx: 3,
    faceAfter: 'up',
  });
  await pressConfirm(page, 'KeyZ');
  await waitForDialogueOpen(page, true);
  await advanceActiveDialogueToEnd(page);

  await steerPlayerTo(page, 596, 240, { axisOrder: 'y-first', tolerancePx: 4 });
  await holdKey(page, 'ArrowRight', 260);
  await waitForRoom(page, 'ROOM_DOODLE_SPHERE');
}

test.describe('Tier 4 — Real-World Full Application Journeys (9 Scenarios)', () => {
  test(
    'J-01: First-time exploration, gesture audio unlock, Crib collectibles, Snowdin skate, Moldsmal Spare & SAVE',
    { tag: ['@full-game', '@tier4'] },
    async ({ page }) => {
      test.setTimeout(90_000);
      await page.goto('/');
      await waitForAppReady(page);
      await assertPreGestureAudioLocked(page);
      await assertCanvasNonBlank(page, 6, 0.05);

      await unlockAudioViaGesture(page, 'click');
      await assertAudioAdvancingAndActive(page, 250);
      await advanceIntroToOverworld(page);
      await waitForRoom(page, 'ROOM_FRESH_CRIB');

      // Inspect Crib collectibles organically (y=88 + y-first clears crib_cassette_shelf bottom y=78 cleanly)
      await steerPlayerTo(page, 80, 88, { axisOrder: 'y-first', tolerancePx: 3, faceAfter: 'up' });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await steerPlayerTo(page, 192, 88, {
        axisOrder: 'y-first',
        tolerancePx: 3,
        faceAfter: 'up',
      });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await steerPlayerTo(page, 416, 88, {
        axisOrder: 'y-first',
        tolerancePx: 3,
        faceAfter: 'up',
      });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await traverseCribToSnowdin(page);

      // Talk to COOL DUDE Papyrus & Alphys CRT
      await steerPlayerTo(page, 370, 122, {
        axisOrder: 'y-first',
        tolerancePx: 3,
        faceAfter: 'down',
      });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await steerThroughWaypoints(
        page,
        'ROOM_NEON_SNOWDIN',
        [
          { x: 500, y: 90, axisOrder: 'y-first', tolerancePx: 3 },
          { x: 772, y: 90, axisOrder: 'x-first', tolerancePx: 3 },
        ],
        { faceAfter: 'down' },
      );
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      // Skate & kickflip over hazard cone (descend at x=500 clear of DuckTales tape x<=474)
      await steerThroughWaypoints(page, 'ROOM_NEON_SNOWDIN', [
        { x: 500, y: 90, axisOrder: 'x-first', tolerancePx: 3 },
        { x: 500, y: 236, axisOrder: 'y-first', tolerancePx: 3 },
        { x: 470, y: 236, axisOrder: 'x-first', tolerancePx: 3 },
        { x: 470, y: 288, axisOrder: 'y-first', tolerancePx: 3 },
      ]);
      await pressSkateToggle(page);
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(60);
      await pressTrick(page);
      await expect
        .poll(async () => (await getFreshState(page)).player.moveState, { timeout: 2_000 })
        .toBe('SKATE_CRUISE');
      await page.keyboard.up('ArrowRight');
      await pressSkateToggle(page);

      // Spare 90s Skater Moldsmal organically
      await steerPlayerTo(page, 914, 236, {
        axisOrder: 'y-first',
        tolerancePx: 3,
        faceAfter: 'down',
      });
      await pressConfirm(page, 'KeyZ');
      await spareActiveEncounter(page);
      await waitForAppMode(page, 'OVERWORLD');

      // Return to Snowdin Rad-Point SAVE star & save (stand below snowdin_save_star y=144..176)
      await steerThroughWaypoints(
        page,
        'ROOM_NEON_SNOWDIN',
        [
          { x: 240, y: 236, axisOrder: 'y-first', tolerancePx: 3 },
          { x: 240, y: 198, axisOrder: 'y-first', tolerancePx: 3 },
        ],
        { faceAfter: 'up' },
      );
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await assertLastSfxId(page, 'SFX_SAVE_STAR');
      await advanceActiveDialogueToEnd(page);

      const state = await getFreshState(page);
      expect(state.saveSummary.sparedCount).toBeGreaterThanOrEqual(1);
      expect(state.player.lv).toBe(1);
      expect(state.player.hp).toBe(state.player.maxHp);
      expect(state.player.styleScore).toBeGreaterThan(0);
      expect(state.saveSummary.collectibles).toContain('COLLECT_APRIL_CALENDAR');
      expect(state.saveSummary.collectibles).toContain('COLLECT_CASSETTE_VOL3_NOTE');
      expect(state.saveSummary.collectibles).toContain('COLLECT_FURBY_SHRINE');

      const saveData = await readSaveData(page);
      expect(saveData?.version).toBe(1);
      expect(saveData?.sparedCount).toBeGreaterThanOrEqual(1);
    },
  );

  test(
    'J-02: Full organic Pacifist run bypassing Pops -> Ending A ("Maximum Radical")',
    { tag: ['@full-game', '@tier4'] },
    async ({ page }) => {
      test.setTimeout(180_000);
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 199502);

      await traverseCribToSnowdin(page);

      // Encounter 1: Moldsmal Spare
      await steerThroughWaypoints(
        page,
        'ROOM_NEON_SNOWDIN',
        [
          { x: 160, y: 236, axisOrder: 'y-first' },
          { x: 914, y: 236, axisOrder: 'x-first', tolerancePx: 3 },
        ],
        { faceAfter: 'down' },
      );
      await pressConfirm(page, 'KeyZ');
      await spareActiveEncounter(page);
      await traverseSnowdinToAlley(page);

      // Encounter 2 & 3: Collect Cloudy Shades (+4 DF + 1.5s INV), then spare Furby Swarm & DJ Blook
      await steerThroughWaypoints(
        page,
        'ROOM_CARPET_ALLEY',
        [
          { x: 128, y: 200, axisOrder: 'y-first', tolerancePx: 3 },
          { x: 128, y: 164, axisOrder: 'y-first', tolerancePx: 3 },
        ],
        { faceAfter: 'up' },
      );
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      const postCrateState = await getFreshState(page);
      if (
        postCrateState.saveSummary.armorId !== 'ARMOR_CLOUDY_SHADES' &&
        postCrateState.saveSummary.inventory.includes('ARMOR_CLOUDY_SHADES')
      ) {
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
      }

      await steerThroughWaypoints(
        page,
        'ROOM_CARPET_ALLEY',
        [
          { x: 450, y: 200, axisOrder: 'y-first', tolerancePx: 3 },
          { x: 450, y: 236, axisOrder: 'y-first', tolerancePx: 3 },
        ],
        { faceAfter: 'down' },
      );
      await pressConfirm(page, 'KeyZ');
      await spareActiveEncounter(page);

      // Heal at Carpet Alley Save Star before DJ Napstablook
      await steerThroughWaypoints(page, 'ROOM_CARPET_ALLEY', [
        { x: 876, y: 200, axisOrder: 'y-first', tolerancePx: 4 },
        { x: 876, y: 152, axisOrder: 'y-first', tolerancePx: 3 },
        { x: 928, y: 152, axisOrder: 'x-first', tolerancePx: 3 },
      ]);
      await holdDirectionSaveStar(page);

      await steerThroughWaypoints(
        page,
        'ROOM_CARPET_ALLEY',
        [
          { x: 816, y: 152, axisOrder: 'y-first', tolerancePx: 3 },
          { x: 816, y: 214, axisOrder: 'y-first', tolerancePx: 3 },
        ],
        { faceAfter: 'down' },
      );
      await pressConfirm(page, 'KeyZ');
      await spareActiveEncounter(page);
      await traverseAlleyToAntiVoid(page);

      // Encounter 4: Error!Sans Spare
      await triggerErrorInAntiVoid(page);
      await spareActiveEncounter(page);
      await traverseAntiVoidToDoodleSphere(page);

      // Encounter 5: Climax Empathy + Fresh!Ink Booyah -> ENDING_A
      await steerPlayerTo(page, 660, 272, {
        axisOrder: 'y-first',
        tolerancePx: 3,
        faceAfter: 'right',
      });
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'BATTLE');
      await waitForBattlePhase(page, 'MENU_ROOT');

      await clickSemanticButton(page, /act/i, 'battle-btn-act');
      await expect(getSemanticButton(page, /remember porch/i)).toHaveCount(0);
      await pressCancel(page, 'KeyX');

      await spareActiveEncounter(page);
      const ending = await waitForAppMode(page, 'ENDING_SEQUENCE');
      expect(ending.dadState.discovered).toBe(false);
      expect(ending.player.lv).toBe(1);
      expect(ending.saveSummary.bonkedCount).toBe(0);
      expect(ending.meta.endingsSeen).toContain('ENDING_A');
    },
  );

  test(
    'J-03: Aggressive / mask-crack run reaching ENDING_C ("Static Overdrive") cleanly',
    { tag: ['@full-game', '@tier4'] },
    async ({ page }) => {
      test.setTimeout(180_000);
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 199503);

      await traverseCribToSnowdin(page);

      // Save & Fight Moldsmal
      await steerThroughWaypoints(
        page,
        'ROOM_NEON_SNOWDIN',
        [
          { x: 160, y: 236, axisOrder: 'y-first' },
          { x: 914, y: 236, axisOrder: 'x-first', tolerancePx: 3 },
        ],
        { faceAfter: 'down' },
      );
      await pressConfirm(page, 'KeyZ');
      await fightActiveEncounter(page, 1);
      await traverseSnowdinToAlley(page);

      // Pick up Cloudy Neon Shades & Boombox Deck organically in Carpet Alley & equip via [C] Camp Menu
      await steerThroughWaypoints(
        page,
        'ROOM_CARPET_ALLEY',
        [
          { x: 128, y: 200, axisOrder: 'y-first', tolerancePx: 3 },
          { x: 128, y: 164, axisOrder: 'y-first', tolerancePx: 3 },
        ],
        { faceAfter: 'up' },
      );
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await steerThroughWaypoints(
        page,
        'ROOM_CARPET_ALLEY',
        [
          { x: 704, y: 200, axisOrder: 'y-first', tolerancePx: 3 },
          { x: 704, y: 182, axisOrder: 'y-first', tolerancePx: 3 },
        ],
        { faceAfter: 'up' },
      );
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      const preEquipState = await getFreshState(page);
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
      if (
        preEquipState.saveSummary.armorId !== 'ARMOR_CLOUDY_SHADES' &&
        preEquipState.saveSummary.inventory.includes('ARMOR_CLOUDY_SHADES')
      ) {
        await clickSemanticButton(
          page,
          /Cloudy Neon Shades|ARMOR_CLOUDY_SHADES/i,
          'item-ARMOR_CLOUDY_SHADES',
        );
        await expect
          .poll(async () => (await getFreshState(page)).saveSummary.armorId, { timeout: 3_000 })
          .toBe('ARMOR_CLOUDY_SHADES');
      }
      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'OVERWORLD');

      // Fight Furby & DJ Blook
      await steerThroughWaypoints(
        page,
        'ROOM_CARPET_ALLEY',
        [
          { x: 450, y: 200, axisOrder: 'y-first', tolerancePx: 3 },
          { x: 450, y: 236, axisOrder: 'y-first', tolerancePx: 3 },
        ],
        { faceAfter: 'down' },
      );
      await pressConfirm(page, 'KeyZ');
      await fightActiveEncounter(page, 3);

      // Heal at Carpet Alley Save Star before DJ Napstablook
      await steerThroughWaypoints(page, 'ROOM_CARPET_ALLEY', [
        { x: 876, y: 200, axisOrder: 'y-first', tolerancePx: 4 },
        { x: 876, y: 152, axisOrder: 'y-first', tolerancePx: 3 },
        { x: 928, y: 152, axisOrder: 'x-first', tolerancePx: 3 },
      ]);
      await holdDirectionSaveStar(page);

      await steerThroughWaypoints(
        page,
        'ROOM_CARPET_ALLEY',
        [
          { x: 816, y: 152, axisOrder: 'y-first', tolerancePx: 3 },
          { x: 816, y: 214, axisOrder: 'y-first', tolerancePx: 3 },
        ],
        { faceAfter: 'down' },
      );
      await pressConfirm(page, 'KeyZ');
      await fightActiveEncounter(page, 3);
      await traverseAlleyToAntiVoid(page);

      // Save at Anti-Void or fight Error!Sans
      await triggerErrorInAntiVoid(page);
      await fightActiveEncounter(page, 3);
      await traverseAntiVoidToDoodleSphere(page);

      // Heal at Doodle Sphere Save Star before Climax FIGHT
      await steerPlayerTo(page, 160, 228, {
        axisOrder: 'x-first',
        tolerancePx: 3,
        faceAfter: 'up',
      });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await steerPlayerTo(page, 660, 272, {
        axisOrder: 'y-first',
        tolerancePx: 3,
        faceAfter: 'right',
      });
      await pressConfirm(page, 'KeyZ');
      await fightActiveEncounter(page, 3);

      const ending = await waitForAppMode(page, 'ENDING_SEQUENCE');
      expect(ending.saveSummary.bonkedCount).toBeGreaterThanOrEqual(4);
      expect(ending.player.lv).toBeGreaterThanOrEqual(3);
      expect(ending.meta.endingsSeen).toContain('ENDING_C');
    },
  );

  test(
    'J-04: Complete deep-cut Dad discovery, 18-joke pool, Visit 1-3 & Secret Ending ★',
    { tag: ['@full-game', '@tier4'] },
    async ({ page }) => {
      test.setTimeout(240_000);
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 199504);

      // Crib: Cassette Vol. 3 (- P) + Boombox desk (KEY_BOOMBOX)
      await steerPlayerTo(page, 192, 88, { axisOrder: 'y-first', tolerancePx: 3, faceAfter: 'up' });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await steerPlayerTo(page, 148, 298, {
        axisOrder: 'y-first',
        tolerancePx: 3,
        faceAfter: 'down',
      });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await traverseCribToSnowdin(page);
      const neonStats = await sampleRegionStats(page);

      // Alphys CRT (89.4 FM clue) + exit East around Alphys CRT to Carpet Alley
      await steerThroughWaypoints(
        page,
        'ROOM_NEON_SNOWDIN',
        [
          { x: 160, y: 240, axisOrder: 'y-first' },
          { x: 600, y: 94, axisOrder: 'y-first', tolerancePx: 3 },
          { x: 772, y: 94, axisOrder: 'x-first', tolerancePx: 3 },
        ],
        { faceAfter: 'down' },
      );
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);
      await steerThroughWaypoints(page, 'ROOM_NEON_SNOWDIN', [
        { x: 830, y: 94, axisOrder: 'x-first', tolerancePx: 3 },
        { x: 830, y: 240, axisOrder: 'y-first' },
        { x: 1040, y: 240, axisOrder: 'x-first' },
      ]);
      await holdKey(page, 'ArrowRight', 220);
      await waitForRoom(page, 'ROOM_CARPET_ALLEY');

      // Tune Boombox to 89.4 FM at Alley Dead-End Cone
      await steerThroughWaypoints(
        page,
        'ROOM_CARPET_ALLEY',
        [
          { x: 240, y: 360, axisOrder: 'y-first' },
          { x: 784, y: 360, axisOrder: 'x-first' },
          { x: 784, y: 430, axisOrder: 'y-first' },
        ],
        { faceAfter: 'down' },
      );
      await pressConfirm(page, 'KeyZ');
      const tuner = page.getByLabel(/frequency|fm/i).or(page.getByTestId('boombox-fm-input'));
      await expect(tuner).toBeVisible();
      await tuner.fill('89.4');
      await clickSemanticButton(page, /tune|confirm/i, 'btn-tune-fm');

      const porchState = await waitForRoom(page, 'ROOM_DAD_PORCH');
      expect(porchState.dadState.discovered).toBe(true);
      await assertShellTheme(page, 'porch');
      await assertTrackId(page, 'TAPE_05_PORCH_LIGHT');
      const porchStats = await sampleRegionStats(page);
      assertPaletteShift(neonStats, porchStats, 'porch');

      // Walk to Pops at (352, 126) and complete Visit 1-3 + all 18 jokes
      await steerPlayerTo(page, 352, 126, { axisOrder: 'y-first', faceAfter: 'down' });

      let totalJokesHeard = 0;
      for (let visit = 1; visit <= 3; visit += 1) {
        await pressConfirm(page, 'KeyZ');
        await waitForAppMode(page, 'DAD_PORCH_HANGOUT');
        await expect(getDadPorchMenuLocator(page)).toBeVisible();

        if (visit === 1) {
          await clickSemanticButton(page, /burger|grill/i, 'btn-dad-burger');
          await waitForDialogueOpen(page, true);
          await advanceActiveDialogueToEnd(page);
        }

        for (let j = 0; j < 6; j += 1) {
          totalJokesHeard += 1;
          await clickSemanticButton(page, /swap dad jokes|joke/i, 'btn-dad-joke');
          await expect
            .poll(async () => (await getFreshState(page)).dadState.jokesHeard.length, {
              timeout: 4_000,
            })
            .toBe(totalJokesHeard);
          await advanceActiveDialogueToEnd(page);
        }

        await clickSemanticButton(page, /check in|chat/i, 'btn-dad-chat');
        await waitForDialogueOpen(page, true);
        await advanceActiveDialogueToEnd(page);
        await clickSemanticButton(page, /leave/i, 'btn-dad-leave');
        await waitForAppMode(page, 'OVERWORLD');
      }

      const afterVisit3 = await getFreshState(page);
      expect(afterVisit3.dadState.visits).toBeGreaterThanOrEqual(3);
      expect(afterVisit3.dadState.jokesHeard).toHaveLength(18);
      for (const jokeId of JOKE_IDS) {
        expect(afterVisit3.dadState.jokesHeard).toContain(jokeId);
      }
      expect(afterVisit3.dadState.hasHelmet).toBe(true);
      expect(afterVisit3.dadState.hasPolaroid).toBe(true);
      expect(afterVisit3.dadState.hasBadge).toBe(true);

      if (
        afterVisit3.saveSummary.armorId !== 'ARMOR_DAD_HELMET' &&
        afterVisit3.saveSummary.inventory.includes('ARMOR_DAD_HELMET')
      ) {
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
      }

      // Exit Porch via bottom-left steps -> Alley -> Anti-Void -> SAVE Screen -> Doodle Sphere
      await steerThroughWaypoints(page, 'ROOM_DAD_PORCH', [
        { x: 112, y: 126, axisOrder: 'x-first' },
        { x: 112, y: 474, axisOrder: 'y-first' },
      ]);
      await holdKey(page, 'ArrowDown', 200);
      await waitForRoom(page, 'ROOM_CARPET_ALLEY');

      await steerThroughWaypoints(page, 'ROOM_CARPET_ALLEY', [
        { x: 688, y: 200, axisOrder: 'y-first', tolerancePx: 4 },
        { x: 876, y: 200, axisOrder: 'x-first', tolerancePx: 4 },
        { x: 876, y: 152, axisOrder: 'y-first', tolerancePx: 3 },
        { x: 968, y: 152, axisOrder: 'x-first', tolerancePx: 3 },
        { x: 968, y: 272, axisOrder: 'y-first', tolerancePx: 4 },
      ]);
      await holdKey(page, 'ArrowRight', 320);
      await waitForRoom(page, 'ROOM_ANTI_VOID');

      await triggerErrorInAntiVoid(page);
      await spareActiveEncounter(page);
      await traverseAntiVoidToDoodleSphere(page);

      await steerPlayerTo(page, 660, 272, {
        axisOrder: 'y-first',
        tolerancePx: 3,
        faceAfter: 'right',
      });
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'BATTLE');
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

      const starEnding = await waitForAppMode(page, 'ENDING_SEQUENCE');
      expect(starEnding.meta.endingsSeen).toContain('ENDING_STAR');
      expect(starEnding.meta.dadRemembered).toBe(true);
    },
  );

  test(
    'J-05: Game Over ("STAY FRESH") and SAVE star checkpoint recovery journey',
    { tag: ['@full-game', '@tier4'] },
    async ({ page }) => {
      test.setTimeout(150_000);
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);
      await debugSetSeed(page, 1010);

      await traverseCribToSnowdin(page);

      // Save at Snowdin Rad-Point SAVE star (y-first clears left edge of snowdin_save_star)
      await steerPlayerTo(page, 240, 122, {
        axisOrder: 'y-first',
        tolerancePx: 3,
        faceAfter: 'down',
      });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await assertLastSfxId(page, 'SFX_SAVE_STAR');
      await advanceActiveDialogueToEnd(page);

      const savedBeforeDeath = await readSaveData(page);
      expect(savedBeforeDeath).not.toBeNull();

      // Trigger Moldsmal organically (step East past snowdin_save_star x=256 first)
      await steerThroughWaypoints(
        page,
        'ROOM_NEON_SNOWDIN',
        [
          { x: 290, y: 122, axisOrder: 'x-first', tolerancePx: 3 },
          { x: 290, y: 236, axisOrder: 'y-first' },
          { x: 914, y: 236, axisOrder: 'x-first', tolerancePx: 3 },
        ],
        { faceAfter: 'down' },
      );
      await pressConfirm(page, 'KeyZ');
      await waitForAppMode(page, 'BATTLE');
      await waitForBattlePhase(page, 'MENU_ROOT');

      let checks = 0;
      const deathDeadline = Date.now() + 115_000;
      while (checks < 28 && Date.now() < deathDeadline) {
        const snap = await getFreshState(page);
        if (snap.appMode === 'GAME_OVER') {
          break;
        }
        if (snap.battle.phase === 'MENU_ROOT') {
          checks += 1;
          await openBattleSubmenu(page, /act/i, 'battle-btn-act', 'SUBMENU_ACT');
          await clickSemanticButton(page, /check/i, 'battle-act-0');
          await waitForBattlePhase(page, 'PLAYER_ACTION_RESOLVE');
          await pressConfirm(page, 'KeyZ');
          await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
          await page.waitForTimeout(120);
          await pressConfirm(page, 'KeyZ');
        } else if (snap.battle.phase === 'ENEMY_BULLET_WAVE') {
          await holdKey(page, 'ArrowUp', 220);
          await holdKey(page, 'ArrowLeft', 320);
          await holdKey(page, 'ArrowRight', 360);
          await page.waitForTimeout(80);
        } else if (
          snap.battle.phase === 'PLAYER_ACTION_RESOLVE' ||
          snap.battle.phase === 'ENEMY_SPEECH_BUBBLE'
        ) {
          await page.waitForTimeout(120);
          await pressConfirm(page, 'KeyZ');
        } else {
          await page.waitForTimeout(80);
        }
      }

      await waitForAppMode(page, 'GAME_OVER');
      await expect(page.getByTestId('ui-overlay')).toContainText(/STAY FRESH/i);
      await clickSemanticButton(page, /stay fresh|reload|retry/i, 'btn-gameover-reload');

      const recovered = await waitForAppMode(page, 'OVERWORLD');
      expect(recovered.roomId).toBe(savedBeforeDeath?.roomId);
      expect(recovered.player.hp).toBe(recovered.player.maxHp);
      expect(recovered.battle.active).toBe(false);
    },
  );

  test(
    'J-06: Cross-reset meta-memory and save-corruption resilience journey',
    { tag: ['@full-game', '@tier4'] },
    async ({ page }) => {
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);

      await traverseCribToSnowdin(page);
      await steerPlayerTo(page, 240, 122, {
        axisOrder: 'y-first',
        tolerancePx: 3,
        faceAfter: 'down',
      });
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
      await expect(getDialogueBoxLocator(page)).toContainText(
        /Run #2|reset #1|again|welcome back/i,
      );
      const metaAfterReset = await readMetaData(page);
      expect(metaAfterReset?.resetCount).toBe(1);

      await writeCorruptSaveNow(page, '{corrupt_mid_session');
      await page.reload();
      const recovered = await waitForAppReady(page);
      expect(recovered.saveSummary.corruptedRecovered).toBe(true);
      expect(recovered.appMode).toBe('TITLE_SCREEN');
      expect(recovered.meta.resetCount).toBe(1);
    },
  );

  test(
    'J-07: Completionist collector, [M] Mixtape Jukebox & hard-reload persistence journey',
    { tag: ['@full-game', '@tier4'] },
    async ({ page }) => {
      test.setTimeout(90_000);
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await advanceIntroToOverworld(page);

      await pressCampMenu(page, 'KeyC');
      await waitForAppMode(page, 'CAMP_MENU');
      await expect(getCampMenuLocator(page)).toBeVisible();
      await clickSemanticButton(page, /codex/i, 'camp-tab-codex');
      await pressCancel(page, 'KeyX');
      await waitForAppMode(page, 'OVERWORLD');

      // Collect Crib items (y=84 avoids crib_cassette_shelf bottom edge)
      await steerPlayerTo(page, 80, 84, { axisOrder: 'y-first', tolerancePx: 3, faceAfter: 'up' });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await steerPlayerTo(page, 82, 126, { axisOrder: 'y-first', faceAfter: 'down' });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await traverseCribToSnowdin(page);

      // Collect Snowdin DuckTales VHS from above, then walk East cleanly around props to Carpet Alley
      await steerPlayerTo(page, 448, 122, {
        axisOrder: 'y-first',
        tolerancePx: 3,
        faceAfter: 'down',
      });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      await steerThroughWaypoints(page, 'ROOM_NEON_SNOWDIN', [
        { x: 500, y: 122, axisOrder: 'x-first' },
        { x: 500, y: 240, axisOrder: 'y-first' },
        { x: 1040, y: 240, axisOrder: 'x-first' },
      ]);
      await holdKey(page, 'ArrowRight', 220);
      await waitForRoom(page, 'ROOM_CARPET_ALLEY');

      // Grind Alley rail organically to unlock TAPE_02_SKATE_OR_BE_SK8D
      await steerThroughWaypoints(page, 'ROOM_CARPET_ALLEY', [
        { x: 240, y: 176, axisOrder: 'y-first' },
        { x: 330, y: 176, axisOrder: 'x-first' },
      ]);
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
      await pressSkateToggle(page);

      // Hot-swap to TAPE_02 via [M] Mixtape Deck
      await pressBoombox(page);
      await expect(getMixtapeDeckLocator(page)).toBeVisible();
      await clickSemanticButton(page, /TAPE 02|SKATE OR BE SK8D/i, 'tape-TAPE_02_SKATE_OR_BE_SK8D');
      await assertTrackId(page, 'TAPE_02_SKATE_OR_BE_SK8D');
      await assertAudioAdvancingAndActive(page, 220);
      await pressCancel(page, 'KeyX');

      // Save at Alley Save Star & hard-reload verify persistence
      await steerPlayerTo(page, 928, 156, {
        axisOrder: 'y-first',
        tolerancePx: 3,
        faceAfter: 'down',
      });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await advanceActiveDialogueToEnd(page);

      const savedBeforeReload = await readSaveData(page);
      expect(savedBeforeReload?.activeTapeId).toBe('TAPE_02_SKATE_OR_BE_SK8D');
      expect(savedBeforeReload?.unlockedTapes).toContain('TAPE_02_SKATE_OR_BE_SK8D');

      await page.reload();
      await waitForAppMode(page, 'TITLE_SCREEN');
      await clickSemanticButton(page, /continue/i, 'btn-continue');
      const restored = await waitForAppMode(page, 'OVERWORLD');
      expect(restored.roomId).toBe('ROOM_CARPET_ALLEY');
      expect(restored.audio.currentTrackId).toBe('TAPE_02_SKATE_OR_BE_SK8D');
      expect(restored.saveSummary.unlockedTapes).toEqual(savedBeforeReload?.unlockedTapes);
      expect(restored.saveSummary.collectibles).toContain('COLLECT_APRIL_CALENDAR');
      expect(restored.saveSummary.collectibles).toContain('COLLECT_PINKIE_DECAL');
      expect(restored.saveSummary.collectibles).toContain('COLLECT_DUCKTALES_TAPE');
    },
  );

  test(
    'J-08: Mobile 390x844 full touch-only gameplay journey with zero keyboard events',
    { tag: ['@full-game', '@tier4'] },
    async ({ browser }) => {
      test.setTimeout(90_000);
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

        await tapSemanticButton(mobilePage, /new game/i, 'btn-new-game');
        for (let step = 0; step < 24; step += 1) {
          if ((await getFreshState(mobilePage)).appMode === 'OVERWORLD') {
            break;
          }
          await tapSemanticButton(mobilePage, /^x$|cancel/i, 'touch-x');
          await mobilePage.waitForTimeout(35);
          await tapSemanticButton(mobilePage, /^z$|confirm/i, 'touch-z');
          await mobilePage.waitForTimeout(75);
        }

        await waitForAppMode(mobilePage, 'OVERWORLD');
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

        // Walk to Snowdin purely via touch D-pad
        await steerPlayerTo(mobilePage, 320, 446, { inputMode: 'touch', axisOrder: 'x-first' });
        const downBtn = mobilePage.getByTestId('touch-down');
        await downBtn.dispatchEvent('pointerdown', {
          pointerId: 1,
          pointerType: 'touch',
          isPrimary: true,
        });
        await mobilePage.waitForTimeout(140);
        await downBtn.dispatchEvent('pointerup', {
          pointerId: 1,
          pointerType: 'touch',
          isPrimary: true,
        });
        await waitForRoom(mobilePage, 'ROOM_NEON_SNOWDIN');

        // Toggle skate via touch and steer to Moldsmal battle
        await tapSemanticButton(mobilePage, /sk8|skate/i, 'touch-sk8');
        await expect
          .poll(async () => (await getFreshState(mobilePage)).player.isSkating, { timeout: 3_000 })
          .toBe(true);

        await steerThroughWaypoints(
          mobilePage,
          'ROOM_NEON_SNOWDIN',
          [
            { x: 160, y: 240, axisOrder: 'y-first' },
            { x: 914, y: 240, axisOrder: 'x-first' },
          ],
          { inputMode: 'touch', faceAfter: 'down' },
        );
        await tapSemanticButton(mobilePage, /^z$|confirm/i, 'touch-z');
        await waitForBattlePhase(mobilePage, 'MENU_ROOT');
        await assertNoHorizontalOverflow(mobilePage);

        await tapSemanticButton(mobilePage, /mercy/i, 'battle-btn-mercy');
        await tapSemanticButton(mobilePage, /flee/i, 'battle-mercy-flee');
        await waitForAppMode(mobilePage, 'OVERWORLD');

        await tapSemanticButton(mobilePage, /^m$|mixtape/i, 'touch-m');
        await expect(getMixtapeDeckLocator(mobilePage)).toBeVisible();
        await assertNoHorizontalOverflow(mobilePage);
      } finally {
        assertRuntimeGuardsClean(guards);
        await context.close();
      }
    },
  );

  test(
    'J-09: Accessibility-first Reduced Motion, Screen Shake OFF, CRT OFF, Mercy Pink & Instant Text journey',
    { tag: ['@full-game', '@tier4'] },
    async ({ page }) => {
      test.setTimeout(90_000);
      await page.goto('/');
      await unlockAudioViaGesture(page, 'click');
      await waitForAppMode(page, 'TITLE_SCREEN');

      await pressPause(page);
      await waitForAppMode(page, 'SETTINGS_OVERLAY');

      await clickSemanticButton(page, /reduced motion/i, 'toggle-reduced-motion');
      await clickSemanticButton(page, /shake/i, 'toggle-shake');
      await clickSemanticButton(page, /crt/i, 'toggle-crt');
      await clickSemanticButton(page, /mercy/i, 'toggle-mercy-color');
      await clickSemanticButton(page, /text speed/i, 'cycle-text-speed');
      await clickSemanticButton(page, /text speed/i, 'cycle-text-speed');

      await pressPause(page);
      await waitForAppMode(page, 'TITLE_SCREEN');

      await page.reload();
      const persisted = await waitForAppReady(page);
      expect(persisted.settings.reducedMotion).toBe(true);
      expect(persisted.settings.shake).toBe(false);
      expect(persisted.settings.crt).toBe(false);
      expect(persisted.settings.spareColor).toBe('pink');
      expect(persisted.settings.textSpeed).toBe('instant');
      await assertShellSettingsAttributes(page, persisted.settings);

      await advanceIntroToOverworld(page);
      await steerPlayerTo(page, 80, 88, { axisOrder: 'y-first', tolerancePx: 3, faceAfter: 'up' });
      await pressConfirm(page, 'KeyZ');
      await waitForDialogueOpen(page, true);
      await expect(getDialogueBoxLocator(page)).toBeVisible();
      await expect(getLiveRegionLocator(page)).not.toContainText('{{censor:');
      await assertRegionPixelsStable(page, { x: 8, y: 8, w: 60, h: 60 }, 200, 0);
      await advanceActiveDialogueToEnd(page);

      // Verify Pink Mercy renders cleanly inside organic Snowdin encounter
      await traverseCribToSnowdin(page);
      await steerThroughWaypoints(
        page,
        'ROOM_NEON_SNOWDIN',
        [
          { x: 160, y: 240, axisOrder: 'y-first' },
          { x: 914, y: 240, axisOrder: 'x-first' },
        ],
        { faceAfter: 'down' },
      );
      await pressConfirm(page, 'KeyZ');
      await waitForBattlePhase(page, 'MENU_ROOT');
      await spareActiveEncounter(page);
      await waitForAppMode(page, 'OVERWORLD');
    },
  );
});
