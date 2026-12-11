import type {
  ArmorId,
  CollectibleId,
  ConsumableItemId,
  ItemId,
  KeyItemId,
  TapeId,
  WeaponId,
} from '../types/game.js';
import type {
  ArmorDefinition,
  CollectibleDefinition,
  ConsumableDefinition,
  ItemDefinition,
  KeyItemDefinition,
  MixtapeDefinition,
  WeaponDefinition,
} from '../types/lore.js';

export const WEAPONS: Readonly<Record<WeaponId, WeaponDefinition>> = {
  WEAPON_WHIFFLE_BAT: {
    id: 'WEAPON_WHIFFLE_BAT',
    name: 'Plastic Whiffle Bat',
    shortName: 'WhiffBat',
    category: 'WEAPON',
    description: 'Hollow neon yellow plastic bat that goes *BONK!* on crits.',
    flavorText: 'Zero lethal edge, maximum 90s backyard swagger.',
    atBonus: 4,
    weaponBars: 1,
    droppable: true,
  },
  WEAPON_NEON_SPRAY: {
    id: 'WEAPON_NEON_SPRAY',
    name: 'Neon Spray Can',
    shortName: 'SprayCan',
    category: 'WEAPON',
    description: '2-bar graffiti nozzle that paints static glitches back into color.',
    flavorText: 'Shakes with an authentic steel ball rattle before every Spare or Crit.',
    atBonus: 7,
    weaponBars: 2,
    droppable: true,
  },
  WEAPON_BOOMBOX_DECK: {
    id: 'WEAPON_BOOMBOX_DECK',
    name: 'Boombox Deck',
    shortName: 'BoomDeck',
    category: 'WEAPON',
    description: '3-bar bass-charged skate deck with quad-style combo resonance.',
    flavorText: 'Rattles windows across Snowdin whenever all three bars hit center.',
    atBonus: 10,
    weaponBars: 3,
    droppable: true,
  },
};

export const ARMORS: Readonly<Record<ArmorId, ArmorDefinition>> = {
  ARMOR_CLASSIC_YOLO: {
    id: 'ARMOR_CLASSIC_YOLO',
    name: 'Classic YOLO Shades',
    shortName: 'YOLOShds',
    category: 'ARMOR',
    description: 'Bright yellow-and-cyan shutter shades that swap words dynamically.',
    flavorText: 'Hides everything behind 100% pure 1995 confidence.',
    dfBonus: 2,
    bonusInvTicks: 0,
    karmaResistPct: 0,
    droppable: true,
  },
  ARMOR_CLOUDY_SHADES: {
    id: 'ARMOR_CLOUDY_SHADES',
    name: 'Cloudy Neon Shades',
    shortName: 'CloudShd',
    category: 'ARMOR',
    description: 'Frosted neon lenses adding +0.50 s (+30 ticks) invincibility frames.',
    flavorText: 'Found near Carpet Alley’s vaporwave repair counter.',
    dfBonus: 5,
    bonusInvTicks: 30,
    karmaResistPct: 0,
    droppable: true,
  },
  ARMOR_DAD_HELMET: {
    id: 'ARMOR_DAD_HELMET',
    name: 'Dad-Approved Helmet & Pads',
    shortName: 'DadPads',
    category: 'ARMOR',
    description:
      'Reflector-taped wrist guards, kneepads, and helmet (+7 DF, +36 INV ticks, -35% KARMA).',
    flavorText: "Hand-taped by Pops because 'dimensional rifts don’t have OSHA railings, champ.'",
    dfBonus: 7,
    bonusInvTicks: 36,
    karmaResistPct: 35,
    droppable: false,
  },
};

export const CONSUMABLES: Readonly<Record<ConsumableItemId, ConsumableDefinition>> = {
  ITEM_RAD_POP: {
    id: 'ITEM_RAD_POP',
    name: 'Rad-Pop',
    shortName: 'Rad-Pop',
    category: 'CONSUMABLE',
    description: 'Berry-neon popsicle shaped like sunglasses. Restores 10 HP.',
    flavorText: 'Stains your tongue electric cyan for three turns.',
    healHp: 10,
    droppable: true,
  },
  ITEM_NEON_FIZZ: {
    id: 'ITEM_NEON_FIZZ',
    name: 'Neon Fizz',
    shortName: 'NeonFizz',
    category: 'CONSUMABLE',
    description: 'Restores 14 HP and boosts SOUL movement speed by +20% next turn.',
    flavorText: 'Tastes like 1995 and bottled lightning!',
    healHp: 14,
    speedBoostPct: 20,
    droppable: true,
  },
  ITEM_MIXTAPE_DEMO: {
    id: 'ITEM_MIXTAPE_DEMO',
    name: 'Mixtape #1 (Demo)',
    shortName: 'DemoTape',
    category: 'CONSUMABLE',
    description: 'Single-use demo cassette: +6 HP and +25% Mercy on non-Error enemies.',
    flavorText: 'Drops an irresistible 90s breakbeat mid-encounter.',
    healHp: 6,
    mercyBonusPct: 25,
    droppable: true,
  },
  ITEM_EXPLOSIVE_FURBY: {
    id: 'ITEM_EXPLOSIVE_FURBY',
    name: 'Explosive Furby',
    shortName: 'ExpFurby',
    category: 'CONSUMABLE',
    description:
      'Yells UH-OH! for 18 confetti damage OR +35% Mercy distraction on tech/chaos foes.',
    flavorText: 'Pulled directly from the SWAG BRO fanny pack!',
    healHp: 0,
    battleDamage: 18,
    mercyBonusPct: 35,
    droppable: true,
  },
  ITEM_DAD_BURGER: {
    id: 'ITEM_DAD_BURGER',
    name: "Dad's Charcoal Burger",
    shortName: 'DadBurgr',
    category: 'CONSUMABLE',
    description: 'Restores 18 HP and wipes all KARMA stacks immediately.',
    flavorText: 'Smells like hickory smoke and someone checking if you wore kneepads.',
    healHp: 18,
    clearsKarma: true,
    droppable: true,
  },
  ITEM_PORCH_COCOA: {
    id: 'ITEM_PORCH_COCOA',
    name: 'Warm Porch Cocoa',
    shortName: 'PorchCoc',
    category: 'CONSUMABLE',
    description: 'Restores 15 HP and grants +2 DF for 2 battle turns.',
    flavorText: 'Still warm in the thermos. Zero artificial rad-dyes.',
    healHp: 15,
    defenseBoostAmount: 2,
    defenseBoostTurns: 2,
    droppable: true,
  },
  ITEM_AA_PACK: {
    id: 'ITEM_AA_PACK',
    name: 'Fresh AA Pack',
    shortName: 'AAPack',
    category: 'CONSUMABLE',
    description: 'Restores 8 HP, tops up Boombox charge, and adds +15% Mercy on tech foes.',
    flavorText: 'Pulled straight from Pops’s cardigan pocket with a spare hardware receipt.',
    healHp: 8,
    mercyBonusPct: 15,
    boomboxRecharge: true,
    droppable: true,
  },
};

export const KEY_ITEMS: Readonly<Record<KeyItemId, KeyItemDefinition>> = {
  KEY_DADS_POLAROID: {
    id: 'KEY_DADS_POLAROID',
    name: "Dad's Polaroid",
    shortName: 'Polaroid',
    category: 'KEY',
    description: 'Blurry porch snapshot of Fresh mid-kickflip and Pops giving two huge thumbs up.',
    flavorText:
      'Written in blue ink on the back: "My coolest kid." Unlocks [Remember Porch] in the climax.',
    droppable: false,
  },
  KEY_RAD_SON_BADGE: {
    id: 'KEY_RAD_SON_BADGE',
    name: '#1 Rad Son Badge',
    shortName: 'RadBadge',
    category: 'KEY',
    description: 'Hand-laminated enamel pin granting +1 initial Skate Style tier outside Porch.',
    flavorText: 'Pops insisted on laminating it twice so neon rain wouldn’t smudge it.',
    droppable: false,
  },
  KEY_BOOMBOX: {
    id: 'KEY_BOOMBOX',
    name: '90s Rad Boombox',
    shortName: 'Boombox',
    category: 'KEY',
    description: 'Twin-deck cassette blaster with manual FM dial (tunes to 89.4 FM).',
    flavorText: 'Battery door taped with a tiny note reminding you where spare AAs live.',
    droppable: false,
  },
  KEY_SMOOCH_LOG: {
    id: 'KEY_SMOOCH_LOG',
    name: 'Smooch Log',
    shortName: 'SmoochLg',
    category: 'KEY',
    description:
      'Cheesy 90s composition notebook cataloging awkward cheek-boops as social mimicry.',
    flavorText: 'Makes Error!Sans violently panic whenever waved within ten feet.',
    droppable: false,
  },
  KEY_CASSETTE_VOL_3: {
    id: 'KEY_CASSETTE_VOL_3',
    name: 'Cassette Vol. 3',
    shortName: 'CassVol3',
    category: 'KEY',
    description:
      'Hand-labeled "90s MIX VOL. 3 (DO NOT TAPE OVER)" with a blue sticky note signed "- P".',
    flavorText: '"Left fresh AAs in the glovebox, bud. Don’t skate without pads! — P"',
    droppable: false,
  },
};

export const COLLECTIBLES: Readonly<Record<CollectibleId, CollectibleDefinition>> = {
  COLLECT_CASSETTE_VOL3_NOTE: {
    id: 'COLLECT_CASSETTE_VOL3_NOTE',
    title: 'Cassette Vol. 3 Sticky Note (- P)',
    roomId: 'ROOM_FRESH_CRIB',
    canonNote: 'Deep-Cut Clue #1 pointing toward spare AAs, pads, and Channel 04.',
    description:
      'A blue sticky note tucked onto 90s Mix Vol. 3 reading "Don’t skate without pads! — P".',
    inspectLines: [
      {
        id: 'col_vol3_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'WAIT',
        text: '* (Taped to 90s MIX VOL. 3: "Left fresh AAs in the glovebox, bud. Don’t skate without pads! — P")',
      },
    ],
  },
  COLLECT_APRIL_CALENDAR: {
    id: 'COLLECT_APRIL_CALENDAR',
    title: 'April 1st / April 20th Calendar',
    roomId: 'ROOM_FRESH_CRIB',
    canonNote: 'Canon CQ trivia: Fresh’s birthday 4/20 gag scribbled over as April 1 (Fools’ Day).',
    description: 'Wall calendar with APRIL 20 crossed out in hot pink and APRIL 1 written in bold.',
    inspectLines: [
      {
        id: 'col_cal_1',
        speaker: 'FRESH',
        expression: 'censor_alert',
        shadeWord: 'NOPE',
        text: 'APRIL FOOLS ONLY, BRAH! NO WEED, ONLY WEEDLESS VIBES!',
      },
    ],
  },
  COLLECT_PINKIE_DECAL: {
    id: 'COLLECT_PINKIE_DECAL',
    title: 'Pinkie Pie Skateboard Decal',
    roomId: 'ROOM_FRESH_CRIB',
    canonNote: 'Canon CQ trivia: Fresh’s favorite pony is Pinkie Pie.',
    description: 'Sparkly Pinkie Pie sticker hidden on the underside of Fresh’s skateboard deck.',
    inspectLines: [
      {
        id: 'col_pinkie_1',
        speaker: 'FRESH',
        expression: 'hype_rad',
        shadeWord: 'RAD!',
        text: 'Party cannon energy on four urethane wheels, homeslice!',
      },
    ],
  },
  COLLECT_FURBY_SHRINE: {
    id: 'COLLECT_FURBY_SHRINE',
    title: 'Underfresh Furby Shrine',
    roomId: 'ROOM_FRESH_CRIB',
    canonNote: 'Underfresh fanon trivia honoring Peach and Fresh’s uncanny 1998 Furby hoard.',
    description: 'Neon-lit shelf of blinking Furbies bowing toward Peach the Pet Furby.',
    inspectLines: [
      {
        id: 'col_furby_1',
        speaker: 'PEACH',
        expression: 'happy',
        shadeWord: 'COOL',
        text: 'MEH-TAH... SKATE OR BE SK8ED... *WHIRRR*',
      },
    ],
  },
  COLLECT_SMOOCH_LOG: {
    id: 'COLLECT_SMOOCH_LOG',
    title: 'The Infamous Smooch Log',
    roomId: 'ROOM_FRESH_CRIB',
    canonNote: 'Canon CQ trivia: Fresh’s cluelessly sincere kissing notebook.',
    description: 'Sticker-covered composition book tracking comic cheek-boops.',
    inspectLines: [
      {
        id: 'col_smooch_1',
        speaker: 'GENO',
        expression: 'soft_chuckle',
        shadeWord: 'BRUH',
        text: 'still logging cheek-boops like they’re arcade high scores, huh?',
      },
    ],
  },
  COLLECT_SAILOR_MOON_VHS: {
    id: 'COLLECT_SAILOR_MOON_VHS',
    title: 'Sailor Moon Dub VHS',
    roomId: 'ROOM_CARPET_ALLEY',
    canonNote: 'Canon CQ trivia: Fresh’s favorite anime.',
    description: 'Hand-labeled VHS tape traded back and forth with Vaporwave Alphys.',
    inspectLines: [
      {
        id: 'col_sm_1',
        speaker: 'ALPHYS',
        expression: 'happy',
        shadeWord: 'COOL',
        text: 'Don’t forget to rewind before returning it, Fresh—also check 89.4 FM!',
      },
    ],
  },
  COLLECT_CAPTAIN_PLANET_VHS: {
    id: 'COLLECT_CAPTAIN_PLANET_VHS',
    title: 'Captain Planet Marathon Tape',
    roomId: 'ROOM_NEON_SNOWDIN',
    canonNote: 'Canon CQ trivia: Fresh’s favorite TV show.',
    description: 'Crisp VHS tape featuring all five Planeteer rings.',
    inspectLines: [
      {
        id: 'col_cp_1',
        speaker: 'FRESH',
        expression: 'hype_rad',
        shadeWord: 'RAD!',
        text: 'THE POWER IS YOURS, BROSKI! Recycle your trash and never litter Snowdin!',
      },
    ],
  },
  COLLECT_DUCKTALES_TAPE: {
    id: 'COLLECT_DUCKTALES_TAPE',
    title: 'DuckTales Theme Cassette',
    roomId: 'ROOM_NEON_SNOWDIN',
    canonNote: 'Canon CQ trivia: Fresh’s favorite theme song to whistle idly.',
    description: 'Single-track yellow cassette rewound cleanly with a No. 2 pencil.',
    inspectLines: [
      {
        id: 'col_dt_1',
        speaker: 'FRESH',
        expression: 'chill_yolo',
        shadeWord: 'YOLO',
        text: 'Woo-oo! Certified 90s gold right there, homeslice!',
      },
    ],
  },
  COLLECT_CPAU_POSTCARD: {
    id: 'COLLECT_CPAU_POSTCARD',
    title: 'CPAU Blueberry Postcard',
    roomId: 'ROOM_ANTI_VOID',
    canonNote: 'Canon Christmas Party AU (CPAU): Blueberry’s "Frienchmen" pen-pal greeting.',
    description: 'Glitter-bombed holiday card addressed to Error & Fresh from Underswap Sans.',
    inspectLines: [
      {
        id: 'col_cpau_1',
        speaker: 'BLUEBERRY',
        expression: 'starry_hyped',
        shadeWord: 'WHAT',
        text: 'GREETINGS FELLOW FRIENCHMAN!! MWEH HEH HEH!!',
      },
    ],
  },
  COLLECT_MOMMACQ_PHOTO: {
    id: 'COLLECT_MOMMACQ_PHOTO',
    title: 'MommaCQ Mall Shades Receipt Echo',
    roomId: 'ROOM_ANTI_VOID',
    canonNote:
      'Beloved MommaCQ fanon nod: shopping-mall sunglasses trip with Geno, Error, and Ink.',
    description: 'Faded 1995 mall kiosk receipt tucked behind a red scarf thread.',
    inspectLines: [
      {
        id: 'col_mall_1',
        speaker: 'ERROR',
        expression: 'panicked_backpedal',
        shadeWord: 'LOL',
        text: 'DO NOT LOOK AT THAT RECEIPT—I AM NOT YOUR BROTHER AND THAT MALL WAS AN ANOMALY!!',
      },
    ],
  },
  COLLECT_PJ_SKETCH: {
    id: 'COLLECT_PJ_SKETCH',
    title: "PJ's Splatter-Board Sketch",
    roomId: 'ROOM_DOODLE_SPHERE',
    canonNote: 'Extended CQverse / FreshPaper platonic cameo honoring Fresh’s aro/ace canon.',
    description: 'Watercolor doodle of Fresh doing a kickflip next to tiny PaperJam.',
    inspectLines: [
      {
        id: 'col_pj_1',
        speaker: 'PJ',
        expression: 'happy',
        shadeWord: 'THX',
        text: "Keep makin' rad art, little ink-squirt!",
      },
    ],
  },
};

export const MIXTAPES: Readonly<Record<TapeId, MixtapeDefinition>> = {
  TAPE_01_RADICAL_CHILL: {
    id: 'TAPE_01_RADICAL_CHILL',
    title: 'TAPE 01 // RADICAL CHILL',
    subtitle: 'Underfresh Snowdin Promenade',
    bpm: 112,
    musicalKey: 'D Dorian',
    description: 'Slap-triangle bassline and pastel square arps for cruising Neon Snowdin.',
    unlockHint: 'Starter mixtape pre-loaded inside Fresh’s Boombox.',
    isPorchTheme: false,
    unlockedByDefault: true,
    npcReactions: {
      PAPYRUS: 'A MOST ACCEPTABLE WALKING BEAT FOR COOL DUDES!!',
      DAD: 'Catchy little groove you got there, kiddo.',
    },
  },
  TAPE_02_SKATE_OR_BE_SK8D: {
    id: 'TAPE_02_SKATE_OR_BE_SK8D',
    title: 'TAPE 02 // SKATE OR BE SK8D',
    subtitle: 'Heelies & Alley Rails',
    bpm: 132,
    musicalKey: 'E Minor',
    description: 'Punchy 90s synth-brass stabs and arcade snare rolls.',
    unlockHint: 'Unlocked by clearing Carpet Alley’s neon skate rail.',
    isPorchTheme: false,
    unlockedByDefault: false,
    npcReactions: {
      UNDYNE: 'NGAAAH! NOW THAT IS WORKOUT TEMPO!!',
      DAD: 'Just keep the volume reasonable after dusk on the porch, bud!',
    },
  },
  TAPE_03_STATIC_ERROR: {
    id: 'TAPE_03_STATIC_ERROR',
    title: 'TAPE 03 // STATIC ERROR',
    subtitle: 'Anti-Void Glitch Ambush',
    bpm: 145,
    musicalKey: 'F# Phrygian',
    description: 'Detuned pulse arps and dial-up bit-stutter percussion.',
    unlockHint: 'Found echoing inside Error’s Anti-Void rift.',
    isPorchTheme: false,
    unlockedByDefault: false,
    npcReactions: {
      ERROR: 'tUrN tHaT oFf—Wait, why does that kind of slap?! NO, SHUT IT OFF!!',
      DAD: 'Sounds a little jittery, bud—need some fresh AAs or a warm burger to settle your nerves?',
    },
  },
  TAPE_04_FURBY_FUNK: {
    id: 'TAPE_04_FURBY_FUNK',
    title: 'TAPE 04 // FURBY FUNK',
    subtitle: 'Arcade Lounge & Furby Swarm',
    bpm: 104,
    musicalKey: 'G Major',
    description: 'Bouncy 1998 mall-synth chords and playful toy chimes.',
    unlockHint: 'Unlocked at Vaporwave Alphys’s Furby Repair Hut / Swarm battle.',
    isPorchTheme: false,
    unlockedByDefault: false,
    npcReactions: {
      PEACH: 'MEH-TAH!! *HAPPY FURBY BOUNCE*',
      DJ_BLOOK: 'oh... i really like the toy bell sample on track four...',
    },
  },
  TAPE_05_PORCH_LIGHT: {
    id: 'TAPE_05_PORCH_LIGHT',
    title: 'TAPE 05 // PORCH LIGHT (CH. 04)',
    subtitle: 'Channel 04 — 89.4 FM Sanctuary',
    bpm: 82,
    musicalKey: 'F Maj7',
    description: 'Warm low-pass triangle chords, acoustic porch plucks, and distant crickets.',
    unlockHint:
      'Hidden deep cut: tune Boombox to 89.4 FM or kickflip the alley curb onto Pops’s Porch.',
    isPorchTheme: true,
    unlockedByDefault: false,
    npcReactions: {
      DAD: 'Always leaves the lantern warm, doesn’t it, kiddo?',
      ERROR: 'WHAT IS THAT DISGUSTINGLY COZY SIGNAL?! DELETE IT—WHY WON’T IT DELETE?!',
      GENO: '...yeah. that’s the channel i never turned off.',
    },
  },
  TAPE_06_MEGALORADICAL: {
    id: 'TAPE_06_MEGALORADICAL',
    title: 'TAPE 06 // MEGALORADICAL',
    subtitle: 'Doodle Sphere Climax Showdown',
    bpm: 156,
    musicalKey: 'D Minor',
    description: 'High-octane Undertale homage lead with Booyah key-shift bridge and tiny airhorn.',
    unlockHint: 'Unlocked during the Doodle Sphere / True!Fresh climax.',
    isPorchTheme: false,
    unlockedByDefault: false,
    npcReactions: {
      FRESH_INK: 'BOOYAH!! DROP THAT BRIDGE, BRAH!!',
      INK: 'Whoa—every vial on my sash is vibrating to that beat!',
    },
  },
};

export function getWeaponById(id: WeaponId): WeaponDefinition;
export function getWeaponById(id: string): WeaponDefinition | undefined;
export function getWeaponById(id: string): WeaponDefinition | undefined {
  return Object.hasOwn(WEAPONS, id) ? WEAPONS[id as WeaponId] : undefined;
}

export function getArmorById(id: ArmorId): ArmorDefinition;
export function getArmorById(id: string): ArmorDefinition | undefined;
export function getArmorById(id: string): ArmorDefinition | undefined {
  return Object.hasOwn(ARMORS, id) ? ARMORS[id as ArmorId] : undefined;
}

export function getConsumableById(id: ConsumableItemId): ConsumableDefinition;
export function getConsumableById(id: string): ConsumableDefinition | undefined;
export function getConsumableById(id: string): ConsumableDefinition | undefined {
  return Object.hasOwn(CONSUMABLES, id) ? CONSUMABLES[id as ConsumableItemId] : undefined;
}

export function getKeyItemById(id: KeyItemId): KeyItemDefinition;
export function getKeyItemById(id: string): KeyItemDefinition | undefined;
export function getKeyItemById(id: string): KeyItemDefinition | undefined {
  return Object.hasOwn(KEY_ITEMS, id) ? KEY_ITEMS[id as KeyItemId] : undefined;
}

export function getCollectibleById(id: CollectibleId): CollectibleDefinition;
export function getCollectibleById(id: string): CollectibleDefinition | undefined;
export function getCollectibleById(id: string): CollectibleDefinition | undefined {
  return Object.hasOwn(COLLECTIBLES, id) ? COLLECTIBLES[id as CollectibleId] : undefined;
}

export function getMixtapeById(id: TapeId): MixtapeDefinition;
export function getMixtapeById(id: string): MixtapeDefinition | undefined;
export function getMixtapeById(id: string): MixtapeDefinition | undefined {
  return Object.hasOwn(MIXTAPES, id) ? MIXTAPES[id as TapeId] : undefined;
}

export function getAnyItemById(id: ItemId): ItemDefinition;
export function getAnyItemById(id: string): ItemDefinition | undefined;
export function getAnyItemById(id: string): ItemDefinition | undefined {
  if (Object.hasOwn(WEAPONS, id)) {
    return WEAPONS[id as WeaponId];
  }
  if (Object.hasOwn(ARMORS, id)) {
    return ARMORS[id as ArmorId];
  }
  if (Object.hasOwn(CONSUMABLES, id)) {
    return CONSUMABLES[id as ConsumableItemId];
  }
  if (Object.hasOwn(KEY_ITEMS, id)) {
    return KEY_ITEMS[id as KeyItemId];
  }
  return undefined;
}

export function canDropItem(id: string): boolean {
  return getAnyItemById(id)?.droppable ?? false;
}
