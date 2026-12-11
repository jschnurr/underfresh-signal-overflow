import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AudioSettings, TapeId } from '../../../src/types/game.js';
import { WebAudioEngine } from '../../../src/audio/index.js';
import { MockAudioContext } from './mockAudioContext.js';

describe('WebAudioEngine', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(window, 'AudioContext');
    Reflect.deleteProperty(window, 'webkitAudioContext');
  });

  it('does not instantiate AudioContext on construction or pre-gesture calls', () => {
    const ctorSpy = vi.fn(() => new MockAudioContext());
    vi.stubGlobal('AudioContext', ctorSpy);

    const engine = new WebAudioEngine();
    expect(ctorSpy).not.toHaveBeenCalled();

    engine.playTrack('TAPE_01_RADICAL_CHILL');
    engine.playBlip('FRESH');
    engine.playSfx('SFX_MENU_CONFIRM');
    engine.applySettings({
      masterVol: 0.7,
      bgmVol: 0.6,
      sfxVol: 0.8,
      voiceVol: 0.5,
      muted: false,
    });

    expect(ctorSpy).not.toHaveBeenCalled();
    const telemetry = engine.getTelemetry();
    expect(telemetry.unlocked).toBe(false);
    expect(telemetry.contextState).toBe('uninitialized');
    expect(telemetry.currentTrackId).toBeNull();
    expect(telemetry.currentTime).toBe(0);
    expect(telemetry.analyserEnergy).toBe(0);
    expect(telemetry.muted).toBe(false);
    expect(telemetry.lastSfxId).toBeNull();

    engine.dispose();
  });

  it('gracefully degrades when Web Audio API is unavailable (jsdom default)', async () => {
    const engine = new WebAudioEngine({ createContext: () => null });
    await expect(engine.unlockFromGesture()).resolves.toBeUndefined();

    const telemetry = engine.getTelemetry();
    expect(telemetry.unlocked).toBe(false);
    expect(telemetry.contextState).toBe('uninitialized');
    expect(telemetry.analyserEnergy).toBe(0);

    engine.dispose();
  });

  it('unlocks on gesture, handles concurrent unlock calls, and flushes queued track & in-flight sfx', async () => {
    vi.useFakeTimers();
    const mockCtx = new MockAudioContext({ initialState: 'suspended' });
    const createSpy = vi.fn(() => mockCtx);

    const engine = new WebAudioEngine({ createContext: createSpy });
    engine.playTrack('TAPE_01_RADICAL_CHILL');
    engine.playTrack('TAPE_02_SKATE_OR_BE_SK8D');

    // Concurrent calls should share one AudioContext and one resume flow.
    const p1 = engine.unlockFromGesture();
    engine.playSfx('SFX_MENU_CONFIRM');
    const p2 = engine.unlockFromGesture();
    await Promise.all([p1, p2]);

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(mockCtx.resumeCalls).toBe(1);

    mockCtx.advanceTime(0.05);
    const telemetry = engine.getTelemetry();
    expect(telemetry.unlocked).toBe(true);
    expect(telemetry.contextState).toBe('running');
    expect(telemetry.currentTrackId).toBe('TAPE_02_SKATE_OR_BE_SK8D');
    expect(telemetry.lastSfxId).toBe('SFX_MENU_CONFIRM');
    expect(telemetry.analyserEnergy).toBeGreaterThan(0);

    engine.dispose();
  });

  it('cancels queued track cleanly if stopTrack() is called before unlockFromGesture()', async () => {
    vi.useFakeTimers();
    const mockCtx = new MockAudioContext({ initialState: 'running' });
    const engine = new WebAudioEngine({ createContext: () => mockCtx });

    engine.playTrack('TAPE_04_FURBY_FUNK');
    engine.stopTrack();
    await engine.unlockFromGesture();

    const telemetry = engine.getTelemetry();
    expect(telemetry.unlocked).toBe(true);
    expect(telemetry.currentTrackId).toBeNull();
    expect(telemetry.analyserEnergy).toBe(0);

    engine.dispose();
  });

  it('allows retry when AudioContext stays suspended on first unlock attempt', async () => {
    let allowRun = false;
    const mockCtx = new MockAudioContext({
      initialState: 'suspended',
      resumeShouldStaySuspended: true,
    });
    const engine = new WebAudioEngine({
      createContext: () => ({
        get state(): 'suspended' | 'running' | 'closed' {
          return mockCtx.state;
        },
        get currentTime(): number {
          return mockCtx.currentTime;
        },
        sampleRate: mockCtx.sampleRate,
        destination: mockCtx.destination,
        createGain: () => mockCtx.createGain(),
        createOscillator: () => mockCtx.createOscillator(),
        createBiquadFilter: () => mockCtx.createBiquadFilter(),
        createBufferSource: () => mockCtx.createBufferSource(),
        createBuffer: (c, l, s) => mockCtx.createBuffer(c, l, s),
        createDynamicsCompressor: () => mockCtx.createDynamicsCompressor(),
        createAnalyser: () => mockCtx.createAnalyser(),
        resume: async () => {
          mockCtx.resumeCalls += 1;
          await Promise.resolve();
          if (allowRun) {
            mockCtx.state = 'running';
          }
        },
        close: () => mockCtx.close(),
      }),
    });

    await engine.unlockFromGesture();
    expect(engine.getTelemetry().unlocked).toBe(false);
    expect(engine.getTelemetry().contextState).toBe('suspended');

    allowRun = true;
    await engine.unlockFromGesture();
    expect(engine.getTelemetry().unlocked).toBe(true);
    expect(engine.getTelemetry().contextState).toBe('running');

    engine.dispose();
  });

  it('routes [bgm, sfx, voice] -> compressor -> masterGain -> analyser -> destination and silences on mute/zero masterVol', async () => {
    vi.useFakeTimers();
    const mockCtx = new MockAudioContext({ initialState: 'running' });
    const engine = new WebAudioEngine({
      createContext: () => mockCtx,
      initialSettings: {
        masterVol: 0.9,
        bgmVol: 0.7,
        sfxVol: 0.8,
        voiceVol: 0.85,
        muted: false,
      },
    });

    await engine.unlockFromGesture();
    engine.playTrack('TAPE_01_RADICAL_CHILL');
    mockCtx.advanceTime(0.02);

    expect(mockCtx.compressors).toHaveLength(1);
    expect(mockCtx.analysers).toHaveLength(1);
    const comp = mockCtx.compressors[0];
    const analyser = mockCtx.analysers[0];
    expect(comp).toBeDefined();
    expect(analyser).toBeDefined();
    expect(analyser?.outputs.has(mockCtx.destination)).toBe(true);
    expect(engine.getTelemetry().analyserEnergy).toBeGreaterThan(0);

    // Muting silences analyserEnergy cleanly (<= 0.001) while staying running.
    engine.applySettings({
      masterVol: 0.9,
      bgmVol: 0.7,
      sfxVol: 0.8,
      voiceVol: 0.85,
      muted: true,
    });
    const mutedTelemetry = engine.getTelemetry();
    expect(mutedTelemetry.contextState).toBe('running');
    expect(mutedTelemetry.muted).toBe(true);
    expect(mutedTelemetry.analyserEnergy).toBeLessThanOrEqual(0.001);

    // Also verify analyser physical upstream masterGain is zeroed (index 3 before trackBus).
    const masterGainNode = mockCtx.gains[3];
    expect(masterGainNode?.gain.value).toBe(0);

    // Unmute restores signal energy.
    engine.applySettings({
      masterVol: 0.8,
      bgmVol: 0.7,
      sfxVol: 0.8,
      voiceVol: 0.85,
      muted: false,
    });
    expect(engine.getTelemetry().analyserEnergy).toBeGreaterThan(0);

    // Zero masterVol also silences analyserEnergy cleanly.
    engine.applySettings({
      masterVol: 0,
      bgmVol: 0.7,
      sfxVol: 0.8,
      voiceVol: 0.85,
      muted: false,
    });
    expect(engine.getTelemetry().analyserEnergy).toBeLessThanOrEqual(0.001);

    engine.dispose();
  });

  it('preserves muted reload settings across unlockFromGesture without emitting energy', async () => {
    vi.useFakeTimers();
    const mockCtx = new MockAudioContext({ initialState: 'running' });
    const engine = new WebAudioEngine({
      createContext: () => mockCtx,
      initialSettings: { muted: true, masterVol: 0.8, bgmVol: 0.7, sfxVol: 0.8, voiceVol: 0.8 },
    });

    engine.playTrack('TAPE_05_PORCH_LIGHT');
    await engine.unlockFromGesture();
    mockCtx.advanceTime(0.05);

    const telemetry = engine.getTelemetry();
    expect(telemetry.unlocked).toBe(true);
    expect(telemetry.contextState).toBe('running');
    expect(telemetry.muted).toBe(true);
    expect(telemetry.analyserEnergy).toBeLessThanOrEqual(0.001);

    engine.dispose();
  });

  it('clamps out-of-range, NaN, and Infinity volume values cleanly to [0, 1]', async () => {
    const mockCtx = new MockAudioContext({ initialState: 'running' });
    const engine = new WebAudioEngine({ createContext: () => mockCtx });
    await engine.unlockFromGesture();

    const weirdSettings: AudioSettings = {
      masterVol: 99,
      bgmVol: -5,
      sfxVol: Number.NaN,
      voiceVol: Number.POSITIVE_INFINITY,
      muted: false,
    };
    expect(() => engine.applySettings(weirdSettings)).not.toThrow();

    // Gains indices: 0=bgm, 1=sfx, 2=voice, 3=master (Wait: index 3 before trackBus)
    expect(mockCtx.gains[0]?.gain.value).toBe(0);
    expect(mockCtx.gains[1]?.gain.value).toBeGreaterThanOrEqual(0);
    expect(mockCtx.gains[1]?.gain.value).toBeLessThanOrEqual(1);
    expect(mockCtx.gains[2]?.gain.value).toBeGreaterThanOrEqual(0);
    expect(mockCtx.gains[2]?.gain.value).toBeLessThanOrEqual(1);
    expect(mockCtx.gains[3]?.gain.value).toBe(1);

    engine.dispose();
  });

  it('supports isolated channel soloing (bgmVol=0 with voiceVol=1 or sfxVol=1) and idempotent dispose', async () => {
    vi.useFakeTimers();
    const mockCtx = new MockAudioContext({ initialState: 'running' });
    const engine = new WebAudioEngine({ createContext: () => mockCtx });
    await engine.unlockFromGesture();

    engine.playTrack('TAPE_01_RADICAL_CHILL');
    engine.applySettings({
      masterVol: 1,
      bgmVol: 0,
      sfxVol: 0,
      voiceVol: 1,
      muted: false,
    });

    // Only voice blips should emit energy when bgm=0 & sfx=0.
    expect(engine.getTelemetry().analyserEnergy).toBe(0);
    engine.playBlip('FRESH');
    expect(engine.getTelemetry().analyserEnergy).toBeGreaterThan(0);

    // Switching solo to SFX only
    mockCtx.advanceTime(0.5);
    expect(engine.getTelemetry().analyserEnergy).toBe(0);
    engine.applySettings({
      masterVol: 1,
      bgmVol: 0,
      sfxVol: 1,
      voiceVol: 0,
      muted: false,
    });
    engine.playSfx('SFX_KICKFLIP');
    expect(engine.getTelemetry().analyserEnergy).toBeGreaterThan(0);

    // Invalid track at runtime is ignored safely
    engine.playTrack('TAPE_DOES_NOT_EXIST' as TapeId);
    expect(engine.getTelemetry().currentTrackId).toBe('TAPE_01_RADICAL_CHILL');

    engine.dispose();
    engine.dispose(); // idempotent
    expect(mockCtx.closeCalls).toBe(1);
    expect(engine.getTelemetry().unlocked).toBe(false);
    expect(engine.getTelemetry().contextState).toBe('closed');
  });
});
