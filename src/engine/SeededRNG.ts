import type { ISeededRNG } from '../types/game.js';

const DEFAULT_SEED = 0x27021995;

export class SeededRNG implements ISeededRNG {
  private seed = DEFAULT_SEED;
  private state = DEFAULT_SEED;

  constructor(seed = DEFAULT_SEED) {
    this.setSeed(seed);
  }

  public setSeed(seed: number): void {
    const normalized = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : DEFAULT_SEED;
    this.seed = normalized;
    this.state = normalized;
  }

  public getSeed(): number {
    return this.seed;
  }

  public nextFloat(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public nextInt(minInclusive: number, maxInclusive: number): number {
    if (!Number.isFinite(minInclusive) || !Number.isFinite(maxInclusive)) {
      throw new RangeError('Invalid non-finite bounds for nextInt');
    }
    const lo = Math.ceil(minInclusive);
    const hi = Math.floor(maxInclusive);
    if (lo > hi) {
      throw new RangeError(`Invalid nextInt bounds: [${minInclusive}, ${maxInclusive}]`);
    }
    return lo + Math.floor(this.nextFloat() * (hi - lo + 1));
  }

  public rangeFloat(minInclusive: number, maxExclusive: number): number {
    if (
      !Number.isFinite(minInclusive) ||
      !Number.isFinite(maxExclusive) ||
      minInclusive > maxExclusive
    ) {
      throw new RangeError(`Invalid rangeFloat bounds: [${minInclusive}, ${maxExclusive})`);
    }
    if (minInclusive === maxExclusive) {
      return minInclusive;
    }
    return minInclusive + this.nextFloat() * (maxExclusive - minInclusive);
  }

  public pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new RangeError('Cannot pick from empty array');
    }
    const idx = this.nextInt(0, items.length - 1);
    const chosen = items[idx];
    if (chosen === undefined) {
      throw new RangeError(`Pick resolved to undefined at index ${idx}`);
    }
    return chosen;
  }

  public shuffle<T>(items: readonly T[]): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = this.nextInt(0, i);
      const a = out[i];
      const b = out[j];
      if (a !== undefined && b !== undefined) {
        out[i] = b;
        out[j] = a;
      }
    }
    return out;
  }
}
