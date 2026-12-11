import type { SpeakerId } from '../types/game.js';
import type { VoiceBlipSpec } from '../types/lore.js';
import { VOICE_BLIP_PROFILES } from '../lore/characters.js';
import {
  type AudioBufferLike,
  type AudioContextLike,
  type AudioNodeLike,
  type AudioScheduledSourceNodeLike,
  MIN_EXP_GAIN,
  clampFreqHz,
  clampGain,
  rampAudioParamExpSafe,
  setAudioParamSafe,
} from './types.js';

interface ScheduledSourceEntry {
  readonly node: AudioScheduledSourceNodeLike;
  readonly endTime: number;
}

export class VoiceBlipSynth {
  private readonly ctx: AudioContextLike;
  private readonly destination: AudioNodeLike;
  private readonly noiseBuffer: AudioBufferLike;
  private readonly activeSources = new Set<ScheduledSourceEntry>();
  private stepCounter = 0;

  constructor(ctx: AudioContextLike, destination: AudioNodeLike, noiseBuffer: AudioBufferLike) {
    this.ctx = ctx;
    this.destination = destination;
    this.noiseBuffer = noiseBuffer;
  }

  public play(speakerId: SpeakerId, expression?: string): void {
    if (this.ctx.state !== 'running') {
      return;
    }

    this.pruneFinished();
    this.stepCounter = (this.stepCounter + 1) & 0x7fffffff;

    const effectiveSpeaker = this.resolveEffectiveSpeaker(speakerId, expression);
    const spec = Object.hasOwn(VOICE_BLIP_PROFILES, effectiveSpeaker)
      ? VOICE_BLIP_PROFILES[effectiveSpeaker]
      : VOICE_BLIP_PROFILES.NARRATOR;

    const now = Math.max(0, this.ctx.currentTime);
    const durSec = Math.max(0.016, spec.durationMs / 1000);
    const gainLevel = clampGain(spec.gain, 0.3);

    if (effectiveSpeaker === 'INK' && expression === 'blank_white_eyes') {
      this.triggerSimpleTone('sine', 300, durSec, gainLevel, now);
      return;
    }

    const jitterNorm = this.nextJitterFactor();
    const jitteredFreq = this.clampToProfileRange(
      spec.baseFreqHz + jitterNorm * spec.pitchJitterHz,
      spec,
    );

    switch (effectiveSpeaker) {
      case 'FRESH_LAUGHING': {
        const half = durSec * 0.52;
        const f1 = clampFreqHz(240 + Math.abs(jitterNorm) * 35);
        const f2 = clampFreqHz(325 + Math.abs(jitterNorm) * 35);
        this.triggerSimpleTone('square', f1, half, gainLevel * 0.85, now);
        this.triggerSimpleTone('square', f2, durSec * 0.65, gainLevel * 0.9, now + half * 0.85);
        break;
      }
      case 'TRUE_FRESH': {
        this.triggerSimpleTone('sawtooth', jitteredFreq, durSec, gainLevel * 0.85, now);
        this.triggerSimpleTone(
          'sawtooth',
          clampFreqHz(jitteredFreq * 0.52),
          durSec,
          gainLevel * 0.65,
          now,
        );
        this.triggerNoiseBurst(durSec * 0.9, gainLevel * 0.35, 1100, 'bandpass', now);
        break;
      }
      case 'DAD': {
        // Strictly triangle/sine + warm low-pass filter, zero square/sawtooth harmonics.
        this.triggerFilteredTone('triangle', jitteredFreq, durSec, gainLevel, 650, now);
        this.triggerFilteredTone(
          'sine',
          jitteredFreq * 2,
          durSec * 0.45,
          gainLevel * 0.22,
          650,
          now,
        );
        break;
      }
      case 'ERROR': {
        const pitches = [210, 480, 740] as const;
        const p0 = pitches[this.stepCounter % pitches.length] ?? 210;
        const p1 = pitches[(this.stepCounter + 1) % pitches.length] ?? 480;
        const p2 = pitches[(this.stepCounter + 2) % pitches.length] ?? 740;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'square';
        setAudioParamSafe(osc.frequency, p0, now);
        setAudioParamSafe(osc.frequency, p1, now + durSec * 0.33);
        setAudioParamSafe(osc.frequency, p2, now + durSec * 0.66);
        setAudioParamSafe(env.gain, gainLevel * 0.9, now);
        rampAudioParamExpSafe(env.gain, MIN_EXP_GAIN, now + durSec);
        setAudioParamSafe(env.gain, 0, now + durSec);
        osc.connect(env);
        env.connect(this.destination);
        this.scheduleNode(osc, now, now + durSec + 0.004);
        break;
      }
      case 'GENO': {
        this.triggerSimpleTone('triangle', jitteredFreq, durSec, gainLevel, now);
        this.triggerNoiseBurst(durSec * 0.8, gainLevel * 0.25, 2200, 'highpass', now);
        break;
      }
      case 'INK': {
        this.triggerSimpleTone('sine', jitteredFreq, durSec, gainLevel, now);
        this.triggerSimpleTone(
          'sine',
          clampFreqHz(jitteredFreq * 2),
          durSec * 0.55,
          gainLevel * 0.3,
          now,
        );
        break;
      }
      case 'FRESH_INK': {
        this.triggerSimpleTone('square', jitteredFreq, durSec, gainLevel * 0.72, now, -12);
        this.triggerSimpleTone(
          'square',
          clampFreqHz(jitteredFreq * 1.5),
          durSec,
          gainLevel * 0.55,
          now,
          12,
        );
        this.triggerNoiseBurst(durSec * 0.75, gainLevel * 0.32, 2600, 'highpass', now);
        break;
      }
      case 'PAPYRUS': {
        this.triggerScoopTone('square', jitteredFreq, jitteredFreq * 1.12, durSec, gainLevel, now);
        break;
      }
      case 'UNDYNE': {
        this.triggerFilteredTone('sawtooth', jitteredFreq, durSec, gainLevel, 1200, now);
        break;
      }
      case 'GRILLBY': {
        this.triggerFilteredTone('triangle', jitteredFreq, durSec, gainLevel, 600, now);
        this.triggerNoiseBurst(durSec * 0.7, gainLevel * 0.16, 1500, 'bandpass', now);
        break;
      }
      case 'DJ_BLOOK': {
        const osc = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        setAudioParamSafe(osc.frequency, jitteredFreq, now);
        lfo.type = 'sine';
        setAudioParamSafe(lfo.frequency, 18, now);
        setAudioParamSafe(lfoGain.gain, 10, now);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        setAudioParamSafe(env.gain, gainLevel, now);
        rampAudioParamExpSafe(env.gain, MIN_EXP_GAIN, now + durSec);
        setAudioParamSafe(env.gain, 0, now + durSec);
        osc.connect(env);
        env.connect(this.destination);
        this.scheduleNode(lfo, now, now + durSec + 0.004);
        this.scheduleNode(osc, now, now + durSec + 0.004);
        break;
      }
      case 'FURBY': {
        this.triggerScoopTone('sine', 620, 440, durSec, gainLevel * 0.85, now);
        this.triggerScoopTone('sine', 540, 390, durSec * 0.9, gainLevel * 0.55, now);
        break;
      }
      case 'PEACH': {
        this.triggerScoopTone('sine', 460, 620, durSec, gainLevel * 0.85, now);
        this.triggerScoopTone('sine', 520, 680, durSec * 0.85, gainLevel * 0.5, now);
        break;
      }
      case 'FRESH': {
        this.triggerFilteredTone('square', jitteredFreq, durSec, gainLevel * 0.75, 1800, now);
        this.triggerSimpleTone(
          'triangle',
          clampFreqHz(jitteredFreq * 0.5),
          durSec,
          gainLevel * 0.45,
          now,
        );
        break;
      }
      case 'NARRATOR':
      case 'ALPHYS':
      case 'BLUEBERRY':
      case 'PJ': {
        this.triggerSimpleTone(spec.waveform, jitteredFreq, durSec, gainLevel, now);
        break;
      }
    }
  }

  public stopAll(): void {
    const now = Math.max(0, this.ctx.currentTime);
    for (const entry of this.activeSources) {
      try {
        entry.node.stop(now);
      } catch {
        // Ignore already-stopped source nodes.
      }
      try {
        entry.node.disconnect();
      } catch {
        // Ignore already-disconnected nodes.
      }
    }
    this.activeSources.clear();
  }

  private resolveEffectiveSpeaker(speakerId: SpeakerId, expression?: string): SpeakerId {
    if (speakerId === 'FRESH') {
      if (expression === 'genuine_laugh') {
        return 'FRESH_LAUGHING';
      }
      if (expression === 'true_fresh_crack') {
        return 'TRUE_FRESH';
      }
    }
    return speakerId;
  }

  private nextJitterFactor(): number {
    // Deterministic bipolar hash in [-1, 1] for reproducible unit and browser runs.
    const hashed = ((this.stepCounter * 1664525 + 1013904223) >>> 0) / 0xffffffff;
    return hashed * 2 - 1;
  }

  private clampToProfileRange(freq: number, spec: VoiceBlipSpec): number {
    const bounded = Math.min(spec.maxHz, Math.max(spec.minHz, freq));
    return clampFreqHz(bounded);
  }

  private triggerSimpleTone(
    wave: 'sine' | 'square' | 'sawtooth' | 'triangle',
    freqHz: number,
    durSec: number,
    gain: number,
    when: number,
    detuneCents = 0,
  ): void {
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = wave;
    setAudioParamSafe(osc.frequency, clampFreqHz(freqHz), when);
    if (detuneCents !== 0) {
      setAudioParamSafe(osc.detune, detuneCents, when);
    }
    setAudioParamSafe(env.gain, Math.max(MIN_EXP_GAIN, gain), when);
    rampAudioParamExpSafe(env.gain, MIN_EXP_GAIN, when + durSec);
    setAudioParamSafe(env.gain, 0, when + durSec);
    osc.connect(env);
    env.connect(this.destination);
    this.scheduleNode(osc, when, when + durSec + 0.004);
  }

  private triggerScoopTone(
    wave: 'sine' | 'square' | 'sawtooth' | 'triangle',
    startFreqHz: number,
    endFreqHz: number,
    durSec: number,
    gain: number,
    when: number,
  ): void {
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = wave;
    setAudioParamSafe(osc.frequency, clampFreqHz(startFreqHz), when);
    rampAudioParamExpSafe(osc.frequency, clampFreqHz(endFreqHz), when + durSec);
    setAudioParamSafe(env.gain, Math.max(MIN_EXP_GAIN, gain), when);
    rampAudioParamExpSafe(env.gain, MIN_EXP_GAIN, when + durSec);
    setAudioParamSafe(env.gain, 0, when + durSec);
    osc.connect(env);
    env.connect(this.destination);
    this.scheduleNode(osc, when, when + durSec + 0.004);
  }

  private triggerFilteredTone(
    wave: 'sine' | 'square' | 'sawtooth' | 'triangle',
    freqHz: number,
    durSec: number,
    gain: number,
    cutoffHz: number,
    when: number,
  ): void {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    osc.type = wave;
    setAudioParamSafe(osc.frequency, clampFreqHz(freqHz), when);
    filter.type = 'lowpass';
    setAudioParamSafe(filter.frequency, clampFreqHz(cutoffHz), when);
    setAudioParamSafe(filter.Q, 0.8, when);
    setAudioParamSafe(env.gain, Math.max(MIN_EXP_GAIN, gain), when);
    rampAudioParamExpSafe(env.gain, MIN_EXP_GAIN, when + durSec);
    setAudioParamSafe(env.gain, 0, when + durSec);
    osc.connect(filter);
    filter.connect(env);
    env.connect(this.destination);
    this.scheduleNode(osc, when, when + durSec + 0.004);
  }

  private triggerNoiseBurst(
    durSec: number,
    gain: number,
    cutoffHz: number,
    filterType: 'bandpass' | 'highpass',
    when: number,
  ): void {
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    filter.type = filterType;
    setAudioParamSafe(filter.frequency, clampFreqHz(cutoffHz), when);
    setAudioParamSafe(filter.Q, 1.4, when);
    setAudioParamSafe(env.gain, Math.max(MIN_EXP_GAIN, gain), when);
    rampAudioParamExpSafe(env.gain, MIN_EXP_GAIN, when + durSec);
    setAudioParamSafe(env.gain, 0, when + durSec);
    src.connect(filter);
    filter.connect(env);
    env.connect(this.destination);
    this.scheduleNode(src, when, when + durSec + 0.004);
  }

  private scheduleNode(
    node: AudioScheduledSourceNodeLike,
    startTime: number,
    endTime: number,
  ): void {
    const entry: ScheduledSourceEntry = { node, endTime };
    this.activeSources.add(entry);
    node.addEventListener?.('ended', () => {
      this.activeSources.delete(entry);
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors after teardown.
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
