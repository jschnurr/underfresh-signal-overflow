import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultMetaData, createDefaultSaveData } from '../../../src/engine/SaveManager.js';
import { createInitialSnapshot } from '../../../src/engine/TelemetryBridge.js';
import { KEY_TO_ACTION } from '../../../src/engine/InputManager.js';
import {
  GUIDE_CONTENT,
  GUIDE_TAB_ORDER,
  HowToPlayOverlayView,
  SettingsOverlayView,
  TitleScreenView,
} from '../../../src/ui/index.js';

describe('HowToPlayOverlayView (Rad Guide)', () => {
  let root: HTMLDivElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    root = document.createElement('div');
    root.id = 'ui-overlay';
    document.body.append(root);
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('is an accessible dialog with 5 tabs and Basics selected by default', () => {
    const view = new HowToPlayOverlayView(document, { onClose: vi.fn() });
    root.append(view.getElement());
    view.sync(true);

    const el = view.getElement();
    expect(el.getAttribute('role')).toBe('dialog');
    expect(el.getAttribute('aria-modal')).toBe('true');
    expect(el.getAttribute('aria-label')).toBe('How to Play');
    expect(el.hidden).toBe(false);

    const tabs = root.querySelectorAll('[role="tab"]');
    expect(tabs).toHaveLength(5);
    expect(GUIDE_TAB_ORDER).toEqual(['BASICS', 'SKATE', 'COMBAT', 'SOULS', 'SECRETS']);
    expect(view.getActiveTab()).toBe('BASICS');
    expect(
      root.querySelector('[data-testid="guide-tab-basics"]')?.getAttribute('aria-selected'),
    ).toBe('true');

    const panel = root.querySelector('[data-testid="guide-panel"]');
    expect(panel?.textContent).toContain('WASD / Arrows');
    expect(panel?.textContent).toContain('SAVE');
  });

  it('renders every tab with its sections, keycaps and color swatches', () => {
    const view = new HowToPlayOverlayView(document, { onClose: vi.fn() });
    root.append(view.getElement());
    view.sync(true);

    for (const id of GUIDE_TAB_ORDER) {
      const content = GUIDE_CONTENT[id];
      const tab = root.querySelector(`[data-testid="${content.testId}"]`);
      expect(tab).toBeInstanceOf(HTMLButtonElement);
      (tab as HTMLButtonElement).click();
      expect(view.getActiveTab()).toBe(id);
      const panel = root.querySelector('[data-testid="guide-panel"]');
      expect(panel?.querySelectorAll('.guide-section')).toHaveLength(content.sections.length);
      expect(panel?.textContent).toContain(content.intro);
      for (const section of content.sections) {
        expect(panel?.textContent).toContain(section.heading);
      }
    }

    view.setTab('SOULS');
    const swatches = root.querySelectorAll('.guide-swatch');
    expect(swatches.length).toBe(10);
    const panelText = root.querySelector('[data-testid="guide-panel"]')?.textContent ?? '';
    for (const word of ['RED', 'CYAN', 'GREEN', 'PURPLE', 'YELLOW', 'ORANGE', 'WHITE']) {
      expect(panelText).toContain(word);
    }
  });

  it('cycles tabs with wrap-around and does not re-render the same tab twice', () => {
    const view = new HowToPlayOverlayView(document, { onClose: vi.fn() });
    root.append(view.getElement());
    view.sync(true);

    view.cycleTab(-1);
    expect(view.getActiveTab()).toBe('SECRETS');
    view.cycleTab(1);
    expect(view.getActiveTab()).toBe('BASICS');
    view.cycleTab(2);
    expect(view.getActiveTab()).toBe('COMBAT');

    const firstSection = root.querySelector('.guide-section');
    view.setTab('COMBAT');
    expect(root.querySelector('.guide-section')).toBe(firstSection);
  });

  it('hides when not visible and remembers last tab across reopen', () => {
    const view = new HowToPlayOverlayView(document, { onClose: vi.fn() });
    root.append(view.getElement());
    view.sync(true);
    view.setTab('SKATE');
    view.sync(false);
    expect(view.getElement().hidden).toBe(true);
    view.sync(false);
    view.sync(true);
    expect(view.getElement().hidden).toBe(false);
    expect(view.getActiveTab()).toBe('SKATE');
    expect(root.querySelector('[data-testid="guide-panel"]')?.textContent).toContain('Kickflip');
  });

  it('fires onClose from the Close button', () => {
    const onClose = vi.fn();
    const view = new HowToPlayOverlayView(document, { onClose });
    root.append(view.getElement());
    view.sync(true);
    const close = root.querySelector('[data-testid="btn-close-guide"]');
    expect(close).toBeInstanceOf(HTMLButtonElement);
    (close as HTMLButtonElement).click();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('maps the H key to the HELP action', () => {
    expect(KEY_TO_ACTION.get('KeyH')).toBe('HELP');
  });

  it('Title screen appends How to Play last so New Game/Continue order is unchanged', () => {
    const onOpenGuide = vi.fn();
    const view = new TitleScreenView(document, {
      onNewGame: vi.fn(),
      onContinue: vi.fn(),
      onOpenJukebox: vi.fn(),
      onOpenArchive: vi.fn(),
      onOpenSettings: vi.fn(),
      onConfirmReset: vi.fn(),
      onMoveSelection: vi.fn(),
      onOpenGuide,
    });
    root.append(view.getElement());
    const meta = createDefaultMetaData();
    view.sync(createInitialSnapshot(createDefaultSaveData(), meta, { saveExists: false }), meta);

    const buttons = [...root.querySelectorAll('.title-actions button')].map(
      (b) => (b as HTMLElement).dataset.testid,
    );
    expect(buttons[0]).toBe('btn-new-game');
    expect(buttons[1]).toBe('btn-continue');
    expect(buttons[buttons.length - 1]).toBe('btn-how-to-play');

    // From New Game, moving backwards wraps to the last entry (How to Play).
    view.moveSelection(-1, vi.fn());
    view.activateSelected();
    expect(onOpenGuide).toHaveBeenCalledTimes(1);
  });

  it('Title and Settings guide buttons tolerate a missing onOpenGuide callback', () => {
    const title = new TitleScreenView(document, {
      onNewGame: vi.fn(),
      onContinue: vi.fn(),
      onOpenJukebox: vi.fn(),
      onOpenArchive: vi.fn(),
      onOpenSettings: vi.fn(),
      onConfirmReset: vi.fn(),
      onMoveSelection: vi.fn(),
    });
    const settings = new SettingsOverlayView(document, {
      onUpdateSettings: vi.fn(),
      onClose: vi.fn(),
    });
    root.append(title.getElement(), settings.getElement());
    const titleBtn = root.querySelector('[data-testid="btn-how-to-play"]');
    const settingsBtn = root.querySelector('[data-testid="btn-settings-open-guide"]');
    expect(() => {
      (titleBtn as HTMLButtonElement).click();
      (settingsBtn as HTMLButtonElement).click();
    }).not.toThrow();
  });

  it('Settings exposes an Open How to Play Guide button', () => {
    const onOpenGuide = vi.fn();
    const settings = new SettingsOverlayView(document, {
      onUpdateSettings: vi.fn(),
      onClose: vi.fn(),
      onOpenGuide,
    });
    root.append(settings.getElement());
    settings.sync(document, true, createDefaultMetaData().settings);
    const btn = root.querySelector('[data-testid="btn-settings-open-guide"]');
    expect(btn).toBeInstanceOf(HTMLButtonElement);
    (btn as HTMLButtonElement).click();
    expect(onOpenGuide).toHaveBeenCalledTimes(1);
    expect(settings.getElement().textContent).toContain('Guide [H]');
  });
});
