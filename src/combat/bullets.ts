import { getArmorById } from '../lore/index.js';
import type { BattlePopup, BulletEntity } from '../types/combat.js';
import type { Direction, Rect, SaveData, SfxId, SoulMode, Vec2 } from '../types/game.js';
import {
  BASE_INV_TICKS,
  GRAZE_COOLDOWN_TICKS,
  GRAZE_STYLE_REWARD,
  GREEN_SHIELD_PARRY_RADIUS,
  KARMA_MAX_STACKS,
  KARMA_TICK_INTERVAL_DEFAULT,
  KARMA_TICK_INTERVAL_RESIST,
  SOUL_HALF_GRAZE,
  SOUL_HALF_HURT,
  YELLOW_TARGET_STYLE_REWARD,
  getPlayerBaseDf,
} from './constants.js';
import { type PlayerShot, clampDeltaSec } from './soulPhysics.js';

export interface CombatBullet extends BulletEntity {
  breakable?: boolean | undefined;
  healAmount?: number | undefined;
  mercyBoost?: number | undefined;
  karmaStacks?: number | undefined;
  destroyOnHit?: boolean | undefined;
  incomingDirection?: Direction | undefined;
  waveMotion?: 'LINEAR' | 'SINE_Y' | 'SINE_X' | undefined;
  motionAmp?: number | undefined;
  motionFreq?: number | undefined;
  ageSec?: number | undefined;
  baseY?: number | undefined;
  baseX?: number | undefined;
}

export interface BulletSimulationState {
  bullets: CombatBullet[];
  popups: BattlePopup[];
  soulInvTicks: number;
  karma: number;
  karmaTickCounter: number;
  grazeCooldowns: Map<number, number>;
  nextBulletId: number;
}

export interface BulletStepContext {
  readonly dtSec: number;
  readonly boardRect: Readonly<Rect>;
  readonly soulMode: SoulMode;
  readonly soulPos: Readonly<Vec2>;
  readonly soulVel: Readonly<Vec2>;
  readonly shieldFacing: Direction;
  readonly playerShots: PlayerShot[];
  readonly enemyAt: number;
  readonly defenseBoostAmount: number;
  readonly save: SaveData;
}

export interface BulletStepResult {
  readonly damageTaken: number;
  readonly healReceived: number;
  readonly mercyDelta: number;
  readonly styleDelta: number;
  readonly playerDefeated: boolean;
  readonly sfxEvents: SfxId[];
}

export function createBulletSimulationState(): BulletSimulationState {
  return {
    bullets: [],
    popups: [],
    soulInvTicks: 0,
    karma: 0,
    karmaTickCounter: 0,
    grazeCooldowns: new Map<number, number>(),
    nextBulletId: 1,
  };
}

export function rectIntersectsBullet(
  center: Readonly<Vec2>,
  halfW: number,
  halfH: number,
  bullet: Readonly<BulletEntity>,
): boolean {
  if (bullet.size !== undefined) {
    const bHalfW = bullet.size.x / 2;
    const bHalfH = bullet.size.y / 2;
    return (
      Math.abs(center.x - bullet.pos.x) <= halfW + bHalfW &&
      Math.abs(center.y - bullet.pos.y) <= halfH + bHalfH
    );
  }

  const radius = Math.max(1, bullet.radius ?? 5);
  const closestX = Math.max(center.x - halfW, Math.min(center.x + halfW, bullet.pos.x));
  const closestY = Math.max(center.y - halfH, Math.min(center.y + halfH, bullet.pos.y));
  const dx = bullet.pos.x - closestX;
  const dy = bullet.pos.y - closestY;
  return dx * dx + dy * dy <= radius * radius;
}

export function resolveIncomingDirection(
  soulPos: Readonly<Vec2>,
  bullet: Readonly<CombatBullet>,
): Direction {
  if (bullet.incomingDirection !== undefined) {
    return bullet.incomingDirection;
  }
  const dx = bullet.pos.x - soulPos.x;
  const dy = bullet.pos.y - soulPos.y;
  if (Math.abs(dx) > 1e-3 || Math.abs(dy) > 1e-3) {
    if (Math.abs(dx) >= Math.abs(dy)) {
      return dx >= 0 ? 'right' : 'left';
    }
    return dy >= 0 ? 'down' : 'up';
  }
  if (Math.abs(bullet.vel.x) >= Math.abs(bullet.vel.y)) {
    return bullet.vel.x > 0 ? 'left' : 'right';
  }
  return bullet.vel.y > 0 ? 'up' : 'down';
}

export function isArmorKarmaResistant(save: SaveData): boolean {
  const armor = getArmorById(save.armorId);
  return (
    armor.karmaResistPct > 0 ||
    save.armorId === 'ARMOR_CLOUDY_SHADES' ||
    save.armorId === 'ARMOR_DAD_HELMET'
  );
}

export function getKarmaDrainIntervalTicks(save: SaveData): number {
  return isArmorKarmaResistant(save) ? KARMA_TICK_INTERVAL_RESIST : KARMA_TICK_INTERVAL_DEFAULT;
}

export function computeDirectHitDamage(
  rawAttack: number,
  save: SaveData,
  defenseBoostAmount: number,
): number {
  const safeAttack = Number.isFinite(rawAttack) ? Math.round(rawAttack) : 1;
  const safeBoost = Number.isFinite(defenseBoostAmount) ? Math.max(0, defenseBoostAmount) : 0;
  const armor = getArmorById(save.armorId);
  const totalDf = getPlayerBaseDf(save.lv) + armor.dfBonus + safeBoost;
  return Math.max(1, safeAttack - Math.round(totalDf / 5));
}

export function toPublicBulletEntity(bullet: Readonly<CombatBullet>): BulletEntity {
  return {
    id: bullet.id,
    color: bullet.color,
    shape: bullet.shape,
    pos: { x: bullet.pos.x, y: bullet.pos.y },
    vel: { x: bullet.vel.x, y: bullet.vel.y },
    ...(bullet.radius !== undefined ? { radius: bullet.radius } : {}),
    ...(bullet.size !== undefined ? { size: { x: bullet.size.x, y: bullet.size.y } } : {}),
    damage: bullet.damage,
    grazed: bullet.grazed,
    active: bullet.active,
  };
}

function advancePopups(popups: BattlePopup[]): BattlePopup[] {
  const next: BattlePopup[] = [];
  for (const popup of popups) {
    const remaining = popup.ticksRemaining - 1;
    if (remaining > 0) {
      next.push({
        ...popup,
        y: popup.y - 0.35,
        ticksRemaining: remaining,
      });
    }
  }
  return next;
}

function decrementGrazeCooldowns(cooldowns: Map<number, number>): void {
  for (const [bulletId, ticks] of cooldowns.entries()) {
    if (ticks <= 1) {
      cooldowns.delete(bulletId);
    } else {
      cooldowns.set(bulletId, ticks - 1);
    }
  }
}

function advanceBulletPositions(
  bullets: CombatBullet[],
  boardRect: Readonly<Rect>,
  dtSec: number,
): void {
  const margin = 240;
  for (const bullet of bullets) {
    if (!bullet.active) {
      continue;
    }
    const age = (bullet.ageSec ?? 0) + dtSec;
    bullet.ageSec = age;
    bullet.pos.x += bullet.vel.x * dtSec;
    bullet.pos.y += bullet.vel.y * dtSec;

    if (bullet.waveMotion === 'SINE_Y') {
      const amp = bullet.motionAmp ?? 16;
      const freq = bullet.motionFreq ?? 4;
      const baseY = bullet.baseY ?? bullet.pos.y;
      bullet.baseY = baseY + bullet.vel.y * dtSec;
      bullet.pos.y = bullet.baseY + Math.sin(age * freq) * amp;
    } else if (bullet.waveMotion === 'SINE_X') {
      const amp = bullet.motionAmp ?? 16;
      const freq = bullet.motionFreq ?? 4;
      const baseX = bullet.baseX ?? bullet.pos.x;
      bullet.baseX = baseX + bullet.vel.x * dtSec;
      bullet.pos.x = bullet.baseX + Math.sin(age * freq) * amp;
    }

    if (
      bullet.pos.x < boardRect.x - margin ||
      bullet.pos.x > boardRect.x + boardRect.w + margin ||
      bullet.pos.y < boardRect.y - margin ||
      bullet.pos.y > boardRect.y + boardRect.h + margin
    ) {
      bullet.active = false;
    }
  }
}

export function stepBullets(
  state: BulletSimulationState,
  ctx: BulletStepContext,
): BulletStepResult {
  const sfxEvents: SfxId[] = [];
  let damageTaken = 0;
  let healReceived = 0;
  let mercyDelta = 0;
  let styleDelta = 0;

  const dt = clampDeltaSec(ctx.dtSec);
  if (dt === 0) {
    return {
      damageTaken: 0,
      healReceived: 0,
      mercyDelta: 0,
      styleDelta: 0,
      playerDefeated: ctx.save.hp <= 0,
      sfxEvents: [],
    };
  }

  // Tick timers cleanly at start of step so hits granted this tick preserve full INV ticks in snapshot.
  state.soulInvTicks = Math.max(0, state.soulInvTicks - 1);
  decrementGrazeCooldowns(state.grazeCooldowns);
  state.popups = advancePopups(state.popups);

  // Move bullets
  advanceBulletPositions(state.bullets, ctx.boardRect, dt);

  // 1. YELLOW blaster shots vs breakable wave targets
  if (ctx.soulMode === 'YELLOW' && ctx.playerShots.length > 0) {
    for (const shot of ctx.playerShots) {
      if (!shot.active) {
        continue;
      }
      for (const bullet of state.bullets) {
        if (!bullet.active || bullet.breakable !== true) {
          continue;
        }
        const hit = rectIntersectsBullet(shot.pos, shot.radius, shot.radius, bullet);
        if (hit) {
          shot.active = false;
          bullet.active = false;
          ctx.save.styleScore += YELLOW_TARGET_STYLE_REWARD;
          styleDelta += YELLOW_TARGET_STYLE_REWARD;
          sfxEvents.push(bullet.shape === 'FURBY' ? 'SFX_FURBY_POP' : 'SFX_ERROR_GLITCH');
          state.popups.push({
            text: `+${YELLOW_TARGET_STYLE_REWARD}`,
            x: bullet.pos.x,
            y: bullet.pos.y - 8,
            color: '#FFE600',
            ticksRemaining: 28,
          });
          break;
        }
      }
    }
  }

  const isMoving = Math.hypot(ctx.soulVel.x, ctx.soulVel.y) > 1e-3;
  const armor = getArmorById(ctx.save.armorId);

  for (const bullet of state.bullets) {
    if (!bullet.active) {
      continue;
    }

    // 2. GREEN mode 4-dir parry shield check
    if (ctx.soulMode === 'GREEN' && bullet.color !== 'GREEN') {
      const dist = Math.hypot(bullet.pos.x - ctx.soulPos.x, bullet.pos.y - ctx.soulPos.y);
      const radius = bullet.radius ?? 6;
      if (dist <= GREEN_SHIELD_PARRY_RADIUS + radius) {
        const incoming = resolveIncomingDirection(ctx.soulPos, bullet);
        if (incoming === ctx.shieldFacing) {
          bullet.active = false;
          ctx.save.styleScore += GRAZE_STYLE_REWARD;
          styleDelta += GRAZE_STYLE_REWARD;
          sfxEvents.push('SFX_SHIELD_PARRY');
          state.popups.push({
            text: 'PARRY!',
            x: ctx.soulPos.x,
            y: ctx.soulPos.y - 16,
            color: '#00F5D4',
            ticksRemaining: 24,
          });
          continue;
        }
      }
    }

    const hurtOverlap = rectIntersectsBullet(ctx.soulPos, SOUL_HALF_HURT, SOUL_HALF_HURT, bullet);

    // 3. GREEN heal / mercy bullet (works even while INV > 0; grants no INV)
    if (bullet.color === 'GREEN') {
      if (hurtOverlap) {
        const healAmount = Math.max(
          1,
          bullet.healAmount ?? (bullet.damage > 0 ? bullet.damage : 2),
        );
        const prevHp = ctx.save.hp;
        ctx.save.hp = Math.min(ctx.save.maxHp, ctx.save.hp + healAmount);
        const gained = ctx.save.hp - prevHp;
        healReceived += gained;
        mercyDelta += bullet.mercyBoost ?? 0;
        bullet.active = false;
        sfxEvents.push('SFX_HEAL');
        state.popups.push({
          text: `+${healAmount}`,
          x: ctx.soulPos.x,
          y: ctx.soulPos.y - 14,
          color: '#39FF14',
          ticksRemaining: 28,
        });
      }
      continue;
    }

    // 4. Determine whether harmful bullet is currently threatening by color rule
    const colorHarmfulNow =
      bullet.color === 'WHITE' ||
      bullet.color === 'PURPLE_KARMA' ||
      (bullet.color === 'CYAN' && isMoving) ||
      (bullet.color === 'ORANGE' && !isMoving);

    if (hurtOverlap && colorHarmfulNow) {
      if (state.soulInvTicks > 0) {
        continue;
      }

      const attackStat = bullet.damage > 0 ? bullet.damage : ctx.enemyAt;
      const dmg = computeDirectHitDamage(attackStat, ctx.save, ctx.defenseBoostAmount);
      ctx.save.hp = Math.max(0, ctx.save.hp - dmg);
      damageTaken += dmg;
      state.soulInvTicks = BASE_INV_TICKS + armor.bonusInvTicks;

      if (bullet.color === 'PURPLE_KARMA') {
        const stacks = Math.max(1, bullet.karmaStacks ?? 2);
        state.karma = Math.min(KARMA_MAX_STACKS, state.karma + stacks);
      }

      if (bullet.destroyOnHit !== false) {
        bullet.active = false;
      }

      sfxEvents.push('SFX_HURT');
      state.popups.push({
        text: `-${dmg}`,
        x: ctx.soulPos.x,
        y: ctx.soulPos.y - 14,
        color: '#FF3355',
        ticksRemaining: 30,
      });
      continue;
    }

    // 5. 20x20 graze ring check (only when not overlapping hurtbox and INV === 0)
    if (state.soulInvTicks === 0 && !hurtOverlap) {
      const grazeOverlap = rectIntersectsBullet(
        ctx.soulPos,
        SOUL_HALF_GRAZE,
        SOUL_HALF_GRAZE,
        bullet,
      );
      if (grazeOverlap && !bullet.grazed && (state.grazeCooldowns.get(bullet.id) ?? 0) <= 0) {
        bullet.grazed = true;
        state.grazeCooldowns.set(bullet.id, GRAZE_COOLDOWN_TICKS);
        ctx.save.styleScore += GRAZE_STYLE_REWARD;
        styleDelta += GRAZE_STYLE_REWARD;
        sfxEvents.push('SFX_GRAZE');
        state.popups.push({
          text: `+${GRAZE_STYLE_REWARD}`,
          x: ctx.soulPos.x + 12,
          y: ctx.soulPos.y - 12,
          color: '#FFE600',
          ticksRemaining: 22,
        });
      }
    }
  }

  // 6. KARMA periodic drain (strictly non-lethal floor at HP >= 1)
  if (state.karma > 0) {
    state.karmaTickCounter += 1;
    const drainInterval = getKarmaDrainIntervalTicks(ctx.save);
    if (state.karmaTickCounter >= drainInterval) {
      state.karmaTickCounter = 0;
      state.karma = Math.max(0, state.karma - 1);
      if (ctx.save.hp > 1) {
        ctx.save.hp -= 1;
        damageTaken += 1;
      }
    }
  } else {
    state.karmaTickCounter = 0;
  }

  state.bullets = state.bullets.filter((bullet) => bullet.active);

  return {
    damageTaken,
    healReceived,
    mercyDelta,
    styleDelta,
    playerDefeated: ctx.save.hp <= 0,
    sfxEvents,
  };
}
