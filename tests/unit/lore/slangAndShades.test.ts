import { describe, expect, it } from 'vitest';
import { SHADE_WORDS } from '../../../src/engine/constants.js';
import {
  ALL_SHADE_WORDS,
  SHADE_DEFINITIONS,
  getShadeDefinition,
  normalizeShadeWord,
  resolveShadeWord,
} from '../../../src/lore/shades.js';
import { SLANG_DICTIONARY, pickSlangBark } from '../../../src/lore/slang.js';

describe('Slang dictionary & YOLO Shades catalog', () => {
  it('defines all 21 canonical ShadeWords with valid hex colors and triggers', () => {
    expect(ALL_SHADE_WORDS).toHaveLength(21);
    expect(ALL_SHADE_WORDS).toEqual(SHADE_WORDS);

    for (const word of ALL_SHADE_WORDS) {
      const def = SHADE_DEFINITIONS[word];
      expect(def.word).toBe(word);
      expect(def.primaryColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(def.secondaryColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(def.glowColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(def.trigger.length).toBeGreaterThan(5);
      expect(def.meaning.length).toBeGreaterThan(5);
    }
  });

  it('normalizes informal variants and falls back safely on unknown words', () => {
    expect(normalizeShadeWord('O_O')).toBe('WAIT');
    expect(normalizeShadeWord('WUT')).toBe('WHAT');
    expect(normalizeShadeWord('[CRACKED]')).toBe('[STATIC]');
    expect(normalizeShadeWord('BROOO')).toBe('BRO');
    expect(normalizeShadeWord('XD')).toBe('LMAO');
    expect(normalizeShadeWord('TOTALLY_UNKNOWN')).toBe('YOLO');
    expect(getShadeDefinition('UNDEFINED_SHADE').word).toBe('YOLO');
  });

  it('suppresses [STATIC] on Pops Porch, boosts Porch laughs, and gates LUVU until Visit 3', () => {
    const porchResolved = resolveShadeWord(
      [{ word: '[STATIC]' }, { word: 'HAHA' }, { word: 'YOLO' }],
      { roomId: 'ROOM_DAD_PORCH' },
    );
    expect(porchResolved.word).toBe('HAHA');

    const gatedLuvu = resolveShadeWord([{ word: 'LUVU' }], {
      roomId: 'ROOM_DAD_PORCH',
      visit3Unmasked: false,
      trustLevel: 1,
    });
    expect(gatedLuvu.word).toBe('THX');

    const unlockedLuvu = resolveShadeWord([{ word: 'LUVU' }], {
      roomId: 'ROOM_DAD_PORCH',
      visit3Unmasked: true,
    });
    expect(unlockedLuvu.word).toBe('LUVU');

    expect(resolveShadeWord([], { forceUnmasked: false }).word).toBe('YOLO');
    expect(resolveShadeWord([], { forceUnmasked: true }).word).toBe('[OFF]');
  });

  it('provides 90s slang categories, D.A.R.E. PSAs, and deterministic bark selection', () => {
    expect(SLANG_DICTIONARY.greetings.length).toBeGreaterThanOrEqual(8);
    expect(SLANG_DICTIONARY.positive.length).toBeGreaterThanOrEqual(8);
    expect(SLANG_DICTIONARY.negative.length).toBeGreaterThanOrEqual(7);
    expect(SLANG_DICTIONARY.darePsa.some((line) => line.includes('NO WEED'))).toBe(true);

    const first = pickSlangBark('skateTrick');
    const clampedHigh = pickSlangBark('skateTrick', () => 1.2);
    const clampedLow = pickSlangBark('skateTrick', () => -0.5);
    expect(first).toBe(SLANG_DICTIONARY.proceduralBarks.skateTrick[0]);
    expect(clampedLow).toBe(SLANG_DICTIONARY.proceduralBarks.skateTrick[0]);
    expect(clampedHigh).toBe(
      SLANG_DICTIONARY.proceduralBarks.skateTrick[
        SLANG_DICTIONARY.proceduralBarks.skateTrick.length - 1
      ],
    );
    expect(pickSlangBark('porchWarmth', () => Number.NaN)).toBe(
      SLANG_DICTIONARY.proceduralBarks.porchWarmth[0],
    );
  });

  it('guards shade normalization and lookup helpers against prototype-chain keys', () => {
    for (const protoKey of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      expect(normalizeShadeWord(protoKey)).toBe('YOLO');
      expect(getShadeDefinition(protoKey).word).toBe('YOLO');
    }
  });
});
