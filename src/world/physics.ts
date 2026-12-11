import { LOGICAL_HEIGHT, LOGICAL_WIDTH, MAX_FRAME_DT } from '../engine/constants.js';
import type { Direction, InputSnapshot, Rect, SaveData, Vec2 } from '../types/game.js';
import type {
  RoomDefinition,
  TileKind,
  WorldEntitySnapshot,
  WorldInteractable,
} from '../types/world.js';
import {
  INTERACT_CONE_HALF_WIDTH_PX,
  INTERACT_CONE_RANGE_PX,
  MAX_SUBSTEP_PX,
  PLAYER_HALF_H,
  PLAYER_HALF_W,
  isLowObstacleTile,
  isSolidTile,
} from './constants.js';

export interface MovementCollisionResult {
  pos: Vec2;
  moved: boolean;
  hitWall: boolean;
  hitNormal: Vec2;
  hitLowObstacle: boolean;
  hitCurbGap: boolean;
}

export type SortableRenderable =
  | {
      kind: 'entity';
      entity: WorldEntitySnapshot;
      footY: number;
    }
  | {
      kind: 'player';
      footY: number;
    };

const EDGE_EPS = 0.0001;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

export function clampFrameDt(dtSec: number): number {
  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    return 0;
  }
  return Math.min(dtSec, MAX_FRAME_DT);
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function getPlayerAabb(pos: Vec2): Rect {
  return {
    x: pos.x - PLAYER_HALF_W,
    y: pos.y - PLAYER_HALF_H,
    w: PLAYER_HALF_W * 2,
    h: PLAYER_HALF_H * 2,
  };
}

export function normalizeMovementInput(input: InputSnapshot): Vec2 {
  const heldRight = input.isHeld('RIGHT');
  const heldLeft = input.isHeld('LEFT');
  const heldDown = input.isHeld('DOWN');
  const heldUp = input.isHeld('UP');

  let vx = 0;
  if (heldRight && heldLeft) {
    vx = 0;
  } else if (heldRight) {
    vx = Number.isFinite(input.moveX) && input.moveX > 0 ? clamp(input.moveX, -1, 1) : 1;
  } else if (heldLeft) {
    vx = Number.isFinite(input.moveX) && input.moveX < 0 ? clamp(input.moveX, -1, 1) : -1;
  } else if (Number.isFinite(input.moveX)) {
    vx = clamp(input.moveX, -1, 1);
  }

  let vy = 0;
  if (heldDown && heldUp) {
    vy = 0;
  } else if (heldDown) {
    vy = Number.isFinite(input.moveY) && input.moveY > 0 ? clamp(input.moveY, -1, 1) : 1;
  } else if (heldUp) {
    vy = Number.isFinite(input.moveY) && input.moveY < 0 ? clamp(input.moveY, -1, 1) : -1;
  } else if (Number.isFinite(input.moveY)) {
    vy = clamp(input.moveY, -1, 1);
  }

  const mag = Math.hypot(vx, vy);
  if (mag > 1) {
    vx /= mag;
    vy /= mag;
  }

  return {
    x: vx === 0 ? 0 : vx,
    y: vy === 0 ? 0 : vy,
  };
}

export function resolveFacingFromVector(vec: Vec2, fallback: Direction): Direction {
  if (vec.x === 0 && vec.y === 0) {
    return fallback;
  }
  if (Math.abs(vec.x) >= Math.abs(vec.y)) {
    return vec.x > 0 ? 'right' : 'left';
  }
  return vec.y > 0 ? 'down' : 'up';
}

export function getTileAt(room: RoomDefinition, col: number, row: number): TileKind {
  if (
    !Number.isFinite(row) ||
    !Number.isFinite(col) ||
    row < 0 ||
    row >= room.heightTiles ||
    col < 0 ||
    col >= room.widthTiles
  ) {
    return 'WALL';
  }
  const tileRow = room.tiles[row];
  if (tileRow === undefined) {
    return 'WALL';
  }
  return tileRow[col] ?? 'WALL';
}

export function isInteractableBlocking(item: WorldInteractable, save: SaveData): boolean {
  if (item.id === 'snowdin_parappa_pad') {
    return false;
  }
  if (item.requiredFlag !== undefined && !save.flags[item.requiredFlag]) {
    return false;
  }
  return item.kind !== 'ENDING_PORTAL';
}

function getActiveSolidBoxes(
  room: RoomDefinition,
  z: number,
  save: SaveData,
  area: Rect,
): { rect: Rect; isLowObstacle: boolean; isCurbGap: boolean }[] {
  const boxes: { rect: Rect; isLowObstacle: boolean; isCurbGap: boolean }[] = [];
  const minCol = Math.max(0, Math.floor(area.x / room.tileSize));
  const maxCol = Math.min(
    room.widthTiles - 1,
    Math.floor((area.x + area.w - EDGE_EPS) / room.tileSize),
  );
  const minRow = Math.max(0, Math.floor(area.y / room.tileSize));
  const maxRow = Math.min(
    room.heightTiles - 1,
    Math.floor((area.y + area.h - EDGE_EPS) / room.tileSize),
  );

  for (let row = minRow; row <= maxRow; row += 1) {
    for (let col = minCol; col <= maxCol; col += 1) {
      const tile = getTileAt(room, col, row);
      if (isSolidTile(tile, z)) {
        boxes.push({
          rect: {
            x: col * room.tileSize,
            y: row * room.tileSize,
            w: room.tileSize,
            h: room.tileSize,
          },
          isLowObstacle: isLowObstacleTile(tile),
          isCurbGap: tile === 'CURB_GAP',
        });
      }
    }
  }

  for (const item of room.interactables) {
    if (!isInteractableBlocking(item, save)) {
      continue;
    }
    if (rectsOverlap(area, item.bounds)) {
      boxes.push({
        rect: item.bounds,
        isLowObstacle: false,
        isCurbGap: false,
      });
    }
  }

  return boxes;
}

export function clampPosToRoomBounds(pos: Vec2, room: RoomDefinition): Vec2 {
  const roomWidthPx = room.widthTiles * room.tileSize;
  const roomHeightPx = room.heightTiles * room.tileSize;
  return {
    x: clamp(pos.x, PLAYER_HALF_W, roomWidthPx - PLAYER_HALF_W),
    y: clamp(pos.y, PLAYER_HALF_H, roomHeightPx - PLAYER_HALF_H),
  };
}

export function isPositionWalkable(
  pos: Vec2,
  room: RoomDefinition,
  z: number,
  save: SaveData,
): boolean {
  if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
    return false;
  }
  const roomWidthPx = room.widthTiles * room.tileSize;
  const roomHeightPx = room.heightTiles * room.tileSize;
  if (
    pos.x < PLAYER_HALF_W ||
    pos.x > roomWidthPx - PLAYER_HALF_W ||
    pos.y < PLAYER_HALF_H ||
    pos.y > roomHeightPx - PLAYER_HALF_H
  ) {
    return false;
  }
  const aabb = getPlayerAabb(pos);
  return getActiveSolidBoxes(room, z, save, aabb).length === 0;
}

const MAX_COLLISION_STEPS = 512;

export function moveWithCollision(
  startPos: Vec2,
  totalDx: number,
  totalDy: number,
  room: RoomDefinition,
  z: number,
  save: SaveData,
): MovementCollisionResult {
  const safeStartPos = clampPosToRoomBounds(startPos, room);
  if (
    !Number.isFinite(startPos.x) ||
    !Number.isFinite(startPos.y) ||
    !Number.isFinite(totalDx) ||
    !Number.isFinite(totalDy)
  ) {
    return {
      pos: safeStartPos,
      moved: false,
      hitWall: false,
      hitNormal: { x: 0, y: 0 },
      hitLowObstacle: false,
      hitCurbGap: false,
    };
  }

  const roomWidthPx = room.widthTiles * room.tileSize;
  const roomHeightPx = room.heightTiles * room.tileSize;
  let x = startPos.x;
  let y = startPos.y;
  let hitWall = false;
  let hitLowObstacle = false;
  let hitCurbGap = false;
  let normalX = 0;
  let normalY = 0;

  const rawMaxDelta = Math.max(Math.abs(totalDx), Math.abs(totalDy));
  const maxStepSpan = Math.max(roomWidthPx, roomHeightPx) * 2;
  const scale = rawMaxDelta > maxStepSpan && rawMaxDelta > 0 ? maxStepSpan / rawMaxDelta : 1;
  const effectiveDx = totalDx * scale;
  const effectiveDy = totalDy * scale;
  const effectiveMaxDelta = Math.max(Math.abs(effectiveDx), Math.abs(effectiveDy));
  const steps = Math.min(
    MAX_COLLISION_STEPS,
    Math.max(1, Math.ceil(effectiveMaxDelta / MAX_SUBSTEP_PX)),
  );
  const stepDx = effectiveDx / steps;
  const stepDy = effectiveDy / steps;

  for (let i = 0; i < steps; i += 1) {
    if (stepDx !== 0) {
      const nextX = x + stepDx;
      const clampedX = clamp(nextX, PLAYER_HALF_W, roomWidthPx - PLAYER_HALF_W);
      if (clampedX !== nextX) {
        hitWall = true;
        normalX = stepDx > 0 ? -1 : 1;
      }
      x = clampedX;
      const aabbX = getPlayerAabb({ x, y });
      const solidsX = getActiveSolidBoxes(room, z, save, aabbX);
      for (const solid of solidsX) {
        if (
          !rectsOverlap(
            {
              x: x - PLAYER_HALF_W,
              y: y - PLAYER_HALF_H,
              w: PLAYER_HALF_W * 2,
              h: PLAYER_HALF_H * 2,
            },
            solid.rect,
          )
        ) {
          continue;
        }
        hitWall = true;
        if (solid.isLowObstacle) {
          hitLowObstacle = true;
        }
        if (solid.isCurbGap) {
          hitCurbGap = true;
        }
        if (stepDx > 0) {
          x = solid.rect.x - PLAYER_HALF_W;
          normalX = -1;
        } else {
          x = solid.rect.x + solid.rect.w + PLAYER_HALF_W;
          normalX = 1;
        }
      }
    }

    if (stepDy !== 0) {
      const nextY = y + stepDy;
      const clampedY = clamp(nextY, PLAYER_HALF_H, roomHeightPx - PLAYER_HALF_H);
      if (clampedY !== nextY) {
        hitWall = true;
        normalY = stepDy > 0 ? -1 : 1;
      }
      y = clampedY;
      const aabbY = getPlayerAabb({ x, y });
      const solidsY = getActiveSolidBoxes(room, z, save, aabbY);
      for (const solid of solidsY) {
        if (
          !rectsOverlap(
            {
              x: x - PLAYER_HALF_W,
              y: y - PLAYER_HALF_H,
              w: PLAYER_HALF_W * 2,
              h: PLAYER_HALF_H * 2,
            },
            solid.rect,
          )
        ) {
          continue;
        }
        hitWall = true;
        if (solid.isLowObstacle) {
          hitLowObstacle = true;
        }
        if (solid.isCurbGap) {
          hitCurbGap = true;
        }
        if (stepDy > 0) {
          y = solid.rect.y - PLAYER_HALF_H;
          normalY = -1;
        } else {
          y = solid.rect.y + solid.rect.h + PLAYER_HALF_H;
          normalY = 1;
        }
      }
    }
  }

  x = clamp(x, PLAYER_HALF_W, roomWidthPx - PLAYER_HALF_W);
  y = clamp(y, PLAYER_HALF_H, roomHeightPx - PLAYER_HALF_H);

  const moved = Math.abs(x - startPos.x) > 0.001 || Math.abs(y - startPos.y) > 0.001;
  return {
    pos: { x, y },
    moved,
    hitWall,
    hitNormal: { x: normalX, y: normalY },
    hitLowObstacle,
    hitCurbGap,
  };
}

export function ejectFromLowObstacles(pos: Vec2, room: RoomDefinition, save: SaveData): Vec2 {
  if (isPositionWalkable(pos, room, 0, save)) {
    return pos;
  }

  const aabb = getPlayerAabb(pos);
  const minCol = Math.max(0, Math.floor(aabb.x / room.tileSize));
  const maxCol = Math.min(
    room.widthTiles - 1,
    Math.floor((aabb.x + aabb.w - EDGE_EPS) / room.tileSize),
  );
  const minRow = Math.max(0, Math.floor(aabb.y / room.tileSize));
  const maxRow = Math.min(
    room.heightTiles - 1,
    Math.floor((aabb.y + aabb.h - EDGE_EPS) / room.tileSize),
  );

  let overlapsLow = false;
  for (let row = minRow; row <= maxRow; row += 1) {
    for (let col = minCol; col <= maxCol; col += 1) {
      if (isLowObstacleTile(getTileAt(room, col, row))) {
        overlapsLow = true;
      }
    }
  }
  if (!overlapsLow) {
    return pos;
  }

  const candidates: Vec2[] = [];
  for (let dist = 4; dist <= room.tileSize * 2; dist += 4) {
    candidates.push(
      { x: pos.x, y: pos.y + dist },
      { x: pos.x, y: pos.y - dist },
      { x: pos.x + dist, y: pos.y },
      { x: pos.x - dist, y: pos.y },
    );
  }

  let bestPos: Vec2 | null = null;
  let bestDist = Infinity;
  for (const candidate of candidates) {
    const clamped = clampPosToRoomBounds(candidate, room);
    if (isPositionWalkable(clamped, room, 0, save)) {
      const dist = Math.hypot(clamped.x - pos.x, clamped.y - pos.y);
      if (dist < bestDist) {
        bestDist = dist;
        bestPos = clamped;
      }
    }
  }

  return bestPos ?? clampPosToRoomBounds(pos, room);
}

export function computeClampedCamera(
  pos: Vec2,
  roomWidthPx: number,
  roomHeightPx: number,
  viewW = LOGICAL_WIDTH,
  viewH = LOGICAL_HEIGHT,
): Vec2 {
  const maxCamX = Math.max(0, roomWidthPx - viewW);
  const maxCamY = Math.max(0, roomHeightPx - viewH);
  return {
    x: Math.round(clamp(pos.x - viewW / 2, 0, maxCamX)),
    y: Math.round(clamp(pos.y - viewH / 2, 0, maxCamY)),
  };
}

export function sortEntitiesByY<T extends { id: string; y: number; h: number }>(
  entities: readonly T[],
): T[] {
  return [...entities].sort((a, b) => {
    const footDiff = a.y + a.h - (b.y + b.h);
    if (footDiff !== 0) {
      return footDiff;
    }
    const yDiff = a.y - b.y;
    if (yDiff !== 0) {
      return yDiff;
    }
    return a.id.localeCompare(b.id);
  });
}

export function sortRenderablesByY(
  entities: readonly WorldEntitySnapshot[],
  playerPos: Vec2,
): SortableRenderable[] {
  const items: SortableRenderable[] = entities.map((entity) => ({
    kind: 'entity',
    entity,
    footY: entity.y + entity.h,
  }));
  items.push({
    kind: 'player',
    footY: playerPos.y + PLAYER_HALF_H,
  });

  return items.sort((a, b) => {
    if (a.footY !== b.footY) {
      return a.footY - b.footY;
    }
    if (a.kind === 'player' && b.kind !== 'player') {
      return 1;
    }
    if (a.kind !== 'player' && b.kind === 'player') {
      return -1;
    }
    if (a.kind === 'entity' && b.kind === 'entity') {
      return a.entity.id.localeCompare(b.entity.id);
    }
    return 0;
  });
}

function getFacingConeRect(pos: Vec2, facing: Direction): Rect {
  const reach = PLAYER_HALF_W + INTERACT_CONE_RANGE_PX;
  const halfW = INTERACT_CONE_HALF_WIDTH_PX;
  switch (facing) {
    case 'right':
      return { x: pos.x + 2, y: pos.y - halfW, w: reach - 2, h: halfW * 2 };
    case 'left':
      return { x: pos.x - reach, y: pos.y - halfW, w: reach - 2, h: halfW * 2 };
    case 'down':
      return { x: pos.x - halfW, y: pos.y + 2, w: halfW * 2, h: reach - 2 };
    case 'up':
      return { x: pos.x - halfW, y: pos.y - reach, w: halfW * 2, h: reach - 2 };
  }
}

function getDirectionVector(facing: Direction): Vec2 {
  switch (facing) {
    case 'right':
      return { x: 1, y: 0 };
    case 'left':
      return { x: -1, y: 0 };
    case 'down':
      return { x: 0, y: 1 };
    case 'up':
      return { x: 0, y: -1 };
  }
}

export function findFacingInteractable(
  pos: Vec2,
  facing: Direction,
  interactables: readonly WorldInteractable[],
  save: SaveData,
): WorldInteractable | null {
  const coneRect = getFacingConeRect(pos, facing);
  const dir = getDirectionVector(facing);
  const focusX = pos.x + dir.x * (PLAYER_HALF_W + INTERACT_CONE_RANGE_PX * 0.6);
  const focusY = pos.y + dir.y * (PLAYER_HALF_H + INTERACT_CONE_RANGE_PX * 0.6);

  let best: WorldInteractable | null = null;
  let bestDist = Infinity;

  for (const item of interactables) {
    if (item.requiredFlag !== undefined && !save.flags[item.requiredFlag]) {
      continue;
    }

    const overlapsCone = rectsOverlap(coneRect, item.bounds);
    const standingOnFloorPad =
      item.id === 'snowdin_parappa_pad' && rectsOverlap(getPlayerAabb(pos), item.bounds);

    if (!overlapsCone && !standingOnFloorPad) {
      continue;
    }

    const dist = Math.hypot(item.pos.x - focusX, item.pos.y - focusY);
    if (dist < bestDist) {
      bestDist = dist;
      best = item;
    }
  }

  return best;
}
