import {
  MAX_INVENTORY_SLOTS,
  isArmorId,
  isItemId,
  isKeyItemId,
  isWeaponId,
} from '../engine/constants.js';
import {
  canDropItem,
  getAnyItemById,
  getArmorById,
  getConsumableById,
  getKeyItemById,
  getWeaponById,
  pickSlangBark,
} from '../lore/index.js';
import type { EnemyId, ItemId, SaveData, SfxId, ShadeWord } from '../types/game.js';

export type InventoryMutationErrorReason =
  'INVENTORY_FULL' | 'INVALID_ITEM' | 'INVALID_INDEX' | 'CANNOT_DROP_ITEM' | 'NOT_CONSUMABLE';

export interface AddItemResult {
  readonly ok: boolean;
  readonly reason?: InventoryMutationErrorReason;
  readonly message: string;
}

export interface DropItemResult {
  readonly ok: boolean;
  readonly itemId?: ItemId;
  readonly reason?: InventoryMutationErrorReason;
  readonly message: string;
}

export interface CombatItemContext {
  readonly enemyId: EnemyId;
  readonly enemyCanDropDefense?: boolean;
  readonly furbyMode?: 'damage' | 'mercy';
  readonly rngFloat?: () => number;
}

export interface CombatItemUseResult {
  readonly ok: boolean;
  readonly consumed: boolean;
  readonly itemId?: ItemId;
  readonly healApplied: number;
  readonly maxHpReached: boolean;
  readonly speedMultiplier?: number;
  readonly mercyDelta: number;
  readonly damageDealt: number;
  readonly clearsKarma: boolean;
  readonly defenseBoostAmount: number;
  readonly defenseBoostTurns: number;
  readonly boomboxRecharged: boolean;
  readonly sfxEvents: SfxId[];
  readonly shadeEvent?: ShadeWord;
  readonly dialogueLines: string[];
  readonly reason?: InventoryMutationErrorReason;
}

const TECH_AND_CHAOS_ENEMIES: ReadonlySet<EnemyId> = new Set([
  'ENEMY_HYPER_FURBY',
  'ENEMY_DJ_BLOOK',
  'ENEMY_ERROR_SANS',
]);

export function isTechOrChaosEnemy(enemyId: EnemyId): boolean {
  return TECH_AND_CHAOS_ENEMIES.has(enemyId);
}

export function addItemToInventory(save: SaveData, itemId: ItemId): AddItemResult {
  if (!isItemId(itemId)) {
    return {
      ok: false,
      reason: 'INVALID_ITEM',
      message: '* (That item does not fit any known 90s vibe.)',
    };
  }

  if (save.inventory.length >= MAX_INVENTORY_SLOTS) {
    return {
      ok: false,
      reason: 'INVENTORY_FULL',
      message: "* (Your fanny pack's packed to the rad-brim! Drop something first.)",
    };
  }

  if (itemId === 'KEY_DADS_POLAROID') {
    save.dadState.hasPolaroid = true;
  } else if (itemId === 'KEY_RAD_SON_BADGE') {
    save.dadState.hasBadge = true;
  } else if (itemId === 'ARMOR_DAD_HELMET') {
    save.dadState.hasHelmet = true;
  }

  save.inventory.push(itemId);
  const def = getAnyItemById(itemId);
  return {
    ok: true,
    message: `* (You tucked ${def.name} into your SWAG fanny pack.)`,
  };
}

export function dropInventoryItem(save: SaveData, index: number): DropItemResult {
  if (!Number.isInteger(index) || index < 0 || index >= save.inventory.length) {
    return {
      ok: false,
      reason: 'INVALID_INDEX',
      message: '* (Nothing in that fanny pack slot, bro.)',
    };
  }

  const itemId = save.inventory[index];
  if (itemId === undefined) {
    return {
      ok: false,
      reason: 'INVALID_INDEX',
      message: '* (Nothing in that fanny pack slot, bro.)',
    };
  }

  if (isKeyItemId(itemId) || !canDropItem(itemId)) {
    const def = getAnyItemById(itemId);
    return {
      ok: false,
      itemId,
      reason: 'CANNOT_DROP_ITEM',
      message: `* (No way, broski! ${def.name} stays locked in your heart and bag.)`,
    };
  }

  save.inventory.splice(index, 1);
  const def = getAnyItemById(itemId);
  return {
    ok: true,
    itemId,
    message: `* (Dropped ${def.name} onto the neon carpet.)`,
  };
}

export function healPlayerHp(
  save: SaveData,
  amount: number,
): { readonly healApplied: number; readonly maxedOut: boolean } {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  const prevHp = Math.max(0, Math.min(save.maxHp, save.hp));
  const nextHp = Math.min(save.maxHp, prevHp + safeAmount);
  save.hp = nextHp;
  const healApplied = nextHp - prevHp;
  const maxedOut = nextHp >= save.maxHp;
  return { healApplied, maxedOut };
}

export function useCombatItem(
  save: SaveData,
  index: number,
  context: CombatItemContext,
): CombatItemUseResult {
  if (!Number.isInteger(index) || index < 0 || index >= save.inventory.length) {
    return {
      ok: false,
      consumed: false,
      healApplied: 0,
      maxHpReached: false,
      mercyDelta: 0,
      damageDealt: 0,
      clearsKarma: false,
      defenseBoostAmount: 0,
      defenseBoostTurns: 0,
      boomboxRecharged: false,
      sfxEvents: ['SFX_MENU_CANCEL'],
      dialogueLines: ['* (Empty fanny pack slot, brah!)'],
      reason: 'INVALID_INDEX',
    };
  }

  const itemId = save.inventory[index];
  if (itemId === undefined) {
    return {
      ok: false,
      consumed: false,
      healApplied: 0,
      maxHpReached: false,
      mercyDelta: 0,
      damageDealt: 0,
      clearsKarma: false,
      defenseBoostAmount: 0,
      defenseBoostTurns: 0,
      boomboxRecharged: false,
      sfxEvents: ['SFX_MENU_CANCEL'],
      dialogueLines: ['* (Empty fanny pack slot, brah!)'],
      reason: 'INVALID_INDEX',
    };
  }

  if (isWeaponId(itemId)) {
    const weaponDef = getWeaponById(itemId);
    const previousWeapon = save.weaponId;
    save.weaponId = itemId;
    save.inventory[index] = previousWeapon;
    return {
      ok: true,
      consumed: false,
      itemId,
      healApplied: 0,
      maxHpReached: false,
      mercyDelta: 0,
      damageDealt: 0,
      clearsKarma: false,
      defenseBoostAmount: 0,
      defenseBoostTurns: 0,
      boomboxRecharged: false,
      sfxEvents: ['SFX_EQUIP'],
      shadeEvent: 'RAD!',
      dialogueLines: [`* (Equipped ${weaponDef.name}! +${weaponDef.atBonus} AT)`],
    };
  }

  if (isArmorId(itemId)) {
    const armorDef = getArmorById(itemId);
    const previousArmor = save.armorId;
    save.armorId = itemId;
    save.inventory[index] = previousArmor;
    if (itemId === 'ARMOR_DAD_HELMET') {
      save.dadState.hasHelmet = true;
    }
    return {
      ok: true,
      consumed: false,
      itemId,
      healApplied: 0,
      maxHpReached: false,
      mercyDelta: 0,
      damageDealt: 0,
      clearsKarma: false,
      defenseBoostAmount: 0,
      defenseBoostTurns: 0,
      boomboxRecharged: false,
      sfxEvents: ['SFX_EQUIP'],
      shadeEvent: itemId === 'ARMOR_DAD_HELMET' ? 'THX' : 'COOL',
      dialogueLines: [`* (Equipped ${armorDef.name}! +${armorDef.dfBonus} DF)`],
    };
  }

  if (isKeyItemId(itemId)) {
    const keyDef = getKeyItemById(itemId);
    if (itemId === 'KEY_SMOOCH_LOG' && context.enemyId === 'ENEMY_ERROR_SANS') {
      return {
        ok: true,
        consumed: false,
        itemId,
        healApplied: 0,
        maxHpReached: false,
        mercyDelta: 20,
        damageDealt: 0,
        clearsKarma: false,
        defenseBoostAmount: 0,
        defenseBoostTurns: 0,
        boomboxRecharged: false,
        sfxEvents: ['SFX_ERROR_GLITCH'],
        shadeEvent: 'LMAO',
        dialogueLines: [
          '* (You flash the Smooch Log within ten feet!)',
          'ERROR: GAH!! KEEP THAT CHEESY NOTEBOOK AWAY FROM MY SOCKETS!!',
        ],
      };
    }

    if (itemId === 'KEY_DADS_POLAROID') {
      return {
        ok: true,
        consumed: false,
        itemId,
        healApplied: 0,
        maxHpReached: false,
        mercyDelta: 0,
        damageDealt: 0,
        clearsKarma: false,
        defenseBoostAmount: 0,
        defenseBoostTurns: 0,
        boomboxRecharged: false,
        sfxEvents: ['SFX_DAD_CHUCKLE'],
        shadeEvent: 'REAL',
        dialogueLines: [
          '* (You glance at the Polaroid: "My coolest kid.")',
          '* (Warm porch light steadies your hands.)',
        ],
      };
    }

    return {
      ok: true,
      consumed: false,
      itemId,
      healApplied: 0,
      maxHpReached: false,
      mercyDelta: 0,
      damageDealt: 0,
      clearsKarma: false,
      defenseBoostAmount: 0,
      defenseBoostTurns: 0,
      boomboxRecharged: false,
      sfxEvents: ['SFX_MENU_CONFIRM'],
      dialogueLines: [`* (Checked ${keyDef.name}: ${keyDef.description})`],
    };
  }

  const consumable = getConsumableById(itemId);
  save.inventory.splice(index, 1);

  const sfxEvents: SfxId[] = [];
  const dialogueLines: string[] = [];
  let healApplied = 0;
  let maxHpReached = false;
  let speedMultiplier: number | undefined;
  let mercyDelta = 0;
  let damageDealt = 0;
  let clearsKarma = false;
  let defenseBoostAmount = 0;
  let defenseBoostTurns = 0;
  let boomboxRecharged = false;
  let shadeEvent: ShadeWord | undefined;

  if (consumable.healHp > 0) {
    const healOutcome = healPlayerHp(save, consumable.healHp);
    healApplied = healOutcome.healApplied;
    maxHpReached = healOutcome.maxedOut;
    sfxEvents.push('SFX_ITEM_MUNCH', 'SFX_HEAL');
  }

  if (itemId === 'ITEM_RAD_POP') {
    dialogueLines.push(
      maxHpReached
        ? '* (You chomped the Rad-Pop! Your HP was maxed out!)'
        : `* (You chomped the Rad-Pop and recovered ${healApplied} HP!)`,
    );
  } else if (itemId === 'ITEM_NEON_FIZZ') {
    const boostPct = consumable.speedBoostPct ?? 20;
    speedMultiplier = 1 + boostPct / 100;
    shadeEvent = 'RAD!';
    dialogueLines.push(
      maxHpReached
        ? '* (Chugged Neon Fizz! Your HP was maxed out! +20% SOUL speed next turn!)'
        : `* (Chugged Neon Fizz! +${healApplied} HP and +20% SOUL speed next turn!)`,
    );
  } else if (itemId === 'ITEM_MIXTAPE_DEMO') {
    sfxEvents.push('SFX_TAPE_SWAP');
    if (context.enemyId === 'ENEMY_ERROR_SANS') {
      mercyDelta = 0;
      sfxEvents.push('SFX_ERROR_GLITCH');
      shadeEvent = 'BRUH';
      dialogueLines.push(
        `* (Dropped Mixtape #1! Recovered ${healApplied} HP—but Error!Sans glitches out of the beat! 0% Mercy.)`,
      );
    } else {
      mercyDelta = consumable.mercyBonusPct ?? 25;
      shadeEvent = 'COOL';
      dialogueLines.push(
        `* (Dropped Mixtape #1! +${healApplied} HP and +${mercyDelta}% Mercy groove!)`,
      );
    }
  } else if (itemId === 'ITEM_EXPLOSIVE_FURBY') {
    const useMercyDistraction =
      context.furbyMode === 'mercy' ||
      (context.furbyMode === undefined && isTechOrChaosEnemy(context.enemyId));
    sfxEvents.push('SFX_FURBY_POP');
    const furbyLine = pickSlangBark('furbyThrow', context.rngFloat);
    if (useMercyDistraction) {
      mercyDelta = consumable.mercyBonusPct ?? 35;
      shadeEvent = 'LMAO';
      dialogueLines.push(
        `* (${furbyLine})`,
        `* (UH-OH!! Confetti chaos distracts the target for +${mercyDelta}% Mercy!)`,
      );
    } else {
      damageDealt = consumable.battleDamage ?? 18;
      shadeEvent = 'OOPS';
      dialogueLines.push(
        `* (${furbyLine})`,
        `* (UH-OH!! *CONFETTI KA-BOOM!* Dealt ${damageDealt} confetti damage!)`,
      );
    }
  } else if (itemId === 'ITEM_DAD_BURGER') {
    clearsKarma = consumable.clearsKarma === true;
    sfxEvents.push('SFX_DAD_CHUCKLE');
    shadeEvent = 'THX';
    dialogueLines.push(
      maxHpReached
        ? "* (Ate Dad's Charcoal Burger! HP maxed out and all KARMA cleared!)"
        : `* (Ate Dad's Charcoal Burger! +${healApplied} HP and wiped all KARMA stacks!)`,
    );
  } else if (itemId === 'ITEM_PORCH_COCOA') {
    defenseBoostAmount = consumable.defenseBoostAmount ?? 2;
    defenseBoostTurns = consumable.defenseBoostTurns ?? 2;
    shadeEvent = 'REAL';
    dialogueLines.push(
      maxHpReached
        ? `* (Sipped Warm Porch Cocoa! HP maxed out! +${defenseBoostAmount} DF for ${defenseBoostTurns} turns.)`
        : `* (Sipped Warm Porch Cocoa! +${healApplied} HP and +${defenseBoostAmount} DF for ${defenseBoostTurns} turns.)`,
    );
  } else {
    // ITEM_AA_PACK
    boomboxRecharged = consumable.boomboxRecharge === true;
    save.flags.boomboxRecharged = true;
    const techEnemy = isTechOrChaosEnemy(context.enemyId);
    mercyDelta = techEnemy ? (consumable.mercyBonusPct ?? 15) : 0;
    shadeEvent = 'COOL';
    dialogueLines.push(
      techEnemy
        ? `* (Popped in a Fresh AA Pack! +${healApplied} HP, Boombox topped up, and +${mercyDelta}% Mercy!)`
        : `* (Popped in a Fresh AA Pack! +${healApplied} HP and Boombox battery topped up!)`,
    );
  }

  return {
    ok: true,
    consumed: true,
    itemId,
    healApplied,
    maxHpReached,
    ...(speedMultiplier !== undefined ? { speedMultiplier } : {}),
    mercyDelta,
    damageDealt,
    clearsKarma,
    defenseBoostAmount,
    defenseBoostTurns,
    boomboxRecharged,
    sfxEvents,
    ...(shadeEvent !== undefined ? { shadeEvent } : {}),
    dialogueLines,
  };
}
