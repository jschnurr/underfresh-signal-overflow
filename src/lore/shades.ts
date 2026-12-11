import type { ShadeWord } from '../types/game.js';
import type { ShadeCandidate, ShadeDefinition, ShadeResolutionContext } from '../types/lore.js';
import { SHADE_WORDS, isShadeWord } from '../engine/constants.js';

export const ALL_SHADE_WORDS: readonly ShadeWord[] = SHADE_WORDS;

export const SHADE_DEFINITIONS: Readonly<Record<ShadeWord, ShadeDefinition>> = {
  YOLO: {
    word: 'YOLO',
    primaryColor: '#FFE600',
    secondaryColor: '#00F5D4',
    glowColor: '#00F5D4',
    priority: 10,
    trigger: 'Default idle, cruising, and casual 90s banter',
    meaning: 'Classic 90s skate persona shield hiding Fresh’s empty sockets',
    contexts: ['ambient', 'dialogue'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  BRO: {
    word: 'BRO',
    primaryColor: '#00F5D4',
    secondaryColor: '#72EFDD',
    glowColor: '#00F5D4',
    priority: 25,
    trigger: 'Greeting Error, Geno, Papyrus, Ink, or getting attention',
    meaning: 'Upbeat forced camaraderie and playful icebreaker',
    contexts: ['dialogue', 'ambient'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  'RAD!': {
    word: 'RAD!',
    primaryColor: '#FF3CAC',
    secondaryColor: '#FFE600',
    glowColor: '#FF3CAC',
    priority: 45,
    trigger: 'Landing a skate kickflip, hyping a friend, or positive ACT',
    meaning: 'Peak 90s skater hype and showmanship',
    contexts: ['trick', 'combat', 'dialogue'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  NOPE: {
    word: 'NOPE',
    primaryColor: '#FF3355',
    secondaryColor: '#111111',
    glowColor: '#FF3355',
    priority: 50,
    trigger: 'Dodging an attack, rejecting profanity/drugs, blocking Error strings',
    meaning: 'Boundary reflex and D.A.R.E. / RadCensor denial',
    contexts: ['dodge', 'combat', 'dialogue'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  WHAT: {
    word: 'WHAT',
    primaryColor: '#FF7F27',
    secondaryColor: '#FFFFFF',
    glowColor: '#FF7F27',
    priority: 40,
    trigger: 'Unexpected twist, lore discovery, or Error crashing mid-rant',
    meaning: 'Caught off guard by multiversal absurdity',
    contexts: ['dialogue', 'error_clash', 'dad_joke'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  BRUH: {
    word: 'BRUH',
    primaryColor: '#00F5D4',
    secondaryColor: '#8A2BE2',
    glowColor: '#8A2BE2',
    priority: 30,
    trigger: 'Deadpan reaction to melodrama or awful excuses',
    meaning: 'Dry 90s deadpan deflation',
    contexts: ['dialogue', 'error_clash', 'dad_joke'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  LOL: {
    word: 'LOL',
    primaryColor: '#72EFDD',
    secondaryColor: '#FFE600',
    glowColor: '#72EFDD',
    priority: 32,
    trigger: 'Teasing Error or mild amusement',
    meaning: 'Surface-level chuckle / troll smirk',
    contexts: ['dialogue', 'dad_joke'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  LMAO: {
    word: 'LMAO',
    primaryColor: '#FF3CAC',
    secondaryColor: '#00F5D4',
    glowColor: '#FFE600',
    rainbowFlash: true,
    priority: 55,
    trigger: 'Peak comedic chaos (Fresh!Ink dunking on Error; Furby pop)',
    meaning: 'Unfiltered chaotic amusement',
    contexts: ['dialogue', 'combat', 'dad_joke'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  HAHA: {
    word: 'HAHA',
    primaryColor: '#FFB347',
    secondaryColor: '#00F5D4',
    glowColor: '#FFB347',
    priority: 70,
    trigger: 'Pops dad joke making Fresh burst into real startled laughter',
    meaning: 'Genuine unscripted belly laughter breaking through the act',
    contexts: ['dad_joke', 'porch_warmth'],
    isGlitch: false,
    isPorchExclusive: true,
    porchProtected: true,
  },
  STAHP: {
    word: 'STAHP',
    primaryColor: '#FF3CAC',
    secondaryColor: '#FFBE76',
    glowColor: '#FF3CAC',
    priority: 75,
    trigger: 'Helpless Pops dad-pun belly laugh until Fresh clutches his ribs',
    meaning: 'Too funny to breathe — involuntary genuine delight',
    contexts: ['dad_joke', 'porch_warmth'],
    isGlitch: false,
    isPorchExclusive: true,
    porchProtected: true,
  },
  DED: {
    word: 'DED',
    primaryColor: '#FFFFFF',
    secondaryColor: '#FFB347',
    glowColor: '#FFF8E7',
    priority: 78,
    trigger: 'Laughing so hard at Pops’s worst pun Fresh drops onto porch steps',
    meaning: 'Comedic defeat on the porch steps from pure dad-cheese',
    contexts: ['dad_joke', 'porch_warmth'],
    isGlitch: false,
    isPorchExclusive: true,
    porchProtected: true,
  },
  OOPS: {
    word: 'OOPS',
    primaryColor: '#FFBE76',
    secondaryColor: '#FF3CAC',
    glowColor: '#FFBE76',
    priority: 42,
    trigger: 'Invading Error’s personal space or dropping a live Furby',
    meaning: 'Playful oopsie after boundary mishap',
    contexts: ['error_clash', 'dialogue', 'dad_joke'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  WAIT: {
    word: 'WAIT',
    primaryColor: '#A8DADC',
    secondaryColor: '#8A2BE2',
    glowColor: '#A8DADC',
    priority: 48,
    trigger: 'Existential realization or noticing genuine kindness',
    meaning: 'Momentary pause when something real pierces the persona',
    contexts: ['dialogue', 'dad_joke', 'true_fresh'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  YIKES: {
    word: 'YIKES',
    primaryColor: '#FFE600',
    secondaryColor: '#FF7F27',
    glowColor: '#FF7F27',
    priority: 46,
    trigger: 'Awkward multiversal tension or Error glitch warning',
    meaning: 'Wincing through heavy AU baggage',
    contexts: ['dialogue', 'error_clash', 'combat'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  COOL: {
    word: 'COOL',
    primaryColor: '#72EFDD',
    secondaryColor: '#FFFFFF',
    glowColor: '#72EFDD',
    priority: 36,
    trigger: 'Matching vibes with canon-unchanged COOL DUDE Papyrus',
    meaning: 'Respecting peak skeleton confidence',
    contexts: ['dialogue', 'trick'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  REAL: {
    word: 'REAL',
    primaryColor: '#C792EA',
    secondaryColor: '#FFF8E7',
    glowColor: '#C792EA',
    priority: 82,
    trigger: 'Quiet unmasked honesty after dropping social walls',
    meaning: 'Rare sincerity bypassing Fresh’s defensive filter',
    contexts: ['porch_warmth', 'dad_joke', 'dialogue'],
    isGlitch: false,
    isPorchExclusive: false,
    porchProtected: true,
  },
  THX: {
    word: 'THX',
    primaryColor: '#FFBE76',
    secondaryColor: '#FFE600',
    glowColor: '#FFBE76',
    priority: 80,
    trigger: 'Unguarded gratitude toward Pops or a forgiving friend',
    meaning: 'Sincere thank-you without needing irony',
    contexts: ['porch_warmth', 'dad_joke', 'dialogue'],
    isGlitch: false,
    isPorchExclusive: false,
    porchProtected: true,
  },
  LUVU: {
    word: 'LUVU',
    primaryColor: '#FFBE76',
    secondaryColor: '#FF69B4',
    glowColor: '#FFB347',
    priority: 90,
    trigger: 'Secret post-Visit-3 unlock when waving goodbye on Pops’s Porch',
    meaning: 'Unconditional familial warmth earned after Shades Off on the Porch',
    contexts: ['porch_warmth', 'dad_joke'],
    isGlitch: false,
    isPorchExclusive: true,
    porchProtected: true,
  },
  '[STATIC]': {
    word: '[STATIC]',
    primaryColor: '#8A2BE2',
    secondaryColor: '#FF1E56',
    glowColor: '#8A2BE2',
    priority: 85,
    trigger: 'Mask slipping, True!Fresh flicker, or hollow sockets peeking through',
    meaning: 'Parasitic anxiety / survival static suppressed inside Pops’s Sanctuary',
    contexts: ['true_fresh', 'combat'],
    isGlitch: true,
    isPorchExclusive: false,
  },
  'OOF!': {
    word: 'OOF!',
    primaryColor: '#FF7F27',
    secondaryColor: '#FFE600',
    glowColor: '#FF7F27',
    priority: 60,
    trigger: 'Harmless skateboard wall bonk or slapstick stumble',
    meaning: 'Comedy wipeout without lasting hurt',
    contexts: ['bonk'],
    isGlitch: false,
    isPorchExclusive: false,
  },
  '[OFF]': {
    word: '[OFF]',
    primaryColor: '#2B213A',
    secondaryColor: '#5C4B73',
    glowColor: '#5C4B73',
    priority: 88,
    trigger: 'Shades lowered completely (Visit 3 gentle unmask or lonely Ending B)',
    meaning: 'Glasses resting off the face — either serene peace or empty room silence',
    contexts: ['porch_warmth', 'true_fresh'],
    isGlitch: false,
    isPorchExclusive: false,
  },
};

const INFORMAL_SHADE_ALIASES: Readonly<Record<string, ShadeWord>> = {
  RAD: 'RAD!',
  WUT: 'WHAT',
  OMG: 'WHAT',
  'OH NO': 'YIKES',
  O_O: 'WAIT',
  XD: 'LMAO',
  BROOO: 'BRO',
  SWAG: 'COOL',
  '[CRACKED]': '[STATIC]',
  '....': '[STATIC]',
  DEAD: 'DED',
};

const PORCH_BOOSTED_WORDS: ReadonlySet<ShadeWord> = new Set([
  'HAHA',
  'STAHP',
  'DED',
  'REAL',
  'THX',
  'LUVU',
]);

export function normalizeShadeWord(raw: string): ShadeWord {
  const trimmed = raw.trim();
  if (isShadeWord(trimmed)) {
    return trimmed;
  }
  const upper = trimmed.toUpperCase();
  if (isShadeWord(upper)) {
    return upper;
  }
  if (Object.hasOwn(INFORMAL_SHADE_ALIASES, upper)) {
    return INFORMAL_SHADE_ALIASES[upper] ?? 'YOLO';
  }
  return 'YOLO';
}

export function getShadeDefinition(word: string): ShadeDefinition {
  const normalized = normalizeShadeWord(word);
  return Object.hasOwn(SHADE_DEFINITIONS, normalized)
    ? SHADE_DEFINITIONS[normalized]
    : SHADE_DEFINITIONS.YOLO;
}

export function resolveShadeWord(
  candidates: readonly ShadeCandidate[],
  context?: ShadeResolutionContext,
): ShadeDefinition {
  const onPorch = context?.roomId === 'ROOM_DAD_PORCH' || context?.inDadHangout === true;
  const luvuUnlocked =
    context?.visit3Unmasked === true ||
    context?.hasPorchlightKeepsake === true ||
    (context?.trustLevel ?? 0) >= 3;

  let bestDef: ShadeDefinition | null = null;
  let bestScore = -Infinity;

  for (const candidate of candidates) {
    if (onPorch && candidate.word === '[STATIC]') {
      continue;
    }

    const safeWord: ShadeWord = isShadeWord(candidate.word) ? candidate.word : 'YOLO';
    const effectiveWord: ShadeWord = safeWord === 'LUVU' && !luvuUnlocked ? 'THX' : safeWord;
    const def = Object.hasOwn(SHADE_DEFINITIONS, effectiveWord)
      ? SHADE_DEFINITIONS[effectiveWord]
      : SHADE_DEFINITIONS.YOLO;

    const porchBonus = onPorch && PORCH_BOOSTED_WORDS.has(effectiveWord) ? 100 : 0;
    const weight = candidate.weight ?? 0;
    const score = def.priority + porchBonus + weight;

    if (score > bestScore) {
      bestScore = score;
      bestDef = def;
    }
  }

  if (bestDef !== null) {
    return bestDef;
  }

  return context?.forceUnmasked === true ? SHADE_DEFINITIONS['[OFF]'] : SHADE_DEFINITIONS.YOLO;
}
