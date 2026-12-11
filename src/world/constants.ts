import type { TileKind } from '../types/world.js';

export const TILE_SIZE = 32;

export const WALK_SPEED_PX_PER_SEC = 135;
export const SKATE_SPEED_PX_PER_SEC = 225;
export const RAIL_GRIND_SPEED_PX_PER_SEC = 240;
export const BONK_SPEED_THRESHOLD_PX_PER_SEC = 200;

export const OLLIE_DURATION_MS = 420;
export const OLLIE_PEAK_Z = 24;

export const WIPEOUT_BONK_MS = 350;
export const BONK_COOLDOWN_MS = 450;
export const BONK_BOUNCE_PX = 4;

export const INTERACT_CONE_RANGE_PX = 24;
export const INTERACT_CONE_HALF_WIDTH_PX = 18;

export const FM_MIN_MHZ = 87.5;
export const FM_MAX_MHZ = 108.0;
export const FM_DEFAULT_MHZ = 88.5;

export const PLAYER_HALF_W = 10;
export const PLAYER_HALF_H = 10;
export const MAX_SUBSTEP_PX = 8;

export const RAIL_LATCH_RADIUS_PX = 14;
export const RAIL_GRIND_Z = 8;
export const RAIL_COOLDOWN_TICKS = 12;

export const ERROR_HAPHEPHOBIA_RADIUS_PX = 48;
export const ERROR_HAPHEPHOBIA_COOLDOWN_TICKS = 240;
export const ALLEY_CONE_INTERACT_RADIUS_PX = 64;

export function isAlwaysSolidTile(tile: TileKind): boolean {
  return tile === 'WALL' || tile === 'VOID_STATIC' || tile === 'WATER_INK';
}

export function isLowObstacleTile(tile: TileKind): boolean {
  return tile === 'HAZARD_CONE' || tile === 'CURB_GAP';
}

export function isSolidTile(tile: TileKind, z = 0): boolean {
  if (isAlwaysSolidTile(tile)) {
    return true;
  }
  if (isLowObstacleTile(tile)) {
    return !Number.isFinite(z) || z <= 0;
  }
  return false;
}
