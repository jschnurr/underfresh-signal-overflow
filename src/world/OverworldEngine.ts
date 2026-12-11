import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../engine/constants.js';
import { validatePorchDiscovery } from '../lore/dadJokes.js';
import type { AppMode, Direction, InputSnapshot, RoomId, SaveData, Vec2 } from '../types/game.js';
import type {
  BoomboxTuneResult,
  IWorldEngine,
  OverworldRenderSnapshot,
  PlayerMoveState,
  RoomDefinition,
  WorldEntitySnapshot,
  WorldInteractable,
  WorldUpdateResult,
} from '../types/world.js';
import {
  ERROR_HAPHEPHOBIA_COOLDOWN_TICKS,
  ERROR_HAPHEPHOBIA_RADIUS_PX,
  FM_DEFAULT_MHZ,
} from './constants.js';
import {
  activateWorldInteractable,
  executeBoomboxTune,
  stepFmFrequency,
  unlockTapeId,
} from './interactables.js';
import {
  clampFrameDt,
  clampPosToRoomBounds,
  computeClampedCamera,
  findFacingInteractable,
  getPlayerAabb,
  normalizeMovementInput,
  rectsOverlap,
  sortEntitiesByY,
} from './physics.js';
import {
  ALLEY_CURB_GAP_WARP_ID,
  ROOM_FRESH_CRIB,
  getRoomDefinition,
  isAtAlleyConePosition,
} from './rooms.js';
import { SkatePhysicsController, hasRadSonBadge } from './skatePhysics.js';

export class OverworldEngine implements IWorldEngine {
  private currentRoom: RoomDefinition = ROOM_FRESH_CRIB;
  private playerPos: Vec2 = { ...ROOM_FRESH_CRIB.defaultSpawn };
  private facing: Direction = 'down';
  private appMode: AppMode = 'OVERWORLD';
  private boomboxFreqMhz = FM_DEFAULT_MHZ;
  private lastStyleScore = 0;
  private lastHasBadge = false;
  private lastFlags: Readonly<Record<string, boolean | number>> = {};
  private activeTarget: WorldInteractable | null = null;
  private activePrompt: { label: string; x: number; y: number } | null = null;
  private errorHaphephobiaCooldownTicks = 0;
  private readonly skate = new SkatePhysicsController();

  constructor(initialSave?: SaveData) {
    if (initialSave !== undefined) {
      this.syncFromSave(initialSave);
    } else {
      this.loadRoom('ROOM_FRESH_CRIB', ROOM_FRESH_CRIB.defaultSpawn, 'down');
    }
  }

  public setAppMode(mode: AppMode): void {
    this.appMode = mode;
  }

  public getAppMode(): AppMode {
    return this.appMode;
  }

  public isFrozen(): boolean {
    return this.appMode !== 'OVERWORLD';
  }

  public getCurrentRoom(): RoomDefinition {
    return this.currentRoom;
  }

  public getBoomboxFrequency(): number {
    return this.boomboxFreqMhz;
  }

  public stepBoomboxFrequency(deltaMhz: number): number {
    this.boomboxFreqMhz = stepFmFrequency(this.boomboxFreqMhz, deltaMhz);
    return this.boomboxFreqMhz;
  }

  public getStyleComboTier(save?: SaveData): number {
    const badgeActive = save !== undefined ? hasRadSonBadge(save) : this.lastHasBadge;
    return this.skate.getStyleComboTier(this.currentRoom.id, badgeActive);
  }

  public isAtAlleyCone(): boolean {
    return isAtAlleyConePosition(this.currentRoom.id, this.playerPos);
  }

  public resetTransientState(): void {
    this.boomboxFreqMhz = FM_DEFAULT_MHZ;
    this.skate.resetAllState(this.currentRoom.id);
    this.activeTarget = null;
    this.activePrompt = null;
    this.errorHaphephobiaCooldownTicks = 0;
  }

  public syncFromSave(save: SaveData): void {
    this.lastStyleScore = save.styleScore;
    this.lastHasBadge = hasRadSonBadge(save);
    this.lastFlags = { ...save.flags };
    this.boomboxFreqMhz = FM_DEFAULT_MHZ;
    this.loadRoom(save.roomId, { x: save.x, y: save.y }, save.facing);
    this.skate.resetAllState(this.currentRoom.id);
    this.errorHaphephobiaCooldownTicks = 0;
  }

  public loadRoom(roomId: RoomId, spawn?: Vec2, facing?: Direction): void {
    const room = getRoomDefinition(roomId);
    const desiredSpawn = spawn ?? room.defaultSpawn;
    this.currentRoom = room;
    this.playerPos = clampPosToRoomBounds(desiredSpawn, room);
    this.facing = facing ?? 'down';
    this.skate.resetTransientState(room.id);
    this.activeTarget = null;
    this.activePrompt = null;
    this.errorHaphephobiaCooldownTicks = 0;
  }

  public update(
    dtSec: number,
    input: InputSnapshot,
    save: SaveData,
    appMode: AppMode = this.appMode,
  ): WorldUpdateResult {
    if (appMode !== 'OVERWORLD') {
      return {
        moved: false,
        sfxEvents: [],
      };
    }

    const dt = clampFrameDt(dtSec);
    if (dt <= 0) {
      return {
        moved: false,
        sfxEvents: [],
      };
    }
    save.playtimeSec += dt;
    save.flags[`visited_${this.currentRoom.id}`] = true;

    const inputVec = normalizeMovementInput(input);
    const skateStep = this.skate.step(
      dt,
      this.playerPos,
      this.facing,
      inputVec,
      input,
      this.currentRoom,
      save,
    );

    this.playerPos = skateStep.pos;
    this.facing = skateStep.facing;
    save.roomId = this.currentRoom.id;
    save.x = this.playerPos.x;
    save.y = this.playerPos.y;
    save.facing = this.facing;
    this.lastStyleScore = save.styleScore;
    this.lastHasBadge = hasRadSonBadge(save);
    this.lastFlags = { ...save.flags };

    const result: WorldUpdateResult = {
      moved: skateStep.moved,
      sfxEvents: [...skateStep.sfxEvents],
    };

    if (skateStep.shadeEvent !== undefined) {
      result.shadeEvent = skateStep.shadeEvent;
    }
    if (skateStep.tapeUnlocked !== undefined) {
      result.tapeUnlocked = skateStep.tapeUnlocked;
    }

    const camera = this.getCameraPosition();
    const anchorScreenY = Math.round(this.playerPos.y - camera.y);

    if (
      this.currentRoom.id === 'ROOM_DAD_PORCH' &&
      (skateStep.porchSkateBlocked === true || this.skate.pendingPorchWalkNotice)
    ) {
      this.skate.pendingPorchWalkNotice = false;
      result.dialogueTrigger = {
        scriptId: 'dlg_porch_walk_guard',
        speaker: 'NARRATOR',
        anchorScreenY,
      };
      result.shadeEvent ??= 'WAIT';
    } else if (this.currentRoom.id !== 'ROOM_DAD_PORCH') {
      this.skate.pendingPorchWalkNotice = false;
    }

    // Check warp zone triggers
    const playerAabb = getPlayerAabb(this.playerPos);
    for (const warp of this.currentRoom.warps) {
      if (!rectsOverlap(playerAabb, warp.rect)) {
        continue;
      }

      if (warp.id === ALLEY_CURB_GAP_WARP_ID) {
        const airborneKickflip =
          this.skate.moveState === 'OLLIE_KICKFLIP' ||
          this.skate.z > 0 ||
          skateStep.landedCurbKickflipPrimed === true;
        if (!airborneKickflip) {
          continue;
        }
        const hasCassetteNote =
          Boolean(save.flags.clue1CassetteNote) ||
          save.collectibles.includes('COLLECT_CASSETTE_VOL3_NOTE');
        const hasNpcWhispers =
          Boolean(save.flags.clue2AlphysFm) || Boolean(save.flags.clue3GenoPorchlight);
        const discovery = validatePorchDiscovery({
          method: 'ALLEY_KICKFLIP',
          hasCassetteNote,
          hasNpcWhispers,
          atAlleyCone: true,
          didKickflip: true,
        });
        if (discovery.unlocked) {
          save.dadState.discovered = true;
          save.flags.porchUnlocked = true;
          const newlyUnlocked = unlockTapeId(save, 'TAPE_05_PORCH_LIGHT');
          if (newlyUnlocked !== undefined) {
            result.tapeUnlocked = newlyUnlocked;
          }
          save.activeTapeId = 'TAPE_05_PORCH_LIGHT';

          const fromRoom = this.currentRoom.id;
          this.loadRoom(warp.targetRoom, warp.targetSpawn, warp.targetFacing);
          this.skate.pendingPorchWalkNotice = false;
          save.roomId = this.currentRoom.id;
          save.x = this.playerPos.x;
          save.y = this.playerPos.y;
          save.facing = this.facing;
          this.lastFlags = { ...save.flags };

          result.roomChanged = {
            from: fromRoom,
            to: warp.targetRoom,
            spawn: { ...this.playerPos },
            facing: this.facing,
            transitionKind: warp.transitionKind,
          };
          result.sfxEvents.push(...discovery.sfxEvents);
          result.shadeEvent = discovery.shadeWord;
          result.dialogueTrigger = {
            scriptId: 'dlg_porch_walk_guard',
            speaker: 'NARRATOR',
            anchorScreenY: Math.round(this.playerPos.y - this.getCameraPosition().y),
          };
          return result;
        }
        continue;
      }

      if (warp.requiredFlag !== undefined && save.flags[warp.requiredFlag] !== true) {
        continue;
      }

      const fromRoom = this.currentRoom.id;
      const wasSkatingBeforeWarp = this.skate.isSkating;
      this.loadRoom(warp.targetRoom, warp.targetSpawn, warp.targetFacing);
      save.roomId = this.currentRoom.id;
      save.x = this.playerPos.x;
      save.y = this.playerPos.y;
      save.facing = this.facing;

      result.roomChanged = {
        from: fromRoom,
        to: warp.targetRoom,
        spawn: { ...this.playerPos },
        facing: this.facing,
        transitionKind: warp.transitionKind,
      };
      result.sfxEvents.push(warp.transitionKind === 'POOF' ? 'SFX_POOF' : 'SFX_MENU_MOVE');
      if (warp.targetRoom === 'ROOM_DAD_PORCH' && wasSkatingBeforeWarp) {
        this.skate.pendingPorchWalkNotice = false;
        result.dialogueTrigger = {
          scriptId: 'dlg_porch_walk_guard',
          speaker: 'NARRATOR',
          anchorScreenY: Math.round(this.playerPos.y - this.getCameraPosition().y),
        };
      }
      return result;
    }

    // Error!Sans < 48 px haphephobia proximity check in Anti-Void
    if (this.errorHaphephobiaCooldownTicks > 0) {
      this.errorHaphephobiaCooldownTicks -= 1;
    }
    if (
      this.currentRoom.id === 'ROOM_ANTI_VOID' &&
      this.errorHaphephobiaCooldownTicks <= 0 &&
      save.flags.defeated_ENEMY_ERROR_SANS !== true &&
      result.dialogueTrigger === undefined
    ) {
      const errorNpc = this.currentRoom.interactables.find(
        (item) => item.id === 'antivoid_error_sans',
      );
      if (errorNpc !== undefined) {
        const dist = Math.hypot(
          this.playerPos.x - errorNpc.pos.x,
          this.playerPos.y - errorNpc.pos.y,
        );
        if (dist < ERROR_HAPHEPHOBIA_RADIUS_PX) {
          this.errorHaphephobiaCooldownTicks = ERROR_HAPHEPHOBIA_COOLDOWN_TICKS;
          result.sfxEvents.push('SFX_ERROR_GLITCH');
          result.shadeEvent = 'OOPS';
          result.dialogueTrigger = {
            scriptId: 'dlg_error_haphephobia_proximity',
            speaker: 'ERROR',
            anchorScreenY,
          };
        }
      }
    }

    // Facing-cone interactable prompt + [Z] / CONFIRM activation
    this.activeTarget = findFacingInteractable(
      this.playerPos,
      this.facing,
      this.currentRoom.interactables,
      save,
    );

    if (skateStep.parappaPrompt !== null) {
      this.activePrompt = skateStep.parappaPrompt;
    } else if (this.activeTarget !== null) {
      this.activePrompt = {
        label: this.activeTarget.label,
        x: this.activeTarget.pos.x,
        y: this.activeTarget.bounds.y - 8,
      };
    } else {
      this.activePrompt = null;
    }

    if (
      input.consumeJustPressed('CONFIRM') &&
      this.activeTarget !== null &&
      result.dialogueTrigger === undefined
    ) {
      const activation = activateWorldInteractable(
        this.activeTarget,
        this.currentRoom.id,
        this.playerPos,
        camera,
        save,
      );
      result.sfxEvents.push(...activation.sfxEvents);
      if (activation.dialogueTrigger !== undefined) {
        result.dialogueTrigger = activation.dialogueTrigger;
      }
      if (activation.encounterTrigger !== undefined) {
        result.encounterTrigger = activation.encounterTrigger;
      }
      if (activation.saveStarTriggered !== undefined) {
        result.saveStarTriggered = activation.saveStarTriggered;
      }
      if (activation.dadHangoutTrigger !== undefined) {
        result.dadHangoutTrigger = activation.dadHangoutTrigger;
      }
      if (activation.collectibleGranted !== undefined) {
        result.collectibleGranted = activation.collectibleGranted;
      }
      if (activation.tapeUnlocked !== undefined) {
        result.tapeUnlocked = activation.tapeUnlocked;
      }
      if (activation.endingTriggered !== undefined) {
        result.endingTriggered = activation.endingTriggered;
      }
      if (activation.shadeEvent !== undefined) {
        result.shadeEvent = activation.shadeEvent;
      }
      this.lastFlags = { ...save.flags };
    }

    return result;
  }

  public tuneBoomboxFrequency(freqFm: number, save: SaveData): BoomboxTuneResult {
    const exec = executeBoomboxTune(freqFm, this.currentRoom.id, this.playerPos, save);
    this.boomboxFreqMhz = exec.clampedFreq;

    if (exec.discoveredNow) {
      this.loadRoom('ROOM_DAD_PORCH');
      save.roomId = this.currentRoom.id;
      save.x = this.playerPos.x;
      save.y = this.playerPos.y;
      save.facing = this.facing;
      this.lastFlags = { ...save.flags };
    }

    return exec.result;
  }

  public getCameraPosition(viewWidth = LOGICAL_WIDTH, viewHeight = LOGICAL_HEIGHT): Vec2 {
    const widthPx = this.currentRoom.widthTiles * this.currentRoom.tileSize;
    const heightPx = this.currentRoom.heightTiles * this.currentRoom.tileSize;
    return computeClampedCamera(this.playerPos, widthPx, heightPx, viewWidth, viewHeight);
  }

  public getRenderSnapshot(): OverworldRenderSnapshot {
    const widthPx = this.currentRoom.widthTiles * this.currentRoom.tileSize;
    const heightPx = this.currentRoom.heightTiles * this.currentRoom.tileSize;

    const rawEntities: WorldEntitySnapshot[] = [];
    for (const item of this.currentRoom.interactables) {
      if (item.requiredFlag !== undefined && this.lastFlags[item.requiredFlag] !== true) {
        continue;
      }
      rawEntities.push({
        id: item.id,
        kind: item.kind,
        label: item.label,
        spriteKey: item.spriteKey,
        x: item.bounds.x,
        y: item.bounds.y,
        w: item.bounds.w,
        h: item.bounds.h,
        facing: 'down',
        highlighted: this.activeTarget?.id === item.id,
      });
    }

    const sortedEntities = sortEntitiesByY(rawEntities);

    return {
      roomId: this.currentRoom.id,
      theme: this.currentRoom.theme,
      widthPx,
      heightPx,
      tileSize: this.currentRoom.tileSize,
      tiles: this.currentRoom.tiles,
      rails: this.currentRoom.rails,
      entities: sortedEntities,
      activePrompt: this.activePrompt !== null ? { ...this.activePrompt } : null,
      stylePopup: this.skate.stylePopup !== null ? { ...this.skate.stylePopup } : null,
    };
  }

  public getPlayerState(): {
    x: number;
    y: number;
    z: number;
    facing: Direction;
    moveState: PlayerMoveState;
    isSkating: boolean;
    styleScore: number;
    activePrompt: string | null;
  } {
    return {
      x: this.playerPos.x,
      y: this.playerPos.y,
      z: this.skate.z,
      facing: this.facing,
      moveState: this.skate.moveState,
      isSkating: this.skate.isSkating,
      styleScore: this.lastStyleScore,
      activePrompt: this.activePrompt?.label ?? null,
    };
  }
}
