import type { SfxId } from '../types/game.js';
import {
  type AudioBufferLike,
  type AudioContextLike,
  type AudioNodeLike,
  type AudioScheduledSourceNodeLike,
  type FilterKind,
  MIN_EXP_GAIN,
  type OscillatorWave,
  clampFreqHz,
  clampGain,
  rampAudioParamExpSafe,
  rampAudioParamLinearSafe,
  setAudioParamSafe,
} from './types.js';

interface ScheduledSfxEntry {
  readonly node: AudioScheduledSourceNodeLike;
  readonly endTime: number;
}

interface SfxHelpers {
  tone(
    wave: OscillatorWave,
    startHz: number,
    endHz: number,
    offsetSec: number,
    durSec: number,
    gain: number,
    filter?: { kind: FilterKind; freqHz: number; q?: number },
  ): void;
  noise(
    offsetSec: number,
    durSec: number,
    gain: number,
    filterKind: FilterKind,
    freqHz: number,
    q?: number,
  ): void;
}

type SfxBuilder = (h: SfxHelpers) => void;

const SFX_BUILDERS: Readonly<Record<SfxId, SfxBuilder>> = {
  SFX_MENU_MOVE: (h) => {
    h.tone('square', 440, 480, 0, 0.028, 0.22);
  },
  SFX_MENU_CONFIRM: (h) => {
    h.tone('triangle', 523.25, 523.25, 0, 0.04, 0.34);
    h.tone('square', 783.99, 783.99, 0.036, 0.055, 0.24);
  },
  SFX_MENU_CANCEL: (h) => {
    h.tone('triangle', 392, 261.63, 0, 0.075, 0.3);
  },
  SFX_SAVE_STAR: (h) => {
    const notes = [523.25, 659.25, 783.99, 1046.5] as const;
    notes.forEach((hz, idx) => {
      const start = idx * 0.075;
      h.tone('triangle', hz, hz, start, 0.16, 0.34);
      h.tone('sine', hz * 2, hz * 2, start, 0.14, 0.14);
    });
  },
  SFX_HEAL: (h) => {
    const notes = [440, 554.37, 659.25, 880] as const;
    notes.forEach((hz, idx) => {
      h.tone('sine', hz, hz * 1.03, idx * 0.05, 0.1, 0.28);
    });
  },
  SFX_EQUIP: (h) => {
    h.tone('triangle', 330, 660, 0, 0.06, 0.32);
    h.tone('square', 660, 880, 0.045, 0.045, 0.18);
  },
  SFX_ITEM_MUNCH: (h) => {
    for (let i = 0; i < 3; i += 1) {
      const t = i * 0.048;
      h.noise(t, 0.035, 0.24, 'bandpass', 1400, 1.8);
      h.tone('triangle', 190 - i * 18, 130, t, 0.04, 0.22);
    }
  },
  SFX_TAPE_SWAP: (h) => {
    h.noise(0, 0.03, 0.28, 'highpass', 1800, 1.0);
    h.tone('triangle', 160, 110, 0.015, 0.045, 0.3);
    h.noise(0.05, 0.03, 0.24, 'bandpass', 2400, 1.5);
    h.tone('square', 440, 660, 0.075, 0.055, 0.2);
  },
  SFX_TAPE_LOCKED: (h) => {
    h.tone('triangle', 150, 110, 0, 0.085, 0.3);
    h.noise(0.01, 0.04, 0.16, 'lowpass', 700, 0.8);
  },
  SFX_TUNER_STATIC: (h) => {
    h.noise(0, 0.19, 0.26, 'bandpass', 1850, 2.5);
    h.tone('sine', 960, 620, 0.02, 0.14, 0.14);
  },
  SFX_POOF: (h) => {
    h.noise(0, 0.14, 0.28, 'highpass', 1100, 0.9);
    h.tone('sine', 240, 560, 0.02, 0.13, 0.26);
  },
  SFX_KICKFLIP: (h) => {
    h.noise(0, 0.035, 0.3, 'highpass', 2000, 1.2);
    h.tone('triangle', 260, 620, 0.02, 0.14, 0.3);
    h.noise(0.14, 0.03, 0.24, 'bandpass', 2600, 1.4);
    h.noise(0.19, 0.03, 0.24, 'bandpass', 2200, 1.4);
  },
  SFX_RAIL_GRIND: (h) => {
    h.noise(0, 0.17, 0.24, 'bandpass', 3200, 3.2);
    h.tone('triangle', 740, 920, 0, 0.16, 0.16);
  },
  SFX_WIPEOUT_BONK: (h) => {
    h.tone('triangle', 220, 95, 0, 0.14, 0.4);
    h.tone('sine', 330, 140, 0.02, 0.13, 0.22);
    h.noise(0, 0.06, 0.2, 'lowpass', 650, 0.8);
  },
  SFX_BATTLE_FLASH: (h) => {
    h.tone('square', 987.77, 987.77, 0, 0.075, 0.28);
  },
  SFX_BATTLE_SLIDE: (h) => {
    h.tone('triangle', 600, 240, 0, 0.16, 0.34);
    h.noise(0, 0.15, 0.18, 'bandpass', 900, 1.2);
  },
  SFX_SLASH: (h) => {
    h.noise(0, 0.15, 0.34, 'bandpass', 2200, 1.1);
    h.tone('sawtooth', 700, 180, 0.01, 0.17, 0.26, { kind: 'lowpass', freqHz: 2400 });
  },
  SFX_CRIT: (h) => {
    h.tone('square', 523.25, 523.25, 0, 0.22, 0.24);
    h.tone('square', 783.99, 783.99, 0.02, 0.24, 0.22);
    h.tone('triangle', 1046.5, 1318.5, 0.04, 0.26, 0.28);
    h.noise(0, 0.09, 0.26, 'highpass', 1800, 1.0);
  },
  SFX_MISS: (h) => {
    h.tone('triangle', 480, 260, 0, 0.13, 0.28);
    h.tone('sine', 340, 220, 0.03, 0.1, 0.2);
  },
  SFX_HURT: (h) => {
    h.tone('square', 200, 70, 0, 0.15, 0.34);
    h.noise(0, 0.11, 0.32, 'bandpass', 900, 1.2);
  },
  SFX_GRAZE: (h) => {
    h.tone('sine', 1200, 1600, 0, 0.042, 0.22);
  },
  SFX_SHIELD_PARRY: (h) => {
    h.tone('triangle', 880, 1174.66, 0, 0.085, 0.34);
    h.tone('sine', 1760, 1760, 0.015, 0.07, 0.18);
  },
  SFX_BLASTER_SHOOT: (h) => {
    h.tone('square', 880, 220, 0, 0.09, 0.24, { kind: 'lowpass', freqHz: 2800 });
  },
  SFX_SPARE: (h) => {
    const notes = [523.25, 659.25, 783.99, 987.77, 1318.51] as const;
    notes.forEach((hz, idx) => {
      h.tone('sine', hz, hz, idx * 0.055, 0.16, 0.26);
    });
  },
  SFX_FLEE: (h) => {
    for (let i = 0; i < 5; i += 1) {
      h.tone('triangle', 320 + i * 75, 420 + i * 85, i * 0.048, 0.04, 0.25);
    }
  },
  SFX_SOUL_SHATTER: (h) => {
    h.noise(0, 0.08, 0.36, 'highpass', 1200, 1.1);
    const shards = [520, 410, 290, 160] as const;
    shards.forEach((hz, idx) => {
      h.tone('sawtooth', hz, hz * 0.6, 0.05 + idx * 0.08, 0.12, 0.24, {
        kind: 'lowpass',
        freqHz: 2000,
      });
    });
  },
  SFX_CENSOR_CHIRP: (h) => {
    h.tone('square', 520, 780, 0, 0.075, 0.28, { kind: 'bandpass', freqHz: 1100, q: 1.5 });
    h.noise(0.01, 0.055, 0.22, 'highpass', 2400, 1.4);
  },
  SFX_FURBY_POP: (h) => {
    h.tone('sine', 620, 440, 0, 0.09, 0.3);
    h.tone('sine', 780, 960, 0.08, 0.08, 0.24);
    h.noise(0.11, 0.12, 0.3, 'bandpass', 1900, 1.3);
  },
  SFX_ERROR_GLITCH: (h) => {
    const hops = [210, 740, 330, 880] as const;
    hops.forEach((hz, idx) => {
      h.tone('square', hz, hz, idx * 0.048, 0.044, 0.24);
    });
    h.noise(0.02, 0.16, 0.2, 'bandpass', 2800, 2.4);
  },
  SFX_DAD_CHUCKLE: (h) => {
    // Warm low-pass triangle baritone "heh-heh-heh" — zero harsh square/sawtooth waves.
    const pulses = [130, 155, 140] as const;
    pulses.forEach((hz, idx) => {
      const start = idx * 0.078;
      h.tone('triangle', hz, hz * 0.94, start, 0.068, 0.36, {
        kind: 'lowpass',
        freqHz: 620,
        q: 0.7,
      });
      h.tone('sine', hz * 2, hz * 1.9, start, 0.048, 0.12, {
        kind: 'lowpass',
        freqHz: 750,
        q: 0.7,
      });
    });
  },
  SFX_FRESH_LAUGH: (h) => {
    const laugh = [240, 300, 360, 420] as const;
    laugh.forEach((hz, idx) => {
      h.tone('square', hz, hz * 1.08, idx * 0.062, 0.065, 0.24, {
        kind: 'lowpass',
        freqHz: 2200,
      });
    });
  },
  SFX_AIRHORN_TINY: (h) => {
    const chord = [493.88, 622.25, 739.99] as const;
    const bursts = [
      { start: 0, dur: 0.065 },
      { start: 0.085, dur: 0.065 },
      { start: 0.17, dur: 0.17 },
    ] as const;
    for (const burst of bursts) {
      for (const hz of chord) {
        h.tone('sawtooth', hz, hz * 0.985, burst.start, burst.dur, 0.14, {
          kind: 'lowpass',
          freqHz: 2600,
        });
      }
    }
  },
};

export class SfxSynth {
  private readonly ctx: AudioContextLike;
  private readonly destination: AudioNodeLike;
  private readonly noiseBuffer: AudioBufferLike;
  private readonly activeSources = new Set<ScheduledSfxEntry>();

  constructor(ctx: AudioContextLike, destination: AudioNodeLike, noiseBuffer: AudioBufferLike) {
    this.ctx = ctx;
    this.destination = destination;
    this.noiseBuffer = noiseBuffer;
  }

  public play(sfxId: SfxId): boolean {
    if (this.ctx.state !== 'running') {
      return false;
    }
    if (!Object.hasOwn(SFX_BUILDERS, sfxId)) {
      return false;
    }

    this.pruneFinished();
    const baseTime = Math.max(0, this.ctx.currentTime);
    const helpers = this.createHelpers(baseTime);
    const builder = SFX_BUILDERS[sfxId];
    builder(helpers);
    return true;
  }

  public stopAll(): void {
    const now = Math.max(0, this.ctx.currentTime);
    for (const entry of this.activeSources) {
      try {
        entry.node.stop(now);
      } catch {
        // Ignore already-stopped nodes.
      }
      try {
        entry.node.disconnect();
      } catch {
        // Ignore already-disconnected nodes.
      }
    }
    this.activeSources.clear();
  }

  private createHelpers(baseTime: number): SfxHelpers {
    return {
      tone: (wave, startHz, endHz, offsetSec, durSec, gain, filter) => {
        const start = baseTime + Math.max(0, offsetSec);
        const dur = Math.max(0.012, durSec);
        const end = start + dur;
        const safeGain = Math.max(MIN_EXP_GAIN, clampGain(gain, 0.25));

        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = wave;

        const f0 = clampFreqHz(startHz);
        const f1 = clampFreqHz(endHz);
        setAudioParamSafe(osc.frequency, f0, start);
        if (Math.abs(f1 - f0) > 0.1) {
          rampAudioParamExpSafe(osc.frequency, f1, end);
        }

        setAudioParamSafe(env.gain, safeGain, start);
        rampAudioParamLinearSafe(env.gain, 0, end);

        if (filter !== undefined) {
          const bq = this.ctx.createBiquadFilter();
          bq.type = filter.kind;
          setAudioParamSafe(bq.frequency, clampFreqHz(filter.freqHz), start);
          setAudioParamSafe(bq.Q, filter.q ?? 1.0, start);
          osc.connect(bq);
          bq.connect(env);
        } else {
          osc.connect(env);
        }

        env.connect(this.destination);
        this.trackSource(osc, start, end + 0.005);
      },
      noise: (offsetSec, durSec, gain, filterKind, freqHz, q = 1.0) => {
        const start = baseTime + Math.max(0, offsetSec);
        const dur = Math.max(0.012, durSec);
        const end = start + dur;
        const safeGain = Math.max(MIN_EXP_GAIN, clampGain(gain, 0.2));

        const src = this.ctx.createBufferSource();
        const filter = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();

        src.buffer = this.noiseBuffer;
        src.loop = true;
        filter.type = filterKind;
        setAudioParamSafe(filter.frequency, clampFreqHz(freqHz), start);
        setAudioParamSafe(filter.Q, Math.max(0.1, q), start);
        setAudioParamSafe(env.gain, safeGain, start);
        rampAudioParamLinearSafe(env.gain, 0, end);

        src.connect(filter);
        filter.connect(env);
        env.connect(this.destination);
        this.trackSource(src, start, end + 0.005);
      },
    };
  }

  private trackSource(
    node: AudioScheduledSourceNodeLike,
    startTime: number,
    endTime: number,
  ): void {
    const entry: ScheduledSfxEntry = { node, endTime };
    this.activeSources.add(entry);
    node.addEventListener?.('ended', () => {
      this.activeSources.delete(entry);
      try {
        node.disconnect();
      } catch {
        // Ignore teardown errors.
      }
    });
    node.start(startTime);
    node.stop(endTime);
  }

  private pruneFinished(): void {
    const now = this.ctx.currentTime;
    for (const entry of this.activeSources) {
      if (entry.endTime <= now - 0.05) {
        this.activeSources.delete(entry);
      }
    }
  }
}
