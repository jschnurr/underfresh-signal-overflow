import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MetaData, SaveData } from '../../../src/types/game.js';
import { createDefaultMetaData, createDefaultSaveData } from '../../../src/engine/SaveManager.js';
import {
  CampMenuView,
  FannyPackOverlayView,
  LoreArchiveView,
  MixtapeDeckView,
} from '../../../src/ui/index.js';

function requireBtn(root: HTMLElement, testId: string): HTMLButtonElement {
  const el = root.querySelector(`[data-testid="${testId}"]`);
  if (!(el instanceof HTMLButtonElement)) {
    throw new Error(`Expected button [data-testid="${testId}"]`);
  }
  return el;
}

function requireInput(root: HTMLElement, testId: string): HTMLInputElement {
  const el = root.querySelector(`[data-testid="${testId}"]`);
  if (!(el instanceof HTMLInputElement)) {
    throw new Error(`Expected input [data-testid="${testId}"]`);
  }
  return el;
}

describe('CampMenuView, FannyPackOverlayView, MixtapeDeckView & LoreArchiveView', () => {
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

  it('keeps camp-drop-btn visible and disabled on KEY_* items & ARMOR_DAD_HELMET', () => {
    const onUse = vi.fn();
    const onDrop = vi.fn();
    const camp = new CampMenuView(document, {
      onUseOrSelectItem: onUse,
      onDropItem: onDrop,
      onOpenArchive: vi.fn(),
      onOpenMixtapeDeck: vi.fn(),
      onClose: vi.fn(),
    });
    root.append(camp.getElement());

    const save: SaveData = {
      ...createDefaultSaveData(),
      inventory: ['ITEM_RAD_POP', 'KEY_DADS_POLAROID', 'ARMOR_DAD_HELMET'],
    };
    camp.sync(document, true, save);

    const dropBtn = requireBtn(root, 'camp-drop-btn');
    expect(dropBtn.disabled).toBe(false);

    requireBtn(root, 'item-KEY_DADS_POLAROID').click();
    camp.sync(document, true, save);
    const dropAfterKey = requireBtn(root, 'camp-drop-btn');
    expect(dropAfterKey.disabled).toBe(true);

    requireBtn(root, 'item-ARMOR_DAD_HELMET').click();
    camp.sync(document, true, save);
    const dropAfterHelmet = requireBtn(root, 'camp-drop-btn');
    expect(dropAfterHelmet.disabled).toBe(true);

    requireBtn(root, 'camp-tab-stat').click();
    camp.sync(document, true, save);
    expect(camp.getElement().textContent).toContain('COLLECTIBLES');

    requireBtn(root, 'camp-tab-codex').click();
    camp.sync(document, true, save);
    expect(camp.getElement().textContent).toContain('Porchlight Discovered');
  });

  it('handles FannyPackOverlay stash & withdraw capacity caps', () => {
    const onStash = vi.fn();
    const onWithdraw = vi.fn();
    const onClose = vi.fn();
    const fanny = new FannyPackOverlayView(document, { onStash, onWithdraw, onClose });
    root.append(fanny.getElement());

    const save: SaveData = {
      ...createDefaultSaveData(),
      inventory: ['ITEM_RAD_POP'],
      dimensionalBox: ['ITEM_DAD_BURGER'],
    };
    fanny.sync(document, true, save);

    requireBtn(root, 'box-stash-ITEM_RAD_POP').click();
    requireBtn(root, 'box-withdraw-ITEM_DAD_BURGER').click();
    requireBtn(root, 'btn-close-fanny-pack').click();

    expect(onStash).toHaveBeenCalledWith(0);
    expect(onWithdraw).toHaveBeenCalledWith(0);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('marks locked tapes aria-disabled (clickable) and clamps Mixtape FM input within [87.5, 108.0]', () => {
    const onSelectTape = vi.fn();
    const onTuneFm = vi.fn();
    const deck = new MixtapeDeckView(document, {
      onSelectTape,
      onTuneFm,
      onClose: vi.fn(),
    });
    root.append(deck.getElement());

    const save: SaveData = {
      ...createDefaultSaveData(),
      unlockedTapes: ['TAPE_01_RADICAL_CHILL'],
    };
    deck.sync(document, true, save, 88.5);

    const lockedBtn = requireBtn(root, 'tape-TAPE_05_PORCH_LIGHT');
    expect(lockedBtn.disabled).toBe(false);
    expect(lockedBtn.getAttribute('aria-disabled')).toBe('true');
    expect(lockedBtn.dataset.locked).toBe('true');
    lockedBtn.click();
    expect(onSelectTape).toHaveBeenCalledWith('TAPE_05_PORCH_LIGHT');

    const fmInput = requireInput(root, 'boombox-fm-input');
    fmInput.value = '40.0';
    fmInput.dispatchEvent(new Event('blur'));
    expect(fmInput.value).toBe('87.5');

    fmInput.value = '199.9';
    fmInput.dispatchEvent(new Event('blur'));
    expect(fmInput.value).toBe('108.0');

    fmInput.value = '89.3';
    fmInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(fmInput.value).toBe('89.4');

    requireBtn(root, 'btn-tune-fm').click();
    expect(onTuneFm).toHaveBeenCalledWith(89.4);
  });

  it('masks Polaroid & Porchlight spoilers in LoreArchive until unlocked', () => {
    const archive = new LoreArchiveView(document, {
      onSelectTape: vi.fn(),
      onClose: vi.fn(),
    });
    root.append(archive.getElement());

    const lockedSave = createDefaultSaveData();
    const lockedMeta = createDefaultMetaData();
    archive.sync(document, true, lockedSave, lockedMeta);
    expect(archive.getElement().textContent).toContain('[SIGNAL LOCKED]');

    requireBtn(root, 'tab-endings').click();
    archive.sync(document, true, lockedSave, lockedMeta);
    expect(archive.getElement().textContent).toContain('ENDING ★ // [SIGNAL LOCKED]');
    expect(archive.getElement().textContent).not.toContain('PORCHLIGHT FREQUENCY');

    const unlockedSave: SaveData = {
      ...createDefaultSaveData(),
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
    const unlockedMeta: MetaData = {
      ...createDefaultMetaData(),
      dadRemembered: true,
      endingsSeen: ['ENDING_STAR'],
    };
    archive.sync(document, true, unlockedSave, unlockedMeta);
    expect(archive.getElement().textContent).toContain('PORCHLIGHT FREQUENCY');

    requireBtn(root, 'tab-shades').click();
    archive.sync(document, true, unlockedSave, unlockedMeta);
    expect(archive.getElement().textContent).toContain('LUVU');
  });
});
