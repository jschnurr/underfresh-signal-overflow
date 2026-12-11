import { expect, type Page, type TestInfo } from '@playwright/test';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, type Rect } from './types.js';

export interface CanvasRegionStats {
  pixelCount: number;
  nonBlackCount: number;
  nonBlackRatio: number;
  darkVoidRatio: number;
  uniqueColors: number;
  meanR: number;
  meanG: number;
  meanB: number;
  meanLuminance: number;
  warmAmberRatio: number;
  neonRatio: number;
  pureWhiteRatio: number;
}

export type PaletteProfile = 'neon' | 'porch' | 'antivoid' | 'save_screen' | 'battle';

const FULL_CANVAS_RECT: Rect = {
  x: 0,
  y: 0,
  w: LOGICAL_WIDTH,
  h: LOGICAL_HEIGHT,
};

export const PORTRAIT_CANVAS_RECT: Rect = {
  x: 0,
  y: 0,
  w: 112,
  h: 112,
};

export async function sampleRegionStats(
  page: Page,
  rect: Rect = FULL_CANVAS_RECT,
  canvasSelector = '#game-canvas',
): Promise<CanvasRegionStats> {
  const stats = await page.evaluate(
    ({ region, selector }: { region: Rect; selector: string }): CanvasRegionStats => {
      const canvas = document.querySelector(selector);
      if (!(canvas instanceof HTMLCanvasElement)) {
        throw new Error(`${selector} not found or is not an HTMLCanvasElement`);
      }
      const ctx = canvas.getContext('2d');
      if (ctx === null) {
        throw new Error(`2D context unavailable on ${selector}`);
      }

      const rx = Math.max(0, Math.min(canvas.width - 1, Math.floor(region.x)));
      const ry = Math.max(0, Math.min(canvas.height - 1, Math.floor(region.y)));
      const rw = Math.max(1, Math.min(canvas.width - rx, Math.floor(region.w)));
      const rh = Math.max(1, Math.min(canvas.height - ry, Math.floor(region.h)));

      const imageData = ctx.getImageData(rx, ry, rw, rh);
      const { data } = imageData;

      const pixelCount = rw * rh;
      let nonBlackCount = 0;
      let darkVoidCount = 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let warmAmberCount = 0;
      let neonCount = 0;
      let pureWhiteCount = 0;
      const colors = new Set<number>();

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i] ?? 0;
        const g = data[i + 1] ?? 0;
        const b = data[i + 2] ?? 0;

        sumR += r;
        sumG += g;
        sumB += b;
        colors.add((r << 16) | (g << 8) | b);

        if (r + g + b > 24) {
          nonBlackCount += 1;
        }
        if (r <= 16 && g <= 16 && b <= 16) {
          darkVoidCount += 1;
        }
        if (r >= 115 && g >= 70 && g <= 205 && b >= 30 && b <= 125 && r - g >= 30 && r - b >= 65) {
          warmAmberCount += 1;
        }
        const isNeonCyan = g >= 180 && b >= 180 && r <= 100;
        const isNeonMagenta = r >= 200 && b >= 140 && g <= 120;
        const isNeonYellow = r >= 200 && g >= 190 && b <= 90;
        if (isNeonCyan || isNeonMagenta || isNeonYellow) {
          neonCount += 1;
        }
        if (r >= 225 && g >= 225 && b >= 225) {
          pureWhiteCount += 1;
        }
      }

      const denom = Math.max(1, pixelCount);
      const meanR = sumR / denom;
      const meanG = sumG / denom;
      const meanB = sumB / denom;
      const meanLuminance = 0.2126 * meanR + 0.7152 * meanG + 0.0722 * meanB;

      return {
        pixelCount,
        nonBlackCount,
        nonBlackRatio: nonBlackCount / denom,
        darkVoidRatio: darkVoidCount / denom,
        uniqueColors: colors.size,
        meanR,
        meanG,
        meanB,
        meanLuminance,
        warmAmberRatio: warmAmberCount / denom,
        neonRatio: neonCount / denom,
        pureWhiteRatio: pureWhiteCount / denom,
      };
    },
    { region: rect, selector: canvasSelector },
  );

  return stats;
}

export async function assertCanvasNonBlank(
  page: Page,
  minUniqueColors = 4,
  minNonBlackRatio = 0.02,
): Promise<CanvasRegionStats> {
  const dims = await page.evaluate((): { width: number; height: number } => {
    const canvas = document.getElementById('game-canvas');
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error('#game-canvas not found');
    }
    return { width: canvas.width, height: canvas.height };
  });

  expect(dims.width).toBe(LOGICAL_WIDTH);
  expect(dims.height).toBe(LOGICAL_HEIGHT);

  const stats = await sampleRegionStats(page);
  expect(stats.nonBlackCount).toBeGreaterThan(0);
  expect(stats.nonBlackRatio).toBeGreaterThanOrEqual(minNonBlackRatio);
  expect(stats.uniqueColors).toBeGreaterThanOrEqual(minUniqueColors);
  return stats;
}

export async function assertImageSmoothingDisabled(page: Page): Promise<void> {
  const result = await page.evaluate(
    (): { smoothingEnabled: boolean; cssImageRendering: string } => {
      const canvas = document.getElementById('game-canvas');
      if (!(canvas instanceof HTMLCanvasElement)) {
        throw new Error('#game-canvas not found');
      }
      const ctx = canvas.getContext('2d');
      if (ctx === null) {
        throw new Error('2D context unavailable');
      }
      return {
        smoothingEnabled: ctx.imageSmoothingEnabled,
        cssImageRendering: window.getComputedStyle(canvas).imageRendering,
      };
    },
  );

  expect(result.smoothingEnabled).toBe(false);
  expect(['pixelated', 'crisp-edges']).toContain(result.cssImageRendering);
}

export async function assertWebGLUnavailable(page: Page): Promise<boolean> {
  return page.evaluate((): boolean => {
    const probe = document.createElement('canvas');
    return probe.getContext('webgl') === null && probe.getContext('webgl2') === null;
  });
}

export async function captureCanvasPixelBuffer(
  page: Page,
  rect: Rect = FULL_CANVAS_RECT,
  canvasSelector = '#game-canvas',
): Promise<number[]> {
  return page.evaluate(
    ({ region, selector }: { region: Rect; selector: string }): number[] => {
      const canvas = document.querySelector(selector);
      if (!(canvas instanceof HTMLCanvasElement)) {
        throw new Error(`${selector} not found`);
      }
      const ctx = canvas.getContext('2d');
      if (ctx === null) {
        throw new Error(`2D context unavailable on ${selector}`);
      }

      const rx = Math.max(0, Math.min(canvas.width - 1, Math.floor(region.x)));
      const ry = Math.max(0, Math.min(canvas.height - 1, Math.floor(region.y)));
      const rw = Math.max(1, Math.min(canvas.width - rx, Math.floor(region.w)));
      const rh = Math.max(1, Math.min(canvas.height - ry, Math.floor(region.h)));

      const data = ctx.getImageData(rx, ry, rw, rh).data;
      const sampled: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        sampled.push(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      }
      return sampled;
    },
    { region: rect, selector: canvasSelector },
  );
}

export async function capturePortraitPixelBuffer(page: Page): Promise<number[]> {
  return captureCanvasPixelBuffer(page, PORTRAIT_CANVAS_RECT, '[data-testid="portrait-canvas"]');
}

export function countDifferentPixels(bufA: readonly number[], bufB: readonly number[]): number {
  const len = Math.min(bufA.length, bufB.length);
  let diff = 0;
  for (let i = 0; i + 2 < len; i += 3) {
    const dr = Math.abs((bufA[i] ?? 0) - (bufB[i] ?? 0));
    const dg = Math.abs((bufA[i + 1] ?? 0) - (bufB[i + 1] ?? 0));
    const db = Math.abs((bufA[i + 2] ?? 0) - (bufB[i + 2] ?? 0));
    if (dr + dg + db > 6) {
      diff += 1;
    }
  }
  return diff;
}

export async function assertFrameAnimationDiff(
  page: Page,
  waitMs = 300,
  rect: Rect = FULL_CANVAS_RECT,
  minDiffPixels = 8,
): Promise<number> {
  const result = await page.evaluate(
    async ({
      region,
      durationMs,
    }: {
      region: Rect;
      durationMs: number;
    }): Promise<{ rafTicks: number; diff01: number; diff12: number; diff02: number }> => {
      const canvas = document.getElementById('game-canvas');
      if (!(canvas instanceof HTMLCanvasElement)) {
        throw new Error('#game-canvas not found');
      }
      const ctx = canvas.getContext('2d');
      if (ctx === null) {
        throw new Error('2D context unavailable');
      }

      const rx = Math.max(0, Math.min(canvas.width - 1, Math.floor(region.x)));
      const ry = Math.max(0, Math.min(canvas.height - 1, Math.floor(region.y)));
      const rw = Math.max(1, Math.min(canvas.width - rx, Math.floor(region.w)));
      const rh = Math.max(1, Math.min(canvas.height - ry, Math.floor(region.h)));

      const snap = (): Uint8ClampedArray => ctx.getImageData(rx, ry, rw, rh).data;
      const diffCount = (a: Uint8ClampedArray, b: Uint8ClampedArray): number => {
        const len = Math.min(a.length, b.length);
        let diff = 0;
        for (let i = 0; i + 2 < len; i += 4) {
          const dr = Math.abs((a[i] ?? 0) - (b[i] ?? 0));
          const dg = Math.abs((a[i + 1] ?? 0) - (b[i + 1] ?? 0));
          const db = Math.abs((a[i + 2] ?? 0) - (b[i + 2] ?? 0));
          if (dr + dg + db > 6) {
            diff += 1;
          }
        }
        return diff;
      };

      const halfMs = Math.max(24, Math.floor(Math.max(48, durationMs) / 2));

      return new Promise((resolve) => {
        let rafTicks = 0;
        let t0 = 0;
        let t1 = 0;
        let frame0: Uint8ClampedArray | null = null;
        let frame1: Uint8ClampedArray | null = null;

        const step = (now: number): void => {
          rafTicks += 1;
          if (frame0 === null) {
            frame0 = snap();
            t0 = now;
            window.requestAnimationFrame(step);
            return;
          }
          if (frame1 === null) {
            if (now - t0 >= halfMs) {
              frame1 = snap();
              t1 = now;
            }
            window.requestAnimationFrame(step);
            return;
          }
          if (now - t1 >= halfMs && rafTicks >= 3) {
            const frame2 = snap();
            resolve({
              rafTicks,
              diff01: diffCount(frame0, frame1),
              diff12: diffCount(frame1, frame2),
              diff02: diffCount(frame0, frame2),
            });
            return;
          }
          window.requestAnimationFrame(step);
        };

        window.requestAnimationFrame(step);
      });
    },
    { region: rect, durationMs: waitMs },
  );

  expect(result.rafTicks, 'Expected at least 3 requestAnimationFrame ticks').toBeGreaterThanOrEqual(
    3,
  );
  expect(
    result.diff01,
    `Expected Canvas 2D pixel buffer to animate in first rAF interval (diff01=${result.diff01})`,
  ).toBeGreaterThanOrEqual(minDiffPixels);
  expect(
    result.diff12,
    `Expected Canvas 2D pixel buffer to continue animating in second rAF interval (diff12=${result.diff12})`,
  ).toBeGreaterThanOrEqual(minDiffPixels);
  expect(
    result.diff02,
    `Expected Canvas 2D pixel buffer end-to-end rAF diff >= ${minDiffPixels} (diff02=${result.diff02})`,
  ).toBeGreaterThanOrEqual(minDiffPixels);

  return result.diff02;
}

export async function assertRegionPixelsStable(
  page: Page,
  rect: Rect,
  waitMs = 200,
  maxAllowedDiff = 0,
): Promise<void> {
  const bufA = await captureCanvasPixelBuffer(page, rect);
  await page.waitForTimeout(waitMs);
  const bufB = await captureCanvasPixelBuffer(page, rect);
  const diffPixels = countDifferentPixels(bufA, bufB);
  expect(
    diffPixels,
    `Expected static region pixels to remain stable, found ${diffPixels} diffs`,
  ).toBeLessThanOrEqual(maxAllowedDiff);
}

export function assertPaletteShift(
  before: CanvasRegionStats,
  after: CanvasRegionStats,
  targetPalette: PaletteProfile,
): void {
  if (targetPalette === 'porch') {
    expect(after.warmAmberRatio).toBeGreaterThanOrEqual(0.05);
    expect(after.warmAmberRatio).toBeGreaterThan(before.warmAmberRatio);
    expect(after.meanR).toBeGreaterThan(after.meanB);
  } else if (targetPalette === 'antivoid') {
    expect(after.meanLuminance).toBeGreaterThan(before.meanLuminance);
    expect(after.meanLuminance).toBeGreaterThanOrEqual(160);
    expect(after.pureWhiteRatio).toBeGreaterThan(0.5);
    expect(after.uniqueColors).toBeGreaterThanOrEqual(4);
  } else if (targetPalette === 'save_screen') {
    expect(after.meanLuminance).toBeLessThan(before.meanLuminance);
    expect(after.meanLuminance).toBeLessThan(140);
    expect(after.darkVoidRatio).toBeGreaterThanOrEqual(0.25);
    expect(after.nonBlackRatio).toBeGreaterThanOrEqual(0.05);
    expect(after.neonRatio).toBeGreaterThanOrEqual(0.005);
    expect(after.uniqueColors).toBeGreaterThanOrEqual(4);
  } else if (targetPalette === 'neon') {
    expect(after.neonRatio).toBeGreaterThan(0.005);
    expect(after.nonBlackRatio).toBeGreaterThanOrEqual(0.05);
    expect(after.meanLuminance).toBeLessThan(160);
    expect(after.uniqueColors).toBeGreaterThanOrEqual(4);
  } else {
    expect(after.uniqueColors).toBeGreaterThanOrEqual(5);
    expect(after.nonBlackRatio).toBeGreaterThanOrEqual(0.03);
    expect(after.nonBlackRatio).toBeLessThan(0.65);
    expect(after.darkVoidRatio).toBeGreaterThanOrEqual(0.35);
  }
}

export async function attachCanvasScreenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<void> {
  const png = await page.locator('#game-canvas').screenshot();
  await testInfo.attach(name, { body: png, contentType: 'image/png' });
}
