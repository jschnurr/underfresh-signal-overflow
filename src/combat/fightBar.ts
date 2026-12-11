import { getWeaponById } from '../lore/index.js';
import type { FightBarState } from '../types/combat.js';
import type { ISeededRNG, InputSnapshot, SaveData, SfxId } from '../types/game.js';
import {
  FIGHT_BAR_CENTER_X,
  FIGHT_BAR_HALF_WIDTH,
  FIGHT_BAR_MISS_SENTINEL_X,
  FIGHT_BAR_SPEED_PX_PER_SEC,
  FIGHT_CRIT_TOLERANCE_PX,
  FIGHT_MULTI_ALL_CRIT_MULT,
  FIGHT_RETICLE_STAGGER_PX,
  FIGHT_SINGLE_CRIT_MULT,
  getPlayerBaseAt,
} from './constants.js';
import { clampDeltaSec } from './soulPhysics.js';

export interface FightBarRuntime {
  state: FightBarState;
  barScores: number[];
  barCrits: boolean[];
  baseAt: number;
  weaponAt: number;
  enemyDf: number;
}

export interface FightBarStepResult {
  readonly resolved: boolean;
  readonly totalDamage: number;
  readonly isCrit: boolean;
  readonly missed: boolean;
  readonly sfxEvents: SfxId[];
}

export function createFightBarRuntime(save: SaveData, enemyDf: number): FightBarRuntime {
  const weapon = getWeaponById(save.weaponId);
  const barCount = weapon.weaponBars;
  return {
    state: {
      active: true,
      barCount,
      cursorX: FIGHT_BAR_CENTER_X - FIGHT_BAR_HALF_WIDTH,
      speedPxPerSec: FIGHT_BAR_SPEED_PX_PER_SEC,
      centerX: FIGHT_BAR_CENTER_X,
      halfWidth: FIGHT_BAR_HALF_WIDTH,
      hits: [],
      missed: false,
      resolved: false,
      totalDamage: 0,
      isCrit: false,
    },
    barScores: [],
    barCrits: [],
    baseAt: getPlayerBaseAt(save.lv),
    weaponAt: weapon.atBonus,
    enemyDf: Math.max(0, enemyDf),
  };
}

export function getActiveReticleX(state: Readonly<FightBarState>): number {
  return state.cursorX - state.hits.length * FIGHT_RETICLE_STAGGER_PX;
}

export function computeSingleBarScore(
  distancePx: number,
  halfWidth: number,
): {
  readonly isCrit: boolean;
  readonly multiplier: number;
} {
  const d = Math.max(0, distancePx);
  if (d <= FIGHT_CRIT_TOLERANCE_PX) {
    return { isCrit: true, multiplier: FIGHT_SINGLE_CRIT_MULT };
  }
  const factor = Math.max(0.15, (1 - d / Math.max(1, halfWidth)) * 2);
  return { isCrit: false, multiplier: factor };
}

export function computeMultiBarPoints(
  distancePx: number,
  halfWidth: number,
): {
  readonly isCrit: boolean;
  readonly points: number;
} {
  const d = Math.max(0, distancePx);
  if (d <= FIGHT_CRIT_TOLERANCE_PX) {
    return { isCrit: true, points: 110 };
  }
  const linear = Math.round(100 * (1 - d / Math.max(1, halfWidth)));
  return { isCrit: false, points: Math.max(10, linear) };
}

function finalizeFightBar(runtime: FightBarRuntime, rng: ISeededRNG): FightBarStepResult {
  const { state, barScores, barCrits, baseAt, weaponAt, enemyDf } = runtime;
  state.active = false;
  state.resolved = true;

  const anyPositiveHit = barScores.some((v) => v > 0);
  if (!anyPositiveHit) {
    state.missed = true;
    state.totalDamage = 0;
    state.isCrit = false;
    return {
      resolved: true,
      totalDamage: 0,
      isCrit: false,
      missed: true,
      sfxEvents: ['SFX_MISS'],
    };
  }

  state.missed = false;
  const statDiff = baseAt + weaponAt - enemyDf;
  const variance = rng.rangeFloat(0, 2);

  if (state.barCount === 1) {
    const firstBarRatio = barScores[0] ?? 0;
    const isCrit = barCrits[0] === true;
    const damage = Math.max(1, Math.round((statDiff + variance) * firstBarRatio));
    state.totalDamage = damage;
    state.isCrit = isCrit;
    return {
      resolved: true,
      totalDamage: damage,
      isCrit,
      missed: false,
      sfxEvents: [isCrit ? 'SFX_CRIT' : 'SFX_SLASH'],
    };
  }

  const allCrit = barCrits.length === state.barCount && barCrits.every(Boolean);
  let totalPts = barScores.reduce((sum, val) => sum + val, 0);
  if (allCrit) {
    totalPts *= FIGHT_MULTI_ALL_CRIT_MULT;
  }
  const damage = Math.max(1, Math.round(statDiff * (totalPts / (45 * state.barCount)) + variance));
  state.totalDamage = damage;
  state.isCrit = allCrit;
  return {
    resolved: true,
    totalDamage: damage,
    isCrit: allCrit,
    missed: false,
    sfxEvents: [allCrit ? 'SFX_CRIT' : 'SFX_SLASH'],
  };
}

export function stepFightBar(
  runtime: FightBarRuntime,
  dtSec: number,
  input: InputSnapshot,
  rng: ISeededRNG,
  pointerStrike = false,
): FightBarStepResult {
  const { state } = runtime;
  if (state.resolved || !state.active) {
    return {
      resolved: state.resolved,
      totalDamage: state.totalDamage,
      isCrit: state.isCrit,
      missed: state.missed,
      sfxEvents: [],
    };
  }

  const dt = clampDeltaSec(dtSec);
  if (dt > 0) {
    state.cursorX += state.speedPxPerSec * dt;
  }

  const minLeftX = state.centerX - state.halfWidth;
  const maxRightX = state.centerX + state.halfWidth;
  const pressed = !input.phaseLocked && (input.consumeJustPressed('CONFIRM') || pointerStrike);

  // Expire bars that swept past the right edge before evaluating strike input
  while (state.hits.length < state.barCount && getActiveReticleX(state) > maxRightX) {
    state.hits.push(FIGHT_BAR_MISS_SENTINEL_X);
    runtime.barScores.push(0);
    runtime.barCrits.push(false);
  }

  if (state.hits.length >= state.barCount) {
    return finalizeFightBar(runtime, rng);
  }

  if (pressed && state.hits.length < state.barCount) {
    const activeX = getActiveReticleX(state);
    if (activeX >= minLeftX) {
      const dist = Math.abs(activeX - state.centerX);

      state.hits.push(activeX);
      if (state.barCount === 1) {
        const scored = computeSingleBarScore(dist, state.halfWidth);
        runtime.barScores.push(scored.multiplier);
        runtime.barCrits.push(scored.isCrit);
      } else {
        const scored = computeMultiBarPoints(dist, state.halfWidth);
        runtime.barScores.push(scored.points);
        runtime.barCrits.push(scored.isCrit);
      }

      if (state.hits.length >= state.barCount) {
        return finalizeFightBar(runtime, rng);
      }
    }
  }

  return {
    resolved: false,
    totalDamage: 0,
    isCrit: false,
    missed: false,
    sfxEvents: [],
  };
}
