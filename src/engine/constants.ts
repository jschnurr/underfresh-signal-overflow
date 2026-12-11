import type {
  AppMode,
  ArmorId,
  BulletColor,
  CollectibleId,
  ConsumableItemId,
  Direction,
  EndingId,
  EnemyId,
  ItemId,
  JokeId,
  KeyItemId,
  RoomId,
  SfxId,
  ShadeWord,
  SoulMode,
  SpareColor,
  SpeakerId,
  TapeId,
  TextSpeed,
  TouchControlsMode,
  WeaponId,
} from '../types/game.js';

export const LOGICAL_WIDTH = 640;
export const LOGICAL_HEIGHT = 480;
export const STEP = 1 / 60;
export const MAX_FRAME_DT = 4 * STEP;
export const BATTLE_TRANSITION_MS = 480;
export const DAD_SECRET_FREQ_FM = 89.4;
export const SAVE_STORAGE_KEY = 'fresh_rpg_save_v1';
export const META_STORAGE_KEY = 'fresh_rpg_meta_v1';
export const MAX_INVENTORY_SLOTS = 8;
export const MAX_BOX_SLOTS = 10;

export const APP_MODES = [
  'BOOT',
  'TITLE_SCREEN',
  'HOST_INTRO',
  'OVERWORLD',
  'DIALOGUE',
  'DAD_PORCH_HANGOUT',
  'CAMP_MENU',
  'LORE_AND_MIXTAPE_ARCHIVE',
  'SETTINGS_OVERLAY',
  'BATTLE_TRANSITION',
  'BATTLE',
  'GAME_OVER',
  'ENDING_SEQUENCE',
] as const satisfies readonly AppMode[];

export const ROOM_IDS = [
  'ROOM_FRESH_CRIB',
  'ROOM_NEON_SNOWDIN',
  'ROOM_CARPET_ALLEY',
  'ROOM_ANTI_VOID',
  'ROOM_SAVE_SCREEN',
  'ROOM_DOODLE_SPHERE',
  'ROOM_DAD_PORCH',
] as const satisfies readonly RoomId[];

export const TAPE_IDS = [
  'TAPE_01_RADICAL_CHILL',
  'TAPE_02_SKATE_OR_BE_SK8D',
  'TAPE_03_STATIC_ERROR',
  'TAPE_04_FURBY_FUNK',
  'TAPE_05_PORCH_LIGHT',
  'TAPE_06_MEGALORADICAL',
] as const satisfies readonly TapeId[];

export const SHADE_WORDS = [
  'YOLO',
  'BRO',
  'RAD!',
  'NOPE',
  'WHAT',
  'BRUH',
  'LOL',
  'LMAO',
  'HAHA',
  'STAHP',
  'DED',
  'OOPS',
  'WAIT',
  'YIKES',
  'COOL',
  'REAL',
  'THX',
  'LUVU',
  '[STATIC]',
  'OOF!',
  '[OFF]',
] as const satisfies readonly ShadeWord[];

export const SPEAKER_IDS = [
  'NARRATOR',
  'FRESH',
  'FRESH_LAUGHING',
  'TRUE_FRESH',
  'DAD',
  'ERROR',
  'GENO',
  'INK',
  'FRESH_INK',
  'PAPYRUS',
  'UNDYNE',
  'ALPHYS',
  'GRILLBY',
  'DJ_BLOOK',
  'FURBY',
  'PEACH',
  'BLUEBERRY',
  'PJ',
] as const satisfies readonly SpeakerId[];

export const SFX_IDS = [
  'SFX_MENU_MOVE',
  'SFX_MENU_CONFIRM',
  'SFX_MENU_CANCEL',
  'SFX_SAVE_STAR',
  'SFX_HEAL',
  'SFX_EQUIP',
  'SFX_ITEM_MUNCH',
  'SFX_TAPE_SWAP',
  'SFX_TAPE_LOCKED',
  'SFX_TUNER_STATIC',
  'SFX_POOF',
  'SFX_KICKFLIP',
  'SFX_RAIL_GRIND',
  'SFX_WIPEOUT_BONK',
  'SFX_BATTLE_FLASH',
  'SFX_BATTLE_SLIDE',
  'SFX_SLASH',
  'SFX_CRIT',
  'SFX_MISS',
  'SFX_HURT',
  'SFX_GRAZE',
  'SFX_SHIELD_PARRY',
  'SFX_BLASTER_SHOOT',
  'SFX_SPARE',
  'SFX_FLEE',
  'SFX_SOUL_SHATTER',
  'SFX_CENSOR_CHIRP',
  'SFX_FURBY_POP',
  'SFX_ERROR_GLITCH',
  'SFX_DAD_CHUCKLE',
  'SFX_FRESH_LAUGH',
  'SFX_AIRHORN_TINY',
] as const satisfies readonly SfxId[];

export const SOUL_MODES = [
  'RED',
  'BLUE_CYAN',
  'GREEN',
  'PURPLE',
  'YELLOW',
] as const satisfies readonly SoulMode[];

export const BULLET_COLORS = [
  'WHITE',
  'CYAN',
  'ORANGE',
  'GREEN',
  'PURPLE_KARMA',
] as const satisfies readonly BulletColor[];

export const WEAPON_IDS = [
  'WEAPON_WHIFFLE_BAT',
  'WEAPON_NEON_SPRAY',
  'WEAPON_BOOMBOX_DECK',
] as const satisfies readonly WeaponId[];

export const ARMOR_IDS = [
  'ARMOR_CLASSIC_YOLO',
  'ARMOR_CLOUDY_SHADES',
  'ARMOR_DAD_HELMET',
] as const satisfies readonly ArmorId[];

export const CONSUMABLE_ITEM_IDS = [
  'ITEM_RAD_POP',
  'ITEM_NEON_FIZZ',
  'ITEM_MIXTAPE_DEMO',
  'ITEM_EXPLOSIVE_FURBY',
  'ITEM_DAD_BURGER',
  'ITEM_PORCH_COCOA',
  'ITEM_AA_PACK',
] as const satisfies readonly ConsumableItemId[];

export const KEY_ITEM_IDS = [
  'KEY_DADS_POLAROID',
  'KEY_RAD_SON_BADGE',
  'KEY_BOOMBOX',
  'KEY_SMOOCH_LOG',
  'KEY_CASSETTE_VOL_3',
] as const satisfies readonly KeyItemId[];

export const ITEM_IDS = [
  ...WEAPON_IDS,
  ...ARMOR_IDS,
  ...CONSUMABLE_ITEM_IDS,
  ...KEY_ITEM_IDS,
] as const satisfies readonly ItemId[];

export const COLLECTIBLE_IDS = [
  'COLLECT_CASSETTE_VOL3_NOTE',
  'COLLECT_APRIL_CALENDAR',
  'COLLECT_PINKIE_DECAL',
  'COLLECT_FURBY_SHRINE',
  'COLLECT_SMOOCH_LOG',
  'COLLECT_SAILOR_MOON_VHS',
  'COLLECT_CAPTAIN_PLANET_VHS',
  'COLLECT_DUCKTALES_TAPE',
  'COLLECT_CPAU_POSTCARD',
  'COLLECT_MOMMACQ_PHOTO',
  'COLLECT_PJ_SKETCH',
] as const satisfies readonly CollectibleId[];

export const ENEMY_IDS = [
  'ENEMY_SKATER_MOLDSMAL',
  'ENEMY_HYPER_FURBY',
  'ENEMY_DJ_BLOOK',
  'ENEMY_ERROR_SANS',
  'ENEMY_TRUE_FRESH',
] as const satisfies readonly EnemyId[];

export const ENDING_IDS = [
  'ENDING_A',
  'ENDING_B',
  'ENDING_C',
  'ENDING_STAR',
] as const satisfies readonly EndingId[];

export const JOKE_IDS = [
  'JOKE_01',
  'JOKE_02',
  'JOKE_03',
  'JOKE_04',
  'JOKE_05',
  'JOKE_06',
  'JOKE_07',
  'JOKE_08',
  'JOKE_09',
  'JOKE_10',
  'JOKE_11',
  'JOKE_12',
  'JOKE_13',
  'JOKE_14',
  'JOKE_15',
  'JOKE_16',
  'JOKE_17',
  'JOKE_18',
] as const satisfies readonly JokeId[];

export const DIRECTIONS = ['up', 'down', 'left', 'right'] as const satisfies readonly Direction[];
export const SPARE_COLORS = ['yellow', 'pink'] as const satisfies readonly SpareColor[];
export const TOUCH_CONTROLS_MODES = [
  'auto',
  'on',
  'off',
] as const satisfies readonly TouchControlsMode[];
export const TEXT_SPEEDS = ['normal', 'fast', 'instant'] as const satisfies readonly TextSpeed[];

export const APP_MODE_SET: ReadonlySet<string> = new Set(APP_MODES);
export const ROOM_ID_SET: ReadonlySet<string> = new Set(ROOM_IDS);
export const TAPE_ID_SET: ReadonlySet<string> = new Set(TAPE_IDS);
export const SHADE_WORD_SET: ReadonlySet<string> = new Set(SHADE_WORDS);
export const SPEAKER_ID_SET: ReadonlySet<string> = new Set(SPEAKER_IDS);
export const SFX_ID_SET: ReadonlySet<string> = new Set(SFX_IDS);
export const WEAPON_ID_SET: ReadonlySet<string> = new Set(WEAPON_IDS);
export const ARMOR_ID_SET: ReadonlySet<string> = new Set(ARMOR_IDS);
export const CONSUMABLE_ITEM_ID_SET: ReadonlySet<string> = new Set(CONSUMABLE_ITEM_IDS);
export const KEY_ITEM_ID_SET: ReadonlySet<string> = new Set(KEY_ITEM_IDS);
export const ITEM_ID_SET: ReadonlySet<string> = new Set(ITEM_IDS);
export const COLLECTIBLE_ID_SET: ReadonlySet<string> = new Set(COLLECTIBLE_IDS);
export const ENEMY_ID_SET: ReadonlySet<string> = new Set(ENEMY_IDS);
export const ENDING_ID_SET: ReadonlySet<string> = new Set(ENDING_IDS);
export const JOKE_ID_SET: ReadonlySet<string> = new Set(JOKE_IDS);
export const DIRECTION_SET: ReadonlySet<string> = new Set(DIRECTIONS);
export const SPARE_COLOR_SET: ReadonlySet<string> = new Set(SPARE_COLORS);
export const TOUCH_CONTROLS_MODE_SET: ReadonlySet<string> = new Set(TOUCH_CONTROLS_MODES);
export const TEXT_SPEED_SET: ReadonlySet<string> = new Set(TEXT_SPEEDS);

export function isRoomId(value: unknown): value is RoomId {
  return typeof value === 'string' && ROOM_ID_SET.has(value);
}

export function isTapeId(value: unknown): value is TapeId {
  return typeof value === 'string' && TAPE_ID_SET.has(value);
}

export function isShadeWord(value: unknown): value is ShadeWord {
  return typeof value === 'string' && SHADE_WORD_SET.has(value);
}

export function isWeaponId(value: unknown): value is WeaponId {
  return typeof value === 'string' && WEAPON_ID_SET.has(value);
}

export function isArmorId(value: unknown): value is ArmorId {
  return typeof value === 'string' && ARMOR_ID_SET.has(value);
}

export function isKeyItemId(value: unknown): value is KeyItemId {
  return typeof value === 'string' && KEY_ITEM_ID_SET.has(value);
}

export function isItemId(value: unknown): value is ItemId {
  return typeof value === 'string' && ITEM_ID_SET.has(value);
}

export function isCollectibleId(value: unknown): value is CollectibleId {
  return typeof value === 'string' && COLLECTIBLE_ID_SET.has(value);
}

export function isEnemyId(value: unknown): value is EnemyId {
  return typeof value === 'string' && ENEMY_ID_SET.has(value);
}

export function isEndingId(value: unknown): value is EndingId {
  return typeof value === 'string' && ENDING_ID_SET.has(value);
}

export function isJokeId(value: unknown): value is JokeId {
  return typeof value === 'string' && JOKE_ID_SET.has(value);
}

export function isDirection(value: unknown): value is Direction {
  return typeof value === 'string' && DIRECTION_SET.has(value);
}

export function isSpareColor(value: unknown): value is SpareColor {
  return typeof value === 'string' && SPARE_COLOR_SET.has(value);
}

export function isTouchControlsMode(value: unknown): value is TouchControlsMode {
  return typeof value === 'string' && TOUCH_CONTROLS_MODE_SET.has(value);
}

export function isTextSpeed(value: unknown): value is TextSpeed {
  return typeof value === 'string' && TEXT_SPEED_SET.has(value);
}
