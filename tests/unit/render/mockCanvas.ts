import { vi } from 'vitest';
import type { RenderViewState } from '../../../src/types/render.js';

export interface TextCallRecord {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly color: string;
}

export interface RegionStats {
  readonly meanR: number;
  readonly meanG: number;
  readonly meanB: number;
  readonly nonBlackPixels: number;
  readonly uniqueColors: number;
}

interface SavedState {
  fillStyle: string;
  strokeStyle: string;
  globalAlpha: number;
  lineWidth: number;
  imageSmoothingEnabled: boolean;
  tx: number;
  ty: number;
  clip: { x: number; y: number; w: number; h: number } | null;
}

function parseColor(raw: string): [number, number, number, number] {
  const s = raw.trim().toLowerCase();
  if (s === 'black') return [0, 0, 0, 255];
  if (s === 'white') return [255, 255, 255, 255];
  if (s === 'transparent') return [0, 0, 0, 0];

  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      const r = Number.parseInt(hex.charAt(0) + hex.charAt(0), 16);
      const g = Number.parseInt(hex.charAt(1) + hex.charAt(1), 16);
      const b = Number.parseInt(hex.charAt(2) + hex.charAt(2), 16);
      return [r, g, b, 255];
    }
    if (hex.length === 6) {
      const r = Number.parseInt(hex.slice(0, 2), 16);
      const g = Number.parseInt(hex.slice(2, 4), 16);
      const b = Number.parseInt(hex.slice(4, 6), 16);
      return [r, g, b, 255];
    }
  }

  const rgbaMatch = /^rgba?\(([^)]+)\)$/.exec(s);
  if (rgbaMatch !== null) {
    const parts = (rgbaMatch[1] ?? '').split(',').map((p) => Number.parseFloat(p.trim()));
    const r = Math.max(0, Math.min(255, Math.round(parts[0] ?? 0)));
    const g = Math.max(0, Math.min(255, Math.round(parts[1] ?? 0)));
    const b = Math.max(0, Math.min(255, Math.round(parts[2] ?? 0)));
    const a =
      parts[3] !== undefined && Number.isFinite(parts[3])
        ? Math.max(0, Math.min(255, Math.round(parts[3] * 255)))
        : 255;
    return [r, g, b, a];
  }

  return [255, 255, 255, 255];
}

export interface MockCanvas2DHandle {
  readonly ctx: CanvasRenderingContext2D;
  readonly pixels: Uint8ClampedArray;
  readonly textCalls: TextCallRecord[];
  readonly translateCalls: { x: number; y: number }[];
  readonly spies: {
    readonly fillRect: ReturnType<typeof vi.fn>;
    readonly strokeRect: ReturnType<typeof vi.fn>;
    readonly clearRect: ReturnType<typeof vi.fn>;
    readonly fillText: ReturnType<typeof vi.fn>;
    readonly save: ReturnType<typeof vi.fn>;
    readonly restore: ReturnType<typeof vi.fn>;
    readonly translate: ReturnType<typeof vi.fn>;
    readonly clip: ReturnType<typeof vi.fn>;
  };
  readPixel(x: number, y: number): [number, number, number, number];
  countNonBlackPixels(): number;
  regionStats(x: number, y: number, w: number, h: number): RegionStats;
  regionHash(x: number, y: number, w: number, h: number): string;
}

export function createMockCanvas2D(width = 640, height = 480): MockCanvas2DHandle {
  const pixels = new Uint8ClampedArray(width * height * 4);
  const textCalls: TextCallRecord[] = [];
  const translateCalls: { x: number; y: number }[] = [];
  const stateStack: SavedState[] = [];

  let fillStyle = '#000000';
  let strokeStyle = '#000000';
  let globalAlpha = 1;
  let lineWidth = 1;
  let imageSmoothingEnabled = true;
  let tx = 0;
  let ty = 0;
  let activeClip: { x: number; y: number; w: number; h: number } | null = null;
  let pendingRect: { x: number; y: number; w: number; h: number } | null = null;

  const paintRect = (rx: number, ry: number, rw: number, rh: number, colorStr: string): void => {
    const [sr, sg, sb, sa] = parseColor(colorStr);
    const alpha = (sa / 255) * Math.max(0, Math.min(1, globalAlpha));
    if (alpha <= 0) {
      return;
    }

    const minX = activeClip !== null ? Math.max(0, activeClip.x) : 0;
    const minY = activeClip !== null ? Math.max(0, activeClip.y) : 0;
    const maxX = activeClip !== null ? Math.min(width, activeClip.x + activeClip.w) : width;
    const maxY = activeClip !== null ? Math.min(height, activeClip.y + activeClip.h) : height;

    const x0 = Math.max(minX, Math.round(rx + tx));
    const y0 = Math.max(minY, Math.round(ry + ty));
    const x1 = Math.min(maxX, Math.round(rx + tx + rw));
    const y1 = Math.min(maxY, Math.round(ry + ty + rh));

    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const idx = (y * width + x) * 4;
        if (alpha >= 0.999) {
          pixels[idx] = sr;
          pixels[idx + 1] = sg;
          pixels[idx + 2] = sb;
          pixels[idx + 3] = 255;
        } else {
          const dr = pixels[idx] ?? 0;
          const dg = pixels[idx + 1] ?? 0;
          const db = pixels[idx + 2] ?? 0;
          pixels[idx] = Math.round(dr * (1 - alpha) + sr * alpha);
          pixels[idx + 1] = Math.round(dg * (1 - alpha) + sg * alpha);
          pixels[idx + 2] = Math.round(db * (1 - alpha) + sb * alpha);
          pixels[idx + 3] = 255;
        }
      }
    }
  };

  const fillRectSpy = vi.fn((x: number, y: number, w: number, h: number) => {
    paintRect(x, y, w, h, fillStyle);
  });

  const strokeRectSpy = vi.fn((x: number, y: number, w: number, h: number) => {
    const lw = Math.max(1, Math.round(lineWidth));
    paintRect(x, y, w, lw, strokeStyle);
    paintRect(x, y + h - lw, w, lw, strokeStyle);
    paintRect(x, y, lw, h, strokeStyle);
    paintRect(x + w - lw, y, lw, h, strokeStyle);
  });

  const clearRectSpy = vi.fn((x: number, y: number, w: number, h: number) => {
    const x0 = Math.max(0, Math.round(x + tx));
    const y0 = Math.max(0, Math.round(y + ty));
    const x1 = Math.min(width, Math.round(x + tx + w));
    const y1 = Math.min(height, Math.round(y + ty + h));
    if (x0 === 0 && y0 === 0 && x1 === width && y1 === height) {
      pixels.fill(0);
      return;
    }
    for (let py = y0; py < y1; py += 1) {
      for (let px = x0; px < x1; px += 1) {
        const idx = (py * width + px) * 4;
        pixels[idx] = 0;
        pixels[idx + 1] = 0;
        pixels[idx + 2] = 0;
        pixels[idx + 3] = 0;
      }
    }
  });

  const fillTextSpy = vi.fn((text: string, x: number, y: number) => {
    textCalls.push({ text, x: x + tx, y: y + ty, color: fillStyle });
  });

  const saveSpy = vi.fn(() => {
    stateStack.push({
      fillStyle,
      strokeStyle,
      globalAlpha,
      lineWidth,
      imageSmoothingEnabled,
      tx,
      ty,
      clip: activeClip !== null ? { ...activeClip } : null,
    });
  });

  const restoreSpy = vi.fn(() => {
    const prev = stateStack.pop();
    if (prev !== undefined) {
      fillStyle = prev.fillStyle;
      strokeStyle = prev.strokeStyle;
      globalAlpha = prev.globalAlpha;
      lineWidth = prev.lineWidth;
      imageSmoothingEnabled = prev.imageSmoothingEnabled;
      tx = prev.tx;
      ty = prev.ty;
      activeClip = prev.clip;
    }
  });

  const translateSpy = vi.fn((dx: number, dy: number) => {
    tx += dx;
    ty += dy;
    translateCalls.push({ x: dx, y: dy });
  });

  const clipSpy = vi.fn(() => {
    if (pendingRect !== null) {
      activeClip = {
        x: Math.round(pendingRect.x + tx),
        y: Math.round(pendingRect.y + ty),
        w: Math.round(pendingRect.w),
        h: Math.round(pendingRect.h),
      };
    }
  });

  const rawCtx = {
    canvas: { width, height },
    get fillStyle(): string {
      return fillStyle;
    },
    set fillStyle(val: string) {
      fillStyle = val;
    },
    get strokeStyle(): string {
      return strokeStyle;
    },
    set strokeStyle(val: string) {
      strokeStyle = val;
    },
    get globalAlpha(): number {
      return globalAlpha;
    },
    set globalAlpha(val: number) {
      globalAlpha = val;
    },
    get lineWidth(): number {
      return lineWidth;
    },
    set lineWidth(val: number) {
      lineWidth = val;
    },
    get imageSmoothingEnabled(): boolean {
      return imageSmoothingEnabled;
    },
    set imageSmoothingEnabled(val: boolean) {
      imageSmoothingEnabled = val;
    },
    font: '12px monospace',
    textAlign: 'left',
    fillRect: fillRectSpy,
    strokeRect: strokeRectSpy,
    clearRect: clearRectSpy,
    fillText: fillTextSpy,
    strokeText: vi.fn(),
    save: saveSpy,
    restore: restoreSpy,
    translate: translateSpy,
    scale: vi.fn(),
    rotate: vi.fn(),
    beginPath: vi.fn(() => {
      pendingRect = null;
    }),
    rect: vi.fn((x: number, y: number, w: number, h: number) => {
      pendingRect = { x, y, w, h };
    }),
    clip: clipSpy,
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    setLineDash: vi.fn(),
  };

  const readPixel = (x: number, y: number): [number, number, number, number] => {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return [0, 0, 0, 0];
    }
    const idx = (y * width + x) * 4;
    return [pixels[idx] ?? 0, pixels[idx + 1] ?? 0, pixels[idx + 2] ?? 0, pixels[idx + 3] ?? 0];
  };

  const regionStats = (rx: number, ry: number, rw: number, rh: number): RegionStats => {
    const x0 = Math.max(0, Math.round(rx));
    const y0 = Math.max(0, Math.round(ry));
    const x1 = Math.min(width, Math.round(rx + rw));
    const y1 = Math.min(height, Math.round(ry + rh));
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;
    let nonBlackPixels = 0;
    const unique = new Set<number>();

    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const idx = (y * width + x) * 4;
        const r = pixels[idx] ?? 0;
        const g = pixels[idx + 1] ?? 0;
        const b = pixels[idx + 2] ?? 0;
        sumR += r;
        sumG += g;
        sumB += b;
        count += 1;
        if (r > 0 || g > 0 || b > 0) {
          nonBlackPixels += 1;
        }
        unique.add((r << 16) | (g << 8) | b);
      }
    }

    const denom = Math.max(1, count);
    return {
      meanR: sumR / denom,
      meanG: sumG / denom,
      meanB: sumB / denom,
      nonBlackPixels,
      uniqueColors: unique.size,
    };
  };

  const regionHash = (rx: number, ry: number, rw: number, rh: number): string => {
    const x0 = Math.max(0, Math.round(rx));
    const y0 = Math.max(0, Math.round(ry));
    const x1 = Math.min(width, Math.round(rx + rw));
    const y1 = Math.min(height, Math.round(ry + rh));
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;

    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const idx = (y * width + x) * 4;
        const val =
          ((pixels[idx] ?? 0) << 24) |
          ((pixels[idx + 1] ?? 0) << 16) |
          ((pixels[idx + 2] ?? 0) << 8) |
          (pixels[idx + 3] ?? 0);
        h1 = Math.imul(h1 ^ val, 0x01000193) >>> 0;
        h2 = Math.imul(h2 ^ (val + x + y * 313), 0x85ebca6b) >>> 0;
      }
    }
    return `${h1.toString(16)}-${h2.toString(16)}`;
  };

  const countNonBlackPixels = (): number => {
    let nonBlack = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if ((pixels[i] ?? 0) > 0 || (pixels[i + 1] ?? 0) > 0 || (pixels[i + 2] ?? 0) > 0) {
        nonBlack += 1;
      }
    }
    return nonBlack;
  };

  return {
    ctx: rawCtx as unknown as CanvasRenderingContext2D,
    pixels,
    textCalls,
    translateCalls,
    spies: {
      fillRect: fillRectSpy,
      strokeRect: strokeRectSpy,
      clearRect: clearRectSpy,
      fillText: fillTextSpy,
      save: saveSpy,
      restore: restoreSpy,
      translate: translateSpy,
      clip: clipSpy,
    },
    readPixel,
    countNonBlackPixels,
    regionStats,
    regionHash,
  };
}

export function createBaseViewState(overrides?: Partial<RenderViewState>): RenderViewState {
  return {
    tick: 12,
    timeSec: 0.2,
    appMode: 'OVERWORLD',
    roomId: 'ROOM_NEON_SNOWDIN',
    shadesWord: 'YOLO',
    player: {
      x: 320,
      y: 240,
      z: 0,
      facing: 'down',
      moveState: 'WALK_IDLE',
      hp: 20,
      maxHp: 20,
      lv: 1,
      styleScore: 0,
      isSkating: false,
      maskCrack: 0,
      unmaskedOnPorch: false,
      invFlash: false,
    },
    camera: {
      x: 0,
      y: 0,
      shakeOffsetX: 0,
      shakeOffsetY: 0,
    },
    overworld: null,
    battle: null,
    glitch: {
      intensity: 0,
      censorFlashTicks: 0,
      sliceSeed: 1,
    },
    settings: {
      crt: false,
      shake: true,
      reducedMotion: false,
      spareColor: 'yellow',
    },
    particles: [],
    transition: {
      active: false,
      progress: 0,
      flashPhase: 0,
      kind: 'NONE',
    },
    ...overrides,
  };
}
