import type { RoomId } from '../types/game.js';
import type { RenderViewState } from '../types/render.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../engine/constants.js';
import { PALETTE, asSafeTick, px } from './PixelSprites.js';

export interface ZoneBorderTheme {
  readonly roomId: RoomId;
  readonly outerBg: string;
  readonly primary: string;
  readonly secondary: string;
  readonly trim: string;
  readonly motif:
    | 'JAZZ_CUP'
    | 'NEON_PINE'
    | 'ARCADE_TAPE'
    | 'BLUE_STRINGS'
    | 'SAVE_GOLD'
    | 'DOODLE_PAPER'
    | 'PORCH_CEDAR';
}

const ZONE_BORDERS: Readonly<Record<RoomId, ZoneBorderTheme>> = {
  ROOM_FRESH_CRIB: {
    roomId: 'ROOM_FRESH_CRIB',
    outerBg: '#0B0714',
    primary: PALETTE.cyan,
    secondary: PALETTE.magenta,
    trim: PALETTE.yellow,
    motif: 'JAZZ_CUP',
  },
  ROOM_NEON_SNOWDIN: {
    roomId: 'ROOM_NEON_SNOWDIN',
    outerBg: '#100C26',
    primary: PALETTE.cyan,
    secondary: PALETTE.magenta,
    trim: '#38BDF8',
    motif: 'NEON_PINE',
  },
  ROOM_CARPET_ALLEY: {
    roomId: 'ROOM_CARPET_ALLEY',
    outerBg: '#0D081C',
    primary: PALETTE.magenta,
    secondary: PALETTE.cyan,
    trim: PALETTE.yellow,
    motif: 'ARCADE_TAPE',
  },
  ROOM_ANTI_VOID: {
    roomId: 'ROOM_ANTI_VOID',
    outerBg: '#E2E8F0',
    primary: PALETTE.antiVoidBlue,
    secondary: PALETTE.crimson,
    trim: '#1E293B',
    motif: 'BLUE_STRINGS',
  },
  ROOM_SAVE_SCREEN: {
    roomId: 'ROOM_SAVE_SCREEN',
    outerBg: '#000000',
    primary: PALETTE.yellow,
    secondary: PALETTE.white,
    trim: '#4A3B12',
    motif: 'SAVE_GOLD',
  },
  ROOM_DOODLE_SPHERE: {
    roomId: 'ROOM_DOODLE_SPHERE',
    outerBg: '#1B1330',
    primary: PALETTE.gold,
    secondary: PALETTE.cyan,
    trim: PALETTE.magenta,
    motif: 'DOODLE_PAPER',
  },
  ROOM_DAD_PORCH: {
    roomId: 'ROOM_DAD_PORCH',
    outerBg: '#1F140D',
    primary: PALETTE.porchAmber,
    secondary: PALETTE.porchCedar,
    trim: PALETTE.porchGlow,
    motif: 'PORCH_CEDAR',
  },
};

export function getZoneBorderTheme(roomId: RoomId): ZoneBorderTheme {
  const raw: unknown = roomId;
  return typeof raw === 'string' && Object.hasOwn(ZONE_BORDERS, raw)
    ? ZONE_BORDERS[roomId]
    : ZONE_BORDERS.ROOM_FRESH_CRIB;
}

export function drawCanvasBorder(ctx: CanvasRenderingContext2D, viewState: RenderViewState): void {
  const theme = getZoneBorderTheme(viewState.roomId);
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  try {
    ctx.imageSmoothingEnabled = false;

    if (viewState.appMode === 'BATTLE') {
      // Subtle corner brackets so Battle Box HUD remains unobstructed.
      ctx.fillStyle = theme.primary;
      ctx.fillRect(6, 6, 14, 3);
      ctx.fillRect(6, 6, 3, 14);
      ctx.fillRect(LOGICAL_WIDTH - 20, 6, 14, 3);
      ctx.fillRect(LOGICAL_WIDTH - 9, 6, 3, 14);
      ctx.fillRect(6, LOGICAL_HEIGHT - 9, 14, 3);
      ctx.fillRect(6, LOGICAL_HEIGHT - 20, 3, 14);
      ctx.fillRect(LOGICAL_WIDTH - 20, LOGICAL_HEIGHT - 9, 14, 3);
      ctx.fillRect(LOGICAL_WIDTH - 9, LOGICAL_HEIGHT - 20, 3, 14);
      return;
    }

    // Perimeter trim frame
    ctx.strokeStyle = theme.primary;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, LOGICAL_WIDTH - 8, LOGICAL_HEIGHT - 8);
    ctx.strokeStyle = theme.secondary;
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, LOGICAL_WIDTH - 16, LOGICAL_HEIGHT - 16);

    // Corner motif accents
    const safeTick = asSafeTick(viewState.tick);
    const pulse = !viewState.settings.reducedMotion && safeTick % 32 < 16 ? 1 : 0;
    if (theme.motif === 'PORCH_CEDAR') {
      ctx.fillStyle = PALETTE.porchAmber;
      ctx.fillRect(10, 10, 10 + pulse, 10 + pulse);
      ctx.fillRect(LOGICAL_WIDTH - 20 - pulse, 10, 10 + pulse, 10 + pulse);
      ctx.fillStyle = PALETTE.porchGlow;
      ctx.fillRect(12, 12, 6, 6);
      ctx.fillRect(LOGICAL_WIDTH - 18, 12, 6, 6);
    } else if (theme.motif === 'SAVE_GOLD') {
      ctx.fillStyle = PALETTE.yellow;
      ctx.fillRect(14, 10, 4, 12);
      ctx.fillRect(10, 14, 12, 4);
      ctx.fillRect(LOGICAL_WIDTH - 18, 10, 4, 12);
      ctx.fillRect(LOGICAL_WIDTH - 22, 14, 12, 4);
    } else if (theme.motif === 'BLUE_STRINGS') {
      ctx.fillStyle = PALETTE.antiVoidBlue;
      ctx.fillRect(18, 0, 2, 26);
      ctx.fillRect(LOGICAL_WIDTH - 20, 0, 2, 26);
      ctx.fillStyle = PALETTE.crimson;
      ctx.fillRect(10, 10, 8, 8);
      ctx.fillRect(LOGICAL_WIDTH - 18, 10, 8, 8);
    } else {
      ctx.fillStyle = theme.trim;
      ctx.fillRect(10, 10, 8, 8);
      ctx.fillRect(LOGICAL_WIDTH - 18, 10, 8, 8);
      ctx.fillRect(10, LOGICAL_HEIGHT - 18, 8, 8);
      ctx.fillRect(LOGICAL_WIDTH - 18, LOGICAL_HEIGHT - 18, 8, 8);
    }
  } finally {
    ctx.restore();
  }
}

export function drawWidescreenBorder(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  roomId: RoomId,
  tick: number,
  reducedMotion: boolean,
): void {
  const theme = getZoneBorderTheme(roomId);
  const w = Math.max(1, px(width));
  const h = Math.max(1, px(height));

  ctx.imageSmoothingEnabled = false;
  ctx.save();
  try {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = theme.outerBg;
    ctx.fillRect(0, 0, w, h);

    // Side gutter panels flanking centered 4:3 stage
    const stageW = Math.min(w, Math.round((h * 4) / 3));
    const sideW = Math.floor((w - stageW) / 2);
    const safeTick = asSafeTick(tick);
    const drift = reducedMotion ? 0 : Math.floor(safeTick * 0.5) % 32;

    if (sideW >= 12) {
      for (const sideX of [0, w - sideW]) {
        ctx.fillStyle = theme.secondary;
        ctx.fillRect(sideX + Math.floor(sideW * 0.15), 24, 4, h - 48);

        for (let y = 24 + drift; y < h - 24; y += 36) {
          ctx.fillStyle = theme.primary;
          ctx.fillRect(
            sideX + Math.floor(sideW * 0.35),
            y,
            Math.max(6, Math.floor(sideW * 0.4)),
            6,
          );
          ctx.fillStyle = theme.trim;
          ctx.fillRect(sideX + Math.floor(sideW * 0.45), y + 12, 8, 8);
        }
      }
    }
  } finally {
    ctx.restore();
  }
}
