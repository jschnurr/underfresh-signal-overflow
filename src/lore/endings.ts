import type { EndingId } from '../types/game.js';
import type { EndingDefinition, EndingEvaluationInput } from '../types/lore.js';

export const ENDINGS: Readonly<Record<EndingId, EndingDefinition>> = {
  ENDING_A: {
    id: 'ENDING_A',
    title: 'ENDING A // MAXIMUM RADICAL',
    subtitle: 'Pacifist Vibe-Check Ending',
    themeColor: '#00F5D4',
    shadeWord: 'RAD!',
    trackId: 'TAPE_01_RADICAL_CHILL',
    summary:
      'Fresh refuses to drain anyone, pairs with Fresh!Ink in a Booyah spray-paint finale, talks Error down from three respectful feet away, and saves Neon Snowdin’s color—still wearing his shades in public, quietly proud.',
    epilogueBeats: [
      {
        id: 'end_a_1',
        speaker: 'FRESH_INK',
        expression: 'fresh_ink_booyah',
        shadeWord: 'LMAO',
        text: 'BOOYAH!! Look at that sky—back to full 1995 technicolor, broski!',
      },
      {
        id: 'end_a_2',
        speaker: 'FRESH',
        expression: 'chill_yolo',
        shadeWord: 'RAD!',
        text: 'Kept the shades locked on YOLO in public, kept everybody standing. Not bad for a wandering vibe-collector, huh?',
      },
    ],
  },
  ENDING_B: {
    id: 'ENDING_B',
    title: 'ENDING B // JUST A COOL DUDE',
    subtitle: 'Survivalist Mask Ending',
    themeColor: '#8A2BE2',
    shadeWord: '[OFF]',
    trackId: 'TAPE_01_RADICAL_CHILL',
    summary:
      'Everyone cheers Fresh as "the funny 90s guy" while the deeper walls stay up. Alone in his dark crib afterward, Fresh sets his shades aside as [OFF] while Peach blinks quietly on the shelf.',
    epilogueBeats: [
      {
        id: 'end_b_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: '[OFF]',
        text: '* (The party echoes fade outside. Fresh sets his shades down in an empty room while Peach blinks softly in the dark.)',
      },
      {
        id: 'end_b_2',
        speaker: 'FRESH',
        expression: 'shaken_wait',
        shadeWord: '[OFF]',
        text: '...Same time tomorrow, I guess. Keep smiling for the crowd, right?',
      },
    ],
  },
  ENDING_C: {
    id: 'ENDING_C',
    title: 'ENDING C // STATIC OVERDRIVE',
    subtitle: 'True!Fresh Glitch Breakdown',
    themeColor: '#FF1E56',
    shadeWord: '[STATIC]',
    trackId: 'TAPE_06_MEGALORADICAL',
    summary:
      'Driven by survival panic and cracked mask escalation, True!Fresh erupts in violet flame and tentacles to blow the Signal Wipe apart—saving his existence while Error, Geno, and Ink recoil.',
    epilogueBeats: [
      {
        id: 'end_c_1',
        speaker: 'TRUE_FRESH',
        expression: 'true_fresh_crack',
        shadeWord: '[STATIC]',
        text: 'TOLD YOU NOBODY ERASES ME. KEEP BACK OR STAY STATIC.',
      },
      {
        id: 'end_c_2',
        speaker: 'GENO',
        expression: 'serious_warn',
        shadeWord: '[STATIC]',
        text: '...nobody’s cheering this time, fresh. rewind when you want another shot.',
      },
    ],
  },
  ENDING_STAR: {
    id: 'ENDING_STAR',
    title: 'ENDING ★ // PORCHLIGHT FREQUENCY',
    subtitle: 'Secret True-Heart Ending',
    themeColor: '#FFB347',
    shadeWord: 'LUVU',
    trackId: 'TAPE_05_PORCH_LIGHT',
    summary:
      'Holding Dad’s Polaroid from Visit 3 ("Shades Off on the Porch"), Fresh skates away from the noisy crowd, tunes to 89.4 FM, accepts a warm charcoal burger wearing his reflector pads, and lowers his shades in total peace.',
    epilogueBeats: [
      {
        id: 'end_star_1',
        speaker: 'DAD',
        expression: 'unmasked_embrace_gentle',
        shadeWord: 'REAL',
        text: 'Heard your wheels on the boardwalk, kiddo. Saved you the crispy edge of a charcoal burger—and look at you still wearing the reflector pads!',
      },
      {
        id: 'end_star_2',
        speaker: 'FRESH',
        expression: 'unmasked_soft',
        shadeWord: 'LUVU',
        text: "You're still my favorite broadcast in the whole multiverse, Pops. No filter needed.",
        censorMode: 'never',
      },
    ],
  },
};

export function evaluateEnding(input: EndingEvaluationInput): EndingDefinition {
  const unmaskedVisit3 =
    input.visit3Unmasked ??
    (input.dadState.hasPolaroid ||
      (input.dadState.visits >= 3 &&
        (input.dadState.affection >= 2 || input.dadState.jokesHeard.length >= 3)));

  if (
    input.climaxOutcome === 'PORCH_REMEMBERED' ||
    (input.climaxOutcome === 'MERCY' && input.dadState.hasPolaroid && unmaskedVisit3)
  ) {
    return ENDINGS.ENDING_STAR;
  }

  if (
    input.climaxOutcome === 'TRUE_FRESH_SURGE' ||
    (input.climaxOutcome === 'FIGHT' && (input.maskCrack >= 4 || input.bonkedCount >= 4))
  ) {
    return ENDINGS.ENDING_C;
  }

  if (input.climaxOutcome === 'MERCY' && input.bonkedCount === 0 && input.maskCrack < 3) {
    return ENDINGS.ENDING_A;
  }

  return ENDINGS.ENDING_B;
}
