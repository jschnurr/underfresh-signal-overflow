import { describe, expect, it } from 'vitest';
import { createDefaultSaveData } from '../../../src/engine/SaveManager.js';
import type { JokeId } from '../../../src/types/game.js';
import {
  DAD_BEHAVIORS,
  DAD_JOKES,
  POPS_PORCH_FREQUENCY,
  evaluateDadVisit,
  selectNextDadJoke,
  validatePorchDiscovery,
} from '../../../src/lore/dadJokes.js';
import { ALL_SHADE_WORDS } from '../../../src/lore/shades.js';

describe('Deep-Cut Dad ("Pops") 18 jokes, behaviors, visits & 89.4 FM discovery', () => {
  it('defines 18 categorized jokes with canonical ShadeWords, setup pauses, and SFX cues', () => {
    expect(DAD_JOKES).toHaveLength(18);
    expect(POPS_PORCH_FREQUENCY).toBe(89.4);

    const categoryCounts = new Map<string, number>();
    const shadeSet = new Set(ALL_SHADE_WORDS);

    for (const joke of DAD_JOKES) {
      categoryCounts.set(joke.category, (categoryCounts.get(joke.category) ?? 0) + 1);
      expect(joke.pauseMs).toBeGreaterThan(0);
      expect(shadeSet.has(joke.shadeTransition.from)).toBe(true);
      expect(shadeSet.has(joke.shadeTransition.to)).toBe(true);
      expect(joke.sfxCues).toContain('SFX_DAD_CHUCKLE');
      expect(joke.sfxCues).toContain('SFX_FRESH_LAUGH');
      expect(joke.freshReaction.length).toBeGreaterThan(10);
    }

    expect(categoryCounts.get('SKELETON')).toBe(5);
    expect(categoryCounts.get('TECH_90S')).toBe(5);
    expect(categoryCounts.get('SHADES_SKATE')).toBe(5);
    expect(categoryCounts.get('MULTIVERSE')).toBe(3);
  });

  it('selects all 18 jokes deterministically without repeats, then emits banter on 19th+ request', () => {
    const heard: JokeId[] = [];
    for (let i = 0; i < 18; i += 1) {
      const sel = selectNextDadJoke(heard, { visitTier: 3, rng: () => (i % 5) / 5 });
      expect(sel.exhausted).toBe(false);
      expect(sel.joke).not.toBeNull();
      if (sel.joke !== null) {
        expect(heard).not.toContain(sel.joke.id);
        heard.push(sel.joke.id);
      }
      expect(sel.remainingCount).toBe(17 - i);
    }

    expect(heard).toHaveLength(18);

    const req19 = selectNextDadJoke(heard, { rng: () => 0 });
    expect(req19.exhausted).toBe(true);
    expect(req19.joke).toBeNull();
    expect(req19.remainingCount).toBe(0);
    expect(req19.banter).toContain('cassette');

    const req20 = selectNextDadJoke(heard, { rng: () => 0.99 });
    expect(req20.exhausted).toBe(true);
    expect(req20.banter).not.toBeNull();
  });

  it('defines all 5 authentic dad behaviors and Visit 1 -> 2 -> 3 -> 4+ arc', () => {
    expect(Object.keys(DAD_BEHAVIORS)).toEqual([
      'food_check',
      'safety_gear',
      'aa_batteries',
      'reading_glasses_squint',
      'shade_wiping',
    ]);

    const dad = createDefaultSaveData().dadState;
    const v1 = evaluateDadVisit(dad);
    expect(v1.nextVisitTier).toBe(1);
    expect(v1.stage.unlocksConsumables).toContain('ITEM_DAD_BURGER');

    dad.visits = 1;
    dad.affection = 1;
    const v2 = evaluateDadVisit(dad);
    expect(v2.nextVisitTier).toBe(2);
    expect(v2.stage.unlocksArmor).toBe('ARMOR_DAD_HELMET');

    dad.visits = 2;
    dad.affection = 2;
    const v3 = evaluateDadVisit(dad, { maskCrack: 3, bonkedCount: 2 });
    expect(v3.nextVisitTier).toBe(3);
    expect(v3.readyForVisit3Unmask).toBe(true);
    expect(v3.stage.title).toBe('Shades Off on the Porch');
    expect(v3.stage.unlocksUnmasked).toBe(true);
    expect(v3.stage.unlocksKeyItems).toEqual(['KEY_DADS_POLAROID', 'KEY_RAD_SON_BADGE']);

    dad.visits = 3;
    dad.hasPolaroid = true;
    const v4 = evaluateDadVisit(dad);
    expect(v4.nextVisitTier).toBe(4);
    expect(v4.stage.unlocksKeyItems).toBeUndefined();
  });

  it('validates 89.4 FM 3-clue chain, wrong frequencies, and alley kickflip shortcut', () => {
    const lockedWrongFreq = validatePorchDiscovery({
      method: 'BOOMBOX_TUNE',
      frequencyMhz: 88.5,
      hasCassetteNote: true,
      hasNpcWhispers: true,
      atAlleyCone: true,
    });
    expect(lockedWrongFreq.unlocked).toBe(false);
    expect(lockedWrongFreq.sfxEvents).toEqual(['SFX_TUNER_STATIC']);
    expect(lockedWrongFreq.shadeWord).toBe('NOPE');

    const lockedTooHigh = validatePorchDiscovery({
      method: 'BOOMBOX_TUNE',
      frequencyMhz: 101.9,
      hasCassetteNote: true,
      hasNpcWhispers: true,
      atAlleyCone: true,
    });
    expect(lockedTooHigh.unlocked).toBe(false);
    expect(lockedTooHigh.message).toContain('down toward 89.4 FM');

    const lockedAway = validatePorchDiscovery({
      method: 'BOOMBOX_TUNE',
      frequencyMhz: 89.4,
      hasCassetteNote: true,
      hasNpcWhispers: true,
      atAlleyCone: false,
    });
    expect(lockedAway.unlocked).toBe(false);
    expect(lockedAway.shadeWord).toBe('WAIT');

    const unlockedFull = validatePorchDiscovery({
      method: 'BOOMBOX_TUNE',
      frequencyMhz: 89.4,
      hasCassetteNote: true,
      hasNpcWhispers: true,
      atAlleyCone: true,
    });
    expect(unlockedFull.unlocked).toBe(true);
    expect(unlockedFull.earlyDiscovery).toBe(false);
    expect(unlockedFull.targetRoom).toBe('ROOM_DAD_PORCH');
    expect(unlockedFull.sfxEvents).toEqual(['SFX_SAVE_STAR']);

    const earlyGuess = validatePorchDiscovery({
      method: 'BOOMBOX_TUNE',
      frequencyMhz: 89.4,
      hasCassetteNote: false,
      hasNpcWhispers: false,
      atAlleyCone: true,
    });
    expect(earlyGuess.unlocked).toBe(true);
    expect(earlyGuess.earlyDiscovery).toBe(true);

    const kickflipUnlock = validatePorchDiscovery({
      method: 'ALLEY_KICKFLIP',
      hasCassetteNote: true,
      hasNpcWhispers: false,
      atAlleyCone: true,
      didKickflip: true,
    });
    expect(kickflipUnlock.unlocked).toBe(true);
    expect(kickflipUnlock.sfxEvents).toContain('SFX_KICKFLIP');

    const walkBlocked = validatePorchDiscovery({
      method: 'ALLEY_KICKFLIP',
      hasCassetteNote: true,
      hasNpcWhispers: true,
      atAlleyCone: true,
      didKickflip: false,
    });
    expect(walkBlocked.unlocked).toBe(false);
    expect(walkBlocked.shadeWord).toBe('OOF!');
  });

  it('never locks out Visit 3 Polaroid at visits >= 3, omits duplicate Visit 2 armor, and checks 89.4 FM symmetrically', () => {
    const delayedUnmask = createDefaultSaveData().dadState;
    delayedUnmask.discovered = true;
    delayedUnmask.visits = 3;
    delayedUnmask.affection = 2;
    delayedUnmask.jokesHeard = ['JOKE_01', 'JOKE_02', 'JOKE_03'];
    delayedUnmask.hasPolaroid = false;

    const visit3Prog = evaluateDadVisit(delayedUnmask);
    expect(visit3Prog.nextVisitTier).toBe(3);
    expect(visit3Prog.readyForVisit3Unmask).toBe(true);
    expect(visit3Prog.stage.title).toBe('Shades Off on the Porch');
    expect(visit3Prog.stage.unlocksUnmasked).toBe(true);
    expect(visit3Prog.stage.unlocksKeyItems).toEqual(['KEY_DADS_POLAROID', 'KEY_RAD_SON_BADGE']);

    const repeatVisit2WithHelmet = createDefaultSaveData().dadState;
    repeatVisit2WithHelmet.visits = 2;
    repeatVisit2WithHelmet.affection = 1;
    repeatVisit2WithHelmet.hasHelmet = true;
    repeatVisit2WithHelmet.hasPolaroid = false;

    const visit2Repeat = evaluateDadVisit(repeatVisit2WithHelmet);
    expect(visit2Repeat.nextVisitTier).toBe(2);
    expect(visit2Repeat.stage.unlocksArmor).toBeUndefined();
    expect(visit2Repeat.stage.unlocksConsumables).toEqual(['ITEM_PORCH_COCOA']);

    const lowBoundary = validatePorchDiscovery({
      method: 'BOOMBOX_TUNE',
      frequencyMhz: 89.35,
      hasCassetteNote: true,
      hasNpcWhispers: true,
      atAlleyCone: true,
    });
    const highBoundary = validatePorchDiscovery({
      method: 'BOOMBOX_TUNE',
      frequencyMhz: 89.45,
      hasCassetteNote: true,
      hasNpcWhispers: true,
      atAlleyCone: true,
    });
    expect(lowBoundary.unlocked).toBe(false);
    expect(highBoundary.unlocked).toBe(false);
    expect(
      validatePorchDiscovery({
        method: 'BOOMBOX_TUNE',
        frequencyMhz: 89.36,
        hasCassetteNote: true,
        hasNpcWhispers: true,
        atAlleyCone: true,
      }).unlocked,
    ).toBe(true);
    expect(
      validatePorchDiscovery({
        method: 'BOOMBOX_TUNE',
        frequencyMhz: 89.44,
        hasCassetteNote: true,
        hasNpcWhispers: true,
        atAlleyCone: true,
      }).unlocked,
    ).toBe(true);
  });
});
