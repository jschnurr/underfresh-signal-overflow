import type { ParticleSnapshot } from '../types/render.js';
import {
  PALETTE,
  asSafeColor,
  asSafeString,
  asSafeTick,
  drawPixelText,
  px,
} from './PixelSprites.js';

export function renderParticles(
  ctx: CanvasRenderingContext2D,
  particles: readonly ParticleSnapshot[],
  cameraOffsetX: number,
  cameraOffsetY: number,
  tick: number,
  reducedMotion: boolean,
): void {
  const rawParticles: unknown = particles;
  if (!Array.isArray(rawParticles) || particles.length === 0) {
    return;
  }

  const safeTick = asSafeTick(tick);
  ctx.save();
  for (const p of particles) {
    const sx = px(p.x - cameraOffsetX);
    const sy = px(p.y - cameraOffsetY);
    const size = Math.max(2, px(p.size));
    const safeId = Number.isFinite(p.id) ? Math.round(p.id) : 0;
    const baseAlpha = Number.isFinite(p.alpha) ? Math.min(1, Math.max(0, p.alpha)) : 1;
    if (baseAlpha <= 0) {
      continue;
    }

    ctx.globalAlpha = baseAlpha;

    switch (p.kind) {
      case 'FRESH_POOF': {
        const radius = Math.max(10, size);
        ctx.fillStyle = asSafeColor(p.color, PALETTE.cyan);
        ctx.fillRect(
          sx - radius,
          sy - Math.floor(radius * 0.6),
          radius * 2,
          Math.floor(radius * 1.2),
        );
        ctx.fillStyle = PALETTE.magenta;
        ctx.fillRect(
          sx - Math.floor(radius * 0.7),
          sy - radius,
          Math.floor(radius * 1.4),
          radius * 2,
        );
        ctx.fillStyle = PALETTE.white;
        ctx.fillRect(
          sx - Math.floor(radius * 0.5),
          sy - Math.floor(radius * 0.4),
          radius,
          Math.floor(radius * 0.8),
        );
        const label = asSafeString(p.text, 'FRESH POOF');
        drawPixelText(ctx, label, sx, sy - 4, 1, PALETTE.bgNight, 'center', true);
        break;
      }
      case 'SKATE_SPARK': {
        ctx.fillStyle = asSafeColor(p.color, safeId % 2 === 0 ? PALETTE.cyan : PALETTE.yellow);
        ctx.fillRect(sx - 1, sy - 1, size + 2, 2);
        ctx.fillStyle = PALETTE.white;
        ctx.fillRect(sx, sy - 1, 2, 2);
        break;
      }
      case 'FIREFLY': {
        const pulse = !reducedMotion && (safeTick + safeId * 7) % 30 < 15 ? 1 : 0;
        ctx.fillStyle = 'rgba(255, 179, 71, 0.35)';
        ctx.fillRect(sx - size - pulse, sy - size - pulse, (size + pulse) * 2, (size + pulse) * 2);
        ctx.fillStyle = asSafeColor(p.color, PALETTE.porchAmber);
        ctx.fillRect(sx - 1, sy - 1, Math.max(2, size), Math.max(2, size));
        break;
      }
      case 'GLITCH_SNOW': {
        ctx.fillStyle = asSafeColor(p.color, PALETTE.white);
        ctx.fillRect(sx, sy, size, size);
        if (!reducedMotion && (safeId + safeTick) % 9 === 0) {
          ctx.fillStyle = PALETTE.cyan;
          ctx.fillRect(sx + 2, sy, Math.max(2, size - 1), 1);
        }
        break;
      }
      case 'CONFETTI': {
        ctx.fillStyle = asSafeColor(
          p.color,
          safeId % 3 === 0 ? PALETTE.magenta : safeId % 3 === 1 ? PALETTE.cyan : PALETTE.yellow,
        );
        ctx.fillRect(sx, sy, size + 2, Math.max(2, Math.floor(size * 0.6)));
        break;
      }
      case 'SOUL_SHARD': {
        ctx.fillStyle = asSafeColor(p.color, PALETTE.red);
        ctx.fillRect(sx - 2, sy - 2, size + 2, size);
        ctx.fillStyle = PALETTE.white;
        ctx.fillRect(sx - 1, sy - 1, 2, 2);
        break;
      }
    }
  }
  ctx.restore();
}
