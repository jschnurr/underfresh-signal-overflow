import type { PortraitExpression, ShadeWord, SpeakerId } from '../types/game.js';
import { normalizeShadeWord } from '../lore/shades.js';
import { PALETTE, drawPixelText, drawShadeLensWord } from './PixelSprites.js';

export const PORTRAIT_SIZE = 112;

export const SPEAKER_DEFAULT_EXPR: Readonly<Record<SpeakerId, PortraitExpression>> = {
  NARRATOR: 'neutral',
  FRESH: 'chill_yolo',
  FRESH_LAUGHING: 'genuine_laugh',
  TRUE_FRESH: 'true_fresh_crack',
  DAD: 'warm_porch_smile',
  ERROR: 'scowling_glitch',
  GENO: 'weary_smile',
  INK: 'starry_hyped',
  FRESH_INK: 'fresh_ink_booyah',
  PAPYRUS: 'proud_pose',
  UNDYNE: 'hype_rad',
  ALPHYS: 'happy',
  GRILLBY: 'neutral',
  DJ_BLOOK: 'neutral',
  FURBY: 'shocked',
  PEACH: 'happy',
  BLUEBERRY: 'starry_hyped',
  PJ: 'happy',
};

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  arm: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(cx - 2, cy - arm, 4, arm * 2);
  ctx.fillRect(cx - arm, cy - 2, arm * 2, 4);
  ctx.fillRect(cx - 5, cy - 5, 10, 10);
}

function drawFreshPortrait(
  ctx: CanvasRenderingContext2D,
  expr: string,
  shadeWord: ShadeWord,
  tick: number,
): void {
  const isTrueFresh = expr === 'true_fresh_crack';
  const isLaugh = expr === 'genuine_laugh';
  const isUnmasked = expr === 'unmasked_soft';
  const isCensor = expr === 'censor_alert';
  const isShaken = expr === 'shaken_wait';
  const isSmug = expr === 'smug_troll';
  const isHype = expr === 'hype_rad';

  const bounce = isLaugh && tick % 16 < 8 ? -2 : 0;

  ctx.fillStyle = isTrueFresh ? '#08020D' : isUnmasked ? '#1C120B' : PALETTE.black;
  ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);

  // Inner subtle portrait frame
  ctx.strokeStyle = isTrueFresh ? PALETTE.purple : isUnmasked ? PALETTE.porchAmber : PALETTE.cyan;
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, PORTRAIT_SIZE - 4, PORTRAIT_SIZE - 4);

  if (isTrueFresh) {
    // Purple-magenta parasitic flames venting from hood
    ctx.fillStyle = PALETTE.purple;
    ctx.fillRect(14, 16, 14, 48);
    ctx.fillRect(84, 16, 14, 48);
    ctx.fillStyle = '#FF1E56';
    ctx.fillRect(18, 26, 8, 34);
    ctx.fillRect(86, 26, 8, 34);
  }

  // Shoulders / 90s colorblock jacket
  ctx.fillStyle = isTrueFresh ? '#1A1423' : PALETTE.purple;
  ctx.fillRect(14, 78 + bounce, 84, 32);
  if (!isTrueFresh) {
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(14, 78 + bounce, 24, 32);
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillRect(74, 78 + bounce, 24, 32);
    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(46, 80 + bounce, 20, 12);
  }
  if (isUnmasked) {
    ctx.fillStyle = PALETTE.porchAmber;
    ctx.fillRect(14, 78, 84, 3);
  }

  // Backwards 90s cap
  ctx.fillStyle = isTrueFresh ? '#3B0764' : PALETTE.magenta;
  ctx.fillRect(24, (isUnmasked ? 12 : 14) + bounce, 64, 16);
  ctx.fillStyle = isTrueFresh ? PALETTE.purple : PALETTE.cyan;
  ctx.fillRect(74, (isUnmasked ? 20 : 22) + bounce, 22, 8);

  // Skull
  ctx.fillStyle = PALETTE.white;
  if (isUnmasked) {
    ctx.fillRect(24, 26, 64, 44);
    ctx.fillRect(30, 68, 52, 6);
  } else {
    ctx.fillRect(24, 28 + bounce, 64, 48);
    ctx.fillRect(30, 72 + bounce, 52, 8);
  }

  if (isTrueFresh) {
    // Hairline skull crack lines
    ctx.fillStyle = PALETTE.purple;
    ctx.fillRect(36, 30, 2, 10);
    ctx.fillRect(38, 38, 4, 2);
    ctx.fillRect(42, 40, 2, 6);
  }

  // Eyes & Shades
  if (isUnmasked) {
    // Dark hollow sockets with calm violet/amber starlight eye + shades resting cleanly on collar
    ctx.fillStyle = '#0D0714';
    ctx.fillRect(30, 36, 18, 15);
    ctx.fillRect(64, 36, 18, 15);
    ctx.fillStyle = '#C792EA';
    ctx.fillRect(36, 41, 6, 6);
    ctx.fillStyle = PALETTE.porchAmber;
    ctx.fillRect(38, 43, 2, 2);
  } else if (isTrueFresh) {
    // Cracked tilted visor exposing yellow-ringed red/magenta parasite star-eye
    ctx.fillStyle = '#0D0714';
    ctx.fillRect(28, 38, 22, 18);
    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(34, 42, 10, 10);
    ctx.fillStyle = '#FF1E56';
    ctx.fillRect(37, 45, 4, 4);
    drawShadeLensWord(ctx, shadeWord, 52, 42, 42, 18, tick, false);
  } else {
    drawShadeLensWord(ctx, shadeWord, 20, 40 + bounce, 72, 22, tick, false);
  }

  // Nose & Mouth per expression
  ctx.fillStyle = PALETTE.bgNight;
  ctx.fillRect(54, (isUnmasked ? 54 : 58) + bounce, 4, 5);

  if (isLaugh) {
    // Wide belly-laugh grin + sparkling cyan laugh-tears + rib-clutching hands on torso
    ctx.fillRect(38, 65 + bounce, 36, 10);
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(42, 66 + bounce, 6, 4);
    ctx.fillRect(64, 66 + bounce, 6, 4);
    // Crisp cyan laugh-tears at outer corners of shades (x ~ 16..22 & 90..96, y ~ 46..56)
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(16, 46 + bounce, 6, 6);
    ctx.fillRect(16, 52 + bounce, 4, 4);
    ctx.fillRect(90, 46 + bounce, 6, 6);
    ctx.fillRect(92, 52 + bounce, 4, 4);
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(17, 47 + bounce, 2, 2);
    ctx.fillRect(91, 47 + bounce, 2, 2);
    // Skeletal hands drawn inward clutching torso/ribs (x ~ 26..42 & 70..86, y ~ 82..102)
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(26, 84 + bounce, 12, 14);
    ctx.fillRect(36, 86 + bounce, 6, 12);
    ctx.fillRect(74, 84 + bounce, 12, 14);
    ctx.fillRect(70, 86 + bounce, 6, 12);
    ctx.fillStyle = PALETTE.bgNight;
    ctx.fillRect(34, 89 + bounce, 8, 2);
    ctx.fillRect(34, 94 + bounce, 8, 2);
    ctx.fillRect(70, 89 + bounce, 8, 2);
    ctx.fillRect(70, 94 + bounce, 8, 2);
  } else if (isTrueFresh) {
    // Jagged fanged grimace
    ctx.fillRect(36, 66, 40, 8);
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(40, 66, 4, 4);
    ctx.fillRect(52, 66, 4, 4);
    ctx.fillRect(64, 66, 4, 4);
  } else if (isUnmasked) {
    // Warm genuine smile cleanly above lowered shades resting at collar (y: 76..98)
    ctx.fillRect(44, 64, 24, 3);
    ctx.fillRect(41, 62, 3, 3);
    ctx.fillRect(68, 62, 3, 3);
    drawShadeLensWord(ctx, shadeWord, 22, 76, 68, 22, tick, false);
  } else if (isShaken) {
    ctx.fillRect(40, 67, 32, 4);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(82, 34, 4, 8);
  } else if (isCensor) {
    ctx.fillRect(42, 67, 28, 4);
    ctx.fillStyle = PALETTE.crimson;
    ctx.fillRect(86, 14, 16, 16);
    drawPixelText(ctx, '!', 94, 16, 2, PALETTE.white, 'center');
  } else if (isSmug) {
    ctx.fillRect(42, 67, 26, 3);
    ctx.fillRect(66, 64, 6, 4);
  } else {
    ctx.fillRect(40, 67 + bounce, 32, 4);
    if (isHype) {
      drawFourPointStar(ctx, 18, 22, 6, PALETTE.yellow);
    }
  }
}

function drawDadPortrait(ctx: CanvasRenderingContext2D, expr: string, tick: number): void {
  const isWink = expr === 'dad_pun_wink';
  const isSquint = expr === 'proud_squint';
  const isGrill = expr === 'grill_apron_care';
  const isEmbrace = expr === 'unmasked_embrace_gentle';

  ctx.fillStyle = '#1C120B';
  ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);

  // Warm porch lantern glow corners
  ctx.fillStyle = isEmbrace ? 'rgba(255, 179, 71, 0.28)' : 'rgba(255, 179, 71, 0.14)';
  ctx.fillRect(4, 4, PORTRAIT_SIZE - 8, PORTRAIT_SIZE - 8);
  ctx.strokeStyle = PALETTE.porchAmber;
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, PORTRAIT_SIZE - 4, PORTRAIT_SIZE - 4);

  // Chunky knit sage cardigan + plaid flannel collar + grease-speckled grill apron
  ctx.fillStyle = '#5A6E4C';
  ctx.fillRect(14, 78, 84, 32);
  ctx.fillStyle = '#B84A39';
  ctx.fillRect(30, 74, 52, 12);
  ctx.fillStyle = '#E09F3E';
  ctx.fillRect(36, 76, 8, 8);
  ctx.fillRect(68, 76, 8, 8);
  ctx.fillStyle = '#F4EDE2';
  ctx.fillRect(32, 84, 48, 26);
  ctx.fillStyle = '#C2A88A';
  ctx.fillRect(40, 94, 3, 3);
  ctx.fillRect(66, 100, 4, 3);

  // Warm ivory skull + laugh lines
  ctx.fillStyle = PALETTE.porchCream;
  ctx.fillRect(26, 22, 60, 52);
  ctx.fillRect(32, 70, 48, 8);
  ctx.fillStyle = '#D9C5A0';
  ctx.fillRect(28, 48, 4, 10);
  ctx.fillRect(80, 48, 4, 10);

  // Kind eyes
  ctx.fillStyle = PALETTE.porchBg;
  if (isWink) {
    ctx.fillRect(34, 44, 14, 4);
    ctx.fillRect(64, 38, 14, 12);
    ctx.fillStyle = PALETTE.porchAmber;
    ctx.fillRect(68, 42, 6, 6);
  } else if (isSquint) {
    ctx.fillRect(34, 42, 14, 6);
    ctx.fillRect(64, 42, 14, 6);
    ctx.fillStyle = PALETTE.porchAmber;
    ctx.fillRect(38, 44, 6, 3);
    ctx.fillRect(68, 44, 6, 3);
  } else {
    ctx.fillRect(34, 38, 14, 12);
    ctx.fillRect(64, 38, 14, 12);
    ctx.fillStyle = PALETTE.porchAmber;
    ctx.fillRect(38, 42, 6, 6);
    ctx.fillRect(68, 42, 6, 6);
  }

  // Half-moon gold/brass reading glasses perched low on bridge
  const glassY = isSquint ? 50 : 47;
  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(32, glassY, 18, 2);
  ctx.fillRect(62, glassY, 18, 2);
  ctx.fillRect(50, glassY, 12, 2);
  ctx.fillRect(34, glassY + 2, 14, 6);
  ctx.fillRect(64, glassY + 2, 14, 6);
  ctx.fillStyle = 'rgba(255, 248, 231, 0.35)';
  ctx.fillRect(36, glassY + 2, 10, 4);
  ctx.fillRect(66, glassY + 2, 10, 4);

  // Nose + gentle dad smile
  ctx.fillStyle = PALETTE.porchBg;
  ctx.fillRect(54, 56, 4, 4);
  ctx.fillRect(42, 65, 28, 3);
  ctx.fillRect(39, 62, 4, 4);
  ctx.fillRect(69, 62, 4, 4);

  if (isGrill) {
    const wisp = tick % 20 < 10 ? 0 : -2;
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(88, 66, 6, 28);
    ctx.fillStyle = PALETTE.porchAmber;
    ctx.fillRect(85, 62, 12, 6);
    ctx.fillStyle = 'rgba(255, 248, 231, 0.6)';
    ctx.fillRect(14, 86 + wisp, 4, 10);
    ctx.fillRect(20, 82 - wisp, 4, 10);
  }
}

function drawErrorPortrait(ctx: CanvasRenderingContext2D, expr: string, tick: number): void {
  const isCrash = expr === 'blind_error_crash';
  const isGlasses = expr === 'squinting_red_glasses';
  const isPanic = expr === 'panicked_backpedal';

  ctx.fillStyle = '#090B12';
  ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);

  // Hanging blue strings
  ctx.fillStyle = PALETTE.antiVoidBlue;
  ctx.fillRect(18, 0, 2, 32);
  ctx.fillRect(92, 0, 2, 32);

  // Coat
  ctx.fillStyle = '#111827';
  ctx.fillRect(16, 78, 80, 32);
  ctx.fillStyle = PALETTE.antiVoidBlue;
  ctx.fillRect(24, 78, 64, 12);
  ctx.fillStyle = PALETTE.crimson;
  ctx.fillRect(34, 88, 44, 22);

  // Black skull & blue tear stripes
  ctx.fillStyle = '#141418';
  ctx.fillRect(24, 24, 64, 52);
  ctx.fillStyle = PALETTE.antiVoidBlue;
  ctx.fillRect(36, 52, 6, 20);
  ctx.fillRect(70, 52, 6, 20);

  if (isCrash) {
    // Giant ERROR.EXE crash banner stamped right over eyes
    ctx.fillStyle = PALETTE.crimson;
    ctx.fillRect(12, 36, 88, 26);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(14, 38, 84, 4);
    drawPixelText(ctx, 'ERROR.EXE', 56, 46, 1, PALETTE.white, 'center');
  } else if (isGlasses) {
    // Round red prescription glasses over squinting eyes
    ctx.fillStyle = '#4D0F18';
    ctx.fillRect(28, 38, 22, 16);
    ctx.fillRect(62, 38, 22, 16);
    ctx.strokeStyle = '#FF2244';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 38, 22, 16);
    ctx.strokeRect(62, 38, 22, 16);
    ctx.fillStyle = '#FF2244';
    ctx.fillRect(50, 44, 12, 2);
    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(36, 44, 6, 4);
    ctx.fillRect(70, 44, 6, 4);
  } else {
    ctx.fillStyle = PALETTE.crimson;
    ctx.fillRect(32, 38, 16, 16);
    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(64, 38, 16, 16);
    ctx.fillStyle = PALETTE.antiVoidBlue;
    ctx.fillRect(68, 42, 8, 8);
    if (isPanic) {
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(88, 28, 6, 10);
    }
  }

  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(38, 64, 36, 6);
  if (tick % 6 < 2) {
    ctx.fillStyle = PALETTE.crimson;
    ctx.fillRect(10, 18, 24, 2);
  }
}

function drawGenoPortrait(ctx: CanvasRenderingContext2D, expr: string, tick: number): void {
  const isGlitchFlare = expr === 'glitch_flare';
  const isSerious = expr === 'serious_warn';
  const isChuckle = expr === 'soft_chuckle';

  ctx.fillStyle = PALETTE.black;
  ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);

  // White hoodie + red Papyrus scarf + crimson chest slash
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(16, 78, 80, 32);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(22, 72, 68, 16);
  // Diagonal chest slash
  for (let i = 0; i < 6; i += 1) {
    ctx.fillRect(40 + i * 4, 86 + i * 4, 12, 5);
  }

  // Pale skull
  ctx.fillStyle = PALETTE.antiVoidWhite;
  ctx.fillRect(24, 22, 64, 50);

  // White glitch patch hiding melting right socket (viewer's left)
  const shift = isGlitchFlare ? (tick % 6 < 3 ? 3 : 1) : 0;
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(24 + shift, 34, 26, 26);
  ctx.fillStyle = isGlitchFlare ? PALETTE.crimson : '#CBD5E1';
  ctx.fillRect(28 + shift, 40, 16, 6);
  ctx.fillStyle = isGlitchFlare ? PALETTE.cyan : '#CBD5E1';
  ctx.fillRect(30 - shift, 50, 18, 6);

  // Left eye socket
  ctx.fillStyle = PALETTE.black;
  ctx.fillRect(64, 38, 16, 14);
  if (isChuckle) {
    // Warm curved squinting eye arc for soft_chuckle
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(66, 44, 12, 3);
    ctx.fillRect(68, 42, 8, 2);
  } else {
    ctx.fillStyle = isGlitchFlare || isSerious ? '#DC2626' : PALETTE.white;
    ctx.fillRect(69, 43, 6, 6);
  }

  // Mouth
  ctx.fillStyle = PALETTE.black;
  if (isChuckle) {
    ctx.fillRect(42, 63, 28, 4);
    ctx.fillRect(39, 60, 4, 4);
    ctx.fillRect(69, 60, 4, 4);
  } else if (isSerious) {
    ctx.fillRect(44, 64, 24, 3);
  } else {
    ctx.fillRect(42, 63, 28, 4);
  }
}

function drawInkPortrait(
  ctx: CanvasRenderingContext2D,
  expr: string,
  shadeWord: ShadeWord,
  tick: number,
  isFreshInk: boolean,
): void {
  ctx.fillStyle = PALETTE.black;
  ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);

  if (isFreshInk && expr === 'parasite_silhouette') {
    ctx.fillStyle = PALETTE.purple;
    ctx.fillRect(8, 10, 14, 62);
    ctx.fillRect(90, 10, 14, 62);
  }

  // Brown reminder scarf + paint sash
  ctx.fillStyle = '#2B213A';
  ctx.fillRect(16, 80, 80, 30);
  ctx.fillStyle = '#7F5539';
  ctx.fillRect(22, 70, 68, 18);
  ctx.fillStyle = '#3E2723';
  ctx.fillRect(30, 76, 10, 2);
  ctx.fillRect(58, 80, 12, 2);

  // Skull
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(24, 24, 64, 48);

  if (isFreshInk) {
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillRect(24, 14, 64, 14);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(74, 20, 20, 8);
    drawShadeLensWord(ctx, shadeWord, 20, 38, 72, 22, tick, false);
    if (expr === 'booyah_spray' || expr === 'fresh_ink_booyah') {
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(88, 66, 14, 26);
      ctx.fillStyle = PALETTE.magenta;
      ctx.fillRect(90, 74, 10, 12);
    }
  } else {
    // Ink cheek smudge
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(72, 56, 8, 6);

    if (expr === 'blank_white_eyes') {
      // Pure blank white sockets (distinct from starry_hyped!)
      ctx.fillStyle = '#1E1B2E';
      ctx.fillRect(30, 38, 18, 16);
      ctx.fillRect(64, 38, 18, 16);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(32, 40, 14, 12);
      ctx.fillRect(66, 40, 14, 12);
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(42, 64, 28, 3);
    } else {
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(30, 38, 18, 16);
      ctx.fillRect(64, 38, 18, 16);
      ctx.fillStyle = PALETTE.yellow;
      ctx.fillRect(35, 42, 8, 8);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(69, 42, 8, 8);
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(40, 62, 32, 5);
      if (expr === 'vial_sipping') {
        ctx.fillStyle = PALETTE.magenta;
        ctx.fillRect(14, 68, 12, 24);
      } else if (expr === 'puking_ink') {
        ctx.fillStyle = '#111111';
        ctx.fillRect(44, 64, 24, 36);
      }
    }
  }
}

function drawPapyrusPortrait(ctx: CanvasRenderingContext2D, expr: string): void {
  ctx.fillStyle = PALETTE.black;
  ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);

  // Canon COOL DUDE battle body (white w/ gold shoulders & orange COOL badge, NO windbreaker!)
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(18, 76, 76, 34);
  ctx.fillStyle = PALETTE.yellow;
  ctx.fillRect(14, 76, 16, 12);
  ctx.fillRect(82, 76, 16, 12);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(26, 70, 60, 12);
  drawPixelText(ctx, 'COOL', 56, 88, 1, PALETTE.orange, 'center');

  if (expr === 'spaghetti_chef') {
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(32, 4, 48, 18);
  }

  // Tall classic Papyrus skull
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(32, 20, 48, 52);
  ctx.fillStyle = PALETTE.black;
  ctx.fillRect(38, 34, 12, 14);
  ctx.fillRect(62, 34, 12, 14);
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(42, 38, 4, 6);
  ctx.fillRect(66, 38, 4, 6);

  ctx.fillStyle = PALETTE.black;
  if (expr === 'shocked_jawdrop') {
    ctx.fillRect(44, 54, 24, 18);
  } else {
    ctx.fillRect(40, 56, 32, 6);
  }
}

function drawCastPortrait(
  ctx: CanvasRenderingContext2D,
  speaker: SpeakerId,
  expr: string,
  tick: number,
): void {
  ctx.fillStyle = PALETTE.black;
  ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);

  switch (speaker) {
    case 'UNDYNE': {
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(42, 6, 28, 20);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(26, 24, 60, 50);
      ctx.fillStyle = '#18181B';
      ctx.fillRect(16, 74, 80, 36);
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(32, 36, 16, 14);
      ctx.fillStyle = PALETTE.yellow;
      ctx.fillRect(66, 38, 12, 10);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(40, 60, 32, 6);
      break;
    }
    case 'ALPHYS': {
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(24, 26, 64, 48);
      ctx.fillStyle = PALETTE.pink;
      ctx.fillRect(16, 74, 80, 36);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(28, 40, 56, 14);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(36, 44, 12, 6);
      ctx.fillRect(64, 44, 12, 6);
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(44, 62, 24, expr === 'shocked' ? 8 : 4);
      break;
    }
    case 'GRILLBY': {
      ctx.fillStyle = PALETTE.purple;
      ctx.fillRect(28, 16, 56, 56);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(36, 22, 40, 42);
      ctx.fillStyle = '#1E1B4B';
      ctx.fillRect(18, 74, 76, 36);
      ctx.fillStyle = PALETTE.mint;
      ctx.fillRect(32, 42, 20, 12);
      ctx.fillRect(60, 42, 20, 12);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(52, 78, 8, 24);
      break;
    }
    case 'DJ_BLOOK': {
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(26, 22, 60, 72);
      ctx.fillStyle = PALETTE.magenta;
      ctx.fillRect(22, 16, 68, 10);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(14, 34, 14, 28);
      ctx.fillRect(84, 34, 14, 28);
      ctx.fillStyle = PALETTE.bgNight;
      ctx.fillRect(36, 44, 10, 12);
      ctx.fillRect(66, 44, 10, 12);
      ctx.fillRect(46, 64, 20, expr === 'happy' ? 6 : 3);
      break;
    }
    case 'PEACH':
    case 'FURBY': {
      const isSwarm = speaker === 'FURBY';
      ctx.fillStyle = isSwarm ? PALETTE.magenta : PALETTE.pink;
      ctx.fillRect(16, 12, 20, 26);
      ctx.fillRect(76, 12, 20, 26);
      ctx.fillStyle = isSwarm ? '#38BDF8' : '#FDBA74';
      ctx.fillRect(22, 28, 68, 68);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(30, 38, 52, 30);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(34, 42, 18, 18);
      ctx.fillRect(60, 42, 18, 18);
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(40, 48, 8, 8);
      ctx.fillRect(64, 48, 8, 8);
      ctx.fillStyle = PALETTE.yellow;
      ctx.fillRect(48, 62, 16, 10);
      break;
    }
    case 'BLUEBERRY': {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(22, 72, 68, 36);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(26, 22, 60, 50);
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(32, 36, 18, 16);
      ctx.fillRect(62, 36, 18, 16);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(36, 40, 10, 8);
      ctx.fillRect(66, 40, 10, 8);
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(42, 60, 28, 5);
      break;
    }
    case 'PJ': {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(18, 74, 76, 36);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(24, 82, 10, 8);
      ctx.fillStyle = PALETTE.magenta;
      ctx.fillRect(70, 86, 12, 8);
      ctx.fillStyle = '#111118';
      ctx.fillRect(26, 24, 60, 50);
      ctx.fillStyle = PALETTE.magenta;
      ctx.fillRect(34, 38, 14, 14);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(64, 38, 14, 14);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(42, 60, 28, 4);
      break;
    }
    default: {
      // NARRATOR or safe unknown fallback
      const pulse = tick % 24 < 12 ? 2 : 0;
      drawFourPointStar(ctx, 56, 48, 20 + pulse, PALETTE.yellow);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(34, 82, 44, 16);
      ctx.fillStyle = PALETTE.magenta;
      ctx.fillRect(40, 86, 32, 6);
      break;
    }
  }
}

export function drawPortrait(
  ctx: CanvasRenderingContext2D,
  speaker: SpeakerId,
  expr: PortraitExpression,
  shadeWord: ShadeWord,
  tick: number,
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  try {
    ctx.imageSmoothingEnabled = false;

    const shadeInput: unknown = shadeWord;
    const safeShade = normalizeShadeWord(typeof shadeInput === 'string' ? shadeInput : 'YOLO');
    const speakerInput: unknown = speaker;
    const safeSpeaker: SpeakerId =
      typeof speakerInput === 'string' && Object.hasOwn(SPEAKER_DEFAULT_EXPR, speakerInput)
        ? (speakerInput as SpeakerId)
        : 'NARRATOR';

    const exprInput: unknown = expr;
    let resolvedExpr =
      typeof exprInput === 'string' ? exprInput : SPEAKER_DEFAULT_EXPR[safeSpeaker];
    if (
      safeSpeaker === 'FRESH_LAUGHING' &&
      resolvedExpr !== 'true_fresh_crack' &&
      resolvedExpr !== 'unmasked_soft'
    ) {
      resolvedExpr = 'genuine_laugh';
    } else if (
      safeSpeaker === 'TRUE_FRESH' &&
      resolvedExpr !== 'genuine_laugh' &&
      resolvedExpr !== 'unmasked_soft'
    ) {
      resolvedExpr = 'true_fresh_crack';
    }

    if (
      safeSpeaker === 'FRESH' ||
      safeSpeaker === 'FRESH_LAUGHING' ||
      safeSpeaker === 'TRUE_FRESH'
    ) {
      drawFreshPortrait(ctx, resolvedExpr, safeShade, tick);
    } else if (safeSpeaker === 'DAD') {
      drawDadPortrait(ctx, resolvedExpr, tick);
    } else if (safeSpeaker === 'ERROR') {
      drawErrorPortrait(ctx, resolvedExpr, tick);
    } else if (safeSpeaker === 'GENO') {
      drawGenoPortrait(ctx, resolvedExpr, tick);
    } else if (safeSpeaker === 'INK' || safeSpeaker === 'FRESH_INK') {
      drawInkPortrait(ctx, resolvedExpr, safeShade, tick, safeSpeaker === 'FRESH_INK');
    } else if (safeSpeaker === 'PAPYRUS') {
      drawPapyrusPortrait(ctx, resolvedExpr);
    } else {
      drawCastPortrait(ctx, safeSpeaker, resolvedExpr, tick);
    }
  } finally {
    ctx.restore();
  }
}
