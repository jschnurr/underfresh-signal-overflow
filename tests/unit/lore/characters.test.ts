import { describe, expect, it } from 'vitest';
import { SPEAKER_IDS } from '../../../src/engine/constants.js';
import {
  CHARACTERS,
  CHARACTER_IDS,
  VOICE_BLIP_PROFILES,
  getCharacterProfile,
  getMetaResetGreeting,
  getVoiceBlipSpec,
} from '../../../src/lore/characters.js';

describe('Characters bible, voice blips & meta-reset greetings', () => {
  it('covers full 14-character + Narrator cast and all 6 font tags', () => {
    expect(CHARACTER_IDS).toHaveLength(15);

    const fontTags = new Set(CHARACTER_IDS.map((id) => CHARACTERS[id].fontTag));
    expect(fontTags).toEqual(
      new Set(['Comic', 'ALLCAPS_PAPYRUS', 'GLITCH', 'SANS_LOWER', 'PORCH_SERIF', 'MONO']),
    );

    expect(CHARACTERS.FRESH.portraits).toHaveLength(8);
    expect(CHARACTERS.FRESH.rainbowText).toBe(true);

    expect(CHARACTERS.PAPYRUS.fontTag).toBe('ALLCAPS_PAPYRUS');
    expect(CHARACTERS.PAPYRUS.noLeadingAsterisk).toBe(true);
    expect(CHARACTERS.PAPYRUS.textTransform).toBe('uppercase');
    expect(CHARACTERS.PAPYRUS.signatureQuotes.some((q) => q.includes('NO NEON WINDBREAKER'))).toBe(
      true,
    );

    expect(CHARACTERS.ERROR.canonNotes.join(' ')).toContain('haphephobia');
    expect(CHARACTERS.ERROR.canonNotes.join(' ')).toContain('Code Immunity');
    expect(CHARACTERS.ERROR.signatureQuotes.join(' ')).toContain('MALL');

    expect(CHARACTERS.INK.canonNotes.join(' ')).toContain('paint vials');
    expect(CHARACTERS.FRESH_INK.signatureQuotes[0]).toContain('BOOYAH');
    expect(CHARACTERS.ALPHYS.signatureQuotes[0]).toContain('89.4 FM');
    expect(CHARACTERS.PJ.canonNotes.join(' ')).toContain('platonic');
    expect(CHARACTERS.BLUEBERRY.signatureQuotes[0]).toContain('FRIENCHMAN');
    expect(CHARACTERS.DAD.homeRoom).toBe('ROOM_DAD_PORCH');
  });

  it('maps all 18 SpeakerIds to valid VoiceBlipSpecs and character profiles', () => {
    expect(Object.keys(VOICE_BLIP_PROFILES)).toHaveLength(18);

    for (const speakerId of SPEAKER_IDS) {
      const blip = getVoiceBlipSpec(speakerId);
      expect(blip.speakerId).toBe(speakerId);
      expect(blip.minHz).toBeLessThanOrEqual(blip.baseFreqHz);
      expect(blip.baseFreqHz).toBeLessThanOrEqual(blip.maxHz);
      expect(blip.durationMs).toBeGreaterThan(0);
      expect(blip.gain).toBeGreaterThan(0);
      expect(blip.gain).toBeLessThanOrEqual(1);

      const profile = getCharacterProfile(speakerId);
      expect(profile.displayName.length).toBeGreaterThan(0);
    }

    expect(getCharacterProfile('FRESH_LAUGHING').id).toBe('FRESH');
    expect(getCharacterProfile('TRUE_FRESH').id).toBe('FRESH');
    expect(getCharacterProfile('FURBY').id).toBe('PEACH');
  });

  it('produces distinct meta-reset greetings across boot, endings, and 3+ resets', () => {
    const firstBoot = getMetaResetGreeting({
      resetCount: 0,
      endingsSeen: [],
      dadRemembered: false,
    });
    expect(firstBoot.speakerId).toBe('FRESH');
    expect(firstBoot.shadeWord).toBe('YOLO');

    const starGreeting = getMetaResetGreeting({
      resetCount: 1,
      endingsSeen: ['ENDING_STAR'],
      dadRemembered: true,
    });
    expect(starGreeting.speakerId).toBe('DAD');
    expect(starGreeting.shadeWord).toBe('LUVU');

    const staticGreeting = getMetaResetGreeting({
      resetCount: 1,
      endingsSeen: ['ENDING_C'],
      dadRemembered: false,
    });
    expect(staticGreeting.speakerId).toBe('GENO');
    expect(staticGreeting.shadeWord).toBe('WAIT');

    const multiReset = getMetaResetGreeting({
      resetCount: 3,
      endingsSeen: ['ENDING_B'],
      dadRemembered: false,
    });
    expect(multiReset.speakerId).toBe('GENO');
    expect(multiReset.line).toContain('reset #3');

    const encore = getMetaResetGreeting({
      resetCount: 1,
      endingsSeen: ['ENDING_A'],
      dadRemembered: false,
    });
    expect(encore.speakerId).toBe('FRESH');
    expect(encore.shadeWord).toBe('RAD!');

    const quietReset = getMetaResetGreeting({
      resetCount: 1,
      endingsSeen: ['ENDING_B'],
      dadRemembered: false,
    });
    expect(quietReset.speakerId).toBe('GENO');
    expect(quietReset.shadeWord).toBe('REAL');
  });

  it('guards character and voice-blip lookups against prototype-chain keys', () => {
    for (const protoKey of ['__proto__', 'constructor', 'toString', 'valueOf']) {
      expect(getCharacterProfile(protoKey)).toBeUndefined();
      expect(getVoiceBlipSpec(protoKey)).toBeUndefined();
    }
  });
});
