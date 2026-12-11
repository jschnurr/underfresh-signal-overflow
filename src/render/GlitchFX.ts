import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../engine/constants.js';
import { asSafeTick, PALETTE, drawPixelText } from './PixelSprites.js';

function pseudoNoise(seed: number, index: number): number {
  const safeSeed = Number.isFinite(seed) ? seed : 0;
  const safeIndex = Number.isFinite(index) ? index : 0;
  const x = Math.sin((safeSeed + 1) * 12.9898 + safeIndex * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function applyPreSceneGlitch(
  ctx: CanvasRenderingContext2D,
  intensity: number,
  sliceSeed: number,
  tick: number,
  reducedMotion: boolean,
): void {
  if (reducedMotion || !Number.isFinite(intensity) || intensity <= 0.01) {
    return;
  }

  const safeTick = asSafeTick(tick);
  const clamped = Math.min(1, Math.max(0, intensity));
  const sliceCount = Math.max(1, Math.round(clamped * 5));
  for (let i = 0; i < sliceCount; i += 1) {
    const y = Math.floor(pseudoNoise(sliceSeed + safeTick, i) * LOGICAL_HEIGHT);
    const h = 3 + Math.floor(pseudoNoise(sliceSeed, i + 17) * 8);
    const w = 48 + Math.floor(pseudoNoise(safeTick, i + 31) * 140);
    const x = Math.floor(pseudoNoise(sliceSeed + i, safeTick) * (LOGICAL_WIDTH - w));
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 245, 212, 0.14)' : 'rgba(255, 60, 172, 0.14)';
    ctx.fillRect(x, y, w, h);
  }
}

export function applyPostSceneGlitch(
  ctx: CanvasRenderingContext2D,
  intensity: number,
  censorFlashTicks: number,
  sliceSeed: number,
  tick: number,
  reducedMotion: boolean,
): void {
  const safeTick = asSafeTick(tick);
  if (Number.isFinite(censorFlashTicks) && censorFlashTicks > 0) {
    drawCensorPulse(ctx, censorFlashTicks, sliceSeed, safeTick, reducedMotion);
  }

  if (reducedMotion || !Number.isFinite(intensity) || intensity <= 0.02) {
    return;
  }

  const clamped = Math.min(1, Math.max(0, intensity));
  const bars = Math.max(2, Math.round(clamped * 7));
  ctx.save();
  for (let i = 0; i < bars; i += 1) {
    const r = pseudoNoise(sliceSeed + Math.floor(safeTick / 2), i + 9);
    const y = Math.floor(r * LOGICAL_HEIGHT);
    const h = 2 + Math.floor(pseudoNoise(sliceSeed, i + 3) * 5);
    const shift = Math.round((pseudoNoise(safeTick, i + 44) - 0.5) * 18 * clamped);

    ctx.fillStyle = 'rgba(0, 245, 212, 0.18)';
    ctx.fillRect(Math.max(0, shift), y, LOGICAL_WIDTH - Math.abs(shift), h);
    ctx.fillStyle = 'rgba(255, 60, 172, 0.18)';
    ctx.fillRect(Math.max(0, -shift), y + 1, LOGICAL_WIDTH - Math.abs(shift), Math.max(1, h - 1));
  }
  ctx.restore();
}

export function drawCensorPulse(
  ctx: CanvasRenderingContext2D,
  censorFlashTicks: number,
  sliceSeed: number,
  tick: number,
  reducedMotion: boolean,
): void {
  if (!Number.isFinite(censorFlashTicks) || censorFlashTicks <= 0) {
    return;
  }

  const safeTick = asSafeTick(tick);
  ctx.save();
  if (reducedMotion) {
    // Calm non-strobing indicator badge under Reduced Motion.
    ctx.fillStyle = 'rgba(255, 230, 0, 0.25)';
    ctx.fillRect(240, 16, 160, 22);
    ctx.strokeStyle = PALETTE.yellow;
    ctx.lineWidth = 2;
    ctx.strokeRect(240, 16, 160, 22);
    drawPixelText(ctx, '[RAD CENSOR]', 320, 24, 1, PALETTE.yellow, 'center');
  } else {
    // Chromatic RGB slice bars across screen + bleep badge
    const barY = 48 + Math.floor(pseudoNoise(sliceSeed + safeTick, 5) * 320);
    ctx.fillStyle = 'rgba(0, 245, 212, 0.26)';
    ctx.fillRect(0, barY, LOGICAL_WIDTH, 10);
    ctx.fillStyle = 'rgba(255, 60, 172, 0.26)';
    ctx.fillRect(6, barY + 6, LOGICAL_WIDTH - 12, 8);
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(244, 14, 152, 22);
    ctx.strokeStyle = PALETTE.magenta;
    ctx.lineWidth = 2;
    ctx.strokeRect(244, 14, 152, 22);
    drawPixelText(ctx, '*BLEEP* RAD!', 320, 22, 1, PALETTE.cyan, 'center');
  }
  ctx.restore();
}

export function drawCrtScanlines(
  ctx: CanvasRenderingContext2D,
  crtEnabled: boolean,
  reducedMotion: boolean,
): void {
  if (!crtEnabled || reducedMotion) {
    return;
  }
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  for (let y = 2; y < LOGICAL_HEIGHT; y += 4) {
    ctx.fillRect(0, y, LOGICAL_WIDTH, 1);
  }
  ctx.restore();
}
