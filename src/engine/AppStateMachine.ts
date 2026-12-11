import type { AppMode, EnemyId, TransitionContext, TransitionResult } from '../types/game.js';
import { BATTLE_TRANSITION_MS } from './constants.js';

export { BATTLE_TRANSITION_MS };

export interface TransitionCheck {
  allowed: boolean;
  reason?: string | undefined;
}

export interface BattleTransitionTick {
  autoTransitionedToBattle: boolean;
  flashPhase: 0 | 1 | 2 | 3;
  progress: number;
}

const ALLOWED_TARGETS: Readonly<Record<AppMode, readonly AppMode[]>> = {
  BOOT: ['TITLE_SCREEN'],
  TITLE_SCREEN: ['HOST_INTRO', 'OVERWORLD', 'LORE_AND_MIXTAPE_ARCHIVE', 'SETTINGS_OVERLAY'],
  HOST_INTRO: ['OVERWORLD', 'TITLE_SCREEN'],
  OVERWORLD: [
    'DIALOGUE',
    'DAD_PORCH_HANGOUT',
    'CAMP_MENU',
    'ENDING_SEQUENCE',
    'TITLE_SCREEN',
    'SETTINGS_OVERLAY',
    'LORE_AND_MIXTAPE_ARCHIVE',
    'BATTLE_TRANSITION',
  ],
  DIALOGUE: ['OVERWORLD', 'DAD_PORCH_HANGOUT', 'BATTLE_TRANSITION', 'ENDING_SEQUENCE'],
  DAD_PORCH_HANGOUT: ['OVERWORLD', 'DIALOGUE', 'ENDING_SEQUENCE'],
  CAMP_MENU: ['OVERWORLD', 'TITLE_SCREEN', 'SETTINGS_OVERLAY', 'LORE_AND_MIXTAPE_ARCHIVE'],
  LORE_AND_MIXTAPE_ARCHIVE: ['TITLE_SCREEN', 'CAMP_MENU', 'OVERWORLD'],
  SETTINGS_OVERLAY: ['TITLE_SCREEN', 'CAMP_MENU', 'OVERWORLD'],
  BATTLE_TRANSITION: ['BATTLE'],
  BATTLE: ['OVERWORLD', 'GAME_OVER', 'ENDING_SEQUENCE'],
  GAME_OVER: ['OVERWORLD', 'TITLE_SCREEN'],
  ENDING_SEQUENCE: ['TITLE_SCREEN'],
};

export class AppStateMachine {
  private mode: AppMode;
  private returnMode: AppMode | null = null;
  private pendingEnemyId: EnemyId | null = null;
  private transitionTimerMs = 0;

  constructor(initialMode: AppMode = 'BOOT') {
    this.mode = initialMode;
  }

  public getMode(): AppMode {
    return this.mode;
  }

  public getReturnMode(): AppMode | null {
    return this.returnMode;
  }

  public getPendingEnemyId(): EnemyId | null {
    return this.pendingEnemyId;
  }

  public getBattleTransitionElapsedMs(): number {
    return this.transitionTimerMs;
  }

  public isOverworldSimulationActive(): boolean {
    return this.mode === 'OVERWORLD';
  }

  public isOverworldFrozen(): boolean {
    return this.mode !== 'OVERWORLD';
  }

  public canTransition(target: AppMode, context?: TransitionContext): TransitionCheck {
    if (target === this.mode) {
      return { allowed: false, reason: 'ALREADY_IN_MODE' };
    }

    const allowedList = ALLOWED_TARGETS[this.mode];
    if (!allowedList.includes(target)) {
      return { allowed: false, reason: `INVALID_TRANSITION:${this.mode}->${target}` };
    }

    if (this.mode === 'TITLE_SCREEN' && target === 'OVERWORLD' && context?.saveExists !== true) {
      return { allowed: false, reason: 'NO_SAVE_EXISTS' };
    }

    if (
      this.mode === 'DIALOGUE' &&
      (target === 'OVERWORLD' || target === 'DAD_PORCH_HANGOUT') &&
      this.returnMode !== null &&
      (this.returnMode === 'OVERWORLD' || this.returnMode === 'DAD_PORCH_HANGOUT') &&
      target !== this.returnMode
    ) {
      return {
        allowed: false,
        reason: `DIALOGUE_MUST_RETURN_TO_${this.returnMode}`,
      };
    }

    if (
      (this.mode === 'LORE_AND_MIXTAPE_ARCHIVE' || this.mode === 'SETTINGS_OVERLAY') &&
      target !== (this.returnMode ?? 'TITLE_SCREEN')
    ) {
      return {
        allowed: false,
        reason: `OVERLAY_MUST_RETURN_TO_${this.returnMode ?? 'TITLE_SCREEN'}`,
      };
    }

    if (
      this.mode === 'BATTLE_TRANSITION' &&
      target === 'BATTLE' &&
      this.transitionTimerMs < BATTLE_TRANSITION_MS
    ) {
      return { allowed: false, reason: 'BATTLE_TRANSITION_INCOMPLETE' };
    }

    if (this.mode === 'GAME_OVER' && target === 'OVERWORLD' && context?.saveExists === false) {
      return { allowed: false, reason: 'NO_SAVE_EXISTS' };
    }

    return { allowed: true };
  }

  public transition(target: AppMode, context?: TransitionContext): TransitionResult {
    const from = this.mode;
    const check = this.canTransition(target, context);
    if (!check.allowed) {
      return { ok: false, from, to: from, reason: check.reason };
    }

    if (
      (from === 'TITLE_SCREEN' || from === 'OVERWORLD' || from === 'CAMP_MENU') &&
      (target === 'SETTINGS_OVERLAY' || target === 'LORE_AND_MIXTAPE_ARCHIVE')
    ) {
      this.returnMode = from;
    } else if ((from === 'OVERWORLD' || from === 'DAD_PORCH_HANGOUT') && target === 'DIALOGUE') {
      this.returnMode = from;
    } else if (
      target === 'OVERWORLD' ||
      target === 'TITLE_SCREEN' ||
      target === 'DAD_PORCH_HANGOUT' ||
      target === 'ENDING_SEQUENCE' ||
      target === 'GAME_OVER'
    ) {
      this.returnMode = null;
    }

    if (target === 'BATTLE_TRANSITION') {
      this.transitionTimerMs = 0;
      this.pendingEnemyId = context?.enemyId ?? null;
    } else if (
      from === 'BATTLE' &&
      (target === 'OVERWORLD' || target === 'GAME_OVER' || target === 'ENDING_SEQUENCE')
    ) {
      this.pendingEnemyId = null;
      this.transitionTimerMs = 0;
    } else if (target === 'TITLE_SCREEN') {
      this.pendingEnemyId = null;
      this.transitionTimerMs = 0;
    }

    this.mode = target;
    return { ok: true, from, to: target };
  }

  public startBattleTransition(enemyId: EnemyId): TransitionResult {
    return this.transition('BATTLE_TRANSITION', { enemyId });
  }

  public closeOverlay(): TransitionResult {
    if (this.mode !== 'SETTINGS_OVERLAY' && this.mode !== 'LORE_AND_MIXTAPE_ARCHIVE') {
      return {
        ok: false,
        from: this.mode,
        to: this.mode,
        reason: 'NOT_AN_OVERLAY',
      };
    }
    const target = this.returnMode ?? 'TITLE_SCREEN';
    return this.transition(target);
  }

  public tick(dtSec: number): BattleTransitionTick {
    if (this.mode !== 'BATTLE_TRANSITION') {
      return { autoTransitionedToBattle: false, flashPhase: 0, progress: 0 };
    }

    const safeDtSec = Number.isFinite(dtSec) && dtSec > 0 ? dtSec : 0;
    this.transitionTimerMs += safeDtSec * 1000;
    const progress = Math.min(1, this.transitionTimerMs / BATTLE_TRANSITION_MS);

    let flashPhase: 1 | 2 | 3 = 1;
    if (this.transitionTimerMs >= 320) {
      flashPhase = 3;
    } else if (this.transitionTimerMs >= 160) {
      flashPhase = 2;
    }

    if (this.transitionTimerMs >= BATTLE_TRANSITION_MS) {
      const res = this.transition('BATTLE');
      return {
        autoTransitionedToBattle: res.ok,
        flashPhase: 3,
        progress: 1,
      };
    }

    return {
      autoTransitionedToBattle: false,
      flashPhase,
      progress,
    };
  }
}
