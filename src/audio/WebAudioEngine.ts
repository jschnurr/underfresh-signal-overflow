import type { IAudioEngine } from '../types/audio.js';
import type {
  AudioContextStateName,
  AudioSettings,
  AudioTelemetry,
  SfxId,
  SpeakerId,
  TapeId,
} from '../types/game.js';
import { SFX_ID_SET, isTapeId } from '../engine/constants.js';
import { MixtapeSequencer } from './MixtapeSequencer.js';
import { SfxSynth } from './SfxSynth.js';
import {
  type AnalyserNodeLike,
  type AudioContextLike,
  type DynamicsCompressorNodeLike,
  type GainNodeLike,
  type WebAudioEngineOptions,
  createNoiseBuffer,
  sanitizeAudioSettings,
  setAudioParamSafe,
} from './types.js';
import { VoiceBlipSynth } from './VoiceBlips.js';

type BrowserAudioContextCtor = new () => AudioContext;

interface GlobalWithWebKitAudio {
  AudioContext?: BrowserAudioContextCtor | undefined;
  webkitAudioContext?: BrowserAudioContextCtor | undefined;
}

function isSfxId(value: unknown): value is SfxId {
  return typeof value === 'string' && SFX_ID_SET.has(value);
}

function defaultCreateContext(): AudioContextLike | null {
  const g = globalThis as unknown as GlobalWithWebKitAudio;
  const Ctor = g.AudioContext ?? g.webkitAudioContext;
  if (typeof Ctor !== 'function') {
    return null;
  }
  try {
    const ctx: AudioContextLike = new Ctor();
    return ctx;
  } catch {
    return null;
  }
}

export class WebAudioEngine implements IAudioEngine {
  private readonly createContextFn: () => AudioContextLike | null;
  private settings: AudioSettings;

  private ctx: AudioContextLike | null = null;
  private bgmGain: GainNodeLike | null = null;
  private sfxGain: GainNodeLike | null = null;
  private voiceGain: GainNodeLike | null = null;
  private compressor: DynamicsCompressorNodeLike | null = null;
  private masterGain: GainNodeLike | null = null;
  private analyser: AnalyserNodeLike | null = null;

  private floatTimeBuffer: Float32Array<ArrayBuffer> | null = null;
  private byteTimeBuffer: Uint8Array<ArrayBuffer> | null = null;

  private sequencer: MixtapeSequencer | null = null;
  private voiceBlips: VoiceBlipSynth | null = null;
  private sfxSynth: SfxSynth | null = null;

  private unlocked = false;
  private disposed = false;
  private hadContext = false;
  private unlockPromise: Promise<void> | null = null;
  private queuedTrackId: TapeId | null = null;
  private queuedSfxId: SfxId | null = null;
  private activeTrackId: TapeId | null = null;
  private lastSfxId: SfxId | null = null;

  constructor(options?: WebAudioEngineOptions) {
    this.createContextFn = options?.createContext ?? defaultCreateContext;
    this.settings = sanitizeAudioSettings(options?.initialSettings ?? {});
  }

  public unlockFromGesture(): Promise<void> {
    if (this.disposed) {
      return Promise.resolve();
    }
    if (this.unlocked && this.ctx?.state === 'running') {
      return Promise.resolve();
    }
    if (this.unlockPromise !== null) {
      return this.unlockPromise;
    }

    const promise = this.performUnlock().finally(() => {
      if (this.unlockPromise === promise) {
        this.unlockPromise = null;
      }
    });
    this.unlockPromise = promise;
    return promise;
  }

  public playTrack(tapeId: TapeId): void {
    if (this.disposed || !isTapeId(tapeId)) {
      return;
    }

    if (!this.unlocked || this.ctx?.state !== 'running') {
      this.queuedTrackId = tapeId;
      return;
    }

    this.startTrackInternal(tapeId);
  }

  public stopTrack(): void {
    this.queuedTrackId = null;
    this.activeTrackId = null;
    this.sequencer?.stop();
  }

  public playBlip(speakerId: SpeakerId, expression?: string): void {
    if (this.disposed || !this.unlocked || this.ctx?.state !== 'running') {
      return;
    }
    this.voiceBlips?.play(speakerId, expression);
  }

  public playSfx(sfxId: SfxId): void {
    if (this.disposed || !isSfxId(sfxId)) {
      return;
    }

    if (this.unlocked && this.ctx?.state === 'running') {
      this.playSfxInternal(sfxId);
      return;
    }

    if (this.unlockPromise !== null) {
      this.queuedSfxId = sfxId;
    }
  }

  public applySettings(settings: AudioSettings): void {
    this.settings = sanitizeAudioSettings(settings, this.settings);
    this.syncGainNodes();
  }

  public getTelemetry(): AudioTelemetry {
    const contextState = this.resolveContextState();
    const isRunning = this.unlocked && contextState === 'running' && !this.disposed;
    const currentTime =
      this.ctx !== null && Number.isFinite(this.ctx.currentTime) ? this.ctx.currentTime : 0;

    return {
      unlocked: isRunning,
      contextState,
      currentTrackId: isRunning ? this.activeTrackId : null,
      currentTime,
      analyserEnergy: isRunning ? this.sampleAnalyserEnergy() : 0,
      muted: this.settings.muted,
      lastSfxId: this.lastSfxId,
    };
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.unlocked = false;
    this.queuedTrackId = null;
    this.queuedSfxId = null;
    this.activeTrackId = null;

    this.sequencer?.dispose();
    this.sequencer = null;

    this.voiceBlips?.stopAll();
    this.voiceBlips = null;

    this.sfxSynth?.stopAll();
    this.sfxSynth = null;

    const nodes = [
      this.bgmGain,
      this.sfxGain,
      this.voiceGain,
      this.compressor,
      this.masterGain,
      this.analyser,
    ];
    for (const node of nodes) {
      if (node !== null) {
        try {
          node.disconnect();
        } catch {
          // Ignore already-disconnected graph nodes.
        }
      }
    }

    this.bgmGain = null;
    this.sfxGain = null;
    this.voiceGain = null;
    this.compressor = null;
    this.masterGain = null;
    this.analyser = null;
    this.floatTimeBuffer = null;
    this.byteTimeBuffer = null;

    if (this.ctx !== null && this.ctx.state !== 'closed') {
      try {
        void this.ctx.close().catch(() => undefined);
      } catch {
        // Ignore mock close errors.
      }
    }
    this.ctx = null;
  }

  private async performUnlock(): Promise<void> {
    // Synchronously instantiate AudioContext before any await so Chromium keeps user activation.
    if (this.ctx === null) {
      let created: AudioContextLike | null;
      try {
        created = this.createContextFn();
      } catch {
        created = null;
      }
      if (created === null || this.disposed) {
        return;
      }
      this.ctx = created;
      this.hadContext = true;
      this.buildGraph(created);
      this.syncGainNodes();
    }

    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      try {
        await this.ctx.resume();
      } catch {
        return;
      }
    }

    if (this.disposed) {
      return;
    }

    this.unlocked = this.ctx.state === 'running';
    if (!this.unlocked) {
      return;
    }

    this.syncGainNodes();

    const pendingTrack = this.queuedTrackId;
    this.queuedTrackId = null;
    if (pendingTrack !== null) {
      this.startTrackInternal(pendingTrack);
    }

    const pendingSfx = this.queuedSfxId;
    this.queuedSfxId = null;
    if (pendingSfx !== null) {
      this.playSfxInternal(pendingSfx);
    }
  }

  private buildGraph(ctx: AudioContextLike): void {
    const bgmGain = ctx.createGain();
    const sfxGain = ctx.createGain();
    const voiceGain = ctx.createGain();
    const compressor = ctx.createDynamicsCompressor();
    const masterGain = ctx.createGain();
    const analyser = ctx.createAnalyser();

    analyser.fftSize = 1024;
    const fftLen = Math.max(32, analyser.fftSize);
    this.floatTimeBuffer = new Float32Array(new ArrayBuffer(fftLen * 4));
    this.byteTimeBuffer = new Uint8Array(new ArrayBuffer(fftLen));

    setAudioParamSafe(compressor.threshold, -14, ctx.currentTime);
    setAudioParamSafe(compressor.knee, 12, ctx.currentTime);
    setAudioParamSafe(compressor.ratio, 6, ctx.currentTime);
    setAudioParamSafe(compressor.attack, 0.005, ctx.currentTime);
    setAudioParamSafe(compressor.release, 0.12, ctx.currentTime);

    bgmGain.connect(compressor);
    sfxGain.connect(compressor);
    voiceGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    const noiseBuffer = createNoiseBuffer(ctx, 1.0);

    this.bgmGain = bgmGain;
    this.sfxGain = sfxGain;
    this.voiceGain = voiceGain;
    this.compressor = compressor;
    this.masterGain = masterGain;
    this.analyser = analyser;

    this.sequencer = new MixtapeSequencer(ctx, bgmGain, noiseBuffer);
    this.voiceBlips = new VoiceBlipSynth(ctx, voiceGain, noiseBuffer);
    this.sfxSynth = new SfxSynth(ctx, sfxGain, noiseBuffer);
  }

  private syncGainNodes(): void {
    if (this.ctx === null) {
      return;
    }

    const now = Math.max(0, this.ctx.currentTime);
    const effectiveMaster = this.settings.muted ? 0 : this.settings.masterVol;

    if (this.masterGain !== null) {
      this.masterGain.gain.cancelScheduledValues(now);
      setAudioParamSafe(this.masterGain.gain, effectiveMaster, now);
      this.masterGain.gain.value = effectiveMaster;
    }
    if (this.bgmGain !== null) {
      this.bgmGain.gain.cancelScheduledValues(now);
      setAudioParamSafe(this.bgmGain.gain, this.settings.bgmVol, now);
      this.bgmGain.gain.value = this.settings.bgmVol;
    }
    if (this.sfxGain !== null) {
      this.sfxGain.gain.cancelScheduledValues(now);
      setAudioParamSafe(this.sfxGain.gain, this.settings.sfxVol, now);
      this.sfxGain.gain.value = this.settings.sfxVol;
    }
    if (this.voiceGain !== null) {
      this.voiceGain.gain.cancelScheduledValues(now);
      setAudioParamSafe(this.voiceGain.gain, this.settings.voiceVol, now);
      this.voiceGain.gain.value = this.settings.voiceVol;
    }
  }

  private startTrackInternal(tapeId: TapeId): void {
    if (this.sequencer === null) {
      return;
    }
    const started = this.sequencer.start(tapeId);
    if (started) {
      this.activeTrackId = tapeId;
    }
  }

  private playSfxInternal(sfxId: SfxId): void {
    if (this.sfxSynth === null) {
      return;
    }
    const played = this.sfxSynth.play(sfxId);
    if (played) {
      this.lastSfxId = sfxId;
    }
  }

  private resolveContextState(): AudioContextStateName {
    if (this.ctx === null) {
      return this.disposed && this.hadContext ? 'closed' : 'uninitialized';
    }
    if (this.ctx.state === 'interrupted') {
      return 'suspended';
    }
    return this.ctx.state;
  }

  private sampleAnalyserEnergy(): number {
    if (
      this.settings.muted ||
      this.settings.masterVol <= 0 ||
      this.analyser === null ||
      this.ctx?.state !== 'running'
    ) {
      return 0;
    }

    if (
      typeof this.analyser.getFloatTimeDomainData === 'function' &&
      this.floatTimeBuffer !== null
    ) {
      this.analyser.getFloatTimeDomainData(this.floatTimeBuffer);
      let sumSq = 0;
      for (const sample of this.floatTimeBuffer) {
        if (Number.isFinite(sample)) {
          sumSq += sample * sample;
        }
      }
      const rms = Math.sqrt(sumSq / Math.max(1, this.floatTimeBuffer.length));
      if (!Number.isFinite(rms)) {
        return 0;
      }
      return Math.min(1, Math.max(0, rms));
    }

    if (this.byteTimeBuffer !== null) {
      this.analyser.getByteTimeDomainData(this.byteTimeBuffer);
      let sumSq = 0;
      for (const byteVal of this.byteTimeBuffer) {
        const centered = (byteVal - 128) / 128;
        sumSq += centered * centered;
      }
      const rms = Math.sqrt(sumSq / Math.max(1, this.byteTimeBuffer.length));
      if (!Number.isFinite(rms)) {
        return 0;
      }
      return Math.min(1, Math.max(0, rms));
    }

    return 0;
  }
}
