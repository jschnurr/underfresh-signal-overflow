import { describe, expect, it } from 'vitest';
import { createDefaultSaveData } from '../../../src/engine/SaveManager.js';
import { ENDINGS, evaluateEnding } from '../../../src/lore/endings.js';
import {
  ARMORS,
  COLLECTIBLES,
  CONSUMABLES,
  KEY_ITEMS,
  MIXTAPES,
  WEAPONS,
  canDropItem,
  getAnyItemById,
  getArmorById,
  getCollectibleById,
  getConsumableById,
  getKeyItemById,
  getMixtapeById,
  getWeaponById,
} from '../../../src/lore/items.js';

describe('Items, Mixtapes, Collectibles & 4 Endings', () => {
  it('defines exact weapons, armors, consumables, undroppable key items, collectibles, and mixtapes', () => {
    expect(Object.keys(WEAPONS)).toHaveLength(3);
    expect(getWeaponById('WEAPON_WHIFFLE_BAT').atBonus).toBe(4);
    expect(getAnyItemById('WEAPON_WHIFFLE_BAT').category).toBe('WEAPON');
    expect(getWeaponById('WEAPON_BOOMBOX_DECK').weaponBars).toBe(3);

    expect(Object.keys(ARMORS)).toHaveLength(3);
    expect(getArmorById('ARMOR_CLOUDY_SHADES').bonusInvTicks).toBe(30);
    const dadHelmet = getArmorById('ARMOR_DAD_HELMET');
    expect(dadHelmet.dfBonus).toBe(7);
    expect(dadHelmet.bonusInvTicks).toBe(36);
    expect(dadHelmet.karmaResistPct).toBe(35);
    expect(canDropItem('ARMOR_DAD_HELMET')).toBe(false);

    expect(Object.keys(CONSUMABLES)).toHaveLength(7);
    expect(getConsumableById('ITEM_DAD_BURGER').healHp).toBe(18);
    expect(getConsumableById('ITEM_DAD_BURGER').clearsKarma).toBe(true);
    expect(canDropItem('ITEM_RAD_POP')).toBe(true);

    expect(Object.keys(KEY_ITEMS)).toHaveLength(5);
    for (const keyId of Object.keys(KEY_ITEMS) as (keyof typeof KEY_ITEMS)[]) {
      expect(getKeyItemById(keyId).droppable).toBe(false);
      expect(canDropItem(keyId)).toBe(false);
      expect(getAnyItemById(keyId).category).toBe('KEY');
    }

    expect(Object.keys(COLLECTIBLES)).toHaveLength(11);
    expect(getCollectibleById('COLLECT_PJ_SKETCH').roomId).toBe('ROOM_DOODLE_SPHERE');

    expect(Object.keys(MIXTAPES)).toHaveLength(6);
    expect(getMixtapeById('TAPE_05_PORCH_LIGHT').isPorchTheme).toBe(true);
    expect(getMixtapeById('TAPE_05_PORCH_LIGHT').bpm).toBe(82);
  });

  it('partitions all 4 endings cleanly and supports Visit-3 redemption into ENDING_STAR', () => {
    expect(Object.keys(ENDINGS)).toEqual(['ENDING_A', 'ENDING_B', 'ENDING_C', 'ENDING_STAR']);

    const cleanDad = createDefaultSaveData().dadState;

    // Ending A: Pacifist without Dad
    expect(
      evaluateEnding({
        climaxOutcome: 'MERCY',
        dadState: cleanDad,
        bonkedCount: 0,
        maskCrack: 0,
      }).id,
    ).toBe('ENDING_A');

    // Ending B: Neutral / rushed without unmasked Porch
    expect(
      evaluateEnding({
        climaxOutcome: 'MERCY',
        dadState: cleanDad,
        bonkedCount: 2,
        maskCrack: 1,
      }).id,
    ).toBe('ENDING_B');

    // Ending C: High aggression / True!Fresh surge
    expect(
      evaluateEnding({
        climaxOutcome: 'FIGHT',
        dadState: cleanDad,
        bonkedCount: 4,
        maskCrack: 2,
      }).id,
    ).toBe('ENDING_C');
    expect(
      evaluateEnding({
        climaxOutcome: 'TRUE_FRESH_SURGE',
        dadState: cleanDad,
        bonkedCount: 0,
        maskCrack: 0,
      }).id,
    ).toBe('ENDING_C');

    // Ending ★ via PORCH_REMEMBERED
    const porchDad = {
      ...cleanDad,
      discovered: true,
      visits: 3,
      affection: 3,
      hasPolaroid: true,
      hasBadge: true,
    };
    expect(
      evaluateEnding({
        climaxOutcome: 'PORCH_REMEMBERED',
        dadState: porchDad,
        bonkedCount: 0,
        maskCrack: 0,
      }).id,
    ).toBe('ENDING_STAR');

    // Ending ★ Visit-3 redemption even with prior fights (bonkedCount > 0 & maskCrack > 0)
    expect(
      evaluateEnding({
        climaxOutcome: 'MERCY',
        dadState: porchDad,
        bonkedCount: 3,
        maskCrack: 2,
        visit3Unmasked: true,
      }).id,
    ).toBe('ENDING_STAR');

    // Ending ★ derived cleanly at DAD_VISIT_STAGES[3].minAffection === 2 when visit3Unmasked omitted
    const minAffectionVisit3Dad = {
      ...cleanDad,
      discovered: true,
      visits: 3,
      affection: 2,
      hasPolaroid: true,
      hasBadge: true,
    };
    expect(
      evaluateEnding({
        climaxOutcome: 'MERCY',
        dadState: minAffectionVisit3Dad,
        bonkedCount: 0,
        maskCrack: 0,
      }).id,
    ).toBe('ENDING_STAR');
  });

  it('guards item, collectible, and mixtape lookups against prototype-chain keys', () => {
    for (const protoKey of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      expect(getAnyItemById(protoKey)).toBeUndefined();
      expect(getWeaponById(protoKey)).toBeUndefined();
      expect(getArmorById(protoKey)).toBeUndefined();
      expect(getConsumableById(protoKey)).toBeUndefined();
      expect(getKeyItemById(protoKey)).toBeUndefined();
      expect(getCollectibleById(protoKey)).toBeUndefined();
      expect(getMixtapeById(protoKey)).toBeUndefined();
      expect(canDropItem(protoKey)).toBe(false);
    }
  });
});
