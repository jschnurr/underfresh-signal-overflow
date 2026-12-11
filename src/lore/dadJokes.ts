import type { DadState, JokeId, SfxId } from '../types/game.js';
import type {
  DadBehaviorId,
  DadBehaviorSpec,
  DadJoke,
  DadJokeSelection,
  DadVisitProgression,
  DadVisitStage,
  PorchDiscoveryInput,
  PorchDiscoveryResult,
} from '../types/lore.js';

export const POPS_PORCH_FREQUENCY = 89.4;

const JOKE_SFX_CUES: readonly SfxId[] = ['SFX_DAD_CHUCKLE', 'SFX_FRESH_LAUGH'];

export const DAD_JOKES: readonly DadJoke[] = [
  {
    id: 'JOKE_01',
    number: 1,
    category: 'SKELETON',
    setup: 'You know why I never join debates over at Snowdin Grillby’s, bud?',
    punchline: 'Because I just don’t have the *stomach* for it!',
    pauseMs: 450,
    freshReaction:
      "...pfft—NOPE. Nah, Pops, you can't open with a rib-shot like that—HAHAHA! Why'd that actually get me?!",
    shadeTransition: { from: 'HAHA', to: 'LOL' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Clutching hoodie with shoulders shaking in genuine laughter',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_02',
    number: 2,
    category: 'SKELETON',
    setup: 'I tried playing smooth jazz on my xylophone ribs once...',
    punchline: 'Turns out I’m strictly a *trombone* guy.',
    pauseMs: 450,
    freshReaction:
      "BROOO—STAHP!! 'Trom-bone'?! My soul just did an unscheduled kickflip out of embarrassment and I'M STILL LAUGHING!!",
    shadeTransition: { from: 'BRUH', to: 'STAHP' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Pops beams earnestly while Fresh wheezes behind his shades',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_03',
    number: 3,
    category: 'SKELETON',
    setup: 'Never trust a skeleton who borrows your skateboard bearings without asking, kiddo.',
    punchline: 'They tend to be pretty *spineless*.',
    pauseMs: 450,
    freshReaction:
      "[GASP-WHEEZE] Okay wait, hold on—how do you deliver 'spineless' with a straight face like it's a weather report?! HAHA!",
    shadeTransition: { from: 'WAIT', to: 'HAHA' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Fresh wipes an imaginary tear of pure amusement',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_04',
    number: 4,
    category: 'SKELETON',
    setup: 'Someone asked how I stay calm when dimensional portals open in the yard.',
    punchline:
      'Told ’em I’ve got nerves of steel—mostly because all the calcium went to my *funny bone*!',
    pauseMs: 460,
    freshReaction:
      'Pops. Pops please. My knees literally buckled. That was SO bogus it looped all the way back to mega-rad!!',
    shadeTransition: { from: 'LMAO', to: 'DED' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Fresh slides halfway down the porch railing clutching his ribs',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_05',
    number: 5,
    category: 'SKELETON',
    setup: 'Why didn’t the skeleton cross the icy Snowdin bridge?',
    punchline: 'Didn’t have the *guts*—plus he forgot his non-slip galoshes.',
    pauseMs: 440,
    freshReaction:
      'The galoshes addendum?! BRO, why did the SAFETY FOOTWEAR tag-on make me snort?! Take my boombox, you win!',
    shadeTransition: { from: 'WHAT', to: 'LMAO' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Fresh doubles over laughing at the practical dad footwear note',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_06',
    number: 6,
    category: 'TECH_90S',
    setup: 'Tried organizing your mixtapes alphabetically while you were out, champ.',
    punchline: 'Guess you could say I’m trying to get things back on *track*.',
    pauseMs: 450,
    freshReaction:
      "...No. NOOO. Did you rewind your own punchline in your head first?! Haha—STOP SMILING LIKE THAT, IT'S WORKING!",
    shadeTransition: { from: 'NOPE', to: 'HAHA' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Pops adjusts half-moon glasses with a triumphant nod',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_07',
    number: 7,
    category: 'TECH_90S',
    setup: 'Remember: when your Walkman jams, don’t yell at it, bud.',
    punchline: 'Just give it some *space*—preferably with a No. 2 pencil.',
    pauseMs: 450,
    freshReaction:
      'WAIT—the pencil-rewind trick AND a pun?! You’re too powerful for 1996, Pops, somebody stop this radical old man!!',
    shadeTransition: { from: 'WAIT', to: 'RAD!' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Pops spins a yellow No. 2 pencil like a wizard staff',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_08',
    number: 8,
    category: 'TECH_90S',
    setup:
      'Checked Peach’s batteries for you—your Furby was running on empty, so I gave it a pep talk.',
    punchline: 'Now it’s *fully charged* with enthusiasm!',
    pauseMs: 440,
    freshReaction:
      "Pops, Peach literally blinked at you like 'dad vibes detected'—I CAN'T BREATHE, THAT WAS SO WHOLESOME AND CORNY!!",
    shadeTransition: { from: 'LOL', to: 'HAHA' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Peach chirps happily from the cardigan workbench',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_09',
    number: 9,
    category: 'TECH_90S',
    setup: 'Why did the 90s VHS tape get grounded on Friday night?',
    punchline: 'Kept *rewinding* past its curfew without asking!',
    pauseMs: 450,
    freshReaction:
      "HAHAHA—Wait why am I wheezing at a VHS grounding joke?! Even my censor filter didn't try to stop me—that's gold!",
    shadeTransition: { from: 'HAHA', to: 'REAL' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Warm amber porch glow brightens as Fresh laughs effortlessly',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_10',
    number: 10,
    category: 'TECH_90S',
    setup: 'Picked up a value pack of AA batteries at the hardware store for your boombox.',
    punchline:
      'Figure if you’re dropping beats, we gotta keep things *positive*... and a little *negative*.',
    pauseMs: 470,
    freshReaction:
      "THE FINGER-GUNS AT 'NEGATIVE'?! Okay wrap it up, fold the porch, I'm officially [DED]—HAHAHA!!",
    shadeTransition: { from: 'BRUH', to: 'DED' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Pops fires gentle double dad finger-guns',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_11',
    number: 11,
    category: 'SHADES_SKATE',
    setup: 'Saw your shades say NOPE when you dodged that blast earlier, bud.',
    punchline: 'Pretty neat—must be a real *eye-opener*!',
    pauseMs: 450,
    freshReaction:
      "...Okay first off, rude—I don't even HAVE—WAIT POPS THAT WAS ACTUALLY CLEVER, WHY AM I WHEEZING?!",
    shadeTransition: { from: 'WHAT', to: 'LMAO' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Fresh slaps his knee laughing at the socket irony',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_12',
    number: 12,
    category: 'SHADES_SKATE',
    setup: 'Why did the skateboard take a nap on the porch steps?',
    punchline:
      'Because it was *two-tired*—wait, no, four-wheeled—hang on, let me check my note card...',
    pauseMs: 500,
    freshReaction:
      'YOU WROTE DAD PUNS ON INDEX CARDS?! HAHAHAHA!! The fact you flubbed the wheel count made it TEN TIMES FUNNIER, BRO!!',
    shadeTransition: { from: 'OOPS', to: 'STAHP' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Fresh sits right down on the cedar porch step laughing uncontrollably',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_13',
    number: 13,
    category: 'SHADES_SKATE',
    setup: 'Gotta hand it to you, kiddo—pulling a 900-degree spin over a void crack?',
    punchline: 'You really know how to *grind* through tough days.',
    pauseMs: 450,
    freshReaction:
      "Okay wait... that one sneaked right under my shades AND hit me in the ribs—haha, dang it Pops, you're smooth!",
    shadeTransition: { from: 'WAIT', to: 'THX' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Fresh smiles softly while spinning a skate wheel with his shoe',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_14',
    number: 14,
    category: 'SHADES_SKATE',
    setup: 'What’s a radical skater’s favorite kind of cheese when visiting the surface?',
    punchline: '*Shredded* cheddar, champ. Obviously.',
    pauseMs: 440,
    freshReaction:
      "I hate that I immediately pictured a cheddar block doing an ollie. 'SHREDDED'—BROOOO, GET OUTTA TOWN!!",
    shadeTransition: { from: 'NOPE', to: 'LMAO' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Charcoal grill sizzles cheerfully behind Pops’s apron',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_15',
    number: 15,
    category: 'SHADES_SKATE',
    setup: 'Why do I always tell you to polish those neon sunglasses before heading out?',
    punchline: 'Because I love seeing your *bright* side!',
    pauseMs: 450,
    freshReaction:
      "Pops... my face feels weirdly warm and I'm laughing like an idiot—you can't weaponize dad-cheese like that!!",
    shadeTransition: { from: 'HAHA', to: 'THX' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Pops gently polishes the O on Fresh’s YOLO shades with a microfiber cloth',
    preferredMinVisit: 1,
  },
  {
    id: 'JOKE_16',
    number: 16,
    category: 'MULTIVERSE',
    setup:
      'You mentioned that fellow in the white void dislikes being touched and throws blue strings everywhere...',
    punchline: 'Sounds like he’s really *strung out*, huh?',
    pauseMs: 460,
    freshReaction:
      'HA!! Error would literally delete an entire galaxy if he heard that—AND I WOULD LET HIM TRY JUST TO TELL IT AGAIN!!',
    shadeTransition: { from: 'LMAO', to: 'RAD!' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Fresh bursts into cackles imagining Error’s haphephobia face',
    preferredMinVisit: 2,
  },
  {
    id: 'JOKE_17',
    number: 17,
    category: 'MULTIVERSE',
    setup: 'That artist buddy of yours with the giant paintbrush seems like a solid kid...',
    punchline: 'Even if he needs those little bottles to paint his *mood*.',
    pauseMs: 470,
    freshReaction:
      "Pops—'paint his mood'—WAIT why did you summarize the entire Doodle Sphere tragedy inside a five-second porch joke?! Haha—oh man...",
    shadeTransition: { from: 'BRUH', to: 'REAL' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Fresh leans back calmly against the warm porch rail',
    preferredMinVisit: 2,
  },
  {
    id: 'JOKE_18',
    number: 18,
    category: 'MULTIVERSE',
    setup:
      'Folks talk about infinite Alternate Universes out there like it’s scary, bud. Doesn’t bother me one bit.',
    punchline:
      'Just means there’s an infinite number of places I’d still be proud to call you my *star*.',
    pauseMs: 520,
    freshReaction:
      "...Wait. Wait, that wasn't even a pun, Pops—my—my filter just hiccuped—HAHA—aw, man, why's my throat tight—",
    shadeTransition: { from: 'WAIT', to: 'LUVU' },
    sfxCues: JOKE_SFX_CUES,
    visualCue: 'Twilight fireflies glow warm amber around Fresh’s lowered shades',
    preferredMinVisit: 3,
  },
];

const EXHAUSTION_BANTER: readonly string[] = [
  'Think I already used that cassette joke twice today, champ—here, grab another burger while I scribble a new index card!',
  "My dad-joke tank's running on spare AA fumes right now, kiddo—come sit by the grill and take a breather anyway.",
  'You already heard all eighteen index cards, bud! Pretty sure that earns you honorary cardigan privileges.',
];

export const DAD_BEHAVIORS: Readonly<Record<DadBehaviorId, DadBehaviorSpec>> = {
  food_check: {
    id: 'food_check',
    label: 'Porch Grill & Food Check',
    description: 'Makes sure Fresh has eaten real food instead of Surge soda and neon frosting.',
    sampleLine:
      'Hold on, before you start doing kickflips off my porch railing—did you eat something today, kiddo? Surge soda and neon frosting do not count as a food group.',
    effectSummary: 'Full HP heal + grants Dad’s Charcoal Burger if bag has room.',
  },
  safety_gear: {
    id: 'safety_gear',
    label: 'Helmet & Reflector Kneepads Fuss',
    description: 'Keeps a milk crate labeled FRESH’S GEAR and checks pads before every skate.',
    sampleLine:
      "Look, dimensional rifts don't have OSHA railings, champ. Humor your old man and strap the kneepads on?",
    effectSummary: 'Grants Dad-Approved Helmet & Pads (+7 DF, +0.60s INV, -35% KARMA).',
  },
  aa_batteries: {
    id: 'aa_batteries',
    label: 'Cardigan AA Battery & Furby Tinker',
    description:
      'Carries spare AAs in his cardigan pocket and fixes Peach’s battery door with a tiny brass screwdriver.',
    sampleLine:
      "Left fresh AAs right here in the glovebox pocket, bud—plus Peach's battery latch needed half a turn.",
    effectSummary: 'Grants Fresh AA Pack and restores Boombox / Furby energy.',
  },
  reading_glasses_squint: {
    id: 'reading_glasses_squint',
    label: 'Over-the-Glasses Kind Squint',
    description:
      'Lowers half-moon reading glasses to marvel earnestly at Fresh’s Furbies, tricks, and Smooch Log.',
    sampleLine:
      "Wait, it learns new words AND blows up in confetti? That's genuinely slick engineering, kiddo!",
    effectSummary: 'Treats Fresh’s weirdest 90s quirks as extraordinary rather than broken.',
  },
  shade_wiping: {
    id: 'shade_wiping',
    label: 'Microfiber YOLO Lens Polish',
    description:
      'Pulls a soft cloth from his apron to wipe neon fingerprints off Fresh’s sunglasses.',
    sampleLine: "You're smudging the 'O' again, bud. Hold still a second—let me get that.",
    effectSummary: 'Polishes shades cleanly without ever trying to pry them off.',
  },
};

export const DAD_VISIT_STAGES: Readonly<Record<1 | 2 | 3 | 4, DadVisitStage>> = {
  1: {
    visitTier: 1,
    title: "The Porch Light's Always On",
    minAffection: 0,
    unlocksConsumables: ['ITEM_DAD_BURGER', 'ITEM_AA_PACK'],
    emotionalShift:
      'Fresh is stunned that someone isn’t afraid of him or asking for a show—and discovers his laugh can be real.',
    beats: [
      {
        id: 'dad_v1_01',
        speaker: 'DAD',
        expression: 'warm_porch_smile',
        shadeWord: 'WAIT',
        text: "Hey there, kiddo. Thought I heard your boombox hummin' on 89.4 FM! Pull up a chair before those floorboards steal your wheels.",
      },
      {
        id: 'dad_v1_02',
        speaker: 'DAD',
        expression: 'grill_apron_care',
        shadeWord: 'BRO',
        text: 'Hold on, before you start doing kickflips off my porch railing—did you eat something today? Surge soda and neon frosting do not count as a food group.',
      },
      {
        id: 'dad_v1_03',
        speaker: 'FRESH',
        expression: 'chill_yolo',
        shadeWord: 'THX',
        text: "Whoa—uh, thanks, Pops! Watch out, you're smudgin'—oh. Okay, nice microfiber polish, not bad!",
      },
    ],
  },
  2: {
    visitTier: 2,
    title: 'Helmet Check & The Shoebox',
    minAffection: 1,
    unlocksConsumables: ['ITEM_PORCH_COCOA'],
    unlocksArmor: 'ARMOR_DAD_HELMET',
    emotionalShift:
      'Pops sees Fresh hurting behind the noise and hands him reflector gear + framed drawings without judging.',
    beats: [
      {
        id: 'dad_v2_01',
        speaker: 'DAD',
        expression: 'proud_squint',
        shadeWord: 'WAIT',
        text: 'You look a little scraped up from the white void, bud. Come sit down. Look what I kept in the shoebox—your old COOL DUDE thank-you doodle, framed and everything.',
      },
      {
        id: 'dad_v2_02',
        speaker: 'DAD',
        expression: 'dad_pun_wink',
        shadeWord: 'REAL',
        text: "Anyone calling you empty noise hasn't seen how hard you try to keep folks smiling. You're amazing, kiddo. Now humor your old man and strap these reflector pads on.",
      },
      {
        id: 'dad_v2_03',
        speaker: 'FRESH',
        expression: 'shaken_wait',
        shadeWord: 'THX',
        text: "I'm not... {{sincere:empty|[TOTES FINE]}}... uh. Actually, yeah. Needed that, Pops.",
        censorMode: 'bypass_on_visit3',
      },
    ],
  },
  3: {
    visitTier: 3,
    title: 'Shades Off on the Porch',
    minAffection: 2,
    unlocksKeyItems: ['KEY_DADS_POLAROID', 'KEY_RAD_SON_BADGE'],
    unlocksUnmasked: true,
    emotionalShift:
      'Fresh lowers his YOLO shades voluntarily; Pops loves the glowing purple star-parasite unconditionally, unlocking manual uncensoring and LUVU.',
    beats: [
      {
        id: 'dad_v3_01',
        speaker: 'FRESH',
        expression: 'shaken_wait',
        shadeWord: 'WAIT',
        text: 'Hey, Pops... what if the guy under the shades isn’t actually a skeleton? What if it’s just... {{sincere:a hungry parasite afraid to disappear|some mega-chill neon fuzz}}?',
        censorMode: 'bypass_on_visit3',
      },
      {
        id: 'dad_v3_02',
        speaker: 'FRESH',
        expression: 'unmasked_soft',
        shadeWord: '[OFF]',
        text: '* (Fresh slowly slides his YOLO shades down onto his nasal bridge. Dark hollow sockets glow calmly with soft purple starlight.)',
      },
      {
        id: 'dad_v3_03',
        speaker: 'DAD',
        expression: 'unmasked_embrace_gentle',
        shadeWord: 'REAL',
        text: "Huh. Pretty purple—matches your jacket, champ. No wonder you wear those cool glasses, bright as you are. Now watch your s'more, it's catchin' fire.",
      },
      {
        id: 'dad_v3_04',
        speaker: 'FRESH',
        expression: 'unmasked_soft',
        shadeWord: 'LUVU',
        text: '[UNRAD... NO—THAT’S HECKIN’ RAD, POPS.] ...Thanks for seeing me and not running, Dad.',
        censorMode: 'never',
        sfxOnEnter: 'SFX_SAVE_STAR',
      },
    ],
  },
  4: {
    visitTier: 4,
    title: 'Open Porch Hangouts',
    minAffection: 3,
    emotionalShift:
      'Cozy anytime sanctuary with rotating jokes, curb cheers, Peach sleeping in Pops’s slipper, and warm refills.',
    beats: [
      {
        id: 'dad_v4_01',
        speaker: 'DAD',
        expression: 'warm_porch_smile',
        shadeWord: 'LUVU',
        text: "Peach curled right up in my left slipper again, bud! Grab a charcoal burger, pull a little curb ollie if you want, and let me cheer—THAT'S MY RADICAL BOY!!",
      },
    ],
  },
};

export function selectNextDadJoke(
  jokesHeard: readonly JokeId[],
  options?: {
    readonly visitTier?: number | undefined;
    readonly rng?: (() => number) | undefined;
  },
): DadJokeSelection {
  const heardSet = new Set<JokeId>(jokesHeard);
  const unheard = DAD_JOKES.filter((j) => !heardSet.has(j.id));

  if (unheard.length === 0) {
    const rngVal = options?.rng ? options.rng() : 0;
    const clamped = Number.isFinite(rngVal) ? Math.min(0.999999, Math.max(0, rngVal)) : 0;
    const banterIdx = Math.floor(clamped * EXHAUSTION_BANTER.length);
    return {
      exhausted: true,
      joke: null,
      banter: EXHAUSTION_BANTER[banterIdx] ?? EXHAUSTION_BANTER[0] ?? 'Grab another burger, champ!',
      remainingCount: 0,
      sfxCues: JOKE_SFX_CUES,
    };
  }

  const visitTier = options?.visitTier ?? 3;
  const stagePool = unheard.filter((j) => j.preferredMinVisit <= visitTier);
  const pool = stagePool.length > 0 ? stagePool : unheard;

  const rngVal = options?.rng ? options.rng() : 0;
  const clamped = Number.isFinite(rngVal) ? Math.min(0.999999, Math.max(0, rngVal)) : 0;
  const idx = Math.floor(clamped * pool.length);
  const chosen = pool[idx] ?? pool[0] ?? null;

  return {
    exhausted: chosen === null,
    joke: chosen,
    banter: null,
    remainingCount: Math.max(0, unheard.length - 1),
    sfxCues: JOKE_SFX_CUES,
  };
}

export function evaluateDadVisit(
  dadState: DadState,
  _context?: { readonly bonkedCount?: number | undefined; readonly maskCrack?: number | undefined },
): DadVisitProgression {
  const readyForVisit3Unmask =
    dadState.visits >= 2 && (dadState.affection >= 2 || dadState.jokesHeard.length >= 3);

  let nextVisitTier: 1 | 2 | 3 | 4;
  if (dadState.visits <= 0) {
    nextVisitTier = 1;
  } else if (!dadState.hasPolaroid && readyForVisit3Unmask) {
    nextVisitTier = 3;
  } else if (dadState.hasPolaroid) {
    nextVisitTier = 4;
  } else {
    nextVisitTier = 2;
  }

  let stage: DadVisitStage = DAD_VISIT_STAGES[nextVisitTier];
  if (nextVisitTier === 2 && dadState.hasHelmet) {
    const { unlocksArmor: _omitted, ...stageWithoutArmor } = DAD_VISIT_STAGES[2];
    stage = stageWithoutArmor;
  }

  return {
    nextVisitTier,
    stage,
    readyForVisit3Unmask,
    isRepeatVisit: dadState.visits > 0,
  };
}

export function validatePorchDiscovery(input: PorchDiscoveryInput): PorchDiscoveryResult {
  if (input.method === 'ALLEY_KICKFLIP') {
    if (input.atAlleyCone && input.didKickflip === true) {
      const earlyDiscovery = !(input.hasCassetteNote && input.hasNpcWhispers);
      return {
        unlocked: true,
        earlyDiscovery,
        targetRoom: 'ROOM_DAD_PORCH',
        message: earlyDiscovery
          ? 'WHOA! You kickflipped straight over the Dead-End Cone into an amber porch between channels!'
          : 'You nail a clean curb kickflip right onto the warm boardwalk of Channel 04!',
        sfxEvents: ['SFX_KICKFLIP', 'SFX_SAVE_STAR'],
        shadeWord: 'RAD!',
      };
    }

    return {
      unlocked: false,
      earlyDiscovery: false,
      targetRoom: null,
      message: input.atAlleyCone
        ? "Need a proper skateboard kickflip over that curb gap—walking won't cut it, brah!"
        : 'Nothing to jump here—check the DEAD CHANNEL cone behind Carpet Alley.',
      sfxEvents: ['SFX_WIPEOUT_BONK'],
      shadeWord: 'OOF!',
    };
  }

  if (!input.atAlleyCone) {
    return {
      unlocked: false,
      earlyDiscovery: false,
      targetRoom: null,
      message: 'Your Boombox picks up static—try tuning near the Snowdin/Alley Dead-End Cone.',
      sfxEvents: ['SFX_TUNER_STATIC'],
      shadeWord: 'WAIT',
    };
  }

  const freq = input.frequencyMhz;
  const targetDialKhz = Math.round(POPS_PORCH_FREQUENCY * 1000);
  if (
    freq !== undefined &&
    Number.isFinite(freq) &&
    Math.abs(Math.round(freq * 1000) - targetDialKhz) < 50
  ) {
    const earlyDiscovery = !(input.hasCassetteNote && input.hasNpcWhispers);
    return {
      unlocked: true,
      earlyDiscovery,
      targetRoom: 'ROOM_DAD_PORCH',
      message: earlyDiscovery
        ? '89.4 FM locks in with warm firefly static! "Whoa—how’d you find my secret track early, bud?!"'
        : '89.4 FM resonates cleanly—the neon barrier parts into warm amber porchlight!',
      sfxEvents: ['SFX_SAVE_STAR'],
      shadeWord: 'RAD!',
    };
  }

  let hint = 'Not quite dat cozy channel, bro—check Cassette Vol. 3 and Alphys’s frequency note.';
  if (freq !== undefined && Number.isFinite(freq)) {
    hint =
      freq < POPS_PORCH_FREQUENCY
        ? 'Static hiss... dial needs to go a touch higher toward 89.4 FM, broski.'
        : 'Static hiss... you overshot the warm analog signal—dial back down toward 89.4 FM.';
  }

  return {
    unlocked: false,
    earlyDiscovery: false,
    targetRoom: null,
    message: hint,
    sfxEvents: ['SFX_TUNER_STATIC'],
    shadeWord: 'NOPE',
  };
}
