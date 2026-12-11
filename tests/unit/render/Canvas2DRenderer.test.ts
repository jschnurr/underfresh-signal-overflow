import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppMode, ShadeWord } from '../../../src/types/game.js';
import type { RenderViewState } from '../../../src/types/render.js';
import { APP_MODES, LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../../../src/engine/constants.js';
import {
  Canvas2DRenderer,
  drawCanvasBorder,
  drawWidescreenBorder,
} from '../../../src/render/index.js';
import { createBaseViewState, createMockCanvas2D } from './mockCanvas.js';

describe('Canvas2DRenderer', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('forces imageSmoothingEnabled = false before save() so restore() leaves it false on all renderer entry points', () => {
    const renderer = new Canvas2DRenderer();
    const canvas = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    canvas.ctx.imageSmoothingEnabled = true;

    renderer.renderFrame(canvas.ctx, createBaseViewState({ appMode: 'TITLE_SCREEN' }));
    expect(canvas.ctx.imageSmoothingEnabled).toBe(false);

    const portraitCanvas = createMockCanvas2D(112, 112);
    portraitCanvas.ctx.imageSmoothingEnabled = true;
    renderer.drawPortrait(portraitCanvas.ctx, 'FRESH', 'chill_yolo', 'YOLO', 0);
    expect(portraitCanvas.ctx.imageSmoothingEnabled).toBe(false);

    const borderCanvas = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    borderCanvas.ctx.imageSmoothingEnabled = true;
    drawCanvasBorder(borderCanvas.ctx, createBaseViewState({ appMode: 'BATTLE' }));
    expect(borderCanvas.ctx.imageSmoothingEnabled).toBe(false);

    const wideCanvas = createMockCanvas2D(1280, 720);
    wideCanvas.ctx.imageSmoothingEnabled = true;
    drawWidescreenBorder(wideCanvas.ctx, 1280, 720, 'ROOM_DAD_PORCH', 0, true);
    expect(wideCanvas.ctx.imageSmoothingEnabled).toBe(false);
  });

  it('renders non-blank frames across all 13 AppModes even when overworld and battle snapshots are null', () => {
    const renderer = new Canvas2DRenderer();
    expect(APP_MODES).toHaveLength(13);

    for (const mode of APP_MODES) {
      const canvas = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      const state = createBaseViewState({
        appMode: mode,
        transition:
          mode === 'BATTLE_TRANSITION'
            ? { active: true, progress: 0.4, flashPhase: 1, kind: 'BATTLE_FLASH' }
            : { active: false, progress: 0, flashPhase: 0, kind: 'NONE' },
      });

      expect(() => renderer.renderFrame(canvas.ctx, state)).not.toThrow();
      expect(canvas.countNonBlackPixels()).toBeGreaterThan(200);
    }
  });

  it('renders all 4 ENDING_SEQUENCE visual dioramas cleanly', () => {
    const renderer = new Canvas2DRenderer();
    const cases: { label: string; state: RenderViewState }[] = [
      {
        label: 'ENDING_A',
        state: createBaseViewState({ appMode: 'ENDING_SEQUENCE', shadesWord: 'RAD!' }),
      },
      {
        label: 'ENDING_B',
        state: createBaseViewState({ appMode: 'ENDING_SEQUENCE', shadesWord: '[OFF]' }),
      },
      {
        label: 'ENDING_C',
        state: createBaseViewState({
          appMode: 'ENDING_SEQUENCE',
          player: { ...createBaseViewState().player, maskCrack: 4 },
        }),
      },
      {
        label: 'ENDING_STAR',
        state: createBaseViewState({
          appMode: 'ENDING_SEQUENCE',
          roomId: 'ROOM_DAD_PORCH',
          player: { ...createBaseViewState().player, unmaskedOnPorch: true },
        }),
      },
    ];

    const hashes = new Set<string>();
    for (const c of cases) {
      const canvas = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      renderer.renderFrame(canvas.ctx, c.state);
      expect(canvas.countNonBlackPixels()).toBeGreaterThan(300);
      hashes.add(canvas.regionHash(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT));
    }
    expect(hashes.size).toBe(4);
  });

  it('produces animated pixel diffs across ticks when reducedMotion is false', () => {
    const renderer = new Canvas2DRenderer();
    const c1 = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    const c2 = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);

    renderer.renderFrame(c1.ctx, createBaseViewState({ appMode: 'TITLE_SCREEN', tick: 0 }));
    renderer.renderFrame(c2.ctx, createBaseViewState({ appMode: 'TITLE_SCREEN', tick: 24 }));

    expect(c1.regionHash(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT)).not.toBe(
      c2.regionHash(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT),
    );
  });

  it('strictly suppresses camera shake, chromatic tearing, and CRT flicker when reducedMotion is true or shake is false', () => {
    const renderer = new Canvas2DRenderer();

    const reduced = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      reduced.ctx,
      createBaseViewState({
        camera: { x: 0, y: 0, shakeOffsetX: 9, shakeOffsetY: -7 },
        glitch: { intensity: 0.9, censorFlashTicks: 8, sliceSeed: 42 },
        settings: { crt: true, shake: true, reducedMotion: true, spareColor: 'yellow' },
      }),
    );
    expect(reduced.translateCalls).toHaveLength(0);

    const noShake = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      noShake.ctx,
      createBaseViewState({
        camera: { x: 0, y: 0, shakeOffsetX: 9, shakeOffsetY: -7 },
        settings: { crt: false, shake: false, reducedMotion: false, spareColor: 'yellow' },
      }),
    );
    expect(noShake.translateCalls).toHaveLength(0);

    // With shake enabled & reducedMotion disabled, translate applies clamped shake.
    const shaky = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      shaky.ctx,
      createBaseViewState({
        camera: { x: 0, y: 0, shakeOffsetX: 9, shakeOffsetY: -7 },
        settings: { crt: false, shake: true, reducedMotion: false, spareColor: 'yellow' },
      }),
    );
    expect(shaky.translateCalls).toContainEqual({ x: 9, y: -7 });
  });

  it('renders POOF, BATTLE_FLASH phases 1-3, FADE_AMBER, REWIND and leaves zero residue when transition is inactive', () => {
    const renderer = new Canvas2DRenderer();
    const baseline = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(baseline.ctx, createBaseViewState());
    const baselineHash = baseline.regionHash(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Active transitions alter frame pixels.
    const transitionCases: { mode: AppMode; transition: RenderViewState['transition'] }[] = [
      {
        mode: 'OVERWORLD',
        transition: { active: true, progress: 0.4, flashPhase: 0, kind: 'POOF' },
      },
      {
        mode: 'OVERWORLD',
        transition: { active: true, progress: 0.5, flashPhase: 0, kind: 'FADE_AMBER' },
      },
      {
        mode: 'OVERWORLD',
        transition: { active: true, progress: 0.5, flashPhase: 0, kind: 'REWIND' },
      },
      {
        mode: 'BATTLE_TRANSITION',
        transition: { active: true, progress: 0.2, flashPhase: 1, kind: 'BATTLE_FLASH' },
      },
      {
        mode: 'BATTLE_TRANSITION',
        transition: { active: true, progress: 0.5, flashPhase: 2, kind: 'BATTLE_FLASH' },
      },
      {
        mode: 'BATTLE_TRANSITION',
        transition: { active: true, progress: 0.85, flashPhase: 3, kind: 'BATTLE_FLASH' },
      },
    ];

    for (const tc of transitionCases) {
      const c = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      renderer.renderFrame(
        c.ctx,
        createBaseViewState({ appMode: tc.mode, transition: tc.transition }),
      );
      expect(c.regionHash(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT)).not.toBe(baselineHash);
    }

    // Once deactivated / kind === 'NONE', output matches baseline identically (zero stale fade residue).
    const cleared = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      cleared.ctx,
      createBaseViewState({
        transition: { active: false, progress: 0.5, flashPhase: 0, kind: 'FADE_AMBER' },
      }),
    );
    expect(cleared.regionHash(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT)).toBe(baselineHash);
  });

  it('keeps ENDING_B LED static and full frame bit-identical across ticks when reducedMotion is true', () => {
    const renderer = new Canvas2DRenderer();
    const t0 = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    const t24 = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);

    renderer.renderFrame(
      t0.ctx,
      createBaseViewState({
        appMode: 'ENDING_SEQUENCE',
        shadesWord: '[OFF]',
        tick: 0,
        settings: { crt: true, shake: true, reducedMotion: true, spareColor: 'yellow' },
      }),
    );
    renderer.renderFrame(
      t24.ctx,
      createBaseViewState({
        appMode: 'ENDING_SEQUENCE',
        shadesWord: '[OFF]',
        tick: 24,
        settings: { crt: true, shake: true, reducedMotion: true, spareColor: 'yellow' },
      }),
    );

    expect(t0.readPixel(460, 220)).toEqual([255, 105, 180, 255]);
    expect(t24.readPixel(460, 220)).toEqual([255, 105, 180, 255]);
    expect(t0.regionHash(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT)).toBe(
      t24.regionHash(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT),
    );
  });

  it('tolerates runtime null, undefined, and non-string shadesWord plus NaN tick/progress across scene modes without throwing', () => {
    const renderer = new Canvas2DRenderer();
    const canvas = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    const modes: readonly AppMode[] = [
      'BOOT',
      'TITLE_SCREEN',
      'HOST_INTRO',
      'OVERWORLD',
      'DAD_PORCH_HANGOUT',
      'BATTLE_TRANSITION',
      'BATTLE',
      'GAME_OVER',
      'ENDING_SEQUENCE',
    ];

    for (const shadePoison of [null, undefined, 123] as const) {
      for (const appMode of modes) {
        canvas.ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        expect(() =>
          renderer.renderFrame(
            canvas.ctx,
            createBaseViewState({
              appMode,
              tick: Number.NaN,
              shadesWord: shadePoison as unknown as ShadeWord,
              glitch: {
                intensity: Number.NaN,
                censorFlashTicks: Number.NaN,
                sliceSeed: Number.NaN,
              },
              transition: {
                active: appMode === 'BATTLE_TRANSITION',
                progress: Number.NaN,
                flashPhase: 3,
                kind: 'BATTLE_FLASH',
              },
            }),
          ),
        ).not.toThrow();
        expect(canvas.countNonBlackPixels()).toBeGreaterThan(100);
      }
    }
  });
});
