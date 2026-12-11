import type { AudioSettings, AudioTelemetry, SfxId, SpeakerId, TapeId } from './game.js';

export type { AudioTelemetry, SfxId, VoiceBlipProfile } from './game.js';

export interface TrackMetadata {
  readonly id: TapeId;
  readonly title: string;
  readonly subtitle: string;
  readonly bpm: number;
  readonly musicalKey: string;
  readonly description: string;
  readonly unlockHint: string;
  readonly isPorchTheme: boolean;
}

export interface IAudioEngine {
  unlockFromGesture(): Promise<void>;
  playTrack(tapeId: TapeId): void;
  stopTrack(): void;
  playBlip(speakerId: SpeakerId): void;
  playSfx(sfxId: SfxId): void;
  applySettings(settings: AudioSettings): void;
  getTelemetry(): AudioTelemetry;
  dispose?(): void;
}
