import { describe, expect, it, vi } from 'vitest';
import { GameLoop, MAX_FRAME_DT, STEP } from '../../../src/engine/GameLoop.js';

describe('GameLoop', () => {
  it('exposes exact 60Hz STEP and MAX_FRAME_DT constants', () => {
    expect(STEP).toBeCloseTo(1 / 60, 10);
    expect(MAX_FRAME_DT).toBeCloseTo(4 / 60, 10);
  });

  it('accumulates sub-steps across frames cleanly', () => {
    const ticks: number[] = [];
    const alphas: number[] = [];
    const loop = new GameLoop({
      onTick: (_stepSec, tickCount) => {
        ticks.push(tickCount);
      },
      onRender: (alpha) => {
        alphas.push(alpha);
      },
    });

    expect(loop.step(0.01)).toBe(0);
    expect(ticks).toEqual([]);
    expect(loop.step(0.01)).toBe(1);
    expect(ticks).toEqual([1]);
    expect(loop.getTickCount()).toBe(1);
    expect(loop.getAccumulator()).toBeCloseTo(0.02 - STEP, 10);
    expect(alphas[1]).toBeCloseTo((0.02 - STEP) / STEP, 6);
  });

  it('runs exact multi-step intervals without drift', () => {
    const onTick = vi.fn();
    const onRender = vi.fn();
    const loop = new GameLoop({ onTick, onRender });

    const count = loop.step(3 * STEP);
    expect(count).toBe(3);
    expect(onTick).toHaveBeenCalledTimes(3);
    expect(onTick).toHaveBeenNthCalledWith(1, STEP, 1);
    expect(onTick).toHaveBeenNthCalledWith(3, STEP, 3);
    expect(onRender).toHaveBeenCalledTimes(1);
    const firstAlphaCall = onRender.mock.calls[0];
    expect(firstAlphaCall?.[0]).toBeCloseTo(0, 6);
  });

  it('clamps lag spikes (0.5s and 10s) to MAX_FRAME_DT (4 ticks max)', () => {
    const onTick = vi.fn();
    const loop = new GameLoop({ onTick });

    expect(loop.step(0.5)).toBe(4);
    expect(loop.step(10)).toBe(4);
    expect(loop.getTickCount()).toBe(8);
  });

  it('ignores non-positive, NaN, and non-finite dtSec values', () => {
    const onTick = vi.fn();
    const loop = new GameLoop({ onTick });

    expect(loop.step(0)).toBe(0);
    expect(loop.step(-0.2)).toBe(0);
    expect(loop.step(Number.NaN)).toBe(0);
    expect(loop.step(Number.POSITIVE_INFINITY)).toBe(0);
    expect(onTick).not.toHaveBeenCalled();
  });

  it('manages injected requestFrame/cancelFrame cleanly across start and stop', () => {
    let nextId = 1;
    const queued = new Map<number, (tsMs: number) => void>();
    const cancelFrame = vi.fn((id: number) => {
      queued.delete(id);
    });
    const requestFrame = vi.fn((cb: (tsMs: number) => void) => {
      const id = nextId;
      nextId += 1;
      queued.set(id, cb);
      return id;
    });

    const onTick = vi.fn();
    const onRender = vi.fn();
    const loop = new GameLoop({
      onTick,
      onRender,
      requestFrame,
      cancelFrame,
    });

    loop.start();
    loop.start(); // idempotent double start
    expect(loop.isRunning()).toBe(true);
    expect(requestFrame).toHaveBeenCalledTimes(1);

    // Frame 0 only establishes timestamp baseline
    const frame0 = queued.get(1);
    expect(frame0).toBeDefined();
    queued.delete(1);
    frame0?.(1000);
    expect(onTick).toHaveBeenCalledTimes(0);
    expect(onRender).toHaveBeenCalledTimes(1);

    // Frame 1 advances ~33.34ms -> 2 ticks
    const frame1 = queued.get(2);
    expect(frame1).toBeDefined();
    queued.delete(2);
    frame1?.(1033.34);
    expect(onTick).toHaveBeenCalledTimes(2);

    loop.stop();
    expect(loop.isRunning()).toBe(false);
    expect(cancelFrame).toHaveBeenCalledWith(3);

    // Calling stale callback after stop is a safe no-op
    frame1?.(1050);
    expect(onTick).toHaveBeenCalledTimes(2);
  });

  it('resets tickCount and accumulator cleanly and stops default timers safely', () => {
    const onTick = vi.fn();
    const loop = new GameLoop({ onTick });

    loop.step(0.04);
    expect(loop.getTickCount()).toBe(2);
    expect(loop.getAccumulator()).toBeGreaterThan(0);

    loop.reset();
    expect(loop.getTickCount()).toBe(0);
    expect(loop.getAccumulator()).toBe(0);

    loop.start();
    expect(loop.isRunning()).toBe(true);
    loop.stop();
    expect(loop.isRunning()).toBe(false);
  });

  it('ignores non-finite rAF timestamps without poisoning lastTimestampMs', () => {
    let nextId = 1;
    const queued = new Map<number, (tsMs: number) => void>();
    const requestFrame = vi.fn((cb: (tsMs: number) => void) => {
      const id = nextId;
      nextId += 1;
      queued.set(id, cb);
      return id;
    });
    const cancelFrame = vi.fn((id: number) => {
      queued.delete(id);
    });
    const onTick = vi.fn();

    const loop = new GameLoop({ onTick, requestFrame, cancelFrame });
    loop.start();

    const cb0 = queued.get(1);
    queued.delete(1);
    cb0?.(1000);
    expect(onTick).toHaveBeenCalledTimes(0);

    const cb1 = queued.get(2);
    queued.delete(2);
    cb1?.(Number.NaN);
    expect(onTick).toHaveBeenCalledTimes(0);

    const cb2 = queued.get(3);
    queued.delete(3);
    cb2?.(Number.POSITIVE_INFINITY);
    expect(onTick).toHaveBeenCalledTimes(0);

    const cb3 = queued.get(4);
    queued.delete(4);
    cb3?.(1033.34);
    expect(onTick).toHaveBeenCalledTimes(2);

    loop.stop();
  });
});
