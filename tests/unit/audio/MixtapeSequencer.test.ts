import { afterEach, describe, expect, it, vi } from 'vitest';
import { TAPE_IDS } from '../../../src/engine/constants.js';
import { MIXTAPES } from '../../../src/lore/items.js';
import {
  LOOKAHEAD_INTERVAL_MS,
  MIXTAPE_PATTERNS,
  MixtapeSequencer,
  SCHEDULE_AHEAD_SEC,
  createNoiseBuffer,
  getAllTrackMetadata,
  getTrackMetadata,
} from '../../../src/audio/index.js';
import { MockAudioContext } from './mockAudioContext.js';

describe('MixtapeSequencer', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('syncs metadata and pattern definitions cleanly for all 6 canonical TapeIds', () => {
    const allMeta = getAllTrackMetadata();
    expect(allMeta).toHaveLength(6);

    for (const tapeId of TAPE_IDS) {
      const meta = getTrackMetadata(tapeId);
      const lore = MIXTAPES[tapeId];
      const pattern = MIXTAPE_PATTERNS[tapeId];

      expect(meta.id).toBe(tapeId);
      expect(meta.bpm).toBe(lore.bpm);
      expect(meta.musicalKey).toBe(lore.musicalKey);
      expect(meta.isPorchTheme).toBe(lore.isPorchTheme);
      expect(pattern.stepCount).toBe(64);
      expect(pattern.lead).toHaveLength(64);
      expect(pattern.bass).toHaveLength(64);
      expect(pattern.harmony).toHaveLength(64);
      expect(pattern.drums).toHaveLength(64);
    }

    expect(LOOKAHEAD_INTERVAL_MS).toBe(25);
    expect(SCHEDULE_AHEAD_SEC).toBe(0.1);
  });

  it('schedules notes across lookahead ticks for all 6 mixtapes without invalid AudioParam targets', () => {
    vi.useFakeTimers();

    for (const tapeId of TAPE_IDS) {
      const ctx = new MockAudioContext({ initialState: 'running' });
      const bgmGain = ctx.createGain();
      const noise = createNoiseBuffer(ctx, 1.0);
      const seq = new MixtapeSequencer(ctx, bgmGain, noise);

      expect(seq.start(tapeId)).toBe(true);
      expect(seq.isRunning()).toBe(true);
      expect(seq.getActiveTrackId()).toBe(tapeId);

      // Advance audio clock and fake timers across multiple bars.
      for (let i = 0; i < 10; i += 1) {
        ctx.advanceTime(0.1);
        vi.advanceTimersByTime(100);
      }

      expect(ctx.oscillators.length).toBeGreaterThan(0);

      for (const gain of ctx.gains) {
        for (const call of gain.gain.scheduledCalls) {
          expect(Number.isFinite(call.value)).toBe(true);
          expect(Number.isFinite(call.time)).toBe(true);
          if (call.method === 'exponentialRampToValueAtTime') {
            expect(call.value).toBeGreaterThan(0);
          }
        }
      }

      seq.dispose();
      expect(seq.isRunning()).toBe(false);
    }
  });

  it('strictly enforces TAPE_05_PORCH_LIGHT warm 82 BPM F Maj7 triangle/sine palette with ZERO square or sawtooth waves', () => {
    vi.useFakeTimers();
    const ctx = new MockAudioContext({ initialState: 'running' });
    const bgmGain = ctx.createGain();
    const noise = createNoiseBuffer(ctx, 1.0);
    const seq = new MixtapeSequencer(ctx, bgmGain, noise);

    expect(getTrackMetadata('TAPE_05_PORCH_LIGHT').bpm).toBe(82);
    expect(getTrackMetadata('TAPE_05_PORCH_LIGHT').musicalKey).toBe('F Maj7');
    expect(getTrackMetadata('TAPE_05_PORCH_LIGHT').isPorchTheme).toBe(true);

    seq.start('TAPE_05_PORCH_LIGHT');
    // Cover full 64-step cycle (~11.7s at 82 BPM).
    for (let i = 0; i < 60; i += 1) {
      ctx.advanceTime(0.2);
      vi.advanceTimersByTime(200);
    }

    expect(ctx.oscillators.length).toBeGreaterThan(10);
    for (const osc of ctx.oscillators) {
      expect(osc.type).not.toBe('square');
      expect(osc.type).not.toBe('sawtooth');
      expect(['sine', 'triangle']).toContain(osc.type);
    }

    // Master warm low-pass filter around 1050 Hz must be attached.
    const lowpassFilters = ctx.filters.filter((f) => f.type === 'lowpass');
    expect(lowpassFilters.length).toBeGreaterThan(0);
    expect(lowpassFilters.some((f) => f.frequency.value <= 1100)).toBe(true);

    seq.dispose();
  });

  it('stops previous track nodes and clears intervals cleanly on rapid track switching', () => {
    vi.useFakeTimers();
    const ctx = new MockAudioContext({ initialState: 'running' });
    const bgmGain = ctx.createGain();
    const noise = createNoiseBuffer(ctx, 1.0);
    const seq = new MixtapeSequencer(ctx, bgmGain, noise);

    for (const tapeId of TAPE_IDS) {
      seq.start(tapeId);
      vi.advanceTimersByTime(25);
    }

    expect(seq.getActiveTrackId()).toBe('TAPE_06_MEGALORADICAL');
    // Exactly one active timer remains; disposing clears all timers cleanly.
    seq.dispose();
    expect(vi.getTimerCount()).toBe(0);

    // Every prior track bus except possibly final cleaned-up bus was disconnected.
    const disconnectedGains = ctx.gains.filter((g) => g.disconnected);
    expect(disconnectedGains.length).toBeGreaterThanOrEqual(6);
  });

  it('handles background tab-stall recovery and invalid TapeIds safely', () => {
    vi.useFakeTimers();
    const ctx = new MockAudioContext({ initialState: 'running' });
    const bgmGain = ctx.createGain();
    const seq = new MixtapeSequencer(ctx, bgmGain, createNoiseBuffer(ctx, 1.0));

    expect(seq.start('TAPE_INVALID' as unknown as (typeof TAPE_IDS)[number])).toBe(false);
    expect(seq.start('TAPE_03_STATIC_ERROR')).toBe(true);

    // Simulate 5-second background tab stall without blowing up scheduled node count.
    ctx.advanceTime(5.0);
    vi.advanceTimersByTime(25);
    expect(ctx.oscillators.length).toBeLessThan(80);

    seq.dispose();
  });
});
