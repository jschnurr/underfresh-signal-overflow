import { describe, expect, it } from 'vitest';
import { META_STORAGE_KEY, SAVE_STORAGE_KEY } from '../../../src/engine/constants.js';
import {
  SaveManager,
  type StorageLike,
  clampVolume,
  createDefaultMetaData,
  createDefaultSaveData,
  validateMetaData,
  validateSaveData,
} from '../../../src/engine/SaveManager.js';

function createMemoryStorage(initial?: Record<string, string>): StorageLike {
  const store = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

describe('SaveManager', () => {
  it('provides valid default save and meta objects', () => {
    const defSave = createDefaultSaveData();
    const defMeta = createDefaultMetaData();

    expect(defSave.roomId).toBe('ROOM_FRESH_CRIB');
    expect(defSave.hp).toBe(20);
    expect(defSave.maxHp).toBe(20);
    expect(defSave.dadState.hasBadge).toBe(false);
    expect(defMeta.resetCount).toBe(0);
    expect(defMeta.endingsSeen).toEqual([]);
    expect(defMeta.dadRemembered).toBe(false);
    expect(defMeta.settings.crt).toBe(true);
  });

  it('round-trips full SaveData and MetaData cleanly', () => {
    const storage = createMemoryStorage();
    const manager = new SaveManager(storage);

    expect(manager.hasSave()).toBe(false);

    const save = createDefaultSaveData();
    save.roomId = 'ROOM_DAD_PORCH';
    save.hp = 18;
    save.styleScore = 420;
    save.collectibles = ['COLLECT_CASSETTE_VOL3_NOTE', 'COLLECT_PINKIE_DECAL'];
    save.flags = { clue1: true, freq: 89.4 };
    save.dadState = {
      discovered: true,
      visits: 3,
      jokesHeard: ['JOKE_01', 'JOKE_18'],
      affection: 3,
      hasPolaroid: true,
      hasHelmet: true,
      hasBadge: true,
    };

    const meta = createDefaultMetaData();
    meta.resetCount = 2;
    meta.endingsSeen = ['ENDING_A', 'ENDING_STAR'];
    meta.dadRemembered = true;
    meta.settings.reducedMotion = true;

    manager.saveGame(save);
    manager.saveMeta(meta);

    expect(manager.hasSave()).toBe(true);
    expect(manager.loadSave()).toEqual({
      data: save,
      recoveredFromCorruption: false,
      errorMessage: null,
    });
    expect(manager.loadMeta()).toEqual({
      data: meta,
      recoveredFromCorruption: false,
      errorMessage: null,
    });
  });

  it('recovers from malformed/poisoned fresh_rpg_save_v1 while preserving valid fresh_rpg_meta_v1', () => {
    const validMeta = createDefaultMetaData();
    validMeta.resetCount = 4;
    validMeta.endingsSeen = ['ENDING_A'];
    validMeta.dadRemembered = true;

    const storage = createMemoryStorage({
      [SAVE_STORAGE_KEY]: '{invalid-json',
      [META_STORAGE_KEY]: JSON.stringify(validMeta),
    });

    const manager = new SaveManager(storage);
    const saveRes = manager.loadSave();
    expect(saveRes.data).toBeNull();
    expect(saveRes.recoveredFromCorruption).toBe(true);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBeNull();

    const metaRes = manager.loadMeta();
    expect(metaRes.recoveredFromCorruption).toBe(false);
    expect(metaRes.data.resetCount).toBe(4);
    expect(metaRes.data.endingsSeen).toEqual(['ENDING_A']);
    expect(metaRes.data.dadRemembered).toBe(true);
  });

  it('rejects poisoned schema values, overflow inventories, and prototype pollution keys', () => {
    const base = createDefaultSaveData();
    expect(validateSaveData({ ...base, version: 2 })).toBeNull();
    expect(validateSaveData({ ...base, roomId: 'ROOM_INVALID' })).toBeNull();
    expect(validateSaveData({ ...base, hp: 999 })).toBeNull();
    expect(validateSaveData({ ...base, maxHp: 0, hp: 0 })).toBeNull();
    expect(validateSaveData({ ...base, inventory: Array(9).fill('ITEM_RAD_POP') })).toBeNull();
    expect(
      validateSaveData({ ...base, dimensionalBox: Array(11).fill('ITEM_RAD_POP') }),
    ).toBeNull();
    expect(validateSaveData({ ...base, flags: { bad: 'not-bool-or-num' } })).toBeNull();
    expect(validateSaveData({ ...base, dadState: { ...base.dadState, visits: -1 } })).toBeNull();
    expect(validateMetaData({ ...createDefaultMetaData(), endingsSeen: ['BAD_END'] })).toBeNull();

    const protoStorage = createMemoryStorage({
      [SAVE_STORAGE_KEY]: '{"version":1,"__proto__":{"polluted":true}}',
      [META_STORAGE_KEY]: '{"version":1,"constructor":{}}',
    });
    const manager = new SaveManager(protoStorage);
    expect(manager.loadSave().recoveredFromCorruption).toBe(true);
    expect(manager.loadMeta().recoveredFromCorruption).toBe(true);
  });

  it('clamps out-of-range volumes and handles updateSettings cleanly', () => {
    expect(clampVolume(-0.5, 0.8)).toBe(0);
    expect(clampVolume(2.5, 0.8)).toBe(1);
    expect(clampVolume(Number.NaN, 0.7)).toBe(0.7);
    expect(clampVolume(Number.POSITIVE_INFINITY, 0.7)).toBe(0.7);

    const manager = new SaveManager(createMemoryStorage());
    const updated = manager.updateSettings({
      masterVol: 4,
      bgmVol: -2,
      sfxVol: Number.NaN,
      muted: true,
      spareColor: 'pink',
    });

    expect(updated.settings.masterVol).toBe(1);
    expect(updated.settings.bgmVol).toBe(0);
    expect(updated.settings.sfxVol).toBe(0.85);
    expect(updated.settings.muted).toBe(true);
    expect(updated.settings.spareColor).toBe('pink');
  });

  it('degrades gracefully to in-memory persistence on QuotaExceededError', () => {
    const quotaStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        // noop
      },
    };

    const manager = new SaveManager(quotaStorage);
    const save = createDefaultSaveData();
    save.hp = 12;

    const writeRes = manager.saveGame(save);
    expect(writeRes.ok).toBe(true);
    expect(writeRes.usingMemoryFallback).toBe(true);
    expect(manager.isUsingMemoryFallback()).toBe(true);
    expect(manager.loadSave().data?.hp).toBe(12);
  });

  it('performs cross-reset meta preservation while clearing active save slot', () => {
    const storage = createMemoryStorage();
    const manager = new SaveManager(storage);

    const save = createDefaultSaveData();
    save.dadState.discovered = true;
    save.dadState.visits = 3;
    manager.saveGame(save);
    manager.updateSettings({ reducedMotion: true, crt: false });

    const reset1 = manager.performReset({ recordEnding: 'ENDING_STAR' });
    expect(reset1.meta.resetCount).toBe(1);
    expect(reset1.meta.endingsSeen).toEqual(['ENDING_STAR']);
    expect(reset1.meta.dadRemembered).toBe(true);
    expect(reset1.meta.settings.reducedMotion).toBe(true);
    expect(reset1.newSave.roomId).toBe('ROOM_FRESH_CRIB');
    expect(manager.hasSave()).toBe(false);

    const reset2 = manager.performReset({ recordEnding: 'ENDING_STAR' });
    expect(reset2.meta.resetCount).toBe(2);
    expect(reset2.meta.endingsSeen).toEqual(['ENDING_STAR']);
  });

  it('sanitizes NaN and Infinity numeric fields in saveGame and saveMeta without corrupting storage', () => {
    const storage = createMemoryStorage();
    const manager = new SaveManager(storage);

    const dirtySave = createDefaultSaveData();
    dirtySave.x = Number.NaN;
    dirtySave.y = Number.POSITIVE_INFINITY;
    dirtySave.hp = Number.NaN;
    dirtySave.maxHp = Number.POSITIVE_INFINITY;
    dirtySave.lv = Number.NaN;
    dirtySave.exp = Number.NEGATIVE_INFINITY;
    dirtySave.styleScore = Number.NaN;
    dirtySave.sparedCount = Number.POSITIVE_INFINITY;
    dirtySave.bonkedCount = Number.NaN;
    dirtySave.maskCrack = Number.NEGATIVE_INFINITY;
    dirtySave.playtimeSec = Number.NaN;
    dirtySave.dadState.visits = Number.NaN;
    dirtySave.dadState.affection = Number.POSITIVE_INFINITY;
    dirtySave.flags = { valid: true, badNum: Number.NaN };

    const dirtyMeta = createDefaultMetaData();
    dirtyMeta.resetCount = Number.NaN;
    dirtyMeta.endingsSeen = ['ENDING_A', 'ENDING_STAR'];
    dirtyMeta.dadRemembered = true;

    manager.saveGame(dirtySave);
    manager.saveMeta(dirtyMeta);

    const rawSave = storage.getItem(SAVE_STORAGE_KEY);
    const rawMeta = storage.getItem(META_STORAGE_KEY);
    expect(rawSave).not.toBeNull();
    expect(rawMeta).not.toBeNull();
    expect(rawSave).not.toContain('null');
    expect(rawMeta).not.toContain('null');

    const reloadedSave = manager.loadSave();
    expect(reloadedSave.recoveredFromCorruption).toBe(false);
    expect(reloadedSave.data?.hp).toBe(20);
    expect(reloadedSave.data?.maxHp).toBe(20);
    expect(reloadedSave.data?.x).toBe(320);
    expect(reloadedSave.data?.y).toBe(240);
    expect(reloadedSave.data?.lv).toBe(1);
    expect(reloadedSave.data?.exp).toBe(0);
    expect(reloadedSave.data?.dadState.visits).toBe(0);
    expect(reloadedSave.data?.dadState.affection).toBe(0);
    expect(reloadedSave.data?.flags).toEqual({ valid: true });

    const reloadedMeta = manager.loadMeta();
    expect(reloadedMeta.recoveredFromCorruption).toBe(false);
    expect(reloadedMeta.data.resetCount).toBe(0);
    expect(reloadedMeta.data.endingsSeen).toEqual(['ENDING_A', 'ENDING_STAR']);
    expect(reloadedMeta.data.dadRemembered).toBe(true);

    dirtyMeta.resetCount = Number.POSITIVE_INFINITY;
    manager.saveMeta(dirtyMeta);
    expect(manager.loadMeta().recoveredFromCorruption).toBe(false);
    expect(manager.loadMeta().data.resetCount).toBe(0);
    expect(manager.loadMeta().data.endingsSeen).toEqual(['ENDING_A', 'ENDING_STAR']);
  });

  it('isolates QuotaExceededError fallback per storage key so one key never blinds the other', () => {
    const existingMeta = createDefaultMetaData();
    existingMeta.resetCount = 6;
    existingMeta.endingsSeen = ['ENDING_A'];
    existingMeta.dadRemembered = true;

    const store = new Map<string, string>([[META_STORAGE_KEY, JSON.stringify(existingMeta)]]);
    const quotaOnSaveStorage: StorageLike = {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => {
        if (key === SAVE_STORAGE_KEY) {
          throw new Error('QuotaExceededError');
        }
        store.set(key, value);
      },
      removeItem: (key) => {
        store.delete(key);
      },
    };

    const manager1 = new SaveManager(quotaOnSaveStorage);
    const save = createDefaultSaveData();
    save.hp = 14;
    const saveRes = manager1.saveGame(save);
    expect(saveRes.usingMemoryFallback).toBe(true);
    expect(manager1.isUsingMemoryFallback()).toBe(true);

    // Existing meta in storage must remain visible
    const metaRead = manager1.loadMeta();
    expect(metaRead.data.resetCount).toBe(6);
    expect(metaRead.data.endingsSeen).toEqual(['ENDING_A']);
    expect(metaRead.data.dadRemembered).toBe(true);

    const existingSave = createDefaultSaveData();
    existingSave.hp = 17;
    existingSave.roomId = 'ROOM_DAD_PORCH';
    const store2 = new Map<string, string>([[SAVE_STORAGE_KEY, JSON.stringify(existingSave)]]);
    const quotaOnMetaStorage: StorageLike = {
      getItem: (key) => store2.get(key) ?? null,
      setItem: (key, value) => {
        if (key === META_STORAGE_KEY) {
          throw new Error('QuotaExceededError');
        }
        store2.set(key, value);
      },
      removeItem: (key) => {
        store2.delete(key);
      },
    };

    const manager2 = new SaveManager(quotaOnMetaStorage);
    const meta = createDefaultMetaData();
    meta.resetCount = 9;
    const metaWrite = manager2.saveMeta(meta);
    expect(metaWrite.usingMemoryFallback).toBe(true);
    expect(manager2.isUsingMemoryFallback()).toBe(true);

    // Existing save in storage must remain visible
    const saveRead = manager2.loadSave();
    expect(saveRead.data?.hp).toBe(17);
    expect(saveRead.data?.roomId).toBe('ROOM_DAD_PORCH');
  });

  it('deep-clones objects returned from memory fallback so caller mutations never alias internal state', () => {
    const manager = new SaveManager(null);
    const save = createDefaultSaveData();
    save.hp = 16;
    save.flags = { secret: true };
    manager.saveGame(save);

    const loadedSave = manager.loadSave().data;
    expect(loadedSave).not.toBeNull();
    if (loadedSave !== null) {
      loadedSave.hp = 1;
      loadedSave.inventory.push('ITEM_DAD_BURGER');
      loadedSave.flags.secret = false;
      loadedSave.dadState.visits = 99;
      loadedSave.dadState.jokesHeard.push('JOKE_01');
    }

    const secondLoadSave = manager.loadSave().data;
    expect(secondLoadSave?.hp).toBe(16);
    expect(secondLoadSave?.inventory).toEqual(['ITEM_RAD_POP']);
    expect(secondLoadSave?.flags).toEqual({ secret: true });
    expect(secondLoadSave?.dadState.visits).toBe(0);
    expect(secondLoadSave?.dadState.jokesHeard).toEqual([]);

    const meta = createDefaultMetaData();
    meta.resetCount = 2;
    meta.endingsSeen = ['ENDING_A'];
    manager.saveMeta(meta);

    const loadedMeta = manager.loadMeta().data;
    loadedMeta.resetCount = 999;
    loadedMeta.endingsSeen.push('ENDING_C');
    loadedMeta.settings.crt = false;

    const secondLoadMeta = manager.loadMeta().data;
    expect(secondLoadMeta.resetCount).toBe(2);
    expect(secondLoadMeta.endingsSeen).toEqual(['ENDING_A']);
    expect(secondLoadMeta.settings.crt).toBe(true);
  });
});
