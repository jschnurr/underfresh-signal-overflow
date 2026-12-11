import { expect, type Locator, type Page } from '@playwright/test';
import { getFreshState, waitForAppMode, waitForBattlePhase } from './state.js';
import type { Direction, RoomId, SettingsData } from './types.js';

export function getAppShellLocator(page: Page): Locator {
  return page.locator('#app-shell');
}

export function getCanvasLocator(page: Page): Locator {
  return page.locator('#game-canvas');
}

export function getTitleBannerLocator(page: Page): Locator {
  return page.getByTestId('title-status-banner');
}

export function getLiveRegionLocator(page: Page): Locator {
  return page.getByTestId('dialogue-aria-live');
}

export function getUiOverlayLocator(page: Page): Locator {
  return page.getByTestId('ui-overlay');
}

export function getTouchControlsLocator(page: Page): Locator {
  return page.getByTestId('touch-controls');
}

export function getDialogueBoxLocator(page: Page): Locator {
  return page
    .getByRole('region', { name: /dialogue/i })
    .or(page.getByRole('dialog', { name: /dialogue/i }))
    .or(page.getByTestId('dialogue-box'));
}

export function getDialogueTextLocator(page: Page): Locator {
  return page.getByTestId('dialogue-text');
}

export function getSettingsDialogLocator(page: Page): Locator {
  return page
    .getByRole('dialog', { name: /settings|controls|accessibility/i })
    .or(page.getByTestId('settings-overlay'));
}

export function getCampMenuLocator(page: Page): Locator {
  return page.getByRole('dialog', { name: /camp|menu/i }).or(page.getByTestId('camp-menu'));
}

export function getMixtapeDeckLocator(page: Page): Locator {
  return page
    .getByRole('dialog', { name: /mixtape|boombox|jukebox/i })
    .or(page.getByTestId('mixtape-deck'));
}

export function getArchiveDialogLocator(page: Page): Locator {
  return page
    .getByRole('dialog', { name: /codex|archive|jukebox|lore/i })
    .or(page.getByTestId('lore-archive'));
}

export function getDadPorchMenuLocator(page: Page): Locator {
  return page
    .getByRole('dialog', { name: /porch|pops|dad/i })
    .or(page.getByTestId('dad-porch-menu'));
}

export function getSemanticButton(
  page: Page,
  namePattern: RegExp,
  testIdFallback?: string,
): Locator {
  const byRole = page.getByRole('button', { name: namePattern });
  if (testIdFallback !== undefined) {
    return byRole.or(page.getByTestId(testIdFallback));
  }
  return byRole;
}

export async function clickSemanticButton(
  page: Page,
  namePattern: RegExp,
  testIdFallback?: string,
): Promise<void> {
  const button = getSemanticButton(page, namePattern, testIdFallback).first();
  await expect(button).toBeVisible();
  await button.click();
}

export async function tapSemanticButton(
  page: Page,
  namePattern: RegExp,
  testIdFallback?: string,
): Promise<void> {
  const button = getSemanticButton(page, namePattern, testIdFallback).first();
  await expect(button).toBeVisible();
  await button.tap();
}

async function waitRenderedFrames(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            resolve();
          });
        });
      }),
  );
}

export async function pressConfirm(page: Page, key: 'Enter' | 'KeyZ' = 'KeyZ'): Promise<void> {
  await page.keyboard.press(key);
  await waitRenderedFrames(page);
}

export async function pressCancel(page: Page, key: 'KeyX' | 'ShiftLeft' = 'KeyX'): Promise<void> {
  await page.keyboard.press(key);
  await waitRenderedFrames(page);
}

export async function pressCampMenu(page: Page, key: 'KeyC' | 'Tab' = 'KeyC'): Promise<void> {
  await page.keyboard.press(key);
  await waitRenderedFrames(page);
}

export async function pressSkateToggle(page: Page): Promise<void> {
  await page.keyboard.press('KeyK');
  await waitRenderedFrames(page);
}

export async function pressTrick(page: Page): Promise<void> {
  await page.keyboard.press('Space');
  await waitRenderedFrames(page);
}

export async function pressBoombox(page: Page): Promise<void> {
  await page.keyboard.press('KeyM');
  await waitRenderedFrames(page);
}

export async function pressPause(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await waitRenderedFrames(page);
}

export async function holdKey(page: Page, key: string, durationMs: number): Promise<void> {
  await page.keyboard.down(key);
  try {
    await page.waitForTimeout(durationMs);
  } finally {
    await page.keyboard.up(key);
  }
}

export async function holdKeys(
  page: Page,
  keys: readonly string[],
  durationMs: number,
): Promise<void> {
  await page.evaluate((codes: readonly string[]) => {
    for (const code of codes) {
      window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
    }
  }, keys);
  try {
    await page.waitForTimeout(durationMs);
  } finally {
    await page.evaluate((codes: readonly string[]) => {
      for (let i = codes.length - 1; i >= 0; i -= 1) {
        const code = codes[i];
        if (code !== undefined) {
          window.dispatchEvent(
            new KeyboardEvent('keyup', { code, bubbles: true, cancelable: true }),
          );
        }
      }
    }, keys);
  }
}

export async function advanceIntroToOverworld(
  page: Page,
  options?: { allowResetConfirm?: boolean | undefined },
): Promise<void> {
  await expect
    .poll(
      async () =>
        page.evaluate((): string | null => {
          const win = window as unknown as { __FRESH_STATE__?: { appMode: string } };
          return win.__FRESH_STATE__?.appMode ?? null;
        }),
      { timeout: 10_000 },
    )
    .not.toBeNull();

  await expect
    .poll(async () => (await getFreshState(page)).appMode, { timeout: 10_000 })
    .not.toBe('BOOT');

  const initialMode = (await getFreshState(page)).appMode;
  if (initialMode === 'OVERWORLD') {
    return;
  }

  if (initialMode === 'TITLE_SCREEN') {
    const newGameBtn = getSemanticButton(page, /new game/i, 'btn-new-game').first();
    await expect(newGameBtn).toBeVisible();
    await newGameBtn.click();

    if (options?.allowResetConfirm === true) {
      const confirmReset = getSemanticButton(
        page,
        /confirm|yes|reset/i,
        'btn-confirm-reset',
      ).first();
      await expect(confirmReset).toBeVisible();
      await confirmReset.click();
    }

    await expect
      .poll(
        async () => {
          const mode = (await getFreshState(page)).appMode;
          return mode === 'HOST_INTRO' || mode === 'OVERWORLD';
        },
        { timeout: 6_000 },
      )
      .toBe(true);
  } else if (initialMode !== 'HOST_INTRO') {
    throw new Error(`advanceIntroToOverworld cannot run from AppMode ${initialMode}`);
  }

  for (let step = 0; step < 24; step += 1) {
    const mode = (await getFreshState(page)).appMode;
    if (mode === 'OVERWORLD') {
      return;
    }
    await pressCancel(page, 'KeyX');
    await page.waitForTimeout(35);
    await pressConfirm(page, 'KeyZ');
    await page.waitForTimeout(75);
  }

  expect((await getFreshState(page)).appMode).toBe('OVERWORLD');
}

export async function advanceActiveDialogueToEnd(page: Page, maxBeats = 12): Promise<void> {
  for (let beat = 0; beat < maxBeats; beat += 1) {
    const state = await getFreshState(page);
    if (!state.dialogue.open) {
      return;
    }
    await pressCancel(page, 'KeyX');
    await page.waitForTimeout(25);
    await pressConfirm(page, 'KeyZ');
    await page.waitForTimeout(40);
  }

  expect(
    (await getFreshState(page)).dialogue.open,
    `Dialogue remained open after ${maxBeats} beat advances`,
  ).toBe(false);
}

export interface SteerOptions {
  tolerancePx?: number | undefined;
  timeoutMs?: number | undefined;
  inputMode?: 'keyboard' | 'touch' | undefined;
  axisOrder?: 'x-first' | 'y-first' | undefined;
  faceAfter?: Direction | undefined;
  stopOnAppModeChange?: boolean | undefined;
}

export interface SteerWaypoint {
  x: number;
  y: number;
  axisOrder?: 'x-first' | 'y-first' | undefined;
  tolerancePx?: number | undefined;
}

const DIR_TO_KEY: Readonly<Record<Direction, string>> = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
};

const DIR_TO_TOUCH_TESTID: Readonly<Record<Direction, string>> = {
  up: 'touch-up',
  down: 'touch-down',
  left: 'touch-left',
  right: 'touch-right',
};

async function holdDirectionInput(
  page: Page,
  direction: Direction,
  durationMs: number,
  inputMode: 'keyboard' | 'touch',
): Promise<void> {
  if (inputMode === 'keyboard') {
    await holdKey(page, DIR_TO_KEY[direction], durationMs);
    return;
  }

  const btn = page.getByTestId(DIR_TO_TOUCH_TESTID[direction]);
  await expect(btn).toBeVisible();
  await btn.dispatchEvent('pointerdown', {
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
  });
  try {
    await page.waitForTimeout(durationMs);
  } finally {
    await btn.dispatchEvent('pointerup', {
      pointerId: 1,
      pointerType: 'touch',
      isPrimary: true,
    });
  }
}

export async function steerPlayerTo(
  page: Page,
  targetX: number,
  targetY: number,
  options?: SteerOptions,
): Promise<void> {
  const tolerance = options?.tolerancePx ?? 6;
  const timeoutMs = options?.timeoutMs ?? 15_000;
  const inputMode = options?.inputMode ?? 'keyboard';
  const axisOrder = options?.axisOrder ?? 'x-first';
  const stopOnAppModeChange = options?.stopOnAppModeChange ?? true;

  const initial = await getFreshState(page);
  const startRoomId: RoomId = initial.roomId;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const snap = await getFreshState(page);
    if ((stopOnAppModeChange && snap.appMode !== 'OVERWORLD') || snap.roomId !== startRoomId) {
      return;
    }

    const dx = targetX - snap.player.x;
    const dy = targetY - snap.player.y;
    if (Math.abs(dx) <= tolerance && Math.abs(dy) <= tolerance) {
      break;
    }

    const speed = snap.player.isSkating ? 225 : 135;
    let dir: Direction;
    let absDelta: number;

    if (axisOrder === 'y-first') {
      if (Math.abs(dy) > tolerance) {
        dir = dy > 0 ? 'down' : 'up';
        absDelta = Math.abs(dy);
      } else {
        dir = dx > 0 ? 'right' : 'left';
        absDelta = Math.abs(dx);
      }
    } else if (Math.abs(dx) > tolerance) {
      dir = dx > 0 ? 'right' : 'left';
      absDelta = Math.abs(dx);
    } else {
      dir = dy > 0 ? 'down' : 'up';
      absDelta = Math.abs(dy);
    }

    const rawMs = Math.round((absDelta / speed) * 1000 * 0.8);
    const holdMs =
      absDelta <= 20 ? Math.min(65, Math.max(20, rawMs)) : Math.min(240, Math.max(22, rawMs));
    await holdDirectionInput(page, dir, holdMs, inputMode);
  }

  const endSnap = await getFreshState(page);
  if ((stopOnAppModeChange && endSnap.appMode !== 'OVERWORLD') || endSnap.roomId !== startRoomId) {
    return;
  }

  expect(
    Math.abs(targetX - endSnap.player.x),
    `steerPlayerTo(${targetX}, ${targetY}) missed X (got ${endSnap.player.x}) in ${startRoomId}`,
  ).toBeLessThanOrEqual(tolerance + 4);
  expect(
    Math.abs(targetY - endSnap.player.y),
    `steerPlayerTo(${targetX}, ${targetY}) missed Y (got ${endSnap.player.y}) in ${startRoomId}`,
  ).toBeLessThanOrEqual(tolerance + 4);

  if (options?.faceAfter !== undefined && endSnap.player.facing !== options.faceAfter) {
    await holdDirectionInput(page, options.faceAfter, 24, inputMode);
  }
}

export async function steerThroughWaypoints(
  page: Page,
  startRoomId: RoomId,
  waypoints: readonly SteerWaypoint[],
  options?: SteerOptions,
): Promise<void> {
  for (const wp of waypoints) {
    const snap = await getFreshState(page);
    if (snap.appMode !== 'OVERWORLD' || snap.roomId !== startRoomId) {
      return;
    }
    await steerPlayerTo(page, wp.x, wp.y, {
      tolerancePx: wp.tolerancePx ?? options?.tolerancePx,
      timeoutMs: options?.timeoutMs,
      inputMode: options?.inputMode,
      axisOrder: wp.axisOrder ?? options?.axisOrder,
      stopOnAppModeChange: options?.stopOnAppModeChange,
    });
  }
  if (options?.faceAfter !== undefined) {
    const finalSnap = await getFreshState(page);
    if (
      finalSnap.appMode === 'OVERWORLD' &&
      finalSnap.roomId === startRoomId &&
      finalSnap.player.facing !== options.faceAfter
    ) {
      await holdDirectionInput(page, options.faceAfter, 24, options.inputMode ?? 'keyboard');
    }
  }
}

export async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate((): { scrollWidth: number; innerWidth: number } => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));

  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected: scrollWidth=${metrics.scrollWidth}, innerWidth=${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth);
}

export async function assertCanvasAspectRatio(page: Page): Promise<void> {
  const canvas = getCanvasLocator(page);
  await expect(canvas).toBeVisible();

  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  if (box === null) {
    return;
  }

  expect(box.width).toBeGreaterThan(0);
  expect(box.height).toBeGreaterThan(0);

  const viewportWidth = await page.evaluate((): number => window.innerWidth);
  expect(box.x + box.width).toBeLessThanOrEqual(viewportWidth + 1);

  const ratio = box.width / box.height;
  expect(ratio).toBeGreaterThanOrEqual(1.31);
  expect(ratio).toBeLessThanOrEqual(1.36);
}

export async function assertTouchTargetSize(locator: Locator, minPx = 44): Promise<void> {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  if (box === null) {
    return;
  }
  expect(box.width).toBeGreaterThanOrEqual(minPx);
  expect(box.height).toBeGreaterThanOrEqual(minPx);
}

export async function assertTouchTargetsNonOverlapping(
  locators: readonly Locator[],
  minPx = 44,
): Promise<void> {
  const boxes: { x: number; y: number; width: number; height: number }[] = [];

  for (let idx = 0; idx < locators.length; idx += 1) {
    const loc = locators[idx];
    if (loc === undefined) {
      continue;
    }
    await expect(loc).toBeVisible();
    const box = await loc.boundingBox();
    expect(box).not.toBeNull();
    if (box === null) {
      continue;
    }
    expect(box.width).toBeGreaterThanOrEqual(minPx);
    expect(box.height).toBeGreaterThanOrEqual(minPx);

    const occlusionCheck = await loc.evaluate(
      (el: Element): { withinViewport: boolean; hitSelfOrDescendant: boolean; topTag: string } => {
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const withinViewport =
          rect.left >= -0.5 &&
          rect.top >= -0.5 &&
          rect.right <= window.innerWidth + 0.5 &&
          rect.bottom <= window.innerHeight + 0.5;
        const topEl = document.elementFromPoint(cx, cy);
        const hitSelfOrDescendant = topEl !== null && (topEl === el || el.contains(topEl));
        const topTag =
          topEl === null
            ? 'null'
            : `${topEl.tagName}#${topEl.id}.${topEl.getAttribute('class') ?? ''}`;
        return { withinViewport, hitSelfOrDescendant, topTag };
      },
    );
    expect(occlusionCheck.withinViewport, `Touch target ${idx} extends outside viewport`).toBe(
      true,
    );
    expect(
      occlusionCheck.hitSelfOrDescendant,
      `Touch target ${idx} is occluded at center by ${occlusionCheck.topTag}`,
    ).toBe(true);

    boxes.push(box);
  }

  for (let i = 0; i < boxes.length; i += 1) {
    const a = boxes[i];
    if (a === undefined) {
      continue;
    }
    for (let j = i + 1; j < boxes.length; j += 1) {
      const b = boxes[j];
      if (b === undefined) {
        continue;
      }
      const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      const overlaps = overlapX > 0.5 && overlapY > 0.5;
      expect(
        overlaps,
        `Touch targets ${i} and ${j} overlap (${overlapX.toFixed(1)}x${overlapY.toFixed(1)}px)`,
      ).toBe(false);
    }
  }
}

export async function assertShellTheme(
  page: Page,
  expectedTheme: 'underfresh' | 'porch' | 'antivoid' | 'true-fresh',
): Promise<void> {
  await expect(getAppShellLocator(page)).toHaveAttribute('data-theme', expectedTheme);
}

export async function assertShellSettingsAttributes(
  page: Page,
  settings: Pick<SettingsData, 'crt' | 'reducedMotion' | 'spareColor' | 'touchControls'>,
): Promise<void> {
  const shell = getAppShellLocator(page);
  await expect(shell).toHaveAttribute('data-crt', settings.crt ? 'on' : 'off');
  await expect(shell).toHaveAttribute('data-reduced-motion', settings.reducedMotion ? 'on' : 'off');
  await expect(shell).toHaveAttribute('data-mercy-color', settings.spareColor);
  await expect(shell).toHaveAttribute('data-touch-controls', settings.touchControls);
}

export async function assertKeyboardNoScroll(page: Page, keys: readonly string[]): Promise<void> {
  const canvas = getCanvasLocator(page);
  await canvas.focus();
  await expect(canvas).toBeFocused();

  const initialScroll = await page.evaluate((): { x: number; y: number } => ({
    x: window.scrollX,
    y: window.scrollY,
  }));

  for (const key of keys) {
    await page.keyboard.press(key);
  }

  const afterScroll = await page.evaluate((): { x: number; y: number } => ({
    x: window.scrollX,
    y: window.scrollY,
  }));

  expect(afterScroll.x).toBe(initialScroll.x);
  expect(afterScroll.y).toBe(initialScroll.y);
}

export async function assertFocusTrappedInDialog(
  page: Page,
  dialogLocator: Locator,
  tabPressCount = 8,
): Promise<void> {
  await expect(dialogLocator).toBeVisible();

  const probeFocus = async (): Promise<{
    insideDialog: boolean;
    focusableCount: number;
    activeKey: string;
  }> =>
    dialogLocator.evaluate((el: Element) => {
      const selector =
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
      const candidates = Array.from(el.querySelectorAll(selector)).filter((node) => {
        const style = window.getComputedStyle(node);
        return (
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          node.getClientRects().length > 0
        );
      });
      const active = document.activeElement;
      const insideDialog = active !== null && el.contains(active);
      const activeKey =
        active === null
          ? 'none'
          : `${candidates.indexOf(active)}:${active.tagName}:${active.id}:${active.getAttribute('data-testid') ?? ''}`;
      return {
        insideDialog,
        focusableCount: candidates.length,
        activeKey,
      };
    });

  const visitedKeys = new Set<string>();
  let maxFocusableCount = 0;

  for (let i = 0; i < tabPressCount; i += 1) {
    const before = await probeFocus();
    maxFocusableCount = Math.max(maxFocusableCount, before.focusableCount);
    if (before.insideDialog && before.activeKey !== 'none') {
      visitedKeys.add(before.activeKey);
    }

    await page.keyboard.press('Tab');

    const after = await probeFocus();
    maxFocusableCount = Math.max(maxFocusableCount, after.focusableCount);
    expect(after.insideDialog, `Focus escaped dialog at Tab step ${i + 1}`).toBe(true);
    if (after.insideDialog && after.activeKey !== 'none') {
      visitedKeys.add(after.activeKey);
    }
    if (after.focusableCount > 1 && before.insideDialog) {
      expect(
        after.activeKey,
        `Tab step ${i + 1} did not advance focus inside dialog (${before.activeKey} -> ${after.activeKey})`,
      ).not.toBe(before.activeKey);
    }
  }

  if (maxFocusableCount > 1) {
    expect(visitedKeys.size).toBeGreaterThanOrEqual(2);
  }
}

export async function fleeStandardEncounter(page: Page): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await waitForBattlePhase(page, 'MENU_ROOT');
    await clickSemanticButton(page, /mercy/i, 'battle-btn-mercy');
    await clickSemanticButton(page, /flee/i, 'battle-mercy-flee');

    await expect
      .poll(
        async () => {
          const snap = await getFreshState(page);
          return snap.appMode === 'OVERWORLD' || snap.battle.phase === 'PLAYER_ACTION_RESOLVE';
        },
        {
          timeout: 5_000,
          intervals: [16, 25, 40],
          message: 'Expected Flee action to exit to OVERWORLD or enter PLAYER_ACTION_RESOLVE',
        },
      )
      .toBe(true);

    const snap = await getFreshState(page);
    if (snap.appMode === 'OVERWORLD') {
      return;
    }

    await page.waitForTimeout(120);
    if ((await getFreshState(page)).battle.phase === 'PLAYER_ACTION_RESOLVE') {
      await pressConfirm(page, 'KeyZ');
    }
    await waitForBattlePhase(page, 'ENEMY_SPEECH_BUBBLE');
    await page.waitForTimeout(120);
    await pressConfirm(page, 'KeyZ');
  }

  await waitForAppMode(page, 'OVERWORLD');
}
