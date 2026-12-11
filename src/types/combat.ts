import type {
  BattlePhase,
  BulletColor,
  Direction,
  EnemyId,
  ISeededRNG,
  InputSnapshot,
  Rect,
  SaveData,
  SfxId,
  ShadeWord,
  SoulMode,
  Vec2,
} from './game.js';

export type { BattlePhase } from './game.js';

export type BattleOutcome =
  'VICTORY_SPARE' | 'VICTORY_BONK' | 'FLED' | 'DEFEAT_HP_ZERO' | 'FINAL_RESOLVED';

export type BattleMenuButton = 'FIGHT' | 'ACT' | 'ITEM' | 'MERCY';

export interface ActOption {
  id: string;
  label: string;
  description: string;
  highlightGold?: boolean | undefined;
  requiresPolaroid?: boolean | undefined;
  deltaMercy: number;
  deltaMaskCrack?: number | undefined;
  triggerShade?: ShadeWord | undefined;
}

export interface EnemyDefinition {
  id: EnemyId;
  name: string;
  maxHp: number;
  at: number;
  df: number;
  expReward: number;
  styleReward: number;
  canFlee: boolean;
  actOptions: readonly ActOption[];
  soulModes: readonly SoulMode[];
  introLine: string;
  spareLine: string;
  defeatLine: string;
}

export type BulletShape = 'CIRCLE' | 'RECT' | 'STRING' | 'FURBY' | 'NOTE' | 'BONE';

export interface BulletEntity {
  id: number;
  color: BulletColor;
  shape: BulletShape;
  pos: Vec2;
  vel: Vec2;
  radius?: number | undefined;
  size?: Vec2 | undefined;
  damage: number;
  grazed: boolean;
  active: boolean;
}

export interface FightBarState {
  active: boolean;
  barCount: 1 | 2 | 3;
  cursorX: number;
  speedPxPerSec: number;
  centerX: number;
  halfWidth: number;
  hits: number[];
  missed: boolean;
  resolved: boolean;
  totalDamage: number;
  isCrit: boolean;
}

export interface BattlePopup {
  text: string;
  x: number;
  y: number;
  color: string;
  ticksRemaining: number;
}

export interface BattleRenderSnapshot {
  phase: BattlePhase;
  enemyId: EnemyId;
  enemyName: string;
  enemyHp: number;
  enemyMaxHp: number;
  enemyMercy: number;
  canSpare: boolean;
  enemyShakeOffset: Vec2;
  enemySpeechBubble: string | null;
  boardRect: Rect;
  soulMode: SoulMode;
  soulPos: Vec2;
  soulVel: Vec2;
  soulInvTicks: number;
  shieldFacing: Direction;
  purpleTrackYs: readonly number[];
  bullets: readonly BulletEntity[];
  fightBar: FightBarState | null;
  popups: readonly BattlePopup[];
  menuCursor: number;
  submenuCursor: number;
  menuText: string;
  karma: number;
}

export interface BattleUpdateResult {
  phase: BattlePhase;
  playerHp: number;
  enemyHp: number;
  enemyMercy: number;
  canSpare: boolean;
  soulMode: SoulMode;
  soulPos: Vec2;
  dialogueLines?: string[] | undefined;
  sfxEvents: SfxId[];
  shadeEvent?: ShadeWord | undefined;
  outcome?: BattleOutcome | undefined;
}

export interface IBattleEngine {
  startEncounter(enemyId: EnemyId, save: SaveData): void;
  update(dtSec: number, input: InputSnapshot, save: SaveData, rng: ISeededRNG): BattleUpdateResult;
  selectMenuButton(button: BattleMenuButton): void;
  selectSubmenuIndex(index: number): void;
  getRenderSnapshot(): BattleRenderSnapshot;
}
