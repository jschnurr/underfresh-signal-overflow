import type { AudioSettings, TapeId } from '../types/game.js';

export type OscillatorWave = 'sine' | 'square' | 'sawtooth' | 'triangle';
export type FilterKind = 'lowpass' | 'highpass' | 'bandpass' | 'notch';

export interface AudioParamLike {
  value: number;
  setValueAtTime(value: number, startTime: number): unknown;
  linearRampToValueAtTime(value: number, endTime: number): unknown;
  exponentialRampToValueAtTime(value: number, endTime: number): unknown;
  setTargetAtTime(target: number, startTime: number, timeConstant: number): unknown;
  cancelScheduledValues(cancelTime: number): unknown;
}

export interface AudioNodeLike {
  connect(destination: AudioNodeLike | AudioParamLike): unknown;
  disconnect(): void;
}

export interface AudioScheduledSourceNodeLike extends AudioNodeLike {
  start(when?: number): void;
  stop(when?: number): void;
  addEventListener?(type: string, listener: () => void): void;
}

export interface GainNodeLike extends AudioNodeLike {
  readonly gain: AudioParamLike;
}

export interface OscillatorNodeLike extends AudioScheduledSourceNodeLike {
  type: OscillatorWave | 'custom';
  readonly frequency: AudioParamLike;
  readonly detune: AudioParamLike;
}

export interface BiquadFilterNodeLike extends AudioNodeLike {
  type: FilterKind | 'lowshelf' | 'highshelf' | 'peaking' | 'allpass';
  readonly frequency: AudioParamLike;
  readonly Q: AudioParamLike;
}

export interface AudioBufferLike {
  readonly length: number;
  readonly sampleRate: number;
  getChannelData(channel: number): Float32Array;
}

export interface AudioBufferSourceNodeLike extends AudioScheduledSourceNodeLike {
  buffer: AudioBufferLike | null;
  loop: boolean;
}

export interface DynamicsCompressorNodeLike extends AudioNodeLike {
  readonly threshold: AudioParamLike;
  readonly knee: AudioParamLike;
  readonly ratio: AudioParamLike;
  readonly attack: AudioParamLike;
  readonly release: AudioParamLike;
}

export interface AnalyserNodeLike extends AudioNodeLike {
  fftSize: number;
  readonly frequencyBinCount: number;
  getByteTimeDomainData(array: Uint8Array<ArrayBuffer>): void;
  getFloatTimeDomainData?(array: Float32Array<ArrayBuffer>): void;
}

export interface AudioContextLike {
  readonly state: 'suspended' | 'running' | 'closed' | 'interrupted';
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly destination: AudioNodeLike;
  createGain(): GainNodeLike;
  createOscillator(): OscillatorNodeLike;
  createBiquadFilter(): BiquadFilterNodeLike;
  createBufferSource(): AudioBufferSourceNodeLike;
  createBuffer(numberOfChannels: number, length: number, sampleRate: number): AudioBufferLike;
  createDynamicsCompressor(): DynamicsCompressorNodeLike;
  createAnalyser(): AnalyserNodeLike;
  resume(): Promise<void>;
  close(): Promise<void>;
}

export interface WebAudioEngineOptions {
  initialSettings?: Partial<AudioSettings> | undefined;
  createContext?: (() => AudioContextLike | null) | undefined;
}

export type DrumHitKind = 'KICK' | 'SNARE' | 'HAT' | 'COWBELL' | 'CRICKET' | 'STUTTER';

export interface MelodyNote {
  readonly freqHz: number;
  readonly wave: OscillatorWave;
  readonly durationSteps: number;
  readonly gain: number;
  readonly slideToHz?: number | undefined;
  readonly detuneCents?: number | undefined;
  readonly filterHz?: number | undefined;
}

export interface ChordVoicing {
  readonly freqsHz: readonly number[];
  readonly wave: OscillatorWave;
  readonly durationSteps: number;
  readonly gain: number;
  readonly filterHz?: number | undefined;
}

export interface AudioTrackPattern {
  readonly tapeId: TapeId;
  readonly stepCount: number;
  readonly lead: readonly (MelodyNote | null)[];
  readonly bass: readonly (MelodyNote | null)[];
  readonly harmony: readonly (ChordVoicing | null)[];
  readonly drums: readonly (DrumHitKind | null)[];
  readonly masterFilterHz?: number | undefined;
  readonly masterFilterQ?: number | undefined;
}

export const MIN_EXP_GAIN = 0.0001;
export const MIN_FREQ_HZ = 20;
export const MAX_FREQ_HZ = 20000;

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVol: 0.8,
  bgmVol: 0.7,
  sfxVol: 0.85,
  voiceVol: 0.8,
  muted: false,
};

export function clampGain(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    const safeFallback = Number.isFinite(fallback) ? Math.min(1, Math.max(0, fallback)) : 0;
    return safeFallback === 0 ? 0 : safeFallback;
  }
  const clamped = Math.min(1, Math.max(0, value));
  return clamped === 0 ? 0 : clamped;
}

export function sanitizeAudioSettings(
  raw: Partial<AudioSettings>,
  base: AudioSettings = DEFAULT_AUDIO_SETTINGS,
): AudioSettings {
  return {
    masterVol: clampGain(raw.masterVol ?? base.masterVol, base.masterVol),
    bgmVol: clampGain(raw.bgmVol ?? base.bgmVol, base.bgmVol),
    sfxVol: clampGain(raw.sfxVol ?? base.sfxVol, base.sfxVol),
    voiceVol: clampGain(raw.voiceVol ?? base.voiceVol, base.voiceVol),
    muted: typeof raw.muted === 'boolean' ? raw.muted : base.muted,
  };
}

export function clampFreqHz(freq: number): number {
  if (!Number.isFinite(freq)) {
    return 440;
  }
  return Math.min(MAX_FREQ_HZ, Math.max(MIN_FREQ_HZ, freq));
}

export function setAudioParamSafe(param: AudioParamLike, value: number, time = 0): void {
  const safeValue = Number.isFinite(value) ? (value === 0 ? 0 : value) : 0;
  const safeTime = Number.isFinite(time) && time >= 0 ? time : 0;
  param.setValueAtTime(safeValue, safeTime);
}

export function rampAudioParamLinearSafe(
  param: AudioParamLike,
  value: number,
  endTime: number,
): void {
  const safeValue = Number.isFinite(value) ? (value === 0 ? 0 : value) : 0;
  const safeTime = Number.isFinite(endTime) && endTime >= 0 ? endTime : 0;
  param.linearRampToValueAtTime(safeValue, safeTime);
}

export function rampAudioParamExpSafe(param: AudioParamLike, value: number, endTime: number): void {
  const safeValue = Number.isFinite(value) ? Math.max(MIN_EXP_GAIN, value) : MIN_EXP_GAIN;
  const safeTime = Number.isFinite(endTime) && endTime >= 0 ? endTime : 0;
  param.exponentialRampToValueAtTime(safeValue, safeTime);
}

export function createNoiseBuffer(ctx: AudioContextLike, durationSec = 1.0): AudioBufferLike {
  const sampleRate = Number.isFinite(ctx.sampleRate) && ctx.sampleRate > 0 ? ctx.sampleRate : 44100;
  const length = Math.max(128, Math.floor(sampleRate * Math.max(0.05, durationSec)));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const channel = buffer.getChannelData(0);

  // Deterministic Xorshift32 white noise for repeatable crisp retro drums/static.
  let state = 0x19950401;
  for (let i = 0; i < channel.length; i += 1) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    channel[i] = ((state >>> 0) / 0xffffffff) * 2 - 1;
  }

  return buffer;
}
