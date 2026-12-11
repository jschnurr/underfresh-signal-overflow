import type { SfxId } from '../types/game.js';
import type { CensorSpan, RadCensorOptions, RadCensorResult } from '../types/lore.js';

interface LexiconRule {
  readonly category: 'profanity' | 'emotional';
  readonly replacement: string;
}

const PROFANITY_RULES: Readonly<Record<string, string>> = {
  hell: '[heck]',
  damn: '[darn]',
  dammit: '[darnit]',
  shit: '[unrad]',
  shitty: '[unrad]',
  bullshit: '[bunk]',
  fuck: '[funk]',
  fucking: "heckin'",
  fucked: '[funked]',
  fucker: '[funk-bro]',
  bitch: '[rad-hater]',
  bitching: '[whining]',
  ass: '[gluteus]',
  asshole: '[gluteus-jerk]',
  crap: '[bunk]',
  bastard: '[unrad-bro]',
  pissed: '[bummed]',
  kill: 'mega-bunk',
  kills: 'mega-bunks',
  killed: 'mega-bunked',
  killing: 'mega-bunking',
  murder: 'un-existing',
  murders: 'un-exists',
  murdered: 'un-existed',
  murdering: 'un-existing',
  die: 'game-over boogie',
  dies: 'game-over boogies',
  dying: 'un-existing',
  bleed: 'ketchup-spill',
  bleeding: 'ketchup-spilling',
};

const EMOTIONAL_RULES: Readonly<Record<string, string>> = {
  'have no soul': '[TOTES GOT MAX SOUL POWER]',
  'got no soul': '[100% PURE VIBES]',
  'no soul': '[100% PURE VIBES]',
  'fear of oblivion': '[EXTREME NAPTIME]',
  'going to disappear': '[DO A RADICAL FRESH POOF]',
  'nobody loves me': "[EVERYBODY'S FAVORITE BROSKI]",
  'nobody cares': "[THE WHOLE CROWD'S CHEERING]",
  "don't belong": '[ALWAYS VIP ON THE GUEST LIST]',
  'do not belong': '[ALWAYS VIP ON THE GUEST LIST]',
  'dead inside': '[LIVING IN 1995]',
  soulless: '[PURE RADICAL ENERGY]',
  lonely: "[CHILLIN' LIKE A VILLAIN]",
  scared: '[MEGA-HYPED]',
  afraid: '[ALL GOOD, BRAH]',
  terrified: '[SUPER EXTREME]',
  empty: '[BURSTING WITH GOOD VIBES]',
  hollow: '[ULTRA-BREEZY]',
  disappear: '[BRB VIA POOF]',
  vanish: '[SKATE OUTTA HERE]',
  oblivion: '[EXTREME NAPTIME]',
  parasite: '[ULTIMATE PARTY GUEST]',
  abomination: '[LIMITED-EDITION SUPERSTAR]',
  unloved: '[FAN-FAVORITE]',
  worthless: '[PRICELESS COLLECTOR ITEM]',
  broken: '[VINTAGE EDITION]',
  pretending: '[LIVING THE DREAM]',
  faking: '[FREESTYLING]',
  forgotten: '[RETRO CLASSIC]',
  numb: '[MEGA-CHILL]',
};

const LEXICON_MAP = new Map<string, LexiconRule>();
for (const [word, replacement] of Object.entries(PROFANITY_RULES)) {
  LEXICON_MAP.set(word.toLowerCase(), { category: 'profanity', replacement });
}
for (const [phrase, replacement] of Object.entries(EMOTIONAL_RULES)) {
  LEXICON_MAP.set(phrase.toLowerCase(), { category: 'emotional', replacement });
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const KEYS_SORTED_DESC = [...LEXICON_MAP.keys()].sort((a, b) => b.length - a.length);
const LEXICON_REGEX = new RegExp(`\\b(${KEYS_SORTED_DESC.map(escapeRegExp).join('|')})\\b`, 'gi');

function isAllCaps(sample: string): boolean {
  return /[A-Z]/.test(sample) && !/[a-z]/.test(sample);
}

function isTitleCase(sample: string): boolean {
  return /^[A-Z][a-z]/.test(sample);
}

function applyProfanityCase(matched: string, replacement: string): string {
  if (isAllCaps(matched)) {
    return replacement.toUpperCase();
  }
  if (isTitleCase(matched)) {
    return replacement.replace(/[a-z]/, (ch) => ch.toUpperCase());
  }
  return replacement;
}

interface ParsedSegment {
  readonly kind: 'literal' | 'resolved' | 'override';
  readonly text: string;
  readonly original: string;
}

const MAX_TOKEN_NEST_DEPTH = 8;

function resolveTokenStringsOnly(
  rawText: string,
  bypassEmotional: boolean,
  uncensorTokens: boolean,
  nestDepth: number,
): string {
  if (nestDepth >= MAX_TOKEN_NEST_DEPTH || !rawText.includes('{{')) {
    return rawText;
  }
  const segs = parseTokens(rawText, bypassEmotional, uncensorTokens, nestDepth);
  return segs.map((s) => s.text).join('');
}

interface BraceFrame {
  readonly pos: number;
  readonly prefixLen: number;
  pipeIdx: number;
}

interface MatchedToken {
  readonly closeIdx: number;
  readonly pipeIdx: number;
}

function buildMatchedTokenMap(input: string): Map<number, MatchedToken> {
  const matchedTokens = new Map<number, MatchedToken>();
  const stack: BraceFrame[] = [];
  let p = 0;

  while (p < input.length) {
    if (input.startsWith('{{censor:', p)) {
      stack.push({ pos: p, prefixLen: 9, pipeIdx: -1 });
      p += 9;
      continue;
    }
    if (input.startsWith('{{sincere:', p)) {
      stack.push({ pos: p, prefixLen: 10, pipeIdx: -1 });
      p += 10;
      continue;
    }
    if (stack.length > 0 && input.startsWith('{{', p)) {
      stack.push({ pos: p, prefixLen: 2, pipeIdx: -1 });
      p += 2;
      continue;
    }
    if (input[p] === '|' && stack.length > 0) {
      const top = stack[stack.length - 1];
      if (top?.pipeIdx === -1) {
        top.pipeIdx = p;
      }
      p += 1;
      continue;
    }
    if (input.startsWith('}}', p) && stack.length > 0) {
      const top = stack.pop();
      if (top !== undefined && top.prefixLen > 2 && top.pipeIdx !== -1) {
        matchedTokens.set(top.pos, { closeIdx: p, pipeIdx: top.pipeIdx });
      }
      p += 2;
      continue;
    }
    p += 1;
  }

  return matchedTokens;
}

function parseTokens(
  input: string,
  bypassEmotional: boolean,
  uncensorTokens: boolean,
  nestDepth: number,
): ParsedSegment[] {
  if (input.length === 0) {
    return [];
  }
  if (!input.includes('{{')) {
    return [{ kind: 'literal', text: input, original: input }];
  }

  const matchedTokens = buildMatchedTokenMap(input);
  if (matchedTokens.size === 0) {
    return [{ kind: 'literal', text: input, original: input }];
  }

  const segments: ParsedSegment[] = [];
  let literalStart = 0;
  let i = 0;

  while (i < input.length) {
    const isCensorPrefix = input.startsWith('{{censor:', i);
    const isSincerePrefix = !isCensorPrefix && input.startsWith('{{sincere:', i);

    if (!isCensorPrefix && !isSincerePrefix) {
      i += 1;
      continue;
    }

    const prefixLen = isCensorPrefix ? 9 : 10;
    const match = matchedTokens.get(i);
    if (match === undefined) {
      i += prefixLen;
      continue;
    }

    if (i > literalStart) {
      const lit = input.slice(literalStart, i);
      segments.push({ kind: 'literal', text: lit, original: lit });
    }

    const contentStart = i + prefixLen;
    const rawPart = input.slice(contentStart, match.pipeIdx);
    const cleanPart = input.slice(match.pipeIdx + 1, match.closeIdx);

    const shouldOverride = uncensorTokens || (isSincerePrefix && bypassEmotional);
    if (shouldOverride) {
      const resolvedRaw = resolveTokenStringsOnly(
        rawPart,
        bypassEmotional,
        uncensorTokens,
        nestDepth + 1,
      );
      segments.push({ kind: 'override', text: resolvedRaw, original: rawPart });
    } else {
      const resolvedClean = resolveTokenStringsOnly(
        cleanPart,
        bypassEmotional,
        uncensorTokens,
        nestDepth + 1,
      );
      segments.push({ kind: 'resolved', text: resolvedClean, original: rawPart });
    }

    i = match.closeIdx + 2;
    literalStart = i;
  }

  if (literalStart < input.length) {
    const tail = input.slice(literalStart);
    segments.push({ kind: 'literal', text: tail, original: tail });
  }

  return segments;
}

export function radCensor(input: string, options?: RadCensorOptions): RadCensorResult {
  const censorProfanity = options?.censorProfanity ?? true;
  const maskEmotions = options?.maskEmotions ?? true;
  const uncensorTokens = options?.uncensorTokens ?? false;
  const isEmotionalBypassActive =
    (options?.trustLevel ?? 0) >= 3 || options?.uncensorOverride === true;

  const segments = parseTokens(input, isEmotionalBypassActive, uncensorTokens, 0);

  let out = '';
  let censoredCount = 0;
  let uncensoredByTrust = false;
  const spans: CensorSpan[] = [];

  for (const seg of segments) {
    if (seg.kind === 'resolved') {
      const start = out.length;
      out += seg.text;
      spans.push({
        start,
        end: out.length,
        kind: 'token',
        original: seg.original,
        replacement: seg.text,
      });
      censoredCount += 1;
      continue;
    }

    if (seg.kind === 'override') {
      const start = out.length;
      out += seg.text;
      spans.push({
        start,
        end: out.length,
        kind: 'override',
        original: seg.original,
        replacement: seg.text,
      });
      uncensoredByTrust = true;
      continue;
    }

    const literal = seg.text;
    LEXICON_REGEX.lastIndex = 0;
    let lastPos = 0;

    for (const match of literal.matchAll(LEXICON_REGEX)) {
      const matchedText = match[0];
      const matchIndex = match.index;
      if (matchedText.length === 0) {
        continue;
      }

      if (matchIndex > lastPos) {
        out += literal.slice(lastPos, matchIndex);
      }

      const rule = LEXICON_MAP.get(matchedText.toLowerCase());
      if (rule === undefined) {
        out += matchedText;
      } else if (rule.category === 'profanity') {
        if (censorProfanity) {
          const replacement = applyProfanityCase(matchedText, rule.replacement);
          const start = out.length;
          out += replacement;
          spans.push({
            start,
            end: out.length,
            kind: 'profanity',
            original: matchedText,
            replacement,
          });
          censoredCount += 1;
        } else {
          out += matchedText;
        }
      } else if (!maskEmotions) {
        out += matchedText;
      } else if (isEmotionalBypassActive) {
        const start = out.length;
        out += matchedText;
        spans.push({
          start,
          end: out.length,
          kind: 'override',
          original: matchedText,
          replacement: matchedText,
        });
        uncensoredByTrust = true;
      } else {
        const start = out.length;
        out += rule.replacement;
        spans.push({
          start,
          end: out.length,
          kind: 'emotional',
          original: matchedText,
          replacement: rule.replacement,
        });
        censoredCount += 1;
      }

      lastPos = matchIndex + matchedText.length;
    }

    if (lastPos < literal.length) {
      out += literal.slice(lastPos);
    }
  }

  const shouldTriggerScratch = censoredCount > 0;
  const sfxEvents: SfxId[] = shouldTriggerScratch ? ['SFX_CENSOR_CHIRP'] : [];

  return {
    text: out,
    censoredCount,
    spans,
    shouldTriggerScratch,
    sfxEvents,
    uncensoredByTrust,
  };
}

export const RadCensor = {
  process: radCensor,
} as const;
