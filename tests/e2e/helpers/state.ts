import { expect, type Page } from '@playwright/test';
import {
  DEFAULT_SETTINGS,
  META_STORAGE_KEY,
  SAVE_STORAGE_KEY,
  type AppMode,
  type BattlePhase,
  type DadState,
  type EnemyId,
  type FreshDebugBridge,
  type FreshStateSnapshot,
  type FreshWindow,
  type ItemId,
  type MetaData,
  type RoomId,
  type SaveData,
  type SettingsData,
} from './types.js';

export type SaveDataOverrides = {
  [K in keyof SaveData]?: SaveData[K] | undefined;
};

export type MetaDataOverrides = {
  [K in keyof MetaData]?: MetaData[K] | undefined;
};

export type SettingsOverrides = {
  [K in keyof SettingsData]?: SettingsData[K] | undefined;
};

export function createDefaultSettings(overrides?: SettingsOverrides): SettingsData {
  const base: SettingsData = { ...DEFAULT_SETTINGS };
  if (overrides === undefined) {
    return base;
  }
  return {
    crt: overrides.crt ?? base.crt,
    shake: overrides.shake ?? base.shake,
    reducedMotion: overrides.reducedMotion ?? base.reducedMotion,
    spareColor: overrides.spareColor ?? base.spareColor,
    touchControls: overrides.touchControls ?? base.touchControls,
    textSpeed: overrides.textSpeed ?? base.textSpeed,
    masterVol: overrides.masterVol ?? base.masterVol,
    bgmVol: overrides.bgmVol ?? base.bgmVol,
    sfxVol: overrides.sfxVol ?? base.sfxVol,
    voiceVol: overrides.voiceVol ?? base.voiceVol,
    muted: overrides.muted ?? base.muted,
  };
}

export function createDefaultDadState(): DadState {
  return {
    discovered: false,
    visits: 0,
    jokesHeard: [],
    affection: 0,
    hasPolaroid: false,
    hasHelmet: false,
    hasBadge: false,
  };
}

export function createDefaultSaveData(overrides?: SaveDataOverrides): SaveData {
  const base: SaveData = {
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
    dadState: createDefaultDadState(),
    playtimeSec: 0,
  };

  if (overrides === undefined) {
    return base;
  }

  return {
    version: overrides.version ?? base.version,
    roomId: overrides.roomId ?? base.roomId,
    x: overrides.x ?? base.x,
    y: overrides.y ?? base.y,
    facing: overrides.facing ?? base.facing,
    hp: overrides.hp ?? base.hp,
    maxHp: overrides.maxHp ?? base.maxHp,
    lv: overrides.lv ?? base.lv,
    exp: overrides.exp ?? base.exp,
    styleScore: overrides.styleScore ?? base.styleScore,
    weaponId: overrides.weaponId ?? base.weaponId,
    armorId: overrides.armorId ?? base.armorId,
    inventory: overrides.inventory !== undefined ? [...overrides.inventory] : base.inventory,
    dimensionalBox:
      overrides.dimensionalBox !== undefined ? [...overrides.dimensionalBox] : base.dimensionalBox,
    unlockedTapes:
      overrides.unlockedTapes !== undefined ? [...overrides.unlockedTapes] : base.unlockedTapes,
    activeTapeId: overrides.activeTapeId ?? base.activeTapeId,
    collectibles:
      overrides.collectibles !== undefined ? [...overrides.collectibles] : base.collectibles,
    flags: overrides.flags !== undefined ? { ...overrides.flags } : base.flags,
    sparedCount: overrides.sparedCount ?? base.sparedCount,
    bonkedCount: overrides.bonkedCount ?? base.bonkedCount,
    maskCrack: overrides.maskCrack ?? base.maskCrack,
    dadState:
      overrides.dadState !== undefined
        ? {
            ...overrides.dadState,
            jokesHeard: [...overrides.dadState.jokesHeard],
          }
        : base.dadState,
    playtimeSec: overrides.playtimeSec ?? base.playtimeSec,
  };
}

export function createDefaultMetaData(overrides?: MetaDataOverrides): MetaData {
  const base: MetaData = {
    version: 1,
    resetCount: 0,
    endingsSeen: [],
    dadRemembered: false,
    settings: createDefaultSettings(),
  };

  if (overrides === undefined) {
    return base;
  }

  return {
    version: overrides.version ?? base.version,
    resetCount: overrides.resetCount ?? base.resetCount,
    endingsSeen:
      overrides.endingsSeen !== undefined ? [...overrides.endingsSeen] : base.endingsSeen,
    dadRemembered: overrides.dadRemembered ?? base.dadRemembered,
    settings: overrides.settings !== undefined ? { ...overrides.settings } : base.settings,
  };
}

export async function getFreshState(page: Page): Promise<FreshStateSnapshot> {
  const snapshot = await page.evaluate((): FreshStateSnapshot | null => {
    const win = window as unknown as FreshWindow;
    return win.__FRESH_STATE__ ?? null;
  });

  if (snapshot === null) {
    throw new Error('window.__FRESH_STATE__ is undefined');
  }
  return snapshot;
}

export async function waitForAppReady(page: Page, timeout = 10_000): Promise<FreshStateSnapshot> {
  await expect
    .poll(
      async () =>
        page.evaluate((): string | null => {
          const win = window as unknown as FreshWindow;
          return win.__FRESH_STATE__?.appMode ?? null;
        }),
      { timeout },
    )
    .not.toBeNull();

  await expect.poll(async () => (await getFreshState(page)).appMode, { timeout }).not.toBe('BOOT');

  return getFreshState(page);
}

export async function waitForAppMode(
  page: Page,
  expectedMode: AppMode,
  timeout = 10_000,
): Promise<FreshStateSnapshot> {
  await expect
    .poll(async () => (await getFreshState(page)).appMode, {
      timeout,
      message: `Expected appMode to settle on ${expectedMode}`,
    })
    .toBe(expectedMode);

  return getFreshState(page);
}

export async function waitForRoom(
  page: Page,
  expectedRoom: RoomId,
  timeout = 10_000,
): Promise<FreshStateSnapshot> {
  await expect
    .poll(async () => (await getFreshState(page)).roomId, {
      timeout,
      message: `Expected roomId to transition to ${expectedRoom}`,
    })
    .toBe(expectedRoom);

  return getFreshState(page);
}

export async function waitForBattlePhase(
  page: Page,
  expectedPhase: BattlePhase,
  timeout = 10_000,
): Promise<FreshStateSnapshot> {
  await expect
    .poll(async () => (await getFreshState(page)).battle.phase, {
      timeout,
      intervals: [16, 25, 40],
      message: `Expected battle.phase to reach ${expectedPhase}`,
    })
    .toBe(expectedPhase);

  if (expectedPhase === 'MENU_ROOT') {
    await page.waitForTimeout(115);
  }

  return getFreshState(page);
}

export async function waitForDialogueOpen(
  page: Page,
  open = true,
  timeout = 8_000,
): Promise<FreshStateSnapshot> {
  await expect
    .poll(async () => (await getFreshState(page)).dialogue.open, {
      timeout,
      message: `Expected dialogue.open to become ${String(open)}`,
    })
    .toBe(open);

  return getFreshState(page);
}

export async function readRawSaveString(page: Page): Promise<string | null> {
  return page.evaluate(
    (key: string): string | null => window.localStorage.getItem(key),
    SAVE_STORAGE_KEY,
  );
}

export async function readRawMetaString(page: Page): Promise<string | null> {
  return page.evaluate(
    (key: string): string | null => window.localStorage.getItem(key),
    META_STORAGE_KEY,
  );
}

export async function readSaveData(page: Page): Promise<SaveData | null> {
  const raw = await readRawSaveString(page);
  if (raw === null) {
    return null;
  }
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Stored save JSON is not an object');
  }
  const candidate = parsed as Partial<SaveData>;
  expect(candidate.version).toBe(1);
  expect(typeof candidate.roomId).toBe('string');
  expect(typeof candidate.hp).toBe('number');
  expect(typeof candidate.maxHp).toBe('number');
  expect(Array.isArray(candidate.inventory)).toBe(true);
  expect(typeof candidate.dadState).toBe('object');
  return candidate as SaveData;
}

export async function readMetaData(page: Page): Promise<MetaData | null> {
  const raw = await readRawMetaString(page);
  if (raw === null) {
    return null;
  }
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Stored meta JSON is not an object');
  }
  const candidate = parsed as Partial<MetaData>;
  expect(candidate.version).toBe(1);
  expect(typeof candidate.resetCount).toBe('number');
  expect(Array.isArray(candidate.endingsSeen)).toBe(true);
  expect(typeof candidate.dadRemembered).toBe('boolean');
  expect(typeof candidate.settings).toBe('object');
  return candidate as MetaData;
}

interface SeedStorageEntry {
  readonly key: string;
  readonly value: string;
}

let seedInvocationSeq = 0;

async function seedStorageOnce(
  page: Page,
  markerPrefix: string,
  entries: readonly SeedStorageEntry[],
): Promise<void> {
  seedInvocationSeq += 1;
  const marker = `__e2e_seed_${markerPrefix}_${String(seedInvocationSeq)}`;
  await page.addInitScript(
    ({
      seedMarker,
      seedEntries,
    }: {
      seedMarker: string;
      seedEntries: readonly SeedStorageEntry[];
    }) => {
      try {
        if (window.sessionStorage.getItem(seedMarker) === null) {
          window.sessionStorage.setItem(seedMarker, '1');
          for (const entry of seedEntries) {
            window.localStorage.setItem(entry.key, entry.value);
          }
        }
      } catch {
        // Ignore SecurityError / QuotaExceededError when storage is intentionally blocked.
      }
    },
    { seedMarker: marker, seedEntries: entries },
  );
}

export async function seedSaveData(page: Page, save: SaveData): Promise<void> {
  await seedStorageOnce(page, 'save', [{ key: SAVE_STORAGE_KEY, value: JSON.stringify(save) }]);
}

export async function seedMetaData(page: Page, meta: MetaData): Promise<void> {
  await seedStorageOnce(page, 'meta', [{ key: META_STORAGE_KEY, value: JSON.stringify(meta) }]);
}

export async function seedCorruptSave(page: Page, rawSave = '{not_valid_json!!!'): Promise<void> {
  await seedStorageOnce(page, 'corrupt_save', [{ key: SAVE_STORAGE_KEY, value: rawSave }]);
}

export async function seedPoisonedSaveAndMeta(
  page: Page,
  rawSave: string,
  rawMeta: string,
): Promise<void> {
  await seedStorageOnce(page, 'poisoned_pair', [
    { key: SAVE_STORAGE_KEY, value: rawSave },
    { key: META_STORAGE_KEY, value: rawMeta },
  ]);
}

export async function writeCorruptSaveNow(page: Page, rawSave = '{bad_json'): Promise<void> {
  await page.evaluate(
    ({ key, value }: { key: string; value: string }) => {
      window.localStorage.setItem(key, value);
    },
    { key: SAVE_STORAGE_KEY, value: rawSave },
  );
}

export async function writeCorruptMetaNow(page: Page, rawMeta = 'CORRUPT_META'): Promise<void> {
  await page.evaluate(
    ({ key, value }: { key: string; value: string }) => {
      window.localStorage.setItem(key, value);
    },
    { key: META_STORAGE_KEY, value: rawMeta },
  );
}

export async function debugSetSeed(page: Page, seed: number): Promise<void> {
  await page.evaluate((nextSeed: number) => {
    const win = window as unknown as FreshWindow;
    const bridge: FreshDebugBridge | undefined = win.__FRESH_DEBUG__;
    if (bridge === undefined) {
      throw new Error('window.__FRESH_DEBUG__ is undefined');
    }
    bridge.setSeed(nextSeed);
  }, seed);
}

export async function debugWarp(page: Page, roomId: RoomId, x?: number, y?: number): Promise<void> {
  await page.evaluate(
    ({
      targetRoom,
      targetX,
      targetY,
    }: {
      targetRoom: RoomId;
      targetX: number | null;
      targetY: number | null;
    }) => {
      const win = window as unknown as FreshWindow;
      const bridge = win.__FRESH_DEBUG__;
      if (bridge === undefined) {
        throw new Error('window.__FRESH_DEBUG__ is undefined');
      }
      if (targetX !== null && targetY !== null) {
        bridge.warp(targetRoom, targetX, targetY);
      } else {
        bridge.warp(targetRoom);
      }
    },
    {
      targetRoom: roomId,
      targetX: x ?? null,
      targetY: y ?? null,
    },
  );
}

export async function debugSetHp(page: Page, hp: number): Promise<void> {
  await page.evaluate((nextHp: number) => {
    const win = window as unknown as FreshWindow;
    const bridge = win.__FRESH_DEBUG__;
    if (bridge === undefined) {
      throw new Error('window.__FRESH_DEBUG__ is undefined');
    }
    bridge.setHp(nextHp);
  }, hp);
}

export async function debugUnlockAllTapes(page: Page): Promise<void> {
  await page.evaluate(() => {
    const win = window as unknown as FreshWindow;
    const bridge = win.__FRESH_DEBUG__;
    if (bridge === undefined) {
      throw new Error('window.__FRESH_DEBUG__ is undefined');
    }
    bridge.unlockAllTapes();
  });
}

export async function debugTriggerEncounter(page: Page, enemyId: EnemyId): Promise<void> {
  await page.evaluate((targetEnemy: EnemyId) => {
    const win = window as unknown as FreshWindow;
    const bridge = win.__FRESH_DEBUG__;
    if (bridge === undefined) {
      throw new Error('window.__FRESH_DEBUG__ is undefined');
    }
    bridge.triggerEncounter(targetEnemy);
  }, enemyId);
}

export async function debugGrantItem(page: Page, itemId: ItemId): Promise<void> {
  await page.evaluate((targetItem: ItemId) => {
    const win = window as unknown as FreshWindow;
    const bridge = win.__FRESH_DEBUG__;
    if (bridge === undefined) {
      throw new Error('window.__FRESH_DEBUG__ is undefined');
    }
    bridge.grantItem(targetItem);
  }, itemId);
}
