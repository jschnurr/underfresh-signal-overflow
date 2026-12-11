import { describe, expect, it } from 'vitest';
import { SeededRNG } from '../../../src/engine/SeededRNG.js';

describe('SeededRNG', () => {
  it('produces identical sequences for identical seeds and diverges for distinct seeds', () => {
    const a = new SeededRNG(1337);
    const b = new SeededRNG(1337);
    const c = new SeededRNG(9001);

    const seqA = Array.from({ length: 10 }, () => a.nextFloat());
    const seqB = Array.from({ length: 10 }, () => b.nextFloat());
    const seqC = Array.from({ length: 10 }, () => c.nextFloat());

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
  });

  it('normalizes edge-case seeds (0, negative, 0xffffffff, NaN)', () => {
    const rng = new SeededRNG(0);
    expect(rng.getSeed()).toBe(0);
    expect(rng.nextFloat()).toBeGreaterThanOrEqual(0);

    rng.setSeed(-42);
    expect(rng.getSeed()).toBe((-42 >>> 0) >>> 0);

    rng.setSeed(0xffffffff);
    expect(rng.getSeed()).toBe(0xffffffff);

    rng.setSeed(Number.NaN);
    expect(rng.getSeed()).toBe(0x27021995);
  });

  it('keeps nextFloat strictly inside [0, 1) across 5,000 samples', () => {
    const rng = new SeededRNG(2702);
    for (let i = 0; i < 5000; i += 1) {
      const val = rng.nextFloat();
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThan(1);
    }
  });

  it('enforces nextInt and rangeFloat inclusive/exclusive bounds and throws RangeError on invalid inputs', () => {
    const rng = new SeededRNG(77);

    expect(rng.nextInt(5, 5)).toBe(5);
    expect(rng.rangeFloat(3.5, 3.5)).toBe(3.5);

    const seen = new Set<number>();
    for (let i = 0; i < 100; i += 1) {
      const n = rng.nextInt(1, 3);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(3);
      seen.add(n);

      const f = rng.rangeFloat(-2, 4);
      expect(f).toBeGreaterThanOrEqual(-2);
      expect(f).toBeLessThan(4);
    }
    expect(seen).toEqual(new Set([1, 2, 3]));

    expect(() => rng.nextInt(5, 2)).toThrow(RangeError);
    expect(() => rng.nextInt(Number.NaN, 2)).toThrow(RangeError);
    expect(() => rng.rangeFloat(10, 5)).toThrow(RangeError);
    expect(() => rng.rangeFloat(0, Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it('picks deterministically and shuffles without mutating source array', () => {
    const source = ['YOLO', 'BRO', 'RAD!', 'NOPE', 'LUVU'] as const;
    const rng1 = new SeededRNG(42);
    const rng2 = new SeededRNG(42);

    expect(rng1.pick(source)).toBe(rng2.pick(source));
    expect(() => rng1.pick([])).toThrow(RangeError);

    const s1 = rng1.shuffle(source);
    const s2 = rng2.shuffle(source);
    expect(s1).toEqual(s2);
    expect([...s1].sort()).toEqual([...source].sort());
    expect(source).toEqual(['YOLO', 'BRO', 'RAD!', 'NOPE', 'LUVU']);
  });
});
