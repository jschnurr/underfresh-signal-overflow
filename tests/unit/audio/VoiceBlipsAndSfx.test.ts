import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SfxId, SpeakerId } from '../../../src/types/game.js';
import { SFX_IDS, SPEAKER_IDS } from '../../../src/engine/constants.js';
import { VOICE_BLIP_PROFILES } from '../../../src/lore/characters.js';
import {
  SfxSynth,
  VoiceBlipSynth,
  WebAudioEngine,
  createNoiseBuffer,
} from '../../../src/audio/index.js';
import { MockAudioContext } from './mockAudioContext.js';

describe('VoiceBlipSynth & SfxSynth', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('synthesizes distinct voice blips for all 18 canonical SpeakerIds without NaN/RangeError', () => {
    const ctx = new MockAudioContext({ initialState: 'running' });
    const voiceGain = ctx.createGain();
    const synth = new VoiceBlipSynth(ctx, voiceGain, createNoiseBuffer(ctx, 1.0));

    expect(SPEAKER_IDS).toHaveLength(18);
    for (const speakerId of SPEAKER_IDS) {
      const beforeCount = ctx.oscillators.length;
      synth.play(speakerId);
      const afterCount = ctx.oscillators.length;
      expect(afterCount).toBeGreaterThan(beforeCount);

      const newOscs = ctx.oscillators.slice(beforeCount);
      if (speakerId === 'DAD') {
        for (const osc of newOscs) {
          expect(['triangle', 'sine']).toContain(osc.type);
        }
      }
      const profile = VOICE_BLIP_PROFILES[speakerId];
      expect(profile).toBeDefined();
    }

    synth.stopAll();
    for (const osc of ctx.oscillators) {
      expect(osc.disconnected).toBe(true);
    }
  });

  it('handles expression mood overrides (FRESH genuine_laugh, true_fresh_crack, INK blank_white_eyes)', () => {
    const ctx = new MockAudioContext({ initialState: 'running' });
    const voiceGain = ctx.createGain();
    const synth = new VoiceBlipSynth(ctx, voiceGain, createNoiseBuffer(ctx, 1.0));

    // FRESH + genuine_laugh -> bouncy ascending double square chirp
    synth.play('FRESH', 'genuine_laugh');
    expect(ctx.oscillators).toHaveLength(2);
    expect(ctx.oscillators[0]?.frequency.value).toBeGreaterThanOrEqual(240);
    expect(ctx.oscillators[1]?.frequency.value).toBeGreaterThanOrEqual(325);

    // FRESH + true_fresh_crack -> deep sawtooth + static grit
    const beforeCrack = ctx.oscillators.length;
    synth.play('FRESH', 'true_fresh_crack');
    expect(ctx.oscillators[beforeCrack]?.type).toBe('sawtooth');

    // INK + blank_white_eyes -> flat 300 Hz sine with zero harmonic chime
    const beforeBlank = ctx.oscillators.length;
    synth.play('INK', 'blank_white_eyes');
    const blankOscs = ctx.oscillators.slice(beforeBlank);
    expect(blankOscs).toHaveLength(1);
    expect(blankOscs[0]?.type).toBe('sine');
    expect(blankOscs[0]?.frequency.value).toBe(300);

    // Safely handles unknown speaker or prototype key at runtime
    expect(() => synth.play('__proto__' as SpeakerId)).not.toThrow();
  });

  it('synthesizes all 32 canonical SFX_* cues cleanly and keeps DAD chuckle warm', async () => {
    const ctx = new MockAudioContext({ initialState: 'running' });
    const engine = new WebAudioEngine({ createContext: () => ctx });
    await engine.unlockFromGesture();

    expect(SFX_IDS).toHaveLength(32);

    for (const sfxId of SFX_IDS) {
      const beforeOsc = ctx.oscillators.length;
      const beforeBuf = ctx.bufferSources.length;

      engine.playSfx(sfxId);
      expect(engine.getTelemetry().lastSfxId).toBe(sfxId);

      const createdCount =
        ctx.oscillators.length - beforeOsc + (ctx.bufferSources.length - beforeBuf);
      expect(createdCount).toBeGreaterThan(0);

      if (sfxId === 'SFX_DAD_CHUCKLE') {
        const dadOscs = ctx.oscillators.slice(beforeOsc);
        for (const osc of dadOscs) {
          expect(['triangle', 'sine']).toContain(osc.type);
        }
      }
    }

    // Invalid or prototype-pollution keys must not update lastSfxId or throw.
    const directSynth = new SfxSynth(ctx, ctx.createGain(), createNoiseBuffer(ctx, 1.0));
    expect(directSynth.play('constructor' as SfxId)).toBe(false);
    expect(directSynth.play('SFX_UNKNOWN' as SfxId)).toBe(false);

    engine.playSfx('toString' as SfxId);
    expect(engine.getTelemetry().lastSfxId).toBe('SFX_AIRHORN_TINY');

    directSynth.stopAll();
    engine.dispose();
  });
});
