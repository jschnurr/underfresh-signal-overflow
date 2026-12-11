import type { Rect, RoomId, Vec2 } from '../types/game.js';
import type { RoomDefinition, TileKind } from '../types/world.js';
import { ALLEY_CONE_INTERACT_RADIUS_PX, TILE_SIZE } from './constants.js';

function createTileGrid(widthTiles: number, heightTiles: number, fill: TileKind): TileKind[][] {
  const rows: TileKind[][] = [];
  for (let r = 0; r < heightTiles; r += 1) {
    const row: TileKind[] = [];
    for (let c = 0; c < widthTiles; c += 1) {
      row.push(fill);
    }
    rows.push(row);
  }
  return rows;
}

function paintRect(
  grid: TileKind[][],
  colStart: number,
  rowStart: number,
  colEndInclusive: number,
  rowEndInclusive: number,
  tile: TileKind,
): void {
  for (let r = rowStart; r <= rowEndInclusive; r += 1) {
    const row = grid[r];
    if (row === undefined) {
      continue;
    }
    for (let c = colStart; c <= colEndInclusive; c += 1) {
      if (c >= 0 && c < row.length) {
        row[c] = tile;
      }
    }
  }
}

function addBorder(
  grid: TileKind[][],
  widthTiles: number,
  heightTiles: number,
  tile: TileKind,
  thickness = 1,
): void {
  paintRect(grid, 0, 0, widthTiles - 1, thickness - 1, tile);
  paintRect(grid, 0, heightTiles - thickness, widthTiles - 1, heightTiles - 1, tile);
  paintRect(grid, 0, 0, thickness - 1, heightTiles - 1, tile);
  paintRect(grid, widthTiles - thickness, 0, widthTiles - 1, heightTiles - 1, tile);
}

function freezeGrid(grid: TileKind[][]): readonly (readonly TileKind[])[] {
  return grid.map((row) => Object.freeze([...row]));
}

function pointInRect(pos: Vec2, rect: Rect): boolean {
  return pos.x >= rect.x && pos.x <= rect.x + rect.w && pos.y >= rect.y && pos.y <= rect.y + rect.h;
}

export const ALLEY_DEAD_END_CONE_ZONE: Rect = {
  x: 576,
  y: 416,
  w: 224,
  h: 128,
};

export const SNOWDIN_DEAD_END_CONE_POS: Vec2 = { x: 1008, y: 400 };
export const ALLEY_DEAD_END_CONE_POS: Vec2 = { x: 784, y: 464 };

export const PARAPPA_PAD_RECT: Rect = {
  x: 448,
  y: 384,
  w: 96,
  h: 32,
};

export const ALLEY_CURB_GAP_WARP_ID = 'warp_alley_curb_to_porch';

function buildFreshCribTiles(): readonly (readonly TileKind[])[] {
  const grid = createTileGrid(20, 15, 'FLOOR');
  addBorder(grid, 20, 15, 'WALL', 1);
  paintRect(grid, 4, 4, 15, 10, 'CARPET');
  // South exit doorway to Neon Snowdin
  paintRect(grid, 9, 14, 10, 14, 'FLOOR');
  return freezeGrid(grid);
}

function buildNeonSnowdinTiles(): readonly (readonly TileKind[])[] {
  const grid = createTileGrid(34, 18, 'FLOOR');
  addBorder(grid, 34, 18, 'WALL', 1);
  // North-West doorway from Fresh's Crib
  paintRect(grid, 4, 0, 5, 0, 'FLOOR');
  // East archway to Carpet Alley
  paintRect(grid, 33, 7, 33, 9, 'FLOOR');
  // Central ICE skate plaza (leaves (320, 240) open)
  paintRect(grid, 6, 7, 29, 10, 'ICE');
  // Neon grind rail row
  paintRect(grid, 19, 6, 26, 6, 'RAIL');
  // Jump-clearable hazard cones along middle ice lane (y = 256..320; y=240 remains clear)
  paintRect(grid, 16, 8, 16, 9, 'HAZARD_CONE');
  // Decorative Dead-End Cone on Snowdin SE relay flank
  paintRect(grid, 32, 12, 32, 12, 'HAZARD_CONE');
  return freezeGrid(grid);
}

function buildCarpetAlleyTiles(): readonly (readonly TileKind[])[] {
  const grid = createTileGrid(32, 20, 'CARPET');
  addBorder(grid, 32, 20, 'WALL', 1);
  // West doorway from Neon Snowdin & East doorway to Anti-Void
  paintRect(grid, 0, 7, 0, 9, 'FLOOR');
  paintRect(grid, 31, 7, 31, 9, 'FLOOR');
  // Side floor walkways
  paintRect(grid, 1, 1, 30, 3, 'FLOOR');
  paintRect(grid, 18, 13, 25, 15, 'FLOOR');
  // Neon skate rail (row 5, cols 11..21)
  paintRect(grid, 11, 5, 21, 5, 'RAIL');
  // Solid wall sealing southern edge except the hidden SE Curb Gap alcove (cols 20..23)
  paintRect(grid, 0, 16, 19, 19, 'WALL');
  paintRect(grid, 24, 16, 31, 19, 'WALL');
  paintRect(grid, 20, 19, 23, 19, 'WALL');
  // Barrier row 16 across cols 20..23: alternating HAZARD_CONE & CURB_GAP (clearable only mid-kickflip)
  paintRect(grid, 20, 16, 20, 16, 'HAZARD_CONE');
  paintRect(grid, 21, 16, 22, 16, 'CURB_GAP');
  paintRect(grid, 23, 16, 23, 16, 'HAZARD_CONE');
  // Hidden boardwalk pad behind the curb gap (rows 17..18, cols 20..23)
  paintRect(grid, 20, 17, 23, 18, 'FLOOR');
  return freezeGrid(grid);
}

function buildAntiVoidTiles(): readonly (readonly TileKind[])[] {
  const grid = createTileGrid(28, 18, 'FLOOR');
  addBorder(grid, 28, 18, 'VOID_STATIC', 2);
  // West doorway from Carpet Alley & East doorway to SAVE Screen
  paintRect(grid, 0, 7, 1, 9, 'FLOOR');
  paintRect(grid, 26, 7, 27, 9, 'FLOOR');
  // Blue glitch-string grind rail
  paintRect(grid, 8, 13, 17, 13, 'RAIL');
  return freezeGrid(grid);
}

function buildSaveScreenTiles(): readonly (readonly TileKind[])[] {
  const grid = createTileGrid(20, 15, 'FLOOR');
  addBorder(grid, 20, 15, 'VOID_STATIC', 2);
  // West doorway from Anti-Void & East doorway to Doodle Sphere
  paintRect(grid, 0, 6, 1, 8, 'FLOOR');
  paintRect(grid, 18, 6, 19, 8, 'FLOOR');
  return freezeGrid(grid);
}

function buildDoodleSphereTiles(): readonly (readonly TileKind[])[] {
  const grid = createTileGrid(28, 18, 'FLOOR');
  addBorder(grid, 28, 18, 'VOID_STATIC', 2);
  // West doorway from SAVE Screen
  paintRect(grid, 0, 7, 1, 9, 'FLOOR');
  // Paint puddle beside PJ's corner (dry floor remains clear around PJ)
  paintRect(grid, 19, 13, 21, 15, 'WATER_INK');
  return freezeGrid(grid);
}

function buildDadPorchTiles(): readonly (readonly TileKind[])[] {
  const grid = createTileGrid(22, 16, 'PORCH_WOOD');
  addBorder(grid, 22, 16, 'WALL', 2);
  // Keep inner walkable porch deck (cols 2..19, rows 2..13) as PORCH_WOOD inside the 2-tile railing border
  paintRect(grid, 2, 2, 19, 13, 'PORCH_WOOD');
  // Bottom-left boardwalk exit steps back to Carpet Alley
  paintRect(grid, 2, 14, 4, 15, 'FLOOR');
  // Small concrete mini-ramp off the porch corner
  paintRect(grid, 16, 12, 18, 12, 'FLOOR');
  return freezeGrid(grid);
}

export const ROOM_FRESH_CRIB: RoomDefinition = {
  id: 'ROOM_FRESH_CRIB',
  name: "Fresh's Crib",
  subtitle: 'Radical 90s Hideout',
  theme: 'CRIB',
  defaultTapeId: 'TAPE_01_RADICAL_CHILL',
  widthTiles: 20,
  heightTiles: 15,
  tileSize: TILE_SIZE,
  defaultSpawn: { x: 320, y: 240 },
  tiles: buildFreshCribTiles(),
  warps: [
    {
      id: 'warp_crib_to_snowdin',
      rect: { x: 288, y: 452, w: 64, h: 28 },
      targetRoom: 'ROOM_NEON_SNOWDIN',
      targetSpawn: { x: 160, y: 112 },
      targetFacing: 'down',
      transitionKind: 'POOF',
    },
  ],
  rails: [],
  interactables: [
    {
      id: 'crib_calendar',
      kind: 'COLLECTIBLE',
      label: 'Check April Calendar',
      pos: { x: 80, y: 48 },
      bounds: { x: 64, y: 32, w: 32, h: 32 },
      spriteKey: 'prop_april_calendar',
      dialogueId: 'dlg_crib_calendar',
      speaker: 'FRESH',
      collectibleId: 'COLLECT_APRIL_CALENDAR',
    },
    {
      id: 'crib_cassette_shelf',
      kind: 'COLLECTIBLE',
      label: 'Check Cassette Vol. 3',
      pos: { x: 192, y: 50 },
      bounds: { x: 160, y: 32, w: 64, h: 36 },
      spriteKey: 'prop_cassette_shelf',
      dialogueId: 'dlg_crib_cassette_vol3',
      speaker: 'NARRATOR',
      collectibleId: 'COLLECT_CASSETTE_VOL3_NOTE',
    },
    {
      id: 'crib_furby_shrine',
      kind: 'COLLECTIBLE',
      label: 'Check Furby Shrine',
      pos: { x: 416, y: 50 },
      bounds: { x: 384, y: 32, w: 64, h: 36 },
      spriteKey: 'prop_furby_shrine',
      dialogueId: 'dlg_crib_furby_shrine',
      speaker: 'PEACH',
      collectibleId: 'COLLECT_FURBY_SHRINE',
    },
    {
      id: 'crib_peach_furby',
      kind: 'FURBY',
      label: 'Pet Peach the Furby',
      pos: { x: 496, y: 80 },
      bounds: { x: 480, y: 64, w: 32, h: 32 },
      spriteKey: 'npc_peach_furby',
      dialogueId: 'dlg_crib_peach',
      speaker: 'PEACH',
    },
    {
      id: 'crib_pinkie_board',
      kind: 'COLLECTIBLE',
      label: 'Check Skateboard Deck',
      pos: { x: 82, y: 162 },
      bounds: { x: 64, y: 144, w: 36, h: 36 },
      spriteKey: 'prop_pinkie_board',
      dialogueId: 'dlg_crib_pinkie_decal',
      speaker: 'FRESH',
      collectibleId: 'COLLECT_PINKIE_DECAL',
    },
    {
      id: 'crib_smooch_log',
      kind: 'COLLECTIBLE',
      label: 'Check Smooch Log',
      pos: { x: 548, y: 176 },
      bounds: { x: 528, y: 160, w: 40, h: 32 },
      spriteKey: 'prop_smooch_log',
      dialogueId: 'dlg_crib_smooch_log',
      speaker: 'GENO',
      collectibleId: 'COLLECT_SMOOCH_LOG',
    },
    {
      id: 'crib_boombox_desk',
      kind: 'BOOMBOX',
      label: 'Tune Boombox',
      pos: { x: 148, y: 336 },
      bounds: { x: 128, y: 320, w: 40, h: 32 },
      spriteKey: 'prop_boombox_desk',
      dialogueId: 'dlg_crib_boombox',
      speaker: 'FRESH',
    },
    {
      id: 'crib_fanny_pack',
      kind: 'FANNY_PACK',
      label: 'Open Fanny Pack',
      pos: { x: 224, y: 336 },
      bounds: { x: 208, y: 320, w: 32, h: 32 },
      spriteKey: 'prop_fanny_pack',
      dialogueId: 'dlg_fanny_pack',
      speaker: 'NARRATOR',
    },
    {
      id: 'crib_save_star',
      kind: 'SAVE_STAR',
      label: 'SAVE (Rad-Point)',
      pos: { x: 464, y: 336 },
      bounds: { x: 448, y: 320, w: 32, h: 32 },
      spriteKey: 'prop_save_star',
      dialogueId: 'dlg_save_crib',
      speaker: 'NARRATOR',
    },
  ],
};

export const ROOM_NEON_SNOWDIN: RoomDefinition = {
  id: 'ROOM_NEON_SNOWDIN',
  name: 'Neon Snowdin Plaza',
  subtitle: 'Radical Chill Promenade',
  theme: 'SNOWDIN',
  defaultTapeId: 'TAPE_01_RADICAL_CHILL',
  widthTiles: 34,
  heightTiles: 18,
  tileSize: TILE_SIZE,
  defaultSpawn: { x: 160, y: 112 },
  tiles: buildNeonSnowdinTiles(),
  warps: [
    {
      id: 'warp_snowdin_to_crib',
      rect: { x: 128, y: 0, w: 64, h: 24 },
      targetRoom: 'ROOM_FRESH_CRIB',
      targetSpawn: { x: 320, y: 400 },
      targetFacing: 'up',
      transitionKind: 'POOF',
    },
    {
      id: 'warp_snowdin_to_alley',
      rect: { x: 1064, y: 224, w: 24, h: 96 },
      targetRoom: 'ROOM_CARPET_ALLEY',
      targetSpawn: { x: 80, y: 272 },
      targetFacing: 'right',
      transitionKind: 'POOF',
    },
  ],
  rails: [
    {
      id: 'rail_snowdin_plaza',
      start: { x: 608, y: 208 },
      end: { x: 864, y: 208 },
      axis: 'horizontal',
    },
  ],
  interactables: [
    {
      id: 'snowdin_save_star',
      kind: 'SAVE_STAR',
      label: 'SAVE (Rad-Point)',
      pos: { x: 240, y: 160 },
      bounds: { x: 224, y: 144, w: 32, h: 32 },
      spriteKey: 'prop_save_star',
      dialogueId: 'dlg_save_snowdin',
      speaker: 'NARRATOR',
    },
    {
      id: 'snowdin_papyrus',
      kind: 'NPC',
      label: 'Talk to Papyrus',
      pos: { x: 370, y: 164 },
      bounds: { x: 352, y: 144, w: 36, h: 40 },
      spriteKey: 'npc_papyrus',
      dialogueId: 'dlg_snowdin_papyrus',
      speaker: 'PAPYRUS',
    },
    {
      id: 'snowdin_ducktales_tape',
      kind: 'COLLECTIBLE',
      label: 'Check DuckTales Tape',
      pos: { x: 448, y: 160 },
      bounds: { x: 432, y: 144, w: 32, h: 32 },
      spriteKey: 'prop_ducktales_tape',
      dialogueId: 'dlg_snowdin_ducktales',
      speaker: 'FRESH',
      collectibleId: 'COLLECT_DUCKTALES_TAPE',
    },
    {
      id: 'snowdin_alphys_monitor',
      kind: 'CHECK',
      label: 'Check Arcade CRT',
      pos: { x: 772, y: 130 },
      bounds: { x: 752, y: 112, w: 40, h: 36 },
      spriteKey: 'prop_alphys_crt',
      dialogueId: 'dlg_snowdin_alphys_crt',
      speaker: 'ALPHYS',
    },
    {
      id: 'snowdin_fanny_pack',
      kind: 'FANNY_PACK',
      label: 'Open Fanny Pack',
      pos: { x: 112, y: 416 },
      bounds: { x: 96, y: 400, w: 32, h: 32 },
      spriteKey: 'prop_fanny_pack',
      dialogueId: 'dlg_fanny_pack',
      speaker: 'NARRATOR',
    },
    {
      id: 'snowdin_grillby',
      kind: 'NPC',
      label: 'Talk to Grillby',
      pos: { x: 208, y: 408 },
      bounds: { x: 176, y: 384, w: 64, h: 48 },
      spriteKey: 'npc_grillby',
      dialogueId: 'dlg_snowdin_grillby',
      speaker: 'GRILLBY',
    },
    {
      id: 'snowdin_captain_planet',
      kind: 'COLLECTIBLE',
      label: 'Check Captain Planet VHS',
      pos: { x: 304, y: 432 },
      bounds: { x: 288, y: 416, w: 32, h: 32 },
      spriteKey: 'prop_captain_planet_vhs',
      dialogueId: 'dlg_snowdin_captain_planet',
      speaker: 'FRESH',
      collectibleId: 'COLLECT_CAPTAIN_PLANET_VHS',
    },
    {
      id: 'snowdin_parappa_pad',
      kind: 'CHECK',
      label: 'PaRappa Rhythm Pad',
      pos: { x: 496, y: 400 },
      bounds: { ...PARAPPA_PAD_RECT },
      spriteKey: 'prop_parappa_pad',
      dialogueId: 'dlg_snowdin_parappa',
      speaker: 'FRESH',
    },
    {
      id: 'snowdin_undyne',
      kind: 'NPC',
      label: 'Talk to Undyne',
      pos: { x: 626, y: 406 },
      bounds: { x: 608, y: 384, w: 36, h: 44 },
      spriteKey: 'npc_undyne',
      dialogueId: 'dlg_snowdin_undyne',
      speaker: 'UNDYNE',
    },
    {
      id: 'snowdin_moldsmal_encounter',
      kind: 'NPC',
      label: '90s Skater Moldsmal',
      pos: { x: 914, y: 274 },
      bounds: { x: 896, y: 256, w: 36, h: 36 },
      spriteKey: 'enemy_moldsmal',
      dialogueId: 'dlg_moldsmal_post',
      speaker: 'NARRATOR',
      enemyId: 'ENEMY_SKATER_MOLDSMAL',
    },
    {
      id: 'snowdin_beacon',
      kind: 'CASSETTE_BEACON',
      label: 'Cassette Beacon',
      pos: { x: 960, y: 144 },
      bounds: { x: 944, y: 128, w: 32, h: 32 },
      spriteKey: 'prop_cassette_beacon',
      dialogueId: 'dlg_cassette_beacon',
      speaker: 'NARRATOR',
    },
    {
      id: 'snowdin_alley_sign',
      kind: 'CHECK',
      label: 'Read East Signpost',
      pos: { x: 992, y: 336 },
      bounds: { x: 976, y: 320, w: 32, h: 32 },
      spriteKey: 'prop_signpost',
      dialogueId: 'dlg_snowdin_alley_sign',
      speaker: 'NARRATOR',
    },
    {
      id: 'snowdin_dead_channel_post',
      kind: 'BOOMBOX',
      label: 'Dead-End Cone Radio',
      pos: { ...SNOWDIN_DEAD_END_CONE_POS },
      bounds: { x: 992, y: 384, w: 32, h: 32 },
      spriteKey: 'prop_radio_post',
      dialogueId: 'dlg_snowdin_dead_channel_post',
      speaker: 'NARRATOR',
    },
  ],
};

export const ROOM_CARPET_ALLEY: RoomDefinition = {
  id: 'ROOM_CARPET_ALLEY',
  name: '90s Cinema-Carpet Alley',
  subtitle: 'Arcade Rails & Dead Channel Cone',
  theme: 'ALLEY',
  defaultTapeId: 'TAPE_02_SKATE_OR_BE_SK8D',
  widthTiles: 32,
  heightTiles: 20,
  tileSize: TILE_SIZE,
  defaultSpawn: { x: 80, y: 272 },
  tiles: buildCarpetAlleyTiles(),
  warps: [
    {
      id: 'warp_alley_to_snowdin',
      rect: { x: 0, y: 224, w: 24, h: 96 },
      targetRoom: 'ROOM_NEON_SNOWDIN',
      targetSpawn: { x: 1004, y: 272 },
      targetFacing: 'left',
      transitionKind: 'POOF',
    },
    {
      id: 'warp_alley_to_antivoid',
      rect: { x: 1000, y: 224, w: 24, h: 96 },
      targetRoom: 'ROOM_ANTI_VOID',
      targetSpawn: { x: 80, y: 256 },
      targetFacing: 'right',
      transitionKind: 'FADE',
    },
    {
      id: ALLEY_CURB_GAP_WARP_ID,
      rect: { x: 640, y: 548, w: 128, h: 48 },
      targetRoom: 'ROOM_DAD_PORCH',
      targetSpawn: { x: 112, y: 384 },
      targetFacing: 'right',
      transitionKind: 'AMBER',
    },
  ],
  rails: [
    {
      id: 'rail_alley_neon',
      start: { x: 352, y: 176 },
      end: { x: 672, y: 176 },
      axis: 'horizontal',
    },
  ],
  interactables: [
    {
      id: 'alley_cloudy_shades_crate',
      kind: 'CHECK',
      label: 'Check Cloudy Shades Case',
      pos: { x: 128, y: 128 },
      bounds: { x: 112, y: 112, w: 32, h: 32 },
      spriteKey: 'prop_shades_case',
      dialogueId: 'dlg_alley_cloudy_shades',
      speaker: 'NARRATOR',
    },
    {
      id: 'alley_alphys',
      kind: 'NPC',
      label: 'Talk to Alphys',
      pos: { x: 194, y: 134 },
      bounds: { x: 176, y: 112, w: 36, h: 44 },
      spriteKey: 'npc_alphys',
      dialogueId: 'dlg_alley_alphys',
      speaker: 'ALPHYS',
      tapeId: 'TAPE_04_FURBY_FUNK',
    },
    {
      id: 'alley_sailor_moon',
      kind: 'COLLECTIBLE',
      label: 'Check Sailor Moon VHS',
      pos: { x: 256, y: 128 },
      bounds: { x: 240, y: 112, w: 32, h: 32 },
      spriteKey: 'prop_sailor_moon_vhs',
      dialogueId: 'dlg_alley_sailor_moon',
      speaker: 'ALPHYS',
      collectibleId: 'COLLECT_SAILOR_MOON_VHS',
    },
    {
      id: 'alley_neon_spray_crate',
      kind: 'CHECK',
      label: 'Check Spray Can Crate',
      pos: { x: 304, y: 128 },
      bounds: { x: 288, y: 112, w: 32, h: 32 },
      spriteKey: 'prop_spray_crate',
      dialogueId: 'dlg_alley_neon_spray',
      speaker: 'FRESH',
    },
    {
      id: 'alley_furby_swarm',
      kind: 'NPC',
      label: 'Hyper-Furby Swarm',
      pos: { x: 450, y: 274 },
      bounds: { x: 432, y: 256, w: 36, h: 36 },
      spriteKey: 'enemy_hyper_furby',
      dialogueId: 'dlg_alley_furby_post',
      speaker: 'FURBY',
      enemyId: 'ENEMY_HYPER_FURBY',
      tapeId: 'TAPE_04_FURBY_FUNK',
    },
    {
      id: 'alley_boombox_deck_pickup',
      kind: 'CHECK',
      label: 'Check Boombox Deck',
      pos: { x: 704, y: 144 },
      bounds: { x: 688, y: 128, w: 32, h: 32 },
      spriteKey: 'prop_boombox_deck',
      dialogueId: 'dlg_alley_boombox_deck',
      speaker: 'FRESH',
    },
    {
      id: 'alley_dj_blook',
      kind: 'NPC',
      label: 'DJ Napstablook',
      pos: { x: 816, y: 258 },
      bounds: { x: 792, y: 236, w: 48, h: 44 },
      spriteKey: 'npc_dj_blook',
      dialogueId: 'dlg_alley_blook_post',
      speaker: 'DJ_BLOOK',
      enemyId: 'ENEMY_DJ_BLOOK',
    },
    {
      id: 'alley_save_star',
      kind: 'SAVE_STAR',
      label: 'SAVE (Rad-Point)',
      pos: { x: 928, y: 192 },
      bounds: { x: 912, y: 176, w: 32, h: 32 },
      spriteKey: 'prop_save_star',
      dialogueId: 'dlg_save_alley',
      speaker: 'NARRATOR',
    },
    {
      id: 'alley_beacon',
      kind: 'CASSETTE_BEACON',
      label: 'Cassette Beacon',
      pos: { x: 928, y: 352 },
      bounds: { x: 912, y: 336, w: 32, h: 32 },
      spriteKey: 'prop_cassette_beacon',
      dialogueId: 'dlg_cassette_beacon',
      speaker: 'NARRATOR',
    },
    {
      id: 'alley_dumpster',
      kind: 'CHECK',
      label: 'Check Arcade Dumpster',
      pos: { x: 548, y: 466 },
      bounds: { x: 528, y: 448, w: 40, h: 36 },
      spriteKey: 'prop_dumpster',
      dialogueId: 'dlg_alley_dumpster',
      speaker: 'FRESH',
    },
    {
      id: 'alley_concrete_poster',
      kind: 'CHECK',
      label: 'Read Concrete Poster',
      pos: { x: 608, y: 444 },
      bounds: { x: 592, y: 428, w: 32, h: 32 },
      spriteKey: 'prop_concrete_poster',
      dialogueId: 'dlg_alley_concrete_poster',
      speaker: 'NARRATOR',
    },
    {
      id: 'alley_dead_channel_post',
      kind: 'BOOMBOX',
      label: 'Tune Dead-End Cone Radio',
      pos: { ...ALLEY_DEAD_END_CONE_POS },
      bounds: { x: 768, y: 448, w: 32, h: 32 },
      spriteKey: 'prop_radio_post',
      dialogueId: 'dlg_alley_radio_post',
      speaker: 'NARRATOR',
    },
  ],
};

export const ROOM_ANTI_VOID: RoomDefinition = {
  id: 'ROOM_ANTI_VOID',
  name: 'The Anti-Void',
  subtitle: 'Blank Signal // Error Territory',
  theme: 'ANTI_VOID',
  defaultTapeId: 'TAPE_03_STATIC_ERROR',
  widthTiles: 28,
  heightTiles: 18,
  tileSize: TILE_SIZE,
  defaultSpawn: { x: 80, y: 256 },
  tiles: buildAntiVoidTiles(),
  warps: [
    {
      id: 'warp_antivoid_to_alley',
      rect: { x: 0, y: 224, w: 24, h: 96 },
      targetRoom: 'ROOM_CARPET_ALLEY',
      targetSpawn: { x: 944, y: 272 },
      targetFacing: 'left',
      transitionKind: 'POOF',
    },
    {
      id: 'warp_antivoid_to_save',
      rect: { x: 872, y: 224, w: 24, h: 96 },
      targetRoom: 'ROOM_SAVE_SCREEN',
      targetSpawn: { x: 80, y: 240 },
      targetFacing: 'right',
      transitionKind: 'FADE',
    },
  ],
  rails: [
    {
      id: 'rail_antivoid_thread',
      start: { x: 256, y: 416 },
      end: { x: 576, y: 416 },
      axis: 'horizontal',
    },
  ],
  interactables: [
    {
      id: 'antivoid_undernovela_crts',
      kind: 'CHECK',
      label: 'Check Undernovela CRTs',
      pos: { x: 208, y: 130 },
      bounds: { x: 176, y: 112, w: 64, h: 36 },
      spriteKey: 'prop_undernovela_crts',
      dialogueId: 'dlg_antivoid_undernovela',
      speaker: 'ERROR',
    },
    {
      id: 'antivoid_puppets',
      kind: 'CHECK',
      label: 'Check Crocheted Puppets',
      pos: { x: 352, y: 130 },
      bounds: { x: 320, y: 112, w: 64, h: 36 },
      spriteKey: 'prop_error_puppets',
      dialogueId: 'dlg_antivoid_puppets',
      speaker: 'NARRATOR',
    },
    {
      id: 'antivoid_deleted_ch04_file',
      kind: 'CHECK',
      label: 'Check Static Shard',
      pos: { x: 546, y: 146 },
      bounds: { x: 528, y: 128, w: 36, h: 36 },
      spriteKey: 'prop_deleted_file',
      dialogueId: 'dlg_antivoid_deleted_ch04',
      speaker: 'NARRATOR',
      tapeId: 'TAPE_03_STATIC_ERROR',
    },
    {
      id: 'antivoid_cpau_postcard',
      kind: 'COLLECTIBLE',
      label: 'Check CPAU Postcard',
      pos: { x: 240, y: 352 },
      bounds: { x: 224, y: 336, w: 32, h: 32 },
      spriteKey: 'prop_cpau_postcard',
      dialogueId: 'dlg_antivoid_cpau_postcard',
      speaker: 'BLUEBERRY',
      collectibleId: 'COLLECT_CPAU_POSTCARD',
    },
    {
      id: 'antivoid_mommacq_photo',
      kind: 'COLLECTIBLE',
      label: 'Check 1995 Mall Receipt',
      pos: { x: 416, y: 352 },
      bounds: { x: 400, y: 336, w: 32, h: 32 },
      spriteKey: 'prop_mommacq_photo',
      dialogueId: 'dlg_antivoid_mommacq_photo',
      speaker: 'ERROR',
      collectibleId: 'COLLECT_MOMMACQ_PHOTO',
    },
    {
      id: 'antivoid_error_sans',
      kind: 'NPC',
      label: 'Error!Sans',
      pos: { x: 640, y: 274 },
      bounds: { x: 620, y: 252, w: 40, h: 44 },
      spriteKey: 'npc_error_sans',
      dialogueId: 'dlg_error_post',
      speaker: 'ERROR',
      enemyId: 'ENEMY_ERROR_SANS',
      tapeId: 'TAPE_03_STATIC_ERROR',
    },
    {
      id: 'antivoid_save_star',
      kind: 'SAVE_STAR',
      label: 'SAVE (Rad-Point)',
      pos: { x: 768, y: 352 },
      bounds: { x: 752, y: 336, w: 32, h: 32 },
      spriteKey: 'prop_save_star',
      dialogueId: 'dlg_save_antivoid',
      speaker: 'NARRATOR',
    },
    {
      id: 'antivoid_beacon',
      kind: 'CASSETTE_BEACON',
      label: 'Cassette Beacon',
      pos: { x: 768, y: 160 },
      bounds: { x: 752, y: 144, w: 32, h: 32 },
      spriteKey: 'prop_cassette_beacon',
      dialogueId: 'dlg_cassette_beacon',
      speaker: 'NARRATOR',
    },
  ],
};

export const ROOM_SAVE_SCREEN: RoomDefinition = {
  id: 'ROOM_SAVE_SCREEN',
  name: 'The SAVE Screen',
  subtitle: 'Aftertale Echo',
  theme: 'SAVE_SCREEN',
  defaultTapeId: 'TAPE_01_RADICAL_CHILL',
  widthTiles: 20,
  heightTiles: 15,
  tileSize: TILE_SIZE,
  defaultSpawn: { x: 80, y: 240 },
  tiles: buildSaveScreenTiles(),
  warps: [
    {
      id: 'warp_save_to_antivoid',
      rect: { x: 0, y: 192, w: 24, h: 96 },
      targetRoom: 'ROOM_ANTI_VOID',
      targetSpawn: { x: 812, y: 272 },
      targetFacing: 'left',
      transitionKind: 'FADE',
    },
    {
      id: 'warp_save_to_doodle',
      rect: { x: 616, y: 192, w: 24, h: 96 },
      targetRoom: 'ROOM_DOODLE_SPHERE',
      targetSpawn: { x: 80, y: 272 },
      targetFacing: 'right',
      transitionKind: 'POOF',
    },
  ],
  rails: [],
  interactables: [
    {
      id: 'savescreen_save_star',
      kind: 'SAVE_STAR',
      label: 'SAVE (Aftertale Star)',
      pos: { x: 256, y: 160 },
      bounds: { x: 240, y: 144, w: 32, h: 32 },
      spriteKey: 'prop_save_star',
      dialogueId: 'dlg_save_aftertale',
      speaker: 'NARRATOR',
    },
    {
      id: 'savescreen_geno',
      kind: 'NPC',
      label: 'Talk to Geno',
      pos: { x: 386, y: 166 },
      bounds: { x: 368, y: 144, w: 36, h: 44 },
      spriteKey: 'npc_geno',
      dialogueId: 'dlg_savescreen_geno',
      speaker: 'GENO',
    },
    {
      id: 'savescreen_red_scarf',
      kind: 'CHECK',
      label: 'Check Red Scarf',
      pos: { x: 448, y: 160 },
      bounds: { x: 432, y: 144, w: 32, h: 32 },
      spriteKey: 'prop_red_scarf',
      dialogueId: 'dlg_savescreen_red_scarf',
      speaker: 'GENO',
    },
    {
      id: 'savescreen_fanny_pack',
      kind: 'FANNY_PACK',
      label: 'Open Fanny Pack',
      pos: { x: 256, y: 336 },
      bounds: { x: 240, y: 320, w: 32, h: 32 },
      spriteKey: 'prop_fanny_pack',
      dialogueId: 'dlg_fanny_pack',
      speaker: 'NARRATOR',
    },
    {
      id: 'savescreen_beacon',
      kind: 'CASSETTE_BEACON',
      label: 'Cassette Beacon',
      pos: { x: 496, y: 336 },
      bounds: { x: 480, y: 320, w: 32, h: 32 },
      spriteKey: 'prop_cassette_beacon',
      dialogueId: 'dlg_cassette_beacon',
      speaker: 'NARRATOR',
    },
  ],
};

export const ROOM_DOODLE_SPHERE: RoomDefinition = {
  id: 'ROOM_DOODLE_SPHERE',
  name: 'The Doodle Sphere',
  subtitle: 'Glitch Horizon',
  theme: 'DOODLE_SPHERE',
  defaultTapeId: 'TAPE_06_MEGALORADICAL',
  widthTiles: 28,
  heightTiles: 18,
  tileSize: TILE_SIZE,
  defaultSpawn: { x: 80, y: 272 },
  tiles: buildDoodleSphereTiles(),
  warps: [
    {
      id: 'warp_doodle_to_save',
      rect: { x: 0, y: 224, w: 24, h: 96 },
      targetRoom: 'ROOM_SAVE_SCREEN',
      targetSpawn: { x: 560, y: 240 },
      targetFacing: 'left',
      transitionKind: 'POOF',
    },
  ],
  rails: [],
  interactables: [
    {
      id: 'doodle_save_star',
      kind: 'SAVE_STAR',
      label: 'SAVE (Rad-Point)',
      pos: { x: 160, y: 192 },
      bounds: { x: 144, y: 176, w: 32, h: 32 },
      spriteKey: 'prop_save_star',
      dialogueId: 'dlg_save_doodle',
      speaker: 'NARRATOR',
    },
    {
      id: 'doodle_ink_sans',
      kind: 'NPC',
      label: 'Talk to Ink!Sans',
      pos: { x: 416, y: 182 },
      bounds: { x: 398, y: 160, w: 36, h: 44 },
      spriteKey: 'npc_ink_sans',
      dialogueId: 'dlg_doodle_ink',
      speaker: 'INK',
    },
    {
      id: 'doodle_vial_rack',
      kind: 'CHECK',
      label: 'Check Paint Vials',
      pos: { x: 480, y: 160 },
      bounds: { x: 464, y: 144, w: 32, h: 32 },
      spriteKey: 'prop_paint_vials',
      dialogueId: 'dlg_doodle_vials',
      speaker: 'INK',
    },
    {
      id: 'doodle_pj_npc',
      kind: 'NPC',
      label: 'Knuckle-Bump PJ',
      pos: { x: 560, y: 452 },
      bounds: { x: 544, y: 432, w: 32, h: 40 },
      spriteKey: 'npc_pj',
      dialogueId: 'dlg_doodle_pj',
      speaker: 'PJ',
    },
    {
      id: 'doodle_pj_sketch',
      kind: 'COLLECTIBLE',
      label: "Check PJ's Sketch",
      pos: { x: 576, y: 400 },
      bounds: { x: 560, y: 384, w: 32, h: 32 },
      spriteKey: 'prop_pj_sketch',
      dialogueId: 'dlg_doodle_pj_sketch',
      speaker: 'PJ',
      collectibleId: 'COLLECT_PJ_SKETCH',
    },
    {
      id: 'doodle_climax_mirror',
      kind: 'NPC',
      label: 'Face Inner Mirror',
      pos: { x: 704, y: 272 },
      bounds: { x: 680, y: 248, w: 48, h: 48 },
      spriteKey: 'enemy_true_fresh_mirror',
      dialogueId: 'dlg_climax_post',
      speaker: 'TRUE_FRESH',
      enemyId: 'ENEMY_TRUE_FRESH',
      tapeId: 'TAPE_06_MEGALORADICAL',
    },
    {
      id: 'doodle_ending_portal',
      kind: 'ENDING_PORTAL',
      label: 'Step Into Signal Horizon',
      pos: { x: 788, y: 272 },
      bounds: { x: 768, y: 248, w: 40, h: 48 },
      spriteKey: 'prop_ending_portal',
      dialogueId: 'dlg_ending_portal_locked',
      speaker: 'FRESH',
      requiredFlag: 'climaxResolved',
    },
    {
      id: 'doodle_beacon',
      kind: 'CASSETTE_BEACON',
      label: 'Cassette Beacon',
      pos: { x: 160, y: 368 },
      bounds: { x: 144, y: 352, w: 32, h: 32 },
      spriteKey: 'prop_cassette_beacon',
      dialogueId: 'dlg_cassette_beacon',
      speaker: 'NARRATOR',
    },
  ],
};

export const ROOM_DAD_PORCH: RoomDefinition = {
  id: 'ROOM_DAD_PORCH',
  name: "Pops's Porch",
  subtitle: 'Channel 04 // 89.4 FM Sanctuary',
  theme: 'DAD_PORCH',
  defaultTapeId: 'TAPE_05_PORCH_LIGHT',
  widthTiles: 22,
  heightTiles: 16,
  tileSize: TILE_SIZE,
  defaultSpawn: { x: 112, y: 384 },
  tiles: buildDadPorchTiles(),
  warps: [
    {
      id: 'warp_porch_to_alley',
      rect: { x: 64, y: 484, w: 96, h: 28 },
      targetRoom: 'ROOM_CARPET_ALLEY',
      targetSpawn: { x: 688, y: 448 },
      targetFacing: 'up',
      transitionKind: 'AMBER',
    },
  ],
  rails: [],
  interactables: [
    {
      id: 'porch_pops_npc',
      kind: 'DAD_PORCH_TRIGGER',
      label: 'Hang Out With Pops',
      pos: { x: 352, y: 170 },
      bounds: { x: 328, y: 144, w: 48, h: 52 },
      spriteKey: 'npc_pops_dad',
      speaker: 'DAD',
    },
    {
      id: 'porch_folding_chairs',
      kind: 'CHECK',
      label: 'Check Lawn Chairs',
      pos: { x: 224, y: 176 },
      bounds: { x: 192, y: 156, w: 64, h: 40 },
      spriteKey: 'prop_folding_chairs',
      dialogueId: 'dlg_porch_chairs',
      speaker: 'NARRATOR',
    },
    {
      id: 'porch_charcoal_grill',
      kind: 'CHECK',
      label: 'Check Charcoal Grill',
      pos: { x: 480, y: 178 },
      bounds: { x: 456, y: 156, w: 48, h: 44 },
      spriteKey: 'prop_charcoal_grill',
      dialogueId: 'dlg_porch_grill',
      speaker: 'DAD',
    },
    {
      id: 'porch_workbench_batteries',
      kind: 'CHECK',
      label: 'Check Pegboard & AAs',
      pos: { x: 562, y: 242 },
      bounds: { x: 540, y: 220, w: 44, h: 44 },
      spriteKey: 'prop_pegboard_workbench',
      dialogueId: 'dlg_porch_workbench',
      speaker: 'DAD',
    },
    {
      id: 'porch_fresh_gear_crate',
      kind: 'FANNY_PACK',
      label: "Check FRESH'S GEAR",
      pos: { x: 160, y: 290 },
      bounds: { x: 140, y: 272, w: 40, h: 36 },
      spriteKey: 'prop_fresh_gear_crate',
      dialogueId: 'dlg_porch_gear_crate',
      speaker: 'DAD',
    },
    {
      id: 'porch_curb_ramp',
      kind: 'CHECK',
      label: 'Check Curb Mini-Ramp',
      pos: { x: 544, y: 388 },
      bounds: { x: 512, y: 368, w: 64, h: 40 },
      spriteKey: 'prop_curb_miniramp',
      dialogueId: 'dlg_porch_curb_ramp',
      speaker: 'DAD',
    },
    {
      id: 'porch_save_star',
      kind: 'SAVE_STAR',
      label: 'SAVE (Porchlight Star)',
      pos: { x: 192, y: 384 },
      bounds: { x: 176, y: 368, w: 32, h: 32 },
      spriteKey: 'prop_save_star',
      dialogueId: 'dlg_save_porch',
      speaker: 'NARRATOR',
    },
  ],
};

export const ROOM_DEFINITIONS: Readonly<Record<RoomId, RoomDefinition>> = {
  ROOM_FRESH_CRIB,
  ROOM_NEON_SNOWDIN,
  ROOM_CARPET_ALLEY,
  ROOM_ANTI_VOID,
  ROOM_SAVE_SCREEN,
  ROOM_DOODLE_SPHERE,
  ROOM_DAD_PORCH,
};

export function getRoomDefinition(roomId: RoomId): RoomDefinition {
  return ROOM_DEFINITIONS[roomId];
}

export function isAtAlleyConePosition(roomId: RoomId, pos: Vec2): boolean {
  if (roomId === 'ROOM_CARPET_ALLEY') {
    if (pointInRect(pos, ALLEY_DEAD_END_CONE_ZONE)) {
      return true;
    }
    const distAlley = Math.hypot(
      pos.x - ALLEY_DEAD_END_CONE_POS.x,
      pos.y - ALLEY_DEAD_END_CONE_POS.y,
    );
    return distAlley <= ALLEY_CONE_INTERACT_RADIUS_PX;
  }
  if (roomId === 'ROOM_NEON_SNOWDIN') {
    const distSnowdin = Math.hypot(
      pos.x - SNOWDIN_DEAD_END_CONE_POS.x,
      pos.y - SNOWDIN_DEAD_END_CONE_POS.y,
    );
    return distSnowdin <= ALLEY_CONE_INTERACT_RADIUS_PX;
  }
  return false;
}
