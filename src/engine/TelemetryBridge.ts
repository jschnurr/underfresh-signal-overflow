import type {
  EnemyId,
  FreshDebugBridge,
  FreshStateSnapshot,
  ItemId,
  MetaData,
  RoomId,
  SaveData,
} from '../types/game.js';
import { isEnemyId, isItemId, isRoomId } from './constants.js';
import { createDefaultMetaData, createDefaultSaveData } from './SaveManager.js';

export interface TelemetryHost {
  __FRESH_STATE__?: FreshStateSnapshot | undefined;
  __FRESH_DEBUG__?: FreshDebugBridge | undefined;
}

export interface SnapshotOverrides {
  corruptedRecovered?: boolean | undefined;
  saveExists?: boolean | undefined;
  seed?: number | undefined;
  tick?: number | undefined;
}

export function cloneAndFreeze<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    const arrCopy: unknown[] = value.map((item: unknown) => cloneAndFreeze(item));
    return Object.freeze(arrCopy) as T;
  }

  const copy: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value)) {
    copy[key] = cloneAndFreeze(val);
  }
  return Object.freeze(copy) as T;
}

export function createInitialSnapshot(
  save: SaveData = createDefaultSaveData(),
  meta: MetaData = createDefaultMetaData(),
  overrides?: SnapshotOverrides,
): FreshStateSnapshot {
  return {
    appMode: 'TITLE_SCREEN',
    roomId: save.roomId,
    tick: overrides?.tick ?? 0,
    seed: overrides?.seed ?? 0x27021995,
    player: {
      x: save.x,
      y: save.y,
      facing: save.facing,
      moveState: 'WALK_IDLE',
      hp: save.hp,
      maxHp: save.maxHp,
      lv: save.lv,
      styleScore: save.styleScore,
      isSkating: false,
    },
    shadesWord: 'YOLO',
    dialogue: {
      open: false,
      speaker: null,
      text: '',
      censoredCount: 0,
      uncensoredOverride: false,
    },
    battle: {
      active: false,
      phase: null,
      enemyId: null,
      enemyHp: 0,
      enemyMaxHp: 0,
      enemyMercy: 0,
      canSpare: false,
      soulMode: 'RED',
      soulPos: { x: 320, y: 315 },
      waveActive: false,
      karma: 0,
    },
    audio: {
      unlocked: false,
      contextState: 'uninitialized',
      currentTrackId: null,
      currentTime: 0,
      analyserEnergy: 0,
      muted: meta.settings.muted,
      lastSfxId: null,
    },
    dadState: {
      ...save.dadState,
      jokesHeard: [...save.dadState.jokesHeard],
    },
    saveSummary: {
      exists: overrides?.saveExists ?? false,
      corruptedRecovered: overrides?.corruptedRecovered ?? false,
      weaponId: save.weaponId,
      armorId: save.armorId,
      inventory: [...save.inventory],
      unlockedTapes: [...save.unlockedTapes],
      collectibles: [...save.collectibles],
      sparedCount: save.sparedCount,
      bonkedCount: save.bonkedCount,
      maskCrack: save.maskCrack,
    },
    meta: {
      resetCount: meta.resetCount,
      endingsSeen: [...meta.endingsSeen],
      dadRemembered: meta.dadRemembered,
    },
    settings: { ...meta.settings },
  };
}

export class TelemetryBridge {
  private readonly host: TelemetryHost | null;
  private snapshot: FreshStateSnapshot;
  private debugHandlers: FreshDebugBridge | null = null;
  private debugProxy: FreshDebugBridge | null = null;

  constructor(host?: TelemetryHost | null) {
    if (host === undefined) {
      this.host = typeof window !== 'undefined' ? window : null;
    } else {
      this.host = host;
    }
    this.snapshot = cloneAndFreeze(createInitialSnapshot());
  }

  public attach(initialSnapshot: FreshStateSnapshot, debugHandlers: FreshDebugBridge): void {
    this.snapshot = cloneAndFreeze(initialSnapshot);
    this.debugHandlers = debugHandlers;

    const proxy: FreshDebugBridge = Object.freeze({
      setSeed: (seed: number): void => {
        if (!Number.isFinite(seed)) {
          throw new RangeError('setSeed requires a finite number');
        }
        this.debugHandlers?.setSeed(seed);
      },
      warp: (roomId: RoomId, x?: number, y?: number): void => {
        if (!isRoomId(roomId)) {
          throw new RangeError(`Invalid roomId for warp: ${String(roomId)}`);
        }
        if (x !== undefined && !Number.isFinite(x)) {
          throw new RangeError('warp x must be finite');
        }
        if (y !== undefined && !Number.isFinite(y)) {
          throw new RangeError('warp y must be finite');
        }
        this.debugHandlers?.warp(roomId, x, y);
      },
      setHp: (hp: number): void => {
        if (!Number.isFinite(hp)) {
          throw new RangeError('setHp requires a finite number');
        }
        this.debugHandlers?.setHp(hp);
      },
      unlockAllTapes: (): void => {
        this.debugHandlers?.unlockAllTapes();
      },
      triggerEncounter: (enemyId: EnemyId): void => {
        if (!isEnemyId(enemyId)) {
          throw new RangeError(`Invalid enemyId for triggerEncounter: ${String(enemyId)}`);
        }
        this.debugHandlers?.triggerEncounter(enemyId);
      },
      grantItem: (itemId: ItemId): void => {
        if (!isItemId(itemId)) {
          throw new RangeError(`Invalid itemId for grantItem: ${String(itemId)}`);
        }
        this.debugHandlers?.grantItem(itemId);
      },
      getSnapshot: (): FreshStateSnapshot => this.snapshot,
    });

    this.debugProxy = proxy;

    if (this.host !== null) {
      Object.defineProperty(this.host, '__FRESH_STATE__', {
        configurable: true,
        enumerable: true,
        get: () => this.snapshot,
      });
      Object.defineProperty(this.host, '__FRESH_DEBUG__', {
        configurable: true,
        enumerable: true,
        value: proxy,
        writable: false,
      });
    }
  }

  public updateSnapshot(snapshot: FreshStateSnapshot): void {
    this.snapshot = cloneAndFreeze(snapshot);
  }

  public getSnapshot(): FreshStateSnapshot {
    return this.snapshot;
  }

  public setDebugHandlers(handlers: FreshDebugBridge): void {
    this.debugHandlers = handlers;
  }

  public getDebugProxy(): FreshDebugBridge | null {
    return this.debugProxy;
  }

  public detach(): void {
    if (this.host !== null) {
      Reflect.deleteProperty(this.host, '__FRESH_STATE__');
      Reflect.deleteProperty(this.host, '__FRESH_DEBUG__');
    }
    this.debugHandlers = null;
    this.debugProxy = null;
  }
}
