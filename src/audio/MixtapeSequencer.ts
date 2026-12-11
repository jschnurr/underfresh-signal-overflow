import type { TrackMetadata } from '../types/audio.js';
import type { TapeId } from '../types/game.js';
import { TAPE_IDS, isTapeId } from '../engine/constants.js';
import { MIXTAPES } from '../lore/items.js';
import {
  type AudioBufferLike,
  type AudioContextLike,
  type AudioNodeLike,
  type AudioScheduledSourceNodeLike,
  type AudioTrackPattern,
  type ChordVoicing,
  type DrumHitKind,
  type GainNodeLike,
  MIN_EXP_GAIN,
  type MelodyNote,
  type OscillatorWave,
  clampFreqHz,
  clampGain,
  rampAudioParamExpSafe,
  rampAudioParamLinearSafe,
  setAudioParamSafe,
} from './types.js';

export const LOOKAHEAD_INTERVAL_MS = 25;
export const SCHEDULE_AHEAD_SEC = 0.1;

interface ScheduledTrackNode {
  readonly node: AudioScheduledSourceNodeLike;
  readonly endTime: number;
}

const STEP_COUNT = 64;

const NOTE_HZ: Readonly<Record<string, number>> = {
  A1: 55.0,
  Bb1: 58.27,
  B1: 61.74,
  C2: 65.41,
  Db2: 69.3,
  D2: 73.42,
  Eb2: 77.78,
  E2: 82.41,
  F2: 87.31,
  Fs2: 92.5,
  G2: 98.0,
  Ab2: 103.83,
  A2: 110.0,
  Bb2: 116.54,
  B2: 123.47,
  C3: 130.81,
  Cs3: 138.59,
  D3: 146.83,
  Eb3: 155.56,
  E3: 164.81,
  F3: 174.61,
  Fs3: 185.0,
  G3: 196.0,
  Ab3: 207.65,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  Eb4: 311.13,
  E4: 329.63,
  F4: 349.23,
  Fs4: 369.99,
  G4: 392.0,
  Ab4: 415.3,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  Cs5: 554.37,
  D5: 587.33,
  Eb5: 622.25,
  E5: 659.25,
  F5: 698.46,
  Fs5: 739.99,
  G5: 783.99,
  Ab5: 830.61,
  A5: 880.0,
  Bb5: 932.33,
};

function hz(name: string): number {
  return NOTE_HZ[name] ?? 220;
}

function makeSteps<T>(fn: (step: number) => T | null): (T | null)[] {
  const out: (T | null)[] = [];
  for (let step = 0; step < STEP_COUNT; step += 1) {
    out.push(fn(step));
  }
  return out;
}

function note(
  name: string,
  wave: OscillatorWave,
  durationSteps: number,
  gain: number,
  filterHz?: number,
  detuneCents?: number,
): MelodyNote {
  return {
    freqHz: hz(name),
    wave,
    durationSteps,
    gain,
    filterHz,
    detuneCents,
  };
}

function chord(
  names: readonly string[],
  wave: OscillatorWave,
  durationSteps: number,
  gain: number,
  filterHz?: number,
): ChordVoicing {
  return {
    freqsHz: names.map(hz),
    wave,
    durationSteps,
    gain,
    filterHz,
  };
}

function buildTape01Pattern(): AudioTrackPattern {
  // D Dorian 112 BPM — punchy triangle slap-bass, soft low-passed square arp, warm triads.
  const leadNotes = ['D4', 'F4', 'A4', 'C5', 'A4', 'G4', 'F4', 'E4'] as const;
  const bassNotes = [
    'D2',
    null,
    'D3',
    null,
    'F2',
    null,
    'G2',
    'A2',
    'C3',
    null,
    'A2',
    null,
    'G2',
    null,
    'F2',
    'E2',
  ] as const;
  const chordRoots = [
    ['D4', 'F4', 'A4', 'C5'],
    ['G3', 'B3', 'D4', 'F4'],
    ['C4', 'E4', 'G4', 'B4'],
    ['A3', 'C4', 'E4', 'G4'],
  ] as const;

  return {
    tapeId: 'TAPE_01_RADICAL_CHILL',
    stepCount: STEP_COUNT,
    lead: makeSteps((s) => {
      if (s % 2 !== 0 && s % 16 !== 15) return null;
      const idx = Math.floor(s / 2) % leadNotes.length;
      const n = leadNotes[idx] ?? 'D4';
      return note(n, 'square', 1.4, 0.14, 1800);
    }),
    bass: makeSteps((s) => {
      const n = bassNotes[s % bassNotes.length] ?? null;
      return n !== null ? note(n, 'triangle', 1.2, 0.28) : null;
    }),
    harmony: makeSteps((s) => {
      if (s % 16 !== 0) return null;
      const bar = Math.floor(s / 16) % chordRoots.length;
      const vo = chordRoots[bar] ?? chordRoots[0];
      return chord(vo, 'triangle', 12, 0.09, 1600);
    }),
    drums: makeSteps((s) => {
      const pos = s % 16;
      if (pos === 0 || pos === 6 || pos === 8) return 'KICK';
      if (pos === 4 || pos === 12) return 'SNARE';
      if (pos % 2 === 1) return 'HAT';
      return null;
    }),
  };
}

function buildTape02Pattern(): AudioTrackPattern {
  // E Minor 132 BPM — arcade skate anthem: filtered sawtooth brass stabs, octave bass, cowbell.
  const leadNotes = ['E4', 'G4', 'B4', 'D5', 'E5', 'D5', 'B4', 'G4'] as const;
  const bassNotes = ['E2', 'E3', 'E2', 'E3', 'G2', 'G3', 'A2', 'B2'] as const;
  const stabs = [
    ['E4', 'G4', 'B4'],
    ['D4', 'Fs4', 'A4'],
    ['C4', 'E4', 'G4'],
    ['B3', 'D4', 'Fs4'],
  ] as const;

  return {
    tapeId: 'TAPE_02_SKATE_OR_BE_SK8D',
    stepCount: STEP_COUNT,
    lead: makeSteps((s) => {
      if (s % 2 !== 0) return null;
      const idx = (Math.floor(s / 2) + (s >= 32 ? 2 : 0)) % leadNotes.length;
      return note(leadNotes[idx] ?? 'E4', 'sawtooth', 1.3, 0.14, 2400);
    }),
    bass: makeSteps((s) => {
      const n = bassNotes[s % bassNotes.length] ?? 'E2';
      const wave: OscillatorWave = s % 2 === 0 ? 'triangle' : 'square';
      return note(n, wave, 0.9, 0.24, 1500);
    }),
    harmony: makeSteps((s) => {
      const pos = s % 16;
      if (pos !== 0 && pos !== 6 && pos !== 10) return null;
      const bar = Math.floor(s / 16) % stabs.length;
      return chord(stabs[bar] ?? stabs[0], 'sawtooth', 2.2, 0.08, 1900);
    }),
    drums: makeSteps((s) => {
      const pos = s % 16;
      if (pos === 0 || pos === 8 || pos === 10) return 'KICK';
      if (pos === 4 || pos === 12 || (s >= 48 && pos === 14)) return 'SNARE';
      if (pos === 3 || pos === 11) return 'COWBELL';
      return 'HAT';
    }),
  };
}

function buildTape03Pattern(): AudioTrackPattern {
  // F# Phrygian 145 BPM — detuned square glitch arps, erratic octave jumps, stutter noise.
  const arpScale = ['Fs3', 'G3', 'A3', 'Cs4', 'D4', 'Fs4', 'G4', 'Cs5'] as const;

  return {
    tapeId: 'TAPE_03_STATIC_ERROR',
    stepCount: STEP_COUNT,
    lead: makeSteps((s) => {
      if (s % 4 === 3) return null;
      const idx = (s * 3 + (s % 7)) % arpScale.length;
      const detune = s % 2 === 0 ? -18 : 22;
      return note(arpScale[idx] ?? 'Fs4', 'square', 0.85, 0.14, 2800, detune);
    }),
    bass: makeSteps((s) => {
      if (s % 2 !== 0) return null;
      const root = s % 16 >= 8 ? 'G2' : 'Fs2';
      return note(root, 'square', 0.9, 0.22, 950);
    }),
    harmony: makeSteps((s) => {
      if (s % 16 !== 0 && s % 16 !== 10) return null;
      return chord(['Fs3', 'G3', 'Cs4'], 'sawtooth', 1.8, 0.07, 1700);
    }),
    drums: makeSteps((s) => {
      const pos = s % 16;
      if (pos === 0 || pos === 5 || pos === 10) return 'KICK';
      if (pos === 4 || pos === 12) return 'SNARE';
      if (pos === 7 || pos === 15) return 'STUTTER';
      return 'HAT';
    }),
  };
}

function buildTape04Pattern(): AudioTrackPattern {
  // G Major 104 BPM — Furby Funk: bouncy G Maj / Em7 / C / D + playful FM-style sine toy chimes.
  const toyNotes = ['G4', 'B4', 'D5', 'G5', 'E5', 'D5', 'B4', 'A4'] as const;
  const bassLine = [
    'G2',
    null,
    'D3',
    'E2',
    null,
    'B2',
    'C2',
    null,
    'G2',
    'D2',
    null,
    'A2',
    'G2',
    null,
    'D2',
    null,
  ] as const;
  const funkChords = [
    ['G3', 'B3', 'D4', 'Fs4'],
    ['E3', 'G3', 'B3', 'D4'],
    ['C4', 'E4', 'G4', 'B4'],
    ['D4', 'Fs4', 'A4', 'C5'],
  ] as const;

  return {
    tapeId: 'TAPE_04_FURBY_FUNK',
    stepCount: STEP_COUNT,
    lead: makeSteps((s) => {
      if (s % 2 !== 0) return null;
      const idx = Math.floor(s / 2) % toyNotes.length;
      return note(toyNotes[idx] ?? 'G4', 'sine', 1.5, 0.2);
    }),
    bass: makeSteps((s) => {
      const n = bassLine[s % bassLine.length] ?? null;
      return n !== null ? note(n, 'triangle', 1.1, 0.28) : null;
    }),
    harmony: makeSteps((s) => {
      const pos = s % 16;
      if (pos !== 2 && pos !== 8 && pos !== 14) return null;
      const bar = Math.floor(s / 16) % funkChords.length;
      return chord(funkChords[bar] ?? funkChords[0], 'triangle', 2.4, 0.11, 2000);
    }),
    drums: makeSteps((s) => {
      const pos = s % 16;
      if (pos === 0 || pos === 6 || pos === 10) return 'KICK';
      if (pos === 4 || pos === 12) return 'SNARE';
      if (pos % 2 === 0) return 'HAT';
      return null;
    }),
  };
}

function buildTape05PorchPattern(): AudioTrackPattern {
  // 82 BPM F Maj7 — STRICT WAVEFORM INVARIANT: triangle & sine ONLY (ZERO square or sawtooth).
  // Progression: F Maj7 (steps 0..15) -> C Maj7 (16..31) -> Dm7 (32..47) -> Bb Maj7 (48..63).
  const porchChords = [
    ['F3', 'A3', 'C4', 'E4'],
    ['C3', 'E3', 'G3', 'B3'],
    ['D3', 'F3', 'A3', 'C4'],
    ['Bb2', 'D3', 'F3', 'A3'],
  ] as const;
  const porchRoots = ['F2', 'C2', 'D2', 'Bb1'] as const;
  const plucks = [
    ['F4', 'A4', 'C5', 'E5', 'C5', 'A4', 'C5', 'F4'],
    ['E4', 'G4', 'B4', 'C5', 'B4', 'G4', 'E4', 'G4'],
    ['D4', 'F4', 'A4', 'C5', 'A4', 'F4', 'A4', 'C5'],
    ['D4', 'F4', 'A4', 'Bb4', 'A4', 'F4', 'D4', 'C4'],
  ] as const;

  return {
    tapeId: 'TAPE_05_PORCH_LIGHT',
    stepCount: STEP_COUNT,
    masterFilterHz: 1050,
    masterFilterQ: 0.7,
    lead: makeSteps((s) => {
      if (s % 2 !== 0) return null;
      const bar = Math.floor(s / 16) % plucks.length;
      const barPlucks = plucks[bar] ?? plucks[0];
      const idx = Math.floor((s % 16) / 2) % barPlucks.length;
      const wave: OscillatorWave = idx % 2 === 0 ? 'triangle' : 'sine';
      return note(barPlucks[idx] ?? 'F4', wave, 2.2, 0.16);
    }),
    bass: makeSteps((s) => {
      const pos = s % 16;
      if (pos !== 0 && pos !== 8) return null;
      const bar = Math.floor(s / 16) % porchRoots.length;
      return note(porchRoots[bar] ?? 'F2', 'triangle', 6.5, 0.28);
    }),
    harmony: makeSteps((s) => {
      if (s % 16 !== 0) return null;
      const bar = Math.floor(s / 16) % porchChords.length;
      return chord(porchChords[bar] ?? porchChords[0], 'sine', 14, 0.11);
    }),
    drums: makeSteps((s) => {
      // Gentle night porch cricket / vinyl warmth ONLY (no loud trap snaps).
      if (s % 8 === 3) return 'CRICKET';
      return null;
    }),
  };
}

function buildTape06Pattern(): AudioTrackPattern {
  // 156 BPM D Minor — steps 0..31 homage motif, steps 32..63 Booyah F Minor / Bb key-shift bridge.
  const dMinorMotif = [
    'D4',
    'D4',
    'D5',
    null,
    'A4',
    null,
    'Ab4',
    'G4',
    'F4',
    null,
    'D4',
    'F4',
    'G4',
    null,
    'C4',
    'C4',
  ] as const;
  const booyahBridge = [
    'F4',
    'Ab4',
    'C5',
    null,
    'Bb4',
    'Ab4',
    'G4',
    'F4',
    'Bb4',
    'D5',
    'F5',
    null,
    'Eb5',
    'D5',
    'C5',
    'Bb4',
  ] as const;

  return {
    tapeId: 'TAPE_06_MEGALORADICAL',
    stepCount: STEP_COUNT,
    lead: makeSteps((s) => {
      const inBridge = s >= 32;
      const motif = inBridge ? booyahBridge : dMinorMotif;
      const n = motif[s % motif.length] ?? null;
      if (n === null) return null;
      return note(n, inBridge ? 'sawtooth' : 'square', 1.15, 0.16, 3000);
    }),
    bass: makeSteps((s) => {
      const inBridge = s >= 32;
      const root = inBridge ? (s >= 48 ? 'Bb1' : 'F2') : s >= 16 ? 'C2' : 'D2';
      return note(root, 'sawtooth', 0.8, 0.22, 1200);
    }),
    harmony: makeSteps((s) => {
      if (s % 8 !== 0) return null;
      if (s >= 32) {
        return chord(
          s >= 48 ? ['Bb3', 'D4', 'F4'] : ['F3', 'Ab3', 'C4'],
          'sawtooth',
          4,
          0.08,
          2200,
        );
      }
      return chord(s >= 16 ? ['C4', 'E4', 'G4'] : ['D4', 'F4', 'A4'], 'square', 4, 0.07, 2000);
    }),
    drums: makeSteps((s) => {
      const pos = s % 16;
      if (pos === 0 || pos === 6 || pos === 8 || pos === 14) return 'KICK';
      if (pos === 4 || pos === 12) return 'SNARE';
      return 'HAT';
    }),
  };
}

export const MIXTAPE_PATTERNS: Readonly<Record<TapeId, AudioTrackPattern>> = {
  TAPE_01_RADICAL_CHILL: buildTape01Pattern(),
  TAPE_02_SKATE_OR_BE_SK8D: buildTape02Pattern(),
  TAPE_03_STATIC_ERROR: buildTape03Pattern(),
  TAPE_04_FURBY_FUNK: buildTape04Pattern(),
  TAPE_05_PORCH_LIGHT: buildTape05PorchPattern(),
  TAPE_06_MEGALORADICAL: buildTape06Pattern(),
};

export function getTrackMetadata(tapeId: TapeId): TrackMetadata {
  const def = MIXTAPES[tapeId];
  return {
    id: def.id,
    title: def.title,
    subtitle: def.subtitle,
    bpm: def.bpm,
    musicalKey: def.musicalKey,
    description: def.description,
    unlockHint: def.unlockHint,
    isPorchTheme: def.isPorchTheme,
  };
}

export function getAllTrackMetadata(): TrackMetadata[] {
  return TAPE_IDS.map((id) => getTrackMetadata(id));
}

export class MixtapeSequencer {
  private readonly ctx: AudioContextLike;
  private readonly bgmGain: AudioNodeLike;
  private readonly noiseBuffer: AudioBufferLike;

  private activeTrackId: TapeId | null = null;
  private trackBus: GainNodeLike | null = null;
  private trackBusOutput: AudioNodeLike | null = null;
  private timerId: ReturnType<typeof globalThis.setInterval> | null = null;
  private currentStep = 0;
  private nextNoteTime = 0;
  private stepDurationSec = 0.125;
  private disposed = false;
  private readonly scheduledNodes = new Set<ScheduledTrackNode>();

  constructor(ctx: AudioContextLike, bgmGain: AudioNodeLike, noiseBuffer: AudioBufferLike) {
    this.ctx = ctx;
    this.bgmGain = bgmGain;
    this.noiseBuffer = noiseBuffer;
  }

  public getActiveTrackId(): TapeId | null {
    return this.activeTrackId;
  }

  public isRunning(): boolean {
    return this.timerId !== null && this.activeTrackId !== null;
  }

  public start(tapeId: TapeId): boolean {
    if (this.disposed || this.ctx.state !== 'running') {
      return false;
    }
    if (!isTapeId(tapeId)) {
      return false;
    }

    // Stop previous track cleanly so rapid track changes never leak timers or nodes.
    this.stop();

    const pattern = MIXTAPE_PATTERNS[tapeId];
    const meta = MIXTAPES[tapeId];
    const bpm = Math.max(40, Math.min(240, meta.bpm));

    this.activeTrackId = tapeId;
    this.currentStep = 0;
    this.stepDurationSec = 60 / bpm / 4;
    this.nextNoteTime = Math.max(0, this.ctx.currentTime) + 0.01;

    const bus = this.ctx.createGain();
    setAudioParamSafe(bus.gain, 1, this.ctx.currentTime);

    if (pattern.masterFilterHz !== undefined) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      setAudioParamSafe(
        filter.frequency,
        clampFreqHz(pattern.masterFilterHz),
        this.ctx.currentTime,
      );
      setAudioParamSafe(filter.Q, pattern.masterFilterQ ?? 0.7, this.ctx.currentTime);
      bus.connect(filter);
      filter.connect(this.bgmGain);
      this.trackBusOutput = filter;
    } else {
      bus.connect(this.bgmGain);
      this.trackBusOutput = bus;
    }

    this.trackBus = bus;

    this.timerId = globalThis.setInterval(() => {
      this.schedulerTick();
    }, LOOKAHEAD_INTERVAL_MS);

    // Schedule initial lookahead window immediately on start.
    this.schedulerTick();
    return true;
  }

  public stop(): void {
    if (this.timerId !== null) {
      globalThis.clearInterval(this.timerId);
      this.timerId = null;
    }

    const now = Math.max(0, this.ctx.currentTime);
    for (const entry of this.scheduledNodes) {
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
    this.scheduledNodes.clear();

    if (this.trackBus !== null) {
      try {
        this.trackBus.gain.cancelScheduledValues(now);
        setAudioParamSafe(this.trackBus.gain, 0, now);
        this.trackBus.disconnect();
      } catch {
        // Ignore disconnect errors during teardown.
      }
      this.trackBus = null;
    }

    if (this.trackBusOutput !== null) {
      try {
        this.trackBusOutput.disconnect();
      } catch {
        // Ignore disconnect errors during teardown.
      }
      this.trackBusOutput = null;
    }

    this.activeTrackId = null;
  }

  public dispose(): void {
    this.disposed = true;
    this.stop();
  }

  private schedulerTick(): void {
    if (this.disposed || this.activeTrackId === null || this.trackBus === null) {
      return;
    }
    if (this.ctx.state !== 'running') {
      return;
    }

    this.pruneFinishedNodes();

    const now = Math.max(0, this.ctx.currentTime);
    // Recover smoothly if the browser throttled timers while tab was backgrounded.
    if (this.nextNoteTime < now - SCHEDULE_AHEAD_SEC) {
      this.nextNoteTime = now + 0.01;
    }

    const pattern = MIXTAPE_PATTERNS[this.activeTrackId];
    const horizon = now + SCHEDULE_AHEAD_SEC;

    while (this.nextNoteTime < horizon) {
      this.scheduleStep(pattern, this.currentStep, this.nextNoteTime, this.trackBus);
      this.nextNoteTime += this.stepDurationSec;
      this.currentStep = (this.currentStep + 1) % pattern.stepCount;
    }
  }

  private scheduleStep(
    pattern: AudioTrackPattern,
    step: number,
    when: number,
    bus: GainNodeLike,
  ): void {
    const t0 = Math.max(when, this.ctx.currentTime);
    const enforceSoftPorch = pattern.tapeId === 'TAPE_05_PORCH_LIGHT';

    const lead = pattern.lead[step] ?? null;
    if (lead !== null) {
      const wave = enforceSoftPorch ? this.sanitizePorchWave(lead.wave) : lead.wave;
      this.scheduleTone(
        wave,
        lead.freqHz,
        lead.durationSteps * this.stepDurationSec,
        lead.gain,
        t0,
        bus,
        lead.filterHz,
        lead.detuneCents,
      );
    }

    const bass = pattern.bass[step] ?? null;
    if (bass !== null) {
      const wave = enforceSoftPorch ? this.sanitizePorchWave(bass.wave) : bass.wave;
      this.scheduleTone(
        wave,
        bass.freqHz,
        bass.durationSteps * this.stepDurationSec,
        bass.gain,
        t0,
        bus,
        bass.filterHz,
        bass.detuneCents,
      );
    }

    const harmony = pattern.harmony[step] ?? null;
    if (harmony !== null) {
      const wave = enforceSoftPorch ? this.sanitizePorchWave(harmony.wave) : harmony.wave;
      const perVoiceGain = harmony.gain / Math.max(1, harmony.freqsHz.length);
      for (const freqHz of harmony.freqsHz) {
        this.scheduleTone(
          wave,
          freqHz,
          harmony.durationSteps * this.stepDurationSec,
          perVoiceGain,
          t0,
          bus,
          harmony.filterHz,
        );
      }
    }

    const drum = pattern.drums[step] ?? null;
    if (drum !== null) {
      this.scheduleDrumHit(drum, t0, bus, enforceSoftPorch);
    }
  }

  private sanitizePorchWave(wave: OscillatorWave): OscillatorWave {
    if (wave === 'square' || wave === 'sawtooth') {
      return 'triangle';
    }
    return wave;
  }

  private scheduleTone(
    wave: OscillatorWave,
    freqHz: number,
    durSec: number,
    gain: number,
    when: number,
    bus: GainNodeLike,
    filterHz?: number,
    detuneCents?: number,
  ): void {
    const safeDur = Math.max(0.015, durSec);
    const end = when + safeDur;
    const safeGain = Math.max(MIN_EXP_GAIN, clampGain(gain, 0.15));

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = wave;
    setAudioParamSafe(osc.frequency, clampFreqHz(freqHz), when);
    if (detuneCents !== undefined && detuneCents !== 0) {
      setAudioParamSafe(osc.detune, detuneCents, when);
    }

    setAudioParamSafe(env.gain, MIN_EXP_GAIN, when);
    rampAudioParamLinearSafe(env.gain, safeGain, when + 0.008);
    rampAudioParamExpSafe(env.gain, MIN_EXP_GAIN, end);
    setAudioParamSafe(env.gain, 0, end);

    if (filterHz !== undefined) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      setAudioParamSafe(filter.frequency, clampFreqHz(filterHz), when);
      setAudioParamSafe(filter.Q, 0.9, when);
      osc.connect(filter);
      filter.connect(env);
    } else {
      osc.connect(env);
    }

    env.connect(bus);
    this.trackNode(osc, when, end + 0.005);
  }

  private scheduleDrumHit(
    kind: DrumHitKind,
    when: number,
    bus: GainNodeLike,
    softPorchMode: boolean,
  ): void {
    switch (kind) {
      case 'KICK': {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        const dur = 0.095;
        osc.type = 'sine';
        setAudioParamSafe(osc.frequency, 135, when);
        rampAudioParamExpSafe(osc.frequency, 44, when + dur);
        setAudioParamSafe(env.gain, 0.32, when);
        rampAudioParamExpSafe(env.gain, MIN_EXP_GAIN, when + dur);
        setAudioParamSafe(env.gain, 0, when + dur);
        osc.connect(env);
        env.connect(bus);
        this.trackNode(osc, when, when + dur + 0.004);
        break;
      }
      case 'SNARE': {
        const dur = 0.09;
        this.scheduleNoise(when, dur, 0.16, 'bandpass', 1750, 1.0, bus);
        const body = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        body.type = 'triangle';
        setAudioParamSafe(body.frequency, 185, when);
        rampAudioParamExpSafe(body.frequency, 95, when + dur * 0.6);
        setAudioParamSafe(env.gain, 0.16, when);
        rampAudioParamExpSafe(env.gain, MIN_EXP_GAIN, when + dur);
        setAudioParamSafe(env.gain, 0, when + dur);
        body.connect(env);
        env.connect(bus);
        this.trackNode(body, when, when + dur + 0.004);
        break;
      }
      case 'HAT': {
        this.scheduleNoise(when, 0.035, 0.08, 'highpass', 5200, 0.9, bus);
        break;
      }
      case 'COWBELL': {
        const wave: OscillatorWave = softPorchMode ? 'triangle' : 'triangle';
        this.scheduleTone(wave, 540, 0.065, 0.12, when, bus);
        this.scheduleTone(wave, 810, 0.065, 0.09, when, bus);
        break;
      }
      case 'CRICKET': {
        // Gentle <= 0.02 porch ambience pulse.
        this.scheduleNoise(when, 0.055, 0.018, 'bandpass', 3600, 4.0, bus);
        break;
      }
      case 'STUTTER': {
        this.scheduleNoise(when, 0.05, 0.14, 'bandpass', 2600, 2.2, bus);
        break;
      }
    }
  }

  private scheduleNoise(
    when: number,
    durSec: number,
    gain: number,
    filterType: 'bandpass' | 'highpass',
    freqHz: number,
    q: number,
    bus: GainNodeLike,
  ): void {
    const end = when + Math.max(0.015, durSec);
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    filter.type = filterType;
    setAudioParamSafe(filter.frequency, clampFreqHz(freqHz), when);
    setAudioParamSafe(filter.Q, Math.max(0.2, q), when);
    setAudioParamSafe(env.gain, Math.max(MIN_EXP_GAIN, clampGain(gain, 0.1)), when);
    rampAudioParamExpSafe(env.gain, MIN_EXP_GAIN, end);
    setAudioParamSafe(env.gain, 0, end);
    src.connect(filter);
    filter.connect(env);
    env.connect(bus);
    this.trackNode(src, when, end + 0.004);
  }

  private trackNode(node: AudioScheduledSourceNodeLike, startTime: number, endTime: number): void {
    const entry: ScheduledTrackNode = { node, endTime };
    this.scheduledNodes.add(entry);
    node.addEventListener?.('ended', () => {
      this.scheduledNodes.delete(entry);
      try {
        node.disconnect();
      } catch {
        // Ignore teardown disconnect errors.
      }
    });
    node.start(startTime);
    node.stop(endTime);
  }

  private pruneFinishedNodes(): void {
    const now = this.ctx.currentTime;
    for (const entry of this.scheduledNodes) {
      if (entry.endTime <= now - 0.05) {
        this.scheduledNodes.delete(entry);
      }
    }
  }
}
