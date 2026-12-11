import { describe, expect, it } from 'vitest';
import { SPEAKER_ID_SET, STEP } from '../../../src/engine/constants.js';
import {
  ENCOUNTERS,
  applyEnemyDamage,
  createSoulPhysicsState,
  generateEncounterWave,
  getAvailableActOptions,
  getEnemyPhaseHpFloor,
  resolveActAction,
  stepSoulPhysics,
} from '../../../src/combat/index.js';
import { makeInputSnapshot, makeRng, makeSave } from './helpers.js';

describe('encounters', () => {
  it('defines all 5 signature encounters with exact HP/AT/DF, flee rules, and valid SpeakerIds', () => {
    expect(ENCOUNTERS.ENEMY_SKATER_MOLDSMAL.maxHp).toBe(36);
    expect(ENCOUNTERS.ENEMY_SKATER_MOLDSMAL.at).toBe(4);
    expect(ENCOUNTERS.ENEMY_SKATER_MOLDSMAL.df).toBe(0);
    expect(ENCOUNTERS.ENEMY_SKATER_MOLDSMAL.canFlee).toBe(true);

    expect(ENCOUNTERS.ENEMY_HYPER_FURBY.maxHp).toBe(65);
    expect(ENCOUNTERS.ENEMY_HYPER_FURBY.at).toBe(5);
    expect(ENCOUNTERS.ENEMY_HYPER_FURBY.df).toBe(2);
    expect(ENCOUNTERS.ENEMY_HYPER_FURBY.canFlee).toBe(true);

    expect(ENCOUNTERS.ENEMY_DJ_BLOOK.maxHp).toBe(80);
    expect(ENCOUNTERS.ENEMY_DJ_BLOOK.at).toBe(5);
    expect(ENCOUNTERS.ENEMY_DJ_BLOOK.df).toBe(3);
    expect(ENCOUNTERS.ENEMY_DJ_BLOOK.canFlee).toBe(true);

    expect(ENCOUNTERS.ENEMY_ERROR_SANS.maxHp).toBe(120);
    expect(ENCOUNTERS.ENEMY_ERROR_SANS.at).toBe(6);
    expect(ENCOUNTERS.ENEMY_ERROR_SANS.df).toBe(4);
    expect(ENCOUNTERS.ENEMY_ERROR_SANS.canFlee).toBe(false);

    expect(ENCOUNTERS.ENEMY_TRUE_FRESH.maxHp).toBe(180);
    expect(ENCOUNTERS.ENEMY_TRUE_FRESH.at).toBe(7);
    expect(ENCOUNTERS.ENEMY_TRUE_FRESH.df).toBe(5);
    expect(ENCOUNTERS.ENEMY_TRUE_FRESH.name).toBe('True!Fresh / Inner Mirror');
    expect(ENCOUNTERS.ENEMY_TRUE_FRESH.canFlee).toBe(false);

    // Every wave speaker must belong to the closed 18-member SpeakerId set (no MOLDSMAL)
    for (const enemyId of Object.keys(ENCOUNTERS) as (keyof typeof ENCOUNTERS)[]) {
      const generated = generateEncounterWave({
        enemyId,
        turnIndex: 0,
        bossPhase: 0,
        nextBulletId: 1,
        save: makeSave(),
        rng: makeRng(123),
        errorStunned: false,
      });
      expect(SPEAKER_ID_SET.has(generated.wave.speechSpeaker)).toBe(true);
    }
  });

  it('implements Error!Sans Censor (+30% w/ RadCensor), Haphephobia (+40% w/ anti-stunlock cooldown), Undernovela Joke, Code Immunity NOPE, and TAPE_05 reaction', () => {
    const save = makeSave({
      activeTapeId: 'TAPE_05_PORCH_LIGHT',
      inventory: ['KEY_SMOOCH_LOG'],
    });
    const rng = makeRng(44);

    // Censor ACT triggers radCensor + SFX_CENSOR_CHIRP + [ULTIMATE PARTY GUEST]
    const censorRes = resolveActAction({
      enemyId: 'ENEMY_ERROR_SANS',
      actId: 'ACT_CENSOR',
      save,
      rng,
      haphephobiaCooldownTurns: 0,
    });
    expect(censorRes.deltaMercy).toBe(30);
    expect(censorRes.sfxEvents).toContain('SFX_CENSOR_CHIRP');
    expect(censorRes.speechBubble).toContain('[ULTIMATE PARTY GUEST]');
    expect(censorRes.shadeEvent).toBe('NOPE');

    // First Invade Space triggers haphephobia stun +40%
    const hug1 = resolveActAction({
      enemyId: 'ENEMY_ERROR_SANS',
      actId: 'ACT_INVADE_SPACE',
      save,
      rng,
      haphephobiaCooldownTurns: 0,
    });
    expect(hug1.deltaMercy).toBe(40);
    expect(hug1.triggersHaphephobiaStun).toBe(true);
    expect(hug1.speechBubble).toContain('ERROR.EXE HAS STOPPED');

    // Spamming Invade Space while cooldown > 0 prevents infinite stun-lock
    const hug2 = resolveActAction({
      enemyId: 'ENEMY_ERROR_SANS',
      actId: 'ACT_INVADE_SPACE',
      save,
      rng,
      haphephobiaCooldownTurns: 2,
    });
    expect(hug2.triggersHaphephobiaStun).toBe(false);
    expect(hug2.deltaMercy).toBeLessThan(40);
    expect(hug2.shadeEvent).toBe('NOPE');

    // Joke ACT reacts to Smooch Log + Undernovela
    const jokeRes = resolveActAction({
      enemyId: 'ENEMY_ERROR_SANS',
      actId: 'ACT_JOKE',
      save,
      rng,
      haphephobiaCooldownTurns: 0,
    });
    expect(jokeRes.deltaMercy).toBe(35);
    expect(jokeRes.dialogueLines.join(' ')).toContain('Undernovela');
    expect(jokeRes.dialogueLines.join(' ')).toContain('SMOOCH LOG');

    // Wave emits Code Immunity NOPE + TAPE_05_PORCH_LIGHT annoyance
    const wave0 = generateEncounterWave({
      enemyId: 'ENEMY_ERROR_SANS',
      turnIndex: 0,
      bossPhase: 0,
      nextBulletId: 1,
      save,
      rng,
      errorStunned: false,
    });
    expect(wave0.wave.shadeEvent).toBe('NOPE');
    expect(wave0.wave.speechBubble).toContain('COZY SIGNAL');
    expect(wave0.wave.extraSfx).toContain('SFX_ERROR_GLITCH');
  });

  it('enforces True!Fresh multi-phase HP floors (135 -> 90 -> 45 -> 0) against single-hit crit bursts', () => {
    expect(getEnemyPhaseHpFloor('ENEMY_TRUE_FRESH', 0)).toBe(135);
    expect(getEnemyPhaseHpFloor('ENEMY_TRUE_FRESH', 1)).toBe(90);
    expect(getEnemyPhaseHpFloor('ENEMY_TRUE_FRESH', 2)).toBe(45);
    expect(getEnemyPhaseHpFloor('ENEMY_TRUE_FRESH', 3)).toBe(0);

    const p0 = applyEnemyDamage('ENEMY_TRUE_FRESH', 180, 999, 0);
    expect(p0.nextHp).toBe(135);
    expect(p0.clampedByPhaseFloor).toBe(true);

    const p1 = applyEnemyDamage('ENEMY_TRUE_FRESH', 135, 999, 1);
    expect(p1.nextHp).toBe(90);
    expect(p1.clampedByPhaseFloor).toBe(true);

    const p2 = applyEnemyDamage('ENEMY_TRUE_FRESH', 90, 999, 2);
    expect(p2.nextHp).toBe(45);
    expect(p2.clampedByPhaseFloor).toBe(true);

    const p3 = applyEnemyDamage('ENEMY_TRUE_FRESH', 45, 999, 3);
    expect(p3.nextHp).toBe(0);
    expect(p3.clampedByPhaseFloor).toBe(false);
  });

  it('strictly gates gold [ACT -> Remember Porch] on hasPolaroid and clears KARMA + heals +10 HP when unlocked', () => {
    const noPolaroid = makeSave();
    const actsWithout = getAvailableActOptions('ENEMY_TRUE_FRESH', noPolaroid);
    expect(actsWithout.some((a) => a.id === 'ACT_REMEMBER_PORCH')).toBe(false);

    // Direct invocation without Polaroid must be rejected
    const lockedAttempt = resolveActAction({
      enemyId: 'ENEMY_TRUE_FRESH',
      actId: 'ACT_REMEMBER_PORCH',
      save: noPolaroid,
      rng: makeRng(1),
      haphephobiaCooldownTurns: 0,
    });
    expect(lockedAttempt.accepted).toBe(false);
    expect(lockedAttempt.sfxEvents).toContain('SFX_TAPE_LOCKED');

    // With Polaroid (either dadState.hasPolaroid or KEY_DADS_POLAROID in inventory)
    const withPolaroid = makeSave({
      inventory: ['KEY_DADS_POLAROID'],
    });
    const actsWith = getAvailableActOptions('ENEMY_TRUE_FRESH', withPolaroid);
    const porchAct = actsWith.find((a) => a.id === 'ACT_REMEMBER_PORCH');
    expect(porchAct).toBeDefined();
    expect(porchAct?.highlightGold).toBe(true);
    expect(porchAct?.requiresPolaroid).toBe(true);

    const porchRes = resolveActAction({
      enemyId: 'ENEMY_TRUE_FRESH',
      actId: 'ACT_REMEMBER_PORCH',
      save: withPolaroid,
      rng: makeRng(1),
      haphephobiaCooldownTurns: 0,
    });
    expect(porchRes.accepted).toBe(true);
    expect(porchRes.clearsKarma).toBe(true);
    expect(porchRes.healsHp).toBe(10);
    expect(porchRes.dropsEnemyDefense).toBe(true);
    expect(porchRes.setsPorchRemembered).toBe(true);
    expect(porchRes.shadeEvent).toBe('LUVU');
  });

  it('exercises True!Fresh empathy ACTs (Un-censor Truth, Accept Parasite, Fresh!Ink Assist) and TAPE_04 Furby/Blook reactions', () => {
    const save = makeSave({ activeTapeId: 'TAPE_04_FURBY_FUNK' });
    const rng = makeRng(77);

    const uncensorRes = resolveActAction({
      enemyId: 'ENEMY_TRUE_FRESH',
      actId: 'ACT_UNCENSOR_TRUTH',
      save,
      rng,
      haphephobiaCooldownTurns: 0,
    });
    expect(uncensorRes.enablesUncensor).toBe(true);
    expect(uncensorRes.deltaMercy).toBe(35);
    expect(uncensorRes.dialogueLines.join(' ')).toContain('scared of oblivion');

    const parasiteRes = resolveActAction({
      enemyId: 'ENEMY_TRUE_FRESH',
      actId: 'ACT_ACCEPT_PARASITE',
      save,
      rng,
      haphephobiaCooldownTurns: 0,
    });
    expect(parasiteRes.deltaMercy).toBe(35);
    expect(parasiteRes.shadeEvent).toBe('REAL');

    const inkRes = resolveActAction({
      enemyId: 'ENEMY_TRUE_FRESH',
      actId: 'ACT_FRESH_INK_ASSIST',
      save,
      rng,
      haphephobiaCooldownTurns: 0,
    });
    expect(inkRes.speechSpeaker).toBe('FRESH_INK');
    expect(inkRes.sfxEvents).toContain('SFX_AIRHORN_TINY');
    expect(inkRes.shadeEvent).toBe('LMAO');

    const furbyRes = resolveActAction({
      enemyId: 'ENEMY_HYPER_FURBY',
      actId: 'ACT_PLAY_BOOMBOX',
      save,
      rng,
      haphephobiaCooldownTurns: 0,
    });
    expect(furbyRes.dialogueLines.join(' ')).toContain('MEH-TAH!! *HAPPY FURBY BOUNCE*');

    const blookRes = resolveActAction({
      enemyId: 'ENEMY_DJ_BLOOK',
      actId: 'ACT_SWAP_MIXTAPE',
      save,
      rng,
      haphephobiaCooldownTurns: 0,
    });
    expect(blookRes.dialogueLines.join(' ')).toContain('toy bell sample on track four');
  });

  it('keeps BLUE_CYAN platforms reachable from floor -> plat1 -> plat2 at both 60 Hz and 30 Hz in Hyper-Furby and True!Fresh', () => {
    const scenarios = [
      { enemyId: 'ENEMY_HYPER_FURBY' as const, turnIndex: 1, bossPhase: 0 },
      { enemyId: 'ENEMY_TRUE_FRESH' as const, turnIndex: 1, bossPhase: 1 },
    ];
    const frameSteps = [STEP, 1 / 30];

    for (const scenario of scenarios) {
      for (const dt of frameSteps) {
        const generated = generateEncounterWave({
          enemyId: scenario.enemyId,
          turnIndex: scenario.turnIndex,
          bossPhase: scenario.bossPhase,
          nextBulletId: 1,
          save: makeSave(),
          rng: makeRng(55),
          errorStunned: false,
        });
        expect(generated.wave.soulMode).toBe('BLUE_CYAN');
        expect(generated.wave.platforms).toHaveLength(2);

        const soul = createSoulPhysicsState('BLUE_CYAN', generated.wave.boardRect, {
          platforms: generated.wave.platforms,
        });

        let landedPlat1 = false;
        let landedPlat2 = false;
        const maxTicks = Math.round(6 / dt);
        for (let tick = 0; tick < maxTicks; tick += 1) {
          const targetPlatId = landedPlat1 ? 2 : 1;
          const targetPlat = soul.platforms.find((p) => p.id === targetPlatId);
          expect(targetPlat).toBeDefined();
          if (targetPlat === undefined) {
            break;
          }

          const platCenterX = targetPlat.x + targetPlat.w / 2;
          const held: ('LEFT' | 'RIGHT' | 'UP')[] = [];
          if (soul.pos.x < platCenterX - 4) {
            held.push('RIGHT');
          } else if (soul.pos.x > platCenterX + 4) {
            held.push('LEFT');
          }

          const alignedWithPlatform =
            soul.pos.x >= targetPlat.x + 8 && soul.pos.x <= targetPlat.x + targetPlat.w - 8;
          const shouldHoldJump = !soul.grounded || alignedWithPlatform;
          const justPressed: 'UP'[] = soul.grounded && alignedWithPlatform ? ['UP'] : [];
          if (shouldHoldJump) {
            held.push('UP');
          }

          stepSoulPhysics(
            soul,
            dt,
            makeInputSnapshot({ held, justPressed }),
            generated.wave.boardRect,
          );

          if (!landedPlat1 && soul.grounded && soul.ridingPlatformId === 1) {
            landedPlat1 = true;
          } else if (landedPlat1 && soul.grounded && soul.ridingPlatformId === 2) {
            landedPlat2 = true;
            break;
          }
        }

        expect(landedPlat1).toBe(true);
        expect(landedPlat2).toBe(true);
      }
    }
  });
});
