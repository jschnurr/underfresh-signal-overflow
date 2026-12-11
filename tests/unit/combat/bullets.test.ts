import { describe, expect, it } from 'vitest';
import { MAX_FRAME_DT, STEP } from '../../../src/engine/constants.js';
import {
  BASE_INV_TICKS,
  BattleEngine,
  ENCOUNTERS,
  GRAZE_STYLE_REWARD,
  KARMA_MAX_STACKS,
  KARMA_TICK_INTERVAL_DEFAULT,
  KARMA_TICK_INTERVAL_RESIST,
  WAVE_BOARD_RECTS,
  YELLOW_TARGET_STYLE_REWARD,
  computeDirectHitDamage,
  createBulletSimulationState,
  generateEncounterWave,
  stepBullets,
} from '../../../src/combat/index.js';
import { makeInputSnapshot, makeRng, makeSave } from './helpers.js';

describe('bullets', () => {
  it('enforces 5 bullet color semantics (WHITE, CYAN still-safe, ORANGE move-safe, GREEN heal during INV, PURPLE_KARMA)', () => {
    const rect = WAVE_BOARD_RECTS.RED;
    const soulPos = { x: 320, y: 315 };

    // CYAN safe when velocity === 0, hurts when moving
    {
      const save = makeSave({ hp: 20, maxHp: 20 });
      const sim = createBulletSimulationState();
      sim.bullets.push({
        id: 1,
        color: 'CYAN',
        shape: 'CIRCLE',
        pos: { x: 320, y: 315 },
        vel: { x: 0, y: 0 },
        radius: 4,
        damage: 5,
        grazed: false,
        active: true,
      });

      const stillRes = stepBullets(sim, {
        dtSec: STEP,
        boardRect: rect,
        soulMode: 'RED',
        soulPos,
        soulVel: { x: 0, y: 0 },
        shieldFacing: 'up',
        playerShots: [],
        enemyAt: 5,
        defenseBoostAmount: 0,
        save,
      });
      expect(stillRes.damageTaken).toBe(0);
      expect(save.hp).toBe(20);

      const moveRes = stepBullets(sim, {
        dtSec: STEP,
        boardRect: rect,
        soulMode: 'RED',
        soulPos,
        soulVel: { x: 120, y: 0 },
        shieldFacing: 'up',
        playerShots: [],
        enemyAt: 5,
        defenseBoostAmount: 0,
        save,
      });
      expect(moveRes.damageTaken).toBeGreaterThanOrEqual(1);
      expect(moveRes.sfxEvents).toContain('SFX_HURT');
    }

    // ORANGE safe only while moving, hurts when stationary
    {
      const save = makeSave({ hp: 20, maxHp: 20 });
      const sim = createBulletSimulationState();
      sim.bullets.push({
        id: 2,
        color: 'ORANGE',
        shape: 'CIRCLE',
        pos: { x: 320, y: 315 },
        vel: { x: 0, y: 0 },
        radius: 4,
        damage: 5,
        grazed: false,
        active: true,
      });

      const movingRes = stepBullets(sim, {
        dtSec: STEP,
        boardRect: rect,
        soulMode: 'RED',
        soulPos,
        soulVel: { x: 0, y: -120 },
        shieldFacing: 'up',
        playerShots: [],
        enemyAt: 5,
        defenseBoostAmount: 0,
        save,
      });
      expect(movingRes.damageTaken).toBe(0);

      const stillRes = stepBullets(sim, {
        dtSec: STEP,
        boardRect: rect,
        soulMode: 'RED',
        soulPos,
        soulVel: { x: 0, y: 0 },
        shieldFacing: 'up',
        playerShots: [],
        enemyAt: 5,
        defenseBoostAmount: 0,
        save,
      });
      expect(stillRes.damageTaken).toBeGreaterThanOrEqual(1);
      expect(save.hp).toBeLessThan(20);
    }

    // GREEN heals even during INV frames, grants no INV, and clamps to maxHp
    {
      const save = makeSave({ hp: 17, maxHp: 20 });
      const sim = createBulletSimulationState();
      sim.soulInvTicks = 25;
      sim.bullets.push({
        id: 3,
        color: 'GREEN',
        shape: 'NOTE',
        pos: { x: 320, y: 315 },
        vel: { x: 0, y: 0 },
        radius: 4,
        damage: 5,
        healAmount: 5,
        mercyBoost: 10,
        grazed: false,
        active: true,
      });

      const greenRes = stepBullets(sim, {
        dtSec: STEP,
        boardRect: rect,
        soulMode: 'RED',
        soulPos,
        soulVel: { x: 0, y: 0 },
        shieldFacing: 'up',
        playerShots: [],
        enemyAt: 5,
        defenseBoostAmount: 0,
        save,
      });
      expect(greenRes.healReceived).toBe(3);
      expect(greenRes.mercyDelta).toBe(10);
      expect(greenRes.sfxEvents).toContain('SFX_HEAL');
      expect(save.hp).toBe(20);
      expect(sim.soulInvTicks).toBe(24);
    }
  });

  it('grants BASE_INV_TICKS + armor bonus INV ticks, ignores dense overlap during INV, and clamps min 1 direct hit dmg', () => {
    const rect = WAVE_BOARD_RECTS.RED;
    const soulPos = { x: 320, y: 315 };

    // Cloudy Shades: +30 bonus INV -> 90 total ticks
    const saveCloudy = makeSave({ hp: 20, maxHp: 20, armorId: 'ARMOR_CLOUDY_SHADES' });
    const simCloudy = createBulletSimulationState();
    simCloudy.bullets.push(
      {
        id: 10,
        color: 'WHITE',
        shape: 'CIRCLE',
        pos: { x: 320, y: 315 },
        vel: { x: 0, y: 0 },
        radius: 4,
        damage: 1, // reduced below 1 by armor DF -> clamped to min 1
        grazed: false,
        active: true,
      },
      {
        id: 11,
        color: 'WHITE',
        shape: 'CIRCLE',
        pos: { x: 320, y: 315 },
        vel: { x: 0, y: 0 },
        radius: 4,
        damage: 10,
        grazed: false,
        active: true,
      },
    );

    const res = stepBullets(simCloudy, {
      dtSec: STEP,
      boardRect: rect,
      soulMode: 'RED',
      soulPos,
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 4,
      defenseBoostAmount: 0,
      save: saveCloudy,
    });
    expect(res.damageTaken).toBe(1);
    expect(saveCloudy.hp).toBe(19);
    expect(simCloudy.soulInvTicks).toBe(BASE_INV_TICKS + 30);

    // Next tick overlapping bullet 11 is ignored while soulInvTicks > 0
    const nextRes = stepBullets(simCloudy, {
      dtSec: STEP,
      boardRect: rect,
      soulMode: 'RED',
      soulPos,
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 10,
      defenseBoostAmount: 0,
      save: saveCloudy,
    });
    expect(nextRes.damageTaken).toBe(0);
    expect(saveCloudy.hp).toBe(19);

    // Dad Helmet: +36 bonus INV -> 96 total ticks
    const saveDad = makeSave({ hp: 20, maxHp: 20, armorId: 'ARMOR_DAD_HELMET' });
    const simDad = createBulletSimulationState();
    simDad.bullets.push({
      id: 12,
      color: 'WHITE',
      shape: 'CIRCLE',
      pos: { x: 320, y: 315 },
      vel: { x: 0, y: 0 },
      radius: 4,
      damage: 6,
      grazed: false,
      active: true,
    });
    stepBullets(simDad, {
      dtSec: STEP,
      boardRect: rect,
      soulMode: 'RED',
      soulPos,
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 6,
      defenseBoostAmount: 0,
      save: saveDad,
    });
    expect(simDad.soulInvTicks).toBe(BASE_INV_TICKS + 36);
  });

  it('caps PURPLE_KARMA at 6 stacks, drains every 24 ticks (38 w/ Cloudy Shades or Dad Helmet), and keeps HP >= 1 non-lethal unless direct hit', () => {
    const rect = WAVE_BOARD_RECTS.RED;
    const soulPos = { x: 320, y: 315 };

    // Default armor: 24-tick interval, non-lethal floor at HP = 1
    const save = makeSave({ hp: 2, maxHp: 20, armorId: 'ARMOR_CLASSIC_YOLO' });
    const sim = createBulletSimulationState();
    sim.bullets.push({
      id: 20,
      color: 'PURPLE_KARMA',
      shape: 'STRING',
      pos: { x: 320, y: 315 },
      vel: { x: 0, y: 0 },
      radius: 4,
      damage: 1,
      karmaStacks: 9,
      grazed: false,
      active: true,
    });

    stepBullets(sim, {
      dtSec: STEP,
      boardRect: rect,
      soulMode: 'RED',
      soulPos,
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 1,
      defenseBoostAmount: 0,
      save,
    });
    expect(sim.karma).toBe(KARMA_MAX_STACKS);
    expect(save.hp).toBe(1); // direct hit took 1 -> now at 1 HP

    // Run 60 ticks of KARMA drain while at 1 HP -> stacks drain every 24 ticks, HP MUST stay 1!
    for (let t = 0; t < KARMA_TICK_INTERVAL_DEFAULT * 2; t += 1) {
      const tickRes = stepBullets(sim, {
        dtSec: STEP,
        boardRect: rect,
        soulMode: 'RED',
        soulPos,
        soulVel: { x: 0, y: 0 },
        shieldFacing: 'up',
        playerShots: [],
        enemyAt: 6,
        defenseBoostAmount: 0,
        save,
      });
      expect(tickRes.playerDefeated).toBe(false);
      expect(save.hp).toBe(1);
    }
    expect(sim.karma).toBeLessThan(KARMA_MAX_STACKS);

    // Cloudy Shades slows KARMA drain to 38 ticks
    const saveCloudy = makeSave({ hp: 10, maxHp: 20, armorId: 'ARMOR_CLOUDY_SHADES' });
    const simCloudy = createBulletSimulationState();
    simCloudy.karma = 3;
    for (let t = 0; t < KARMA_TICK_INTERVAL_RESIST - 1; t += 1) {
      stepBullets(simCloudy, {
        dtSec: STEP,
        boardRect: rect,
        soulMode: 'RED',
        soulPos,
        soulVel: { x: 0, y: 0 },
        shieldFacing: 'up',
        playerShots: [],
        enemyAt: 6,
        defenseBoostAmount: 0,
        save: saveCloudy,
      });
    }
    expect(saveCloudy.hp).toBe(10);
    stepBullets(simCloudy, {
      dtSec: STEP,
      boardRect: rect,
      soulMode: 'RED',
      soulPos,
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 6,
      defenseBoostAmount: 0,
      save: saveCloudy,
    });
    expect(saveCloudy.hp).toBe(9);
    expect(simCloudy.karma).toBe(2);

    // Dad Helmet also slows KARMA drain to 38 ticks
    const saveDadKarma = makeSave({ hp: 10, maxHp: 20, armorId: 'ARMOR_DAD_HELMET' });
    const simDadKarma = createBulletSimulationState();
    simDadKarma.karma = 2;
    for (let t = 0; t < KARMA_TICK_INTERVAL_RESIST - 1; t += 1) {
      stepBullets(simDadKarma, {
        dtSec: STEP,
        boardRect: rect,
        soulMode: 'RED',
        soulPos,
        soulVel: { x: 0, y: 0 },
        shieldFacing: 'up',
        playerShots: [],
        enemyAt: 6,
        defenseBoostAmount: 0,
        save: saveDadKarma,
      });
    }
    expect(saveDadKarma.hp).toBe(10);
    stepBullets(simDadKarma, {
      dtSec: STEP,
      boardRect: rect,
      soulMode: 'RED',
      soulPos,
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 6,
      defenseBoostAmount: 0,
      save: saveDadKarma,
    });
    expect(saveDadKarma.hp).toBe(9);
    expect(simDadKarma.karma).toBe(1);

    // Direct hit at 1 HP when INV == 0 IS lethal
    sim.soulInvTicks = 0;
    sim.bullets.push({
      id: 21,
      color: 'WHITE',
      shape: 'CIRCLE',
      pos: { x: 320, y: 315 },
      vel: { x: 0, y: 0 },
      radius: 4,
      damage: 6,
      grazed: false,
      active: true,
    });
    const fatalRes = stepBullets(sim, {
      dtSec: STEP,
      boardRect: rect,
      soulMode: 'RED',
      soulPos,
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 6,
      defenseBoostAmount: 0,
      save,
    });
    expect(save.hp).toBe(0);
    expect(fatalRes.playerDefeated).toBe(true);
  });

  it('awards +5 STYLE once per bullet ID on 20x20 graze ring, parries in GREEN mode, and breaks YELLOW targets (+10 STYLE)', () => {
    const rect = WAVE_BOARD_RECTS.RED;
    const soulPos = { x: 320, y: 315 };
    const save = makeSave({ styleScore: 0 });
    const sim = createBulletSimulationState();

    // Place bullet inside 20x20 graze ring (half=10) but outside 10x10 hurtbox (half=5)
    sim.bullets.push({
      id: 99,
      color: 'WHITE',
      shape: 'CIRCLE',
      pos: { x: 328, y: 315 },
      vel: { x: 0, y: 0 },
      radius: 2, // closest point on 10x10 hurtbox is x=325 -> dist=3 > r=2 (no hurt), on 20x20 is inside!
      damage: 4,
      grazed: false,
      active: true,
    });

    const graze1 = stepBullets(sim, {
      dtSec: STEP,
      boardRect: rect,
      soulMode: 'RED',
      soulPos,
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 4,
      defenseBoostAmount: 0,
      save,
    });
    expect(graze1.styleDelta).toBe(GRAZE_STYLE_REWARD);
    expect(graze1.sfxEvents).toContain('SFX_GRAZE');
    expect(save.styleScore).toBe(5);

    // Same bullet ID on subsequent ticks does NOT double-award graze
    const graze2 = stepBullets(sim, {
      dtSec: STEP,
      boardRect: rect,
      soulMode: 'RED',
      soulPos,
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 4,
      defenseBoostAmount: 0,
      save,
    });
    expect(graze2.styleDelta).toBe(0);
    expect(save.styleScore).toBe(5);

    // GREEN 4-dir parry blocks bullet from shielded side and lets unshielded side hurt
    const greenSim = createBulletSimulationState();
    greenSim.bullets.push({
      id: 100,
      color: 'WHITE',
      shape: 'NOTE',
      pos: { x: 320, y: 298 }, // approaching from 'up'
      vel: { x: 0, y: 60 },
      radius: 5,
      damage: 5,
      grazed: false,
      active: true,
    });
    const parryRes = stepBullets(greenSim, {
      dtSec: STEP,
      boardRect: WAVE_BOARD_RECTS.GREEN,
      soulMode: 'GREEN',
      soulPos,
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 5,
      defenseBoostAmount: 0,
      save,
    });
    expect(parryRes.sfxEvents).toContain('SFX_SHIELD_PARRY');
    expect(parryRes.damageTaken).toBe(0);

    // Unshielded side hurts
    greenSim.bullets.push({
      id: 101,
      color: 'WHITE',
      shape: 'NOTE',
      pos: { x: 320, y: 317 }, // overlapping hurtbox from 'down'
      vel: { x: 0, y: -60 },
      radius: 5,
      damage: 5,
      grazed: false,
      active: true,
    });
    const unshieldedRes = stepBullets(greenSim, {
      dtSec: STEP,
      boardRect: WAVE_BOARD_RECTS.GREEN,
      soulMode: 'GREEN',
      soulPos,
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 5,
      defenseBoostAmount: 0,
      save,
    });
    expect(unshieldedRes.damageTaken).toBeGreaterThanOrEqual(1);

    // YELLOW blaster destroys breakable Furby target (+10 STYLE, SFX_FURBY_POP)
    const yellowSim = createBulletSimulationState();
    yellowSim.bullets.push({
      id: 102,
      color: 'WHITE',
      shape: 'FURBY',
      pos: { x: 320, y: 270 },
      vel: { x: 0, y: 0 },
      radius: 8,
      damage: 5,
      breakable: true,
      grazed: false,
      active: true,
    });
    const prevStyle = save.styleScore;
    const blasterRes = stepBullets(yellowSim, {
      dtSec: STEP,
      boardRect: WAVE_BOARD_RECTS.YELLOW,
      soulMode: 'YELLOW',
      soulPos,
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [
        {
          id: 1,
          pos: { x: 320, y: 270 },
          vel: { x: 0, y: -420 },
          radius: 4,
          active: true,
        },
      ],
      enemyAt: 5,
      defenseBoostAmount: 0,
      save,
    });
    expect(blasterRes.sfxEvents).toContain('SFX_FURBY_POP');
    expect(blasterRes.styleDelta).toBe(YELLOW_TARGET_STYLE_REWARD);
    expect(save.styleScore).toBe(prevStyle + YELLOW_TARGET_STYLE_REWARD);
    expect(yellowSim.bullets).toHaveLength(0);
  });

  it('sanitizes non-finite inputs in computeDirectHitDamage and clamps standalone stepBullets dtSec to MAX_FRAME_DT', () => {
    const save = makeSave({ lv: 1, armorId: 'ARMOR_CLASSIC_YOLO', hp: 20, maxHp: 20 });
    expect(computeDirectHitDamage(4, save, Number.NaN)).toBe(2);
    expect(computeDirectHitDamage(Number.NaN, save, Number.POSITIVE_INFINITY)).toBe(1);
    expect(computeDirectHitDamage(6, save, -5)).toBe(4);

    const sim = createBulletSimulationState();
    sim.bullets.push({
      id: 200,
      color: 'WHITE',
      shape: 'CIRCLE',
      pos: { x: 260, y: 315 },
      vel: { x: 120, y: 0 },
      radius: 4,
      damage: 4,
      grazed: false,
      active: true,
    });

    // Large stall (0.5s) MUST clamp internally to MAX_FRAME_DT (66.7ms) -> 120 * MAX_FRAME_DT = 8px
    stepBullets(sim, {
      dtSec: 0.5,
      boardRect: WAVE_BOARD_RECTS.RED,
      soulMode: 'RED',
      soulPos: { x: 320, y: 380 },
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 4,
      defenseBoostAmount: 0,
      save,
    });

    expect(sim.bullets[0]?.pos.x).toBeCloseTo(260 + 120 * MAX_FRAME_DT, 6);
  });

  it('retains 100% of generated wave bullets on Tick 1 across all 5 encounters and culls bullets only after exiting > 240 px beyond boardRect', () => {
    const scenarios: readonly {
      readonly enemyId: keyof typeof ENCOUNTERS;
      readonly turnIndex: number;
      readonly bossPhase: number;
      readonly errorStunned: boolean;
    }[] = [
      { enemyId: 'ENEMY_SKATER_MOLDSMAL', turnIndex: 0, bossPhase: 0, errorStunned: false },
      { enemyId: 'ENEMY_SKATER_MOLDSMAL', turnIndex: 1, bossPhase: 0, errorStunned: false },
      { enemyId: 'ENEMY_HYPER_FURBY', turnIndex: 0, bossPhase: 0, errorStunned: false },
      { enemyId: 'ENEMY_HYPER_FURBY', turnIndex: 1, bossPhase: 0, errorStunned: false },
      { enemyId: 'ENEMY_DJ_BLOOK', turnIndex: 0, bossPhase: 0, errorStunned: false },
      { enemyId: 'ENEMY_DJ_BLOOK', turnIndex: 1, bossPhase: 0, errorStunned: false },
      { enemyId: 'ENEMY_ERROR_SANS', turnIndex: 0, bossPhase: 0, errorStunned: false },
      { enemyId: 'ENEMY_ERROR_SANS', turnIndex: 1, bossPhase: 0, errorStunned: false },
      { enemyId: 'ENEMY_ERROR_SANS', turnIndex: 2, bossPhase: 0, errorStunned: false },
      { enemyId: 'ENEMY_ERROR_SANS', turnIndex: 0, bossPhase: 0, errorStunned: true },
      { enemyId: 'ENEMY_TRUE_FRESH', turnIndex: 0, bossPhase: 0, errorStunned: false },
      { enemyId: 'ENEMY_TRUE_FRESH', turnIndex: 1, bossPhase: 1, errorStunned: false },
      { enemyId: 'ENEMY_TRUE_FRESH', turnIndex: 2, bossPhase: 2, errorStunned: false },
      { enemyId: 'ENEMY_TRUE_FRESH', turnIndex: 3, bossPhase: 3, errorStunned: false },
    ];

    const seeds = [1, 42, 1995, 5150];
    for (const seed of seeds) {
      for (const s of scenarios) {
        const save = makeSave({ hp: 20, maxHp: 20 });
        const generated = generateEncounterWave({
          enemyId: s.enemyId,
          turnIndex: s.turnIndex,
          bossPhase: s.bossPhase,
          nextBulletId: 1,
          save,
          rng: makeRng(seed),
          errorStunned: s.errorStunned,
        });
        const spawnedCount = generated.wave.bullets.length;
        expect(spawnedCount).toBeGreaterThan(0);

        const sim = createBulletSimulationState();
        sim.bullets = generated.wave.bullets;
        stepBullets(sim, {
          dtSec: STEP,
          boardRect: generated.wave.boardRect,
          soulMode: generated.wave.soulMode,
          soulPos: {
            x: generated.wave.boardRect.x + generated.wave.boardRect.w / 2,
            y: generated.wave.boardRect.y + generated.wave.boardRect.h / 2,
          },
          soulVel: { x: 0, y: 0 },
          shieldFacing: 'up',
          playerShots: [],
          enemyAt: ENCOUNTERS[s.enemyId].at,
          defenseBoostAmount: 0,
          save,
        });

        expect(sim.bullets).toHaveLength(spawnedCount);
      }
    }

    // Verify bullets still deactivate once exiting > 240 px beyond boardRect
    const exitSave = makeSave({ hp: 20, maxHp: 20 });
    const exitSim = createBulletSimulationState();
    const redRect = WAVE_BOARD_RECTS.RED;
    exitSim.bullets.push(
      {
        id: 500,
        color: 'WHITE',
        shape: 'CIRCLE',
        pos: { x: redRect.x + redRect.w + 239, y: redRect.y + redRect.h / 2 },
        vel: { x: 0, y: 0 },
        radius: 6,
        damage: 4,
        grazed: false,
        active: true,
      },
      {
        id: 501,
        color: 'WHITE',
        shape: 'CIRCLE',
        pos: { x: redRect.x + redRect.w + 240, y: redRect.y + redRect.h / 2 },
        vel: { x: 120, y: 0 }, // steps to +242 > 240 margin -> culled
        radius: 6,
        damage: 4,
        grazed: false,
        active: true,
      },
      {
        id: 502,
        color: 'WHITE',
        shape: 'CIRCLE',
        pos: { x: redRect.x - 240, y: redRect.y + redRect.h / 2 },
        vel: { x: -120, y: 0 }, // steps to -242 < -240 margin -> culled
        radius: 6,
        damage: 4,
        grazed: false,
        active: true,
      },
    );
    stepBullets(exitSim, {
      dtSec: STEP,
      boardRect: redRect,
      soulMode: 'RED',
      soulPos: { x: 320, y: 315 },
      soulVel: { x: 0, y: 0 },
      shieldFacing: 'up',
      playerShots: [],
      enemyAt: 4,
      defenseBoostAmount: 0,
      save: exitSave,
    });
    expect(exitSim.bullets.map((b) => b.id)).toEqual([500]);
  });

  it('delivers live GREEN heal bullets to the SOUL (+HP, +5 mercy, SFX_HEAL) in DJ Blook (Turn 0 & Turn 1) and True!Fresh (Phase 3)', () => {
    const clearIntroAndLock = (
      engine: BattleEngine,
      save: ReturnType<typeof makeSave>,
      rng: ReturnType<typeof makeRng>,
    ): void => {
      for (let i = 0; i < 20; i += 1) {
        engine.update(STEP, makeInputSnapshot({}), save, rng);
        if (engine.getRenderSnapshot().phase === 'MENU_ROOT') break;
      }
      for (let i = 0; i < 6; i += 1) {
        engine.update(STEP, makeInputSnapshot({}), save, rng);
      }
    };

    const advanceToWave = (
      engine: BattleEngine,
      save: ReturnType<typeof makeSave>,
      rng: ReturnType<typeof makeRng>,
    ): void => {
      for (let i = 0; i < 60; i += 1) {
        const p = engine.getRenderSnapshot().phase;
        if (p === 'ENEMY_SPEECH_BUBBLE') {
          for (let k = 0; k < 6; k += 1) {
            engine.update(STEP, makeInputSnapshot({}), save, rng);
          }
          engine.update(STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), save, rng);
          continue;
        }
        if (p === 'ENEMY_BULLET_WAVE') {
          break;
        }
        engine.update(STEP, makeInputSnapshot({}), save, rng);
      }
    };

    // 1. ENEMY_DJ_BLOOK Turn 0 (GREEN) & Turn 1 (PURPLE)
    const blookEngine = new BattleEngine();
    const blookSave = makeSave({ hp: 12, maxHp: 20 });
    const blookRng = makeRng(5150);
    blookEngine.startEncounter('ENEMY_DJ_BLOOK', blookSave);
    clearIntroAndLock(blookEngine, blookSave, blookRng);

    blookEngine.selectMenuButton('ACT');
    blookEngine.selectSubmenuIndex(0); // ACT_CHECK (+0% mercy)
    blookEngine.update(STEP, makeInputSnapshot({}), blookSave, blookRng);
    advanceToWave(blookEngine, blookSave, blookRng);

    expect(blookEngine.getRenderSnapshot().soulMode).toBe('GREEN');
    expect(blookEngine.getRenderSnapshot().bullets.some((b) => b.color === 'GREEN')).toBe(true);

    let turn0Healed = false;
    for (let t = 0; t < 240; t += 1) {
      if (blookSave.hp < 10) {
        blookSave.hp = 12;
      }
      const prevHp = blookSave.hp;
      const prevMercy = blookEngine.getRenderSnapshot().enemyMercy;
      const res = blookEngine.update(STEP, makeInputSnapshot({}), blookSave, blookRng);
      if (res.sfxEvents.includes('SFX_HEAL')) {
        turn0Healed = true;
        expect(res.playerHp).toBe(prevHp + 2);
        expect(res.enemyMercy).toBe(prevMercy + 5);
        expect(blookEngine.getRenderSnapshot().popups.some((p) => p.text === '+2')).toBe(true);
      }
      if (res.phase === 'MENU_ROOT') {
        break;
      }
    }
    expect(turn0Healed).toBe(true);

    // Advance to Turn 1 (PURPLE)
    for (let i = 0; i < 6; i += 1) {
      blookEngine.update(STEP, makeInputSnapshot({}), blookSave, blookRng);
    }
    blookSave.hp = 10;
    blookEngine.selectMenuButton('ACT');
    blookEngine.selectSubmenuIndex(0); // ACT_CHECK (+0% mercy)
    blookEngine.update(STEP, makeInputSnapshot({}), blookSave, blookRng);
    advanceToWave(blookEngine, blookSave, blookRng);

    expect(blookEngine.getRenderSnapshot().soulMode).toBe('PURPLE');
    const purpleGreenBullet = blookEngine
      .getRenderSnapshot()
      .bullets.find((b) => b.color === 'GREEN');
    expect(purpleGreenBullet).toBeDefined();

    let turn1Healed = false;
    for (let t = 0; t < 240; t += 1) {
      const snap = blookEngine.getRenderSnapshot();
      const targetGreen = snap.bullets.find((b) => b.color === 'GREEN');
      const justPressed: ('UP' | 'DOWN')[] = [];
      if (targetGreen !== undefined) {
        if (targetGreen.pos.y < snap.soulPos.y - 2) {
          justPressed.push('UP');
        } else if (targetGreen.pos.y > snap.soulPos.y + 2) {
          justPressed.push('DOWN');
        }
      }
      if (blookSave.hp < 8) {
        blookSave.hp = 10;
      }
      const prevHp = blookSave.hp;
      const prevMercy = snap.enemyMercy;
      const res = blookEngine.update(STEP, makeInputSnapshot({ justPressed }), blookSave, blookRng);
      if (res.sfxEvents.includes('SFX_HEAL')) {
        turn1Healed = true;
        expect(res.playerHp).toBe(prevHp + 2);
        expect(res.enemyMercy).toBe(prevMercy + 5);
        expect(blookEngine.getRenderSnapshot().popups.some((p) => p.text === '+2')).toBe(true);
      }
      if (res.phase === 'MENU_ROOT') {
        break;
      }
    }
    expect(turn1Healed).toBe(true);

    // 2. ENEMY_TRUE_FRESH Phase 3 (GREEN)
    const tfEngine = new BattleEngine();
    const tfSave = makeSave({ weaponId: 'WEAPON_BOOMBOX_DECK', lv: 3, hp: 28, maxHp: 28 });
    const tfRng = makeRng(707);
    tfEngine.startEncounter('ENEMY_TRUE_FRESH', tfSave);
    clearIntroAndLock(tfEngine, tfSave, tfRng);

    // Push phases 0 -> 1 -> 2 -> 3 via FIGHT while enemyMercy remains 0
    for (let phaseTurn = 0; phaseTurn < 3; phaseTurn += 1) {
      tfEngine.selectMenuButton('FIGHT');
      tfEngine.selectSubmenuIndex(0);
      tfEngine.update(STEP, makeInputSnapshot({}), tfSave, tfRng);
      for (let i = 0; i < 120; i += 1) {
        const fb = tfEngine.getRenderSnapshot().fightBar;
        if (fb === null || fb.resolved) break;
        const nextBarX = fb.cursorX - fb.hits.length * 64;
        const hitSoon = Math.abs(nextBarX + 380 * STEP - 320) <= 10;
        tfEngine.update(
          STEP,
          makeInputSnapshot({ justPressed: hitSoon ? ['CONFIRM'] : [] }),
          tfSave,
          tfRng,
        );
      }
      for (let i = 0; i < 360; i += 1) {
        tfSave.hp = 28;
        const p = tfEngine.getRenderSnapshot().phase;
        if (p === 'ENEMY_SPEECH_BUBBLE') {
          for (let k = 0; k < 6; k += 1) {
            tfEngine.update(STEP, makeInputSnapshot({}), tfSave, tfRng);
          }
          tfEngine.update(STEP, makeInputSnapshot({ justPressed: ['CONFIRM'] }), tfSave, tfRng);
          continue;
        }
        tfEngine.update(STEP, makeInputSnapshot({}), tfSave, tfRng);
        if (tfEngine.getRenderSnapshot().phase === 'MENU_ROOT') {
          break;
        }
      }
      for (let k = 0; k < 6; k += 1) {
        tfEngine.update(STEP, makeInputSnapshot({}), tfSave, tfRng);
      }
    }

    expect(tfEngine.getExtendedSnapshot().bossPhase).toBe(3);
    expect(tfEngine.getRenderSnapshot().enemyMercy).toBe(0);
    tfSave.hp = 15;
    tfEngine.selectMenuButton('ACT');
    tfEngine.selectSubmenuIndex(0); // ACT_CHECK
    tfEngine.update(STEP, makeInputSnapshot({}), tfSave, tfRng);
    advanceToWave(tfEngine, tfSave, tfRng);

    expect(tfEngine.getRenderSnapshot().soulMode).toBe('GREEN');
    expect(tfEngine.getRenderSnapshot().bullets.some((b) => b.color === 'GREEN')).toBe(true);

    let tfPhase3Healed = false;
    for (let t = 0; t < 260; t += 1) {
      if (tfSave.hp < 10) {
        tfSave.hp = 15;
      }
      const prevHp = tfSave.hp;
      const prevMercy = tfEngine.getRenderSnapshot().enemyMercy;
      const res = tfEngine.update(STEP, makeInputSnapshot({}), tfSave, tfRng);
      if (res.sfxEvents.includes('SFX_HEAL')) {
        tfPhase3Healed = true;
        expect(res.playerHp).toBe(prevHp + 3);
        expect(res.enemyMercy).toBe(prevMercy + 5);
        expect(tfEngine.getRenderSnapshot().popups.some((p) => p.text === '+3')).toBe(true);
      }
      if (res.phase === 'MENU_ROOT') {
        break;
      }
    }
    expect(tfPhase3Healed).toBe(true);
  });
});
