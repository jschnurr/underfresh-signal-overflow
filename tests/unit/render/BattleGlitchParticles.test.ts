import { describe, expect, it } from 'vitest';
import type { BattleRenderSnapshot, BulletEntity, BulletShape } from '../../../src/types/combat.js';
import type {
  BulletColor,
  Direction,
  EnemyId,
  ShadeWord,
  SoulMode,
} from '../../../src/types/game.js';
import type { ParticleKind, ParticleSnapshot } from '../../../src/types/render.js';
import {
  BULLET_COLORS,
  ENEMY_IDS,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  SOUL_MODES,
} from '../../../src/engine/constants.js';
import {
  BATTLE_BUTTON_RECTS,
  Canvas2DRenderer,
  PALETTE,
  drawPixelText,
} from '../../../src/render/index.js';
import { createBaseViewState, createMockCanvas2D } from './mockCanvas.js';

const ALL_BULLET_SHAPES: readonly BulletShape[] = [
  'CIRCLE',
  'RECT',
  'STRING',
  'FURBY',
  'NOTE',
  'BONE',
];

const ALL_PARTICLE_KINDS: readonly ParticleKind[] = [
  'FRESH_POOF',
  'SKATE_SPARK',
  'FIREFLY',
  'GLITCH_SNOW',
  'CONFETTI',
  'SOUL_SHARD',
];

function createBaseBattleSnapshot(overrides?: Partial<BattleRenderSnapshot>): BattleRenderSnapshot {
  return {
    phase: 'ENEMY_BULLET_WAVE',
    enemyId: 'ENEMY_SKATER_MOLDSMAL',
    enemyName: '90s Skater Moldsmal',
    enemyHp: 30,
    enemyMaxHp: 40,
    enemyMercy: 50,
    canSpare: false,
    enemyShakeOffset: { x: 0, y: 0 },
    enemySpeechBubble: 'totally gnarly wave, brah!',
    boardRect: { x: 220, y: 245, w: 200, h: 140 },
    soulMode: 'RED',
    soulPos: { x: 320, y: 315 },
    soulVel: { x: 0, y: 0 },
    soulInvTicks: 0,
    shieldFacing: 'up',
    purpleTrackYs: [275, 315, 355],
    bullets: [],
    fightBar: null,
    popups: [{ text: 'GRAZE +5', x: 320, y: 270, color: '#00F5D4', ticksRemaining: 12 }],
    menuCursor: 0,
    submenuCursor: 0,
    menuText: '* Fresh busts a radical move!',
    karma: 0,
    ...overrides,
  };
}

describe('BattleRenderer, GlitchFX & Particles', () => {
  it('renders all 5 canonical EnemyIds and all 5 SoulModes including 4-way GREEN shield and PURPLE tracks', () => {
    const renderer = new Canvas2DRenderer();
    expect(ENEMY_IDS).toHaveLength(5);
    expect(SOUL_MODES).toHaveLength(5);
    expect(BATTLE_BUTTON_RECTS).toHaveLength(4);

    for (const enemyId of ENEMY_IDS) {
      const c = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      renderer.renderFrame(
        c.ctx,
        createBaseViewState({
          appMode: 'BATTLE',
          battle: createBaseBattleSnapshot({ enemyId }),
        }),
      );
      expect(c.countNonBlackPixels()).toBeGreaterThan(400);
    }

    const modeHashes = new Set<string>();
    for (const soulMode of SOUL_MODES) {
      const c = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      renderer.renderFrame(
        c.ctx,
        createBaseViewState({
          appMode: 'BATTLE',
          battle: createBaseBattleSnapshot({ soulMode, soulInvTicks: 10 }),
        }),
      );
      modeHashes.add(c.regionHash(224, 249, 192, 132));
    }
    expect(modeHashes.size).toBe(5);

    // GREEN shield changes facing pixels cleanly across up/down/left/right.
    const shieldHashes = new Set<string>();
    const dirs: readonly Direction[] = ['up', 'down', 'left', 'right'];
    for (const dir of dirs) {
      const c = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      renderer.renderFrame(
        c.ctx,
        createBaseViewState({
          appMode: 'BATTLE',
          battle: createBaseBattleSnapshot({ soulMode: 'GREEN', shieldFacing: dir }),
        }),
      );
      shieldHashes.add(c.regionHash(296, 290, 48, 48));
    }
    expect(shieldHashes.size).toBe(4);
  });

  it('renders all 5 BulletColors across all 6 BulletShapes clipped inside boardRect', () => {
    const renderer = new Canvas2DRenderer();
    expect(BULLET_COLORS).toHaveLength(5);
    expect(ALL_BULLET_SHAPES).toHaveLength(6);

    const bullets: BulletEntity[] = [];
    let id = 1;
    for (const color of BULLET_COLORS) {
      for (const shape of ALL_BULLET_SHAPES) {
        bullets.push({
          id,
          color,
          shape,
          pos: { x: 245 + ((id - 1) % 6) * 28, y: 265 + Math.floor((id - 1) / 6) * 20 },
          vel: { x: 0, y: 1 },
          radius: 5,
          size: { x: 10, y: 10 },
          damage: 4,
          grazed: false,
          active: true,
        });
        id += 1;
      }
    }

    // Add one off-board bullet that should be strictly clipped out of surrounding HUD.
    bullets.push({
      id: 999,
      color: 'WHITE',
      shape: 'RECT',
      pos: { x: 20, y: 300 },
      vel: { x: 0, y: 0 },
      size: { x: 30, y: 30 },
      damage: 4,
      grazed: false,
      active: true,
    });

    const c = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      c.ctx,
      createBaseViewState({
        appMode: 'BATTLE',
        battle: createBaseBattleSnapshot({ bullets }),
      }),
    );

    // Off-board region around (20, 300) remains solid black (clipped).
    expect(c.regionStats(12, 292, 16, 16).nonBlackPixels).toBe(0);
    // Inside boardRect has vibrant multicolored pixels.
    expect(c.regionStats(226, 250, 188, 130).uniqueColors).toBeGreaterThanOrEqual(6);
  });

  it('renders FIGHT timing bar (1-3 bars, crit, miss), KARMA HP bar, and yellow vs pink spareColor highlight', () => {
    const renderer = new Canvas2DRenderer();

    for (const barCount of [1, 2, 3] as const) {
      const c = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      renderer.renderFrame(
        c.ctx,
        createBaseViewState({
          appMode: 'BATTLE',
          battle: createBaseBattleSnapshot({
            phase: 'FIGHT_TIMING_BAR',
            boardRect: { x: 32, y: 245, w: 575, h: 140 },
            fightBar: {
              active: true,
              barCount,
              cursorX: 320,
              speedPxPerSec: 360,
              centerX: 320,
              halfWidth: 240,
              hits: [318],
              missed: false,
              resolved: true,
              totalDamage: 42,
              isCrit: true,
            },
          }),
        }),
      );
      expect(c.regionStats(60, 250, 500, 120).nonBlackPixels).toBeGreaterThan(200);
    }

    // KARMA bar shifts HP pixels purple (#B829FF).
    const karmaCanvas = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      karmaCanvas.ctx,
      createBaseViewState({
        appMode: 'BATTLE',
        battle: createBaseBattleSnapshot({ karma: 6 }),
      }),
    );
    const hpBarPixel = karmaCanvas.readPixel(300, 408); // upper HP segment in KARMA zone
    expect(hpBarPixel[2]).toBeGreaterThan(150); // purple/blue component present

    // spareColor 'yellow' vs 'pink' changes MERCY button pixels when canSpare === true.
    const mercyYellow = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      mercyYellow.ctx,
      createBaseViewState({
        appMode: 'BATTLE',
        settings: { crt: false, shake: true, reducedMotion: false, spareColor: 'yellow' },
        battle: createBaseBattleSnapshot({ phase: 'MENU_ROOT', canSpare: true, enemyMercy: 100 }),
      }),
    );
    const mercyPink = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      mercyPink.ctx,
      createBaseViewState({
        appMode: 'BATTLE',
        settings: { crt: false, shake: true, reducedMotion: false, spareColor: 'pink' },
        battle: createBaseBattleSnapshot({ phase: 'MENU_ROOT', canSpare: true, enemyMercy: 100 }),
      }),
    );
    expect(mercyYellow.regionHash(487, 430, 112, 40)).not.toBe(
      mercyPink.regionHash(487, 430, 112, 40),
    );
  });

  it('renders all 6 ParticleKinds and censorFlashTicks under both reducedMotion=false and reducedMotion=true', () => {
    const renderer = new Canvas2DRenderer();
    expect(ALL_PARTICLE_KINDS).toHaveLength(6);

    const particles: ParticleSnapshot[] = ALL_PARTICLE_KINDS.map((kind, idx) => ({
      id: idx + 1,
      kind,
      x: 80 + idx * 90,
      y: 220,
      vx: 0,
      vy: 0,
      size: 14,
      color: '#00F5D4',
      alpha: 1,
      text: kind === 'FRESH_POOF' ? 'FRESH POOF' : undefined,
    }));

    const activeFx = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      activeFx.ctx,
      createBaseViewState({
        particles,
        glitch: { intensity: 0.75, censorFlashTicks: 10, sliceSeed: 7 },
        settings: { crt: true, shake: true, reducedMotion: false, spareColor: 'yellow' },
      }),
    );
    expect(activeFx.countNonBlackPixels()).toBeGreaterThan(500);

    const calmFx = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      calmFx.ctx,
      createBaseViewState({
        particles,
        glitch: { intensity: 0.75, censorFlashTicks: 10, sliceSeed: 7 },
        settings: { crt: true, shake: true, reducedMotion: true, spareColor: 'yellow' },
      }),
    );
    expect(calmFx.regionHash(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT)).not.toBe(
      activeFx.regionHash(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT),
    );
  });

  it('sanitizes NaN and Infinity numeric inputs in BattleRenderer without leaking NAN bitmap text or collapsing HP bars', () => {
    const renderer = new Canvas2DRenderer();
    const nanCanvas = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    const basePlayer = createBaseViewState().player;

    renderer.renderFrame(
      nanCanvas.ctx,
      createBaseViewState({
        appMode: 'BATTLE',
        player: {
          ...basePlayer,
          lv: Number.NaN,
          hp: Number.NaN,
          maxHp: Number.NaN,
        },
        battle: createBaseBattleSnapshot({
          phase: 'FIGHT_TIMING_BAR',
          boardRect: { x: 32, y: 245, w: 575, h: 140 },
          enemyHp: Number.NaN,
          enemyMaxHp: Number.NaN,
          enemyMercy: Number.NaN,
          karma: Number.NaN,
          fightBar: {
            active: true,
            barCount: 2,
            cursorX: 320,
            speedPxPerSec: 360,
            centerX: 320,
            halfWidth: 240,
            hits: [318],
            missed: false,
            resolved: true,
            totalDamage: Number.NaN,
            isCrit: false,
          },
        }),
      }),
    );

    // Reference canvas with literal "NAN" strings to confirm zero "NAN" bitmap match.
    const nanLeakRef = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    nanLeakRef.ctx.fillStyle = PALETTE.bgBattle;
    nanLeakRef.ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawPixelText(nanLeakRef.ctx, 'FRESH  LV NAN', 40, 405, 1, PALETTE.white, 'left');
    drawPixelText(nanLeakRef.ctx, 'NAN / NAN', 342, 405, 1, PALETTE.white, 'left');
    drawPixelText(nanLeakRef.ctx, 'NAN DMG', 320, 249, 1, PALETTE.cyan, 'center');

    expect(nanCanvas.regionHash(40, 405, 96, 9)).not.toBe(nanLeakRef.regionHash(40, 405, 96, 9));
    expect(nanCanvas.regionHash(342, 405, 72, 9)).not.toBe(nanLeakRef.regionHash(342, 405, 72, 9));
    expect(nanCanvas.regionHash(280, 249, 80, 9)).not.toBe(nanLeakRef.regionHash(280, 249, 80, 9));

    // Reference canvas with sanitized fallback strings ("FRESH  LV 1", "0 / 20", "0 DMG").
    const cleanRef = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    cleanRef.ctx.fillStyle = PALETTE.bgBattle;
    cleanRef.ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawPixelText(cleanRef.ctx, 'FRESH  LV 1', 40, 405, 1, PALETTE.white, 'left');
    drawPixelText(cleanRef.ctx, '0 / 20', 342, 405, 1, PALETTE.white, 'left');
    drawPixelText(cleanRef.ctx, '0 DMG', 320, 249, 1, PALETTE.cyan, 'center');

    expect(nanCanvas.regionHash(40, 405, 80, 9)).toBe(cleanRef.regionHash(40, 405, 80, 9));
    expect(nanCanvas.regionHash(342, 405, 48, 9)).toBe(cleanRef.regionHash(342, 405, 48, 9));
    expect(nanCanvas.regionHash(296, 249, 48, 9)).toBe(cleanRef.regionHash(296, 249, 48, 9));

    // Infinity karma does not collapse the yellow HP bar.
    const infKarmaCanvas = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    renderer.renderFrame(
      infKarmaCanvas.ctx,
      createBaseViewState({
        appMode: 'BATTLE',
        player: { ...basePlayer, hp: 20, maxHp: 20 },
        battle: createBaseBattleSnapshot({ karma: Number.POSITIVE_INFINITY }),
      }),
    );
    expect(infKarmaCanvas.readPixel(250, 408)).toEqual([255, 230, 0, 255]);
  });

  it('guards BattleRenderer and Particles against runtime null, undefined, and non-string poison fields without throwing', () => {
    const renderer = new Canvas2DRenderer();
    const c = createMockCanvas2D(LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const poisonedBullets: BulletEntity[] = [
      {
        id: 1,
        color: null as unknown as BulletColor,
        shape: 'CIRCLE',
        pos: { x: 300, y: 300 },
        vel: { x: 0, y: 0 },
        damage: 1,
        grazed: false,
        active: true,
      },
    ];

    const poisonedParticles: ParticleSnapshot[] = [
      {
        id: Number.NaN,
        kind: 'FRESH_POOF',
        x: 100,
        y: 100,
        vx: 0,
        vy: 0,
        size: 12,
        color: null as unknown as string,
        alpha: 1,
        text: 123 as unknown as string,
      },
    ];

    for (const phase of ['MENU_ROOT', 'ENEMY_BULLET_WAVE'] as const) {
      c.ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      expect(() =>
        renderer.renderFrame(
          c.ctx,
          createBaseViewState({
            appMode: 'BATTLE',
            tick: Number.NaN,
            shadesWord: null as unknown as ShadeWord,
            particles: poisonedParticles,
            battle: createBaseBattleSnapshot({
              phase,
              enemyId: null as unknown as EnemyId,
              enemyName: null as unknown as string,
              enemySpeechBubble: undefined as unknown as string | null,
              menuText: null as unknown as string,
              soulMode: null as unknown as SoulMode,
              bullets: poisonedBullets,
              popups: [
                {
                  text: null as unknown as string,
                  x: 320,
                  y: 270,
                  color: null as unknown as string,
                  ticksRemaining: 5,
                },
              ],
            }),
          }),
        ),
      ).not.toThrow();
      expect(c.countNonBlackPixels()).toBeGreaterThan(200);
    }
  });
});
