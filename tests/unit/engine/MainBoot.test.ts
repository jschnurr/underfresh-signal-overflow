import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { META_STORAGE_KEY, SAVE_STORAGE_KEY } from '../../../src/engine/constants.js';
import { createDefaultMetaData } from '../../../src/engine/SaveManager.js';
import { bootApp, renderTitlePlaceholder } from '../../../src/main.js';

function mountDomShell(): void {
  document.body.innerHTML = `
    <div id="app-shell" data-theme="underfresh" data-crt="on" data-reduced-motion="off" data-mercy-color="yellow" data-touch-controls="auto">
      <div id="ui-overlay"></div>
      <canvas id="game-canvas" width="640" height="480"></canvas>
      <div id="sr-live-region" aria-live="polite"></div>
    </div>
  `;
}

describe('main.ts M1 bootApp & Canvas 2D placeholder', () => {
  beforeEach(() => {
    localStorage.clear();
    mountDomShell();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    localStorage.clear();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('returns null safely when #game-canvas is absent', () => {
    document.body.innerHTML = '<div></div>';
    expect(bootApp(document)).toBeNull();
  });

  it('boots cleanly into TITLE_SCREEN without touching AudioContext and exposes live telemetry/debug hooks', () => {
    const audioCtorSpy = vi.fn();
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: audioCtorSpy,
    });

    const handle = bootApp(document);
    expect(handle).not.toBeNull();
    expect(audioCtorSpy).not.toHaveBeenCalled();

    const state = window.__FRESH_STATE__;
    expect(state?.appMode).toBe('TITLE_SCREEN');
    expect(state?.shadesWord).toBe('YOLO');
    expect(state?.audio.unlocked).toBe(false);
    expect(state?.audio.contextState).toBe('uninitialized');
    expect(document.getElementById('sr-live-region')?.textContent).toContain('UNDERFRESH');

    const debug = window.__FRESH_DEBUG__;
    expect(debug).toBeDefined();

    debug?.setSeed(98765);
    expect(window.__FRESH_STATE__?.seed).toBe(98765);

    debug?.warp('ROOM_DAD_PORCH', 111, 222);
    expect(window.__FRESH_STATE__?.roomId).toBe('ROOM_DAD_PORCH');
    expect(window.__FRESH_STATE__?.player.x).toBe(111);
    expect(window.__FRESH_STATE__?.player.y).toBe(222);
    expect(document.getElementById('app-shell')?.dataset.theme).toBe('porch');

    debug?.warp('ROOM_ANTI_VOID');
    expect(document.getElementById('app-shell')?.dataset.theme).toBe('antivoid');

    debug?.setHp(-10);
    expect(window.__FRESH_STATE__?.player.hp).toBe(0);
    debug?.setHp(999);
    expect(window.__FRESH_STATE__?.player.hp).toBe(20);

    debug?.unlockAllTapes();
    expect(window.__FRESH_STATE__?.saveSummary.unlockedTapes).toHaveLength(6);

    debug?.triggerEncounter('ENEMY_ERROR_SANS');
    expect(window.__FRESH_STATE__?.battle.active).toBe(true);
    expect(window.__FRESH_STATE__?.battle.enemyId).toBe('ENEMY_ERROR_SANS');
    expect(window.__FRESH_STATE__?.battle.enemyMaxHp).toBe(120);

    debug?.grantItem('KEY_DADS_POLAROID');
    expect(window.__FRESH_STATE__?.dadState.hasPolaroid).toBe(true);
    expect(window.__FRESH_STATE__?.saveSummary.inventory).toContain('KEY_DADS_POLAROID');

    handle?.destroy();
    expect(window.__FRESH_STATE__).toBeUndefined();
    expect(window.__FRESH_DEBUG__).toBeUndefined();
  });

  it('recovers from corrupt save JSON while preserving meta and draws non-blank canvas placeholder', () => {
    const meta = createDefaultMetaData();
    meta.resetCount = 3;
    meta.endingsSeen = ['ENDING_A'];
    meta.settings.crt = false;
    meta.settings.reducedMotion = true;
    meta.settings.spareColor = 'pink';

    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
    localStorage.setItem(SAVE_STORAGE_KEY, '{not valid json');

    const handle = bootApp(document);
    expect(handle).not.toBeNull();
    expect(window.__FRESH_STATE__?.saveSummary.corruptedRecovered).toBe(true);
    expect(window.__FRESH_STATE__?.meta.resetCount).toBe(3);
    expect(window.__FRESH_STATE__?.meta.endingsSeen).toEqual(['ENDING_A']);

    const shell = document.getElementById('app-shell');
    expect(shell?.dataset.crt).toBe('off');
    expect(shell?.dataset.reducedMotion).toBe('on');
    expect(shell?.dataset.mercyColor).toBe('pink');

    const fillRect = vi.fn();
    const fillText = vi.fn();
    const mockCtx = {
      imageSmoothingEnabled: true,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 0,
      font: '',
      textAlign: 'left',
      fillRect,
      strokeRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      fillText,
    } as unknown as CanvasRenderingContext2D;

    renderTitlePlaceholder(mockCtx);
    expect(mockCtx.imageSmoothingEnabled).toBe(false);
    expect(fillRect).toHaveBeenCalled();
    expect(fillText).toHaveBeenCalledWith('UNDERFRESH // SIGNAL OVERFLOW', 320, 72);

    handle?.destroy();
  });

  it('keeps __FRESH_DEBUG__.grantItem inventory within MAX_INVENTORY_SLOTS while syncing dadState flags', () => {
    const handle = bootApp(document);
    expect(handle).not.toBeNull();
    const debug = window.__FRESH_DEBUG__;
    expect(debug).toBeDefined();

    for (let i = 0; i < 8; i += 1) {
      debug?.grantItem('ITEM_RAD_POP');
    }
    expect(window.__FRESH_STATE__?.saveSummary.inventory).toHaveLength(8);

    debug?.grantItem('KEY_DADS_POLAROID');
    debug?.grantItem('KEY_RAD_SON_BADGE');
    debug?.grantItem('ARMOR_DAD_HELMET');

    const snapshot = window.__FRESH_STATE__;
    expect(snapshot?.saveSummary.inventory).toHaveLength(8);
    expect(snapshot?.dadState.hasPolaroid).toBe(true);
    expect(snapshot?.dadState.hasBadge).toBe(true);
    expect(snapshot?.dadState.hasHelmet).toBe(true);

    handle?.destroy();
  });
});
