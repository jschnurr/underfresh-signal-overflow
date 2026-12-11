import { describe, expect, it } from 'vitest';
import type { PortraitExpression, ShadeWord, SpeakerId } from '../../../src/types/game.js';
import type { WorldEntitySnapshot } from '../../../src/types/world.js';
import { SHADE_WORDS, SPEAKER_IDS } from '../../../src/engine/constants.js';
import { CHARACTERS } from '../../../src/lore/characters.js';
import {
  Canvas2DRenderer,
  PORTRAIT_SIZE,
  SPEAKER_DEFAULT_EXPR,
  drawEnemyBattleSprite,
  drawFreshOverworldSprite,
  drawNpcOverworldSprite,
  drawPixelText,
  drawPortrait,
  drawShadeLensWord,
  measurePixelText,
} from '../../../src/render/index.js';
import { createMockCanvas2D } from './mockCanvas.js';

const ALL_EXPRESSIONS: readonly PortraitExpression[] = [
  'chill_yolo',
  'hype_rad',
  'smug_troll',
  'censor_alert',
  'genuine_laugh',
  'shaken_wait',
  'true_fresh_crack',
  'unmasked_soft',
  'scowling_glitch',
  'blind_error_crash',
  'squinting_red_glasses',
  'panicked_backpedal',
  'weary_smile',
  'serious_warn',
  'soft_chuckle',
  'glitch_flare',
  'starry_hyped',
  'vial_sipping',
  'blank_white_eyes',
  'puking_ink',
  'fresh_ink_booyah',
  'booyah_spray',
  'parasite_silhouette',
  'proud_pose',
  'shocked_jawdrop',
  'spaghetti_chef',
  'supportive_hug',
  'warm_porch_smile',
  'dad_pun_wink',
  'proud_squint',
  'grill_apron_care',
  'unmasked_embrace_gentle',
  'neutral',
  'happy',
  'shocked',
  'glitch',
  'warm',
];

describe('Portraits & ShadeWord Visor Rendering', () => {
  it('renders crisp 112x112 portraits across all 18 SpeakerIds and all 37 PortraitExpressions', () => {
    const renderer = new Canvas2DRenderer();
    expect(SPEAKER_IDS).toHaveLength(18);
    expect(ALL_EXPRESSIONS).toHaveLength(37);

    const c = createMockCanvas2D(PORTRAIT_SIZE, PORTRAIT_SIZE);

    for (const speaker of SPEAKER_IDS) {
      c.ctx.clearRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
      c.ctx.imageSmoothingEnabled = true;
      renderer.drawPortrait(c.ctx, speaker, SPEAKER_DEFAULT_EXPR[speaker], 'YOLO', 8);
      expect(c.ctx.imageSmoothingEnabled).toBe(false);
      expect(c.countNonBlackPixels()).toBeGreaterThan(250);
    }

    // Exercise every single character profile's declared portrait expressions.
    for (const char of Object.values(CHARACTERS)) {
      for (const expr of char.portraits) {
        c.ctx.clearRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
        drawPortrait(c.ctx, char.defaultVoiceId, expr, 'RAD!', 12);
        expect(c.countNonBlackPixels()).toBeGreaterThan(250);
      }
    }

    // Exercise all 37 expressions cleanly on Fresh without throwing.
    for (const expr of ALL_EXPRESSIONS) {
      c.ctx.clearRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
      expect(() => drawPortrait(c.ctx, 'FRESH', expr, 'YOLO', 4)).not.toThrow();
      expect(c.countNonBlackPixels()).toBeGreaterThan(250);
    }
  });

  it('produces unique bitmap pixels inside Fresh visor band for all 21 ShadeWord tokens', () => {
    expect(SHADE_WORDS).toHaveLength(21);
    const visorHashes = new Set<string>();
    const c = createMockCanvas2D(PORTRAIT_SIZE, PORTRAIT_SIZE);

    for (const word of SHADE_WORDS) {
      c.ctx.clearRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
      drawPortrait(c.ctx, 'FRESH', 'chill_yolo', word, 0);
      const hash = c.regionHash(20, 40, 72, 22);
      visorHashes.add(hash);
    }

    expect(visorHashes.size).toBe(21);
  });

  it('keeps all 21 ShadeWords (including STAHP, YIKES, [OFF], [STATIC]) strictly inside lenses with zero bridge or rim bleed', () => {
    const geometries = [
      { sx: 20, sy: 40, sw: 72, sh: 22 },
      { sx: 22, sy: 76, sw: 68, sh: 22 },
      { sx: 52, sy: 42, sw: 42, sh: 18 },
      { sx: 30, sy: 30, sw: 42, sh: 16 },
    ] as const;

    const c = createMockCanvas2D(PORTRAIT_SIZE, PORTRAIT_SIZE);
    const pixels = c.pixels;

    for (const g of geometries) {
      const bridgeW = Math.max(4, Math.round(g.sw * 0.08));
      const lensW = Math.floor((g.sw - bridgeW - 6) / 2);
      const leftLensX = g.sx + 2;
      const rightLensX = leftLensX + lensW + bridgeW + 2;

      const checkBlackOpaque = (x: number, y: number, bleeds: string[]): void => {
        const idx = (y * PORTRAIT_SIZE + x) * 4;
        const r = pixels[idx] ?? 0;
        const gCh = pixels[idx + 1] ?? 0;
        const b = pixels[idx + 2] ?? 0;
        const a = pixels[idx + 3] ?? 0;
        if (r !== 0 || gCh !== 0 || b !== 0 || a !== 255) {
          bleeds.push(`(${x},${y})=[${r},${gCh},${b},${a}]`);
        }
      };

      for (const word of SHADE_WORDS) {
        for (const [tick, reducedMotion] of [
          [0, false],
          [4, true],
        ] as const) {
          c.ctx.clearRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
          drawShadeLensWord(c.ctx, word, g.sx, g.sy, g.sw, g.sh, tick, reducedMotion);

          const bleeds: string[] = [];

          // Top and bottom black rims must remain pure #000000.
          for (let x = g.sx; x < g.sx + g.sw; x += 1) {
            for (const y of [g.sy, g.sy + 1, g.sy + g.sh - 2, g.sy + g.sh - 1]) {
              checkBlackOpaque(x, y, bleeds);
            }
          }

          // Left outer rim, central bridge, and right outer rim must remain pure #000000.
          for (let y = g.sy; y < g.sy + g.sh; y += 1) {
            for (let x = g.sx; x < leftLensX; x += 1) {
              checkBlackOpaque(x, y, bleeds);
            }
            for (let x = leftLensX + lensW; x < rightLensX; x += 1) {
              checkBlackOpaque(x, y, bleeds);
            }
            for (let x = rightLensX + lensW; x < g.sx + g.sw; x += 1) {
              checkBlackOpaque(x, y, bleeds);
            }
          }

          expect(bleeds).toEqual([]);
        }
      }
    }

    // ENEMY_TRUE_FRESH widened 42px visor renders '[STATIC]' without bridge bleed.
    const enemyCanvas = createMockCanvas2D(640, 480);
    drawEnemyBattleSprite(enemyCanvas.ctx, 'ENEMY_TRUE_FRESH', 320, 126, 0, 0, 0.25, 0, 0, true);
    // Visor at (318, 82, 42, 16) -> bridge spans x: 336..341, y: 82..97.
    const enemyBridgeBleeds: string[] = [];
    for (let y = 82; y < 98; y += 1) {
      for (let x = 336; x < 342; x += 1) {
        const [r, gCh, b, a] = enemyCanvas.readPixel(x, y);
        if (r !== 0 || gCh !== 0 || b !== 0 || a !== 255) {
          enemyBridgeBleeds.push(`(${x},${y})=[${r},${gCh},${b},${a}]`);
        }
      }
    }
    expect(enemyBridgeBleeds).toEqual([]);
  });

  it('visibly differentiates signature character states, avoids unmasked_soft smile/lens collision, places genuine_laugh rib hands, and separates all 4 GENO expressions', () => {
    const renderHash = (
      speaker: SpeakerId,
      expr: PortraitExpression,
      shade: ShadeWord,
      tick = 4,
    ): string => {
      const c = createMockCanvas2D(PORTRAIT_SIZE, PORTRAIT_SIZE);
      drawPortrait(c.ctx, speaker, expr, shade, tick);
      return c.regionHash(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
    };

    const freshChill = renderHash('FRESH', 'chill_yolo', 'YOLO');
    const freshLaugh = renderHash('FRESH', 'genuine_laugh', 'HAHA');
    const freshCrack = renderHash('FRESH', 'true_fresh_crack', '[STATIC]');
    const freshSoft = renderHash('FRESH', 'unmasked_soft', '[OFF]');
    expect(new Set([freshChill, freshLaugh, freshCrack, freshSoft]).size).toBe(4);

    // unmasked_soft keeps nose & #0B0714 smile cleanly above lowered shades (y: 76..98) with zero collision.
    for (const word of ['LUVU', 'THX', 'REAL', 'STAHP', '[OFF]'] as const) {
      const soft = createMockCanvas2D(PORTRAIT_SIZE, PORTRAIT_SIZE);
      drawPortrait(soft.ctx, 'FRESH', 'unmasked_soft', word, 0);
      expect(soft.readPixel(55, 56)).toEqual([11, 7, 20, 255]); // nose
      expect(soft.readPixel(55, 65)).toEqual([11, 7, 20, 255]); // smile center
      expect(soft.readPixel(42, 63)).toEqual([11, 7, 20, 255]); // left smile corner
      expect(soft.readPixel(69, 63)).toEqual([11, 7, 20, 255]); // right smile corner
      for (let x = 22; x < 90; x += 1) {
        expect(soft.readPixel(x, 76)).toEqual([0, 0, 0, 255]); // top rim untouched
        expect(soft.readPixel(x, 97)).toEqual([0, 0, 0, 255]); // bottom rim untouched
      }
      for (let y = 76; y < 98; y += 1) {
        for (let x = 52; x < 59; x += 1) {
          expect(soft.readPixel(x, y)).toEqual([0, 0, 0, 255]); // bridge untouched
        }
      }
    }

    // genuine_laugh places skeletal hands clutching torso/ribs (x ~ 26..42 & 70..86, y ~ 82..102)
    // and cyan laugh tears at outer corners of shades (x ~ 16..22 & 90..96, y ~ 46..56).
    const laughCanvas = createMockCanvas2D(PORTRAIT_SIZE, PORTRAIT_SIZE);
    drawPortrait(laughCanvas.ctx, 'FRESH', 'genuine_laugh', 'HAHA', 0);
    expect(laughCanvas.readPixel(30, 90)).toEqual([255, 255, 255, 255]); // left rib-clutching hand
    expect(laughCanvas.readPixel(78, 90)).toEqual([255, 255, 255, 255]); // right rib-clutching hand
    expect(laughCanvas.readPixel(16, 74)).toEqual([0, 0, 0, 255]); // outer left shoulder clean
    expect(laughCanvas.readPixel(94, 74)).toEqual([0, 0, 0, 255]); // outer right shoulder clean
    expect(laughCanvas.readPixel(18, 48)).toEqual([0, 245, 212, 255]); // left cyan tear
    expect(laughCanvas.readPixel(92, 48)).toEqual([0, 245, 212, 255]); // right cyan tear

    const errCrash = renderHash('ERROR', 'blind_error_crash', 'YOLO');
    const errGlasses = renderHash('ERROR', 'squinting_red_glasses', 'YOLO');
    expect(errCrash).not.toBe(errGlasses);

    const inkBlank = renderHash('INK', 'blank_white_eyes', 'YOLO');
    const inkStarry = renderHash('INK', 'starry_hyped', 'YOLO');
    expect(inkBlank).not.toBe(inkStarry);

    // All 4 GENO expressions render distinct bitmaps across ticks.
    for (const tick of [0, 4]) {
      const genoHashes = CHARACTERS.GENO.portraits.map((expr) =>
        renderHash('GENO', expr, 'YOLO', tick),
      );
      expect(new Set(genoHashes).size).toBe(4);
    }

    // Pops (DAD) retains warm amber hearth balance (R > B) across all 5 expressions.
    for (const dadExpr of CHARACTERS.DAD.portraits) {
      const c = createMockCanvas2D(PORTRAIT_SIZE, PORTRAIT_SIZE);
      drawPortrait(c.ctx, 'DAD', dadExpr, 'THX', 6);
      const stats = c.regionStats(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
      expect(stats.meanR).toBeGreaterThan(stats.meanB);
    }
  });

  it('safely falls back for unrecognized runtime speaker, expression, or shadeWord inputs without throwing or printing undefined', () => {
    const c = createMockCanvas2D(PORTRAIT_SIZE, PORTRAIT_SIZE);
    expect(() =>
      drawPortrait(
        c.ctx,
        'UNKNOWN_SPEAKER' as SpeakerId,
        'NON_EXISTENT_EXPR' as PortraitExpression,
        'WUT_BAD' as ShadeWord,
        0,
      ),
    ).not.toThrow();
    expect(c.countNonBlackPixels()).toBeGreaterThan(150);
    for (const call of c.textCalls) {
      expect(call.text.toLowerCase()).not.toContain('undefined');
    }
  });

  it('guards drawShadeLensWord, drawPixelText, measurePixelText, and overworld sprites against runtime null, undefined, and non-string poison', () => {
    const c = createMockCanvas2D(PORTRAIT_SIZE, PORTRAIT_SIZE);

    for (const poison of [null, undefined, 123, { bad: true }] as const) {
      const strPoison = poison as unknown as string;
      const shadePoison = poison as unknown as ShadeWord;

      expect(() => measurePixelText(strPoison, Number.NaN, false)).not.toThrow();
      expect(measurePixelText(strPoison, Number.NaN, false)).toBe(0);

      expect(() =>
        drawPixelText(c.ctx, strPoison, 10, 10, Number.NaN, strPoison, 'left', false),
      ).not.toThrow();

      c.ctx.clearRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
      expect(() =>
        drawShadeLensWord(c.ctx, shadePoison, 20, 40, 72, 22, Number.NaN, false),
      ).not.toThrow();
      // Falls back to YOLO (#FFE600 left / #00F5D4 right lenses inside black frame).
      expect(c.readPixel(20, 40)).toEqual([0, 0, 0, 255]);
      expect(c.countNonBlackPixels()).toBeGreaterThan(100);

      c.ctx.clearRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
      expect(() =>
        drawFreshOverworldSprite(
          c.ctx,
          56,
          64,
          {
            z: Number.NaN,
            facing: 'down',
            moveState: 'WALK_IDLE',
            isSkating: false,
            maskCrack: Number.NaN,
            unmaskedOnPorch: false,
            invFlash: false,
            shadesWord: shadePoison,
          },
          Number.NaN,
          false,
        ),
      ).not.toThrow();
      expect(c.countNonBlackPixels()).toBeGreaterThan(100);

      const poisonedEntity: WorldEntitySnapshot = {
        id: strPoison,
        kind: 'NPC',
        label: strPoison,
        spriteKey: strPoison,
        x: 56,
        y: 64,
        w: 24,
        h: 24,
        facing: 'down',
        highlighted: false,
      };
      c.ctx.clearRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
      expect(() =>
        drawNpcOverworldSprite(c.ctx, poisonedEntity, 56, 64, Number.NaN, false),
      ).not.toThrow();
      expect(c.countNonBlackPixels()).toBeGreaterThan(100);
    }
  });
});
