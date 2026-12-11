import { MAX_FRAME_DT } from '../engine/constants.js';
import type { Direction, InputSnapshot, Rect, SfxId, SoulMode, Vec2 } from '../types/game.js';
import {
  BLUE_GRAVITY,
  BLUE_JUMP_CUT_MULT,
  BLUE_JUMP_VY,
  DEFAULT_PURPLE_TRACK_YS,
  SOUL_BLUE_SPEED_FOCUSED,
  SOUL_BLUE_SPEED_NORMAL,
  SOUL_HALF_HURT,
  SOUL_HALF_VISUAL,
  SOUL_SPEED_FOCUSED,
  SOUL_SPEED_NORMAL,
  YELLOW_SHOT_COOLDOWN_TICKS,
  YELLOW_SHOT_SPEED,
} from './constants.js';

export interface BluePlatform {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  minX: number;
  maxX: number;
}

export interface PlayerShot {
  id: number;
  pos: Vec2;
  vel: Vec2;
  radius: number;
  active: boolean;
}

export interface SoulPhysicsState {
  mode: SoulMode;
  pos: Vec2;
  vel: Vec2;
  grounded: boolean;
  jumpCutApplied: boolean;
  ridingPlatformId: number | null;
  shieldFacing: Direction;
  purpleTrackYs: readonly number[];
  purpleTrackIndex: number;
  blasterCooldownTicks: number;
  nextShotId: number;
  speedMultiplier: number;
  platforms: BluePlatform[];
  playerShots: PlayerShot[];
}

export interface SoulStepResult {
  readonly dtSec: number;
  readonly sfxEvents: SfxId[];
}

export function clampDeltaSec(dtSec: number): number {
  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    return 0;
  }
  return Math.min(MAX_FRAME_DT, dtSec);
}

export function clampValue(val: number, min: number, max: number): number {
  if (min > max) {
    return (min + max) / 2;
  }
  return Math.max(min, Math.min(max, val));
}

export function getSoulBoardBounds(boardRect: Readonly<Rect>): {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
} {
  return {
    minX: boardRect.x + SOUL_HALF_VISUAL,
    maxX: boardRect.x + boardRect.w - SOUL_HALF_VISUAL,
    minY: boardRect.y + SOUL_HALF_VISUAL,
    maxY: boardRect.y + boardRect.h - SOUL_HALF_VISUAL,
  };
}

export function clampSoulToBoard(pos: Readonly<Vec2>, boardRect: Readonly<Rect>): Vec2 {
  const bounds = getSoulBoardBounds(boardRect);
  return {
    x: clampValue(pos.x, bounds.minX, bounds.maxX),
    y: clampValue(pos.y, bounds.minY, bounds.maxY),
  };
}

export function createSoulPhysicsState(
  mode: SoulMode,
  boardRect: Readonly<Rect>,
  options?: {
    readonly purpleTrackYs?: readonly number[];
    readonly platforms?: readonly BluePlatform[];
    readonly speedMultiplier?: number;
  },
): SoulPhysicsState {
  const centerX = boardRect.x + boardRect.w / 2;
  const centerY = boardRect.y + boardRect.h / 2;
  const tracks =
    options?.purpleTrackYs !== undefined && options.purpleTrackYs.length > 0
      ? [...options.purpleTrackYs]
      : [...DEFAULT_PURPLE_TRACK_YS];
  const initialTrackIndex = Math.floor(tracks.length / 2);

  let initialY = centerY;
  let grounded = false;
  if (mode === 'BLUE_CYAN') {
    initialY = boardRect.y + boardRect.h - SOUL_HALF_VISUAL;
    grounded = true;
  } else if (mode === 'PURPLE') {
    initialY = tracks[initialTrackIndex] ?? centerY;
  }

  return {
    mode,
    pos: clampSoulToBoard({ x: centerX, y: initialY }, boardRect),
    vel: { x: 0, y: 0 },
    grounded,
    jumpCutApplied: false,
    ridingPlatformId: null,
    shieldFacing: 'up',
    purpleTrackYs: tracks,
    purpleTrackIndex: initialTrackIndex,
    blasterCooldownTicks: 0,
    nextShotId: 1,
    speedMultiplier: options?.speedMultiplier ?? 1,
    platforms: options?.platforms !== undefined ? options.platforms.map((p) => ({ ...p })) : [],
    playerShots: [],
  };
}

export function readDirectionalInput(input: InputSnapshot): {
  readonly nx: number;
  readonly ny: number;
  readonly rawX: -1 | 0 | 1;
  readonly rawY: -1 | 0 | 1;
} {
  const rightHeld = input.isHeld('RIGHT');
  const leftHeld = input.isHeld('LEFT');
  const downHeld = input.isHeld('DOWN');
  const upHeld = input.isHeld('UP');

  let diffX = (rightHeld ? 1 : 0) - (leftHeld ? 1 : 0);
  let diffY = (downHeld ? 1 : 0) - (upHeld ? 1 : 0);

  if (diffX === 0 && !rightHeld && !leftHeld && input.rawX !== 0) {
    diffX = input.rawX;
  }
  if (diffY === 0 && !downHeld && !upHeld && input.rawY !== 0) {
    diffY = input.rawY;
  }

  const rawX: -1 | 0 | 1 = diffX > 0 ? 1 : diffX < 0 ? -1 : 0;
  const rawY: -1 | 0 | 1 = diffY > 0 ? 1 : diffY < 0 ? -1 : 0;

  if (rawX !== 0 && rawY !== 0) {
    return {
      nx: rawX * Math.SQRT1_2,
      ny: rawY * Math.SQRT1_2,
      rawX,
      rawY,
    };
  }

  return {
    nx: rawX === 0 ? 0 : rawX,
    ny: rawY === 0 ? 0 : rawY,
    rawX,
    rawY,
  };
}

function updatePlatforms(platforms: BluePlatform[], dtSec: number): Map<number, number> {
  const deltaMap = new Map<number, number>();
  for (const plat of platforms) {
    if (plat.vx === 0) {
      deltaMap.set(plat.id, 0);
      continue;
    }
    const prevX = plat.x;
    let nextX = plat.x + plat.vx * dtSec;
    const minAllowed = plat.minX;
    const maxAllowed = Math.max(minAllowed, plat.maxX - plat.w);
    if (nextX <= minAllowed) {
      nextX = minAllowed;
      plat.vx = Math.abs(plat.vx);
    } else if (nextX >= maxAllowed) {
      nextX = maxAllowed;
      plat.vx = -Math.abs(plat.vx);
    }
    plat.x = nextX;
    deltaMap.set(plat.id, nextX - prevX);
  }
  return deltaMap;
}

function updatePlayerShots(
  state: SoulPhysicsState,
  boardRect: Readonly<Rect>,
  dtSec: number,
): void {
  for (const shot of state.playerShots) {
    if (!shot.active) {
      continue;
    }
    shot.pos.x += shot.vel.x * dtSec;
    shot.pos.y += shot.vel.y * dtSec;
    if (shot.pos.y < boardRect.y - 16 || shot.pos.y > boardRect.y + boardRect.h + 16) {
      shot.active = false;
    }
  }
  state.playerShots = state.playerShots.filter((shot) => shot.active);
}

export function stepSoulPhysics(
  state: SoulPhysicsState,
  dtSec: number,
  input: InputSnapshot,
  boardRect: Readonly<Rect>,
): SoulStepResult {
  const dt = clampDeltaSec(dtSec);
  if (dt === 0) {
    return { dtSec: 0, sfxEvents: [] };
  }

  const sfxEvents: SfxId[] = [];
  const bounds = getSoulBoardBounds(boardRect);
  const focused = input.isHeld('CANCEL');
  const speedMult = Number.isFinite(state.speedMultiplier)
    ? Math.max(0.1, state.speedMultiplier)
    : 1;
  const dir = readDirectionalInput(input);

  if (state.mode === 'RED' || state.mode === 'YELLOW') {
    const speed = (focused ? SOUL_SPEED_FOCUSED : SOUL_SPEED_NORMAL) * speedMult;
    state.vel = {
      x: dir.nx * speed,
      y: dir.ny * speed,
    };
    state.pos = {
      x: clampValue(state.pos.x + state.vel.x * dt, bounds.minX, bounds.maxX),
      y: clampValue(state.pos.y + state.vel.y * dt, bounds.minY, bounds.maxY),
    };

    if (state.mode === 'YELLOW') {
      state.blasterCooldownTicks = Math.max(0, state.blasterCooldownTicks - 1);
      updatePlayerShots(state, boardRect, dt);

      const firePressed = input.consumeJustPressed('CONFIRM') || input.consumeJustPressed('TRICK');
      if (firePressed && state.blasterCooldownTicks === 0) {
        const shotId = state.nextShotId;
        state.nextShotId += 1;
        state.playerShots.push({
          id: shotId,
          pos: { x: state.pos.x, y: state.pos.y - SOUL_HALF_VISUAL },
          vel: { x: 0, y: YELLOW_SHOT_SPEED },
          radius: 4,
          active: true,
        });
        state.blasterCooldownTicks = YELLOW_SHOT_COOLDOWN_TICKS;
        sfxEvents.push('SFX_BLASTER_SHOOT');
      }
    }
  } else if (state.mode === 'BLUE_CYAN') {
    const horizSpeed = (focused ? SOUL_BLUE_SPEED_FOCUSED : SOUL_BLUE_SPEED_NORMAL) * speedMult;
    state.vel.x = dir.rawX * horizSpeed;

    const platformDeltas = updatePlatforms(state.platforms, dt);
    let carriedDeltaX = 0;

    if (state.grounded && state.ridingPlatformId !== null) {
      const ridingPlat = state.platforms.find((p) => p.id === state.ridingPlatformId);
      if (ridingPlat !== undefined) {
        carriedDeltaX = platformDeltas.get(ridingPlat.id) ?? 0;
        const candidateX = state.pos.x + carriedDeltaX + state.vel.x * dt;
        const stillOnPlatform =
          candidateX + SOUL_HALF_HURT >= ridingPlat.x &&
          candidateX - SOUL_HALF_HURT <= ridingPlat.x + ridingPlat.w;
        if (!stillOnPlatform) {
          state.grounded = false;
          state.ridingPlatformId = null;
        }
      } else {
        state.grounded = false;
        state.ridingPlatformId = null;
      }
    } else if (state.grounded && state.pos.y < bounds.maxY - 0.5) {
      state.grounded = false;
    }

    const upHeld = input.isHeld('UP');
    const upJust = input.consumeJustPressed('UP');
    if (state.grounded && (upJust || upHeld)) {
      state.vel.y = BLUE_JUMP_VY;
      state.grounded = false;
      state.jumpCutApplied = false;
      state.ridingPlatformId = null;
    }

    if (!upHeld && state.vel.y < 0 && !state.jumpCutApplied) {
      state.vel.y *= BLUE_JUMP_CUT_MULT;
      state.jumpCutApplied = true;
    }

    if (!state.grounded) {
      state.vel.y += BLUE_GRAVITY * dt;
    } else {
      state.vel.y = 0;
    }

    const prevBottom = state.pos.y + SOUL_HALF_VISUAL;
    const nextX = clampValue(
      state.pos.x + carriedDeltaX + state.vel.x * dt,
      bounds.minX,
      bounds.maxX,
    );
    let nextY = state.pos.y + state.vel.y * dt;
    const nextBottom = nextY + SOUL_HALF_VISUAL;

    if (!state.grounded && state.vel.y >= 0) {
      for (const plat of state.platforms) {
        const horizOverlap =
          nextX + SOUL_HALF_HURT >= plat.x && nextX - SOUL_HALF_HURT <= plat.x + plat.w;
        const crossedTop = prevBottom <= plat.y + 4 && nextBottom >= plat.y;
        if (horizOverlap && crossedTop) {
          nextY = plat.y - SOUL_HALF_VISUAL;
          state.vel.y = 0;
          state.grounded = true;
          state.jumpCutApplied = false;
          state.ridingPlatformId = plat.id;
          break;
        }
      }
    }

    if (nextY >= bounds.maxY) {
      nextY = bounds.maxY;
      state.vel.y = 0;
      state.grounded = true;
      state.jumpCutApplied = false;
      state.ridingPlatformId = null;
    } else if (nextY <= bounds.minY) {
      nextY = bounds.minY;
      if (state.vel.y < 0) {
        state.vel.y = 0;
      }
    }

    state.pos = { x: nextX, y: nextY };
  } else if (state.mode === 'GREEN') {
    state.pos = {
      x: boardRect.x + boardRect.w / 2,
      y: boardRect.y + boardRect.h / 2,
    };
    state.vel = { x: 0, y: 0 };

    if (input.consumeJustPressed('UP')) {
      state.shieldFacing = 'up';
    } else if (input.consumeJustPressed('DOWN')) {
      state.shieldFacing = 'down';
    } else if (input.consumeJustPressed('LEFT')) {
      state.shieldFacing = 'left';
    } else if (input.consumeJustPressed('RIGHT')) {
      state.shieldFacing = 'right';
    } else if (input.isHeld('UP')) {
      state.shieldFacing = 'up';
    } else if (input.isHeld('DOWN')) {
      state.shieldFacing = 'down';
    } else if (input.isHeld('LEFT')) {
      state.shieldFacing = 'left';
    } else if (input.isHeld('RIGHT')) {
      state.shieldFacing = 'right';
    }
  } else {
    // PURPLE discrete VHS horizontal tracking lines
    const speed = (focused ? SOUL_SPEED_FOCUSED : SOUL_SPEED_NORMAL) * speedMult;
    const tracks =
      state.purpleTrackYs.length > 0 ? state.purpleTrackYs : [boardRect.y + boardRect.h / 2];
    const maxTrackIdx = tracks.length - 1;

    if (input.consumeJustPressed('UP')) {
      state.purpleTrackIndex = Math.max(0, state.purpleTrackIndex - 1);
    } else if (input.consumeJustPressed('DOWN')) {
      state.purpleTrackIndex = Math.min(maxTrackIdx, state.purpleTrackIndex + 1);
    }
    state.purpleTrackIndex = Math.max(0, Math.min(maxTrackIdx, state.purpleTrackIndex));

    const targetY = tracks[state.purpleTrackIndex] ?? boardRect.y + boardRect.h / 2;
    state.vel = { x: dir.rawX * speed, y: 0 };
    state.pos = {
      x: clampValue(state.pos.x + state.vel.x * dt, bounds.minX, bounds.maxX),
      y: clampValue(targetY, bounds.minY, bounds.maxY),
    };
  }

  return { dtSec: dt, sfxEvents };
}
