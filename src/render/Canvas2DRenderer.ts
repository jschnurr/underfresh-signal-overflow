import type { PortraitExpression, ShadeWord, SpeakerId } from '../types/game.js';
import type { IRenderer, RenderViewState } from '../types/render.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../engine/constants.js';
import { drawCanvasBorder } from './Borders.js';
import { applyPostSceneGlitch, applyPreSceneGlitch, drawCrtScanlines } from './GlitchFX.js';
import { renderParticles } from './Particles.js';
import {
  PALETTE,
  asSafeTick,
  clampInt,
  drawFreshOverworldSprite,
  drawPixelText,
  drawShadeLensWord,
  drawSoulHeart,
  px,
} from './PixelSprites.js';
import { drawPortrait } from './Portraits.js';
import { renderBattle } from './BattleRenderer.js';
import { renderDadPorchHangout, renderOverworld } from './WorldRenderer.js';

function renderBootScene(ctx: CanvasRenderingContext2D, viewState: RenderViewState): void {
  ctx.fillStyle = PALETTE.bgNight;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const safeTick = asSafeTick(viewState.tick);
  const bob = viewState.settings.reducedMotion ? 0 : Math.round(Math.sin(safeTick * 0.12) * 4);
  ctx.fillStyle = PALETTE.magenta;
  ctx.fillRect(284, 186 + bob, 72, 46);
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(294, 194 + bob, 52, 16);
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillRect(300, 214 + bob, 12, 12);
  ctx.fillRect(328, 214 + bob, 12, 12);

  drawPixelText(ctx, 'TUNING RAD FREQUENCIES...', 320, 256, 1, PALETTE.cyan, 'center');
}

function renderTitleScene(ctx: CanvasRenderingContext2D, viewState: RenderViewState): void {
  ctx.fillStyle = PALETTE.bgNight;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const safeTick = asSafeTick(viewState.tick);
  const drift = viewState.settings.reducedMotion ? 0 : Math.floor(safeTick * 0.5) % 40;
  const confetti = [PALETTE.cyan, PALETTE.magenta, PALETTE.yellow, PALETTE.purple] as const;

  for (let i = 0; i < 20; i += 1) {
    ctx.fillStyle = confetti[i % confetti.length] ?? PALETTE.cyan;
    const tx = (44 + i * 97 + drift) % (LOGICAL_WIDTH - 64);
    const ty = 24 + ((i * 61) % (LOGICAL_HEIGHT - 64));
    ctx.fillRect(tx, ty, 10, 4);
    ctx.fillRect(tx + 3, ty - 3, 4, 10);
  }

  // Title header
  drawPixelText(ctx, 'UNDERFRESH // SIGNAL OVERFLOW', 320, 48, 2, PALETTE.cyan, 'center');
  drawPixelText(ctx, '90s RADICAL SKATE RPG', 320, 76, 1, PALETTE.magenta, 'center');

  // Centered Fresh showcase sprite & large shade emblem
  const bob = viewState.settings.reducedMotion ? 0 : Math.round(Math.sin(safeTick * 0.08) * 3);
  drawShadeLensWord(
    ctx,
    viewState.shadesWord,
    248,
    118 + bob,
    144,
    38,
    safeTick,
    viewState.settings.reducedMotion,
  );
  drawFreshOverworldSprite(
    ctx,
    320,
    244 + bob,
    {
      z: 0,
      facing: 'down',
      moveState: 'SKATE_CRUISE',
      isSkating: true,
      maskCrack: 0,
      unmaskedOnPorch: false,
      invFlash: false,
      shadesWord: viewState.shadesWord,
    },
    viewState.tick,
    viewState.settings.reducedMotion,
  );
}

function renderHostIntroScene(ctx: CanvasRenderingContext2D, viewState: RenderViewState): void {
  ctx.fillStyle = '#08020D';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const safeTick = asSafeTick(viewState.tick);
  const progress = Math.min(1, Math.max(0, (safeTick % 240) / 180));
  const parasiteY = viewState.settings.reducedMotion ? 156 : px(64 + progress * 96);

  // Descending purple 4-tentacle star-parasite
  ctx.fillStyle = PALETTE.purple;
  ctx.fillRect(284, parasiteY, 72, 26);
  ctx.fillRect(268, parasiteY + 12, 16, 32);
  ctx.fillRect(356, parasiteY + 12, 16, 32);
  ctx.fillStyle = PALETTE.yellow;
  ctx.fillRect(314, parasiteY + 8, 12, 10);
  ctx.fillStyle = PALETTE.crimson;
  ctx.fillRect(318, parasiteY + 11, 4, 4);

  // Host Sans skull + sliding shades
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(280, 194, 80, 62);
  drawShadeLensWord(
    ctx,
    viewState.shadesWord,
    274,
    212,
    92,
    24,
    viewState.tick,
    viewState.settings.reducedMotion,
  );
  drawPixelText(ctx, 'SIGNAL LINKED...', 320, 290, 1, PALETTE.purple, 'center');
}

function renderArchiveOrSettingsScene(
  ctx: CanvasRenderingContext2D,
  viewState: RenderViewState,
): void {
  renderOverworld(ctx, viewState);
  ctx.fillStyle = 'rgba(8, 5, 18, 0.72)';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Twin spinning cassette reels at top-right corner
  const rx1 = 508;
  const rx2 = 556;
  const ry = 82;
  ctx.fillStyle = '#1E1B4B';
  ctx.fillRect(482, 56, 100, 54);
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2;
  ctx.strokeRect(482, 56, 100, 54);

  const safeTick = asSafeTick(viewState.tick);
  const spokePhase = viewState.settings.reducedMotion ? 0 : Math.floor(safeTick / 6) % 2;
  for (const cx of [rx1, rx2]) {
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(cx - 10, ry - 10, 20, 20);
    ctx.fillStyle = PALETTE.magenta;
    if (spokePhase === 0) {
      ctx.fillRect(cx - 2, ry - 8, 4, 16);
      ctx.fillRect(cx - 8, ry - 2, 16, 4);
    } else {
      ctx.fillRect(cx - 6, ry - 6, 4, 4);
      ctx.fillRect(cx + 2, ry + 2, 4, 4);
      ctx.fillRect(cx + 2, ry - 6, 4, 4);
      ctx.fillRect(cx - 6, ry + 2, 4, 4);
    }
  }
}

function renderBattleTransitionOverlay(
  ctx: CanvasRenderingContext2D,
  viewState: RenderViewState,
): void {
  const { flashPhase, progress } = viewState.transition;
  const camX = px(viewState.camera.x);
  const camY = px(viewState.camera.y);
  const pScreenX = px(viewState.player.x - camX);
  const pScreenY = px(viewState.player.y - camY);

  if (flashPhase === 1 || flashPhase === 2) {
    ctx.fillStyle = viewState.settings.reducedMotion
      ? 'rgba(0, 0, 0, 0.55)'
      : 'rgba(0, 0, 0, 0.85)';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawSoulHeart(ctx, pScreenX, pScreenY, PALETTE.red, 16);

    if (flashPhase === 1) {
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(pScreenX - 6, pScreenY - 30, 12, 14);
      drawPixelText(ctx, '!', pScreenX, pScreenY - 28, 1, PALETTE.red, 'center');
    } else {
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 2;
      ctx.strokeRect(pScreenX - 14, pScreenY - 14, 28, 28);
    }
    return;
  }

  // Phase 3: fade to black & glide heart toward battle arena center (320, 315)
  const safeProgress = Number.isFinite(progress) ? progress : 0;
  const alpha = Math.min(1, Math.max(0.25, safeProgress));
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha.toFixed(2)})`;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  const t = Math.min(1, Math.max(0, safeProgress));
  const hx = px(pScreenX + (320 - pScreenX) * t);
  const hy = px(pScreenY + (315 - pScreenY) * t);
  drawSoulHeart(ctx, hx, hy, PALETTE.red, 16);
}

function renderGameOverScene(ctx: CanvasRenderingContext2D, viewState: RenderViewState): void {
  ctx.fillStyle = PALETTE.bgBattle;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  drawPixelText(ctx, 'GAME OVER', 320, 74, 3, PALETTE.crimson, 'center');
  drawPixelText(ctx, 'STAY FRESH, BRAH...', 320, 118, 1, PALETTE.cyan, 'center');

  // Dimmed cracked shades icon
  drawShadeLensWord(
    ctx,
    '[OFF]',
    268,
    162,
    104,
    28,
    viewState.tick,
    viewState.settings.reducedMotion,
  );

  // Fallback shattered heart shards if particle array is empty
  const rawParticles: unknown = viewState.particles;
  if (!Array.isArray(rawParticles) || viewState.particles.length === 0) {
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(298, 214, 8, 8);
    ctx.fillRect(318, 224, 6, 8);
    ctx.fillRect(334, 212, 8, 6);
  }
}

function renderEndingScene(ctx: CanvasRenderingContext2D, viewState: RenderViewState): void {
  if (viewState.roomId === 'ROOM_DAD_PORCH' || viewState.player.unmaskedOnPorch) {
    // Ending ★: Twilight Porchlight Coda
    renderDadPorchHangout(ctx, viewState);
    drawPixelText(ctx, 'ENDING * // PORCHLIGHT FREQUENCY', 320, 56, 1, PALETTE.porchGlow, 'center');
    return;
  }

  if (viewState.player.maskCrack >= 4 || viewState.glitch.intensity >= 0.7) {
    // Ending C: Static Overdrive
    ctx.fillStyle = '#08020D';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.fillStyle = PALETTE.purple;
    ctx.fillRect(256, 110, 128, 92);
    ctx.fillStyle = '#FF1E56';
    ctx.fillRect(310, 144, 20, 20);
    drawPixelText(ctx, 'ENDING C // STATIC OVERDRIVE', 320, 62, 1, PALETTE.crimson, 'center');
    return;
  }

  if (viewState.shadesWord === '[OFF]') {
    // Ending B: Just a Cool Dude (quiet room + Peach LED)
    ctx.fillStyle = '#06040D';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawShadeLensWord(
      ctx,
      '[OFF]',
      272,
      178,
      96,
      26,
      viewState.tick,
      viewState.settings.reducedMotion,
    );
    const safeTick = asSafeTick(viewState.tick);
    const ledOn = viewState.settings.reducedMotion || safeTick % 40 < 20;
    ctx.fillStyle = ledOn ? PALETTE.pink : '#4A1942';
    ctx.fillRect(460, 220, 6, 6);
    drawPixelText(ctx, 'ENDING B // JUST A COOL DUDE', 320, 62, 1, PALETTE.mint, 'center');
    return;
  }

  // Ending A: Maximum Radical Neon Dawn
  ctx.fillStyle = '#161233';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillRect(0, 230, LOGICAL_WIDTH, 8);
  ctx.fillStyle = PALETTE.magenta;
  ctx.fillRect(0, 238, LOGICAL_WIDTH, 6);
  drawFreshOverworldSprite(
    ctx,
    320,
    210,
    {
      z: 0,
      facing: 'down',
      moveState: 'SKATE_CRUISE',
      isSkating: true,
      maskCrack: 0,
      unmaskedOnPorch: false,
      invFlash: false,
      shadesWord: 'RAD!',
    },
    viewState.tick,
    viewState.settings.reducedMotion,
  );
  drawPixelText(ctx, 'ENDING A // MAXIMUM RADICAL', 320, 62, 1, PALETTE.yellow, 'center');
}

function renderActiveTransitionOverlay(
  ctx: CanvasRenderingContext2D,
  viewState: RenderViewState,
): void {
  const { active, kind, progress } = viewState.transition;
  if (!active || kind === 'NONE' || kind === 'BATTLE_FLASH') {
    return;
  }
  const t = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 1;
  if (t >= 1) {
    return;
  }

  ctx.save();
  if (kind === 'POOF') {
    const r = Math.max(24, Math.round(t * 280));
    ctx.globalAlpha = Math.max(0.15, 1 - t);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(320 - r, 240 - Math.floor(r * 0.6), r * 2, Math.floor(r * 1.2));
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillRect(320 - Math.floor(r * 0.7), 240 - r, Math.floor(r * 1.4), r * 2);
    drawPixelText(ctx, 'FRESH POOF!', 320, 236, 2, PALETTE.white, 'center');
  } else if (kind === 'FADE_AMBER') {
    const alpha = Math.sin(t * Math.PI) * 0.72;
    ctx.fillStyle = `rgba(255, 179, 71, ${alpha.toFixed(2)})`;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  } else {
    const alpha = Math.sin(t * Math.PI) * 0.65;
    ctx.fillStyle = `rgba(11, 7, 20, ${alpha.toFixed(2)})`;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    if (!viewState.settings.reducedMotion) {
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(0, Math.round(t * 440), LOGICAL_WIDTH, 4);
    }
    drawPixelText(ctx, '<< REW', 60, 36, 1, PALETTE.white, 'left');
  }
  ctx.restore();
}

export class Canvas2DRenderer implements IRenderer {
  public renderFrame(ctx: CanvasRenderingContext2D, viewState: RenderViewState): void {
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    try {
      ctx.imageSmoothingEnabled = false;

      const canShake = viewState.settings.shake && !viewState.settings.reducedMotion;
      const shakeX = canShake ? clampInt(viewState.camera.shakeOffsetX, -12, 12) : 0;
      const shakeY = canShake ? clampInt(viewState.camera.shakeOffsetY, -12, 12) : 0;

      ctx.save();
      if (shakeX !== 0 || shakeY !== 0) {
        ctx.translate(shakeX, shakeY);
      }

      applyPreSceneGlitch(
        ctx,
        viewState.glitch.intensity,
        viewState.glitch.sliceSeed,
        viewState.tick,
        viewState.settings.reducedMotion,
      );

      switch (viewState.appMode) {
        case 'BOOT':
          renderBootScene(ctx, viewState);
          break;
        case 'TITLE_SCREEN':
          renderTitleScene(ctx, viewState);
          break;
        case 'HOST_INTRO':
          renderHostIntroScene(ctx, viewState);
          break;
        case 'OVERWORLD':
          renderOverworld(ctx, viewState);
          break;
        case 'DIALOGUE':
          if (viewState.roomId === 'ROOM_DAD_PORCH' && viewState.overworld === null) {
            renderDadPorchHangout(ctx, viewState);
          } else {
            renderOverworld(ctx, viewState);
          }
          break;
        case 'DAD_PORCH_HANGOUT':
          renderDadPorchHangout(ctx, viewState);
          break;
        case 'CAMP_MENU':
          if (viewState.roomId === 'ROOM_DAD_PORCH' && viewState.overworld === null) {
            renderDadPorchHangout(ctx, viewState);
          } else {
            renderOverworld(ctx, viewState);
          }
          ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
          ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
          break;
        case 'LORE_AND_MIXTAPE_ARCHIVE':
        case 'SETTINGS_OVERLAY':
          renderArchiveOrSettingsScene(ctx, viewState);
          break;
        case 'BATTLE_TRANSITION':
          renderOverworld(ctx, viewState);
          renderBattleTransitionOverlay(ctx, viewState);
          break;
        case 'BATTLE':
          renderBattle(ctx, viewState);
          break;
        case 'GAME_OVER':
          renderGameOverScene(ctx, viewState);
          break;
        case 'ENDING_SEQUENCE':
          renderEndingScene(ctx, viewState);
          break;
      }

      const camOffX =
        viewState.appMode === 'BATTLE' || viewState.appMode === 'GAME_OVER'
          ? 0
          : px(viewState.camera.x);
      const camOffY =
        viewState.appMode === 'BATTLE' || viewState.appMode === 'GAME_OVER'
          ? 0
          : px(viewState.camera.y);
      renderParticles(
        ctx,
        viewState.particles,
        camOffX,
        camOffY,
        viewState.tick,
        viewState.settings.reducedMotion,
      );

      ctx.restore();

      applyPostSceneGlitch(
        ctx,
        viewState.glitch.intensity,
        viewState.glitch.censorFlashTicks,
        viewState.glitch.sliceSeed,
        viewState.tick,
        viewState.settings.reducedMotion,
      );

      renderActiveTransitionOverlay(ctx, viewState);
      drawCanvasBorder(ctx, viewState);
      drawCrtScanlines(ctx, viewState.settings.crt, viewState.settings.reducedMotion);
    } finally {
      ctx.restore();
    }
  }

  public drawPortrait(
    ctx: CanvasRenderingContext2D,
    speaker: SpeakerId,
    expr: PortraitExpression,
    shadeWord: ShadeWord,
    tick: number,
  ): void {
    drawPortrait(ctx, speaker, expr, shadeWord, tick);
  }
}
