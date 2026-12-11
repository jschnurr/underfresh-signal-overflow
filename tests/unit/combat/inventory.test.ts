import { describe, expect, it } from 'vitest';
import { addItemToInventory, dropInventoryItem, useCombatItem } from '../../../src/combat/index.js';
import { makeSave } from './helpers.js';

describe('inventory', () => {
  it('enforces the 8-slot inventory overflow guard without mutating save.inventory', () => {
    const save = makeSave({
      inventory: [
        'ITEM_RAD_POP',
        'ITEM_RAD_POP',
        'ITEM_RAD_POP',
        'ITEM_RAD_POP',
        'ITEM_RAD_POP',
        'ITEM_RAD_POP',
        'ITEM_RAD_POP',
        'ITEM_RAD_POP',
      ],
    });

    const res = addItemToInventory(save, 'ITEM_DAD_BURGER');
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('INVENTORY_FULL');
    expect(save.inventory).toHaveLength(8);
  });

  it('prevents dropping Key Items and ARMOR_DAD_HELMET while allowing normal consumables to drop', () => {
    const save = makeSave({
      inventory: ['KEY_DADS_POLAROID', 'KEY_BOOMBOX', 'ARMOR_DAD_HELMET', 'ITEM_RAD_POP'],
    });

    expect(dropInventoryItem(save, 0).ok).toBe(false);
    expect(dropInventoryItem(save, 1).ok).toBe(false);
    expect(dropInventoryItem(save, 2).ok).toBe(false);
    expect(save.inventory).toHaveLength(4);

    const dropPop = dropInventoryItem(save, 3);
    expect(dropPop.ok).toBe(true);
    expect(save.inventory).toHaveLength(3);
  });

  it('clamps healing to maxHp and exercises all 7 consumables with exact lore effects', () => {
    // 1. ITEM_RAD_POP (+10 HP) & maxHp clamp
    const s1 = makeSave({ hp: 15, maxHp: 20, inventory: ['ITEM_RAD_POP'] });
    const r1 = useCombatItem(s1, 0, { enemyId: 'ENEMY_SKATER_MOLDSMAL' });
    expect(r1.consumed).toBe(true);
    expect(s1.hp).toBe(20);
    expect(r1.healApplied).toBe(5);
    expect(r1.maxHpReached).toBe(true);

    // 2. ITEM_NEON_FIZZ (+14 HP, +20% SOUL speed next turn)
    const s2 = makeSave({ hp: 4, maxHp: 20, inventory: ['ITEM_NEON_FIZZ'] });
    const r2 = useCombatItem(s2, 0, { enemyId: 'ENEMY_HYPER_FURBY' });
    expect(s2.hp).toBe(18);
    expect(r2.speedMultiplier).toBe(1.2);

    // 3. ITEM_MIXTAPE_DEMO (+6 HP + +25% Mercy on non-Error; 0% Mercy on Error!Sans)
    const s3a = makeSave({ hp: 10, maxHp: 20, inventory: ['ITEM_MIXTAPE_DEMO'] });
    const r3a = useCombatItem(s3a, 0, { enemyId: 'ENEMY_DJ_BLOOK' });
    expect(s3a.hp).toBe(16);
    expect(r3a.mercyDelta).toBe(25);

    const s3b = makeSave({ hp: 10, maxHp: 20, inventory: ['ITEM_MIXTAPE_DEMO'] });
    const r3b = useCombatItem(s3b, 0, { enemyId: 'ENEMY_ERROR_SANS' });
    expect(s3b.hp).toBe(16);
    expect(r3b.mercyDelta).toBe(0);
    expect(r3b.sfxEvents).toContain('SFX_ERROR_GLITCH');

    // 4. ITEM_EXPLOSIVE_FURBY (18 dmg on non-tech vs +35% Mercy on tech/chaos)
    const s4a = makeSave({ inventory: ['ITEM_EXPLOSIVE_FURBY'] });
    const r4a = useCombatItem(s4a, 0, { enemyId: 'ENEMY_SKATER_MOLDSMAL' });
    expect(r4a.damageDealt).toBe(18);
    expect(r4a.mercyDelta).toBe(0);

    const s4b = makeSave({ inventory: ['ITEM_EXPLOSIVE_FURBY'] });
    const r4b = useCombatItem(s4b, 0, { enemyId: 'ENEMY_HYPER_FURBY' });
    expect(r4b.damageDealt).toBe(0);
    expect(r4b.mercyDelta).toBe(35);

    // 5. ITEM_DAD_BURGER (+18 HP + clearsKarma)
    const s5 = makeSave({ hp: 1, maxHp: 20, inventory: ['ITEM_DAD_BURGER'] });
    const r5 = useCombatItem(s5, 0, { enemyId: 'ENEMY_ERROR_SANS' });
    expect(s5.hp).toBe(19);
    expect(r5.clearsKarma).toBe(true);
    expect(r5.sfxEvents).toContain('SFX_DAD_CHUCKLE');

    // 6. ITEM_PORCH_COCOA (+15 HP + +2 DF for 2 turns)
    const s6 = makeSave({ hp: 3, maxHp: 20, inventory: ['ITEM_PORCH_COCOA'] });
    const r6 = useCombatItem(s6, 0, { enemyId: 'ENEMY_TRUE_FRESH' });
    expect(s6.hp).toBe(18);
    expect(r6.defenseBoostAmount).toBe(2);
    expect(r6.defenseBoostTurns).toBe(2);

    // 7. ITEM_AA_PACK (+8 HP + boomboxRecharge + +15% Mercy on tech foes)
    const s7 = makeSave({ hp: 5, maxHp: 20, inventory: ['ITEM_AA_PACK'] });
    const r7 = useCombatItem(s7, 0, { enemyId: 'ENEMY_HYPER_FURBY' });
    expect(s7.hp).toBe(13);
    expect(r7.boomboxRecharged).toBe(true);
    expect(s7.flags.boomboxRecharged).toBe(true);
    expect(r7.mercyDelta).toBe(15);
  });

  it('swaps weapons and armors cleanly without altering inventory slot count and preserves key items', () => {
    const save = makeSave({
      weaponId: 'WEAPON_WHIFFLE_BAT',
      armorId: 'ARMOR_CLASSIC_YOLO',
      inventory: ['WEAPON_BOOMBOX_DECK', 'ARMOR_DAD_HELMET', 'KEY_SMOOCH_LOG'],
    });

    const wRes = useCombatItem(save, 0, { enemyId: 'ENEMY_ERROR_SANS' });
    expect(wRes.consumed).toBe(false);
    expect(wRes.sfxEvents).toContain('SFX_EQUIP');
    expect(save.weaponId).toBe('WEAPON_BOOMBOX_DECK');
    expect(save.inventory[0]).toBe('WEAPON_WHIFFLE_BAT');

    const aRes = useCombatItem(save, 1, { enemyId: 'ENEMY_ERROR_SANS' });
    expect(aRes.sfxEvents).toContain('SFX_EQUIP');
    expect(save.armorId).toBe('ARMOR_DAD_HELMET');
    expect(save.dadState.hasHelmet).toBe(true);
    expect(save.inventory[1]).toBe('ARMOR_CLASSIC_YOLO');

    const kRes = useCombatItem(save, 2, { enemyId: 'ENEMY_ERROR_SANS' });
    expect(kRes.consumed).toBe(false);
    expect(kRes.mercyDelta).toBe(20);
    expect(save.inventory).toHaveLength(3);
  });
});
