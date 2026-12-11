import type {
  Direction,
  InputSnapshot,
  RoomId,
  SaveData,
  SfxId,
  ShadeWord,
  TapeId,
  Vec2,
} from '../types/game.js';
import type { PlayerMoveState, RailPath, RoomDefinition } from '../types/world.js';
import {
  BONK_BOUNCE_PX,
  BONK_COOLDOWN_MS,
  BONK_SPEED_THRESHOLD_PX_PER_SEC,
  OLLIE_DURATION_MS,
  OLLIE_PEAK_Z,
  RAIL_COOLDOWN_TICKS,
  RAIL_GRIND_SPEED_PX_PER_SEC,
  RAIL_GRIND_Z,
  RAIL_LATCH_RADIUS_PX,
  SKATE_SPEED_PX_PER_SEC,
  WALK_SPEED_PX_PER_SEC,
  WIPEOUT_BONK_MS,
} from './constants.js';
import {
  clampPosToRoomBounds,
  ejectFromLowObstacles,
  getPlayerAabb,
  getTileAt,
  isPositionWalkable,
  moveWithCollision,
  rectsOverlap,
  resolveFacingFromVector,
} from './physics.js';
import { PARAPPA_PAD_RECT } from './rooms.js';

export interface StylePopup {
  text: string;
  ticksRemaining: number;
}

export interface SkateStepOutcome {
  pos: Vec2;
  facing: Direction;
  moved: boolean;
  sfxEvents: SfxId[];
  shadeEvent?: ShadeWord | undefined;
  tapeUnlocked?: TapeId | undefined;
  porchSkateBlocked?: boolean | undefined;
  hitCurbGapWhileAirborne?: boolean | undefined;
  hitCurbGapWhileGrounded?: boolean | undefined;
  landedCurbKickflipPrimed?: boolean | undefined;
  parappaPrompt: { label: string; x: number; y: number } | null;
}

const PARAPPA_STEPS = [
  'PARAPPA: [SPACE] KICK! (1/3)',
  'PARAPPA: [SPACE] PUNCH! (2/3)',
  'PARAPPA: [SPACE] OLLIE! (3/3)',
] as const;

export function hasRadSonBadge(save: SaveData): boolean {
  return save.dadState.hasBadge || save.inventory.includes('KEY_RAD_SON_BADGE');
}

function directionToUnitVector(facing: Direction): Vec2 {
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

export class SkatePhysicsController {
  public moveState: PlayerMoveState = 'WALK_IDLE';
  public isSkating = false;
  public z = 0;
  public stylePopup: StylePopup | null = null;
  public pendingPorchWalkNotice = false;
  public curbKickflipPrimed = false;

  private ollieElapsedMs = 0;
  private ollieMomentum: Vec2 = { x: 0, y: 0 };
  private bonkTimerMs = 0;
  private bonkCooldownMs = 0;
  private activeRail: RailPath | null = null;
  private railDir: 1 | -1 = 1;
  private railScoreCarry = 0;
  private readonly railCooldownTicks = new Map<string, number>();
  private styleComboTier = 0;
  private comboDecayTicks = 0;
  private parappaStep: 0 | 1 | 2 = 0;

  public resetTransientState(roomId: RoomId): void {
    this.z = 0;
    this.ollieElapsedMs = 0;
    this.ollieMomentum = { x: 0, y: 0 };
    this.bonkTimerMs = 0;
    this.bonkCooldownMs = 0;
    this.activeRail = null;
    this.railDir = 1;
    this.railScoreCarry = 0;
    this.railCooldownTicks.clear();
    this.parappaStep = 0;
    this.curbKickflipPrimed = false;
    this.stylePopup = null;

    if (roomId === 'ROOM_DAD_PORCH') {
      this.pendingPorchWalkNotice = this.isSkating;
      this.isSkating = false;
      this.moveState = 'WALK_IDLE';
      this.styleComboTier = 0;
      this.comboDecayTicks = 0;
    } else {
      this.pendingPorchWalkNotice = false;
      this.moveState = this.isSkating ? 'SKATE_CRUISE' : 'WALK_IDLE';
    }
  }

  public resetAllState(roomId: RoomId = 'ROOM_FRESH_CRIB'): void {
    this.isSkating = false;
    this.styleComboTier = 0;
    this.comboDecayTicks = 0;
    this.pendingPorchWalkNotice = false;
    this.resetTransientState(roomId);
  }

  public forcePorchWalkMode(): void {
    if (this.isSkating) {
      this.pendingPorchWalkNotice = true;
    }
    this.isSkating = false;
    this.z = 0;
    this.ollieElapsedMs = 0;
    this.ollieMomentum = { x: 0, y: 0 };
    this.bonkTimerMs = 0;
    this.activeRail = null;
    this.railScoreCarry = 0;
    this.parappaStep = 0;
    this.curbKickflipPrimed = false;
    this.styleComboTier = 0;
    this.comboDecayTicks = 0;
    this.moveState = 'WALK_IDLE';
  }

  public getStyleComboTier(roomId: RoomId, badgeActive: boolean): number {
    if (roomId === 'ROOM_DAD_PORCH' || !this.isSkating) {
      return 0;
    }
    const badgeFloor = badgeActive ? 1 : 0;
    return Math.max(badgeFloor, this.styleComboTier);
  }

  public step(
    dtSec: number,
    pos: Vec2,
    facing: Direction,
    inputVec: Vec2,
    input: InputSnapshot,
    room: RoomDefinition,
    save: SaveData,
  ): SkateStepOutcome {
    const sfxEvents: SfxId[] = [];
    let shadeEvent: ShadeWord | undefined;
    let tapeUnlocked: TapeId | undefined;
    let porchSkateBlocked = false;
    let hitCurbGapWhileAirborne = false;
    let hitCurbGapWhileGrounded = false;
    let wasOllieLandingFrame = false;
    let landedCurbKickflipPrimed = false;
    let nextPos = { ...pos };
    let nextFacing: Direction = facing;
    let moved: boolean;

    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return {
        pos: nextPos,
        facing: nextFacing,
        moved: false,
        sfxEvents,
        parappaPrompt: null,
      };
    }

    this.tickPopupAndCooldowns();

    const onPorch = room.id === 'ROOM_DAD_PORCH';
    if (onPorch && this.isSkating) {
      this.forcePorchWalkMode();
      this.stylePopup = { text: 'PORCH WALK MODE', ticksRemaining: 60 };
    }

    // Handle [K] SKATE toggle
    const canToggleSkate =
      this.moveState === 'WALK_IDLE' ||
      this.moveState === 'WALK_MOVE' ||
      this.moveState === 'SKATE_CRUISE';
    if (canToggleSkate && input.consumeJustPressed('SKATE')) {
      if (onPorch) {
        porchSkateBlocked = true;
        sfxEvents.push('SFX_MENU_CANCEL');
        shadeEvent = 'WAIT';
        this.stylePopup = { text: 'PORCH WALK MODE', ticksRemaining: 60 };
      } else if (this.isSkating) {
        this.isSkating = false;
        this.styleComboTier = 0;
        this.comboDecayTicks = 0;
        this.parappaStep = 0;
        this.curbKickflipPrimed = false;
        this.moveState = inputVec.x !== 0 || inputVec.y !== 0 ? 'WALK_MOVE' : 'WALK_IDLE';
        sfxEvents.push('SFX_EQUIP');
      } else {
        this.isSkating = true;
        this.styleComboTier = hasRadSonBadge(save) ? 1 : 0;
        this.comboDecayTicks = 180;
        this.moveState = 'SKATE_CRUISE';
        sfxEvents.push('SFX_EQUIP');
        if (this.styleComboTier > 0) {
          this.stylePopup = { text: 'RAD BADGE x2 READY!', ticksRemaining: 45 };
        }
      }
    }

    // Active WIPEOUT_BONK stun window (movement locked for 350 ms, 0 damage, anti-softlock cooldown)
    if (this.moveState === 'WIPEOUT_BONK') {
      this.bonkTimerMs -= dtSec * 1000;
      if (this.bonkTimerMs <= 0) {
        this.bonkTimerMs = 0;
        this.moveState = this.isSkating ? 'SKATE_CRUISE' : 'WALK_IDLE';
      }
      return {
        pos: nextPos,
        facing: nextFacing,
        moved: false,
        sfxEvents,
        shadeEvent,
        tapeUnlocked,
        porchSkateBlocked,
        parappaPrompt: null,
      };
    }

    // Decrement recovery cooldown only after WIPEOUT_BONK ends
    if (this.bonkCooldownMs > 0) {
      this.bonkCooldownMs = Math.max(0, this.bonkCooldownMs - dtSec * 1000);
    }

    // Active RAIL_GRIND traversal
    if (this.moveState === 'RAIL_GRIND' && this.activeRail !== null) {
      const grindResult = this.stepRailGrind(dtSec, nextPos, input, room, save);
      nextPos = grindResult.pos;
      nextFacing = grindResult.facing;
      moved = grindResult.moved;
      sfxEvents.push(...grindResult.sfxEvents);
      if (grindResult.shadeEvent !== undefined) {
        shadeEvent = grindResult.shadeEvent;
      }
      if (grindResult.tapeUnlocked !== undefined) {
        tapeUnlocked = grindResult.tapeUnlocked;
      }
      return {
        pos: nextPos,
        facing: nextFacing,
        moved,
        sfxEvents,
        shadeEvent,
        tapeUnlocked,
        porchSkateBlocked,
        parappaPrompt: null,
      };
    }

    // Check PaRappa rhythm pad in Neon Snowdin
    const onParappaPad =
      room.id === 'ROOM_NEON_SNOWDIN' && rectsOverlap(getPlayerAabb(nextPos), PARAPPA_PAD_RECT);
    if (!onParappaPad) {
      this.parappaStep = 0;
    }

    const trickPressed = input.consumeJustPressed('TRICK');

    // PaRappa pad combo handling when grounded in SKATE_CRUISE
    if (onParappaPad && this.isSkating && this.moveState === 'SKATE_CRUISE' && trickPressed) {
      const tier = this.getStyleComboTier(room.id, hasRadSonBadge(save));
      if (this.parappaStep === 0) {
        const pts = 150 * (1 + tier);
        save.styleScore += pts;
        this.styleComboTier = Math.min(5, tier + 1);
        this.comboDecayTicks = 240;
        this.stylePopup = { text: `KICK! RAD! +${pts}`, ticksRemaining: 45 };
        sfxEvents.push('SFX_KICKFLIP');
        shadeEvent = 'RAD!';
        this.parappaStep = 1;
      } else if (this.parappaStep === 1) {
        const pts = 150 * (1 + tier);
        save.styleScore += pts;
        this.styleComboTier = Math.min(5, tier + 1);
        this.comboDecayTicks = 240;
        this.stylePopup = { text: `PUNCH! TUBULAR! +${pts}`, ticksRemaining: 45 };
        sfxEvents.push('SFX_KICKFLIP');
        shadeEvent = 'COOL';
        this.parappaStep = 2;
      } else {
        const pts = 200 * (1 + tier);
        save.styleScore += pts;
        this.styleComboTier = Math.min(5, tier + 1);
        this.comboDecayTicks = 240;
        save.flags.parappaComboDone = true;
        this.stylePopup = { text: `ALL IN THE MIND! +${pts}`, ticksRemaining: 60 };
        sfxEvents.push('SFX_KICKFLIP', 'SFX_AIRHORN_TINY');
        shadeEvent = 'RAD!';
        this.parappaStep = 0;
        this.launchOllie(inputVec, nextFacing, tier, save, false);
      }
    } else if (trickPressed && !onParappaPad) {
      // Standard kickflip: strictly requires SKATE_CRUISE and grounded (z === 0)
      if (this.isSkating && this.moveState === 'SKATE_CRUISE' && this.z === 0) {
        const tier = this.getStyleComboTier(room.id, hasRadSonBadge(save));
        const points = 100 + tier * 50;
        save.styleScore += points;
        this.styleComboTier = Math.min(5, tier + 1);
        this.comboDecayTicks = 180;
        this.launchOllie(inputVec, nextFacing, tier, save, true);
        sfxEvents.push('SFX_KICKFLIP');
        shadeEvent = 'RAD!';
      }
      // Walk-mode TRICK and mid-air double-jump TRICK are intentionally ignored
    }

    // Update facing when moving on ground or initiating trick
    if ((inputVec.x !== 0 || inputVec.y !== 0) && this.moveState !== 'OLLIE_KICKFLIP') {
      nextFacing = resolveFacingFromVector(inputVec, nextFacing);
    }

    // Advance OLLIE_KICKFLIP arc
    let activeVec = inputVec;
    if (this.moveState === 'OLLIE_KICKFLIP') {
      this.ollieElapsedMs += dtSec * 1000;
      const u = Math.min(1, this.ollieElapsedMs / OLLIE_DURATION_MS);
      this.z = Math.max(1, Math.round(4 * OLLIE_PEAK_Z * u * (1 - u)));
      if (inputVec.x === 0 && inputVec.y === 0) {
        activeVec = this.ollieMomentum;
      } else {
        nextFacing = resolveFacingFromVector(inputVec, nextFacing);
      }
    } else {
      this.z = 0;
    }

    // Determine movement speed
    const speed = this.isSkating ? SKATE_SPEED_PX_PER_SEC : WALK_SPEED_PX_PER_SEC;
    const dx = activeVec.x * speed * dtSec;
    const dy = activeVec.y * speed * dtSec;

    const collision = moveWithCollision(nextPos, dx, dy, room, this.z, save);
    nextPos = collision.pos;
    moved = collision.moved;

    if (collision.hitCurbGap && this.z <= 0) {
      hitCurbGapWhileGrounded = true;
    }

    if (this.moveState === 'OLLIE_KICKFLIP' && this.z > 0) {
      if (this.isOverLowObstacle(nextPos, room)) {
        hitCurbGapWhileAirborne = true;
        this.curbKickflipPrimed = true;
      }
    }

    // Check RailPath latch while SKATE_CRUISE or descending OLLIE_KICKFLIP
    if (
      this.isSkating &&
      (this.moveState === 'SKATE_CRUISE' ||
        (this.moveState === 'OLLIE_KICKFLIP' && this.ollieElapsedMs >= 140))
    ) {
      const candidateRail = this.findMatchingRail(nextPos, room);
      if (candidateRail !== null) {
        this.latchOntoRail(candidateRail, activeVec, nextFacing, room.id, save, sfxEvents);
        if (
          candidateRail.id === 'rail_alley_neon' &&
          !save.unlockedTapes.includes('TAPE_02_SKATE_OR_BE_SK8D')
        ) {
          save.unlockedTapes.push('TAPE_02_SKATE_OR_BE_SK8D');
          tapeUnlocked = 'TAPE_02_SKATE_OR_BE_SK8D';
          shadeEvent = 'RAD!';
        }
        return {
          pos: { ...nextPos },
          facing: nextFacing,
          moved: true,
          sfxEvents,
          shadeEvent,
          tapeUnlocked,
          porchSkateBlocked,
          hitCurbGapWhileAirborne,
          hitCurbGapWhileGrounded,
          parappaPrompt: null,
        };
      }
    }

    // Complete OLLIE_KICKFLIP landing & anti-trap ejection
    if (this.moveState === 'OLLIE_KICKFLIP' && this.ollieElapsedMs >= OLLIE_DURATION_MS) {
      wasOllieLandingFrame = true;
      landedCurbKickflipPrimed = this.curbKickflipPrimed;
      this.ollieElapsedMs = 0;
      this.z = 0;
      this.curbKickflipPrimed = false;
      this.moveState = this.isSkating ? 'SKATE_CRUISE' : 'WALK_IDLE';
      nextPos = ejectFromLowObstacles(nextPos, room, save);
    }

    // Harmless WIPEOUT_BONK on solid impact at skate speed (>= 200 px/s) on ground
    const effectiveSpeed = Math.hypot(activeVec.x, activeVec.y) * speed;
    if (
      !wasOllieLandingFrame &&
      this.moveState === 'SKATE_CRUISE' &&
      collision.hitWall &&
      this.bonkCooldownMs <= 0 &&
      effectiveSpeed >= BONK_SPEED_THRESHOLD_PX_PER_SEC
    ) {
      this.moveState = 'WIPEOUT_BONK';
      this.bonkTimerMs = WIPEOUT_BONK_MS;
      this.bonkCooldownMs = BONK_COOLDOWN_MS;
      this.styleComboTier = hasRadSonBadge(save) ? 1 : 0;
      this.stylePopup = { text: 'OOF!', ticksRemaining: 30 };
      sfxEvents.push('SFX_WIPEOUT_BONK');
      shadeEvent = 'OOF!';

      const prevWipeouts =
        typeof save.flags.skateWipeouts === 'number' ? save.flags.skateWipeouts : 0;
      save.flags.skateWipeouts = prevWipeouts + 1;

      const bounceCandidate: Vec2 = {
        x: nextPos.x + collision.hitNormal.x * BONK_BOUNCE_PX,
        y: nextPos.y + collision.hitNormal.y * BONK_BOUNCE_PX,
      };
      const clampedBounce = clampPosToRoomBounds(bounceCandidate, room);
      if (isPositionWalkable(clampedBounce, room, 0, save)) {
        nextPos = clampedBounce;
      }
    } else if (!this.isSkating) {
      this.moveState = activeVec.x !== 0 || activeVec.y !== 0 ? 'WALK_MOVE' : 'WALK_IDLE';
    }

    const parappaPrompt =
      onParappaPad && this.isSkating
        ? {
            label: PARAPPA_STEPS[this.parappaStep],
            x: PARAPPA_PAD_RECT.x + PARAPPA_PAD_RECT.w / 2,
            y: PARAPPA_PAD_RECT.y - 12,
          }
        : null;

    return {
      pos: nextPos,
      facing: nextFacing,
      moved,
      sfxEvents,
      shadeEvent,
      tapeUnlocked,
      porchSkateBlocked,
      hitCurbGapWhileAirborne,
      hitCurbGapWhileGrounded,
      landedCurbKickflipPrimed,
      parappaPrompt,
    };
  }

  private launchOllie(
    inputVec: Vec2,
    facing: Direction,
    tierBeforeTrick: number,
    _save: SaveData,
    setPopup: boolean,
  ): void {
    this.moveState = 'OLLIE_KICKFLIP';
    this.ollieElapsedMs = 0;
    this.z = 1;
    this.curbKickflipPrimed = false;
    this.ollieMomentum =
      inputVec.x !== 0 || inputVec.y !== 0 ? { ...inputVec } : directionToUnitVector(facing);
    if (setPopup) {
      this.stylePopup = {
        text: tierBeforeTrick > 0 ? 'RAD BADGE KICKFLIP!' : 'KICKFLIP!',
        ticksRemaining: 45,
      };
    }
  }

  private stepRailGrind(
    dtSec: number,
    pos: Vec2,
    input: InputSnapshot,
    room: RoomDefinition,
    save: SaveData,
  ): {
    pos: Vec2;
    facing: Direction;
    moved: boolean;
    sfxEvents: SfxId[];
    shadeEvent?: ShadeWord | undefined;
    tapeUnlocked?: TapeId | undefined;
  } {
    const rail = this.activeRail;
    if (rail === null) {
      this.moveState = 'SKATE_CRUISE';
      this.z = 0;
      return { pos, facing: 'right', moved: false, sfxEvents: [] };
    }

    const sfxEvents: SfxId[] = [];
    let shadeEvent: ShadeWord | undefined;
    let tapeUnlocked: TapeId | undefined;

    if (input.consumeJustPressed('TRICK')) {
      this.railCooldownTicks.set(rail.id, RAIL_COOLDOWN_TICKS);
      this.activeRail = null;
      const dirVec: Vec2 =
        rail.axis === 'horizontal' ? { x: this.railDir, y: 0 } : { x: 0, y: this.railDir };
      const hopFacing = resolveFacingFromVector(dirVec, 'right');
      const tier = this.getStyleComboTier(room.id, hasRadSonBadge(save));
      save.styleScore += 100 + tier * 50;
      this.styleComboTier = Math.min(5, tier + 1);
      this.launchOllie(dirVec, hopFacing, tier, save, true);
      sfxEvents.push('SFX_KICKFLIP');
      shadeEvent = 'RAD!';
      return { pos, facing: hopFacing, moved: true, sfxEvents, shadeEvent, tapeUnlocked };
    }

    const stepPx = RAIL_GRIND_SPEED_PX_PER_SEC * dtSec * this.railDir;
    const tier = this.getStyleComboTier(room.id, hasRadSonBadge(save));
    this.railScoreCarry += 30 * (1 + tier * 0.5) * dtSec;
    const wholePoints = Math.floor(this.railScoreCarry);
    if (wholePoints > 0) {
      save.styleScore += wholePoints;
      this.railScoreCarry -= wholePoints;
    }
    this.stylePopup = { text: 'RAIL GRIND!', ticksRemaining: 10 };

    if (rail.id === 'rail_alley_neon') {
      save.flags.alleyRailCleared = true;
      if (!save.unlockedTapes.includes('TAPE_02_SKATE_OR_BE_SK8D')) {
        save.unlockedTapes.push('TAPE_02_SKATE_OR_BE_SK8D');
        tapeUnlocked = 'TAPE_02_SKATE_OR_BE_SK8D';
        shadeEvent = 'RAD!';
      }
    }

    if (rail.axis === 'horizontal') {
      const minX = Math.min(rail.start.x, rail.end.x);
      const maxX = Math.max(rail.start.x, rail.end.x);
      const nextX = pos.x + stepPx;
      const facing: Direction = this.railDir > 0 ? 'right' : 'left';
      if (nextX > maxX || nextX < minX) {
        const exitX = nextX > maxX ? maxX + 2 : minX - 2;
        this.railCooldownTicks.set(rail.id, RAIL_COOLDOWN_TICKS);
        this.activeRail = null;
        this.moveState = 'SKATE_CRUISE';
        this.z = 0;
        const clampedExit = clampPosToRoomBounds({ x: exitX, y: rail.start.y }, room);
        return { pos: clampedExit, facing, moved: true, sfxEvents, shadeEvent, tapeUnlocked };
      }
      return {
        pos: { x: nextX, y: rail.start.y },
        facing,
        moved: true,
        sfxEvents,
        shadeEvent,
        tapeUnlocked,
      };
    }

    const minY = Math.min(rail.start.y, rail.end.y);
    const maxY = Math.max(rail.start.y, rail.end.y);
    const nextY = pos.y + stepPx;
    const facing: Direction = this.railDir > 0 ? 'down' : 'up';
    if (nextY > maxY || nextY < minY) {
      const exitY = nextY > maxY ? maxY + 2 : minY - 2;
      this.railCooldownTicks.set(rail.id, RAIL_COOLDOWN_TICKS);
      this.activeRail = null;
      this.moveState = 'SKATE_CRUISE';
      this.z = 0;
      const clampedExit = clampPosToRoomBounds({ x: rail.start.x, y: exitY }, room);
      return { pos: clampedExit, facing, moved: true, sfxEvents, shadeEvent, tapeUnlocked };
    }
    return {
      pos: { x: rail.start.x, y: nextY },
      facing,
      moved: true,
      sfxEvents,
      shadeEvent,
      tapeUnlocked,
    };
  }

  private findMatchingRail(pos: Vec2, room: RoomDefinition): RailPath | null {
    for (const rail of room.rails) {
      const cooldown = this.railCooldownTicks.get(rail.id) ?? 0;
      if (cooldown > 0) {
        continue;
      }
      if (rail.axis === 'horizontal') {
        const minX = Math.min(rail.start.x, rail.end.x);
        const maxX = Math.max(rail.start.x, rail.end.x);
        if (
          pos.x >= minX &&
          pos.x <= maxX &&
          Math.abs(pos.y - rail.start.y) <= RAIL_LATCH_RADIUS_PX
        ) {
          return rail;
        }
      } else {
        const minY = Math.min(rail.start.y, rail.end.y);
        const maxY = Math.max(rail.start.y, rail.end.y);
        if (
          pos.y >= minY &&
          pos.y <= maxY &&
          Math.abs(pos.x - rail.start.x) <= RAIL_LATCH_RADIUS_PX
        ) {
          return rail;
        }
      }
    }
    return null;
  }

  private latchOntoRail(
    rail: RailPath,
    inputVec: Vec2,
    facing: Direction,
    roomId: RoomId,
    save: SaveData,
    sfxEvents: SfxId[],
  ): void {
    this.activeRail = rail;
    this.moveState = 'RAIL_GRIND';
    this.z = RAIL_GRIND_Z;
    this.ollieElapsedMs = 0;
    this.curbKickflipPrimed = false;
    this.railScoreCarry = 0;
    this.comboDecayTicks = 180;
    this.styleComboTier = Math.max(this.getStyleComboTier(roomId, hasRadSonBadge(save)), 1);

    if (rail.axis === 'horizontal') {
      if (inputVec.x !== 0) {
        this.railDir = inputVec.x > 0 ? 1 : -1;
      } else {
        this.railDir = facing === 'left' ? -1 : 1;
      }
    } else if (inputVec.y !== 0) {
      this.railDir = inputVec.y > 0 ? 1 : -1;
    } else {
      this.railDir = facing === 'up' ? -1 : 1;
    }

    if (rail.id === 'rail_alley_neon') {
      save.flags.alleyRailCleared = true;
    }
    sfxEvents.push('SFX_RAIL_GRIND');
    this.stylePopup = { text: 'RAIL GRIND!', ticksRemaining: 12 };
  }

  private isOverLowObstacle(pos: Vec2, room: RoomDefinition): boolean {
    const aabb = getPlayerAabb(pos);
    const minCol = Math.floor(aabb.x / room.tileSize);
    const maxCol = Math.floor((aabb.x + aabb.w - 0.0001) / room.tileSize);
    const minRow = Math.floor(aabb.y / room.tileSize);
    const maxRow = Math.floor((aabb.y + aabb.h - 0.0001) / room.tileSize);
    for (let row = minRow; row <= maxRow; row += 1) {
      for (let col = minCol; col <= maxCol; col += 1) {
        const tile = getTileAt(room, col, row);
        if (tile === 'CURB_GAP' || tile === 'HAZARD_CONE') {
          return true;
        }
      }
    }
    return false;
  }

  private tickPopupAndCooldowns(): void {
    if (this.stylePopup !== null) {
      const nextTicks = this.stylePopup.ticksRemaining - 1;
      if (nextTicks <= 0) {
        this.stylePopup = null;
      } else {
        this.stylePopup = { text: this.stylePopup.text, ticksRemaining: nextTicks };
      }
    }

    if (this.comboDecayTicks > 0 && this.moveState !== 'RAIL_GRIND') {
      this.comboDecayTicks -= 1;
      if (this.comboDecayTicks <= 0) {
        this.styleComboTier = 0;
      }
    }

    for (const [railId, ticks] of this.railCooldownTicks.entries()) {
      if (ticks <= 1) {
        this.railCooldownTicks.delete(railId);
      } else {
        this.railCooldownTicks.set(railId, ticks - 1);
      }
    }
  }
}
