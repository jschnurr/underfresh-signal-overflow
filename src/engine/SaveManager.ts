import type {
  CollectibleId,
  DadState,
  EndingId,
  ItemId,
  JokeId,
  MetaData,
  SaveData,
  SettingsData,
  TapeId,
} from '../types/game.js';
import {
  MAX_BOX_SLOTS,
  MAX_INVENTORY_SLOTS,
  META_STORAGE_KEY,
  SAVE_STORAGE_KEY,
  isArmorId,
  isCollectibleId,
  isDirection,
  isEndingId,
  isItemId,
  isJokeId,
  isRoomId,
  isSpareColor,
  isTapeId,
  isTextSpeed,
  isTouchControlsMode,
  isWeaponId,
} from './constants.js';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LoadSaveResult {
  data: SaveData | null;
  recoveredFromCorruption: boolean;
  errorMessage: string | null;
}

export interface LoadMetaResult {
  data: MetaData;
  recoveredFromCorruption: boolean;
  errorMessage: string | null;
}

export interface ResetOptions {
  recordEnding?: EndingId | undefined;
  preserveDadRemembered?: boolean | undefined;
}

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return false;
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      return false;
    }
  }
  return true;
}

function hasForbiddenRawKey(jsonText: string): boolean {
  return (
    jsonText.includes('"__proto__"') ||
    jsonText.includes('"constructor"') ||
    jsonText.includes('"prototype"')
  );
}

function isFiniteNonNeg(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isFiniteIntNonNeg(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function dedupeArray<T>(items: readonly T[]): T[] {
  return [...new Set(items)];
}

function sanitizeFiniteNumber(value: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return value === 0 ? 0 : value;
}

function sanitizeNonNegNumber(value: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, value);
}

function sanitizeNonNegInt(value: number, fallback: number, min = 0): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(min, Math.trunc(value));
}

function cloneSaveData(save: SaveData): SaveData {
  return {
    ...save,
    inventory: [...save.inventory],
    dimensionalBox: [...save.dimensionalBox],
    unlockedTapes: [...save.unlockedTapes],
    collectibles: [...save.collectibles],
    flags: { ...save.flags },
    dadState: {
      ...save.dadState,
      jokesHeard: [...save.dadState.jokesHeard],
    },
  };
}

function cloneMetaData(meta: MetaData): MetaData {
  return {
    ...meta,
    endingsSeen: [...meta.endingsSeen],
    settings: { ...meta.settings },
  };
}

export function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, value));
}

export function getDefaultSettings(): SettingsData {
  return {
    crt: true,
    shake: true,
    reducedMotion: false,
    spareColor: 'yellow',
    touchControls: 'auto',
    textSpeed: 'normal',
    masterVol: 0.8,
    bgmVol: 0.7,
    sfxVol: 0.85,
    voiceVol: 0.8,
    muted: false,
  };
}

export function createDefaultSaveData(): SaveData {
  return {
    version: 1,
    roomId: 'ROOM_FRESH_CRIB',
    x: 320,
    y: 240,
    facing: 'down',
    hp: 20,
    maxHp: 20,
    lv: 1,
    exp: 0,
    styleScore: 0,
    weaponId: 'WEAPON_WHIFFLE_BAT',
    armorId: 'ARMOR_CLASSIC_YOLO',
    inventory: ['ITEM_RAD_POP'],
    dimensionalBox: [],
    unlockedTapes: ['TAPE_01_RADICAL_CHILL'],
    activeTapeId: 'TAPE_01_RADICAL_CHILL',
    collectibles: [],
    flags: {},
    sparedCount: 0,
    bonkedCount: 0,
    maskCrack: 0,
    dadState: {
      discovered: false,
      visits: 0,
      jokesHeard: [],
      affection: 0,
      hasPolaroid: false,
      hasHelmet: false,
      hasBadge: false,
    },
    playtimeSec: 0,
  };
}

export function createDefaultMetaData(): MetaData {
  return {
    version: 1,
    resetCount: 0,
    endingsSeen: [],
    dadRemembered: false,
    settings: getDefaultSettings(),
  };
}

function validateFlags(rawFlags: unknown): Record<string, boolean | number> | null {
  if (!isPlainRecord(rawFlags)) {
    return null;
  }
  const clean: Record<string, boolean | number> = {};
  for (const [key, val] of Object.entries(rawFlags)) {
    if (FORBIDDEN_KEYS.has(key)) {
      return null;
    }
    if (typeof val === 'boolean' || (typeof val === 'number' && Number.isFinite(val))) {
      clean[key] = val;
    } else {
      return null;
    }
  }
  return clean;
}

function validateDadState(rawDad: unknown): DadState | null {
  if (!isPlainRecord(rawDad)) {
    return null;
  }
  const discovered = rawDad.discovered;
  const visits = rawDad.visits;
  const jokesHeardRaw = rawDad.jokesHeard;
  const affection = rawDad.affection;
  const hasPolaroid = rawDad.hasPolaroid;
  const hasHelmet = rawDad.hasHelmet;
  const hasBadge = rawDad.hasBadge;

  if (
    typeof discovered !== 'boolean' ||
    !isFiniteIntNonNeg(visits) ||
    !Array.isArray(jokesHeardRaw) ||
    !isFiniteIntNonNeg(affection) ||
    typeof hasPolaroid !== 'boolean' ||
    typeof hasHelmet !== 'boolean' ||
    typeof hasBadge !== 'boolean'
  ) {
    return null;
  }

  const jokesHeard: JokeId[] = [];
  for (const item of jokesHeardRaw) {
    if (!isJokeId(item)) {
      return null;
    }
    jokesHeard.push(item);
  }

  return {
    discovered,
    visits,
    jokesHeard: dedupeArray(jokesHeard),
    affection,
    hasPolaroid,
    hasHelmet,
    hasBadge,
  };
}

function validateSettings(rawSettings: unknown): SettingsData | null {
  if (!isPlainRecord(rawSettings)) {
    return null;
  }
  const defaults = getDefaultSettings();
  const crt = rawSettings.crt;
  const shake = rawSettings.shake;
  const reducedMotion = rawSettings.reducedMotion;
  const spareColor = rawSettings.spareColor;
  const touchControls = rawSettings.touchControls;
  const textSpeed = rawSettings.textSpeed;
  const muted = rawSettings.muted;

  if (
    typeof crt !== 'boolean' ||
    typeof shake !== 'boolean' ||
    typeof reducedMotion !== 'boolean' ||
    !isSpareColor(spareColor) ||
    !isTouchControlsMode(touchControls) ||
    !isTextSpeed(textSpeed) ||
    typeof muted !== 'boolean'
  ) {
    return null;
  }

  return {
    crt,
    shake,
    reducedMotion,
    spareColor,
    touchControls,
    textSpeed,
    masterVol: clampVolume(rawSettings.masterVol, defaults.masterVol),
    bgmVol: clampVolume(rawSettings.bgmVol, defaults.bgmVol),
    sfxVol: clampVolume(rawSettings.sfxVol, defaults.sfxVol),
    voiceVol: clampVolume(rawSettings.voiceVol, defaults.voiceVol),
    muted,
  };
}

export function validateSaveData(raw: unknown): SaveData | null {
  if (!isPlainRecord(raw) || raw.version !== 1) {
    return null;
  }

  const roomId = raw.roomId;
  const x = raw.x;
  const y = raw.y;
  const facing = raw.facing;
  const hp = raw.hp;
  const maxHp = raw.maxHp;
  const lv = raw.lv;
  const exp = raw.exp;
  const styleScore = raw.styleScore;
  const weaponId = raw.weaponId;
  const armorId = raw.armorId;
  const inventoryRaw = raw.inventory;
  const boxRaw = raw.dimensionalBox;
  const tapesRaw = raw.unlockedTapes;
  const activeTapeId = raw.activeTapeId;
  const collectiblesRaw = raw.collectibles;
  const flagsRaw = raw.flags;
  const sparedCount = raw.sparedCount;
  const bonkedCount = raw.bonkedCount;
  const maskCrack = raw.maskCrack;
  const dadStateRaw = raw.dadState;
  const playtimeSec = raw.playtimeSec;

  if (
    !isRoomId(roomId) ||
    typeof x !== 'number' ||
    !Number.isFinite(x) ||
    typeof y !== 'number' ||
    !Number.isFinite(y) ||
    !isDirection(facing) ||
    typeof hp !== 'number' ||
    !Number.isFinite(hp) ||
    typeof maxHp !== 'number' ||
    !Number.isFinite(maxHp) ||
    maxHp < 1 ||
    hp < 0 ||
    hp > maxHp ||
    typeof lv !== 'number' ||
    !Number.isInteger(lv) ||
    lv < 1 ||
    !isFiniteNonNeg(exp) ||
    !isFiniteNonNeg(styleScore) ||
    !isWeaponId(weaponId) ||
    !isArmorId(armorId) ||
    !Array.isArray(inventoryRaw) ||
    inventoryRaw.length > MAX_INVENTORY_SLOTS ||
    !Array.isArray(boxRaw) ||
    boxRaw.length > MAX_BOX_SLOTS ||
    !Array.isArray(tapesRaw) ||
    !isTapeId(activeTapeId) ||
    !Array.isArray(collectiblesRaw) ||
    !isFiniteIntNonNeg(sparedCount) ||
    !isFiniteIntNonNeg(bonkedCount) ||
    !isFiniteIntNonNeg(maskCrack) ||
    !isFiniteNonNeg(playtimeSec)
  ) {
    return null;
  }

  const inventory: ItemId[] = [];
  for (const item of inventoryRaw) {
    if (!isItemId(item)) {
      return null;
    }
    inventory.push(item);
  }

  const dimensionalBox: ItemId[] = [];
  for (const item of boxRaw) {
    if (!isItemId(item)) {
      return null;
    }
    dimensionalBox.push(item);
  }

  const unlockedTapes: TapeId[] = [];
  for (const tape of tapesRaw) {
    if (!isTapeId(tape)) {
      return null;
    }
    unlockedTapes.push(tape);
  }

  const collectibles: CollectibleId[] = [];
  for (const col of collectiblesRaw) {
    if (!isCollectibleId(col)) {
      return null;
    }
    collectibles.push(col);
  }

  const flags = validateFlags(flagsRaw);
  const dadState = validateDadState(dadStateRaw);
  if (flags === null || dadState === null) {
    return null;
  }

  return {
    version: 1,
    roomId,
    x,
    y,
    facing,
    hp,
    maxHp,
    lv,
    exp,
    styleScore,
    weaponId,
    armorId,
    inventory,
    dimensionalBox,
    unlockedTapes: dedupeArray(unlockedTapes),
    activeTapeId,
    collectibles: dedupeArray(collectibles),
    flags,
    sparedCount,
    bonkedCount,
    maskCrack,
    dadState,
    playtimeSec,
  };
}

export function validateMetaData(raw: unknown): MetaData | null {
  if (!isPlainRecord(raw) || raw.version !== 1) {
    return null;
  }

  const resetCount = raw.resetCount;
  const endingsRaw = raw.endingsSeen;
  const dadRemembered = raw.dadRemembered;
  const settings = validateSettings(raw.settings);

  if (
    !isFiniteIntNonNeg(resetCount) ||
    !Array.isArray(endingsRaw) ||
    typeof dadRemembered !== 'boolean' ||
    settings === null
  ) {
    return null;
  }

  const endingsSeen: EndingId[] = [];
  for (const ending of endingsRaw) {
    if (!isEndingId(ending)) {
      return null;
    }
    endingsSeen.push(ending);
  }

  return {
    version: 1,
    resetCount,
    endingsSeen: dedupeArray(endingsSeen),
    dadRemembered,
    settings,
  };
}

function resolveBrowserStorage(): StorageLike | null {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export class SaveManager {
  private readonly storage: StorageLike | null;
  private saveMemoryFallbackActive = false;
  private metaMemoryFallbackActive = false;
  private memoryFallbackSave: SaveData | null = null;
  private memoryFallbackMeta: MetaData | null = null;

  constructor(storage?: StorageLike | null) {
    if (storage === undefined) {
      this.storage = resolveBrowserStorage();
      if (this.storage === null) {
        this.saveMemoryFallbackActive = true;
        this.metaMemoryFallbackActive = true;
      }
    } else {
      this.storage = storage;
      if (storage === null) {
        this.saveMemoryFallbackActive = true;
        this.metaMemoryFallbackActive = true;
      }
    }
  }

  public isUsingMemoryFallback(): boolean {
    return this.saveMemoryFallbackActive || this.metaMemoryFallbackActive;
  }

  public hasSave(): boolean {
    return this.loadSave().data !== null;
  }

  public saveGame(save: SaveData): { ok: boolean; usingMemoryFallback: boolean } {
    const maxHp = Number.isFinite(save.maxHp) ? Math.max(1, save.maxHp) : 20;
    const hp = Number.isFinite(save.hp) ? Math.max(0, Math.min(maxHp, save.hp)) : maxHp;
    const cleanFlags: Record<string, boolean | number> = {};
    for (const [key, val] of Object.entries(save.flags)) {
      if (
        !FORBIDDEN_KEYS.has(key) &&
        (typeof val === 'boolean' || (typeof val === 'number' && Number.isFinite(val)))
      ) {
        cleanFlags[key] = typeof val === 'number' && val === 0 ? 0 : val;
      }
    }

    const normalized: SaveData = {
      ...save,
      version: 1,
      x: sanitizeFiniteNumber(save.x, 320),
      y: sanitizeFiniteNumber(save.y, 240),
      maxHp,
      hp,
      lv: sanitizeNonNegInt(save.lv, 1, 1),
      exp: sanitizeNonNegNumber(save.exp, 0),
      styleScore: sanitizeNonNegNumber(save.styleScore, 0),
      inventory: save.inventory.slice(0, MAX_INVENTORY_SLOTS),
      dimensionalBox: save.dimensionalBox.slice(0, MAX_BOX_SLOTS),
      unlockedTapes: dedupeArray(save.unlockedTapes),
      collectibles: dedupeArray(save.collectibles),
      flags: cleanFlags,
      sparedCount: sanitizeNonNegInt(save.sparedCount, 0),
      bonkedCount: sanitizeNonNegInt(save.bonkedCount, 0),
      maskCrack: sanitizeNonNegInt(save.maskCrack, 0),
      dadState: {
        ...save.dadState,
        visits: sanitizeNonNegInt(save.dadState.visits, 0),
        jokesHeard: dedupeArray(save.dadState.jokesHeard),
        affection: sanitizeNonNegInt(save.dadState.affection, 0),
      },
      playtimeSec: sanitizeNonNegNumber(save.playtimeSec, 0),
    };
    const json = JSON.stringify(normalized);
    this.memoryFallbackSave = cloneSaveData(normalized);

    if (this.storage !== null) {
      try {
        this.storage.setItem(SAVE_STORAGE_KEY, json);
        this.saveMemoryFallbackActive = false;
      } catch {
        this.saveMemoryFallbackActive = true;
      }
    } else {
      this.saveMemoryFallbackActive = true;
    }

    return { ok: true, usingMemoryFallback: this.saveMemoryFallbackActive };
  }

  public loadSave(): LoadSaveResult {
    if (this.saveMemoryFallbackActive || this.storage === null) {
      const validated = this.memoryFallbackSave ? validateSaveData(this.memoryFallbackSave) : null;
      return {
        data: validated ? cloneSaveData(validated) : null,
        recoveredFromCorruption: false,
        errorMessage: null,
      };
    }

    let rawJson: string | null;
    try {
      rawJson = this.storage.getItem(SAVE_STORAGE_KEY);
    } catch (err) {
      this.saveMemoryFallbackActive = true;
      return {
        data: this.memoryFallbackSave ? cloneSaveData(this.memoryFallbackSave) : null,
        recoveredFromCorruption: false,
        errorMessage: err instanceof Error ? err.message : 'Storage read failed',
      };
    }

    if (rawJson === null) {
      this.memoryFallbackSave = null;
      return { data: null, recoveredFromCorruption: false, errorMessage: null };
    }

    if (hasForbiddenRawKey(rawJson)) {
      this.removeStorageKeySafely(SAVE_STORAGE_KEY);
      this.memoryFallbackSave = null;
      return {
        data: null,
        recoveredFromCorruption: true,
        errorMessage: 'Corrupt save contained forbidden prototype key',
      };
    }

    try {
      const parsed: unknown = JSON.parse(rawJson);
      const validated = validateSaveData(parsed);
      if (validated === null) {
        this.removeStorageKeySafely(SAVE_STORAGE_KEY);
        this.memoryFallbackSave = null;
        return {
          data: null,
          recoveredFromCorruption: true,
          errorMessage: 'Save schema validation failed',
        };
      }
      this.memoryFallbackSave = cloneSaveData(validated);
      return { data: validated, recoveredFromCorruption: false, errorMessage: null };
    } catch (err) {
      this.removeStorageKeySafely(SAVE_STORAGE_KEY);
      this.memoryFallbackSave = null;
      return {
        data: null,
        recoveredFromCorruption: true,
        errorMessage: err instanceof Error ? err.message : 'Malformed save JSON',
      };
    }
  }

  public saveMeta(meta: MetaData): { ok: boolean; usingMemoryFallback: boolean } {
    const defaults = getDefaultSettings();
    const sanitized: MetaData = {
      version: 1,
      resetCount: sanitizeNonNegInt(meta.resetCount, 0),
      endingsSeen: dedupeArray(meta.endingsSeen),
      dadRemembered: meta.dadRemembered,
      settings: {
        ...meta.settings,
        masterVol: clampVolume(meta.settings.masterVol, defaults.masterVol),
        bgmVol: clampVolume(meta.settings.bgmVol, defaults.bgmVol),
        sfxVol: clampVolume(meta.settings.sfxVol, defaults.sfxVol),
        voiceVol: clampVolume(meta.settings.voiceVol, defaults.voiceVol),
      },
    };
    const json = JSON.stringify(sanitized);
    this.memoryFallbackMeta = cloneMetaData(sanitized);

    if (this.storage !== null) {
      try {
        this.storage.setItem(META_STORAGE_KEY, json);
        this.metaMemoryFallbackActive = false;
      } catch {
        this.metaMemoryFallbackActive = true;
      }
    } else {
      this.metaMemoryFallbackActive = true;
    }

    return { ok: true, usingMemoryFallback: this.metaMemoryFallbackActive };
  }

  public loadMeta(): LoadMetaResult {
    if (this.metaMemoryFallbackActive || this.storage === null) {
      const data = this.memoryFallbackMeta
        ? cloneMetaData(this.memoryFallbackMeta)
        : createDefaultMetaData();
      this.memoryFallbackMeta = cloneMetaData(data);
      return { data, recoveredFromCorruption: false, errorMessage: null };
    }

    let rawJson: string | null;
    try {
      rawJson = this.storage.getItem(META_STORAGE_KEY);
    } catch (err) {
      this.metaMemoryFallbackActive = true;
      const data = this.memoryFallbackMeta
        ? cloneMetaData(this.memoryFallbackMeta)
        : createDefaultMetaData();
      this.memoryFallbackMeta = cloneMetaData(data);
      return {
        data,
        recoveredFromCorruption: false,
        errorMessage: err instanceof Error ? err.message : 'Meta read failed',
      };
    }

    if (rawJson === null) {
      const defaults = createDefaultMetaData();
      this.memoryFallbackMeta = cloneMetaData(defaults);
      return { data: defaults, recoveredFromCorruption: false, errorMessage: null };
    }

    if (hasForbiddenRawKey(rawJson)) {
      const defaults = createDefaultMetaData();
      this.saveMeta(defaults);
      return {
        data: cloneMetaData(defaults),
        recoveredFromCorruption: true,
        errorMessage: 'Corrupt meta contained forbidden prototype key',
      };
    }

    try {
      const parsed: unknown = JSON.parse(rawJson);
      const validated = validateMetaData(parsed);
      if (validated === null) {
        const defaults = createDefaultMetaData();
        this.saveMeta(defaults);
        return {
          data: cloneMetaData(defaults),
          recoveredFromCorruption: true,
          errorMessage: 'Meta schema validation failed',
        };
      }
      this.memoryFallbackMeta = cloneMetaData(validated);
      return { data: validated, recoveredFromCorruption: false, errorMessage: null };
    } catch (err) {
      const defaults = createDefaultMetaData();
      this.saveMeta(defaults);
      return {
        data: cloneMetaData(defaults),
        recoveredFromCorruption: true,
        errorMessage: err instanceof Error ? err.message : 'Malformed meta JSON',
      };
    }
  }

  public updateSettings(partial: Partial<SettingsData>): MetaData {
    const current = this.loadMeta().data;
    const defaults = getDefaultSettings();
    const nextSettings: SettingsData = {
      ...current.settings,
      ...partial,
      masterVol: clampVolume(partial.masterVol ?? current.settings.masterVol, defaults.masterVol),
      bgmVol: clampVolume(partial.bgmVol ?? current.settings.bgmVol, defaults.bgmVol),
      sfxVol: clampVolume(partial.sfxVol ?? current.settings.sfxVol, defaults.sfxVol),
      voiceVol: clampVolume(partial.voiceVol ?? current.settings.voiceVol, defaults.voiceVol),
    };
    const updatedMeta: MetaData = {
      ...current,
      settings: nextSettings,
    };
    this.saveMeta(updatedMeta);
    return updatedMeta;
  }

  public performReset(options?: ResetOptions): { meta: MetaData; newSave: SaveData } {
    const currentMeta = this.loadMeta().data;
    const existingSave = this.loadSave().data;

    const dadRemembered =
      currentMeta.dadRemembered ||
      (options?.preserveDadRemembered ?? false) ||
      (existingSave?.dadState.discovered ?? false) ||
      (existingSave?.dadState.visits ?? 0) > 0;

    const endingsSeen = options?.recordEnding
      ? dedupeArray([...currentMeta.endingsSeen, options.recordEnding])
      : [...currentMeta.endingsSeen];

    const updatedMeta: MetaData = {
      version: 1,
      resetCount: currentMeta.resetCount + 1,
      endingsSeen,
      dadRemembered,
      settings: { ...currentMeta.settings },
    };

    this.saveMeta(updatedMeta);
    this.clearSave();

    return {
      meta: updatedMeta,
      newSave: createDefaultSaveData(),
    };
  }

  public clearSave(): void {
    this.memoryFallbackSave = null;
    this.removeStorageKeySafely(SAVE_STORAGE_KEY);
  }

  private removeStorageKeySafely(key: string): void {
    if (this.storage === null) {
      return;
    }
    try {
      this.storage.removeItem(key);
    } catch {
      if (key === SAVE_STORAGE_KEY) {
        this.saveMemoryFallbackActive = true;
      } else if (key === META_STORAGE_KEY) {
        this.metaMemoryFallbackActive = true;
      }
    }
  }
}
