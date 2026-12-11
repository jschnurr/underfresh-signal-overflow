import { MAX_FRAME_DT, STEP } from './constants.js';

export { MAX_FRAME_DT, STEP };

export interface GameLoopOptions {
  onTick: (stepSec: number, tickCount: number) => void;
  onRender?: ((alpha: number) => void) | undefined;
  requestFrame?: ((cb: (tsMs: number) => void) => number) | undefined;
  cancelFrame?: ((id: number) => void) | undefined;
}

const fallbackTimers = new Map<number, ReturnType<typeof setTimeout>>();
let nextFallbackTimerId = 1;

function defaultRequestFrame(cb: (tsMs: number) => void): number {
  if (typeof globalThis.requestAnimationFrame === 'function') {
    return globalThis.requestAnimationFrame(cb);
  }
  const id = nextFallbackTimerId;
  nextFallbackTimerId += 1;
  const handle = globalThis.setTimeout(() => {
    fallbackTimers.delete(id);
    cb(Date.now());
  }, 16);
  fallbackTimers.set(id, handle);
  return id;
}

function defaultCancelFrame(id: number): void {
  if (typeof globalThis.cancelAnimationFrame === 'function') {
    globalThis.cancelAnimationFrame(id);
    return;
  }
  const handle = fallbackTimers.get(id);
  if (handle !== undefined) {
    globalThis.clearTimeout(handle);
    fallbackTimers.delete(id);
  }
}

export class GameLoop {
  private readonly onTick: (stepSec: number, tickCount: number) => void;
  private readonly onRender: ((alpha: number) => void) | undefined;
  private readonly requestFrame: (cb: (tsMs: number) => void) => number;
  private readonly cancelFrame: (id: number) => void;

  private accumulator = 0;
  private tickCount = 0;
  private running = false;
  private rafId: number | null = null;
  private lastTimestampMs: number | null = null;

  constructor(options: GameLoopOptions) {
    this.onTick = options.onTick;
    this.onRender = options.onRender;
    this.requestFrame = options.requestFrame ?? defaultRequestFrame;
    this.cancelFrame = options.cancelFrame ?? defaultCancelFrame;
  }

  public step(dtSec: number): number {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return 0;
    }

    const clamped = Math.min(dtSec, MAX_FRAME_DT);
    this.accumulator += clamped;

    let ticks = 0;
    const epsilon = 1e-12;
    while (this.accumulator + epsilon >= STEP) {
      this.accumulator = Math.max(0, this.accumulator - STEP);
      this.tickCount += 1;
      ticks += 1;
      this.onTick(STEP, this.tickCount);
    }

    this.onRender?.(this.accumulator / STEP);
    return ticks;
  }

  public start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.lastTimestampMs = null;
    this.rafId = this.requestFrame(this.frameCallback);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      this.cancelFrame(this.rafId);
      this.rafId = null;
    }
    this.lastTimestampMs = null;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public getTickCount(): number {
    return this.tickCount;
  }

  public getAccumulator(): number {
    return this.accumulator;
  }

  public reset(): void {
    this.accumulator = 0;
    this.tickCount = 0;
    this.lastTimestampMs = null;
  }

  private readonly frameCallback = (timestampMs: number): void => {
    if (!this.running) {
      return;
    }

    if (!Number.isFinite(timestampMs)) {
      if (this.isRunning()) {
        this.rafId = this.requestFrame(this.frameCallback);
      }
      return;
    }

    if (this.lastTimestampMs === null) {
      this.lastTimestampMs = timestampMs;
      this.onRender?.(this.accumulator / STEP);
    } else {
      const dtSec = (timestampMs - this.lastTimestampMs) / 1000;
      this.lastTimestampMs = timestampMs;
      this.step(dtSec);
    }

    if (this.isRunning()) {
      this.rafId = this.requestFrame(this.frameCallback);
    }
  };
}
