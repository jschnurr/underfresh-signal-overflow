import {
  advanceIntroToOverworld,
  assertNoHorizontalOverflow,
  getSemanticButton,
  holdKey,
  pressCancel,
  pressPause,
} from './helpers/dom.js';
import { expect, test } from './helpers/fixtures.js';
import { getFreshState, waitForAppMode } from './helpers/state.js';

test.describe('Tier 1 — How to Play guide & onboarding', () => {
  test(
    'T-01: Title "How to Play" opens the 5-tab guide, Esc closes back to the title',
    { tag: ['@tier1', '@tutorial'] },
    async ({ page }) => {
      await page.goto('/');
      await waitForAppMode(page, 'TITLE_SCREEN');

      await getSemanticButton(page, /how to play/i, 'btn-how-to-play')
        .first()
        .click();
      const guide = page.getByTestId('how-to-play');
      await expect(guide).toBeVisible();
      await expect(guide).toHaveAttribute('role', 'dialog');
      expect((await getFreshState(page)).appMode).toBe('TITLE_SCREEN');

      const tabs: readonly [string, RegExp][] = [
        ['guide-tab-basics', /WASD|SAVE/],
        ['guide-tab-skate', /Kickflip/],
        ['guide-tab-combat', /FIGHT|MERCY/],
        ['guide-tab-souls', /ORANGE|CYAN/],
        ['guide-tab-secrets', /Boombox|FM/],
      ];
      for (const [testId, pattern] of tabs) {
        await page.getByTestId(testId).click();
        await expect(page.getByTestId(testId)).toHaveAttribute('aria-selected', 'true');
        await expect(page.getByTestId('guide-panel')).toContainText(pattern);
      }

      // Arrow keys cycle tabs (wraps Secrets -> Basics).
      await page.keyboard.press('ArrowRight');
      await expect(page.getByTestId('guide-tab-basics')).toHaveAttribute('aria-selected', 'true');

      // Tab focus stays trapped inside the guide.
      for (let i = 0; i < 8; i += 1) {
        await page.keyboard.press('Tab');
        const inside = await page.evaluate(() => {
          const g = document.querySelector('[data-testid="how-to-play"]');
          return g?.contains(document.activeElement) === true;
        });
        expect(inside).toBe(true);
      }

      await pressPause(page);
      await expect(guide).toHaveCount(0);
      expect((await getFreshState(page)).appMode).toBe('TITLE_SCREEN');
    },
  );

  test(
    'T-02: [H] and the HUD ? GUIDE button open the guide in the overworld without movement leak',
    { tag: ['@tier1', '@tutorial'] },
    async ({ page }) => {
      await page.goto('/');
      await advanceIntroToOverworld(page);

      const hint = page.getByTestId('overworld-hint-bar');
      await expect(hint).toBeVisible();
      await expect(hint).toContainText(/Guide \[H\]|\[Z\]/);

      await page.keyboard.press('KeyH');
      const guide = page.getByTestId('how-to-play');
      await expect(guide).toBeVisible();
      await expect(hint).toHaveCount(0);

      const before = await getFreshState(page);
      await holdKey(page, 'ArrowDown', 250);
      const during = await getFreshState(page);
      expect(during.appMode).toBe('OVERWORLD');
      expect(during.player.x).toBe(before.player.x);
      expect(during.player.y).toBe(before.player.y);

      await pressCancel(page, 'KeyX');
      await expect(guide).toHaveCount(0);

      await page.getByTestId('btn-hud-guide').click();
      await expect(guide).toBeVisible();
      await page.keyboard.press('KeyH');
      await expect(guide).toHaveCount(0);
      expect((await getFreshState(page)).appMode).toBe('OVERWORLD');

      // Settings → Open How to Play Guide hands off cleanly.
      await pressPause(page);
      await waitForAppMode(page, 'SETTINGS_OVERLAY');
      await page.getByTestId('btn-settings-open-guide').click();
      await expect(guide).toBeVisible();
      expect((await getFreshState(page)).appMode).toBe('OVERWORLD');
      await page.getByTestId('btn-close-guide').click();
      await expect(guide).toHaveCount(0);

      // HUD guide button is hidden while the Camp menu is open.
      await page.keyboard.press('KeyC');
      await waitForAppMode(page, 'CAMP_MENU');
      await expect(page.getByTestId('btn-hud-guide')).toBeHidden();
      await page.keyboard.press('KeyH');
      await expect(guide).toHaveCount(0);
      await pressCancel(page, 'KeyX');
      await waitForAppMode(page, 'OVERWORLD');
    },
  );

  test(
    'T-03: Mobile 390x844 guide fits without horizontal overflow',
    { tag: ['@tier1', '@tutorial'] },
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');
      await waitForAppMode(page, 'TITLE_SCREEN');
      await assertNoHorizontalOverflow(page);

      await page.getByTestId('btn-hud-guide').click();
      const guide = page.getByTestId('how-to-play');
      await expect(guide).toBeVisible();
      for (const id of ['guide-tab-souls', 'guide-tab-basics']) {
        await page.getByTestId(id).click();
        await assertNoHorizontalOverflow(page);
      }
      await page.getByTestId('btn-close-guide').click();
      await expect(guide).toHaveCount(0);
      await assertNoHorizontalOverflow(page);
    },
  );
});
