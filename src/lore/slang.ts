import type { SlangBarkCategory, SlangDictionary } from '../types/lore.js';

export const SLANG_DICTIONARY: SlangDictionary = {
  greetings: [
    "Wiggity-wiggity-what's up",
    'brah',
    'broski',
    'broseph',
    'homeslice',
    'homie',
    'chummer',
    'my radical dude',
    'neighBROhood cool kid',
  ],
  positive: [
    'totes rad',
    'tubular',
    'gnarly',
    'bodacious',
    'freshalicious',
    'mega-chill',
    'all that and a bag of chips',
    'booyah',
    'sweet-funky',
  ],
  negative: [
    'unrad',
    'bogus',
    'wack',
    'mega-lame',
    'bunk',
    'buzzkill',
    'not cash money',
    'zero chill',
  ],
  transitions: ['Check it', 'Word to your mother', 'Peep dis', 'Skrrt', 'FRESH POOF!'],
  darePsa: [
    'THIS HAS BEEN A TOTES RAD PUBLIC SERVICE ANNOUNCEMENT: SAY NOPE TO UNRAD CHOICES!',
    'APRIL FOOLS DAY EXTRAVAGANZA — NO WEED, ONLY WEEDLESS VIBES, BRAH!',
    'Keep it clean, keep it PG-13, keep your wheels on the pavement, broski!',
    'Winners stay hydrated on Surge soda and high-five their local Furby!',
    'Swearing and sketchy shortcuts are strictly bogus on this broadcast channel!',
  ],
  proceduralBarks: {
    skateTrick: [
      'Totes rad 360 shove-it, broski!',
      'Kick, punch, ollie—all in the mind, homeslice!',
      'Neon sparks flyin’—that trick was all that and a bag of chips!',
      'Booyah! Even Pinkie Pie on my deck cheered for that landing!',
    ],
    damageDodge: [
      'NOPE! Too slow for these 90s reflexes, brah!',
      'Skrrt! Missed me by a cassette-ribbon width!',
      'FRESH POOF! Check the air, homie—I already bounced!',
      'Word to your mother, you gotta lead your shots harder than that!',
    ],
    bonk: [
      'OOF! Who parked a solid-state wall in my rad skate lane?!',
      'Whoa—heely-check! Somebody grease my bearings!',
      'Major wipeout, broseph—helmet status: desperately needed.',
      'Not cash money, wall! Zero chill!',
    ],
    errorTease: [
      "Wiggity-what's good, Error-bro? Need a fresh high-five?",
      "Relax, Glitch-homeslice! I'm keepin' three whole feet of NOPE-TOUCH space!",
      'Man, you watch Undernovela ONE time and think you own the static!',
      'Totes untouchable code-immunity, my monochrome chummer!',
    ],
    furbyThrow: [
      'Peep dis tactical Furby deployment—UH-OH!!',
      'Comin’ atcha straight outta the SWAG BRO fanny pack!',
      'Peach says hi—and also CONFETTI SHOCKWAVE!',
      'Powered by fresh AA batteries and 1998 chaos, brah!',
    ],
    idleHum: [
      '* (Fresh whistles the DuckTales theme tune off-key.)',
      '* (Fresh practices Captain Planet finger-guns in mid-air.)',
      '* (Fresh checks his Sailor Moon VHS tracking label.)',
      '* (Fresh taps his heelies to an imaginary 90s boom-bap beat.)',
    ],
    porchWarmth: [
      "Aw man, Pops's porch light really hits different after Snowdin.",
      'Charcoal smoke and terrible puns—totes unbeatable combo.',
      "Don't tell Error, but these reflector kneepads actually feel mega-comfy.",
      'Best channel on the whole multiverse dial, hands down.',
    ],
  },
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (value <= 0) {
    return 0;
  }
  if (value >= 1) {
    return 0.999999999;
  }
  return value;
}

export function pickSlangBark(category: SlangBarkCategory, rng: () => number = () => 0): string {
  const pool = SLANG_DICTIONARY.proceduralBarks[category];
  if (pool.length === 0) {
    return 'Totes rad, brah!';
  }
  const index = Math.floor(clamp01(rng()) * pool.length);
  return pool[index] ?? pool[0] ?? 'Totes rad, brah!';
}
