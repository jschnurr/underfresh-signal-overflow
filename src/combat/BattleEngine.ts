import { MIXTAPES, evaluateEnding, getAnyItemById } from '../lore/index.js';
import type {
  BattleMenuButton,
  BattleOutcome,
  BattleRenderSnapshot,
  BattleUpdateResult,
  FightBarState,
  IBattleEngine,
} from '../types/combat.js';
import type {
  EnemyId,
  ISeededRNG,
  InputSnapshot,
  Rect,
  SaveData,
  SfxId,
  ShadeWord,
  SpeakerId,
  Vec2,
} from '../types/game.js';
import type { EndingClimaxOutcome, EndingDefinition } from '../types/lore.js';
import {
  type BulletSimulationState,
  createBulletSimulationState,
  stepBullets,
  toPublicBulletEntity,
} from './bullets.js';
import {
  ACTION_RESOLVE_MS,
  BATTLE_LOGICAL_CENTER,
  BATTLE_MENU_BUTTONS,
  BOARD_MORPH_MS,
  BUTTON_RECTS,
  DEFAULT_PURPLE_TRACK_YS,
  INTRO_TWEEN_MS,
  MENU_BOX_RECT,
  MERCY_SPARE_THRESHOLD,
  NEON_FIZZ_SPEED_MULT,
  PHASE_INPUT_LOCK_MS,
  SPEECH_BUBBLE_AUTO_MS,
  SUBMENU_OPTION_RECTS,
  pointInRect,
} from './constants.js';
import {
  ENCOUNTERS,
  type GeneratedWave,
  applyEnemyDamage,
  generateEncounterWave,
  getAvailableActOptions,
  resolveActAction,
} from './encounters.js';
import { type FightBarRuntime, createFightBarRuntime, stepFightBar } from './fightBar.js';
import { useCombatItem } from './inventory.js';
import {
  type BluePlatform,
  type PlayerShot,
  type SoulPhysicsState,
  clampDeltaSec,
  clampSoulToBoard,
  createSoulPhysicsState,
  stepSoulPhysics,
} from './soulPhysics.js';

export interface SubmenuOptionView {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly disabled: boolean;
  readonly highlightGold: boolean;
}

export interface ExtendedBattleSnapshot extends BattleRenderSnapshot {
  readonly activeMenuButton: BattleMenuButton;
  readonly turnIndex: number;
  readonly bossPhase: number;
  readonly phaseInputLockMs: number;
  readonly bluePlatforms: readonly BluePlatform[];
  readonly playerShots: readonly PlayerShot[];
  readonly neonFizzActive: boolean;
  readonly defenseBoostAmount: number;
  readonly defenseBoostTurns: number;
  readonly boomboxCharged: boolean;
  readonly porchRemembered: boolean;
  readonly uncensorOverride: boolean;
  readonly climaxOutcome: EndingClimaxOutcome | null;
  readonly outcome: BattleOutcome | undefined;
  readonly speechSpeaker: SpeakerId;
}

function lerpRect(start: Readonly<Rect>, target: Readonly<Rect>, t: number): Rect {
  return {
    x: start.x + (target.x - start.x) * t,
    y: start.y + (target.y - start.y) * t,
    w: start.w + (target.w - start.w) * t,
    h: start.h + (target.h - start.h) * t,
  };
}

export function cubicEaseOut(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

export class BattleEngine implements IBattleEngine {
  private phase: BattleRenderSnapshot['phase'] = 'INTRO_TWEEN';
  private phaseElapsedMs = 0;
  private phaseInputLockMs = 0;

  private enemyId: EnemyId = 'ENEMY_SKATER_MOLDSMAL';
  private enemyHp = ENCOUNTERS.ENEMY_SKATER_MOLDSMAL.maxHp;
  private enemyMaxHp = ENCOUNTERS.ENEMY_SKATER_MOLDSMAL.maxHp;
  private enemyMercy = 0;
  private canSpare = false;
  private enemyShakeTicks = 0;
  private enemyShakeOffset: Vec2 = { x: 0, y: 0 };
  private enemySpeechBubble: string | null = null;
  private enemySpeechSpeaker: SpeakerId = 'NARRATOR';

  private boardRect: Rect = { ...MENU_BOX_RECT };
  private morphStartRect: Rect = { ...MENU_BOX_RECT };
  private morphTargetRect: Rect = { ...MENU_BOX_RECT };
  private morphElapsedMs = 0;

  private soulPhysics: SoulPhysicsState = createSoulPhysicsState('RED', MENU_BOX_RECT);
  private bulletSim: BulletSimulationState = createBulletSimulationState();
  private fightBarRuntime: FightBarRuntime | null = null;

  private menuCursor = 0;
  private submenuCursor = 0;
  private menuText = ENCOUNTERS.ENEMY_SKATER_MOLDSMAL.introLine;

  private pendingSubmenuCommit = false;
  private pendingDialogueLines: string[] = [];
  private pendingSfx: SfxId[] = [];
  private pendingShadeEvent: ShadeWord | undefined = undefined;

  private turnIndex = 0;
  private fleeAttempts = 0;
  private bossPhase = 0;
  private waveDurationMs = 2800;
  private waveElapsedMs = 0;
  private nextWavePrepared: GeneratedWave | null = null;

  private neonFizzActive = false;
  private defenseBoostAmount = 0;
  private defenseBoostTurns = 0;
  private enemyDefenseDropped = false;
  private haphephobiaCooldownTurns = 0;
  private errorStunnedNextWave = false;
  private boomboxCharged = false;
  private porchRemembered = false;
  private uncensorOverride = false;
  private climaxOutcome: EndingClimaxOutcome | null = null;
  private outcome: BattleOutcome | undefined = undefined;

  private lastSave: SaveData | null = null;
  private hasCustomTurnBubble = false;

  public startEncounter(enemyId: EnemyId, save: SaveData): void {
    const enemy = ENCOUNTERS[enemyId];
    this.enemyId = enemyId;
    this.enemyHp = enemy.maxHp;
    this.enemyMaxHp = enemy.maxHp;
    this.enemyMercy = 0;
    this.canSpare = false;
    this.enemyShakeTicks = 0;
    this.enemyShakeOffset = { x: 0, y: 0 };
    this.enemySpeechBubble = null;
    this.enemySpeechSpeaker =
      enemyId === 'ENEMY_ERROR_SANS'
        ? 'ERROR'
        : enemyId === 'ENEMY_DJ_BLOOK'
          ? 'DJ_BLOOK'
          : enemyId === 'ENEMY_HYPER_FURBY'
            ? 'FURBY'
            : enemyId === 'ENEMY_TRUE_FRESH'
              ? 'TRUE_FRESH'
              : 'NARRATOR';

    this.phase = 'INTRO_TWEEN';
    this.phaseElapsedMs = 0;
    this.phaseInputLockMs = 0;

    this.boardRect = { ...MENU_BOX_RECT };
    this.morphStartRect = { ...MENU_BOX_RECT };
    this.morphTargetRect = { ...MENU_BOX_RECT };
    this.morphElapsedMs = 0;

    const initialMode = enemy.soulModes[0] ?? 'RED';
    this.soulPhysics = createSoulPhysicsState(initialMode, MENU_BOX_RECT);
    this.soulPhysics.pos = { ...BATTLE_LOGICAL_CENTER };
    this.bulletSim = createBulletSimulationState();
    this.fightBarRuntime = null;

    this.menuCursor = 0;
    this.submenuCursor = 0;
    this.menuText = enemy.introLine;

    this.pendingSubmenuCommit = false;
    this.pendingDialogueLines = [];
    this.pendingSfx = [];
    this.pendingShadeEvent = undefined;

    this.turnIndex = 0;
    this.fleeAttempts = 0;
    this.bossPhase = 0;
    this.waveDurationMs = 2800;
    this.waveElapsedMs = 0;
    this.nextWavePrepared = null;

    this.neonFizzActive = false;
    this.defenseBoostAmount = 0;
    this.defenseBoostTurns = 0;
    this.enemyDefenseDropped = false;
    this.haphephobiaCooldownTurns = 0;
    this.errorStunnedNextWave = false;
    this.boomboxCharged = save.flags.boomboxRecharged === true;
    this.porchRemembered = false;
    this.uncensorOverride = false;
    this.climaxOutcome = null;
    this.outcome = undefined;
    this.lastSave = save;
    this.hasCustomTurnBubble = false;

    if (enemyId === 'ENEMY_ERROR_SANS' && save.activeTapeId === 'TAPE_05_PORCH_LIGHT') {
      const porchReaction =
        MIXTAPES.TAPE_05_PORCH_LIGHT.npcReactions.ERROR ??
        'WHAT IS THAT DISGUSTINGLY COZY SIGNAL?! DELETE IT—WHY WON’T IT DELETE?!';
      this.menuText = `ERROR: ${porchReaction}`;
      this.pendingDialogueLines.push(this.menuText);
      this.pendingSfx.push('SFX_ERROR_GLITCH');
    }
  }

  public selectMenuButton(button: BattleMenuButton): void {
    if (this.phaseInputLockMs > 0 || this.phase !== 'MENU_ROOT') {
      return;
    }

    const idx = BATTLE_MENU_BUTTONS.indexOf(button);
    this.menuCursor = idx >= 0 ? idx : 0;

    if (button === 'ITEM' && (this.lastSave === null || this.lastSave.inventory.length === 0)) {
      this.menuText = '* (Your SWAG fanny pack is empty, brah!)';
      this.pendingSfx.push('SFX_MENU_CANCEL');
      return;
    }

    this.submenuCursor = 0;
    this.pendingSubmenuCommit = false;
    this.pendingSfx.push('SFX_MENU_CONFIRM');
    this.phase = this.buttonToSubmenuPhase(button);
    this.phaseElapsedMs = 0;
  }

  public selectSubmenuIndex(index: number): void {
    if (this.phaseInputLockMs > 0) {
      return;
    }
    if (
      this.phase !== 'SUBMENU_TARGET' &&
      this.phase !== 'SUBMENU_ACT' &&
      this.phase !== 'SUBMENU_ITEM' &&
      this.phase !== 'SUBMENU_MERCY'
    ) {
      return;
    }

    if (!Number.isInteger(index) || index < 0) {
      return;
    }
    const options = this.getSubmenuOptions(this.lastSave);
    if (options.length === 0) {
      return;
    }
    const clamped = Math.min(options.length - 1, index);
    this.submenuCursor = clamped;
    this.pendingSubmenuCommit = true;
  }

  public getSubmenuOptions(save: SaveData | null = this.lastSave): SubmenuOptionView[] {
    const enemy = ENCOUNTERS[this.enemyId];
    if (this.phase === 'SUBMENU_TARGET') {
      return [
        {
          id: this.enemyId,
          label: enemy.name,
          description: `HP ${this.enemyHp}/${this.enemyMaxHp}`,
          disabled: false,
          highlightGold: this.canSpare,
        },
      ];
    }

    if (this.phase === 'SUBMENU_ACT') {
      const options =
        save !== null
          ? getAvailableActOptions(this.enemyId, save)
          : enemy.actOptions.filter((o) => !o.requiresPolaroid);
      return options.map((opt) => ({
        id: opt.id,
        label: opt.label,
        description: opt.description,
        disabled: false,
        highlightGold: opt.highlightGold === true,
      }));
    }

    if (this.phase === 'SUBMENU_ITEM') {
      if (save === null) {
        return [];
      }
      return save.inventory.map((itemId) => {
        const def = getAnyItemById(itemId);
        return {
          id: itemId,
          label: def.name,
          description: def.description,
          disabled: false,
          highlightGold: itemId === 'KEY_DADS_POLAROID',
        };
      });
    }

    if (this.phase === 'SUBMENU_MERCY') {
      return [
        {
          id: 'MERCY_SPARE',
          label: 'Spare',
          description: this.canSpare
            ? 'Mercy ready! Wrap up this battle cleanly.'
            : 'Enemy vibes are not ready to Spare yet.',
          disabled: false,
          highlightGold: this.canSpare,
        },
        {
          id: 'MERCY_FLEE',
          label: 'Flee',
          description: enemy.canFlee
            ? 'Skate out of the encounter!'
            : 'Cannot flee this confrontation.',
          disabled: !enemy.canFlee,
          highlightGold: false,
        },
      ];
    }

    return [];
  }

  public update(
    dtSec: number,
    input: InputSnapshot,
    save: SaveData,
    rng: ISeededRNG,
  ): BattleUpdateResult {
    this.lastSave = save;
    const dt = clampDeltaSec(dtSec);

    const sfxEvents: SfxId[] = [...this.pendingSfx];
    this.pendingSfx = [];
    const dialogueLines: string[] = [...this.pendingDialogueLines];
    this.pendingDialogueLines = [];
    let shadeEvent = this.pendingShadeEvent;
    this.pendingShadeEvent = undefined;

    if (dt === 0) {
      return this.buildUpdateResult(save, sfxEvents, dialogueLines, shadeEvent);
    }

    const dtMs = dt * 1000;
    this.updateEnemyShake();

    const inputLocked = this.phaseInputLockMs > 0 || input.phaseLocked;
    this.phaseInputLockMs = Math.max(0, this.phaseInputLockMs - dtMs);
    if (this.phaseInputLockMs <= 1e-6) {
      this.phaseInputLockMs = 0;
    }

    switch (this.phase) {
      case 'INTRO_TWEEN': {
        this.phaseElapsedMs += dtMs;
        if (this.phaseElapsedMs >= INTRO_TWEEN_MS - 1e-6) {
          this.enterMenuRoot();
        }
        break;
      }

      case 'MENU_ROOT': {
        this.phaseElapsedMs += dtMs;
        if (!inputLocked) {
          let handledByPointer = false;
          if (input.pointer.justClicked) {
            for (const btn of BATTLE_MENU_BUTTONS) {
              if (pointInRect(input.pointer.x, input.pointer.y, BUTTON_RECTS[btn])) {
                this.openSubmenuFromUser(btn, save, sfxEvents);
                handledByPointer = true;
                break;
              }
            }
          }

          if (!handledByPointer) {
            if (input.consumeJustPressed('LEFT')) {
              this.menuCursor = (this.menuCursor + 3) % 4;
              sfxEvents.push('SFX_MENU_MOVE');
            } else if (input.consumeJustPressed('RIGHT')) {
              this.menuCursor = (this.menuCursor + 1) % 4;
              sfxEvents.push('SFX_MENU_MOVE');
            } else if (input.consumeJustPressed('CONFIRM')) {
              const btn = BATTLE_MENU_BUTTONS[this.menuCursor] ?? 'FIGHT';
              this.openSubmenuFromUser(btn, save, sfxEvents);
            }
          }
        }
        break;
      }

      case 'SUBMENU_TARGET':
      case 'SUBMENU_ACT':
      case 'SUBMENU_ITEM':
      case 'SUBMENU_MERCY': {
        this.phaseElapsedMs += dtMs;
        const options = this.getSubmenuOptions(save);
        if (options.length === 0) {
          this.enterMenuRoot();
          break;
        }
        this.submenuCursor = Math.max(0, Math.min(options.length - 1, this.submenuCursor));

        if (this.pendingSubmenuCommit) {
          this.pendingSubmenuCommit = false;
          const commitRes = this.commitSubmenuSelection(this.submenuCursor, save, rng);
          sfxEvents.push(...commitRes.sfxEvents);
          dialogueLines.push(...commitRes.dialogueLines);
          if (commitRes.shadeEvent !== undefined) {
            shadeEvent = commitRes.shadeEvent;
          }
          break;
        }

        if (!inputLocked) {
          if (input.consumeJustPressed('CANCEL')) {
            sfxEvents.push('SFX_MENU_CANCEL');
            this.enterMenuRoot();
            break;
          }

          if (input.pointer.justClicked) {
            let clickedIdx = -1;
            for (let i = 0; i < options.length && i < SUBMENU_OPTION_RECTS.length; i += 1) {
              const rect = SUBMENU_OPTION_RECTS[i];
              if (rect !== undefined && pointInRect(input.pointer.x, input.pointer.y, rect)) {
                clickedIdx = i;
                break;
              }
            }
            if (clickedIdx >= 0) {
              this.submenuCursor = clickedIdx;
              const commitRes = this.commitSubmenuSelection(clickedIdx, save, rng);
              sfxEvents.push(...commitRes.sfxEvents);
              dialogueLines.push(...commitRes.dialogueLines);
              if (commitRes.shadeEvent !== undefined) {
                shadeEvent = commitRes.shadeEvent;
              }
              break;
            }
          }

          if (input.consumeJustPressed('DOWN') || input.consumeJustPressed('RIGHT')) {
            this.submenuCursor = (this.submenuCursor + 1) % options.length;
            sfxEvents.push('SFX_MENU_MOVE');
          } else if (input.consumeJustPressed('UP') || input.consumeJustPressed('LEFT')) {
            this.submenuCursor = (this.submenuCursor + options.length - 1) % options.length;
            sfxEvents.push('SFX_MENU_MOVE');
          } else if (input.consumeJustPressed('CONFIRM')) {
            const commitRes = this.commitSubmenuSelection(this.submenuCursor, save, rng);
            sfxEvents.push(...commitRes.sfxEvents);
            dialogueLines.push(...commitRes.dialogueLines);
            if (commitRes.shadeEvent !== undefined) {
              shadeEvent = commitRes.shadeEvent;
            }
          }
        }
        break;
      }

      case 'FIGHT_TIMING_BAR': {
        this.phaseElapsedMs += dtMs;
        this.fightBarRuntime ??= createFightBarRuntime(save, this.getEffectiveEnemyDf());
        const pointerStrike =
          !inputLocked &&
          input.pointer.justClicked &&
          pointInRect(input.pointer.x, input.pointer.y, MENU_BOX_RECT);
        const barRes = stepFightBar(this.fightBarRuntime, dt, input, rng, pointerStrike);
        sfxEvents.push(...barRes.sfxEvents);

        if (barRes.resolved) {
          if (!barRes.missed) {
            const prevHp = this.enemyHp;
            const dmgOutcome = applyEnemyDamage(
              this.enemyId,
              prevHp,
              barRes.totalDamage,
              this.bossPhase,
            );
            const actualDamage = Math.max(0, prevHp - dmgOutcome.nextHp);
            this.enemyHp = dmgOutcome.nextHp;
            this.enemyShakeTicks = 12;

            if (this.enemyId === 'ENEMY_TRUE_FRESH') {
              save.maskCrack += 1;
              if (save.maskCrack >= 2) {
                shadeEvent = '[STATIC]';
              }
            }

            const popupText = dmgOutcome.clampedByPhaseFloor
              ? actualDamage === 0
                ? 'PHASE GUARD'
                : barRes.isCrit
                  ? `CRIT -${actualDamage}`
                  : `-${actualDamage}`
              : barRes.isCrit
                ? `CRIT -${barRes.totalDamage}`
                : `-${barRes.totalDamage}`;

            this.bulletSim.popups.push({
              text: popupText,
              x: 320,
              y: 120,
              color: barRes.isCrit ? '#FFE600' : '#FF3355',
              ticksRemaining: 36,
            });

            this.menuText = dmgOutcome.clampedByPhaseFloor
              ? '* (Static mirror braced! Phase floor prevented burst skip!)'
              : barRes.isCrit
                ? `* (RADICAL CRIT! Dealt ${barRes.totalDamage} damage!)`
                : `* (Bonked for ${barRes.totalDamage} damage!)`;
          } else {
            this.bulletSim.popups.push({
              text: 'MISS',
              x: 320,
              y: 120,
              color: '#A8DADC',
              ticksRemaining: 36,
            });
            this.menuText = '* (MISS! Air-whiffed right past them!)';
          }

          dialogueLines.push(this.menuText);
          this.hasCustomTurnBubble = false;
          this.phase = 'PLAYER_ACTION_RESOLVE';
          this.phaseElapsedMs = 0;
        }
        break;
      }

      case 'PLAYER_ACTION_RESOLVE': {
        this.phaseElapsedMs += dtMs;
        const skipPressed =
          !inputLocked && (input.consumeJustPressed('CONFIRM') || input.pointer.justClicked);
        if (this.phaseElapsedMs >= ACTION_RESOLVE_MS - 1e-6 || skipPressed) {
          const enemy = ENCOUNTERS[this.enemyId];
          if (this.enemyHp <= 0) {
            save.bonkedCount += 1;
            save.exp += enemy.expReward;
            this.applyLvProgression(save);
            if (this.enemyId === 'ENEMY_ERROR_SANS') {
              save.maskCrack += 1;
            }
            this.outcome = this.resolveDefeatOutcome(save);
            this.menuText = enemy.defeatLine;
            dialogueLines.push(enemy.defeatLine);
            sfxEvents.push('SFX_WIPEOUT_BONK');
            this.phase = 'BATTLE_END_DEFEAT_ENEMY';
            this.phaseElapsedMs = 0;
            break;
          }

          const generated = generateEncounterWave({
            enemyId: this.enemyId,
            turnIndex: this.turnIndex,
            bossPhase: this.bossPhase,
            nextBulletId: this.bulletSim.nextBulletId,
            save,
            rng,
            errorStunned: this.errorStunnedNextWave,
          });
          this.bulletSim.nextBulletId = generated.nextBulletId;
          this.nextWavePrepared = generated.wave;
          if (!this.hasCustomTurnBubble) {
            this.enemySpeechSpeaker = generated.wave.speechSpeaker;
            this.enemySpeechBubble = generated.wave.speechBubble;
          }
          sfxEvents.push(...generated.wave.extraSfx);
          if (generated.wave.shadeEvent !== undefined && shadeEvent === undefined) {
            shadeEvent = generated.wave.shadeEvent;
          }
          this.enterEnemySpeechBubble();
        }
        break;
      }

      case 'ENEMY_SPEECH_BUBBLE': {
        this.phaseElapsedMs += dtMs;
        const advancePressed =
          !inputLocked && (input.consumeJustPressed('CONFIRM') || input.pointer.justClicked);
        if (advancePressed || this.phaseElapsedMs >= SPEECH_BUBBLE_AUTO_MS - 1e-6) {
          this.enemySpeechBubble = null;
          this.hasCustomTurnBubble = false;
          const prepared = this.nextWavePrepared ?? this.prepareFallbackWave(save, rng);
          this.nextWavePrepared = prepared;

          this.morphStartRect = { ...this.boardRect };
          this.morphTargetRect = { ...prepared.boardRect };
          this.morphElapsedMs = 0;

          this.soulPhysics = createSoulPhysicsState(prepared.soulMode, prepared.boardRect, {
            purpleTrackYs: prepared.purpleTrackYs,
            platforms: prepared.platforms,
            speedMultiplier: this.neonFizzActive ? NEON_FIZZ_SPEED_MULT : 1,
          });
          this.soulPhysics.pos = clampSoulToBoard(this.soulPhysics.pos, this.boardRect);

          this.phase = 'BOX_RESIZE_IN';
          this.phaseElapsedMs = 0;
        }
        break;
      }

      case 'BOX_RESIZE_IN': {
        this.morphElapsedMs += dtMs;
        const t = Math.min(1, this.morphElapsedMs / BOARD_MORPH_MS);
        const eased = cubicEaseOut(t);
        this.boardRect = lerpRect(this.morphStartRect, this.morphTargetRect, eased);
        this.soulPhysics.pos = clampSoulToBoard(this.soulPhysics.pos, this.boardRect);

        if (this.morphElapsedMs >= BOARD_MORPH_MS - 1e-6) {
          this.boardRect = { ...this.morphTargetRect };
          this.soulPhysics.pos = clampSoulToBoard(this.soulPhysics.pos, this.boardRect);

          const prepared = this.nextWavePrepared ?? this.prepareFallbackWave(save, rng);
          this.bulletSim.bullets = prepared.bullets;
          this.waveDurationMs = prepared.durationMs;
          this.waveElapsedMs = 0;
          this.fightBarRuntime = null;

          this.phase = 'ENEMY_BULLET_WAVE';
          this.phaseElapsedMs = 0;
        }
        break;
      }

      case 'ENEMY_BULLET_WAVE': {
        this.waveElapsedMs += dtMs;
        const soulRes = stepSoulPhysics(this.soulPhysics, dt, input, this.boardRect);
        sfxEvents.push(...soulRes.sfxEvents);

        const enemy = ENCOUNTERS[this.enemyId];
        const bulletRes = stepBullets(this.bulletSim, {
          dtSec: dt,
          boardRect: this.boardRect,
          soulMode: this.soulPhysics.mode,
          soulPos: this.soulPhysics.pos,
          soulVel: this.soulPhysics.vel,
          shieldFacing: this.soulPhysics.shieldFacing,
          playerShots: this.soulPhysics.playerShots,
          enemyAt: enemy.at,
          defenseBoostAmount: this.defenseBoostTurns > 0 ? this.defenseBoostAmount : 0,
          save,
        });
        sfxEvents.push(...bulletRes.sfxEvents);
        if (bulletRes.mercyDelta > 0) {
          this.addMercy(bulletRes.mercyDelta);
        }

        if (bulletRes.playerDefeated || save.hp <= 0) {
          this.bulletSim.bullets = [];
          this.soulPhysics.playerShots = [];
          this.outcome = 'DEFEAT_HP_ZERO';
          sfxEvents.push('SFX_SOUL_SHATTER');
          this.menuText = '* (STAY FRESH! Your SOUL cracked in the static...)';
          this.phase = 'SOUL_SHATTER';
          this.phaseElapsedMs = 0;
          break;
        }

        if (this.waveElapsedMs >= this.waveDurationMs - 1e-6) {
          this.bulletSim.bullets = [];
          this.soulPhysics.playerShots = [];
          this.morphStartRect = { ...this.boardRect };
          this.morphTargetRect = { ...MENU_BOX_RECT };
          this.morphElapsedMs = 0;
          this.phase = 'BOX_RESIZE_OUT';
          this.phaseElapsedMs = 0;
        }
        break;
      }

      case 'BOX_RESIZE_OUT': {
        this.morphElapsedMs += dtMs;
        const t = Math.min(1, this.morphElapsedMs / BOARD_MORPH_MS);
        const eased = cubicEaseOut(t);
        this.boardRect = lerpRect(this.morphStartRect, this.morphTargetRect, eased);
        this.soulPhysics.pos = clampSoulToBoard(this.soulPhysics.pos, this.boardRect);

        if (this.morphElapsedMs >= BOARD_MORPH_MS - 1e-6) {
          this.boardRect = { ...MENU_BOX_RECT };
          this.soulPhysics.pos = clampSoulToBoard(this.soulPhysics.pos, this.boardRect);
          this.turnIndex += 1;
          if (this.enemyId === 'ENEMY_TRUE_FRESH') {
            this.advanceTrueFreshPhase();
          }
          this.neonFizzActive = false;
          if (this.defenseBoostTurns > 0) {
            this.defenseBoostTurns -= 1;
            if (this.defenseBoostTurns === 0) {
              this.defenseBoostAmount = 0;
            }
          }
          if (this.haphephobiaCooldownTurns > 0) {
            this.haphephobiaCooldownTurns -= 1;
          }
          this.errorStunnedNextWave = false;

          const enemy = ENCOUNTERS[this.enemyId];
          this.menuText = this.canSpare
            ? `* (${enemy.name} is sparing-ready! Pick MERCY -> Spare!)`
            : `* (${enemy.name} watches your next move.)`;
          this.enterMenuRoot();
        }
        break;
      }

      case 'BATTLE_END_SPARE':
      case 'BATTLE_END_FLEE':
      case 'BATTLE_END_DEFEAT_ENEMY':
      case 'SOUL_SHATTER': {
        this.phaseElapsedMs += dtMs;
        break;
      }
    }

    return this.buildUpdateResult(save, sfxEvents, dialogueLines, shadeEvent);
  }

  public getRenderSnapshot(): BattleRenderSnapshot {
    const enemy = ENCOUNTERS[this.enemyId];
    return {
      phase: this.phase,
      enemyId: this.enemyId,
      enemyName: enemy.name,
      enemyHp: this.enemyHp,
      enemyMaxHp: this.enemyMaxHp,
      enemyMercy: this.enemyMercy,
      canSpare: this.canSpare,
      enemyShakeOffset: { ...this.enemyShakeOffset },
      enemySpeechBubble: this.enemySpeechBubble,
      boardRect: { ...this.boardRect },
      soulMode: this.soulPhysics.mode,
      soulPos: { ...this.soulPhysics.pos },
      soulVel: { ...this.soulPhysics.vel },
      soulInvTicks: this.bulletSim.soulInvTicks,
      shieldFacing: this.soulPhysics.shieldFacing,
      purpleTrackYs: [...this.soulPhysics.purpleTrackYs],
      bullets: this.bulletSim.bullets.map((b) => toPublicBulletEntity(b)),
      fightBar: this.cloneFightBarState(this.fightBarRuntime?.state ?? null),
      popups: this.bulletSim.popups.map((p) => ({ ...p })),
      menuCursor: this.menuCursor,
      submenuCursor: this.submenuCursor,
      menuText: this.menuText,
      karma: this.bulletSim.karma,
    };
  }

  public getExtendedSnapshot(): ExtendedBattleSnapshot {
    const base = this.getRenderSnapshot();
    const activeMenuButton = BATTLE_MENU_BUTTONS[this.menuCursor] ?? 'FIGHT';
    return {
      ...base,
      activeMenuButton,
      turnIndex: this.turnIndex,
      bossPhase: this.bossPhase,
      phaseInputLockMs: this.phaseInputLockMs,
      bluePlatforms: this.soulPhysics.platforms.map((p) => ({ ...p })),
      playerShots: this.soulPhysics.playerShots.map((s) => ({
        ...s,
        pos: { ...s.pos },
        vel: { ...s.vel },
      })),
      neonFizzActive: this.neonFizzActive,
      defenseBoostAmount: this.defenseBoostAmount,
      defenseBoostTurns: this.defenseBoostTurns,
      boomboxCharged: this.boomboxCharged,
      porchRemembered: this.porchRemembered,
      uncensorOverride: this.uncensorOverride,
      climaxOutcome: this.climaxOutcome,
      outcome: this.outcome,
      speechSpeaker: this.enemySpeechSpeaker,
    };
  }

  public evaluateClimaxEnding(save: SaveData): EndingDefinition {
    const resolvedOutcome: EndingClimaxOutcome =
      this.climaxOutcome ??
      (this.porchRemembered
        ? 'PORCH_REMEMBERED'
        : this.outcome === 'FINAL_RESOLVED' && this.enemyHp <= 0
          ? save.maskCrack >= 4 || save.bonkedCount >= 4
            ? 'TRUE_FRESH_SURGE'
            : 'FIGHT'
          : 'MERCY');

    return evaluateEnding({
      climaxOutcome: resolvedOutcome,
      dadState: save.dadState,
      bonkedCount: save.bonkedCount,
      maskCrack: save.maskCrack,
      visit3Unmasked:
        this.porchRemembered ||
        save.dadState.hasPolaroid ||
        (save.dadState.visits >= 3 &&
          (save.dadState.affection >= 2 || save.dadState.jokesHeard.length >= 3)),
    });
  }

  private buttonToSubmenuPhase(button: BattleMenuButton): BattleRenderSnapshot['phase'] {
    switch (button) {
      case 'FIGHT':
        return 'SUBMENU_TARGET';
      case 'ACT':
        return 'SUBMENU_ACT';
      case 'ITEM':
        return 'SUBMENU_ITEM';
      case 'MERCY':
        return 'SUBMENU_MERCY';
    }
  }

  private openSubmenuFromUser(button: BattleMenuButton, save: SaveData, sfxEvents: SfxId[]): void {
    const idx = BATTLE_MENU_BUTTONS.indexOf(button);
    this.menuCursor = idx >= 0 ? idx : 0;

    if (button === 'ITEM' && save.inventory.length === 0) {
      this.menuText = '* (Your SWAG fanny pack is empty, brah!)';
      sfxEvents.push('SFX_MENU_CANCEL');
      return;
    }

    this.submenuCursor = 0;
    this.pendingSubmenuCommit = false;
    this.phase = this.buttonToSubmenuPhase(button);
    this.phaseElapsedMs = 0;
    sfxEvents.push('SFX_MENU_CONFIRM');
  }

  private commitSubmenuSelection(
    index: number,
    save: SaveData,
    rng: ISeededRNG,
  ): {
    readonly sfxEvents: SfxId[];
    readonly dialogueLines: string[];
    readonly shadeEvent?: ShadeWord;
  } {
    const enemy = ENCOUNTERS[this.enemyId];

    if (this.phase === 'SUBMENU_TARGET') {
      this.fightBarRuntime = createFightBarRuntime(save, this.getEffectiveEnemyDf());
      this.phase = 'FIGHT_TIMING_BAR';
      this.phaseElapsedMs = 0;
      return {
        sfxEvents: ['SFX_MENU_CONFIRM'],
        dialogueLines: [],
      };
    }

    if (this.phase === 'SUBMENU_ACT') {
      const options = getAvailableActOptions(this.enemyId, save);
      const chosen = options[index];
      if (chosen === undefined) {
        return { sfxEvents: ['SFX_MENU_CANCEL'], dialogueLines: [] };
      }

      const actRes = resolveActAction({
        enemyId: this.enemyId,
        actId: chosen.id,
        save,
        rng,
        haphephobiaCooldownTurns: this.haphephobiaCooldownTurns,
      });

      this.addMercy(actRes.deltaMercy);
      if (actRes.deltaMaskCrack > 0) {
        save.maskCrack += actRes.deltaMaskCrack;
      }
      if (actRes.healsHp > 0) {
        save.hp = Math.min(save.maxHp, save.hp + actRes.healsHp);
      }
      if (actRes.clearsKarma) {
        this.bulletSim.karma = 0;
        this.bulletSim.karmaTickCounter = 0;
      }
      if (actRes.dropsEnemyDefense) {
        this.enemyDefenseDropped = true;
      }
      if (actRes.enablesUncensor) {
        this.uncensorOverride = true;
      }
      if (actRes.triggersHaphephobiaStun) {
        this.errorStunnedNextWave = true;
        this.haphephobiaCooldownTurns = 2;
      }
      if (actRes.setsPorchRemembered) {
        this.porchRemembered = true;
        this.climaxOutcome = 'PORCH_REMEMBERED';
      }

      this.enemySpeechSpeaker = actRes.speechSpeaker;
      this.enemySpeechBubble = actRes.speechBubble;
      this.hasCustomTurnBubble = true;
      this.menuText = actRes.dialogueLines[0] ?? this.menuText;
      this.phase = 'PLAYER_ACTION_RESOLVE';
      this.phaseElapsedMs = 0;
      return {
        sfxEvents: actRes.sfxEvents,
        dialogueLines: actRes.dialogueLines,
        ...(actRes.shadeEvent !== undefined ? { shadeEvent: actRes.shadeEvent } : {}),
      };
    }

    if (this.phase === 'SUBMENU_ITEM') {
      const itemRes = useCombatItem(save, index, {
        enemyId: this.enemyId,
        rngFloat: () => rng.nextFloat(),
      });

      if (!itemRes.ok) {
        return {
          sfxEvents: itemRes.sfxEvents,
          dialogueLines: itemRes.dialogueLines,
        };
      }

      if (itemRes.speedMultiplier !== undefined) {
        this.neonFizzActive = true;
      }
      if (itemRes.mercyDelta > 0) {
        this.addMercy(itemRes.mercyDelta);
      }
      if (itemRes.clearsKarma) {
        this.bulletSim.karma = 0;
        this.bulletSim.karmaTickCounter = 0;
      }
      if (itemRes.defenseBoostTurns > 0 && itemRes.defenseBoostAmount > 0) {
        this.defenseBoostAmount = itemRes.defenseBoostAmount;
        this.defenseBoostTurns = itemRes.defenseBoostTurns;
      }
      if (itemRes.boomboxRecharged) {
        this.boomboxCharged = true;
      }
      let resolvedDialogueLines = [...itemRes.dialogueLines];
      let clampedFurbyMenuLine: string | null = null;
      if (itemRes.damageDealt > 0) {
        const prevHp = this.enemyHp;
        const dmgRes = applyEnemyDamage(this.enemyId, prevHp, itemRes.damageDealt, this.bossPhase);
        const actualDamage = Math.max(0, prevHp - dmgRes.nextHp);
        this.enemyHp = dmgRes.nextHp;
        this.enemyShakeTicks = 10;

        const popupText = dmgRes.clampedByPhaseFloor
          ? actualDamage === 0
            ? 'PHASE GUARD'
            : `-${actualDamage}`
          : `-${itemRes.damageDealt}`;
        this.bulletSim.popups.push({
          text: popupText,
          x: 320,
          y: 120,
          color: '#FF3CAC',
          ticksRemaining: 30,
        });

        if (dmgRes.clampedByPhaseFloor) {
          clampedFurbyMenuLine =
            actualDamage === 0
              ? '* (Static mirror braced at the phase floor! 0 confetti damage dealt!)'
              : `* (UH-OH!! *CONFETTI KA-BOOM!* Dealt ${actualDamage} confetti damage—static mirror braced at phase floor!)`;
          if (resolvedDialogueLines.length >= 2) {
            resolvedDialogueLines[resolvedDialogueLines.length - 1] = clampedFurbyMenuLine;
          } else {
            resolvedDialogueLines = [clampedFurbyMenuLine];
          }
        }
      }

      this.hasCustomTurnBubble = false;
      this.menuText = clampedFurbyMenuLine ?? resolvedDialogueLines[0] ?? this.menuText;
      this.phase = 'PLAYER_ACTION_RESOLVE';
      this.phaseElapsedMs = 0;
      return {
        sfxEvents: itemRes.sfxEvents,
        dialogueLines: resolvedDialogueLines,
        ...(itemRes.shadeEvent !== undefined ? { shadeEvent: itemRes.shadeEvent } : {}),
      };
    }

    // SUBMENU_MERCY
    if (index === 0) {
      if (this.canSpare) {
        save.sparedCount += 1;
        save.styleScore += enemy.styleReward;
        this.outcome = this.resolveSpareOutcome();
        this.menuText = enemy.spareLine;
        this.phase = 'BATTLE_END_SPARE';
        this.phaseElapsedMs = 0;
        return {
          sfxEvents: ['SFX_SPARE'],
          dialogueLines: [enemy.spareLine],
          shadeEvent: this.porchRemembered ? 'LUVU' : 'RAD!',
        };
      }

      const line = '* (You flashed a peace sign, but their Mercy meter is not at 100% yet!)';
      this.menuText = line;
      this.hasCustomTurnBubble = false;
      this.phase = 'PLAYER_ACTION_RESOLVE';
      this.phaseElapsedMs = 0;
      return {
        sfxEvents: ['SFX_MENU_CONFIRM'],
        dialogueLines: [line],
      };
    }

    // index === 1 -> Flee
    if (!enemy.canFlee) {
      const line = "* (CAN'T SKATE AWAY FROM THIS ONE, BROSKI!)";
      this.menuText = line;
      this.hasCustomTurnBubble = false;
      this.phase = 'PLAYER_ACTION_RESOLVE';
      this.phaseElapsedMs = 0;
      return {
        sfxEvents: ['SFX_ERROR_GLITCH'],
        dialogueLines: [line],
        shadeEvent: 'NOPE',
      };
    }

    const threshold = this.canSpare || this.fleeAttempts >= 1 ? 1.0 : 0.75;
    this.fleeAttempts += 1;
    if (rng.nextFloat() < threshold) {
      const line = '* (Escaped cleanly via FRESH POOF kickflip!)';
      this.outcome = 'FLED';
      this.menuText = line;
      this.phase = 'BATTLE_END_FLEE';
      this.phaseElapsedMs = 0;
      return {
        sfxEvents: ['SFX_FLEE', 'SFX_POOF'],
        dialogueLines: [line],
        shadeEvent: 'RAD!',
      };
    }

    const line = "* (Tripped on a loose cassette ribbon! Couldn't flee!)";
    this.menuText = line;
    this.hasCustomTurnBubble = false;
    this.phase = 'PLAYER_ACTION_RESOLVE';
    this.phaseElapsedMs = 0;
    return {
      sfxEvents: ['SFX_MENU_CANCEL'],
      dialogueLines: [line],
      shadeEvent: 'OOPS',
    };
  }

  private enterMenuRoot(): void {
    this.phase = 'MENU_ROOT';
    this.phaseElapsedMs = 0;
    this.phaseInputLockMs = PHASE_INPUT_LOCK_MS;
    this.pendingSubmenuCommit = false;
  }

  private enterEnemySpeechBubble(): void {
    this.phase = 'ENEMY_SPEECH_BUBBLE';
    this.phaseElapsedMs = 0;
    this.phaseInputLockMs = PHASE_INPUT_LOCK_MS;
    this.pendingSubmenuCommit = false;
  }

  private addMercy(delta: number): void {
    if (!Number.isFinite(delta) || delta <= 0) {
      return;
    }
    this.enemyMercy = Math.min(MERCY_SPARE_THRESHOLD, this.enemyMercy + delta);
    if (this.enemyMercy >= MERCY_SPARE_THRESHOLD) {
      this.canSpare = true;
    }
  }

  private getEffectiveEnemyDf(): number {
    if (this.enemyDefenseDropped) {
      return 0;
    }
    return ENCOUNTERS[this.enemyId].df;
  }

  private advanceTrueFreshPhase(): void {
    if (this.bossPhase === 0 && (this.enemyHp <= 135 || this.enemyMercy >= 25)) {
      this.bossPhase = 1;
    } else if (this.bossPhase === 1 && (this.enemyHp <= 90 || this.enemyMercy >= 50)) {
      this.bossPhase = 2;
    } else if (this.bossPhase === 2 && (this.enemyHp <= 45 || this.enemyMercy >= 75)) {
      this.bossPhase = 3;
    }
  }

  private applyLvProgression(save: SaveData): void {
    if (save.bonkedCount >= 4 && save.lv < 3) {
      save.lv = 3;
      save.maxHp = Math.max(save.maxHp, 28);
    } else if (save.bonkedCount >= 2 && save.lv < 2) {
      save.lv = 2;
      save.maxHp = Math.max(save.maxHp, 24);
    }
  }

  private resolveSpareOutcome(): BattleOutcome {
    if (this.enemyId === 'ENEMY_TRUE_FRESH') {
      if (!this.porchRemembered) {
        this.climaxOutcome = 'MERCY';
      }
      return 'FINAL_RESOLVED';
    }
    return 'VICTORY_SPARE';
  }

  private resolveDefeatOutcome(save: SaveData): BattleOutcome {
    if (this.enemyId === 'ENEMY_TRUE_FRESH') {
      this.climaxOutcome =
        save.maskCrack >= 4 || save.bonkedCount >= 4 ? 'TRUE_FRESH_SURGE' : 'FIGHT';
      return 'FINAL_RESOLVED';
    }
    return 'VICTORY_BONK';
  }

  private updateEnemyShake(): void {
    if (this.enemyShakeTicks > 0) {
      this.enemyShakeTicks -= 1;
      this.enemyShakeOffset = {
        x: this.enemyShakeTicks % 2 === 0 ? -4 : 4,
        y: 0,
      };
    } else {
      this.enemyShakeOffset = { x: 0, y: 0 };
    }
  }

  private prepareFallbackWave(save: SaveData, rng: ISeededRNG): GeneratedWave {
    const generated = generateEncounterWave({
      enemyId: this.enemyId,
      turnIndex: this.turnIndex,
      bossPhase: this.bossPhase,
      nextBulletId: this.bulletSim.nextBulletId,
      save,
      rng,
      errorStunned: this.errorStunnedNextWave,
    });
    this.bulletSim.nextBulletId = generated.nextBulletId;
    return generated.wave;
  }

  private cloneFightBarState(bar: FightBarState | null): FightBarState | null {
    if (bar === null) {
      return null;
    }
    return {
      ...bar,
      hits: [...bar.hits],
    };
  }

  private buildUpdateResult(
    save: SaveData,
    sfxEvents: SfxId[],
    dialogueLines: string[] | undefined,
    shadeEvent: ShadeWord | undefined,
  ): BattleUpdateResult {
    return {
      phase: this.phase,
      playerHp: save.hp,
      enemyHp: this.enemyHp,
      enemyMercy: this.enemyMercy,
      canSpare: this.canSpare,
      soulMode: this.soulPhysics.mode,
      soulPos: { ...this.soulPhysics.pos },
      ...(dialogueLines !== undefined && dialogueLines.length > 0 ? { dialogueLines } : {}),
      sfxEvents,
      ...(shadeEvent !== undefined ? { shadeEvent } : {}),
      ...(this.outcome !== undefined ? { outcome: this.outcome } : {}),
    };
  }
}

export { DEFAULT_PURPLE_TRACK_YS };
