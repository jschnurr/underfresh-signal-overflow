import type { BulletEntity, BattleRenderSnapshot } from '../types/combat.js';
import type { BulletColor, Rect, SoulMode } from '../types/game.js';
import type { RenderViewState } from '../types/render.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../engine/constants.js';
import { getShadeDefinition } from '../lore/shades.js';
import {
  PALETTE,
  asSafeColor,
  asSafeString,
  asSafeTick,
  clampInt,
  drawEnemyBattleSprite,
  drawPixelText,
  drawSoulHeart,
  px,
} from './PixelSprites.js';

export const BATTLE_BUTTON_RECTS: readonly {
  label: 'FIGHT' | 'ACT' | 'ITEM' | 'MERCY';
  rect: Rect;
}[] = [
  { label: 'FIGHT', rect: { x: 40, y: 430, w: 112, h: 40 } },
  { label: 'ACT', rect: { x: 189, y: 430, w: 112, h: 40 } },
  { label: 'ITEM', rect: { x: 338, y: 430, w: 112, h: 40 } },
  { label: 'MERCY', rect: { x: 487, y: 430, w: 112, h: 40 } },
];

const BULLET_COLOR_HEX: Readonly<Record<BulletColor, string>> = {
  WHITE: PALETTE.white,
  CYAN: PALETTE.cyan,
  ORANGE: PALETTE.orange,
  GREEN: PALETTE.green,
  PURPLE_KARMA: PALETTE.karma,
};

const SOUL_COLOR_HEX: Readonly<Record<SoulMode, string>> = {
  RED: PALETTE.red,
  BLUE_CYAN: PALETTE.cyan,
  GREEN: PALETTE.green,
  PURPLE: PALETTE.karma,
  YELLOW: PALETTE.yellow,
};

function drawBullet(ctx: CanvasRenderingContext2D, bullet: BulletEntity): void {
  if (!bullet.active) {
    return;
  }
  const rawColor: unknown = bullet.color;
  const color =
    typeof rawColor === 'string' && Object.hasOwn(BULLET_COLOR_HEX, rawColor)
      ? BULLET_COLOR_HEX[bullet.color]
      : PALETTE.white;
  const rawPos: unknown = bullet.pos;
  const posX = typeof rawPos === 'object' && rawPos !== null ? bullet.pos.x : 0;
  const posY = typeof rawPos === 'object' && rawPos !== null ? bullet.pos.y : 0;
  const bx = px(posX);
  const by = px(posY);
  const r = Math.max(4, px(bullet.radius ?? 6));
  const rawSize: unknown = bullet.size;
  const sizeX = typeof rawSize === 'object' && rawSize !== null ? (bullet.size?.x ?? r * 2) : r * 2;
  const sizeY = typeof rawSize === 'object' && rawSize !== null ? (bullet.size?.y ?? r * 2) : r * 2;
  const w = Math.max(6, px(sizeX));
  const h = Math.max(6, px(sizeY));

  ctx.fillStyle = color;
  switch (bullet.shape) {
    case 'CIRCLE': {
      ctx.fillRect(bx - r, by - Math.floor(r * 0.7), r * 2, Math.floor(r * 1.4));
      ctx.fillRect(bx - Math.floor(r * 0.7), by - r, Math.floor(r * 1.4), r * 2);
      break;
    }
    case 'RECT': {
      ctx.fillRect(bx - Math.floor(w / 2), by - Math.floor(h / 2), w, h);
      break;
    }
    case 'STRING': {
      const seg = Math.max(8, h);
      ctx.fillRect(bx - 1, by - Math.floor(seg / 2), 3, Math.floor(seg / 2));
      ctx.fillRect(bx + 1, by, 3, Math.floor(seg / 2));
      break;
    }
    case 'FURBY': {
      ctx.fillRect(bx - r, by - r, r * 2, r * 2);
      ctx.fillRect(bx - r - 2, by - r - 3, 4, 4);
      ctx.fillRect(bx + r - 2, by - r - 3, 4, 4);
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(bx - 3, by - 2, 2, 2);
      ctx.fillRect(bx + 1, by - 2, 2, 2);
      break;
    }
    case 'NOTE': {
      ctx.fillRect(bx - 4, by + 2, 6, 5);
      ctx.fillRect(bx + 1, by - 8, 2, 12);
      ctx.fillRect(bx + 1, by - 8, 6, 3);
      break;
    }
    case 'BONE': {
      ctx.fillRect(bx - Math.floor(w / 2), by - 2, w, 4);
      ctx.fillRect(bx - Math.floor(w / 2) - 1, by - 4, 4, 8);
      ctx.fillRect(bx + Math.floor(w / 2) - 3, by - 4, 4, 8);
      break;
    }
  }
}

function drawSoulAvatar(
  ctx: CanvasRenderingContext2D,
  battle: BattleRenderSnapshot,
  reducedMotion: boolean,
  tick: number,
): void {
  const safeTick = asSafeTick(tick);
  const rawPos: unknown = battle.soulPos;
  const sx = px(typeof rawPos === 'object' && rawPos !== null ? battle.soulPos.x : 0);
  const sy = px(typeof rawPos === 'object' && rawPos !== null ? battle.soulPos.y : 0);
  const rawMode: unknown = battle.soulMode;
  const soulColor =
    typeof rawMode === 'string' && Object.hasOwn(SOUL_COLOR_HEX, rawMode)
      ? SOUL_COLOR_HEX[battle.soulMode]
      : PALETTE.red;
  const rawInv: unknown = battle.soulInvTicks;
  const safeInvTicks = typeof rawInv === 'number' && Number.isFinite(rawInv) ? rawInv : 0;

  ctx.save();
  if (safeInvTicks > 0) {
    if (!reducedMotion && safeTick % 6 < 3) {
      ctx.globalAlpha = 0.45;
    } else if (reducedMotion) {
      ctx.strokeStyle = PALETTE.white;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 10, sy - 10, 20, 20);
    }
  }

  drawSoulHeart(ctx, sx, sy, soulColor, 16);

  if (battle.soulMode === 'BLUE_CYAN') {
    // Tiny neon skate wheels under cyan gravity SOUL
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillRect(sx - 6, sy + 8, 12, 2);
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(sx - 5, sy + 10, 3, 2);
    ctx.fillRect(sx + 2, sy + 10, 3, 2);
  } else if (battle.soulMode === 'GREEN') {
    // Circular barrier + directional 4-way shield bar
    ctx.strokeStyle = 'rgba(77, 255, 115, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx - 16, sy - 16, 32, 32);
    ctx.fillStyle = PALETTE.cyan;
    switch (battle.shieldFacing) {
      case 'up':
        ctx.fillRect(sx - 14, sy - 18, 28, 4);
        break;
      case 'down':
        ctx.fillRect(sx - 14, sy + 14, 28, 4);
        break;
      case 'left':
        ctx.fillRect(sx - 18, sy - 14, 4, 28);
        break;
      case 'right':
        ctx.fillRect(sx + 14, sy - 14, 4, 28);
        break;
    }
  } else if (battle.soulMode === 'YELLOW') {
    // Upward blaster emitter tip
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(sx - 2, sy - 12, 4, 4);
  }

  ctx.restore();
}

function drawFightTimingReticle(ctx: CanvasRenderingContext2D, battle: BattleRenderSnapshot): void {
  const fightBar = battle.fightBar;
  if (!fightBar?.active) {
    return;
  }

  const rawBr: unknown = battle.boardRect;
  const br: Rect =
    typeof rawBr === 'object' && rawBr !== null
      ? battle.boardRect
      : { x: 32, y: 245, w: 575, h: 140 };
  const cx = px(fightBar.centerX);
  const hw = Math.max(40, px(fightBar.halfWidth));
  const left = cx - hw;
  const width = hw * 2;
  const top = px(br.y + 18);
  const height = Math.max(48, px(br.h - 36));

  // Eye-shaped target meter background & center sweet spot
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(left, top, width, height);
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2;
  ctx.strokeRect(left, top, width, height);

  // Center crit zone (|d| <= 12)
  ctx.fillStyle = 'rgba(255, 230, 0, 0.25)';
  ctx.fillRect(cx - 12, top, 24, height);
  ctx.fillStyle = PALETTE.yellow;
  ctx.fillRect(cx - 1, top, 2, height);

  // Sub-divider ticks for 1 | 2 | 3 bar weapons
  const barCount = clampInt(fightBar.barCount, 1, 3);
  for (let b = 1; b < barCount; b += 1) {
    const divX = left + Math.round((width * b) / barCount);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(divX, top + 6, 1, height - 12);
  }

  // Recorded hits
  const rawHits: unknown = fightBar.hits;
  const hits = Array.isArray(rawHits) ? fightBar.hits : [];
  for (const hitX of hits) {
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(px(hitX) - 2, top + 4, 4, height - 8);
  }

  // Moving reticle cursor
  const cursorX = px(fightBar.cursorX);
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(cursorX - 3, top - 4, 6, height + 8);
  ctx.fillStyle = PALETTE.magenta;
  ctx.fillRect(cursorX - 1, top, 2, height);

  if (fightBar.resolved) {
    const safeDamage = Number.isFinite(fightBar.totalDamage)
      ? Math.max(0, Math.round(fightBar.totalDamage))
      : 0;
    const banner = fightBar.missed ? 'MISS' : fightBar.isCrit ? 'CRIT!' : `${safeDamage} DMG`;
    const color = fightBar.missed
      ? PALETTE.antiVoidSlate
      : fightBar.isCrit
        ? PALETTE.yellow
        : PALETTE.cyan;
    drawPixelText(ctx, banner, cx, top - 14, 1, color, 'center');
  }
}

function wrapLines(text: string, maxChars: number): string[] {
  const safeText = asSafeString(text);
  const safeMax = Number.isFinite(maxChars) ? Math.max(1, Math.floor(maxChars)) : 18;
  const words = safeText.split(/\s+/).filter((w) => w.length > 0);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const next = current.length === 0 ? w : `${current} ${w}`;
    if (next.length <= safeMax) {
      current = next;
    } else {
      if (current.length > 0) {
        lines.push(current);
      }
      current = w;
    }
  }
  if (current.length > 0) {
    lines.push(current);
  }
  return lines;
}

export function renderBattle(ctx: CanvasRenderingContext2D, viewState: RenderViewState): void {
  // Sacred #000000 Undertale battle field
  ctx.fillStyle = PALETTE.bgBattle;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const battle = viewState.battle;
  const gridColor =
    battle?.enemyId === 'ENEMY_ERROR_SANS'
      ? 'rgba(37, 99, 235, 0.16)'
      : battle?.enemyId === 'ENEMY_TRUE_FRESH'
        ? 'rgba(138, 43, 226, 0.2)'
        : 'rgba(0, 245, 212, 0.12)';

  // Subtle stage grid (y: 12..234)
  ctx.fillStyle = gridColor;
  for (let gx = 32; gx < LOGICAL_WIDTH - 24; gx += 32) {
    ctx.fillRect(gx, 12, 1, 222);
  }
  for (let gy = 16; gy < 236; gy += 32) {
    ctx.fillRect(24, gy, LOGICAL_WIDTH - 48, 1);
  }

  const fallbackBoard: Rect = { x: 32, y: 245, w: 575, h: 140 };
  const rawBoard: unknown = battle?.boardRect;
  const boardRect: Rect =
    battle !== null && typeof rawBoard === 'object' && rawBoard !== null
      ? battle.boardRect
      : fallbackBoard;
  const safeTick = asSafeTick(viewState.tick);

  if (battle !== null) {
    const safeEnemyMaxHp = Number.isFinite(battle.enemyMaxHp) ? Math.max(0, battle.enemyMaxHp) : 0;
    const safeEnemyHp = Number.isFinite(battle.enemyHp) ? Math.max(0, battle.enemyHp) : 0;
    const safeEnemyMercy = Number.isFinite(battle.enemyMercy) ? Math.max(0, battle.enemyMercy) : 0;
    const hpRatio = safeEnemyMaxHp > 0 ? Math.max(0, Math.min(1, safeEnemyHp / safeEnemyMaxHp)) : 0;
    const mercyRatio = Math.max(0, Math.min(1, safeEnemyMercy / 100));

    // Top compact Enemy Info & Mercy Bar
    drawPixelText(ctx, asSafeString(battle.enemyName), 320, 14, 1, PALETTE.white, 'center');
    ctx.fillStyle = '#27272A';
    ctx.fillRect(220, 26, 92, 6);
    ctx.fillStyle = PALETTE.green;
    ctx.fillRect(220, 26, Math.round(92 * hpRatio), 6);
    ctx.fillStyle = '#27272A';
    ctx.fillRect(328, 26, 92, 6);
    ctx.fillStyle = battle.canSpare
      ? viewState.settings.spareColor === 'pink'
        ? PALETTE.pink
        : PALETTE.pureYellow
      : PALETTE.yellow;
    ctx.fillRect(328, 26, Math.round(92 * mercyRatio), 6);

    const rawShake: unknown = battle.enemyShakeOffset;
    const shakeX =
      typeof rawShake === 'object' && rawShake !== null ? battle.enemyShakeOffset.x : 0;
    const shakeY =
      typeof rawShake === 'object' && rawShake !== null ? battle.enemyShakeOffset.y : 0;

    drawEnemyBattleSprite(
      ctx,
      battle.enemyId,
      320,
      126,
      safeTick,
      safeEnemyMercy,
      hpRatio,
      shakeX,
      shakeY,
      viewState.settings.reducedMotion,
    );

    // Enemy speech bubble
    const speech = asSafeString(battle.enemySpeechBubble);
    if (speech.length > 0) {
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(416, 40, 190, 74);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(408, 68, 10, 10);
      const bubbleLines = wrapLines(speech, 26).slice(0, 5);
      bubbleLines.forEach((line, idx) => {
        drawPixelText(ctx, line, 424, 48 + idx * 12, 1, PALETTE.black, 'left');
      });
    }
  }

  // Morphing Bullet Board (4px solid #FFFFFF crisp border)
  const bx = px(boardRect.x);
  const by = px(boardRect.y);
  const bw = Math.max(40, px(boardRect.w));
  const bh = Math.max(40, px(boardRect.h));
  ctx.fillStyle = PALETTE.bgBattle;
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = PALETTE.white;
  ctx.lineWidth = 4;
  ctx.strokeRect(bx, by, bw, bh);

  if (battle !== null) {
    if (
      battle.phase === 'ENEMY_BULLET_WAVE' ||
      battle.phase === 'BOX_RESIZE_IN' ||
      battle.phase === 'BOX_RESIZE_OUT' ||
      battle.phase === 'SOUL_SHATTER'
    ) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx + 4, by + 4, bw - 8, bh - 8);
      ctx.clip();

      if (battle.soulMode === 'PURPLE') {
        ctx.fillStyle = PALETTE.purple;
        const rawTracks: unknown = battle.purpleTrackYs;
        const tracks = Array.isArray(rawTracks) ? battle.purpleTrackYs : [];
        for (const ty of tracks) {
          ctx.fillRect(bx + 6, px(ty) - 1, bw - 12, 2);
        }
      }

      const rawBullets: unknown = battle.bullets;
      const bullets = Array.isArray(rawBullets) ? battle.bullets : [];
      for (const bullet of bullets) {
        drawBullet(ctx, bullet);
      }

      if (battle.phase !== 'SOUL_SHATTER') {
        drawSoulAvatar(ctx, battle, viewState.settings.reducedMotion, safeTick);
      }
      ctx.restore();
    } else if (battle.phase === 'FIGHT_TIMING_BAR' && battle.fightBar?.active === true) {
      drawFightTimingReticle(ctx, battle);
    } else {
      const rawMenuText = asSafeString(battle.menuText);
      const text = rawMenuText.length > 0 ? rawMenuText : '* STAY RAD!';
      const lines = wrapLines(text, Math.max(18, Math.floor((bw - 32) / 6))).slice(0, 6);
      lines.forEach((line, idx) => {
        drawPixelText(ctx, line, bx + 18, by + 18 + idx * 16, 1, PALETTE.white, 'left');
      });
    }

    // Floating damage / graze / heal popups
    const rawPopups: unknown = battle.popups;
    const popups = Array.isArray(rawPopups) ? battle.popups : [];
    for (const popup of popups) {
      if (popup.ticksRemaining > 0) {
        drawPixelText(
          ctx,
          asSafeString(popup.text),
          px(popup.x),
          px(popup.y),
          1,
          asSafeColor(popup.color, PALETTE.yellow),
          'center',
        );
      }
    }
  }

  // Status Strip (y: 396..424)
  const safeLv = clampInt(viewState.player.lv, 1, 999);
  drawPixelText(ctx, `FRESH  LV ${safeLv}`, 40, 405, 1, PALETTE.white, 'left');
  drawPixelText(ctx, 'HP', 184, 405, 1, PALETTE.yellow, 'left');

  const hpBarX = 210;
  const hpBarY = 400;
  const hpBarW = 120;
  const hpBarH = 18;
  const rawMaxHp = Number.isFinite(viewState.player.maxHp)
    ? Math.round(viewState.player.maxHp)
    : 20;
  const maxHp = Math.max(1, rawMaxHp);
  const rawHp = Number.isFinite(viewState.player.hp) ? Math.round(viewState.player.hp) : 0;
  const clampedHp = Math.max(0, Math.min(maxHp, rawHp));
  const rawKarma = battle?.karma ?? 0;
  const karma = Number.isFinite(rawKarma) ? Math.max(0, Math.round(rawKarma)) : 0;
  const effectiveYellowHp = Math.max(0, clampedHp - karma);
  const totalFillW = Math.round((clampedHp / maxHp) * hpBarW);
  const yellowFillW = Math.round((effectiveYellowHp / maxHp) * hpBarW);

  ctx.fillStyle = PALETTE.red;
  ctx.fillRect(hpBarX, hpBarY, hpBarW, hpBarH);
  if (totalFillW > 0) {
    ctx.fillStyle = PALETTE.karma;
    ctx.fillRect(hpBarX, hpBarY, totalFillW, hpBarH);
  }
  if (yellowFillW > 0) {
    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(hpBarX, hpBarY, yellowFillW, hpBarH);
  }

  const hpTextColor = karma > 0 ? PALETTE.karma : PALETTE.white;
  drawPixelText(ctx, `${clampedHp} / ${maxHp}`, 342, 405, 1, hpTextColor, 'left');

  const shadeDef = getShadeDefinition(asSafeString(viewState.shadesWord, 'YOLO'));
  drawPixelText(ctx, `[SHADES: ${shadeDef.word}]`, 598, 405, 1, shadeDef.primaryColor, 'right');

  // 4 Action Buttons: FIGHT, ACT, ITEM, MERCY
  const spareReady = battle?.canSpare === true;
  const mercyHighlight =
    viewState.settings.spareColor === 'pink' ? PALETTE.pink : PALETTE.pureYellow;
  const rawCursor = battle?.menuCursor ?? 0;
  const activeIdx = Number.isFinite(rawCursor) ? Math.round(rawCursor) : 0;

  BATTLE_BUTTON_RECTS.forEach((btn, idx) => {
    const isFocused = battle !== null && battle.phase === 'MENU_ROOT' && activeIdx === idx;
    const isMercySpare = btn.label === 'MERCY' && spareReady;
    const borderColor = isMercySpare
      ? mercyHighlight
      : isFocused
        ? PALETTE.pureYellow
        : PALETTE.orange;
    const labelColor = isMercySpare
      ? mercyHighlight
      : isFocused
        ? PALETTE.pureYellow
        : PALETTE.orange;

    ctx.fillStyle = PALETTE.bgBattle;
    ctx.fillRect(btn.rect.x, btn.rect.y, btn.rect.w, btn.rect.h);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(btn.rect.x, btn.rect.y, btn.rect.w, btn.rect.h);

    if (isFocused) {
      drawSoulHeart(ctx, btn.rect.x + 16, btn.rect.y + 20, PALETTE.red, 14);
      drawPixelText(ctx, btn.label, btn.rect.x + 30, btn.rect.y + 16, 1, labelColor, 'left');
    } else {
      drawPixelText(
        ctx,
        btn.label,
        btn.rect.x + Math.floor(btn.rect.w / 2),
        btn.rect.y + 16,
        1,
        labelColor,
        'center',
      );
    }
  });
}
