import type {
  CollectibleId,
  Direction,
  EndingId,
  EnemyId,
  InputSnapshot,
  PlayerMoveState,
  Rect,
  RoomId,
  SaveData,
  SfxId,
  ShadeWord,
  SpeakerId,
  TapeId,
  Vec2,
} from './game.js';

export type { PlayerMoveState } from './game.js';

export type TileKind =
  | 'FLOOR'
  | 'WALL'
  | 'CARPET'
  | 'ICE'
  | 'RAIL'
  | 'HAZARD_CONE'
  | 'CURB_GAP'
  | 'PORCH_WOOD'
  | 'VOID_STATIC'
  | 'WATER_INK';

export interface RailPath {
  id: string;
  start: Vec2;
  end: Vec2;
  axis: 'horizontal' | 'vertical';
}

export interface WarpZone {
  id: string;
  rect: Rect;
  targetRoom: RoomId;
  targetSpawn: Vec2;
  targetFacing: Direction;
  requiredFlag?: string | undefined;
  transitionKind: 'POOF' | 'FADE' | 'AMBER';
}

export type InteractableKind =
  | 'NPC'
  | 'CHECK'
  | 'FURBY'
  | 'BOOMBOX'
  | 'SAVE_STAR'
  | 'FANNY_PACK'
  | 'CASSETTE_BEACON'
  | 'COLLECTIBLE'
  | 'DAD_PORCH_TRIGGER'
  | 'ENDING_PORTAL';

export interface WorldInteractable {
  id: string;
  kind: InteractableKind;
  label: string;
  pos: Vec2;
  bounds: Rect;
  spriteKey: string;
  dialogueId?: string | undefined;
  speaker?: SpeakerId | undefined;
  tapeId?: TapeId | undefined;
  collectibleId?: CollectibleId | undefined;
  enemyId?: EnemyId | undefined;
  requiredFlag?: string | undefined;
}

export interface RoomDefinition {
  id: RoomId;
  name: string;
  subtitle: string;
  theme: 'CRIB' | 'SNOWDIN' | 'ALLEY' | 'ANTI_VOID' | 'SAVE_SCREEN' | 'DOODLE_SPHERE' | 'DAD_PORCH';
  defaultTapeId: TapeId;
  widthTiles: number;
  heightTiles: number;
  tileSize: 32;
  defaultSpawn: Vec2;
  tiles: readonly (readonly TileKind[])[];
  warps: readonly WarpZone[];
  rails: readonly RailPath[];
  interactables: readonly WorldInteractable[];
}

export interface DialogueTrigger {
  scriptId: string;
  speaker: SpeakerId;
  anchorScreenY: number;
}

export interface EncounterTrigger {
  enemyId: EnemyId;
  returnRoomId: RoomId;
  returnPos: Vec2;
  isBoss: boolean;
}

export interface RoomChangeEvent {
  from: RoomId;
  to: RoomId;
  spawn: Vec2;
  facing: Direction;
  transitionKind: 'POOF' | 'FADE' | 'AMBER';
}

export interface WorldUpdateResult {
  moved: boolean;
  roomChanged?: RoomChangeEvent | undefined;
  dialogueTrigger?: DialogueTrigger | undefined;
  encounterTrigger?: EncounterTrigger | undefined;
  saveStarTriggered?: boolean | undefined;
  dadHangoutTrigger?: boolean | undefined;
  collectibleGranted?: CollectibleId | undefined;
  tapeUnlocked?: TapeId | undefined;
  endingTriggered?: EndingId | undefined;
  sfxEvents: SfxId[];
  shadeEvent?: ShadeWord | undefined;
}

export interface WorldEntitySnapshot {
  id: string;
  kind: InteractableKind;
  label: string;
  spriteKey: string;
  x: number;
  y: number;
  w: number;
  h: number;
  facing: Direction;
  highlighted: boolean;
}

export interface OverworldRenderSnapshot {
  roomId: RoomId;
  theme: RoomDefinition['theme'];
  widthPx: number;
  heightPx: number;
  tileSize: 32;
  tiles: readonly (readonly TileKind[])[];
  rails: readonly RailPath[];
  entities: readonly WorldEntitySnapshot[];
  activePrompt: { label: string; x: number; y: number } | null;
  stylePopup: { text: string; ticksRemaining: number } | null;
}

export interface BoomboxTuneResult {
  unlocked: boolean;
  messageId: string;
  sfxEvents: SfxId[];
  shadeEvent?: ShadeWord | undefined;
}

export interface IWorldEngine {
  loadRoom(roomId: RoomId, spawn?: Vec2, facing?: Direction): void;
  update(dtSec: number, input: InputSnapshot, save: SaveData): WorldUpdateResult;
  tuneBoomboxFrequency(freqFm: number, save: SaveData): BoomboxTuneResult;
  getRenderSnapshot(): OverworldRenderSnapshot;
  getPlayerState(): {
    x: number;
    y: number;
    z: number;
    facing: Direction;
    moveState: PlayerMoveState;
    isSkating: boolean;
    styleScore: number;
    activePrompt: string | null;
  };
}
