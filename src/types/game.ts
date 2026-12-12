export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 13 authoritative top-level application states (PROJECT.md § 5) */
export type AppMode =
  | 'BOOT'
  | 'TITLE_SCREEN'
  | 'HOST_INTRO'
  | 'OVERWORLD'
  | 'DIALOGUE'
  | 'DAD_PORCH_HANGOUT'
  | 'CAMP_MENU'
  | 'LORE_AND_MIXTAPE_ARCHIVE'
  | 'SETTINGS_OVERLAY'
  | 'BATTLE_TRANSITION'
  | 'BATTLE'
  | 'GAME_OVER'
  | 'ENDING_SEQUENCE';

/** 7 authoritative room identifiers (PROJECT.md § 5) */
export type RoomId =
  | 'ROOM_FRESH_CRIB'
  | 'ROOM_NEON_SNOWDIN'
  | 'ROOM_CARPET_ALLEY'
  | 'ROOM_ANTI_VOID'
  | 'ROOM_SAVE_SCREEN'
  | 'ROOM_DOODLE_SPHERE'
  | 'ROOM_DAD_PORCH';

/** 6 procedural soundtrack mixtapes (PROJECT.md § 5) */
export type TapeId =
  | 'TAPE_01_RADICAL_CHILL'
  | 'TAPE_02_SKATE_OR_BE_SK8D'
  | 'TAPE_03_STATIC_ERROR'
  | 'TAPE_04_FURBY_FUNK'
  | 'TAPE_05_PORCH_LIGHT'
  | 'TAPE_06_MEGALORADICAL';

/** 21 dynamic YOLO sunglasses words (PROJECT.md § 5) */
export type ShadeWord =
  | 'YOLO'
  | 'BRO'
  | 'RAD!'
  | 'NOPE'
  | 'WHAT'
  | 'BRUH'
  | 'LOL'
  | 'LMAO'
  | 'HAHA'
  | 'STAHP'
  | 'DED'
  | 'OOPS'
  | 'WAIT'
  | 'YIKES'
  | 'COOL'
  | 'REAL'
  | 'THX'
  | 'LUVU'
  | '[STATIC]'
  | 'OOF!'
  | '[OFF]';

/** All 18 dialogue speakers & voice-blip profiles */
export type SpeakerId =
  | 'NARRATOR'
  | 'FRESH'
  | 'FRESH_LAUGHING'
  | 'TRUE_FRESH'
  | 'DAD'
  | 'ERROR'
  | 'GENO'
  | 'INK'
  | 'FRESH_INK'
  | 'PAPYRUS'
  | 'UNDYNE'
  | 'ALPHYS'
  | 'GRILLBY'
  | 'DJ_BLOOK'
  | 'FURBY'
  | 'PEACH'
  | 'BLUEBERRY'
  | 'PJ';

/** All portrait expression keys across Fresh, Dad, Cast & Cameos */
export type PortraitExpression =
  | 'chill_yolo'
  | 'hype_rad'
  | 'smug_troll'
  | 'censor_alert'
  | 'genuine_laugh'
  | 'shaken_wait'
  | 'true_fresh_crack'
  | 'unmasked_soft'
  | 'scowling_glitch'
  | 'blind_error_crash'
  | 'squinting_red_glasses'
  | 'panicked_backpedal'
  | 'weary_smile'
  | 'serious_warn'
  | 'soft_chuckle'
  | 'glitch_flare'
  | 'starry_hyped'
  | 'vial_sipping'
  | 'blank_white_eyes'
  | 'puking_ink'
  | 'fresh_ink_booyah'
  | 'booyah_spray'
  | 'parasite_silhouette'
  | 'proud_pose'
  | 'shocked_jawdrop'
  | 'spaghetti_chef'
  | 'supportive_hug'
  | 'warm_porch_smile'
  | 'dad_pun_wink'
  | 'proud_squint'
  | 'grill_apron_care'
  | 'unmasked_embrace_gentle'
  | 'neutral'
  | 'happy'
  | 'shocked'
  | 'glitch'
  | 'warm';

/** 32 canonical procedural retro SFX identifiers */
export type SfxId =
  | 'SFX_MENU_MOVE'
  | 'SFX_MENU_CONFIRM'
  | 'SFX_MENU_CANCEL'
  | 'SFX_SAVE_STAR'
  | 'SFX_HEAL'
  | 'SFX_EQUIP'
  | 'SFX_ITEM_MUNCH'
  | 'SFX_TAPE_SWAP'
  | 'SFX_TAPE_LOCKED'
  | 'SFX_TUNER_STATIC'
  | 'SFX_POOF'
  | 'SFX_KICKFLIP'
  | 'SFX_RAIL_GRIND'
  | 'SFX_WIPEOUT_BONK'
  | 'SFX_BATTLE_FLASH'
  | 'SFX_BATTLE_SLIDE'
  | 'SFX_SLASH'
  | 'SFX_CRIT'
  | 'SFX_MISS'
  | 'SFX_HURT'
  | 'SFX_GRAZE'
  | 'SFX_SHIELD_PARRY'
  | 'SFX_BLASTER_SHOOT'
  | 'SFX_SPARE'
  | 'SFX_FLEE'
  | 'SFX_SOUL_SHATTER'
  | 'SFX_CENSOR_CHIRP'
  | 'SFX_FURBY_POP'
  | 'SFX_ERROR_GLITCH'
  | 'SFX_DAD_CHUCKLE'
  | 'SFX_FRESH_LAUGH'
  | 'SFX_AIRHORN_TINY';

/** 5 Undertale SOUL mechanics */
export type SoulMode = 'RED' | 'BLUE_CYAN' | 'GREEN' | 'PURPLE' | 'YELLOW';

/** 5 bullet semantics */
export type BulletColor = 'WHITE' | 'CYAN' | 'ORANGE' | 'GREEN' | 'PURPLE_KARMA';

export type WeaponId = 'WEAPON_WHIFFLE_BAT' | 'WEAPON_NEON_SPRAY' | 'WEAPON_BOOMBOX_DECK';

export type ArmorId = 'ARMOR_CLASSIC_YOLO' | 'ARMOR_CLOUDY_SHADES' | 'ARMOR_DAD_HELMET';

export type ConsumableItemId =
  | 'ITEM_RAD_POP'
  | 'ITEM_NEON_FIZZ'
  | 'ITEM_MIXTAPE_DEMO'
  | 'ITEM_EXPLOSIVE_FURBY'
  | 'ITEM_DAD_BURGER'
  | 'ITEM_PORCH_COCOA'
  | 'ITEM_AA_PACK';

/** All 5 canonical key items */
export type KeyItemId =
  | 'KEY_DADS_POLAROID'
  | 'KEY_RAD_SON_BADGE'
  | 'KEY_BOOMBOX'
  | 'KEY_SMOOCH_LOG'
  | 'KEY_CASSETTE_VOL_3';

export type ItemId = WeaponId | ArmorId | ConsumableItemId | KeyItemId;

/** All 11 canonical collectibles */
export type CollectibleId =
  | 'COLLECT_CASSETTE_VOL3_NOTE'
  | 'COLLECT_APRIL_CALENDAR'
  | 'COLLECT_PINKIE_DECAL'
  | 'COLLECT_FURBY_SHRINE'
  | 'COLLECT_SMOOCH_LOG'
  | 'COLLECT_SAILOR_MOON_VHS'
  | 'COLLECT_CAPTAIN_PLANET_VHS'
  | 'COLLECT_DUCKTALES_TAPE'
  | 'COLLECT_CPAU_POSTCARD'
  | 'COLLECT_MOMMACQ_PHOTO'
  | 'COLLECT_PJ_SKETCH';

/** 5 signature battle encounters */
export type EnemyId =
  | 'ENEMY_SKATER_MOLDSMAL'
  | 'ENEMY_HYPER_FURBY'
  | 'ENEMY_DJ_BLOOK'
  | 'ENEMY_ERROR_SANS'
  | 'ENEMY_TRUE_FRESH';

/** 4 endings */
export type EndingId = 'ENDING_A' | 'ENDING_B' | 'ENDING_C' | 'ENDING_STAR';

/** 18 Dad joke identifiers */
export type JokeId =
  | 'JOKE_01'
  | 'JOKE_02'
  | 'JOKE_03'
  | 'JOKE_04'
  | 'JOKE_05'
  | 'JOKE_06'
  | 'JOKE_07'
  | 'JOKE_08'
  | 'JOKE_09'
  | 'JOKE_10'
  | 'JOKE_11'
  | 'JOKE_12'
  | 'JOKE_13'
  | 'JOKE_14'
  | 'JOKE_15'
  | 'JOKE_16'
  | 'JOKE_17'
  | 'JOKE_18';

export type PlayerMoveState =
  'WALK_IDLE' | 'WALK_MOVE' | 'SKATE_CRUISE' | 'OLLIE_KICKFLIP' | 'RAIL_GRIND' | 'WIPEOUT_BONK';

export type BattlePhase =
  | 'INTRO_TWEEN'
  | 'MENU_ROOT'
  | 'SUBMENU_TARGET'
  | 'SUBMENU_ACT'
  | 'SUBMENU_ITEM'
  | 'SUBMENU_MERCY'
  | 'FIGHT_TIMING_BAR'
  | 'PLAYER_ACTION_RESOLVE'
  | 'ENEMY_SPEECH_BUBBLE'
  | 'BOX_RESIZE_IN'
  | 'ENEMY_BULLET_WAVE'
  | 'BOX_RESIZE_OUT'
  | 'BATTLE_END_SPARE'
  | 'BATTLE_END_FLEE'
  | 'BATTLE_END_DEFEAT_ENEMY'
  | 'SOUL_SHATTER';

export type SpareColor = 'yellow' | 'pink';
export type TouchControlsMode = 'auto' | 'on' | 'off';
export type TextSpeed = 'normal' | 'fast' | 'instant';

export interface AudioSettings {
  masterVol: number;
  bgmVol: number;
  sfxVol: number;
  voiceVol: number;
  muted: boolean;
}

export interface SettingsData extends AudioSettings {
  crt: boolean;
  shake: boolean;
  reducedMotion: boolean;
  spareColor: SpareColor;
  touchControls: TouchControlsMode;
  textSpeed: TextSpeed;
}

export interface DadState {
  discovered: boolean;
  visits: number;
  jokesHeard: JokeId[];
  affection: number;
  hasPolaroid: boolean;
  hasHelmet: boolean;
  hasBadge: boolean;
}

/** localStorage['fresh_rpg_save_v1'] */
export interface SaveData {
  version: 1;
  roomId: RoomId;
  x: number;
  y: number;
  facing: Direction;
  hp: number;
  maxHp: number;
  lv: number;
  exp: number;
  styleScore: number;
  weaponId: WeaponId;
  armorId: ArmorId;
  inventory: ItemId[];
  dimensionalBox: ItemId[];
  unlockedTapes: TapeId[];
  activeTapeId: TapeId;
  collectibles: CollectibleId[];
  flags: Record<string, boolean | number>;
  sparedCount: number;
  bonkedCount: number;
  maskCrack: number;
  dadState: DadState;
  playtimeSec: number;
}

/** localStorage['fresh_rpg_meta_v1'] */
export interface MetaData {
  version: 1;
  resetCount: number;
  endingsSeen: EndingId[];
  dadRemembered: boolean;
  settings: SettingsData;
}

export type AudioContextStateName = 'uninitialized' | 'suspended' | 'running' | 'closed';

export interface AudioTelemetry {
  unlocked: boolean;
  contextState: AudioContextStateName;
  currentTrackId: TapeId | null;
  currentTime: number;
  analyserEnergy: number;
  muted: boolean;
  lastSfxId: SfxId | null;
}

export interface VoiceBlipProfile {
  speakerId: SpeakerId;
  baseFreqHz: number;
  pitchJitterHz: number;
  waveform: 'square' | 'triangle' | 'sawtooth' | 'sine';
  durationMs: number;
  gain: number;
}

export type InputAction =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'CONFIRM'
  | 'CANCEL'
  | 'MENU'
  | 'SKATE'
  | 'TRICK'
  | 'BOOMBOX'
  | 'PAUSE'
  | 'HELP';

export interface PointerSnapshot {
  x: number;
  y: number;
  down: boolean;
  justClicked: boolean;
}

export interface InputSnapshot {
  moveX: number;
  moveY: number;
  rawX: -1 | 0 | 1;
  rawY: -1 | 0 | 1;
  phaseLocked: boolean;
  pointer: PointerSnapshot;
  isHeld(action: InputAction): boolean;
  isJustPressed(action: InputAction): boolean;
  consumeJustPressed(action: InputAction): boolean;
}

/** Read-only snapshot exposed on window.__FRESH_STATE__ */
export interface FreshStateSnapshot {
  appMode: AppMode;
  roomId: RoomId;
  tick: number;
  seed: number;
  player: {
    x: number;
    y: number;
    facing: Direction;
    moveState: PlayerMoveState;
    hp: number;
    maxHp: number;
    lv: number;
    styleScore: number;
    isSkating: boolean;
  };
  shadesWord: ShadeWord;
  dialogue: {
    open: boolean;
    speaker: SpeakerId | null;
    text: string;
    censoredCount: number;
    uncensoredOverride: boolean;
  };
  battle: {
    active: boolean;
    phase: BattlePhase | null;
    enemyId: EnemyId | null;
    enemyHp: number;
    enemyMaxHp: number;
    enemyMercy: number;
    canSpare: boolean;
    soulMode: SoulMode;
    soulPos: Vec2;
    waveActive: boolean;
    karma: number;
  };
  audio: AudioTelemetry;
  dadState: DadState;
  saveSummary: {
    exists: boolean;
    corruptedRecovered: boolean;
    weaponId: WeaponId;
    armorId: ArmorId;
    inventory: ItemId[];
    unlockedTapes: TapeId[];
    collectibles: CollectibleId[];
    sparedCount: number;
    bonkedCount: number;
    maskCrack: number;
  };
  meta: {
    resetCount: number;
    endingsSeen: EndingId[];
    dadRemembered: boolean;
  };
  settings: SettingsData;
}

/** Non-intrusive QA / Playwright bridge exposed on window.__FRESH_DEBUG__ */
export interface FreshDebugBridge {
  setSeed(seed: number): void;
  warp(roomId: RoomId, x?: number, y?: number): void;
  setHp(hp: number): void;
  unlockAllTapes(): void;
  triggerEncounter(enemyId: EnemyId): void;
  grantItem(itemId: ItemId): void;
  getSnapshot(): FreshStateSnapshot;
}

export interface TransitionContext {
  saveExists?: boolean | undefined;
  enemyId?: EnemyId | undefined;
  forceReturnToTitle?: boolean | undefined;
}

export interface TransitionResult {
  ok: boolean;
  from: AppMode;
  to: AppMode;
  reason?: string | undefined;
}

export interface ISeededRNG {
  setSeed(seed: number): void;
  getSeed(): number;
  nextFloat(): number;
  nextInt(minInclusive: number, maxInclusive: number): number;
  rangeFloat(minInclusive: number, maxExclusive: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
}

declare global {
  interface Window {
    __FRESH_STATE__?: FreshStateSnapshot | undefined;
    __FRESH_DEBUG__?: FreshDebugBridge | undefined;
  }
}
