import type { BattleRenderSnapshot } from './combat.js';
import type {
  AppMode,
  Direction,
  PlayerMoveState,
  PortraitExpression,
  RoomId,
  ShadeWord,
  SpareColor,
  SpeakerId,
} from './game.js';
import type { OverworldRenderSnapshot } from './world.js';

export type { PortraitExpression } from './game.js';

export type ParticleKind =
  'FRESH_POOF' | 'SKATE_SPARK' | 'FIREFLY' | 'GLITCH_SNOW' | 'CONFETTI' | 'SOUL_SHARD';

export interface ParticleSnapshot {
  id: number;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  text?: string | undefined;
}

export interface RenderViewState {
  tick: number;
  timeSec: number;
  appMode: AppMode;
  roomId: RoomId;
  shadesWord: ShadeWord;
  player: {
    x: number;
    y: number;
    z: number;
    facing: Direction;
    moveState: PlayerMoveState;
    hp: number;
    maxHp: number;
    lv: number;
    styleScore: number;
    isSkating: boolean;
    maskCrack: number;
    unmaskedOnPorch: boolean;
    invFlash: boolean;
  };
  camera: {
    x: number;
    y: number;
    shakeOffsetX: number;
    shakeOffsetY: number;
  };
  overworld: OverworldRenderSnapshot | null;
  battle: BattleRenderSnapshot | null;
  glitch: {
    intensity: number;
    censorFlashTicks: number;
    sliceSeed: number;
  };
  settings: {
    crt: boolean;
    shake: boolean;
    reducedMotion: boolean;
    spareColor: SpareColor;
  };
  particles: readonly ParticleSnapshot[];
  transition: {
    active: boolean;
    progress: number;
    flashPhase: 0 | 1 | 2 | 3;
    kind: 'NONE' | 'POOF' | 'BATTLE_FLASH' | 'FADE_AMBER' | 'REWIND';
  };
}

export interface IRenderer {
  renderFrame(ctx: CanvasRenderingContext2D, viewState: RenderViewState): void;
  drawPortrait(
    ctx: CanvasRenderingContext2D,
    speaker: SpeakerId,
    expr: PortraitExpression,
    shadeWord: ShadeWord,
    tick: number,
  ): void;
}
