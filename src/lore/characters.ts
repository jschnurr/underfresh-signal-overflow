import type { SpeakerId } from '../types/game.js';
import type {
  CharacterId,
  CharacterProfile,
  MetaResetGreeting,
  MetaResetGreetingInput,
  VoiceBlipSpec,
} from '../types/lore.js';

export const CHARACTER_IDS = [
  'FRESH',
  'ERROR',
  'GENO',
  'INK',
  'FRESH_INK',
  'PAPYRUS',
  'UNDYNE',
  'ALPHYS',
  'GRILLBY',
  'DJ_BLOOK',
  'PEACH',
  'PJ',
  'BLUEBERRY',
  'DAD',
  'NARRATOR',
] as const satisfies readonly CharacterId[];

export const VOICE_BLIP_PROFILES: Readonly<Record<SpeakerId, VoiceBlipSpec>> = {
  NARRATOR: {
    speakerId: 'NARRATOR',
    baseFreqHz: 260,
    minHz: 240,
    maxHz: 280,
    pitchJitterHz: 8,
    waveform: 'triangle',
    durationMs: 26,
    gain: 0.25,
    notes: 'Classic Undertale neutral narration blip',
  },
  FRESH: {
    speakerId: 'FRESH',
    baseFreqHz: 210,
    minHz: 185,
    maxHz: 240,
    pitchJitterHz: 24,
    waveform: 'square',
    durationMs: 35,
    gain: 0.34,
    notes: 'Snappy 90s record-scratch-tinged mid-low FM square blip',
  },
  FRESH_LAUGHING: {
    speakerId: 'FRESH_LAUGHING',
    baseFreqHz: 300,
    minHz: 240,
    maxHz: 360,
    pitchJitterHz: 45,
    waveform: 'square',
    durationMs: 40,
    gain: 0.36,
    notes: 'Bouncy ascending 240->360 Hz rapid double-chirp during Pops belly-laughs',
  },
  TRUE_FRESH: {
    speakerId: 'TRUE_FRESH',
    baseFreqHz: 105,
    minHz: 85,
    maxHz: 125,
    pitchJitterHz: 14,
    waveform: 'sawtooth',
    durationMs: 45,
    gain: 0.38,
    notes: 'Deep resonant low-sawtooth parasitic static buzz',
  },
  DAD: {
    speakerId: 'DAD',
    baseFreqHz: 135,
    minHz: 110,
    maxHz: 155,
    pitchJitterHz: 10,
    waveform: 'triangle',
    durationMs: 42,
    gain: 0.38,
    notes: 'Cozy hearth-warm low-pass triangle baritone, zero harsh harmonics',
  },
  ERROR: {
    speakerId: 'ERROR',
    baseFreqHz: 420,
    minHz: 210,
    maxHz: 740,
    pitchJitterHz: 180,
    waveform: 'square',
    durationMs: 28,
    gain: 0.32,
    notes: 'Harsh bit-crushed dial-up glitch staccato across 210/480/740 Hz',
  },
  GENO: {
    speakerId: 'GENO',
    baseFreqHz: 140,
    minHz: 125,
    maxHz: 160,
    pitchJitterHz: 12,
    waveform: 'triangle',
    durationMs: 38,
    gain: 0.3,
    notes: 'Detuned classic Sans baritone with faint white-noise static tail',
  },
  INK: {
    speakerId: 'INK',
    baseFreqHz: 430,
    minHz: 300,
    maxHz: 520,
    pitchJitterHz: 70,
    waveform: 'sine',
    durationMs: 32,
    gain: 0.34,
    notes: 'Bouncy watercolor marimba chime snapping to flat 300 Hz when emotionless',
  },
  FRESH_INK: {
    speakerId: 'FRESH_INK',
    baseFreqHz: 340,
    minHz: 240,
    maxHz: 480,
    pitchJitterHz: 60,
    waveform: 'square',
    durationMs: 36,
    gain: 0.36,
    notes: 'Dual-oscillator spray-can synth stab for Booyah climax team-up',
  },
  PAPYRUS: {
    speakerId: 'PAPYRUS',
    baseFreqHz: 500,
    minHz: 440,
    maxHz: 580,
    pitchJitterHz: 35,
    waveform: 'square',
    durationMs: 30,
    gain: 0.32,
    notes: 'Iconic classic Papyrus bright brassy mid-high staccato',
  },
  UNDYNE: {
    speakerId: 'UNDYNE',
    baseFreqHz: 190,
    minHz: 160,
    maxHz: 220,
    pitchJitterHz: 20,
    waveform: 'sawtooth',
    durationMs: 34,
    gain: 0.34,
    notes: 'Driving 90s synth-rock bass pluck',
  },
  ALPHYS: {
    speakerId: 'ALPHYS',
    baseFreqHz: 600,
    minHz: 520,
    maxHz: 680,
    pitchJitterHz: 45,
    waveform: 'square',
    durationMs: 24,
    gain: 0.28,
    notes: 'High 8-bit Game Boy chiptune chirp',
  },
  GRILLBY: {
    speakerId: 'GRILLBY',
    baseFreqHz: 122,
    minHz: 110,
    maxHz: 135,
    pitchJitterHz: 8,
    waveform: 'triangle',
    durationMs: 40,
    gain: 0.28,
    notes: 'Warm charcoal crackle and muffled low triangle hum',
  },
  DJ_BLOOK: {
    speakerId: 'DJ_BLOOK',
    baseFreqHz: 260,
    minHz: 240,
    maxHz: 285,
    pitchJitterHz: 14,
    waveform: 'sine',
    durationMs: 50,
    gain: 0.3,
    notes: 'Gentle 260 Hz vibrato sine synth',
  },
  FURBY: {
    speakerId: 'FURBY',
    baseFreqHz: 540,
    minHz: 440,
    maxHz: 620,
    pitchJitterHz: 80,
    waveform: 'sine',
    durationMs: 55,
    gain: 0.32,
    notes: 'Goofy 620->440 Hz dual-oscillator explosive Furby squeak',
  },
  PEACH: {
    speakerId: 'PEACH',
    baseFreqHz: 560,
    minHz: 460,
    maxHz: 640,
    pitchJitterHz: 65,
    waveform: 'sine',
    durationMs: 52,
    gain: 0.32,
    notes: 'Warm chirpy Furby cooing squeak for pet Furby Peach',
  },
  BLUEBERRY: {
    speakerId: 'BLUEBERRY',
    baseFreqHz: 620,
    minHz: 560,
    maxHz: 700,
    pitchJitterHz: 40,
    waveform: 'triangle',
    durationMs: 26,
    gain: 0.3,
    notes: 'Hyper-enthusiastic high-energy Underswap chime',
  },
  PJ: {
    speakerId: 'PJ',
    baseFreqHz: 390,
    minHz: 350,
    maxHz: 440,
    pitchJitterHz: 25,
    waveform: 'triangle',
    durationMs: 30,
    gain: 0.28,
    notes: 'Playful paint-splash marimba blip in the Doodle Sphere',
  },
};

export const CHARACTERS: Readonly<Record<CharacterId, CharacterProfile>> = {
  FRESH: {
    id: 'FRESH',
    displayName: 'Fresh!Sans',
    title: 'Out!Code 90s Parasite / Radical Skater',
    canonStatus: 'CANON_CQ',
    fontTag: 'Comic',
    textColorMode: 'rainbow',
    rainbowText: true,
    noLeadingAsterisk: false,
    textTransform: 'none',
    defaultVoiceId: 'FRESH',
    alternateVoiceIds: ['FRESH_LAUGHING', 'TRUE_FRESH'],
    voiceProfile: VOICE_BLIP_PROFILES.FRESH,
    portraits: [
      'chill_yolo',
      'hype_rad',
      'smug_troll',
      'censor_alert',
      'genuine_laugh',
      'shaken_wait',
      'true_fresh_crack',
      'unmasked_soft',
    ],
    homeRoom: 'ROOM_FRESH_CRIB',
    signatureQuotes: [
      "Wiggity-wiggity-what's up, brah?! Check out these totes rad shades!",
      'THIS HAS BEEN A TOTES RAD PUBLIC SERVICE ANNOUNCEMENT: SAY NOPE TO UNRAD CHOICES!',
      "I'm chillin' like a villain on a 90s cinema carpet, homeslice!",
    ],
    canonNotes: [
      'True nature: purple 4-tentacle star-parasite with a yellow/red eye inside its mouth inhabiting a host Sans skull.',
      'Conceals hollow dark sockets, purple/magenta parasitic glow, and a cracked host soul behind dynamic YOLO sunglasses.',
      'Involuntarily censors harsh profanity and raw vulnerability; loves Captain Planet, DuckTales, Sailor Moon, PaRappa the Rapper, and Pinkie Pie.',
    ],
    loreBio:
      'A multiverse-wandering 90s parasite terrified of oblivion who wears bright neon shades, skates on heelies, and secretly yearns for someone to see beneath the act without running away.',
  },
  ERROR: {
    id: 'ERROR',
    displayName: 'Error!Sans',
    title: 'The Destroyer of Anomalies / Anti-Void Rival',
    canonStatus: 'CANON_CQ',
    fontTag: 'GLITCH',
    textColorMode: 'red_glitch',
    rainbowText: false,
    noLeadingAsterisk: false,
    textTransform: 'alternating_glitch',
    defaultVoiceId: 'ERROR',
    voiceProfile: VOICE_BLIP_PROFILES.ERROR,
    portraits: [
      'scowling_glitch',
      'blind_error_crash',
      'squinting_red_glasses',
      'panicked_backpedal',
    ],
    homeRoom: 'ROOM_ANTI_VOID',
    signatureQuotes: [
      'gEt YoUr [FuNkY] hAnDs OfF mY aNtI-vOiD, pArAsItE!!',
      'ERROR.EXE HAS STOPPED — DO NOT TOUCH ME!!',
      'I AM NOT YOUR BROTHER! AND WE WERE NEVER AT THE MALL!!',
    ],
    canonNotes: [
      'Canonically originated as Aftertale!Sans (Geno) after Determination overload stranded him in the Anti-Void.',
      'Severe haphephobia triggers blind ERROR.EXE crashes on physical contact; wears Alphys’s old round red prescription glasses.',
      'Watches Undernovela, knits AU Sans puppets, and cannot erase Fresh due to Fresh’s Code Immunity.',
      'CPAU / MommaCQ Easter egg: asking about the mall sparks flustered glitch denial.',
    ],
    loreBio:
      'The glitch-ridden guardian of the Anti-Void who loathes touch, secretly binge-watches Undernovela, and despises Fresh precisely because his blue strings cannot erase him.',
  },
  GENO: {
    id: 'GENO',
    displayName: 'Geno (Aftertale!Sans)',
    title: 'SAVE Screen Watcher',
    canonStatus: 'CANON_AFTERTALE',
    fontTag: 'SANS_LOWER',
    textColorMode: 'white',
    rainbowText: false,
    noLeadingAsterisk: false,
    textTransform: 'lowercase',
    defaultVoiceId: 'GENO',
    voiceProfile: VOICE_BLIP_PROFILES.GENO,
    portraits: ['weary_smile', 'serious_warn', 'soft_chuckle', 'glitch_flare'],
    homeRoom: 'ROOM_SAVE_SCREEN',
    signatureQuotes: [
      "you're running hot again, aren't you? drop the airhorn for five seconds.",
      'still writing in that smooch log, or did you graduate to a three-ring binder?',
      "even between resets, there's one warm porch light i never had the heart to turn off.",
    ],
    canonNotes: [
      'Stranded in the SAVE Screen after injecting Determination in a Genocide loop; wears his Papyrus’s red scarf and white hoodie with a chest slash.',
      'Hides a melting right socket behind drifting white glitch snow.',
      'Recognizes Fresh’s loud 90s act as survival armor and offers Clue #3 toward Channel 04’s steady porchlight frequency.',
    ],
    loreBio:
      'Weary keeper of the SAVE Screen who sees straight through Fresh’s neon performance and reminds him that holding onto real warmth beats endless resets.',
  },
  INK: {
    id: 'INK',
    displayName: 'Ink!Sans',
    title: 'Protector of AUs / Soulless Creator',
    canonStatus: 'CANON_UNDERVERSE',
    fontTag: 'MONO',
    textColorMode: 'cyan',
    rainbowText: false,
    noLeadingAsterisk: false,
    textTransform: 'none',
    defaultVoiceId: 'INK',
    voiceProfile: VOICE_BLIP_PROFILES.INK,
    portraits: ['starry_hyped', 'vial_sipping', 'blank_white_eyes', 'puking_ink'],
    homeRoom: 'ROOM_DOODLE_SPHERE',
    signatureQuotes: [
      'Ooh, your 90s palette is SO loud, I love it! Hold on, lemme jot that on my scarf!',
      '...Oh. Did that hurt? Sorry, my yellow vial ran dry.',
      'Two soulless guys pretending to feel the whole spectrum... weird mirror, huh?',
    ],
    canonNotes: [
      'Underverse canon: wields giant brush Broomie, writes reminder notes on his brown scarf, and drinks rainbow paint vials to simulate emotion.',
      'Without vials, Ink’s starry pupils turn blank white and he becomes coldly pragmatic — mirroring Fresh’s own emotional deficit.',
    ],
    loreBio:
      'Keeper of the Doodle Sphere whose paint-vial empathy reflects Fresh’s own masked struggle back at him in sharp contrast.',
  },
  FRESH_INK: {
    id: 'FRESH_INK',
    displayName: 'Fresh!Ink',
    title: 'Underverse 0.7 Neon Fusion',
    canonStatus: 'CANON_UNDERVERSE',
    fontTag: 'Comic',
    textColorMode: 'rainbow',
    rainbowText: true,
    noLeadingAsterisk: false,
    textTransform: 'none',
    defaultVoiceId: 'FRESH_INK',
    voiceProfile: VOICE_BLIP_PROFILES.FRESH_INK,
    portraits: ['fresh_ink_booyah', 'booyah_spray', 'parasite_silhouette'],
    homeRoom: 'ROOM_DOODLE_SPHERE',
    signatureQuotes: [
      'BOOYAH!! Time to spray-paint some anger management onto Error’s void!',
      'Not cool pickin’ on my doodle-pal, Glitch-bro!',
    ],
    canonNotes: [
      'Inspired by Underverse 0.7 Part 1: Fresh borrows Ink’s vials, unleashes neon spray-paint graffiti, and flashes True!Fresh’s terrifying silhouette to send Error retreating.',
    ],
    loreBio:
      'A high-octane Underverse team-up form uniting Ink’s chaotic paint arsenal with Fresh’s unstoppable 90s bravado.',
    unlockCondition: 'Trigger Pacifist/Empathy team-up in ROOM_DOODLE_SPHERE climax',
  },
  PAPYRUS: {
    id: 'PAPYRUS',
    displayName: 'Underfresh Papyrus',
    title: 'THE GREATEST COOL DUDE (CANON UNCHANGED)',
    canonStatus: 'CANON_CQ',
    fontTag: 'ALLCAPS_PAPYRUS',
    textColorMode: 'white',
    rainbowText: false,
    noLeadingAsterisk: true,
    textTransform: 'uppercase',
    defaultVoiceId: 'PAPYRUS',
    voiceProfile: VOICE_BLIP_PROFILES.PAPYRUS,
    portraits: ['proud_pose', 'shocked_jawdrop', 'spaghetti_chef', 'supportive_hug'],
    homeRoom: 'ROOM_NEON_SNOWDIN',
    signatureQuotes: [
      "NYEH HEH HEH!! BEHOLD MY TIMELESS 'COOL DUDE' ENSEMBLE!!",
      'OBVIOUSLY NO NEON WINDBREAKER CAN IMPROVE PEAK COOLNESS, BROTHER-ADJACENT PAL!',
      'YOU ARE OFFICIALLY THE SECOND COOLEST SKELETON IN SNOWDIN!!',
    ],
    canonNotes: [
      'CQ Golden Canon Rule: Underfresh Papyrus is completely unchanged and wears his classic COOL DUDE battle body.',
      'Uses ALLCAPS_PAPYRUS typography with noLeadingAsterisk: true and indignantly rejects any neon windbreaker makeover.',
    ],
    loreBio:
      'Completely untouched by 90s neon makeovers because his classic COOL DUDE outfit is already perfection in his eyes.',
  },
  UNDYNE: {
    id: 'UNDYNE',
    displayName: 'Sk8-Captain Undyne',
    title: 'Spear-Board Speedrunner',
    canonStatus: 'FANON_UNDERFRESH',
    fontTag: 'MONO',
    textColorMode: 'cyan',
    rainbowText: false,
    noLeadingAsterisk: false,
    textTransform: 'none',
    defaultVoiceId: 'UNDYNE',
    voiceProfile: VOICE_BLIP_PROFILES.UNDYNE,
    portraits: ['hype_rad', 'proud_pose'],
    homeRoom: 'ROOM_NEON_SNOWDIN',
    signatureQuotes: [
      "NGAAAH!! DON'T YOU DARE KICKFLIP WITHOUT EYE PROTECTION—OH WAIT YOU GOT SHADES ON, CARRY ON!!",
      'My spear-board hits 250 pixels per second when I crank the workout tape!',
    ],
    canonNotes: [
      'Fanon Underfresh cast member riding a sharpened neon spear-board through Snowdin’s skate rails.',
    ],
    loreBio:
      'Fierce skate-captain of Neon Snowdin who respects safety eyewear almost as much as supersonic rail grinds.',
  },
  ALPHYS: {
    id: 'ALPHYS',
    displayName: 'Vaporwave Alphys',
    title: 'Arcade & Furby Repair Hut Technician',
    canonStatus: 'FANON_UNDERFRESH',
    fontTag: 'MONO',
    textColorMode: 'cyan',
    rainbowText: false,
    noLeadingAsterisk: false,
    textTransform: 'none',
    defaultVoiceId: 'ALPHYS',
    voiceProfile: VOICE_BLIP_PROFILES.ALPHYS,
    portraits: ['happy', 'shocked'],
    homeRoom: 'ROOM_CARPET_ALLEY',
    signatureQuotes: [
      'W-wait—my boombox analyzer picked up an impossible warm analog track at 89.4 FM behind the alley cone!',
      'Also I saved you the Sailor Moon VHS before anyone taped wrestling over it!',
    ],
    canonNotes: [
      'Fanon Underfresh arcade tech who repairs Furbies, swaps Sailor Moon VHS tapes, and drops Clue #2 (89.4 FM) toward Pops.',
    ],
    loreBio:
      'CRT-visor-wearing retro tech genius keeping Snowdin’s arcade cabinets and Peach’s circuitry alive.',
  },
  GRILLBY: {
    id: 'GRILLBY',
    displayName: 'Neon Grillby',
    title: 'Surge & Radical Fries Barkeep',
    canonStatus: 'FANON_UNDERFRESH',
    fontTag: 'MONO',
    textColorMode: 'cyan',
    rainbowText: false,
    noLeadingAsterisk: false,
    textTransform: 'none',
    defaultVoiceId: 'GRILLBY',
    voiceProfile: VOICE_BLIP_PROFILES.GRILLBY,
    portraits: ['neutral', 'warm'],
    homeRoom: 'ROOM_NEON_SNOWDIN',
    signatureQuotes: [
      '...* (Neon Grillby polishes a Surge mug behind teal sunglasses and slides over Radical Fries.)',
      '...* (His purple-cyan flame crackles appreciatively at your kickflip.)',
    ],
    canonNotes: [
      'Fanon Underfresh soda-bar owner wearing bright teal shades over a neon purple-cyan flame.',
    ],
    loreBio:
      'Calm neon-flame bartender serving ice-cold Surge sodas and glowing basket-o-fries to weary skaters.',
  },
  DJ_BLOOK: {
    id: 'DJ_BLOOK',
    displayName: 'DJ Napstablook',
    title: 'Lo-Fi Cassette Ghost',
    canonStatus: 'FANON_UNDERFRESH',
    fontTag: 'MONO',
    textColorMode: 'white',
    rainbowText: false,
    noLeadingAsterisk: false,
    textTransform: 'lowercase',
    defaultVoiceId: 'DJ_BLOOK',
    voiceProfile: VOICE_BLIP_PROFILES.DJ_BLOOK,
    portraits: ['neutral', 'happy'],
    homeRoom: 'ROOM_CARPET_ALLEY',
    signatureQuotes: [
      'oh... hey fresh... i remixed your cassette demo if you wanna lay down on the carpet and vibe...',
      'sorry for blocking the alley... i just really needed a green-shield drum check...',
    ],
    canonNotes: [
      'Fanon Underfresh DJ hosting rhythm-shield battles in Carpet Alley and trading rare cassette mixes.',
    ],
    loreBio:
      'Sweet-natured ghostly DJ spinning 90s boom-bap loops and cheering on anyone kind enough to listen.',
  },
  PEACH: {
    id: 'PEACH',
    displayName: 'Peach & Explosive Furbies',
    title: 'Pet Furby Royalty / SWAG Bag Ordinance',
    canonStatus: 'FANON_TRIVIA',
    fontTag: 'MONO',
    textColorMode: 'rainbow',
    rainbowText: true,
    noLeadingAsterisk: false,
    textTransform: 'none',
    defaultVoiceId: 'PEACH',
    alternateVoiceIds: ['FURBY'],
    voiceProfile: VOICE_BLIP_PROFILES.PEACH,
    portraits: ['happy', 'shocked'],
    homeRoom: 'ROOM_FRESH_CRIB',
    signatureQuotes: ['MEH-TAH... SKATE OR BE SK8ED... *WHIRRR*', 'UH-OH!! *CONFETTI KA-BOOM!*'],
    canonNotes: [
      'Peach is Fresh’s beloved pet Furby perched on his nightstand; Explosive Furbies leap from Fresh’s SWAG BRO fanny pack yelling UH-OH!',
      'During Visit 4+ on Pops’s porch, Peach curls up cozily inside Pops’s fuzzy slipper.',
    ],
    loreBio:
      'Both Fresh’s prized 1998 robotic roommate and his loudest confetti-blast tactical distraction.',
  },
  PJ: {
    id: 'PJ',
    displayName: 'PaperJam (PJ)',
    title: 'Doodle Sphere Ink Kid (Platonic Cameo)',
    canonStatus: 'FANON_EXTENDED',
    fontTag: 'MONO',
    textColorMode: 'cyan',
    rainbowText: false,
    noLeadingAsterisk: false,
    textTransform: 'none',
    defaultVoiceId: 'PJ',
    voiceProfile: VOICE_BLIP_PROFILES.PJ,
    portraits: ['happy', 'warm'],
    homeRoom: 'ROOM_DOODLE_SPHERE',
    signatureQuotes: [
      'Look at this splatter-skateboard I painted, Mr. Fresh!',
      "Keep makin' rad art, little ink-squirt! *knuckle-bump*",
    ],
    canonNotes: [
      'Strictly platonic cameo honoring Fresh’s canonical aro/ace identity alongside a wholesome FreshPaper / PJ’s Daycare friendship nod.',
    ],
    loreBio:
      'Splatter-hooded Doodle Sphere kid who trades friendly knuckle-bumps and sketchbook doodles with Fresh.',
  },
  BLUEBERRY: {
    id: 'BLUEBERRY',
    displayName: 'Blueberry (Underswap!Sans)',
    title: 'Chaotic CPAU Pen-Pal',
    canonStatus: 'CANON_CPAU',
    fontTag: 'MONO',
    textColorMode: 'cyan',
    rainbowText: false,
    noLeadingAsterisk: false,
    textTransform: 'uppercase',
    defaultVoiceId: 'BLUEBERRY',
    voiceProfile: VOICE_BLIP_PROFILES.BLUEBERRY,
    portraits: ['starry_hyped', 'happy'],
    homeRoom: 'ROOM_ANTI_VOID',
    signatureQuotes: [
      'GREETINGS FELLOW FRIENCHMAN!! MWEH HEH HEH!!',
      'I SENT EXTRA GLITTER IN THE CHRISTMAS PARTY AU POSTCARD!!',
    ],
    canonNotes: [
      'Canon Christmas Party AU (CPAU) cameo referencing Error & Fresh as Blueberry’s chaotic pen-pal "Frienchmen."',
    ],
    loreBio:
      'Boundlessly enthusiastic Underswap pen-pal whose glitter postcards baffle Error and exhaust even Fresh.',
  },
  DAD: {
    id: 'DAD',
    displayName: 'Pops ("Dad")',
    title: 'Keeper of Channel 04 // Porch Between Channels',
    canonStatus: 'DEEP_CUT_ORIGINAL',
    fontTag: 'PORCH_SERIF',
    textColorMode: 'amber',
    rainbowText: false,
    noLeadingAsterisk: false,
    textTransform: 'none',
    defaultVoiceId: 'DAD',
    voiceProfile: VOICE_BLIP_PROFILES.DAD,
    portraits: [
      'warm_porch_smile',
      'dad_pun_wink',
      'proud_squint',
      'grill_apron_care',
      'unmasked_embrace_gentle',
    ],
    homeRoom: 'ROOM_DAD_PORCH',
    signatureQuotes: [
      'Hold on, before you start doing kickflips off my porch railing—did you eat something today, kiddo?',
      "Anyone calling you empty noise hasn't seen how hard you try to keep folks smiling. You're amazing, kiddo.",
      'Huh. Pretty purple—matches your jacket, champ. Now watch your s’more, it’s catchin’ fire.',
    ],
    canonNotes: [
      'Lives in unindexed Channel 04 (89.4 FM) outside Error’s erasure reach without retconning Aftertale or XGaster.',
      'Wears plaid flannel, chunky cardigan, half-moon reading glasses, grease-speckled apron, and worn slippers.',
      'Tells 18 terrible dad jokes that make Fresh burst out laughing for real, and never flinches when Fresh lowers his shades on Visit 3.',
    ],
    loreBio:
      'A gentle skeleton father tucked off the main timeline who fixes Furby battery doors, packs spare AA batteries, grills charcoal burgers, and loves Fresh unconditionally.',
    unlockCondition:
      'Tune Boombox to 89.4 FM at the Alley Dead-End Cone or kickflip the hidden curb',
  },
  NARRATOR: {
    id: 'NARRATOR',
    displayName: 'Narrator',
    title: 'Classic Undertale Flavor Text',
    canonStatus: 'CANON_CQ',
    fontTag: 'MONO',
    textColorMode: 'white',
    rainbowText: false,
    noLeadingAsterisk: false,
    textTransform: 'none',
    defaultVoiceId: 'NARRATOR',
    voiceProfile: VOICE_BLIP_PROFILES.NARRATOR,
    portraits: ['neutral'],
    homeRoom: 'ROOM_FRESH_CRIB',
    signatureQuotes: [
      '* (The yellow four-point star hums like an old cassette deck. You are filled with RAD VIBES.)',
      '* (The smell of hickory charcoal and spare AA batteries drifts from beyond the static.)',
    ],
    canonNotes: ['Provides classic Undertale * inspection flavor and SAVE-star narration.'],
    loreBio:
      'The dry, observant voice anchoring Fresh’s colorful 90s chaos to classic Undertale presentation.',
  },
};

const SPEAKER_TO_CHARACTER: Readonly<Record<SpeakerId, CharacterId>> = {
  NARRATOR: 'NARRATOR',
  FRESH: 'FRESH',
  FRESH_LAUGHING: 'FRESH',
  TRUE_FRESH: 'FRESH',
  DAD: 'DAD',
  ERROR: 'ERROR',
  GENO: 'GENO',
  INK: 'INK',
  FRESH_INK: 'FRESH_INK',
  PAPYRUS: 'PAPYRUS',
  UNDYNE: 'UNDYNE',
  ALPHYS: 'ALPHYS',
  GRILLBY: 'GRILLBY',
  DJ_BLOOK: 'DJ_BLOOK',
  FURBY: 'PEACH',
  PEACH: 'PEACH',
  BLUEBERRY: 'BLUEBERRY',
  PJ: 'PJ',
};

export function getCharacterProfile(id: SpeakerId | CharacterId): CharacterProfile;
export function getCharacterProfile(id: string): CharacterProfile | undefined;
export function getCharacterProfile(id: string): CharacterProfile | undefined {
  if (Object.hasOwn(CHARACTERS, id)) {
    return CHARACTERS[id as CharacterId];
  }
  if (Object.hasOwn(SPEAKER_TO_CHARACTER, id)) {
    const mapped = SPEAKER_TO_CHARACTER[id as SpeakerId];
    return CHARACTERS[mapped];
  }
  return undefined;
}

export function getVoiceBlipSpec(speakerId: SpeakerId): VoiceBlipSpec;
export function getVoiceBlipSpec(speakerId: string): VoiceBlipSpec | undefined;
export function getVoiceBlipSpec(speakerId: string): VoiceBlipSpec | undefined {
  return Object.hasOwn(VOICE_BLIP_PROFILES, speakerId)
    ? VOICE_BLIP_PROFILES[speakerId as SpeakerId]
    : undefined;
}

export function getMetaResetGreeting(meta: MetaResetGreetingInput): MetaResetGreeting {
  if (meta.resetCount <= 0) {
    return {
      speakerId: 'FRESH',
      fontTag: 'Comic',
      line: "Fresh tape loaded, brah! Let's skate this multiverse back into full technicolor!",
      shadeWord: 'YOLO',
    };
  }

  if (meta.dadRemembered || meta.endingsSeen.includes('ENDING_STAR')) {
    return {
      speakerId: 'DAD',
      fontTag: 'PORCH_SERIF',
      line: "Channel 04's porch light never resets, kiddo. Grill's still warm whenever you swing back by.",
      shadeWord: 'LUVU',
      uncensoredNote: 'Pops remembers every joke you laughed at, even across timeline rewinds.',
    };
  }

  if (meta.endingsSeen.includes('ENDING_C')) {
    return {
      speakerId: 'GENO',
      fontTag: 'SANS_LOWER',
      line: `rewind #${meta.resetCount}... saw the static flare last run, fresh. maybe ease off the bat this time?`,
      shadeWord: 'WAIT',
    };
  }

  if (meta.resetCount >= 3) {
    return {
      speakerId: 'GENO',
      fontTag: 'SANS_LOWER',
      line: `reset #${meta.resetCount}? you're gonna wear the cassette heads thin if we keep looping snowdin, pal.`,
      shadeWord: 'BRUH',
    };
  }

  if (meta.endingsSeen.includes('ENDING_A')) {
    return {
      speakerId: 'FRESH',
      fontTag: 'Comic',
      line: `Run #${meta.resetCount + 1}! Encore tour, broski—let's keep those good vibes rolling!`,
      shadeWord: 'RAD!',
    };
  }

  return {
    speakerId: 'GENO',
    fontTag: 'SANS_LOWER',
    line: `welcome back to track one (reset #${meta.resetCount}). don't forget to actually talk to folks this round.`,
    shadeWord: 'REAL',
  };
}
