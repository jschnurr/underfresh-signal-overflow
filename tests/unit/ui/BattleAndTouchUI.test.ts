import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveData } from '../../../src/types/game.js';
import { BattleEngine } from '../../../src/combat/BattleEngine.js';
import { InputManager } from '../../../src/engine/InputManager.js';
import { SeededRNG } from '../../../src/engine/SeededRNG.js';
import { createDefaultSaveData } from '../../../src/engine/SaveManager.js';
import { BattleUIView, TouchControlsView, shouldShowTouchControls } from '../../../src/ui/index.js';
import { makeInputSnapshot } from '../combat/helpers.js';

describe('BattleUIView & TouchControlsView', () => {
  let root: HTMLDivElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    root = document.createElement('div');
    document.body.append(root);
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('renders root commands, hover sync, spare colors, semantic ACT testids, gold Remember Porch, boss disabled Flee, and touch strike', () => {
    const onSelectRootButton = vi.fn();
    const onHoverRootButton = vi.fn();
    const onSelectSubmenuIndex = vi.fn();
    const onCancelSubmenu = vi.fn();
    const onConfirmTimingStrike = vi.fn();

    const battleView = new BattleUIView(document, {
      onSelectRootButton,
      onHoverRootButton,
      onSelectSubmenuIndex,
      onCancelSubmenu,
      onConfirmTimingStrike,
    });
    root.append(battleView.getElement());

    const engine = new BattleEngine();
    const rng = new SeededRNG(0x2702);
    const save: SaveData = {
      ...createDefaultSaveData(),
      inventory: ['ITEM_RAD_POP', 'ITEM_DAD_BURGER'],
      dadState: {
        discovered: true,
        visits: 3,
        jokesHeard: ['JOKE_01', 'JOKE_02', 'JOKE_03'],
        affection: 3,
        hasPolaroid: true,
        hasHelmet: true,
        hasBadge: true,
      },
    };

    const stepToMenuRoot = (): void => {
      for (let i = 0; i < 45; i += 1) {
        engine.update(1 / 60, makeInputSnapshot(), save, rng);
      }
    };

    engine.startEncounter('ENEMY_ERROR_SANS', save);
    stepToMenuRoot();

    battleView.sync(
      document,
      true,
      engine.getRenderSnapshot(),
      engine.getSubmenuOptions(save),
      'pink',
      null,
      false,
    );

    const actBtn = root.querySelector('[data-testid="battle-btn-act"]');
    expect(actBtn).toBeInstanceOf(HTMLButtonElement);
    actBtn?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    expect(onHoverRootButton).toHaveBeenCalledWith(1);

    battleView.sync(
      document,
      true,
      { ...engine.getRenderSnapshot(), canSpare: true },
      engine.getSubmenuOptions(save),
      'pink',
      1,
      false,
    );
    expect(actBtn?.getAttribute('data-selected')).toBe('true');
    expect(
      root.querySelector('[data-testid="battle-btn-mercy"]')?.getAttribute('data-mercy-color'),
    ).toBe('pink');

    if (actBtn instanceof HTMLButtonElement) {
      actBtn.click();
    }
    expect(onSelectRootButton).toHaveBeenCalledWith('ACT');

    // Error ACT opens SUBMENU_ACT directly with semantic Error ACT testids
    engine.selectMenuButton('ACT');
    battleView.sync(
      document,
      true,
      engine.getRenderSnapshot(),
      engine.getSubmenuOptions(save),
      'yellow',
      null,
      false,
    );
    expect(root.querySelector('[data-testid="battle-act-censor"]')).not.toBeNull();
    expect(root.querySelector('[data-testid="battle-act-hug"]')).not.toBeNull();
    expect(root.querySelector('[data-testid="battle-act-undernovela"]')).not.toBeNull();

    // Switch to ENEMY_TRUE_FRESH with Polaroid for Remember Porch gold button, boss MERCY, ITEM & FIGHT timing
    engine.startEncounter('ENEMY_TRUE_FRESH', save);
    stepToMenuRoot();

    engine.selectMenuButton('ACT');
    battleView.sync(
      document,
      true,
      engine.getRenderSnapshot(),
      engine.getSubmenuOptions(save),
      'yellow',
      null,
      false,
    );
    const porchBtn = root.querySelector('[data-testid="battle-act-remember-porch"]');
    expect(porchBtn).toBeInstanceOf(HTMLButtonElement);
    expect(porchBtn?.getAttribute('data-highlight')).toBe('gold');

    if (porchBtn instanceof HTMLButtonElement) {
      porchBtn.click();
    }
    expect(onSelectSubmenuIndex).toHaveBeenCalled();

    // Return to MENU_ROOT via CANCEL then wait out 100ms phase lock before MERCY
    engine.update(1 / 60, makeInputSnapshot({ justPressed: ['CANCEL'] }), save, rng);
    stepToMenuRoot();
    engine.selectMenuButton('MERCY');
    battleView.sync(
      document,
      true,
      engine.getRenderSnapshot(),
      engine.getSubmenuOptions(save),
      'yellow',
      null,
      false,
    );
    const spareBtn = root.querySelector('[data-testid="battle-mercy-spare"]');
    const fleeBtn = root.querySelector('[data-testid="battle-mercy-flee"]');
    expect(spareBtn).not.toBeNull();
    expect(fleeBtn?.getAttribute('aria-disabled')).toBe('true');
    expect(fleeBtn?.getAttribute('data-locked')).toBe('true');

    // Return to MENU_ROOT via CANCEL then check ITEM submenu + Back [X] cancel button
    engine.update(1 / 60, makeInputSnapshot({ justPressed: ['CANCEL'] }), save, rng);
    stepToMenuRoot();
    engine.selectMenuButton('ITEM');
    battleView.sync(
      document,
      true,
      engine.getRenderSnapshot(),
      engine.getSubmenuOptions(save),
      'yellow',
      null,
      false,
    );
    expect(root.querySelector('[data-testid="item-ITEM_DAD_BURGER"]')).not.toBeNull();

    const backButtons = Array.from(root.querySelectorAll('button')).filter(
      (b) => b.textContent === 'Back [X]',
    );
    backButtons[0]?.click();
    expect(onCancelSubmenu).toHaveBeenCalledTimes(1);

    // Return to MENU_ROOT, open FIGHT target submenu, confirm target into FIGHT_TIMING_BAR, verify STRIKE [Z]
    engine.update(1 / 60, makeInputSnapshot({ justPressed: ['CANCEL'] }), save, rng);
    stepToMenuRoot();
    engine.selectMenuButton('FIGHT');
    battleView.sync(
      document,
      true,
      engine.getRenderSnapshot(),
      engine.getSubmenuOptions(save),
      'yellow',
      null,
      false,
    );
    const targetBtn = root.querySelector('[data-testid="battle-act-0"]');
    expect(targetBtn).toBeInstanceOf(HTMLButtonElement);

    engine.selectSubmenuIndex(0);
    engine.update(1 / 60, makeInputSnapshot(), save, rng);
    battleView.sync(
      document,
      true,
      engine.getRenderSnapshot(),
      engine.getSubmenuOptions(save),
      'yellow',
      null,
      true,
    );
    const strikeBtn = root.querySelector('[data-testid="battle-strike-btn"]');
    expect(strikeBtn).toBeInstanceOf(HTMLButtonElement);
    if (strikeBtn instanceof HTMLButtonElement) {
      expect(strikeBtn.parentElement?.hidden).toBe(false);
      strikeBtn.click();
    }
    expect(onConfirmTimingStrike).toHaveBeenCalledTimes(1);
  });

  it('resolves shouldShowTouchControls matrix and binds virtual inputs + audio unlock cleanly', () => {
    expect(shouldShowTouchControls('on', null)).toBe(true);
    expect(shouldShowTouchControls('off', window)).toBe(false);

    vi.stubGlobal('innerWidth', 1280);
    expect(shouldShowTouchControls('auto', window)).toBe(false);

    vi.stubGlobal('innerWidth', 390);
    expect(shouldShowTouchControls('auto', window)).toBe(true);

    vi.stubGlobal('innerWidth', 1280);
    const coarseWindow = {
      innerWidth: 1280,
      matchMedia: (query: string): { matches: boolean } => ({
        matches: query === '(pointer: coarse)',
      }),
      navigator: { maxTouchPoints: 0 },
    } as unknown as Window;
    expect(shouldShowTouchControls('auto', coarseWindow)).toBe(true);

    const container = document.createElement('div');
    container.id = 'touch-controls';
    root.append(container);

    const input = new InputManager();
    const onUnlock = vi.fn();
    const touchView = new TouchControlsView();
    touchView.mount(document, container, input, onUnlock);

    expect(touchView.sync('on', window, false)).toBe(true);
    expect(container.hidden).toBe(false);
    expect(touchView.sync('on', window, true)).toBe(false);
    expect(container.hidden).toBe(true);
    expect(touchView.sync('on', window, false)).toBe(true);

    const upBtn = container.querySelector('[data-testid="touch-up"]');
    const zBtn = container.querySelector('[data-testid="touch-z"]');
    const xBtn = container.querySelector('[data-testid="touch-x"]');
    const sk8Btn = container.querySelector('[data-testid="touch-sk8"]');
    const mBtn = container.querySelector('[data-testid="touch-m"]');

    expect(upBtn).not.toBeNull();
    expect(zBtn).not.toBeNull();
    expect(xBtn).not.toBeNull();
    expect(sk8Btn).not.toBeNull();
    expect(mBtn).not.toBeNull();

    zBtn?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(onUnlock).toHaveBeenCalledTimes(1);
    expect(input.getSnapshot().isHeld('CONFIRM')).toBe(true);

    zBtn?.dispatchEvent(new Event('pointerup', { bubbles: true }));
    expect(input.getSnapshot().isHeld('CONFIRM')).toBe(false);

    sk8Btn?.dispatchEvent(new Event('touchstart', { bubbles: true }));
    expect(input.getSnapshot().isHeld('SKATE')).toBe(true);
    sk8Btn?.dispatchEvent(new Event('touchend', { bubbles: true }));
    expect(input.getSnapshot().isHeld('SKATE')).toBe(false);

    touchView.unmount();
    expect(container.hidden).toBe(true);
    expect(container.children.length).toBe(0);
    vi.unstubAllGlobals();
  });
});
