import type { RoomId } from '../types/game.js';
import type { RenderViewState } from '../types/render.js';
import type { OverworldRenderSnapshot, TileKind, WorldEntitySnapshot } from '../types/world.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../engine/constants.js';
import {
  PALETTE,
  asSafeString,
  asSafeTick,
  drawFreshOverworldSprite,
  drawNpcOverworldSprite,
  drawPixelText,
  px,
} from './PixelSprites.js';

export interface RoomPalette {
  readonly roomId: RoomId;
  readonly bg: string;
  readonly floor: string;
  readonly floorAlt: string;
  readonly wall: string;
  readonly wallTrim: string;
  readonly carpetBase: string;
  readonly accentA: string;
  readonly accentB: string;
  readonly accentC: string;
}

const ROOM_PALETTES: Readonly<Record<RoomId, RoomPalette>> = {
  ROOM_FRESH_CRIB: {
    roomId: 'ROOM_FRESH_CRIB',
    bg: '#0B0714',
    floor: '#100B24',
    floorAlt: '#171033',
    wall: '#231942',
    wallTrim: PALETTE.mint,
    carpetBase: '#180E36',
    accentA: PALETTE.cyan,
    accentB: PALETTE.magenta,
    accentC: PALETTE.yellow,
  },
  ROOM_NEON_SNOWDIN: {
    roomId: 'ROOM_NEON_SNOWDIN',
    bg: '#110D28',
    floor: '#161233',
    floorAlt: '#2C225A',
    wall: '#1F1746',
    wallTrim: PALETTE.cyan,
    carpetBase: '#21194A',
    accentA: PALETTE.cyan,
    accentB: PALETTE.magenta,
    accentC: '#38BDF8',
  },
  ROOM_CARPET_ALLEY: {
    roomId: 'ROOM_CARPET_ALLEY',
    bg: '#0D081C',
    floor: '#120C24',
    floorAlt: '#1B1235',
    wall: '#24143D',
    wallTrim: PALETTE.magenta,
    carpetBase: '#1A0F36',
    accentA: PALETTE.magenta,
    accentB: PALETTE.cyan,
    accentC: PALETTE.yellow,
  },
  ROOM_ANTI_VOID: {
    roomId: 'ROOM_ANTI_VOID',
    bg: '#FFFFFF',
    floor: '#F8FAFC',
    floorAlt: '#F1F5F9',
    wall: '#E2E8F0',
    wallTrim: PALETTE.antiVoidBlue,
    carpetBase: '#FFFFFF',
    accentA: PALETTE.antiVoidBlue,
    accentB: PALETTE.crimson,
    accentC: '#94A3B8',
  },
  ROOM_SAVE_SCREEN: {
    roomId: 'ROOM_SAVE_SCREEN',
    bg: '#000000',
    floor: '#000000',
    floorAlt: '#09090B',
    wall: '#120E04',
    wallTrim: PALETTE.yellow,
    carpetBase: '#050402',
    accentA: PALETTE.yellow,
    accentB: PALETTE.white,
    accentC: '#4A3B12',
  },
  ROOM_DOODLE_SPHERE: {
    roomId: 'ROOM_DOODLE_SPHERE',
    bg: '#1B1330',
    floor: '#261C42',
    floorAlt: '#332557',
    wall: '#3A2B18',
    wallTrim: PALETTE.gold,
    carpetBase: '#2B204A',
    accentA: PALETTE.gold,
    accentB: PALETTE.cyan,
    accentC: PALETTE.magenta,
  },
  ROOM_DAD_PORCH: {
    roomId: 'ROOM_DAD_PORCH',
    bg: '#1F140D',
    floor: '#3B2214',
    floorAlt: '#4A2C1A',
    wall: '#2E1A10',
    wallTrim: PALETTE.porchAmber,
    carpetBase: '#5A3921',
    accentA: PALETTE.porchAmber,
    accentB: PALETTE.porchGlow,
    accentC: PALETTE.porchCedar,
  },
};

export function getRoomPalette(roomId: RoomId): RoomPalette {
  const raw: unknown = roomId;
  return typeof raw === 'string' && Object.hasOwn(ROOM_PALETTES, raw)
    ? ROOM_PALETTES[roomId]
    : ROOM_PALETTES.ROOM_FRESH_CRIB;
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  kind: TileKind,
  sx: number,
  sy: number,
  size: number,
  palette: RoomPalette,
  tx: number,
  ty: number,
  tick: number,
  reducedMotion: boolean,
): void {
  switch (kind) {
    case 'FLOOR': {
      ctx.fillStyle = (tx + ty) % 2 === 0 ? palette.floor : palette.floorAlt;
      ctx.fillRect(sx, sy, size, size);
      if (palette.roomId === 'ROOM_NEON_SNOWDIN' && (tx * 7 + ty * 3) % 5 === 0) {
        ctx.fillStyle = '#382B73';
        ctx.fillRect(sx + 6, sy + 12, 8, 3);
        ctx.fillRect(sx + 18, sy + 22, 6, 2);
      }
      break;
    }
    case 'WALL': {
      ctx.fillStyle = palette.wall;
      ctx.fillRect(sx, sy, size, size);
      ctx.fillStyle = palette.wallTrim;
      ctx.fillRect(sx, sy + size - 4, size, 3);
      break;
    }
    case 'CARPET': {
      // Iconic 90s arcade/cinema carpet triangles & squiggles
      ctx.fillStyle = palette.carpetBase;
      ctx.fillRect(sx, sy, size, size);
      ctx.fillStyle = palette.accentA;
      ctx.fillRect(sx + 4, sy + 6, 6, 4);
      ctx.fillStyle = palette.accentB;
      ctx.fillRect(sx + 18, sy + 14, 7, 4);
      ctx.fillStyle = palette.accentC;
      ctx.fillRect(sx + 10, sy + 23, 5, 4);
      break;
    }
    case 'ICE': {
      ctx.fillStyle = '#1E3A5F';
      ctx.fillRect(sx, sy, size, size);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(sx + 3, sy + 3, size - 6, size - 6);
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(sx + 6, sy + 6, 10, 3);
      ctx.fillRect(sx + 16, sy + 18, 8, 3);
      break;
    }
    case 'RAIL': {
      ctx.fillStyle = palette.floor;
      ctx.fillRect(sx, sy, size, size);
      ctx.fillStyle = palette.accentA;
      ctx.fillRect(sx, sy + 13, size, 6);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(sx, sy + 15, size, 2);
      break;
    }
    case 'HAZARD_CONE': {
      ctx.fillStyle = palette.floor;
      ctx.fillRect(sx, sy, size, size);
      ctx.fillStyle = PALETTE.orange;
      ctx.fillRect(sx + 11, sy + 8, 10, 14);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(sx + 12, sy + 13, 8, 4);
      ctx.fillStyle = PALETTE.yellow;
      ctx.fillRect(sx + 7, sy + 22, 18, 5);
      break;
    }
    case 'CURB_GAP': {
      ctx.fillStyle = '#2D2842';
      ctx.fillRect(sx, sy, size, size);
      ctx.fillStyle = PALETTE.yellow;
      ctx.fillRect(sx + 2, sy + 2, 12, 5);
      ctx.fillRect(sx + 18, sy + 2, 12, 5);
      ctx.fillStyle = '#111111';
      ctx.fillRect(sx + 14, sy + 2, 4, 5);
      ctx.fillRect(sx, sy + 10, size, 18);
      break;
    }
    case 'PORCH_WOOD': {
      // Warm cedar deck planks (#5A3921 / #7C4E2C) with nail seams
      ctx.fillStyle = ty % 2 === 0 ? '#5A3921' : '#6B4427';
      ctx.fillRect(sx, sy, size, size);
      ctx.fillStyle = '#7C4E2C';
      ctx.fillRect(sx, sy + 2, size, 6);
      ctx.fillRect(sx, sy + 18, size, 6);
      ctx.fillStyle = '#3B2214';
      ctx.fillRect(sx, sy + 15, size, 2);
      ctx.fillRect(sx, sy + 30, size, 2);
      ctx.fillRect(sx + (tx % 2 === 0 ? 8 : 22), sy, 1, size);
      break;
    }
    case 'VOID_STATIC': {
      const safeTick = asSafeTick(tick);
      ctx.fillStyle = PALETTE.antiVoidWhite;
      ctx.fillRect(sx, sy, size, size);
      const jitter = reducedMotion ? 0 : (safeTick + tx * 3 + ty * 5) % 6;
      ctx.fillStyle = PALETTE.antiVoidBlue;
      ctx.fillRect(sx + 4 + jitter, sy + 6, 16, 2);
      ctx.fillStyle = PALETTE.crimson;
      ctx.fillRect(sx + 8 - jitter, sy + 20, 12, 2);
      break;
    }
    case 'WATER_INK': {
      const safeTick = asSafeTick(tick);
      ctx.fillStyle = '#141126';
      ctx.fillRect(sx, sy, size, size);
      const shimmer = reducedMotion ? 0 : (safeTick >> 3) % 4;
      ctx.fillStyle = (tx + ty) % 2 === 0 ? PALETTE.cyan : PALETTE.magenta;
      ctx.fillRect(sx + 4 + shimmer, sy + 8, 18, 6);
      ctx.fillStyle = PALETTE.yellow;
      ctx.fillRect(sx + 10 - shimmer, sy + 20, 14, 4);
      break;
    }
  }
}

function drawRoomAmbientDetails(
  ctx: CanvasRenderingContext2D,
  roomId: RoomId,
  camX: number,
  camY: number,
  tick: number,
  reducedMotion: boolean,
): void {
  if (roomId === 'ROOM_ANTI_VOID') {
    // Dangling blue strings + floating Undernovela CRT windows + tiny Sans puppets
    for (let i = 0; i < 6; i += 1) {
      const sx = 64 + i * 104 - Math.round(camX * 0.25);
      ctx.fillStyle = PALETTE.antiVoidBlue;
      ctx.fillRect(sx, 0, 2, 54 + (i % 3) * 18);
      if (i % 2 === 1) {
        // Tiny hanging Sans puppet
        ctx.fillStyle = PALETTE.white;
        ctx.fillRect(sx - 5, 52 + (i % 3) * 18, 12, 10);
        ctx.fillStyle = PALETTE.cyan;
        ctx.fillRect(sx - 6, 62 + (i % 3) * 18, 14, 10);
      }
    }
    // Floating Undernovela CRT frame
    const tvX = 480 - Math.round(camX * 0.2);
    const tvY = 26;
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(tvX, tvY, 64, 40);
    ctx.fillStyle = PALETTE.crimson;
    ctx.fillRect(tvX + 4, tvY + 4, 56, 30);
    drawPixelText(ctx, 'NOVELA', tvX + 32, tvY + 15, 1, PALETTE.white, 'center', true);
    return;
  }

  if (roomId === 'ROOM_SAVE_SCREEN') {
    // Ambient drifting white glitch snow & golden star glow
    const count = 16;
    const safeTick = asSafeTick(tick);
    for (let i = 0; i < count; i += 1) {
      const drift = reducedMotion ? 0 : safeTick;
      const sx = (i * 47 + drift) % LOGICAL_WIDTH;
      const sy = (i * 31 + Math.floor(drift * 0.5)) % LOGICAL_HEIGHT;
      ctx.fillStyle = i % 4 === 0 ? PALETTE.antiVoidSlate : PALETTE.white;
      ctx.fillRect(sx, sy, 3, 3);
    }
    return;
  }

  if (roomId === 'ROOM_DOODLE_SPHERE') {
    // Floating AU paper doorways in background dusk
    const doors = [
      { x: 90, y: 24, c: PALETTE.gold },
      { x: 280, y: 18, c: PALETTE.cyan },
      { x: 490, y: 28, c: PALETTE.magenta },
    ] as const;
    for (const d of doors) {
      const dx = d.x - Math.round(camX * 0.2);
      ctx.fillStyle = d.c;
      ctx.fillRect(dx, d.y, 26, 38);
      ctx.fillStyle = '#FFFBEB';
      ctx.fillRect(dx + 4, d.y + 4, 18, 30);
    }
    return;
  }

  if (roomId === 'ROOM_NEON_SNOWDIN') {
    // Neon pine silhouettes along horizon
    for (let i = 0; i < 7; i += 1) {
      const tx = 40 + i * 92 - Math.round(camX * 0.2);
      ctx.fillStyle = '#150F33';
      ctx.fillRect(tx - 10, 14, 20, 22);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(tx - 12, 34, 24, 2);
    }
    return;
  }

  if (roomId === 'ROOM_DAD_PORCH') {
    drawPorchSanctuaryProps(ctx, 320 - camX * 0.1, 80 - camY * 0.1, tick, reducedMotion);
  }
}

function drawPorchSanctuaryProps(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  tick: number,
  reducedMotion: boolean,
): void {
  const lx = px(anchorX);
  const ly = px(anchorY);
  const safeTick = asSafeTick(tick);
  const lanternPulse = !reducedMotion && safeTick % 36 < 18 ? 6 : 0;

  // Stepped warm amber lantern halo (#FFB347 -> #FFBE76) — high R, low B!
  ctx.fillStyle = 'rgba(255, 179, 71, 0.18)';
  ctx.fillRect(lx - 130 - lanternPulse, ly - 50, 260 + lanternPulse * 2, 190);
  ctx.fillStyle = 'rgba(255, 190, 118, 0.22)';
  ctx.fillRect(lx - 72, ly - 24, 144, 118);
  // Hanging porch lantern fixture
  ctx.fillStyle = '#3B2214';
  ctx.fillRect(lx - 2, 0, 4, ly - 8);
  ctx.fillStyle = PALETTE.porchCedar;
  ctx.fillRect(lx - 12, ly - 8, 24, 26);
  ctx.fillStyle = PALETTE.porchAmber;
  ctx.fillRect(lx - 8, ly - 2, 16, 16);
  ctx.fillStyle = PALETTE.porchCream;
  ctx.fillRect(lx - 4, ly + 2, 8, 8);

  // Charcoal grill w/ pulsing warm embers
  const gx = 92;
  const gy = 178;
  ctx.fillStyle = '#292524';
  ctx.fillRect(gx, gy, 44, 26);
  ctx.fillRect(gx + 6, gy + 26, 6, 22);
  ctx.fillRect(gx + 32, gy + 26, 6, 22);
  ctx.fillStyle = '#FF6B35';
  ctx.fillRect(gx + 6, gy + 4, 32, 6);
  ctx.fillStyle = !reducedMotion && safeTick % 20 < 10 ? PALETTE.porchAmber : PALETTE.porchGlow;
  ctx.fillRect(gx + 10, gy + 5, 8, 4);
  ctx.fillRect(gx + 24, gy + 5, 10, 4);

  // 2 Sage & Cream Folding Lawn Chairs
  for (const cx of [196, 392]) {
    ctx.fillStyle = PALETTE.porchCedar;
    ctx.fillRect(cx, 186, 42, 6);
    ctx.fillStyle = PALETTE.porchSage;
    ctx.fillRect(cx + 4, 162, 34, 24);
    ctx.fillStyle = PALETTE.porchCream;
    ctx.fillRect(cx + 6, 168, 30, 6);
    ctx.fillStyle = '#78716C';
    ctx.fillRect(cx + 4, 192, 4, 22);
    ctx.fillRect(cx + 34, 192, 4, 22);
  }

  // FRESH'S GEAR milk crate (helmet + pads icon + GEAR label)
  const crateX = 492;
  const crateY = 186;
  ctx.fillStyle = '#A47148';
  ctx.fillRect(crateX, crateY, 48, 34);
  ctx.fillStyle = '#7C4E2C';
  ctx.fillRect(crateX + 4, crateY + 4, 40, 26);
  ctx.fillStyle = PALETTE.porchAmber;
  ctx.fillRect(crateX + 10, crateY + 8, 12, 8);
  ctx.fillStyle = PALETTE.porchCream;
  ctx.fillRect(crateX + 26, crateY + 8, 10, 8);
  drawPixelText(ctx, 'GEAR', crateX + 24, crateY + 21, 1, PALETTE.porchCream, 'center', true);

  // Ambient drifting amber fireflies
  for (let i = 0; i < 8; i += 1) {
    const phase = reducedMotion ? 0 : safeTick * 0.04 + i * 1.1;
    const fx = px(70 + i * 72 + Math.cos(phase) * 12);
    const fy = px(90 + ((i * 37) % 160) + Math.sin(phase) * 8);
    ctx.fillStyle = 'rgba(255, 179, 71, 0.4)';
    ctx.fillRect(fx - 2, fy - 2, 6, 6);
    ctx.fillStyle = PALETTE.porchAmber;
    ctx.fillRect(fx, fy, 2, 2);
  }
}

function renderFallbackOverworld(ctx: CanvasRenderingContext2D, viewState: RenderViewState): void {
  const palette = getRoomPalette(viewState.roomId);
  const tileSize = 32;
  const cols = Math.ceil(LOGICAL_WIDTH / tileSize);
  const rows = Math.ceil(LOGICAL_HEIGHT / tileSize);
  const fallbackTile: TileKind =
    viewState.roomId === 'ROOM_DAD_PORCH'
      ? 'PORCH_WOOD'
      : viewState.roomId === 'ROOM_CARPET_ALLEY' || viewState.roomId === 'ROOM_FRESH_CRIB'
        ? 'CARPET'
        : 'FLOOR';

  for (let ty = 0; ty < rows; ty += 1) {
    for (let tx = 0; tx < cols; tx += 1) {
      const kind: TileKind = ty === 0 || ty === rows - 1 ? 'WALL' : fallbackTile;
      drawTile(
        ctx,
        kind,
        tx * tileSize,
        ty * tileSize,
        tileSize,
        palette,
        tx,
        ty,
        viewState.tick,
        viewState.settings.reducedMotion,
      );
    }
  }

  drawRoomAmbientDetails(
    ctx,
    viewState.roomId,
    0,
    0,
    viewState.tick,
    viewState.settings.reducedMotion,
  );

  drawFreshOverworldSprite(
    ctx,
    viewState.player.x,
    viewState.player.y,
    {
      z: viewState.player.z,
      facing: viewState.player.facing,
      moveState: viewState.player.moveState,
      isSkating: viewState.player.isSkating,
      maskCrack: viewState.player.maskCrack,
      unmaskedOnPorch: viewState.player.unmaskedOnPorch,
      invFlash: viewState.player.invFlash,
      shadesWord: viewState.shadesWord,
    },
    viewState.tick,
    viewState.settings.reducedMotion,
  );
}

function renderSnapshotOverworld(
  ctx: CanvasRenderingContext2D,
  viewState: RenderViewState,
  ow: OverworldRenderSnapshot,
): void {
  const palette = getRoomPalette(ow.roomId);
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const camX = px(viewState.camera.x);
  const camY = px(viewState.camera.y);
  const rawTileSize: unknown = ow.tileSize;
  const tileSize =
    typeof rawTileSize === 'number' && Number.isFinite(rawTileSize)
      ? Math.max(16, Math.round(rawTileSize))
      : 32;

  const startCol = Math.max(0, Math.floor(camX / tileSize) - 1);
  const endCol = Math.ceil((camX + LOGICAL_WIDTH) / tileSize) + 1;
  const startRow = Math.max(0, Math.floor(camY / tileSize) - 1);
  const endRow = Math.ceil((camY + LOGICAL_HEIGHT) / tileSize) + 1;

  const rawTiles: unknown = ow.tiles;
  const tiles = Array.isArray(rawTiles) ? ow.tiles : [];
  for (let ty = startRow; ty <= endRow; ty += 1) {
    const row = tiles[ty];
    const rawRow: unknown = row;
    if (!Array.isArray(rawRow) || row === undefined) {
      continue;
    }
    for (let tx = startCol; tx <= endCol; tx += 1) {
      const tile = row[tx];
      if (tile === undefined) {
        continue;
      }
      drawTile(
        ctx,
        tile,
        tx * tileSize - camX,
        ty * tileSize - camY,
        tileSize,
        palette,
        tx,
        ty,
        viewState.tick,
        viewState.settings.reducedMotion,
      );
    }
  }

  // Grind rail overlays
  const rawRails: unknown = ow.rails;
  const rails = Array.isArray(rawRails) ? ow.rails : [];
  for (const rail of rails) {
    const x1 = px(Math.min(rail.start.x, rail.end.x) - camX);
    const y1 = px(Math.min(rail.start.y, rail.end.y) - camY);
    const rw = Math.max(6, Math.abs(px(rail.end.x - rail.start.x)));
    const rh = Math.max(6, Math.abs(px(rail.end.y - rail.start.y)));
    ctx.fillStyle = palette.accentA;
    ctx.fillRect(x1, y1, rw, rh);
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(x1 + 1, y1 + 1, Math.max(2, rw - 2), Math.max(2, rh - 2));
  }

  drawRoomAmbientDetails(
    ctx,
    ow.roomId,
    camX,
    camY,
    viewState.tick,
    viewState.settings.reducedMotion,
  );

  // Y-sorted entities + player
  interface RenderableActor {
    readonly footY: number;
    readonly sortKey: string;
    readonly draw: () => void;
  }

  const actors: RenderableActor[] = [];
  const rawEntities: unknown = ow.entities;
  const entities = Array.isArray(rawEntities) ? ow.entities : [];
  for (const entity of entities) {
    const entityY = Number.isFinite(entity.y) ? entity.y : 0;
    const entityH = Number.isFinite(entity.h) ? entity.h : 0;
    actors.push({
      footY: entityY + entityH * 0.5,
      sortKey: asSafeString(entity.id),
      draw: () => {
        drawNpcOverworldSprite(
          ctx,
          entity,
          entity.x - camX,
          entity.y - camY,
          viewState.tick,
          viewState.settings.reducedMotion,
        );
      },
    });
  }

  actors.push({
    footY: (Number.isFinite(viewState.player.y) ? viewState.player.y : 0) + 16,
    sortKey: '__player__',
    draw: () => {
      drawFreshOverworldSprite(
        ctx,
        viewState.player.x - camX,
        viewState.player.y - camY,
        {
          z: viewState.player.z,
          facing: viewState.player.facing,
          moveState: viewState.player.moveState,
          isSkating: viewState.player.isSkating,
          maskCrack: viewState.player.maskCrack,
          unmaskedOnPorch: viewState.player.unmaskedOnPorch,
          invFlash: viewState.player.invFlash,
          shadesWord: viewState.shadesWord,
        },
        viewState.tick,
        viewState.settings.reducedMotion,
      );
    },
  });

  actors.sort((a, b) =>
    a.footY !== b.footY ? a.footY - b.footY : a.sortKey.localeCompare(b.sortKey),
  );
  for (const actor of actors) {
    actor.draw();
  }

  // Context prompt pill (* Check / * Furby / * Boombox / * Save)
  const rawPrompt: unknown = ow.activePrompt;
  if (typeof rawPrompt === 'object' && rawPrompt !== null && ow.activePrompt !== null) {
    const promptLabel = asSafeString(ow.activePrompt.label);
    const promptX = px(ow.activePrompt.x - camX);
    const promptY = px(ow.activePrompt.y - camY - 28);
    const boxW = Math.max(68, promptLabel.length * 6 + 16);
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(promptX - Math.floor(boxW / 2), promptY, boxW, 18);
    ctx.strokeStyle = palette.accentA;
    ctx.lineWidth = 2;
    ctx.strokeRect(promptX - Math.floor(boxW / 2), promptY, boxW, 18);
    drawPixelText(ctx, promptLabel, promptX, promptY + 5, 1, PALETTE.white, 'center');
  }

  // Skate / PaRappa style popup banner
  const rawPopup: unknown = ow.stylePopup;
  if (
    typeof rawPopup === 'object' &&
    rawPopup !== null &&
    ow.stylePopup !== null &&
    ow.stylePopup.ticksRemaining > 0
  ) {
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(210, 20, 220, 24);
    ctx.strokeStyle = PALETTE.yellow;
    ctx.lineWidth = 2;
    ctx.strokeRect(210, 20, 220, 24);
    drawPixelText(ctx, asSafeString(ow.stylePopup.text), 320, 28, 1, PALETTE.yellow, 'center');
  }
}

export function renderOverworld(ctx: CanvasRenderingContext2D, viewState: RenderViewState): void {
  const palette = getRoomPalette(viewState.roomId);
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  if (viewState.overworld === null) {
    renderFallbackOverworld(ctx, viewState);
    return;
  }

  renderSnapshotOverworld(ctx, viewState, viewState.overworld);
}

export function renderDadPorchHangout(
  ctx: CanvasRenderingContext2D,
  viewState: RenderViewState,
): void {
  // Dedicated warm amber #FFB347 twilight sanctuary stage — zero harsh neon!
  ctx.fillStyle = PALETTE.porchBg;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Warm dusk gradient horizon bands
  ctx.fillStyle = '#2B1B11';
  ctx.fillRect(0, 36, LOGICAL_WIDTH, 110);
  ctx.fillStyle = '#3B2415';
  ctx.fillRect(0, 120, LOGICAL_WIDTH, 96);

  // Cedar porch deck planks across upper-mid stage
  for (let py = 200; py < 300; py += 16) {
    ctx.fillStyle = Math.floor(py / 16) % 2 === 0 ? '#5A3921' : '#6B4427';
    ctx.fillRect(24, py, LOGICAL_WIDTH - 48, 14);
    ctx.fillStyle = '#3B2214';
    ctx.fillRect(24, py + 14, LOGICAL_WIDTH - 48, 2);
  }

  // Porch wooden railings & eaves
  ctx.fillStyle = '#4A2C1A';
  ctx.fillRect(24, 16, LOGICAL_WIDTH - 48, 20);
  ctx.fillRect(24, 36, 16, 260);
  ctx.fillRect(LOGICAL_WIDTH - 40, 36, 16, 260);

  drawPorchSanctuaryProps(ctx, 320, 74, viewState.tick, viewState.settings.reducedMotion);

  // Pops & Fresh sitting side-by-side on the porch
  const popsEntity: WorldEntitySnapshot = {
    id: 'pops_hangout',
    kind: 'NPC',
    label: 'Pops',
    spriteKey: 'DAD_POPS',
    x: 245,
    y: 224,
    w: 28,
    h: 36,
    facing: 'right',
    highlighted: false,
  };
  drawNpcOverworldSprite(
    ctx,
    popsEntity,
    245,
    224,
    viewState.tick,
    viewState.settings.reducedMotion,
  );

  drawFreshOverworldSprite(
    ctx,
    375,
    224,
    {
      z: 0,
      facing: 'left',
      moveState: 'WALK_IDLE',
      isSkating: false,
      maskCrack: 0,
      unmaskedOnPorch: viewState.player.unmaskedOnPorch,
      invFlash: false,
      shadesWord: viewState.shadesWord,
    },
    viewState.tick,
    viewState.settings.reducedMotion,
  );

  // Subtle amber header badge + dim lower box region for M5 Hangout Menu
  drawPixelText(ctx, 'CH. 04 // 89.4 FM PORCHLIGHT', 320, 22, 1, PALETTE.porchAmber, 'center');
  ctx.fillStyle = 'rgba(20, 12, 7, 0.72)';
  ctx.fillRect(28, 304, LOGICAL_WIDTH - 56, 162);
  ctx.strokeStyle = PALETTE.porchAmber;
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 304, LOGICAL_WIDTH - 56, 162);
}
