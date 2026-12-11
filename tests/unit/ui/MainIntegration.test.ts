import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type BootHandle, bootApp } from '../../../src/main.js';
import { MockAudioContext } from '../audio/mockAudioContext.js';
import { createMockCanvas2D } from '../render/mockCanvas.js';

function mountAppShellDom(): void {
  document.body.innerHTML = `
    <div id="app-shell" data-mode="BOOT" data-theme="underfresh" data-crt="on" data-reduced-motion="false">
      <header id="top-bar"></header>
      <main id="game-viewport">
        <div id="stage-frame">
          <canvas id="game-canvas" width="640" height="480"></canvas>
          <div id="crt-overlay" aria-hidden="true"></div>
          <div id="ui-overlay"></div>
        </div>
        <div id="touch-controls" hidden></div>
        <div id="sr-live-region" class="sr-only" aria-live="polite"></div>
      </main>
    </div>
  `;
}

function stepFrames(handle: BootHandle, count: number): void {
  for (let i = 0; i < count; i += 1) {
    handle.loop.step(1 / 60);
  }
}

function pressKey(handle: BootHandle, code: string, key = code): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true }));
  stepFrames(handle, 1);
  window.dispatchEvent(new KeyboardEvent('keyup', { code, key, bubbles: true }));
  stepFrames(handle, 1);
}

describe('Main App Integration Lifecycle (bootApp)', () => {
  let activeHandle: BootHandle | null = null;

  beforeEach(() => {
    localStorage.clear();
    mountAppShellDom();
    const mockMain = createMockCanvas2D(640, 480);
    const mockPortrait = createMockCanvas2D(112, 112);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function getMockCtx(
      this: HTMLCanvasElement,
    ) {
      return this.width === 112 ? mockPortrait.ctx : mockMain.ctx;
    });

    class StubAudioContext extends MockAudioContext {}
    vi.stubGlobal('AudioContext', StubAudioContext);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
  });

  afterEach(() => {
    activeHandle?.destroy();
    activeHandle = null;
    localStorage.clear();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('boots cleanly, unlocks audio on gesture, traverses menus/overworld, tunes 89.4 FM to Pops Porch, enters True!Fresh battle, and destroys cleanly', async () => {
    activeHandle = bootApp(document);
    expect(activeHandle).not.toBeNull();
    if (activeHandle === null) {
      return;
    }
    const handle = activeHandle;

    // 1. Pre-gesture silent boot
    expect(window.__FRESH_STATE__?.appMode).toBe('TITLE_SCREEN');
    expect(window.__FRESH_STATE__?.audio.unlocked).toBe(false);

    // 2. First user gesture unlocks WebAudio asynchronously via AudioContext.resume()
    const shellEl = document.getElementById('app-shell');
    shellEl?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await Promise.resolve();
    await Promise.resolve();
    stepFrames(handle, 1);
    expect(window.__FRESH_STATE__?.audio.unlocked).toBe(true);

    // 3. New Game -> HOST_INTRO -> advance beats to OVERWORLD
    const newGameBtn = document.querySelector('[data-testid="btn-new-game"]');
    expect(newGameBtn).toBeInstanceOf(HTMLButtonElement);
    if (newGameBtn instanceof HTMLButtonElement) {
      newGameBtn.click();
    }
    stepFrames(handle, 1);
    expect(window.__FRESH_STATE__?.appMode).toBe('HOST_INTRO');

    // Finish beat 1 and beat 2
    for (let i = 0; i < 6 && window.__FRESH_STATE__?.appMode === 'HOST_INTRO'; i += 1) {
      pressKey(handle, 'KeyX', 'x');
      pressKey(handle, 'KeyZ', 'z');
    }
    expect(window.__FRESH_STATE__?.appMode).toBe('OVERWORLD');

    // 4. Camp menu [C] open & [X] close
    pressKey(handle, 'KeyC', 'c');
    expect(window.__FRESH_STATE__?.appMode).toBe('CAMP_MENU');
    expect(document.querySelector('[data-testid="camp-menu"]')).not.toBeNull();
    pressKey(handle, 'KeyX', 'x');
    expect(window.__FRESH_STATE__?.appMode).toBe('OVERWORLD');
    expect(document.querySelector('[data-testid="camp-menu"]')).toBeNull();

    // 5. Settings overlay [Escape] toggle reducedMotion & close
    pressKey(handle, 'Escape', 'Escape');
    expect(window.__FRESH_STATE__?.appMode).toBe('SETTINGS_OVERLAY');
    const reducedBtn = document.querySelector('[data-testid="toggle-reduced-motion"]');
    expect(reducedBtn).toBeInstanceOf(HTMLButtonElement);
    if (reducedBtn instanceof HTMLButtonElement) {
      reducedBtn.click();
    }
    stepFrames(handle, 1);
    expect(window.__FRESH_STATE__?.settings.reducedMotion).toBe(true);
    expect(shellEl?.getAttribute('data-reduced-motion')).toBe('on');
    pressKey(handle, 'Escape', 'Escape');
    expect(window.__FRESH_STATE__?.appMode).toBe('OVERWORLD');

    // 6. Boombox Mixtape Deck [M] opens in OVERWORLD, tunes 89.4 FM at alley cone -> ROOM_DAD_PORCH
    window.__FRESH_DEBUG__?.warp('ROOM_CARPET_ALLEY', 780, 440);
    stepFrames(handle, 1);
    pressKey(handle, 'KeyM', 'm');
    expect(document.querySelector('[data-testid="mixtape-deck"]')).not.toBeNull();

    const fmInput = document.querySelector('[data-testid="boombox-fm-input"]');
    const tuneBtn = document.querySelector('[data-testid="btn-tune-fm"]');
    expect(fmInput).toBeInstanceOf(HTMLInputElement);
    expect(tuneBtn).toBeInstanceOf(HTMLButtonElement);
    if (fmInput instanceof HTMLInputElement && tuneBtn instanceof HTMLButtonElement) {
      fmInput.value = '89.4';
      tuneBtn.click();
    }
    stepFrames(handle, 2);
    expect(window.__FRESH_STATE__?.roomId).toBe('ROOM_DAD_PORCH');
    expect(window.__FRESH_STATE__?.audio.currentTrackId).toBe('TAPE_05_PORCH_LIGHT');
    expect(shellEl?.getAttribute('data-theme')).toBe('porch');

    // 7. Hang out with Pops -> Joke setup pause -> Burger -> Chat -> Leave
    window.__FRESH_DEBUG__?.warp('ROOM_DAD_PORCH', 352, 224);
    stepFrames(handle, 1);
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'ArrowUp', key: 'ArrowUp', bubbles: true }),
    );
    stepFrames(handle, 1);
    window.dispatchEvent(
      new KeyboardEvent('keyup', { code: 'ArrowUp', key: 'ArrowUp', bubbles: true }),
    );
    pressKey(handle, 'KeyZ', 'z');
    expect(window.__FRESH_STATE__?.appMode).toBe('DAD_PORCH_HANGOUT');

    // [M] must remain blocked inside DIALOGUE after clicking JOKE
    const jokeBtn = document.querySelector('[data-testid="btn-dad-joke"]');
    if (jokeBtn instanceof HTMLButtonElement) {
      jokeBtn.click();
    }
    stepFrames(handle, 1);
    expect(window.__FRESH_STATE__?.appMode).toBe('DIALOGUE');
    pressKey(handle, 'KeyM', 'm');
    expect(document.querySelector('[data-testid="mixtape-deck"]')).toBeNull();

    // Advance past 450ms joke setup pause and finish dialogue back to DAD_PORCH_HANGOUT
    stepFrames(handle, 35);
    for (let i = 0; i < 6 && window.__FRESH_STATE__?.appMode === 'DIALOGUE'; i += 1) {
      pressKey(handle, 'KeyX', 'x');
      pressKey(handle, 'KeyZ', 'z');
    }
    expect(window.__FRESH_STATE__?.appMode).toBe('DAD_PORCH_HANGOUT');
    expect(window.__FRESH_STATE__?.dadState.jokesHeard.length).toBe(1);

    const leaveBtn = document.querySelector('[data-testid="btn-dad-leave"]');
    if (leaveBtn instanceof HTMLButtonElement) {
      leaveBtn.click();
    }
    stepFrames(handle, 1);
    expect(window.__FRESH_STATE__?.appMode).toBe('OVERWORLD');

    // 8. Trigger ENEMY_TRUE_FRESH -> BATTLE_TRANSITION -> BATTLE (with MEGALORADICAL + [M] blocked)
    window.__FRESH_DEBUG__?.triggerEncounter('ENEMY_TRUE_FRESH');
    stepFrames(handle, 1);
    expect(window.__FRESH_STATE__?.appMode).toBe('BATTLE_TRANSITION');
    stepFrames(handle, 32);
    expect(window.__FRESH_STATE__?.appMode).toBe('BATTLE');
    expect(window.__FRESH_STATE__?.audio.currentTrackId).toBe('TAPE_06_MEGALORADICAL');
    expect(shellEl?.getAttribute('data-theme')).toBe('true-fresh');

    pressKey(handle, 'KeyM', 'm');
    expect(document.querySelector('[data-testid="mixtape-deck"]')).toBeNull();

    // 9. Clean destroy
    handle.destroy();
    activeHandle = null;
    expect(document.querySelector('[data-testid="battle-ui"]')).toBeNull();
  });
});
