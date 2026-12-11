import { describe, expect, it } from 'vitest';
import type { PlayerMoveState, RoomId } from '../../../src/types/game.js';
import type { OverworldRenderSnapshot, TileKind } from '../../../src/types/world.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, ROOM_IDS } from '../../../src/engine/constants.js';
import {
  Canvas2DRenderer,
  drawWidescreenBorder,
  getRoomPalette,
  getZoneBorderTheme,
} from '../../../src/render/index.js';
import { createBaseViewState, createMockCanvas2D } from './mockCanvas.js';

const ALL_TILE_KINDS: readonly TileKind[] = [
  'FLOOR',
  'WALL',
  'CARPET',
  'ICE',
  'RAIL',
  'HAZARD_CONE',
  'CURB_GAP',
  'PORCH_WOOD',
  'VOID_STATIC',
  'WATER_INK',
];

function createRoomSnapshot(roomId: RoomId): OverworldRenderSnapshot {
  const row: TileKind[] = [...ALL_TILE_KINDS, 'FLOOR', 'FLOOR', 'CARPET', 'WALL'];
  const tiles: TileKind[][] = [];
  for (let r = 0; r < 12; r += 1) {
    tiles.push(r === 0 ? new Array<TileKind>(row.length).fill('WALL') : [...row]);
  }

  return {
    roomId,
    theme:
      roomId === 'ROOM_FRESH_CRIB'
        ? 'CRIB'
        : roomId === 'ROOM_NEON_SNOWDIN'
          ? 'SNOWDIN'
          : roomId === 'ROOM_CARPET_ALLEY'
            ? 'ALLEY'
            : roomId === 'ROOM_ANTI_VOID'
              ? 'ANTI_VOID'
              : roomId === 'ROOM_SAVE_SCREEN'
                ? 'SAVE_SCREEN'
                : roomId === 'ROOM_DOODLE_SPHERE'
                  ? 'DOODLE_SPHERE'
                  : 'DAD_PORCH',
    widthPx: 640,
    heightPx: 480,
    tileSize: 32,
    tiles,
    rails: [
      { id: 'rail_1', start: { x: 64, y: 192 }, end: { x: 256, y: 192 }, axis: 'horizontal' },
    ],
    entities: [
      {
        id: 'save_star',
        kind: 'SAVE_STAR',
        label: 'Rad-Point',
        spriteKey: 'SAVE_STAR',
        x: 180,
        y: 160,
        w: 28,
        h: 28,
        facing: 'down',
        highlighted: true,
      },
      {
        id: 'peach_furby',
        kind: 'FURBY',
        label: 'Peach',
        spriteKey: 'PEACH',
        x: 240,
        y: 260,
        w: 24,
        h: 24,
        facing: 'down',
        highlighted: false,
      },
      {
        id: 'npc_pops',
        kind: 'NPC',
        label: 'Pops',
        spriteKey: 'DAD_POPS',
        x: 340,
        y: 220,
        w: 28,
        h: 36,
        facing: 'left',
        highlighted: false,
      },
    ],
    activePrompt: { label: '* Check', x: 180, y: 160 },
    stylePopup: { text: 'KICKFLIP +150', ticksRemaining: 20 },
  };
}

describe('WorldRenderer & Borders', () => {
  it('renders all 7 RoomIds and all 10 TileKinds with distinct zone color signatures', () => {
    const renderer = new Canvas2DRenderer();
    expect(ROOM_IDS).toHaveLength(7);

    const hashes = new Set<string>();
    const roomStats: Record<string, { r: number; g: number; b: number }> = {};

    for (const roomId of ROOM_IDS) {
      const palette = getRoomPalette(roomId);
      expect(palette.roomId).toBe(roomId);

      const canvas = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      const state = createBaseViewState({
        roomId,
        overworld: createRoomSnapshot(roomId),
      });
      renderer.renderFrame(canvas.ctx, state);

      const stats = canvas.regionStats(32, 32, LOGICAL_WIDTH - 64, LOGICAL_HEIGHT - 64);
      roomStats[roomId] = { r: stats.meanR, g: stats.meanG, b: stats.meanB };
      hashes.add(canvas.regionHash(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT));
    }

    expect(hashes.size).toBe(7);

    // Anti-Void has high-luminance white base RGB vs dark SAVE Screen void.
    const antiVoidStats = roomStats.ROOM_ANTI_VOID;
    const saveScreenStats = roomStats.ROOM_SAVE_SCREEN;
    expect(antiVoidStats).toBeDefined();
    expect(saveScreenStats).toBeDefined();
    if (antiVoidStats !== undefined && saveScreenStats !== undefined) {
      expect(antiVoidStats.r).toBeGreaterThan(150);
      expect(antiVoidStats.b).toBeGreaterThan(150);
      expect(saveScreenStats.r).toBeLessThan(80);
      expect(saveScreenStats.b).toBeLessThan(80);
    }

    // ROOM_DAD_PORCH warm amber signature has R > B, whereas ROOM_NEON_SNOWDIN leans cool B >= R.
    const porchFallback = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      porchFallback.ctx,
      createBaseViewState({ appMode: 'DAD_PORCH_HANGOUT', roomId: 'ROOM_DAD_PORCH' }),
    );
    const porchStats = porchFallback.regionStats(24, 24, LOGICAL_WIDTH - 48, LOGICAL_HEIGHT - 48);
    expect(porchStats.meanR).toBeGreaterThan(porchStats.meanB);

    const snowdinFallback = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      snowdinFallback.ctx,
      createBaseViewState({ appMode: 'OVERWORLD', roomId: 'ROOM_NEON_SNOWDIN' }),
    );
    const snowdinStats = snowdinFallback.regionStats(
      24,
      24,
      LOGICAL_WIDTH - 48,
      LOGICAL_HEIGHT - 48,
    );
    expect(snowdinStats.meanB).toBeGreaterThan(snowdinStats.meanR);
  });

  it('renders all Fresh overworld movement states, kickflip elevation, bonk label, unmasked porch mode, and Y-sorting', () => {
    const renderer = new Canvas2DRenderer();
    const moveStates: readonly PlayerMoveState[] = [
      'WALK_IDLE',
      'WALK_MOVE',
      'SKATE_CRUISE',
      'OLLIE_KICKFLIP',
      'RAIL_GRIND',
      'WIPEOUT_BONK',
    ];

    const hashes = new Set<string>();
    for (const moveState of moveStates) {
      const c = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      renderer.renderFrame(
        c.ctx,
        createBaseViewState({
          overworld: createRoomSnapshot('ROOM_CARPET_ALLEY'),
          player: {
            ...createBaseViewState().player,
            moveState,
            isSkating: moveState !== 'WALK_IDLE' && moveState !== 'WALK_MOVE',
            z: moveState === 'OLLIE_KICKFLIP' ? 14 : 0,
            invFlash: moveState === 'WIPEOUT_BONK',
          },
        }),
      );
      hashes.add(c.regionHash(280, 180, 80, 100));
    }
    expect(hashes.size).toBeGreaterThanOrEqual(4);

    // Unmasked on Porch shifts shades down on Fresh's overworld sprite.
    const unmasked = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      unmasked.ctx,
      createBaseViewState({
        appMode: 'DAD_PORCH_HANGOUT',
        roomId: 'ROOM_DAD_PORCH',
        player: { ...createBaseViewState().player, unmaskedOnPorch: true },
      }),
    );
    expect(unmasked.countNonBlackPixels()).toBeGreaterThan(500);
  });

  it('renders distinct widescreen 1280x720 side-borders across all 7 RoomIds', () => {
    const borderHashes = new Set<string>();
    for (const roomId of ROOM_IDS) {
      const theme = getZoneBorderTheme(roomId);
      expect(theme.roomId).toBe(roomId);

      const c = createMockCanvas2D(1280, 720);
      drawWidescreenBorder(c.ctx, 1280, 720, roomId, 16, false);
      expect(c.regionStats(0, 0, 120, 720).uniqueColors).toBeGreaterThanOrEqual(2);
      borderHashes.add(c.regionHash(0, 0, 140, 720));
    }
    expect(borderHashes.size).toBe(7);

    // Anti-Void widescreen border stays bright while Dad Porch border stays warm amber (R > B).
    const porchBorder = createMockCanvas2D(1280, 720);
    porchBorder.ctx.imageSmoothingEnabled = true;
    drawWidescreenBorder(porchBorder.ctx, 1280, 720, 'ROOM_DAD_PORCH', 0, true);
    expect(porchBorder.ctx.imageSmoothingEnabled).toBe(false);
    const pStats = porchBorder.regionStats(0, 0, 1280, 720);
    expect(pStats.meanR).toBeGreaterThan(pStats.meanB);
  });

  it('performs foreground-over-background pixel overwrite via Y-sorting when player and NPC overlap', () => {
    const renderer = new Canvas2DRenderer();
    const baseSnapshot = createRoomSnapshot('ROOM_CARPET_ALLEY');
    const overlappingSnap: OverworldRenderSnapshot = {
      ...baseSnapshot,
      activePrompt: null,
      stylePopup: null,
      entities: [
        {
          id: 'overlap_pops',
          kind: 'NPC',
          label: 'Pops',
          spriteKey: 'DAD_POPS',
          x: 320,
          y: 240,
          w: 28,
          h: 36,
          facing: 'down',
          highlighted: false,
        },
      ],
    };

    // Case 1: player.y (236, footY=252) < npc.y (240, footY=258) -> Pops renders in front (apron #F4EDE2).
    const behindCanvas = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      behindCanvas.ctx,
      createBaseViewState({
        tick: 0,
        roomId: 'ROOM_CARPET_ALLEY',
        overworld: overlappingSnap,
        player: {
          ...createBaseViewState().player,
          x: 320,
          y: 236,
          moveState: 'WALK_IDLE',
          isSkating: false,
        },
      }),
    );
    expect(behindCanvas.readPixel(320, 239)).toEqual([244, 237, 226, 255]);

    // Case 2: player.y (244, footY=260) > npc.y (240, footY=258) -> Fresh renders in front (torso #8A2BE2).
    const frontCanvas = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      frontCanvas.ctx,
      createBaseViewState({
        tick: 0,
        roomId: 'ROOM_CARPET_ALLEY',
        overworld: overlappingSnap,
        player: {
          ...createBaseViewState().player,
          x: 320,
          y: 244,
          moveState: 'WALK_IDLE',
          isSkating: false,
        },
      }),
    );
    expect(frontCanvas.readPixel(320, 239)).toEqual([138, 43, 226, 255]);
  });

  it('alternates cedar porch deck planks between #5A3921 and #6B4427 in DAD_PORCH_HANGOUT and handles runtime poison snapshots safely', () => {
    const renderer = new Canvas2DRenderer();
    const porch = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      porch.ctx,
      createBaseViewState({
        appMode: 'DAD_PORCH_HANGOUT',
        roomId: 'ROOM_DAD_PORCH',
        tick: 0,
      }),
    );

    // Plank 0 (py=200..213): Math.floor(200/16) = 12 (even) -> #5A3921 ([90, 57, 33, 255])
    // Plank 1 (py=216..229): Math.floor(216/16) = 13 (odd)  -> #6B4427 ([107, 68, 39, 255])
    // Plank 2 (py=232..245): Math.floor(232/16) = 14 (even) -> #5A3921 ([90, 57, 33, 255])
    expect(porch.readPixel(60, 205)).toEqual([90, 57, 33, 255]);
    expect(porch.readPixel(60, 221)).toEqual([107, 68, 39, 255]);
    expect(porch.readPixel(60, 237)).toEqual([90, 57, 33, 255]);

    const poisonedSnapshot: OverworldRenderSnapshot = {
      ...createRoomSnapshot('ROOM_CARPET_ALLEY'),
      roomId: null as unknown as RoomId,
      tileSize: Number.NaN as unknown as 32,
      entities: [
        {
          id: null as unknown as string,
          kind: 'NPC',
          label: null as unknown as string,
          spriteKey: null as unknown as string,
          x: 200,
          y: 200,
          w: 24,
          h: 24,
          facing: 'down',
          highlighted: false,
        },
      ],
      activePrompt: { label: null as unknown as string, x: 200, y: 200 },
      stylePopup: { text: null as unknown as string, ticksRemaining: 10 },
    };

    const poisonCanvas = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    expect(() =>
      renderer.renderFrame(
        poisonCanvas.ctx,
        createBaseViewState({
          appMode: 'OVERWORLD',
          roomId: null as unknown as RoomId,
          shadesWord: undefined as unknown as 'YOLO',
          tick: Number.NaN,
          overworld: poisonedSnapshot,
        }),
      ),
    ).not.toThrow();
    expect(poisonCanvas.countNonBlackPixels()).toBeGreaterThan(200);
  });
});
