import type { BattleMenuButton } from '../types/combat.js';
import type { Rect, SoulMode, Vec2 } from '../types/game.js';

export const BATTLE_LOGICAL_CENTER: Readonly<Vec2> = { x: 320, y: 315 };

export const MENU_BOX_RECT: Readonly<Rect> = { x: 32, y: 245, w: 576, h: 140 };

export const STATUS_STRIP_RECT: Readonly<Rect> = { x: 32, y: 396, w: 576, h: 28 };

export const SPEECH_BUBBLE_RECT: Readonly<Rect> = { x: 396, y: 68, w: 204, h: 96 };

export const ENEMY_STAGE_CENTER: Readonly<Vec2> = { x: 320, y: 140 };

export const BATTLE_MENU_BUTTONS: readonly BattleMenuButton[] = ['FIGHT', 'ACT', 'ITEM', 'MERCY'];

export const BUTTON_RECTS: Readonly<Record<BattleMenuButton, Readonly<Rect>>> = {
  FIGHT: { x: 40, y: 430, w: 112, h: 40 },
  ACT: { x: 189, y: 430, w: 112, h: 40 },
  ITEM: { x: 338, y: 430, w: 112, h: 40 },
  MERCY: { x: 487, y: 430, w: 112, h: 40 },
};

export const SUBMENU_OPTION_RECTS: readonly Readonly<Rect>[] = [
  { x: 64, y: 262, w: 244, h: 26 },
  { x: 332, y: 262, w: 244, h: 26 },
  { x: 64, y: 294, w: 244, h: 26 },
  { x: 332, y: 294, w: 244, h: 26 },
  { x: 64, y: 326, w: 244, h: 26 },
  { x: 332, y: 326, w: 244, h: 26 },
  { x: 64, y: 358, w: 244, h: 26 },
  { x: 332, y: 358, w: 244, h: 26 },
];

export const WAVE_BOARD_RECTS: Readonly<Record<SoulMode, Readonly<Rect>>> = {
  RED: { x: 230, y: 245, w: 180, h: 140 },
  BLUE_CYAN: { x: 150, y: 250, w: 340, h: 130 },
  GREEN: { x: 245, y: 240, w: 150, h: 150 },
  PURPLE: { x: 190, y: 250, w: 260, h: 130 },
  YELLOW: { x: 210, y: 240, w: 220, h: 150 },
};

export const DEFAULT_PURPLE_TRACK_YS: readonly number[] = [280, 315, 350];

export const INTRO_TWEEN_MS = 300;
export const BOARD_MORPH_MS = 250;
export const PHASE_INPUT_LOCK_MS = 100;
export const ACTION_RESOLVE_MS = 350;
export const SPEECH_BUBBLE_AUTO_MS = 2200;

export const SOUL_VISUAL_SIZE = 16;
export const SOUL_HALF_VISUAL = SOUL_VISUAL_SIZE / 2;
export const SOUL_HURTBOX_SIZE = 10;
export const SOUL_HALF_HURT = SOUL_HURTBOX_SIZE / 2;
export const SOUL_GRAZE_SIZE = 20;
export const SOUL_HALF_GRAZE = SOUL_GRAZE_SIZE / 2;

export const SOUL_SPEED_NORMAL = 120;
export const SOUL_SPEED_FOCUSED = 60;
export const SOUL_BLUE_SPEED_NORMAL = 140;
export const SOUL_BLUE_SPEED_FOCUSED = 70;
export const BLUE_JUMP_VY = -260;
export const BLUE_GRAVITY = 720;
export const BLUE_JUMP_CUT_MULT = 0.45;
export const YELLOW_SHOT_SPEED = -420;
export const YELLOW_SHOT_COOLDOWN_TICKS = 10;
export const GREEN_SHIELD_PARRY_RADIUS = 24;

export const GRAZE_STYLE_REWARD = 5;
export const GRAZE_COOLDOWN_TICKS = 16;
export const YELLOW_TARGET_STYLE_REWARD = 10;

export const BASE_INV_TICKS = 60;
export const KARMA_MAX_STACKS = 6;
export const KARMA_TICK_INTERVAL_DEFAULT = 24;
export const KARMA_TICK_INTERVAL_RESIST = 38;

export const FIGHT_BAR_CENTER_X = 320;
export const FIGHT_BAR_HALF_WIDTH = 274;
export const FIGHT_BAR_SPEED_PX_PER_SEC = 380;
export const FIGHT_CRIT_TOLERANCE_PX = 12;
export const FIGHT_SINGLE_CRIT_MULT = 2.2;
export const FIGHT_MULTI_ALL_CRIT_MULT = 1.8;
export const FIGHT_RETICLE_STAGGER_PX = 64;
export const FIGHT_BAR_MISS_SENTINEL_X = -100;

export const GOLD_HIGHLIGHT_HEX = '#FFBE76';
export const MERCY_SPARE_THRESHOLD = 100;
export const NEON_FIZZ_SPEED_MULT = 1.2;
export const TRUE_FRESH_PHASE_FLOORS: readonly number[] = [135, 90, 45, 0];

export function pointInRect(x: number, y: number, rect: Readonly<Rect>): boolean {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function getPlayerBaseAt(lv: number): number {
  const safeLv = Number.isFinite(lv) ? Math.max(1, Math.trunc(lv)) : 1;
  return 10 + (safeLv - 1) * 2;
}

export function getPlayerBaseDf(lv: number): number {
  const safeLv = Number.isFinite(lv) ? Math.max(1, Math.trunc(lv)) : 1;
  return 10 + (safeLv >= 3 ? safeLv - 2 : 0);
}
