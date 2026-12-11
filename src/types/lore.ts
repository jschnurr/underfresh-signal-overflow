import type {
  ArmorId,
  CollectibleId,
  ConsumableItemId,
  DadState,
  EndingId,
  ItemId,
  JokeId,
  KeyItemId,
  PortraitExpression,
  RoomId,
  SfxId,
  ShadeWord,
  SpeakerId,
  TapeId,
  VoiceBlipProfile,
  WeaponId,
} from './game.js';

export type CensorSpanKind = 'token' | 'profanity' | 'emotional' | 'override';

export interface CensorSpan {
  readonly start: number;
  readonly end: number;
  readonly kind: CensorSpanKind;
  readonly original: string;
  readonly replacement: string;
}

export interface RadCensorOptions {
  readonly trustLevel?: number | undefined;
  readonly uncensorOverride?: boolean | undefined;
  readonly roomId?: RoomId | undefined;
  readonly speakerId?: SpeakerId | undefined;
  readonly censorProfanity?: boolean | undefined;
  readonly maskEmotions?: boolean | undefined;
  readonly uncensorTokens?: boolean | undefined;
}

export interface RadCensorResult {
  readonly text: string;
  readonly censoredCount: number;
  readonly spans: readonly CensorSpan[];
  readonly shouldTriggerScratch: boolean;
  readonly sfxEvents: readonly SfxId[];
  readonly uncensoredByTrust: boolean;
}

export interface DialogueBeat {
  readonly id: string;
  readonly speaker: SpeakerId;
  readonly expression: PortraitExpression;
  readonly shadeWord: ShadeWord;
  readonly text: string;
  readonly censorMode?: 'auto' | 'bypass_on_visit3' | 'never' | undefined;
  readonly delayBeforeMs?: number | undefined;
  readonly sfxOnEnter?: SfxId | undefined;
  readonly rainbowText?: boolean | undefined;
}

export interface DialogueScript {
  readonly id: string;
  readonly title?: string | undefined;
  readonly beats: readonly DialogueBeat[];
}

export type SlangBarkCategory =
  'skateTrick' | 'damageDodge' | 'bonk' | 'errorTease' | 'furbyThrow' | 'idleHum' | 'porchWarmth';

export interface SlangDictionary {
  readonly greetings: readonly string[];
  readonly positive: readonly string[];
  readonly negative: readonly string[];
  readonly transitions: readonly string[];
  readonly darePsa: readonly string[];
  readonly proceduralBarks: Readonly<Record<SlangBarkCategory, readonly string[]>>;
}

export type ShadeContext =
  | 'ambient'
  | 'combat'
  | 'dodge'
  | 'trick'
  | 'bonk'
  | 'dialogue'
  | 'dad_joke'
  | 'porch_warmth'
  | 'true_fresh'
  | 'error_clash';

export interface ShadeDefinition {
  readonly word: ShadeWord;
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly glowColor: string;
  readonly rainbowFlash?: boolean | undefined;
  readonly priority: number;
  readonly trigger: string;
  readonly meaning: string;
  readonly contexts: readonly ShadeContext[];
  readonly isGlitch: boolean;
  readonly isPorchExclusive: boolean;
  readonly porchProtected?: boolean | undefined;
}

export interface ShadeCandidate {
  readonly word: ShadeWord;
  readonly weight?: number | undefined;
  readonly source?: ShadeContext | undefined;
}

export interface ShadeResolutionContext {
  readonly roomId?: RoomId | undefined;
  readonly inDadHangout?: boolean | undefined;
  readonly visit3Unmasked?: boolean | undefined;
  readonly hasPorchlightKeepsake?: boolean | undefined;
  readonly trustLevel?: number | undefined;
  readonly forceUnmasked?: boolean | undefined;
}

export type CharacterId =
  | 'FRESH'
  | 'ERROR'
  | 'GENO'
  | 'INK'
  | 'FRESH_INK'
  | 'PAPYRUS'
  | 'UNDYNE'
  | 'ALPHYS'
  | 'GRILLBY'
  | 'DJ_BLOOK'
  | 'PEACH'
  | 'PJ'
  | 'BLUEBERRY'
  | 'DAD'
  | 'NARRATOR';

export type CanonStatus =
  | 'CANON_CQ'
  | 'CANON_AFTERTALE'
  | 'CANON_CPAU'
  | 'CANON_UNDERVERSE'
  | 'FANON_UNDERFRESH'
  | 'FANON_TRIVIA'
  | 'FANON_EXTENDED'
  | 'DEEP_CUT_ORIGINAL';

export type DialogueFontTag =
  'Comic' | 'ALLCAPS_PAPYRUS' | 'GLITCH' | 'SANS_LOWER' | 'PORCH_SERIF' | 'MONO';

export interface VoiceBlipSpec extends VoiceBlipProfile {
  readonly minHz: number;
  readonly maxHz: number;
  readonly notes: string;
}

export interface CharacterProfile {
  readonly id: CharacterId;
  readonly displayName: string;
  readonly title: string;
  readonly canonStatus: CanonStatus;
  readonly fontTag: DialogueFontTag;
  readonly textColorMode: 'rainbow' | 'white' | 'red_glitch' | 'amber' | 'cyan';
  readonly rainbowText: boolean;
  readonly noLeadingAsterisk: boolean;
  readonly textTransform: 'none' | 'uppercase' | 'lowercase' | 'alternating_glitch';
  readonly defaultVoiceId: SpeakerId;
  readonly alternateVoiceIds?: readonly SpeakerId[] | undefined;
  readonly voiceProfile: VoiceBlipSpec;
  readonly portraits: readonly PortraitExpression[];
  readonly homeRoom: RoomId;
  readonly signatureQuotes: readonly string[];
  readonly canonNotes: readonly string[];
  readonly loreBio: string;
  readonly unlockCondition?: string | undefined;
}

export interface MetaResetGreetingInput {
  readonly resetCount: number;
  readonly endingsSeen: readonly EndingId[];
  readonly dadRemembered: boolean;
}

export interface MetaResetGreeting {
  readonly speakerId: SpeakerId;
  readonly fontTag: DialogueFontTag;
  readonly line: string;
  readonly shadeWord: ShadeWord;
  readonly uncensoredNote?: string | undefined;
}

export type DadJokeCategory = 'SKELETON' | 'TECH_90S' | 'SHADES_SKATE' | 'MULTIVERSE';

export interface DadJoke {
  readonly id: JokeId;
  readonly number: number;
  readonly category: DadJokeCategory;
  readonly setup: string;
  readonly punchline: string;
  readonly pauseMs: number;
  readonly freshReaction: string;
  readonly shadeTransition: {
    readonly from: ShadeWord;
    readonly to: ShadeWord;
  };
  readonly sfxCues: readonly SfxId[];
  readonly visualCue: string;
  readonly preferredMinVisit: 1 | 2 | 3;
}

export interface DadJokeSelection {
  readonly exhausted: boolean;
  readonly joke: DadJoke | null;
  readonly banter: string | null;
  readonly remainingCount: number;
  readonly sfxCues: readonly SfxId[];
}

export type DadBehaviorId =
  'food_check' | 'safety_gear' | 'aa_batteries' | 'reading_glasses_squint' | 'shade_wiping';

export interface DadBehaviorSpec {
  readonly id: DadBehaviorId;
  readonly label: string;
  readonly description: string;
  readonly sampleLine: string;
  readonly effectSummary: string;
}

export interface DadVisitStage {
  readonly visitTier: 1 | 2 | 3 | 4;
  readonly title: string;
  readonly minAffection: number;
  readonly beats: readonly DialogueBeat[];
  readonly unlocksConsumables?: readonly ConsumableItemId[] | undefined;
  readonly unlocksArmor?: ArmorId | undefined;
  readonly unlocksKeyItems?: readonly KeyItemId[] | undefined;
  readonly unlocksUnmasked?: boolean | undefined;
  readonly emotionalShift: string;
}

export interface DadVisitProgression {
  readonly nextVisitTier: 1 | 2 | 3 | 4;
  readonly stage: DadVisitStage;
  readonly readyForVisit3Unmask: boolean;
  readonly isRepeatVisit: boolean;
}

export interface PorchDiscoveryInput {
  readonly method: 'BOOMBOX_TUNE' | 'ALLEY_KICKFLIP';
  readonly frequencyMhz?: number | undefined;
  readonly hasCassetteNote: boolean;
  readonly hasNpcWhispers: boolean;
  readonly atAlleyCone: boolean;
  readonly didKickflip?: boolean | undefined;
}

export interface PorchDiscoveryResult {
  readonly unlocked: boolean;
  readonly earlyDiscovery: boolean;
  readonly targetRoom: RoomId | null;
  readonly message: string;
  readonly sfxEvents: readonly SfxId[];
  readonly shadeWord: ShadeWord;
}

export interface ItemDefinition {
  readonly id: ItemId;
  readonly name: string;
  readonly shortName: string;
  readonly category: 'WEAPON' | 'ARMOR' | 'CONSUMABLE' | 'KEY';
  readonly description: string;
  readonly flavorText: string;
  readonly droppable: boolean;
  readonly atBonus?: number | undefined;
  readonly dfBonus?: number | undefined;
  readonly bonusInvTicks?: number | undefined;
  readonly karmaResistPct?: number | undefined;
  readonly healHp?: number | undefined;
  readonly clearsKarma?: boolean | undefined;
  readonly defenseBoostTurns?: number | undefined;
  readonly defenseBoostAmount?: number | undefined;
  readonly boomboxRecharge?: boolean | undefined;
  readonly battleDamage?: number | undefined;
  readonly mercyBonusPct?: number | undefined;
  readonly speedBoostPct?: number | undefined;
  readonly weaponBars?: (1 | 2 | 3) | undefined;
}

export interface WeaponDefinition extends ItemDefinition {
  readonly id: WeaponId;
  readonly category: 'WEAPON';
  readonly atBonus: number;
  readonly weaponBars: 1 | 2 | 3;
}

export interface ArmorDefinition extends ItemDefinition {
  readonly id: ArmorId;
  readonly category: 'ARMOR';
  readonly dfBonus: number;
  readonly bonusInvTicks: number;
  readonly karmaResistPct: number;
}

export interface ConsumableDefinition extends ItemDefinition {
  readonly id: ConsumableItemId;
  readonly category: 'CONSUMABLE';
  readonly healHp: number;
}

export interface KeyItemDefinition extends ItemDefinition {
  readonly id: KeyItemId;
  readonly category: 'KEY';
  readonly droppable: false;
}

export interface CollectibleDefinition {
  readonly id: CollectibleId;
  readonly title: string;
  readonly roomId: RoomId;
  readonly canonNote: string;
  readonly description: string;
  readonly inspectLines: readonly DialogueBeat[];
}

export interface MixtapeDefinition {
  readonly id: TapeId;
  readonly title: string;
  readonly subtitle: string;
  readonly bpm: number;
  readonly musicalKey: string;
  readonly description: string;
  readonly unlockHint: string;
  readonly isPorchTheme: boolean;
  readonly unlockedByDefault: boolean;
  readonly npcReactions: Readonly<Partial<Record<SpeakerId, string>>>;
}

export type EndingClimaxOutcome = 'MERCY' | 'FIGHT' | 'TRUE_FRESH_SURGE' | 'PORCH_REMEMBERED';

export interface EndingEvaluationInput {
  readonly climaxOutcome: EndingClimaxOutcome;
  readonly dadState: DadState;
  readonly bonkedCount: number;
  readonly maskCrack: number;
  readonly visit3Unmasked?: boolean | undefined;
}

export interface EndingDefinition {
  readonly id: EndingId;
  readonly title: string;
  readonly subtitle: string;
  readonly themeColor: string;
  readonly shadeWord: ShadeWord;
  readonly trackId: TapeId;
  readonly summary: string;
  readonly epilogueBeats: readonly DialogueBeat[];
}
