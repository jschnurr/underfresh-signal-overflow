import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultMetaData, createDefaultSaveData } from '../../../src/engine/SaveManager.js';
import { createInitialSnapshot } from '../../../src/engine/TelemetryBridge.js';
import { ModalFocusManager, SettingsOverlayView, TitleScreenView } from '../../../src/ui/index.js';

describe('TitleScreenView, SettingsOverlayView & ModalFocusManager', () => {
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

  it('renders 5 title actions with Continue disabled when no save exists and opens reset confirm when save exists', () => {
    const onNewGame = vi.fn();
    const onContinue = vi.fn();
    const onConfirmReset = vi.fn();
    const view = new TitleScreenView(document, {
      onNewGame,
      onContinue,
      onOpenJukebox: vi.fn(),
      onOpenArchive: vi.fn(),
      onOpenSettings: vi.fn(),
      onConfirmReset,
      onMoveSelection: vi.fn(),
    });
    root.append(view.getElement());

    const meta = createDefaultMetaData();
    const noSaveSnap = createInitialSnapshot(createDefaultSaveData(), meta, { saveExists: false });
    view.sync(noSaveSnap, meta);

    const newBtn = root.querySelector('[data-testid="btn-new-game"]');
    const contBtn = root.querySelector('[data-testid="btn-continue"]');
    const banner = root.querySelector('[data-testid="title-status-banner"]');
    expect(newBtn).toBeInstanceOf(HTMLButtonElement);
    expect(contBtn).toBeInstanceOf(HTMLButtonElement);
    expect((contBtn as HTMLButtonElement).disabled).toBe(true);
    expect(banner?.textContent).toContain('SIGNAL READY // PRESS ENTER OR CLICK TO TUNE IN');
    expect(root.querySelector('[data-testid="btn-jukebox"]')).not.toBeNull();
    expect(root.querySelector('[data-testid="btn-archive"]')?.getAttribute('aria-haspopup')).toBe(
      'dialog',
    );
    expect(root.querySelector('[data-testid="btn-settings"]')?.getAttribute('aria-haspopup')).toBe(
      'dialog',
    );

    (newBtn as HTMLButtonElement).click();
    expect(onNewGame).toHaveBeenCalledTimes(1);
    expect(root.querySelector('[data-testid="btn-confirm-reset"]')).toBeNull();

    const withSaveSnap = createInitialSnapshot(createDefaultSaveData(), meta, { saveExists: true });
    meta.resetCount = 2;
    meta.endingsSeen = ['ENDING_A'];
    view.sync(withSaveSnap, meta);

    expect((contBtn as HTMLButtonElement).disabled).toBe(false);
    expect(banner?.textContent).toContain('SIGNAL LOCKED // SAVE READY — CONTINUE OR NEW GAME');

    (newBtn as HTMLButtonElement).click();
    const confirmBtn = root.querySelector('[data-testid="btn-confirm-reset"]');
    expect(confirmBtn).toBeInstanceOf(HTMLButtonElement);
    (confirmBtn as HTMLButtonElement).click();
    expect(onConfirmReset).toHaveBeenCalledTimes(1);
    expect(root.querySelector('[data-testid="btn-confirm-reset"]')).toBeNull();
  });

  it('cycles Title selection via moveSelection and fires audio callback', () => {
    const onMove = vi.fn();
    const onContinue = vi.fn();
    const view = new TitleScreenView(document, {
      onNewGame: vi.fn(),
      onContinue,
      onOpenJukebox: vi.fn(),
      onOpenArchive: vi.fn(),
      onOpenSettings: vi.fn(),
      onConfirmReset: vi.fn(),
      onMoveSelection: onMove,
    });
    root.append(view.getElement());

    const meta = createDefaultMetaData();
    const base = createInitialSnapshot(createDefaultSaveData(), meta, { saveExists: true });
    view.sync(base, meta);

    view.moveSelection(1, onMove);
    expect(onMove).toHaveBeenCalledTimes(1);
    view.activateSelected();
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('updates SettingsOverlay toggles and mixer sliders and closes cleanly', () => {
    const onUpdateSettings = vi.fn();
    const onClose = vi.fn();
    const settingsView = new SettingsOverlayView(document, { onUpdateSettings, onClose });
    root.append(settingsView.getElement());

    const meta = createDefaultMetaData();
    settingsView.sync(document, true, meta.settings);

    const crtBtn = root.querySelector('[data-testid="toggle-crt"]');
    const mercyBtn = root.querySelector('[data-testid="toggle-mercy-color"]');
    const touchBtn = root.querySelector('[data-testid="cycle-touch-controls"]');
    const speedBtn = root.querySelector('[data-testid="cycle-text-speed"]');
    const masterSlider = root.querySelector('[data-testid="slider-master-vol"]');

    expect(crtBtn).toBeInstanceOf(HTMLButtonElement);
    expect(mercyBtn).toBeInstanceOf(HTMLButtonElement);
    expect(touchBtn).toBeInstanceOf(HTMLButtonElement);
    expect(speedBtn).toBeInstanceOf(HTMLButtonElement);
    expect(masterSlider).toBeInstanceOf(HTMLInputElement);

    if (
      !(crtBtn instanceof HTMLButtonElement) ||
      !(mercyBtn instanceof HTMLButtonElement) ||
      !(touchBtn instanceof HTMLButtonElement) ||
      !(speedBtn instanceof HTMLButtonElement) ||
      !(masterSlider instanceof HTMLInputElement)
    ) {
      throw new Error('Expected settings controls to be present');
    }

    expect(masterSlider.min).toBe('0');
    expect(masterSlider.max).toBe('1');
    expect(masterSlider.step).toBe('0.05');

    crtBtn.click();
    mercyBtn.click();
    touchBtn.click();
    speedBtn.click();

    masterSlider.value = '0.45';
    masterSlider.dispatchEvent(new Event('input', { bubbles: true }));

    expect(onUpdateSettings).toHaveBeenCalledWith({ crt: false });
    expect(onUpdateSettings).toHaveBeenCalledWith({ spareColor: 'pink' });
    expect(onUpdateSettings).toHaveBeenCalledWith({ touchControls: 'on' });
    expect(onUpdateSettings).toHaveBeenCalledWith({ textSpeed: 'fast' });
    expect(onUpdateSettings).toHaveBeenCalledWith({ masterVol: 0.45 });

    masterSlider.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('traps Tab and Shift+Tab inside active dialog and restores focus on close', () => {
    const outsideBtn = document.createElement('button');
    outsideBtn.textContent = 'Outside';
    document.body.append(outsideBtn);
    outsideBtn.focus();

    const focusMgr = new ModalFocusManager();
    focusMgr.attach(window, document, root, outsideBtn);

    const settingsView = new SettingsOverlayView(document, {
      onUpdateSettings: vi.fn(),
      onClose: vi.fn(),
    });
    const dialog = settingsView.getElement();
    root.append(dialog);
    settingsView.sync(document, true, createDefaultMetaData().settings);

    focusMgr.syncActiveDialog(dialog);
    const firstActive = document.activeElement;
    expect(dialog.contains(firstActive)).toBe(true);

    const tabEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      code: 'Tab',
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(tabEvent);
    expect(tabEvent.defaultPrevented).toBe(true);
    const secondActive = document.activeElement;
    expect(dialog.contains(secondActive)).toBe(true);
    expect(secondActive).not.toBe(firstActive);

    const shiftTab = new KeyboardEvent('keydown', {
      key: 'Tab',
      code: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(shiftTab);
    expect(document.activeElement).toBe(firstActive);

    focusMgr.syncActiveDialog(null);
    expect(document.activeElement).toBe(outsideBtn);
    focusMgr.detach();
  });
});
