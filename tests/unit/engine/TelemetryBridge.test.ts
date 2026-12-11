import { describe, expect, it, vi } from 'vitest';
import type { FreshDebugBridge } from '../../../src/types/game.js';
import {
  TelemetryBridge,
  cloneAndFreeze,
  createInitialSnapshot,
} from '../../../src/engine/TelemetryBridge.js';

describe('TelemetryBridge', () => {
  it('attaches deep-frozen __FRESH_STATE__ and __FRESH_DEBUG__ onto a custom host without polluting Object.prototype', () => {
    const host: {
      __FRESH_STATE__?: ReturnType<typeof createInitialSnapshot>;
      __FRESH_DEBUG__?: FreshDebugBridge;
    } = {};
    const bridge = new TelemetryBridge(host);

    const handlers: FreshDebugBridge = {
      setSeed: vi.fn(),
      warp: vi.fn(),
      setHp: vi.fn(),
      unlockAllTapes: vi.fn(),
      triggerEncounter: vi.fn(),
      grantItem: vi.fn(),
      getSnapshot: () => bridge.getSnapshot(),
    };

    const initial = createInitialSnapshot();
    bridge.attach(initial, handlers);

    expect('__FRESH_STATE__' in host).toBe(true);
    expect('__FRESH_DEBUG__' in host).toBe(true);
    expect('__FRESH_STATE__' in Object.prototype).toBe(false);

    const snap = host.__FRESH_STATE__;
    expect(snap).toBeDefined();
    if (snap === undefined) {
      throw new Error('Expected __FRESH_STATE__ to be defined');
    }
    expect(snap.appMode).toBe('TITLE_SCREEN');
    expect(snap.shadesWord).toBe('YOLO');
    expect(Object.isFrozen(snap)).toBe(true);
    expect(Object.isFrozen(snap.player)).toBe(true);
    expect(Object.isFrozen(snap.saveSummary.inventory)).toBe(true);

    expect(() => {
      host.__FRESH_STATE__ = initial;
    }).toThrow(TypeError);

    expect(() => {
      (snap.player as { hp: number }).hp = 999;
    }).toThrow(TypeError);

    bridge.detach();
    expect('__FRESH_STATE__' in host).toBe(false);
    expect('__FRESH_DEBUG__' in host).toBe(false);
  });

  it('updates frozen snapshots and validates __FRESH_DEBUG__ inputs cleanly', () => {
    const host: {
      __FRESH_STATE__?: ReturnType<typeof createInitialSnapshot>;
      __FRESH_DEBUG__?: FreshDebugBridge;
    } = {};
    const bridge = new TelemetryBridge(host);

    const setSeed = vi.fn();
    const warp = vi.fn();
    const setHp = vi.fn();
    const unlockAllTapes = vi.fn();
    const triggerEncounter = vi.fn();
    const grantItem = vi.fn();

    bridge.attach(createInitialSnapshot(), {
      setSeed,
      warp,
      setHp,
      unlockAllTapes,
      triggerEncounter,
      grantItem,
      getSnapshot: () => bridge.getSnapshot(),
    });

    const debug = host.__FRESH_DEBUG__;
    expect(debug).toBeDefined();

    debug?.setSeed(2026);
    expect(setSeed).toHaveBeenCalledWith(2026);

    debug?.warp('ROOM_DAD_PORCH', 100, 120);
    expect(warp).toHaveBeenCalledWith('ROOM_DAD_PORCH', 100, 120);

    debug?.setHp(12);
    expect(setHp).toHaveBeenCalledWith(12);

    debug?.unlockAllTapes();
    expect(unlockAllTapes).toHaveBeenCalledTimes(1);

    debug?.triggerEncounter('ENEMY_ERROR_SANS');
    expect(triggerEncounter).toHaveBeenCalledWith('ENEMY_ERROR_SANS');

    debug?.grantItem('KEY_DADS_POLAROID');
    expect(grantItem).toHaveBeenCalledWith('KEY_DADS_POLAROID');

    // Validation errors
    expect(() => debug?.setSeed(Number.NaN)).toThrow(RangeError);
    expect(() => debug?.warp('ROOM_INVALID' as 'ROOM_FRESH_CRIB')).toThrow(RangeError);
    expect(() => debug?.warp('ROOM_FRESH_CRIB', Number.NaN, 10)).toThrow(RangeError);
    expect(() => debug?.warp('ROOM_FRESH_CRIB', 10, Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => debug?.setHp(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => debug?.triggerEncounter('ENEMY_NOPE' as 'ENEMY_ERROR_SANS')).toThrow(RangeError);
    expect(() => debug?.grantItem('BAD_ITEM' as 'ITEM_RAD_POP')).toThrow(RangeError);

    const next = createInitialSnapshot();
    next.roomId = 'ROOM_DAD_PORCH';
    bridge.updateSnapshot(next);
    expect(debug?.getSnapshot().roomId).toBe('ROOM_DAD_PORCH');
    expect(cloneAndFreeze(42)).toBe(42);

    bridge.detach();
  });
});
