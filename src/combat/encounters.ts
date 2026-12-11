import {
  CHARACTERS,
  MIXTAPES,
  SLANG_DICTIONARY,
  pickSlangBark,
  radCensor,
  resolveShadeWord,
} from '../lore/index.js';
import type { ActOption, EnemyDefinition } from '../types/combat.js';
import type {
  Direction,
  EnemyId,
  ISeededRNG,
  Rect,
  SaveData,
  SfxId,
  ShadeWord,
  SoulMode,
  SpeakerId,
} from '../types/game.js';
import type { ShadeCandidate, ShadeResolutionContext } from '../types/lore.js';
import type { CombatBullet } from './bullets.js';
import { DEFAULT_PURPLE_TRACK_YS, TRUE_FRESH_PHASE_FLOORS, WAVE_BOARD_RECTS } from './constants.js';
import type { BluePlatform } from './soulPhysics.js';

export const ENCOUNTERS: Readonly<Record<EnemyId, EnemyDefinition>> = {
  ENEMY_SKATER_MOLDSMAL: {
    id: 'ENEMY_SKATER_MOLDSMAL',
    name: '90s Skater Moldsmal',
    maxHp: 36,
    at: 4,
    df: 0,
    expReward: 5,
    styleReward: 10,
    canFlee: true,
    soulModes: ['RED'],
    actOptions: [
      {
        id: 'ACT_CHECK',
        label: 'Check',
        description: '90s SKATER MOLDSMAL — 4 AT / 0 DF. Just wobbling along on mini neon wheels.',
        deltaMercy: 0,
      },
      {
        id: 'ACT_KICKFLIP',
        label: 'Kickflip',
        description: 'Bust a rad 90s kickflip right over its jelly cap (+50% Mercy).',
        deltaMercy: 50,
        triggerShade: 'RAD!',
      },
      {
        id: 'ACT_COMPLIMENT',
        label: 'Compliment',
        description: 'Hype up its translucent teal aesthetic (+50% Mercy).',
        deltaMercy: 50,
        triggerShade: 'COOL',
      },
    ],
    introLine: '* (90s Skater Moldsmal glides into your lane on tiny neon wheels!)',
    spareLine: '* (YOU WON! 90s Skater Moldsmal wobbles off doing a sick heel-flip!)',
    defeatLine: '* (90s Skater Moldsmal bursts into harmless neon confetti! +5 EXP, +10 Style)',
  },
  ENEMY_HYPER_FURBY: {
    id: 'ENEMY_HYPER_FURBY',
    name: 'Hyper-Furby Swarm #77',
    maxHp: 65,
    at: 5,
    df: 2,
    expReward: 15,
    styleReward: 25,
    canFlee: true,
    soulModes: ['RED', 'BLUE_CYAN'],
    actOptions: [
      {
        id: 'ACT_CHECK',
        label: 'Check',
        description:
          'HYPER-FURBY SWARM #77 — 5 AT / 2 DF. Overclocked 1998 robotics chanting SKATE OR BE SK8ED.',
        deltaMercy: 0,
      },
      {
        id: 'ACT_FEED_AA',
        label: 'Feed AAA Battery',
        description: 'Toss a fresh battery into its buzzing hatch (+40% Mercy).',
        deltaMercy: 40,
        triggerShade: 'WHAT',
      },
      {
        id: 'ACT_PET_GENTLY',
        label: 'Pet Gently',
        description: 'Give Peach-approved soft ear pats (+35% Mercy).',
        deltaMercy: 35,
        triggerShade: 'COOL',
      },
      {
        id: 'ACT_PLAY_BOOMBOX',
        label: 'Play Boombox',
        description: 'Blast 90s Furby Funk to synchronize its dance chip (+35% Mercy).',
        deltaMercy: 35,
        triggerShade: 'RAD!',
      },
    ],
    introLine: '* (Hyper-Furby Swarm #77 locks onto your neon windbreaker! *WHIRRR*)',
    spareLine: '* (YOU WON! The Furby Swarm purrs and hops into Peach’s fan club!)',
    defeatLine: '* (Confetti springs pop across the floor... Fresh winces slightly. +15 EXP)',
  },
  ENEMY_DJ_BLOOK: {
    id: 'ENEMY_DJ_BLOOK',
    name: 'DJ Napstablook',
    maxHp: 80,
    at: 5,
    df: 3,
    expReward: 20,
    styleReward: 35,
    canFlee: true,
    soulModes: ['GREEN', 'PURPLE'],
    actOptions: [
      {
        id: 'ACT_CHECK',
        label: 'Check',
        description:
          'DJ NAPSTABLOOK — 5 AT / 3 DF. Spins lo-fi cassette beats in Carpet Alley. Needs a green-shield drum check.',
        deltaMercy: 0,
      },
      {
        id: 'ACT_REQUEST_REMIX',
        label: 'Request Remix',
        description: 'Ask Blook to spin a bouncy 90s cassette loop (+35% Mercy).',
        deltaMercy: 35,
        triggerShade: 'COOL',
      },
      {
        id: 'ACT_CHEER_BEAT',
        label: 'Cheer Beat',
        description: 'Hype up Blook’s drum transition from the alley floor (+35% Mercy).',
        deltaMercy: 35,
        triggerShade: 'RAD!',
      },
      {
        id: 'ACT_SWAP_MIXTAPE',
        label: 'Swap Mixtape',
        description: 'Trade rare Underground demo cassettes (+35% Mercy).',
        deltaMercy: 35,
        triggerShade: 'THX',
      },
    ],
    introLine:
      '* (DJ Napstablook cues up twin cassette turntables... "oh... ready for a drum check?")',
    spareLine: '* (YOU WON! DJ Napstablook floats off smiling: "thanks for vibing with me...")',
    defeatLine: '* (DJ Napstablook phases away quietly: "oh... sorry for harshing your vibe...")',
  },
  ENEMY_ERROR_SANS: {
    id: 'ENEMY_ERROR_SANS',
    name: 'Error!Sans',
    maxHp: 120,
    at: 6,
    df: 4,
    expReward: 40,
    styleReward: 60,
    canFlee: false,
    soulModes: ['RED', 'PURPLE', 'YELLOW'],
    actOptions: [
      {
        id: 'ACT_CHECK',
        label: 'Check',
        description:
          'ERROR!SANS — 6 AT / 4 DF. Severe haphephobia. Cannot erase Fresh thanks to Code Immunity. Ignores Mixtape #1.',
        deltaMercy: 0,
      },
      {
        id: 'ACT_CENSOR',
        label: 'Censor',
        description: 'Intercept Error’s glitching rage with RadCensor chirps (+30% Mercy).',
        deltaMercy: 30,
        triggerShade: 'NOPE',
      },
      {
        id: 'ACT_INVADE_SPACE',
        label: 'Invade Space / Hug?',
        description:
          'Step inside his three-foot bubble! Triggers ERROR.EXE haphephobia crash (+40% Mercy, anti-stunlock cooldown).',
        deltaMercy: 40,
        triggerShade: 'OOPS',
      },
      {
        id: 'ACT_JOKE',
        label: 'Joke',
        description: 'Tease him about Undernovela & that MommaCQ mall receipt (+35% Mercy).',
        deltaMercy: 35,
        triggerShade: 'LOL',
      },
    ],
    introLine: '* (Error!Sans tears open the Anti-Void! "gEt YoUr AnOmAlY sElf OuT oF hErE!!")',
    spareLine: '* (Error!Sans backs off three careful feet, glitches fiercely, and warps away!)',
    defeatLine:
      '* (Error!Sans dissolves in furious red static: "PARASITE!!" Fresh’s shades crack harder.)',
  },
  ENEMY_TRUE_FRESH: {
    id: 'ENEMY_TRUE_FRESH',
    name: 'True!Fresh / Inner Mirror',
    maxHp: 180,
    at: 7,
    df: 5,
    expReward: 99,
    styleReward: 100,
    canFlee: false,
    soulModes: ['RED', 'BLUE_CYAN', 'YELLOW', 'GREEN'],
    actOptions: [
      {
        id: 'ACT_CHECK',
        label: 'Check',
        description:
          'TRUE!FRESH // INNER MIRROR — 7 AT / 5 DF. Hollow sockets beneath neon plastic. FIGHTing fractures the mask.',
        deltaMercy: 0,
      },
      {
        id: 'ACT_UNCENSOR_TRUTH',
        label: 'Un-censor Truth',
        description: 'Let sincere fear speak past the broadcast censor (+35% Mercy).',
        deltaMercy: 35,
        triggerShade: 'WAIT',
      },
      {
        id: 'ACT_ACCEPT_PARASITE',
        label: 'Accept Parasite',
        description:
          'Acknowledge the purple star-parasite and cracked host without running (+35% Mercy).',
        deltaMercy: 35,
        triggerShade: 'REAL',
      },
      {
        id: 'ACT_FRESH_INK_ASSIST',
        label: 'Fresh!Ink Assist',
        description: 'Call Ink!Sans for a BOOYAH! paint-vial resonance team-up (+35% Mercy).',
        deltaMercy: 35,
        triggerShade: 'LMAO',
      },
      {
        id: 'ACT_REMEMBER_PORCH',
        label: 'Remember Porch',
        description:
          "Hold up Dad's Polaroid. Wipes KARMA, heals +10 HP, drops enemy DF, and opens the golden heart route.",
        highlightGold: true,
        requiresPolaroid: true,
        deltaMercy: 100,
        triggerShade: 'LUVU',
      },
    ],
    introLine:
      '* (The Doodle Sphere ripples into a neon mirror. Hollow sockets stare straight back at you.)',
    spareLine:
      '* (The static mirror settles into steady technicolor calm. You do not have to run anymore.)',
    defeatLine:
      '* (THE MIRROR SHATTERS IN VIOLET FLAME. True!Fresh stands alone amid crackling static.)',
  },
};

export function hasPolaroidKeepsake(save: Readonly<SaveData>): boolean {
  return save.dadState.hasPolaroid || save.inventory.includes('KEY_DADS_POLAROID');
}

export function getAvailableActOptions(
  enemyId: EnemyId,
  save: Readonly<SaveData>,
): readonly ActOption[] {
  const def = ENCOUNTERS[enemyId];
  const hasPolaroid = hasPolaroidKeepsake(save);
  return def.actOptions.filter((opt) => opt.requiresPolaroid !== true || hasPolaroid);
}

export function getEnemyPhaseHpFloor(enemyId: EnemyId, bossPhase: number): number {
  if (enemyId !== 'ENEMY_TRUE_FRESH') {
    return 0;
  }
  const clampedPhase = Math.max(0, Math.min(TRUE_FRESH_PHASE_FLOORS.length - 1, bossPhase));
  return TRUE_FRESH_PHASE_FLOORS[clampedPhase] ?? 0;
}

export function applyEnemyDamage(
  enemyId: EnemyId,
  currentHp: number,
  rawDamage: number,
  bossPhase: number,
): { readonly nextHp: number; readonly clampedByPhaseFloor: boolean } {
  const floor = getEnemyPhaseHpFloor(enemyId, bossPhase);
  const safeDamage = Math.max(0, Math.round(rawDamage));
  const uncapped = currentHp - safeDamage;
  const nextHp = Math.max(floor, uncapped);
  return {
    nextHp,
    clampedByPhaseFloor: floor > 0 && uncapped < floor,
  };
}

export interface ActResolutionContext {
  readonly enemyId: EnemyId;
  readonly actId: string;
  readonly save: SaveData;
  readonly rng: ISeededRNG;
  readonly haphephobiaCooldownTurns: number;
}

export interface ActResolutionOutcome {
  readonly accepted: boolean;
  readonly dialogueLines: string[];
  readonly speechSpeaker: SpeakerId;
  readonly speechBubble: string;
  readonly deltaMercy: number;
  readonly deltaMaskCrack: number;
  readonly healsHp: number;
  readonly clearsKarma: boolean;
  readonly dropsEnemyDefense: boolean;
  readonly enablesUncensor: boolean;
  readonly triggersHaphephobiaStun: boolean;
  readonly setsPorchRemembered: boolean;
  readonly shadeEvent?: ShadeWord;
  readonly sfxEvents: SfxId[];
}

function pickShadeForCombat(
  candidates: readonly ShadeCandidate[],
  context?: ShadeResolutionContext,
): ShadeWord {
  return resolveShadeWord(candidates, context).word;
}

export function resolveActAction(ctx: ActResolutionContext): ActResolutionOutcome {
  const { enemyId, actId, save, rng, haphephobiaCooldownTurns } = ctx;
  const options = getAvailableActOptions(enemyId, save);
  const act = options.find((item) => item.id === actId);

  if (act === undefined) {
    return {
      accepted: false,
      dialogueLines: ['* (That ACT option is locked right now.)'],
      speechSpeaker: 'NARRATOR',
      speechBubble: '...',
      deltaMercy: 0,
      deltaMaskCrack: 0,
      healsHp: 0,
      clearsKarma: false,
      dropsEnemyDefense: false,
      enablesUncensor: false,
      triggersHaphephobiaStun: false,
      setsPorchRemembered: false,
      sfxEvents: ['SFX_TAPE_LOCKED'],
    };
  }

  if (act.id === 'ACT_CHECK') {
    return {
      accepted: true,
      dialogueLines: [`* (${act.description})`],
      speechSpeaker:
        enemyId === 'ENEMY_ERROR_SANS'
          ? 'ERROR'
          : enemyId === 'ENEMY_DJ_BLOOK'
            ? 'DJ_BLOOK'
            : enemyId === 'ENEMY_HYPER_FURBY'
              ? 'FURBY'
              : enemyId === 'ENEMY_TRUE_FRESH'
                ? 'TRUE_FRESH'
                : 'NARRATOR',
      speechBubble:
        enemyId === 'ENEMY_ERROR_SANS'
          ? 'sToP sCaNnInG mE!'
          : enemyId === 'ENEMY_DJ_BLOOK'
            ? 'oh... checking my tempo?'
            : enemyId === 'ENEMY_HYPER_FURBY'
              ? 'MEH-TAH!!'
              : enemyId === 'ENEMY_TRUE_FRESH'
                ? 'YOU KNOW WHAT IS UNDER THE SHADES.'
                : '* (Wobbles radically.)',
      deltaMercy: 0,
      deltaMaskCrack: 0,
      healsHp: 0,
      clearsKarma: false,
      dropsEnemyDefense: false,
      enablesUncensor: false,
      triggersHaphephobiaStun: false,
      setsPorchRemembered: false,
      sfxEvents: ['SFX_MENU_CONFIRM'],
    };
  }

  if (enemyId === 'ENEMY_SKATER_MOLDSMAL') {
    if (act.id === 'ACT_KICKFLIP') {
      const bark = pickSlangBark('skateTrick', () => rng.nextFloat());
      const shade = pickShadeForCombat([{ word: 'RAD!', weight: 100 }]);
      return {
        accepted: true,
        dialogueLines: [`FRESH: ${bark}`, '* (Skater Moldsmal jiggles in pure 90s awe!)'],
        speechSpeaker: 'NARRATOR',
        speechBubble: '* (Jiggles to a 90s beat!)',
        deltaMercy: act.deltaMercy,
        deltaMaskCrack: 0,
        healsHp: 0,
        clearsKarma: false,
        dropsEnemyDefense: false,
        enablesUncensor: false,
        triggersHaphephobiaStun: false,
        setsPorchRemembered: false,
        shadeEvent: shade,
        sfxEvents: ['SFX_KICKFLIP'],
      };
    }

    const shade = pickShadeForCombat([{ word: 'COOL', weight: 100 }]);
    return {
      accepted: true,
      dialogueLines: [
        'FRESH: Sick translucent teal aesthetic, little jelly broski!',
        '* (Skater Moldsmal blushes neon magenta!)',
      ],
      speechSpeaker: 'NARRATOR',
      speechBubble: '* (Happy wobbling noises.)',
      deltaMercy: act.deltaMercy,
      deltaMaskCrack: 0,
      healsHp: 0,
      clearsKarma: false,
      dropsEnemyDefense: false,
      enablesUncensor: false,
      triggersHaphephobiaStun: false,
      setsPorchRemembered: false,
      shadeEvent: shade,
      sfxEvents: ['SFX_MENU_CONFIRM'],
    };
  }

  if (enemyId === 'ENEMY_HYPER_FURBY') {
    if (act.id === 'ACT_FEED_AA') {
      const shade = pickShadeForCombat([{ word: 'WHAT', weight: 100 }]);
      return {
        accepted: true,
        dialogueLines: [
          '* (You pop a fresh AAA cell into the lead Furby!)',
          `FURBY: ${CHARACTERS.PEACH.signatureQuotes[0] ?? 'MEH-TAH... SKATE OR BE SK8ED... *WHIRRR*'}`,
        ],
        speechSpeaker: 'FURBY',
        speechBubble: 'MEH-TAH!! *HAPPY WHIRR*',
        deltaMercy: act.deltaMercy,
        deltaMaskCrack: 0,
        healsHp: 0,
        clearsKarma: false,
        dropsEnemyDefense: false,
        enablesUncensor: false,
        triggersHaphephobiaStun: false,
        setsPorchRemembered: false,
        shadeEvent: shade,
        sfxEvents: ['SFX_FURBY_POP'],
      };
    }

    if (act.id === 'ACT_PET_GENTLY') {
      const shade = pickShadeForCombat([{ word: 'COOL', weight: 100 }]);
      return {
        accepted: true,
        dialogueLines: [
          '* (You pat the fuzzy plastic ears just like Peach likes.)',
          '* (The swarm lowers its chattering beaks!)',
        ],
        speechSpeaker: 'PEACH',
        speechBubble: 'oooh... comfy...',
        deltaMercy: act.deltaMercy,
        deltaMaskCrack: 0,
        healsHp: 0,
        clearsKarma: false,
        dropsEnemyDefense: false,
        enablesUncensor: false,
        triggersHaphephobiaStun: false,
        setsPorchRemembered: false,
        shadeEvent: shade,
        sfxEvents: ['SFX_HEAL'],
      };
    }

    const furbyFunkBonus = save.activeTapeId === 'TAPE_04_FURBY_FUNK';
    const shade = pickShadeForCombat([{ word: 'RAD!', weight: 100 }]);
    return {
      accepted: true,
      dialogueLines: [
        '* (You crank your 90s Boombox up to maximum bounce!)',
        furbyFunkBonus
          ? `PEACH: ${MIXTAPES.TAPE_04_FURBY_FUNK.npcReactions.PEACH ?? 'MEH-TAH!! *HAPPY FURBY BOUNCE*'}`
          : '* (The swarm syncs its blinkers to the bassline!)',
      ],
      speechSpeaker: 'PEACH',
      speechBubble: 'MEH-TAH!! *BOUNCE*',
      deltaMercy: act.deltaMercy,
      deltaMaskCrack: 0,
      healsHp: 0,
      clearsKarma: false,
      dropsEnemyDefense: false,
      enablesUncensor: false,
      triggersHaphephobiaStun: false,
      setsPorchRemembered: false,
      shadeEvent: shade,
      sfxEvents: ['SFX_AIRHORN_TINY', 'SFX_TAPE_SWAP'],
    };
  }

  if (enemyId === 'ENEMY_DJ_BLOOK') {
    if (act.id === 'ACT_REQUEST_REMIX') {
      const shade = pickShadeForCombat([{ word: 'COOL', weight: 100 }]);
      return {
        accepted: true,
        dialogueLines: [
          `DJ BLOOK: ${CHARACTERS.DJ_BLOOK.signatureQuotes[0] ?? 'oh... i remixed your cassette demo...'}`,
        ],
        speechSpeaker: 'DJ_BLOOK',
        speechBubble: 'oh... dropping the tempo...',
        deltaMercy: act.deltaMercy,
        deltaMaskCrack: 0,
        healsHp: 0,
        clearsKarma: false,
        dropsEnemyDefense: false,
        enablesUncensor: false,
        triggersHaphephobiaStun: false,
        setsPorchRemembered: false,
        shadeEvent: shade,
        sfxEvents: ['SFX_TAPE_SWAP'],
      };
    }

    if (act.id === 'ACT_CHEER_BEAT') {
      const shade = pickShadeForCombat([{ word: 'RAD!', weight: 100 }]);
      return {
        accepted: true,
        dialogueLines: [
          'FRESH: Yo, those lo-fi snares are all that and a bag of chips, Blook!',
          'DJ BLOOK: oh... really? i practiced all night...',
        ],
        speechSpeaker: 'DJ_BLOOK',
        speechBubble: 'oh... thank u...',
        deltaMercy: act.deltaMercy,
        deltaMaskCrack: 0,
        healsHp: 0,
        clearsKarma: false,
        dropsEnemyDefense: false,
        enablesUncensor: false,
        triggersHaphephobiaStun: false,
        setsPorchRemembered: false,
        shadeEvent: shade,
        sfxEvents: ['SFX_SHIELD_PARRY'],
      };
    }

    const furbySampleReaction =
      save.activeTapeId === 'TAPE_04_FURBY_FUNK'
        ? (MIXTAPES.TAPE_04_FURBY_FUNK.npcReactions.DJ_BLOOK ??
          'oh... i really like the toy bell sample on track four...')
        : 'oh... your mixtape deck sounds super warm...';
    const shade = pickShadeForCombat([{ word: 'THX', weight: 100 }]);
    return {
      accepted: true,
      dialogueLines: [
        '* (You trade a fresh 90s cassette across the turntable!)',
        `DJ BLOOK: ${furbySampleReaction}`,
      ],
      speechSpeaker: 'DJ_BLOOK',
      speechBubble: furbySampleReaction,
      deltaMercy: act.deltaMercy,
      deltaMaskCrack: 0,
      healsHp: 0,
      clearsKarma: false,
      dropsEnemyDefense: false,
      enablesUncensor: false,
      triggersHaphephobiaStun: false,
      setsPorchRemembered: false,
      shadeEvent: shade,
      sfxEvents: ['SFX_TAPE_SWAP'],
    };
  }

  if (enemyId === 'ENEMY_ERROR_SANS') {
    if (act.id === 'ACT_CENSOR') {
      const rawErrorLine = 'gEt YoUr {{censor:damn|FuNkY}} hAnDs OfF mY aNtI-vOiD, parasite!!';
      const censored = radCensor(rawErrorLine);
      const shade = pickShadeForCombat([{ word: 'NOPE', weight: 100 }]);
      return {
        accepted: true,
        dialogueLines: [
          '* (You slap a 90s broadcast censor beep right over Error’s rant!)',
          `ERROR: ${censored.text}`,
        ],
        speechSpeaker: 'ERROR',
        speechBubble: censored.text,
        deltaMercy: act.deltaMercy,
        deltaMaskCrack: 0,
        healsHp: 0,
        clearsKarma: false,
        dropsEnemyDefense: false,
        enablesUncensor: false,
        triggersHaphephobiaStun: false,
        setsPorchRemembered: false,
        shadeEvent: shade,
        sfxEvents: [...censored.sfxEvents],
      };
    }

    if (act.id === 'ACT_INVADE_SPACE') {
      if (haphephobiaCooldownTurns > 0) {
        const shade = pickShadeForCombat([{ word: 'NOPE', weight: 100 }]);
        return {
          accepted: true,
          dialogueLines: [
            '* (You lunge in for ANOTHER hug—Error snaps blue strings defensively!)',
            'ERROR: nO! tHrEe FeEt BaCk, PaRaSiTe!! NO STUNLOCKING ME!!',
          ],
          speechSpeaker: 'ERROR',
          speechBubble: 'BACK OFF!! *STRING SNAP*',
          deltaMercy: 5,
          deltaMaskCrack: 0,
          healsHp: 0,
          clearsKarma: false,
          dropsEnemyDefense: false,
          enablesUncensor: false,
          triggersHaphephobiaStun: false,
          setsPorchRemembered: false,
          shadeEvent: shade,
          sfxEvents: ['SFX_ERROR_GLITCH'],
        };
      }

      const shade = pickShadeForCombat([{ word: 'OOPS', weight: 100 }]);
      return {
        accepted: true,
        dialogueLines: [
          '* (You skate half an inch too close for a radical high-five!)',
          `ERROR: ${CHARACTERS.ERROR.signatureQuotes[1] ?? 'ERROR.EXE HAS STOPPED — DO NOT TOUCH ME!!'}`,
        ],
        speechSpeaker: 'ERROR',
        speechBubble: 'ERROR.EXE HAS STOPPED — DO NOT TOUCH ME!!',
        deltaMercy: act.deltaMercy,
        deltaMaskCrack: 0,
        healsHp: 0,
        clearsKarma: false,
        dropsEnemyDefense: false,
        enablesUncensor: false,
        triggersHaphephobiaStun: true,
        setsPorchRemembered: false,
        shadeEvent: shade,
        sfxEvents: ['SFX_ERROR_GLITCH'],
      };
    }

    // ACT_JOKE
    const hasSmoochLog = save.inventory.includes('KEY_SMOOCH_LOG');
    const undernovelaBark =
      SLANG_DICTIONARY.proceduralBarks.errorTease[2] ??
      pickSlangBark('errorTease', () => rng.nextFloat());
    const shade = pickShadeForCombat([{ word: 'LOL', weight: 100 }]);
    return {
      accepted: true,
      dialogueLines: [
        `FRESH: ${undernovelaBark}`,
        hasSmoochLog
          ? 'ERROR: AND KEEP THAT CURSED SMOOCH LOG OUT OF MY ANTI-VOID!!'
          : `ERROR: ${CHARACTERS.ERROR.signatureQuotes[2] ?? 'I AM NOT YOUR BROTHER! AND WE WERE NEVER AT THE MALL!!'}`,
      ],
      speechSpeaker: 'ERROR',
      speechBubble: hasSmoochLog ? 'PUT THAT SMOOCH LOG AWAY!!' : 'WE WERE NEVER AT THE MALL!!',
      deltaMercy: act.deltaMercy,
      deltaMaskCrack: 0,
      healsHp: 0,
      clearsKarma: false,
      dropsEnemyDefense: false,
      enablesUncensor: false,
      triggersHaphephobiaStun: false,
      setsPorchRemembered: false,
      shadeEvent: shade,
      sfxEvents: ['SFX_FRESH_LAUGH', 'SFX_ERROR_GLITCH'],
    };
  }

  // ENEMY_TRUE_FRESH
  if (act.id === 'ACT_UNCENSOR_TRUTH') {
    const sincereLine = radCensor(
      '{{sincere:I am scared of oblivion and empty inside|TOTES CHILLIN IN 1995}}',
      { uncensorOverride: true },
    );
    const shade = pickShadeForCombat([{ word: 'WAIT', weight: 100 }]);
    return {
      accepted: true,
      dialogueLines: [
        '* (You lower the broadcast filter just enough to tell the truth.)',
        `FRESH: ${sincereLine.text}`,
      ],
      speechSpeaker: 'TRUE_FRESH',
      speechBubble: 'NO FILTER? ...EVEN NOW?',
      deltaMercy: act.deltaMercy,
      deltaMaskCrack: 0,
      healsHp: 0,
      clearsKarma: false,
      dropsEnemyDefense: false,
      enablesUncensor: true,
      triggersHaphephobiaStun: false,
      setsPorchRemembered: false,
      shadeEvent: shade,
      sfxEvents: ['SFX_MENU_CONFIRM'],
    };
  }

  if (act.id === 'ACT_ACCEPT_PARASITE') {
    const shade = pickShadeForCombat([{ word: 'REAL', weight: 100 }]);
    return {
      accepted: true,
      dialogueLines: [
        '* (You face the four-tentacle violet echo and hollow sockets without flinching.)',
        'TRUE!FRESH: ...YOU DIDN’T RUN WHEN THE GLASS DROPPED.',
      ],
      speechSpeaker: 'TRUE_FRESH',
      speechBubble: '...STILL STANDING HERE?',
      deltaMercy: act.deltaMercy,
      deltaMaskCrack: 0,
      healsHp: 0,
      clearsKarma: false,
      dropsEnemyDefense: false,
      enablesUncensor: false,
      triggersHaphephobiaStun: false,
      setsPorchRemembered: false,
      shadeEvent: shade,
      sfxEvents: ['SFX_SAVE_STAR'],
    };
  }

  if (act.id === 'ACT_FRESH_INK_ASSIST') {
    const inkLine =
      CHARACTERS.FRESH_INK.signatureQuotes[0] ??
      'BOOYAH!! Time to spray-paint some anger management onto Error’s void!';
    const shade = pickShadeForCombat([{ word: 'LMAO', weight: 100 }]);
    return {
      accepted: true,
      dialogueLines: [
        'INK: Two soulless guys pretending to feel the whole spectrum... weird mirror, huh?',
        `FRESH!INK: ${inkLine}`,
      ],
      speechSpeaker: 'FRESH_INK',
      speechBubble: 'BOOYAH!! FULL SPECTRUM!!',
      deltaMercy: act.deltaMercy,
      deltaMaskCrack: 0,
      healsHp: 0,
      clearsKarma: false,
      dropsEnemyDefense: false,
      enablesUncensor: false,
      triggersHaphephobiaStun: false,
      setsPorchRemembered: false,
      shadeEvent: shade,
      sfxEvents: ['SFX_AIRHORN_TINY', 'SFX_FRESH_LAUGH'],
    };
  }

  // ACT_REMEMBER_PORCH (Polaroid gated)
  const unmaskedLine = radCensor(
    "{{sincere:Thanks for leaving Channel 04's porch light on, Pops.|STAY RAD, BRAH!}}",
    { trustLevel: 3, uncensorOverride: true },
  );
  const porchShade = pickShadeForCombat(
    [
      { word: 'LUVU', weight: 100 },
      { word: 'REAL', weight: 50 },
    ],
    {
      visit3Unmasked: true,
      hasPorchlightKeepsake: true,
      trustLevel: 3,
    },
  );
  return {
    accepted: true,
    dialogueLines: [
      "* (You hold up Dad's Polaroid: two thumbs up in warm 89.4 FM porch light.)",
      'DAD: "You\'re amazing, kiddo. Always got a warm burger waiting."',
      `FRESH: ${unmaskedLine.text}`,
      '* (KARMA cleared! Restored +10 HP! The mirror’s defenses fell completely!)',
    ],
    speechSpeaker: 'DAD',
    speechBubble: '"My coolest kid."',
    deltaMercy: act.deltaMercy,
    deltaMaskCrack: 0,
    healsHp: 10,
    clearsKarma: true,
    dropsEnemyDefense: true,
    enablesUncensor: true,
    triggersHaphephobiaStun: false,
    setsPorchRemembered: true,
    shadeEvent: porchShade,
    sfxEvents: ['SFX_DAD_CHUCKLE', 'SFX_HEAL', 'SFX_SAVE_STAR'],
  };
}

export interface GeneratedWave {
  readonly soulMode: SoulMode;
  readonly boardRect: Rect;
  readonly durationMs: number;
  readonly bullets: CombatBullet[];
  readonly platforms: BluePlatform[];
  readonly purpleTrackYs: readonly number[];
  readonly speechSpeaker: SpeakerId;
  readonly speechBubble: string;
  readonly shadeEvent?: ShadeWord;
  readonly extraSfx: SfxId[];
}

function makeBulletFactory(startId: number): {
  spawn: (spec: Omit<CombatBullet, 'id' | 'grazed' | 'active'>) => CombatBullet;
  getNextId: () => number;
} {
  let idCounter = startId;
  return {
    spawn: (spec) => {
      const id = idCounter;
      idCounter += 1;
      return {
        ...spec,
        id,
        grazed: false,
        active: true,
      };
    },
    getNextId: () => idCounter,
  };
}

export function generateEncounterWave(params: {
  readonly enemyId: EnemyId;
  readonly turnIndex: number;
  readonly bossPhase: number;
  readonly nextBulletId: number;
  readonly save: Readonly<SaveData>;
  readonly rng: ISeededRNG;
  readonly errorStunned: boolean;
}): { readonly wave: GeneratedWave; readonly nextBulletId: number } {
  const { enemyId, turnIndex, bossPhase, save, rng, errorStunned } = params;
  const enemy = ENCOUNTERS[enemyId];
  const factory = makeBulletFactory(params.nextBulletId);

  if (enemyId === 'ENEMY_SKATER_MOLDSMAL') {
    const rect = { ...WAVE_BOARD_RECTS.RED };
    const bullets: CombatBullet[] = [];
    for (let i = 0; i < 4; i += 1) {
      const x = rect.x + 24 + ((i * 42 + rng.nextInt(0, 12)) % (rect.w - 48));
      const color = i === 1 && turnIndex % 2 === 1 ? 'CYAN' : i === 2 ? 'ORANGE' : 'WHITE';
      bullets.push(
        factory.spawn({
          color,
          shape: 'CIRCLE',
          pos: { x, y: rect.y - 12 - i * 24 },
          vel: { x: rng.rangeFloat(-18, 18), y: 85 + i * 8 },
          radius: 7,
          damage: enemy.at,
          waveMotion: 'SINE_X',
          motionAmp: 10,
          motionFreq: 4,
          baseX: x,
        }),
      );
    }
    return {
      wave: {
        soulMode: 'RED',
        boardRect: rect,
        durationMs: 2800,
        bullets,
        platforms: [],
        purpleTrackYs: [...DEFAULT_PURPLE_TRACK_YS],
        speechSpeaker: 'NARRATOR',
        speechBubble: '* (Doing a slow kickflip in gelatin.)',
        extraSfx: [],
      },
      nextBulletId: factory.getNextId(),
    };
  }

  if (enemyId === 'ENEMY_HYPER_FURBY') {
    const useBlue = turnIndex % 2 === 1;
    if (useBlue) {
      const rect = { ...WAVE_BOARD_RECTS.BLUE_CYAN };
      const platforms: BluePlatform[] = [
        {
          id: 1,
          x: rect.x + 60,
          y: rect.y + 94,
          w: 84,
          h: 8,
          vx: 55,
          minX: rect.x + 12,
          maxX: rect.x + rect.w - 12,
        },
        {
          id: 2,
          x: rect.x + 190,
          y: rect.y + 60,
          w: 76,
          h: 8,
          vx: -48,
          minX: rect.x + 12,
          maxX: rect.x + rect.w - 12,
        },
      ];
      const bullets: CombatBullet[] = [];
      for (let i = 0; i < 4; i += 1) {
        const fromLeft = i % 2 === 0;
        bullets.push(
          factory.spawn({
            color: i === 2 ? 'CYAN' : 'WHITE',
            shape: 'FURBY',
            pos: {
              x: fromLeft ? rect.x - 10 - i * 40 : rect.x + rect.w + 10 + i * 40,
              y: rect.y + rect.h - 10,
            },
            vel: { x: fromLeft ? 105 : -105, y: 0 },
            radius: 7,
            damage: enemy.at,
          }),
        );
      }
      return {
        wave: {
          soulMode: 'BLUE_CYAN',
          boardRect: rect,
          durationMs: 3200,
          bullets,
          platforms,
          purpleTrackYs: [...DEFAULT_PURPLE_TRACK_YS],
          speechSpeaker: 'FURBY',
          speechBubble: 'SKATE OR BE SK8ED!! *ROLL*',
          extraSfx: [],
        },
        nextBulletId: factory.getNextId(),
      };
    }

    const rect = { ...WAVE_BOARD_RECTS.RED };
    const bullets: CombatBullet[] = [];
    for (let i = 0; i < 5; i += 1) {
      const x = rect.x + 20 + ((i * 34 + rng.nextInt(0, 10)) % (rect.w - 40));
      bullets.push(
        factory.spawn({
          color: i === 3 ? 'ORANGE' : 'WHITE',
          shape: 'FURBY',
          pos: { x, y: rect.y - 10 - i * 26 },
          vel: { x: rng.rangeFloat(-22, 22), y: 98 },
          radius: 7,
          damage: enemy.at,
        }),
      );
    }
    return {
      wave: {
        soulMode: 'RED',
        boardRect: rect,
        durationMs: 3000,
        bullets,
        platforms: [],
        purpleTrackYs: [...DEFAULT_PURPLE_TRACK_YS],
        speechSpeaker: 'FURBY',
        speechBubble: 'MEH-TAH!! *BLINK BLINK*',
        extraSfx: [],
      },
      nextBulletId: factory.getNextId(),
    };
  }

  if (enemyId === 'ENEMY_DJ_BLOOK') {
    const usePurple = turnIndex % 2 === 1;
    if (usePurple) {
      const rect = { ...WAVE_BOARD_RECTS.PURPLE };
      const tracks = [...DEFAULT_PURPLE_TRACK_YS];
      const bullets: CombatBullet[] = [];
      for (let i = 0; i < 6; i += 1) {
        const trackIdx = rng.nextInt(0, tracks.length - 1);
        const y = tracks[trackIdx] ?? 315;
        const fromLeft = i % 2 === 0;
        const color = i === 4 ? 'GREEN' : i === 2 ? 'CYAN' : 'WHITE';
        bullets.push(
          factory.spawn({
            color,
            shape: 'NOTE',
            pos: {
              x: fromLeft ? rect.x - 16 - i * 32 : rect.x + rect.w + 16 + i * 32,
              y,
            },
            vel: { x: fromLeft ? 120 : -120, y: 0 },
            radius: 6,
            damage: color === 'GREEN' ? 2 : enemy.at,
            ...(color === 'GREEN' ? { healAmount: 2, mercyBoost: 5 } : {}),
          }),
        );
      }
      return {
        wave: {
          soulMode: 'PURPLE',
          boardRect: rect,
          durationMs: 3200,
          bullets,
          platforms: [],
          purpleTrackYs: tracks,
          speechSpeaker: 'DJ_BLOOK',
          speechBubble: 'oh... switching vhs tracking channels...',
          extraSfx: [],
        },
        nextBulletId: factory.getNextId(),
      };
    }

    const rect = { ...WAVE_BOARD_RECTS.GREEN };
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const dirs: readonly Direction[] = ['up', 'right', 'down', 'left'];
    const bullets: CombatBullet[] = [];
    for (let i = 0; i < 6; i += 1) {
      const dir = dirs[(i + rng.nextInt(0, 3)) % dirs.length] ?? 'up';
      const dist = 74 + i * 24;
      const speed = 95;
      const isHeal = i === 5;
      let pos = { x: cx, y: cy - dist };
      let vel = { x: 0, y: speed };
      if (dir === 'down') {
        pos = { x: cx, y: cy + dist };
        vel = { x: 0, y: -speed };
      } else if (dir === 'left') {
        pos = { x: cx - dist, y: cy };
        vel = { x: speed, y: 0 };
      } else if (dir === 'right') {
        pos = { x: cx + dist, y: cy };
        vel = { x: -speed, y: 0 };
      }
      bullets.push(
        factory.spawn({
          color: isHeal ? 'GREEN' : 'WHITE',
          shape: 'NOTE',
          pos,
          vel,
          radius: 6,
          damage: isHeal ? 2 : enemy.at,
          incomingDirection: dir,
          ...(isHeal ? { healAmount: 2, mercyBoost: 5 } : {}),
        }),
      );
    }
    return {
      wave: {
        soulMode: 'GREEN',
        boardRect: rect,
        durationMs: 3200,
        bullets,
        platforms: [],
        purpleTrackYs: [...DEFAULT_PURPLE_TRACK_YS],
        speechSpeaker: 'DJ_BLOOK',
        speechBubble: 'oh... here comes the drum check...',
        extraSfx: [],
      },
      nextBulletId: factory.getNextId(),
    };
  }

  if (enemyId === 'ENEMY_ERROR_SANS') {
    const porchTapePlaying = save.activeTapeId === 'TAPE_05_PORCH_LIGHT';
    const speechBubble = errorStunned
      ? 'ERROR.EXE REBOOTING—DO NOT COME CLOSER!!'
      : porchTapePlaying
        ? (MIXTAPES.TAPE_05_PORCH_LIGHT.npcReactions.ERROR ??
          'WHAT IS THAT DISGUSTINGLY COZY SIGNAL?! DELETE IT!')
        : turnIndex % 3 === 0
          ? 'wHy wOn’T yOuR cOdE dElEtE?!'
          : 'gEt OuT oF mY aNtI-vOiD, pArAsItE!!';
    const extraSfx: SfxId[] = porchTapePlaying || errorStunned ? ['SFX_ERROR_GLITCH'] : [];

    const modeCycle = turnIndex % 3;
    if (modeCycle === 2) {
      const rect = { ...WAVE_BOARD_RECTS.YELLOW };
      const bullets: CombatBullet[] = [];
      const count = errorStunned ? 3 : 6;
      for (let i = 0; i < count; i += 1) {
        const x = rect.x + 28 + ((i * 32 + rng.nextInt(0, 14)) % (rect.w - 56));
        bullets.push(
          factory.spawn({
            color: i % 2 === 0 ? 'PURPLE_KARMA' : 'WHITE',
            shape: 'STRING',
            pos: { x, y: rect.y - 10 - i * 24 },
            vel: { x: 0, y: errorStunned ? 55 : 78 },
            size: { x: 14, y: 14 },
            damage: enemy.at,
            karmaStacks: 2,
            breakable: true,
          }),
        );
      }
      return {
        wave: {
          soulMode: 'YELLOW',
          boardRect: rect,
          durationMs: errorStunned ? 2400 : 3400,
          bullets,
          platforms: [],
          purpleTrackYs: [...DEFAULT_PURPLE_TRACK_YS],
          speechSpeaker: 'ERROR',
          speechBubble,
          extraSfx,
        },
        nextBulletId: factory.getNextId(),
      };
    }

    if (modeCycle === 1) {
      const rect = { ...WAVE_BOARD_RECTS.PURPLE };
      const tracks = [...DEFAULT_PURPLE_TRACK_YS];
      const bullets: CombatBullet[] = [];
      const count = errorStunned ? 3 : 6;
      for (let i = 0; i < count; i += 1) {
        const trackY = tracks[rng.nextInt(0, tracks.length - 1)] ?? 315;
        const fromLeft = i % 2 === 0;
        bullets.push(
          factory.spawn({
            color: i % 2 === 0 ? 'PURPLE_KARMA' : 'ORANGE',
            shape: 'STRING',
            pos: {
              x: fromLeft ? rect.x - 16 - i * 28 : rect.x + rect.w + 16 + i * 28,
              y: trackY,
            },
            vel: { x: fromLeft ? 132 : -132, y: 0 },
            size: { x: 18, y: 10 },
            damage: enemy.at,
            karmaStacks: 2,
          }),
        );
      }
      return {
        wave: {
          soulMode: 'PURPLE',
          boardRect: rect,
          durationMs: errorStunned ? 2400 : 3400,
          bullets,
          platforms: [],
          purpleTrackYs: tracks,
          speechSpeaker: 'ERROR',
          speechBubble,
          extraSfx,
        },
        nextBulletId: factory.getNextId(),
      };
    }

    // RED wave with Code Immunity NOPE beam flavor
    const rect = { ...WAVE_BOARD_RECTS.RED };
    const bullets: CombatBullet[] = [];
    const count = errorStunned ? 3 : 6;
    for (let i = 0; i < count; i += 1) {
      const x = rect.x + 22 + ((i * 28 + rng.nextInt(0, 12)) % (rect.w - 44));
      bullets.push(
        factory.spawn({
          color: i % 2 === 0 ? 'PURPLE_KARMA' : i === 1 ? 'CYAN' : 'WHITE',
          shape: 'BONE',
          pos: { x, y: rect.y - 10 - i * 24 },
          vel: { x: rng.rangeFloat(-20, 20), y: errorStunned ? 75 : 108 },
          size: { x: 10, y: 22 },
          damage: enemy.at,
          karmaStacks: 2,
        }),
      );
    }
    const codeImmunityShade = pickShadeForCombat([{ word: 'NOPE', weight: 100 }]);
    return {
      wave: {
        soulMode: 'RED',
        boardRect: rect,
        durationMs: errorStunned ? 2400 : 3400,
        bullets,
        platforms: [],
        purpleTrackYs: [...DEFAULT_PURPLE_TRACK_YS],
        speechSpeaker: 'ERROR',
        speechBubble,
        shadeEvent: codeImmunityShade,
        extraSfx,
      },
      nextBulletId: factory.getNextId(),
    };
  }

  // ENEMY_TRUE_FRESH — cycles RED -> BLUE_CYAN -> YELLOW -> GREEN by bossPhase
  const soulOrder: readonly SoulMode[] = ['RED', 'BLUE_CYAN', 'YELLOW', 'GREEN'];
  const activeMode = soulOrder[Math.max(0, Math.min(3, bossPhase))] ?? 'RED';
  const rect = { ...WAVE_BOARD_RECTS[activeMode] };
  const bullets: CombatBullet[] = [];
  let platforms: BluePlatform[] = [];

  if (activeMode === 'BLUE_CYAN') {
    platforms = [
      {
        id: 1,
        x: rect.x + 70,
        y: rect.y + 94,
        w: 90,
        h: 8,
        vx: 60,
        minX: rect.x + 12,
        maxX: rect.x + rect.w - 12,
      },
      {
        id: 2,
        x: rect.x + 180,
        y: rect.y + 60,
        w: 80,
        h: 8,
        vx: -54,
        minX: rect.x + 12,
        maxX: rect.x + rect.w - 12,
      },
    ];
    for (let i = 0; i < 5; i += 1) {
      const fromLeft = i % 2 === 0;
      bullets.push(
        factory.spawn({
          color: i === 2 ? 'PURPLE_KARMA' : 'WHITE',
          shape: 'BONE',
          pos: {
            x: fromLeft ? rect.x - 10 - i * 38 : rect.x + rect.w + 10 + i * 38,
            y: rect.y + rect.h - 12,
          },
          vel: { x: fromLeft ? 115 : -115, y: 0 },
          size: { x: 12, y: 20 },
          damage: enemy.at,
          karmaStacks: 2,
        }),
      );
    }
  } else if (activeMode === 'YELLOW') {
    for (let i = 0; i < 6; i += 1) {
      const x = rect.x + 24 + ((i * 32 + rng.nextInt(0, 12)) % (rect.w - 48));
      bullets.push(
        factory.spawn({
          color: i % 2 === 0 ? 'PURPLE_KARMA' : 'WHITE',
          shape: i % 2 === 0 ? 'FURBY' : 'RECT',
          pos: { x, y: rect.y - 12 - i * 24 },
          vel: { x: 0, y: 82 },
          size: { x: 16, y: 16 },
          damage: enemy.at,
          karmaStacks: 2,
          breakable: true,
        }),
      );
    }
  } else if (activeMode === 'GREEN') {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const dirs: readonly Direction[] = ['up', 'right', 'down', 'left'];
    for (let i = 0; i < 6; i += 1) {
      const dir = dirs[(i + rng.nextInt(0, 3)) % dirs.length] ?? 'up';
      const dist = 76 + i * 24;
      const speed = 104;
      const isHeal = i === 5;
      let pos = { x: cx, y: cy - dist };
      let vel = { x: 0, y: speed };
      if (dir === 'down') {
        pos = { x: cx, y: cy + dist };
        vel = { x: 0, y: -speed };
      } else if (dir === 'left') {
        pos = { x: cx - dist, y: cy };
        vel = { x: speed, y: 0 };
      } else if (dir === 'right') {
        pos = { x: cx + dist, y: cy };
        vel = { x: -speed, y: 0 };
      }
      bullets.push(
        factory.spawn({
          color: isHeal ? 'GREEN' : 'PURPLE_KARMA',
          shape: 'NOTE',
          pos,
          vel,
          radius: 6,
          damage: isHeal ? 3 : enemy.at,
          karmaStacks: 2,
          incomingDirection: dir,
          ...(isHeal ? { healAmount: 3, mercyBoost: 5 } : {}),
        }),
      );
    }
  } else {
    // RED phase 0
    for (let i = 0; i < 6; i += 1) {
      const x = rect.x + 20 + ((i * 28 + rng.nextInt(0, 10)) % (rect.w - 40));
      bullets.push(
        factory.spawn({
          color: i === 2 ? 'PURPLE_KARMA' : i === 4 ? 'ORANGE' : 'WHITE',
          shape: 'CIRCLE',
          pos: { x, y: rect.y - 10 - i * 24 },
          vel: { x: rng.rangeFloat(-20, 20), y: 110 },
          radius: 7,
          damage: enemy.at,
          karmaStacks: 2,
        }),
      );
    }
  }

  const phaseSpeech: readonly string[] = [
    'KEEP THE SHADES ON. NOBODY LIKES WHAT IS UNDERNEATH.',
    'SKATE FASTER, HOST. OBLIVION IS RIGHT BEHIND YOU.',
    'SHOOT THE STATIC IF YOU THINK YOU CAN OUTRUN IT.',
    'WHAT DO YOU SEE WHEN THE MIRROR STOPS LAUGHING?',
  ];

  return {
    wave: {
      soulMode: activeMode,
      boardRect: rect,
      durationMs: 3400,
      bullets,
      platforms,
      purpleTrackYs: [...DEFAULT_PURPLE_TRACK_YS],
      speechSpeaker: 'TRUE_FRESH',
      speechBubble: phaseSpeech[bossPhase] ?? phaseSpeech[0] ?? '...',
      extraSfx: [],
    },
    nextBulletId: factory.getNextId(),
  };
}
