import type { DialogueScript } from '../types/lore.js';

export const WORLD_DIALOGUE_SCRIPTS: Readonly<Record<string, DialogueScript>> = {
  dlg_crib_calendar: {
    id: 'dlg_crib_calendar',
    title: "Fresh's April Calendar",
    beats: [
      {
        id: 'crib_cal_1',
        speaker: 'FRESH',
        expression: 'censor_alert',
        shadeWord: 'NOPE',
        text: 'APRIL FOOLS ONLY, BRAH! APRIL 20 IS CROSSED OUT! NO WEED, ONLY WEEDLESS VIBES!',
        sfxOnEnter: 'SFX_CENSOR_CHIRP',
      },
    ],
  },
  dlg_crib_cassette_vol3: {
    id: 'dlg_crib_cassette_vol3',
    title: '90s Mix Vol. 3 Note',
    beats: [
      {
        id: 'crib_vol3_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'WAIT',
        text: '* (Taped to 90s MIX VOL. 3: "Left fresh AAs in the glovebox, bud. Don\'t skate without pads! — P")',
      },
      {
        id: 'crib_vol3_2',
        speaker: 'FRESH',
        expression: 'shaken_wait',
        shadeWord: 'WAIT',
        text: '...Huh. Wonder which cool bro signs his sticky notes "- P"? Gonna hang onto this tape anyway.',
      },
    ],
  },
  dlg_crib_furby_shrine: {
    id: 'dlg_crib_furby_shrine',
    title: 'Furby Shrine',
    beats: [
      {
        id: 'crib_furby_shrine_1',
        speaker: 'PEACH',
        expression: 'happy',
        shadeWord: 'COOL',
        text: 'MEH-TAH... SKATE OR BE SK8ED... *WHIRRR*',
        sfxOnEnter: 'SFX_FURBY_POP',
      },
      {
        id: 'crib_furby_shrine_2',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'YOLO',
        text: '* (Twelve pastel Furbies blink in unison toward Peach like tiny fuzzy sentinels.)',
      },
    ],
  },
  dlg_crib_peach: {
    id: 'dlg_crib_peach',
    title: 'Peach the Pet Furby',
    beats: [
      {
        id: 'crib_peach_1',
        speaker: 'PEACH',
        expression: 'happy',
        shadeWord: 'COOL',
        text: 'MEH-TAH... KICKFLIP CHECK... *CHIRP!*',
        sfxOnEnter: 'SFX_FURBY_POP',
      },
      {
        id: 'crib_peach_2',
        speaker: 'FRESH',
        expression: 'hype_rad',
        shadeWord: 'RAD!',
        text: 'Ayo Peach! Tucked a spare Explosive Furby straight into my SWAG BRO fanny pack just in case!',
      },
    ],
  },
  dlg_crib_pinkie_decal: {
    id: 'dlg_crib_pinkie_decal',
    title: 'Pinkie Pie Deck Decal',
    beats: [
      {
        id: 'crib_pinkie_1',
        speaker: 'FRESH',
        expression: 'hype_rad',
        shadeWord: 'RAD!',
        text: 'Party cannon energy on four urethane wheels, homeslice! Pinkie Pie stays undefeated on the underside of this deck!',
      },
    ],
  },
  dlg_crib_smooch_log: {
    id: 'dlg_crib_smooch_log',
    title: 'The Smooch Log',
    beats: [
      {
        id: 'crib_smooch_1',
        speaker: 'GENO',
        expression: 'soft_chuckle',
        shadeWord: 'BRUH',
        text: "still logging cheek-boops like they're arcade high scores, huh?",
      },
      {
        id: 'crib_smooch_2',
        speaker: 'FRESH',
        expression: 'smug_troll',
        shadeWord: 'YOLO',
        text: 'Hey, anthropological field research into radical social customs is serious business, Geno-bro!',
      },
    ],
  },
  dlg_crib_boombox: {
    id: 'dlg_crib_boombox',
    title: '90s Rad Boombox',
    beats: [
      {
        id: 'crib_boombox_1',
        speaker: 'FRESH',
        expression: 'chill_yolo',
        shadeWord: 'YOLO',
        text: 'Dual cassette deck AND manual FM dial [87.5 - 108.0]! Press [M] to swap tapes or tune near an antenna!',
        sfxOnEnter: 'SFX_TAPE_SWAP',
      },
    ],
  },
  dlg_save_crib: {
    id: 'dlg_save_crib',
    title: 'Rad-Point // Crib',
    beats: [
      {
        id: 'save_crib_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'RAD!',
        text: '* (The yellow four-point star hums like a freshly rewound cassette. HP restored! You are filled with RAD VIBES.)',
        sfxOnEnter: 'SFX_SAVE_STAR',
      },
    ],
  },
  dlg_fanny_pack: {
    id: 'dlg_fanny_pack',
    title: 'Dimensional Fanny Pack',
    beats: [
      {
        id: 'fanny_pack_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'COOL',
        text: '* (You unzip the neon SWAG BRO Dimensional Fanny Pack. Up to 10 extra items fit neatly inside.)',
      },
    ],
  },
  dlg_cassette_beacon: {
    id: 'dlg_cassette_beacon',
    title: 'Cassette Beacon',
    beats: [
      {
        id: 'beacon_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'RAD!',
        text: '* (The Cassette Beacon flickers with FRESH POOF coordinates across every visited zone.)',
        sfxOnEnter: 'SFX_POOF',
      },
    ],
  },
  dlg_save_snowdin: {
    id: 'dlg_save_snowdin',
    title: 'Rad-Point // Neon Snowdin',
    beats: [
      {
        id: 'save_snowdin_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'RAD!',
        text: '* (Neon snow sparkles beside the arcade plaza. HP maxed out! Determination saved.)',
        sfxOnEnter: 'SFX_SAVE_STAR',
      },
    ],
  },
  dlg_snowdin_papyrus: {
    id: 'dlg_snowdin_papyrus',
    title: 'COOL DUDE Papyrus',
    beats: [
      {
        id: 'pap_1',
        speaker: 'PAPYRUS',
        expression: 'proud_pose',
        shadeWord: 'COOL',
        text: "NYEH HEH HEH!! BEHOLD MY TIMELESS 'COOL DUDE' ENSEMBLE!!",
      },
      {
        id: 'pap_2',
        speaker: 'PAPYRUS',
        expression: 'proud_pose',
        shadeWord: 'COOL',
        text: 'OBVIOUSLY NO NEON WINDBREAKER CAN IMPROVE PEAK COOLNESS! YOU ARE OFFICIALLY THE SECOND COOLEST SKELETON IN SNOWDIN!!',
      },
      {
        id: 'pap_3',
        speaker: 'FRESH',
        expression: 'chill_yolo',
        shadeWord: 'COOL',
        text: 'Lore Purist respected, bro-ski! Classic COOL DUDE style stays untouched!',
      },
    ],
  },
  dlg_snowdin_ducktales: {
    id: 'dlg_snowdin_ducktales',
    title: 'DuckTales Cassette',
    beats: [
      {
        id: 'ducktales_1',
        speaker: 'FRESH',
        expression: 'chill_yolo',
        shadeWord: 'YOLO',
        text: 'Woo-oo! Rewound that yellow DuckTales tape cleanly with a No. 2 pencil! Certified 90s gold!',
      },
    ],
  },
  dlg_snowdin_alphys_crt: {
    id: 'dlg_snowdin_alphys_crt',
    title: 'Alphys Arcade CRT Relay',
    beats: [
      {
        id: 'snowdin_alphys_1',
        speaker: 'ALPHYS',
        expression: 'happy',
        shadeWord: 'COOL',
        text: 'K-kzzzt! Hey Fresh—my Carpet Alley scanner caught a cozy analog signal at 89.4 FM behind the Dead-End Cone! Swing east to my repair hut!',
      },
    ],
  },
  dlg_snowdin_grillby: {
    id: 'dlg_snowdin_grillby',
    title: "Neon Grillby's Surge Tap",
    beats: [
      {
        id: 'grillby_1',
        speaker: 'GRILLBY',
        expression: 'warm',
        shadeWord: 'YOLO',
        text: "...* (Neon Grillby's purple-cyan flame crackles happily as he slides a frosty Neon Fizz across the counter.)",
      },
      {
        id: 'grillby_2',
        speaker: 'FRESH',
        expression: 'censor_alert',
        shadeWord: 'NOPE',
        text: 'THIS HAS BEEN A TOTES RAD PUBLIC SERVICE ANNOUNCEMENT: SAY NOPE TO UNRAD CHOICES! Surge soda and fries only, homeslice!',
        sfxOnEnter: 'SFX_CENSOR_CHIRP',
      },
    ],
  },
  dlg_snowdin_captain_planet: {
    id: 'dlg_snowdin_captain_planet',
    title: 'Captain Planet VHS',
    beats: [
      {
        id: 'cap_planet_1',
        speaker: 'FRESH',
        expression: 'hype_rad',
        shadeWord: 'RAD!',
        text: 'THE POWER IS YOURS, BROSKI! Recycle your trash, keep your heart pure, and never litter Neon Snowdin!',
      },
    ],
  },
  dlg_snowdin_parappa: {
    id: 'dlg_snowdin_parappa',
    title: 'PaRappa Rhythm Skate Pad',
    beats: [
      {
        id: 'parappa_1',
        speaker: 'FRESH',
        expression: 'hype_rad',
        shadeWord: 'RAD!',
        text: 'Kick, punch, ollie—all in the mind! Skate across this pad with [K] and mash [Space] to nail the 3-beat combo!',
      },
    ],
  },
  dlg_snowdin_undyne: {
    id: 'dlg_snowdin_undyne',
    title: 'Sk8-Captain Undyne',
    beats: [
      {
        id: 'undyne_1',
        speaker: 'UNDYNE',
        expression: 'hype_rad',
        shadeWord: 'RAD!',
        text: "NGAAAH!! DON'T YOU DARE KICKFLIP WITHOUT EYE PROTECTION—OH WAIT YOU GOT SHADES ON, CARRY ON!!",
      },
    ],
  },
  dlg_snowdin_undyne_impressed: {
    id: 'dlg_snowdin_undyne_impressed',
    title: 'Sk8-Captain Undyne // Impressed',
    beats: [
      {
        id: 'undyne_imp_1',
        speaker: 'UNDYNE',
        expression: 'proud_pose',
        shadeWord: 'RAD!',
        text: 'FUUUHUHU!! SAW THAT PARAPPA COMBO FROM ACROSS THE PLAZA! MY SPEAR-BOARD BARELY KEEPS UP WITH THAT STYLE SCORE!!',
      },
    ],
  },
  dlg_snowdin_alley_sign: {
    id: 'dlg_snowdin_alley_sign',
    title: 'Snowdin East Signpost',
    beats: [
      {
        id: 'snowdin_sign_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'BRO',
        text: "* (Signpost: EAST -> 90s Cinema-Carpet Alley, Alphys's Furby Repair Hut, and Dead-End Cone Radio Post.)",
      },
    ],
  },
  dlg_snowdin_dead_channel_post: {
    id: 'dlg_snowdin_dead_channel_post',
    title: 'Snowdin Dead-End Cone Relay',
    beats: [
      {
        id: 'snowdin_cone_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'WAIT',
        text: '* (An orange traffic cone sits under a crackling repeater marked "DEAD CHANNEL // 89.4 FM RELAY". Tune your Boombox here or behind Carpet Alley!)',
        sfxOnEnter: 'SFX_TUNER_STATIC',
      },
    ],
  },
  dlg_moldsmal_post: {
    id: 'dlg_moldsmal_post',
    title: '90s Skater Moldsmal',
    beats: [
      {
        id: 'moldsmal_post_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'COOL',
        text: '* (The tiny lime-green skater Moldsmal wobbles contentedly on miniature plastic heelies.)',
      },
    ],
  },
  dlg_alley_cloudy_shades: {
    id: 'dlg_alley_cloudy_shades',
    title: 'Cloudy Neon Shades Case',
    beats: [
      {
        id: 'cloudy_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'RAD!',
        text: '* (Inside the frosted arcade case sit Cloudy Neon Shades [+5 DF, +0.50s INV]!)',
        sfxOnEnter: 'SFX_EQUIP',
      },
    ],
  },
  dlg_alley_alphys: {
    id: 'dlg_alley_alphys',
    title: 'Vaporwave Alphys',
    beats: [
      {
        id: 'alphys_1',
        speaker: 'ALPHYS',
        expression: 'happy',
        shadeWord: 'COOL',
        text: 'W-wait—my boombox analyzer picked up an impossible warm analog track at 89.4 FM behind the alley cone!',
      },
      {
        id: 'alphys_2',
        speaker: 'ALPHYS',
        expression: 'happy',
        shadeWord: 'RAD!',
        text: 'Also I fixed those glitching Furbies and loaded TAPE 04 // FURBY FUNK for you!',
      },
    ],
  },
  dlg_alley_sailor_moon: {
    id: 'dlg_alley_sailor_moon',
    title: 'Sailor Moon Dub VHS',
    beats: [
      {
        id: 'sailor_moon_1',
        speaker: 'ALPHYS',
        expression: 'happy',
        shadeWord: 'COOL',
        text: "Don't forget to rewind before returning the Sailor Moon VHS, Fresh—also check 89.4 FM behind the alley cone!",
      },
    ],
  },
  dlg_alley_neon_spray: {
    id: 'dlg_alley_neon_spray',
    title: 'Neon Spray Can Crate',
    beats: [
      {
        id: 'spray_1',
        speaker: 'FRESH',
        expression: 'hype_rad',
        shadeWord: 'RAD!',
        text: 'Aw yeah! Snagged a 2-bar Neon Spray Can! Time to paint static glitches back into full technicolor!',
        sfxOnEnter: 'SFX_EQUIP',
      },
    ],
  },
  dlg_alley_boombox_deck: {
    id: 'dlg_alley_boombox_deck',
    title: 'Boombox Deck',
    beats: [
      {
        id: 'boombox_deck_1',
        speaker: 'FRESH',
        expression: 'hype_rad',
        shadeWord: 'RAD!',
        text: '3-bar bass-charged Boombox Deck right at the end of the neon rail! Quad-style resonance, baby!',
        sfxOnEnter: 'SFX_EQUIP',
      },
    ],
  },
  dlg_alley_furby_post: {
    id: 'dlg_alley_furby_post',
    title: 'Calmed Furbies',
    beats: [
      {
        id: 'furby_post_1',
        speaker: 'FURBY',
        expression: 'happy',
        shadeWord: 'COOL',
        text: 'BOO-KOO... NO MORE KA-BOOM... *COZY PURR*',
      },
    ],
  },
  dlg_alley_blook_post: {
    id: 'dlg_alley_blook_post',
    title: 'DJ Napstablook',
    beats: [
      {
        id: 'blook_post_1',
        speaker: 'DJ_BLOOK',
        expression: 'happy',
        shadeWord: 'COOL',
        text: 'oh... thanks for vibing with my lo-fi breakbeats, fresh... feel free to chill on the cinema carpet anytime...',
      },
    ],
  },
  dlg_save_alley: {
    id: 'dlg_save_alley',
    title: 'Rad-Point // Carpet Alley',
    beats: [
      {
        id: 'save_alley_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'RAD!',
        text: '* (Neon triangle patterns swirl beneath the Rad-Point star. HP restored! Progress saved.)',
        sfxOnEnter: 'SFX_SAVE_STAR',
      },
    ],
  },
  dlg_alley_dumpster: {
    id: 'dlg_alley_dumpster',
    title: 'Arcade Dumpster',
    beats: [
      {
        id: 'dumpster_1',
        speaker: 'FRESH',
        expression: 'chill_yolo',
        shadeWord: 'WHAT',
        text: 'Check it—behind this dumpster is a busted concrete barrier with a cracked curb gap and a warm hum!',
      },
    ],
  },
  dlg_alley_concrete_poster: {
    id: 'dlg_alley_concrete_poster',
    title: 'Alley Concrete Poster',
    beats: [
      {
        id: 'poster_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'WAIT',
        text: '* (A hand-lettered poster taped beside the curb reads: "WET CONCRETE — NO SKATING!! (unless u got ur pads on, kiddo — 89.4 FM)")',
      },
    ],
  },
  dlg_alley_radio_post: {
    id: 'dlg_alley_radio_post',
    title: 'Dead-End Cone Radio Post',
    beats: [
      {
        id: 'radio_post_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'WAIT',
        text: '* ("DEAD CHANNEL // NO RAD SK8ING BEYOND THIS CONE." Warm twilight static drifts past the cracked curb gap. Tune your Boombox to 89.4 FM or kickflip over the curb!)',
        sfxOnEnter: 'SFX_TUNER_STATIC',
      },
    ],
  },
  dlg_antivoid_undernovela: {
    id: 'dlg_antivoid_undernovela',
    title: 'Undernovela CRTs',
    beats: [
      {
        id: 'undernovela_1',
        speaker: 'ERROR',
        expression: 'scowling_glitch',
        shadeWord: 'BRUH',
        text: "dO nOt ToUcH mY uNdErNoVeLa TaPeS—SiN-bOt'S dRaMaTiC bEtRaYaL iS sAcReD cInEmA!!",
      },
    ],
  },
  dlg_antivoid_puppets: {
    id: 'dlg_antivoid_puppets',
    title: 'Anti-Void Puppets & Red Glasses',
    beats: [
      {
        id: 'puppets_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'WAIT',
        text: "* (Neatly crocheted AU Sans dolls dangle beside Alphys's old round red glasses case. Error denies knitting any of them.)",
      },
    ],
  },
  dlg_antivoid_deleted_ch04: {
    id: 'dlg_antivoid_deleted_ch04',
    title: 'Protected Channel 04 Shard',
    beats: [
      {
        id: 'ch04_shard_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'WAIT',
        text: '* (A tiny indestructible signal shard reads: "ERR_DELETE_FAILED: CH.04 // 89.4 FM PROTECTED BY PORCHLIGHT".)',
      },
    ],
  },
  dlg_antivoid_cpau_postcard: {
    id: 'dlg_antivoid_cpau_postcard',
    title: 'CPAU Blueberry Postcard',
    beats: [
      {
        id: 'cpau_1',
        speaker: 'BLUEBERRY',
        expression: 'starry_hyped',
        shadeWord: 'WHAT',
        text: 'GREETINGS FELLOW FRIENCHMAN!! MWEH HEH HEH!! I SENT EXTRA GLITTER IN THE CHRISTMAS PARTY AU POSTCARD!!',
      },
    ],
  },
  dlg_antivoid_mommacq_photo: {
    id: 'dlg_antivoid_mommacq_photo',
    title: '1995 Mall Shades Receipt',
    beats: [
      {
        id: 'mommacq_1',
        speaker: 'ERROR',
        expression: 'panicked_backpedal',
        shadeWord: 'LOL',
        text: 'DO NOT LOOK AT THAT RECEIPT—I AM NOT YOUR BROTHER AND THAT MALL WAS AN ANOMALY!!',
      },
    ],
  },
  dlg_error_haphephobia_proximity: {
    id: 'dlg_error_haphephobia_proximity',
    title: 'Error!Sans Personal Space Alert',
    beats: [
      {
        id: 'error_haphe_1',
        speaker: 'ERROR',
        expression: 'blind_error_crash',
        shadeWord: 'OOPS',
        text: 'ERROR.EXE HAS STOPPED — gEt YoUr {{censor:fucking|funky}} hAnDs ThReE fEeT bAcK, pArAsItE!!',
        sfxOnEnter: 'SFX_ERROR_GLITCH',
      },
      {
        id: 'error_haphe_2',
        speaker: 'FRESH',
        expression: 'smug_troll',
        shadeWord: 'NOPE',
        text: 'Whoa-ho, easy there Glitch-bro! Three respectful feet of NOPE-TOUCH space coming right up!',
      },
    ],
  },
  dlg_error_post: {
    id: 'dlg_error_post',
    title: 'Error!Sans // Code Standoff',
    beats: [
      {
        id: 'error_post_1',
        speaker: 'ERROR',
        expression: 'squinting_red_glasses',
        shadeWord: 'BRUH',
        text: 'sTaY oUt Of My StRiNgS, aNoMaLy... i Am GoInG bAcK tO uNdErNoVeLa.',
      },
    ],
  },
  dlg_save_antivoid: {
    id: 'dlg_save_antivoid',
    title: 'Rad-Point // Anti-Void',
    beats: [
      {
        id: 'save_antivoid_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'RAD!',
        text: '* (A stubborn burst of 90s cyan warms the blank Anti-Void. HP maxed out! Saved.)',
        sfxOnEnter: 'SFX_SAVE_STAR',
      },
    ],
  },
  dlg_save_aftertale: {
    id: 'dlg_save_aftertale',
    title: 'Rad-Point // SAVE Screen',
    beats: [
      {
        id: 'save_aftertale_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'WAIT',
        text: '* (The original SAVE star burns steady against the dark. HP restored and saved.)',
        sfxOnEnter: 'SFX_SAVE_STAR',
      },
    ],
  },
  dlg_savescreen_geno: {
    id: 'dlg_savescreen_geno',
    title: 'Geno // Aftertale Echo',
    beats: [
      {
        id: 'geno_1',
        speaker: 'GENO',
        expression: 'weary_smile',
        shadeWord: 'WAIT',
        text: "you're running hot behind those shades again, aren't you, fresh?",
      },
      {
        id: 'geno_2',
        speaker: 'GENO',
        expression: 'soft_chuckle',
        shadeWord: 'REAL',
        text: "even between resets, there's one warm porch light i never had the heart to turn off. tune past the dead channel behind carpet alley if you ever need a break.",
      },
    ],
  },
  dlg_savescreen_red_scarf: {
    id: 'dlg_savescreen_red_scarf',
    title: 'Red Scarf Thread',
    beats: [
      {
        id: 'red_scarf_1',
        speaker: 'GENO',
        expression: 'serious_warn',
        shadeWord: 'WAIT',
        text: "...careful with that scarf. some memories aren't meant for airhorns.",
      },
    ],
  },
  dlg_save_doodle: {
    id: 'dlg_save_doodle',
    title: 'Rad-Point // Doodle Sphere',
    beats: [
      {
        id: 'save_doodle_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'RAD!',
        text: '* (Golden paper islands drift calmly around the Rad-Point star. HP restored and saved.)',
        sfxOnEnter: 'SFX_SAVE_STAR',
      },
    ],
  },
  dlg_doodle_ink: {
    id: 'dlg_doodle_ink',
    title: 'Ink!Sans',
    beats: [
      {
        id: 'ink_1',
        speaker: 'INK',
        expression: 'starry_hyped',
        shadeWord: 'BRO',
        text: 'Ooh, your 90s palette is SO loud, I love it! Hold on, lemme jot a note on my scarf!',
      },
      {
        id: 'ink_2',
        speaker: 'INK',
        expression: 'blank_white_eyes',
        shadeWord: 'WAIT',
        text: '...Oh. Did that hurt? Sorry, my yellow vial ran dry. Two soulless guys pretending to feel the whole spectrum... weird mirror, huh?',
      },
    ],
  },
  dlg_doodle_vials: {
    id: 'dlg_doodle_vials',
    title: 'Ink Paint Vials',
    beats: [
      {
        id: 'vials_1',
        speaker: 'INK',
        expression: 'vial_sipping',
        shadeWord: 'COOL',
        text: 'Careful! Yellow is happiness, red is anger, and the neon spray canister next to them is ALL yours if things get heavy!',
      },
    ],
  },
  dlg_doodle_pj: {
    id: 'dlg_doodle_pj',
    title: 'PaperJam (PJ)',
    beats: [
      {
        id: 'pj_1',
        speaker: 'PJ',
        expression: 'happy',
        shadeWord: 'THX',
        text: 'Look at this splatter-skateboard I painted, Mr. Fresh!',
      },
      {
        id: 'pj_2',
        speaker: 'FRESH',
        expression: 'hype_rad',
        shadeWord: 'COOL',
        text: "Keep makin' rad art, little ink-squirt! *knuckle-bump* Radical doodle vibes only, little bro!",
      },
    ],
  },
  dlg_doodle_pj_sketch: {
    id: 'dlg_doodle_pj_sketch',
    title: "PJ's Splatter-Board Sketch",
    beats: [
      {
        id: 'pj_sketch_1',
        speaker: 'PJ',
        expression: 'warm',
        shadeWord: 'THX',
        text: "Keep makin' rad art, little ink-squirt! You drew my skateboard wings extra flashy!",
      },
    ],
  },
  dlg_climax_post: {
    id: 'dlg_climax_post',
    title: 'Inner Mirror Resolved',
    beats: [
      {
        id: 'climax_post_1',
        speaker: 'FRESH',
        expression: 'shaken_wait',
        shadeWord: 'REAL',
        text: 'The Signal Horizon portal ahead is open whenever you are ready to step through, bro.',
      },
    ],
  },
  dlg_ending_portal_locked: {
    id: 'dlg_ending_portal_locked',
    title: 'Signal Horizon Portal',
    beats: [
      {
        id: 'portal_locked_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'WAIT',
        text: '* (The Signal Horizon shimmers softly, awaiting the Inner Mirror showdown nearby.)',
      },
    ],
  },
  dlg_porch_walk_guard: {
    id: 'dlg_porch_walk_guard',
    title: 'Porch Floorboards',
    beats: [
      {
        id: 'porch_guard_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'WAIT',
        text: "* (No kickflips on Dad's porch floorboards, bro.)",
      },
    ],
  },
  dlg_porch_chairs: {
    id: 'dlg_porch_chairs',
    title: 'Weathered Lawn Chairs',
    beats: [
      {
        id: 'porch_chairs_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'REAL',
        text: '* (Two weathered lawn chairs face the amber twilight. One seat still holds a warm thermos imprint.)',
      },
    ],
  },
  dlg_porch_chairs_visit4: {
    id: 'dlg_porch_chairs_visit4',
    title: 'Lawn Chairs & Fuzzy Slipper',
    beats: [
      {
        id: 'porch_chairs_v4_1',
        speaker: 'PEACH',
        expression: 'happy',
        shadeWord: 'LUVU',
        text: '* (Peach the Furby is curled fast asleep inside Pops’s left fuzzy slipper, purring softly.)',
        sfxOnEnter: 'SFX_FURBY_POP',
      },
    ],
  },
  dlg_porch_grill: {
    id: 'dlg_porch_grill',
    title: 'Hickory Charcoal Grill',
    beats: [
      {
        id: 'porch_grill_1',
        speaker: 'DAD',
        expression: 'grill_apron_care',
        shadeWord: 'THX',
        text: 'Hold on, kiddo—Surge soda and neon frosting do not count as a food group. Talk to me anytime for a fresh charcoal burger!',
      },
    ],
  },
  dlg_porch_workbench: {
    id: 'dlg_porch_workbench',
    title: 'Pegboard Workbench & AA Batteries',
    beats: [
      {
        id: 'porch_bench_1',
        speaker: 'DAD',
        expression: 'proud_squint',
        shadeWord: 'REAL',
        text: 'Got spare AA packs sorted by voltage, zip-lock Furby manuals, and my tiny brass screwdriver right here whenever your boombox sputters, bud.',
      },
    ],
  },
  dlg_porch_gear_crate: {
    id: 'dlg_porch_gear_crate',
    title: "FRESH'S GEAR Milk Crate",
    beats: [
      {
        id: 'porch_gear_1',
        speaker: 'DAD',
        expression: 'dad_pun_wink',
        shadeWord: 'RAD!',
        text: "Look, dimensional rifts don't have OSHA railings, champ. Your extra gear stays safe in this crate anytime!",
      },
    ],
  },
  dlg_porch_curb_ramp: {
    id: 'dlg_porch_curb_ramp',
    title: 'Backyard Concrete Curb Mini-Ramp',
    beats: [
      {
        id: 'porch_ramp_1',
        speaker: 'DAD',
        expression: 'warm_porch_smile',
        shadeWord: 'RAD!',
        text: "Built that little concrete ramp off the grass so you wouldn't scratch the porch cedar—THAT'S MY RADICAL BOY!!",
        sfxOnEnter: 'SFX_DAD_CHUCKLE',
      },
    ],
  },
  dlg_save_porch: {
    id: 'dlg_save_porch',
    title: 'Rad-Point // Channel 04 Porch',
    beats: [
      {
        id: 'save_porch_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'REAL',
        text: '* (The lantern amber wraps softly around the four-point star. HP restored and saved.)',
        sfxOnEnter: 'SFX_SAVE_STAR',
      },
    ],
  },
  dlg_bag_full: {
    id: 'dlg_bag_full',
    title: 'SWAG Bag Full',
    beats: [
      {
        id: 'bag_full_1',
        speaker: 'NARRATOR',
        expression: 'neutral',
        shadeWord: 'WAIT',
        text: '* (Your 8-slot SWAG BRO bag is full! Stash something inside a Dimensional Fanny Pack first.)',
      },
    ],
  },
};

export function getWorldDialogueScript(scriptId: string): DialogueScript | undefined {
  return Object.hasOwn(WORLD_DIALOGUE_SCRIPTS, scriptId)
    ? WORLD_DIALOGUE_SCRIPTS[scriptId]
    : undefined;
}
