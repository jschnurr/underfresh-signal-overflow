import type { Direction, EnemyId, PlayerMoveState, ShadeWord } from '../types/game.js';
import type { WorldEntitySnapshot } from '../types/world.js';
import { getShadeDefinition, normalizeShadeWord } from '../lore/shades.js';

export const PALETTE = {
  bgNight: '#0B0714',
  bgBattle: '#000000',
  white: '#FFFFFF',
  black: '#000000',
  cyan: '#00F5D4',
  magenta: '#FF3CAC',
  yellow: '#FFE600',
  pureYellow: '#FFFF00',
  purple: '#8A2BE2',
  mint: '#72EFDD',
  orange: '#FF7F27',
  red: '#FF0000',
  crimson: '#FF3355',
  green: '#4DFF73',
  karma: '#B829FF',
  pink: '#FF69B4',
  porchBg: '#1F140D',
  porchAmber: '#FFB347',
  porchGlow: '#FFBE76',
  porchCream: '#FFF8E7',
  porchCedar: '#5A3921',
  porchSage: '#6AB04C',
  antiVoidWhite: '#F8FAFC',
  antiVoidBlue: '#2563EB',
  antiVoidSlate: '#CBD5E1',
  gold: '#E9C46A',
} as const;

export function px(v: number): number {
  return Number.isFinite(v) ? Math.round(v) : 0;
}

export function clampInt(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) {
    return min;
  }
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function asSafeString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

export function asSafeColor(val: unknown, fallback: string): string {
  return typeof val === 'string' && val.length > 0 ? val : fallback;
}

export function asSafeTick(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.round(val)) : 0;
}

// 5x7 crisp bitmap glyphs (each string row is 5 chars of '#' or '.')
const GLYPHS_5X7: Readonly<Record<string, readonly string[]>> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#...#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['#...#', '#...#', '#...#', '#####', '....#', '....#', '....#'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '####.', '#...#', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'],
  '[': ['.###.', '.#...', '.#...', '.#...', '.#...', '.#...', '.###.'],
  ']': ['.###.', '...#.', '...#.', '...#.', '...#.', '...#.', '.###.'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..#..'],
  ',': ['.....', '.....', '.....', '.....', '.....', '..#..', '.#...'],
  ':': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '#': ['.#.#.', '#####', '.#.#.', '.#.#.', '#####', '.#.#.', '.....'],
  '%': ['##..#', '##.#.', '..#..', '..#..', '.#.##', '#..##', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
  '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};

// 3x5 condensed bitmap font for dense shade words & compact HUD labels.
const GLYPHS_3X5: Readonly<Record<string, readonly string[]>> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['.###'.slice(0, 3), '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'],
  N: ['#.#', '###', '###', '###', '#.#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'],
  Q: ['.#.', '#.#', '#.#', '.##', '..#'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  W: ['#.#', '#.#', '###', '###', '#.#'],
  X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  Z: ['###', '..#', '.#.', '#..', '###'],
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.##', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '##.'],
  '!': ['.#.', '.#.', '.#.', '...', '.#.'],
  '[': ['##.', '#..', '#..', '#..', '##.'],
  ']': ['.##', '..#', '..#', '..#', '.##'],
  '-': ['...', '...', '###', '...', '...'],
  '.': ['...', '...', '...', '...', '.#.'],
  ' ': ['...', '...', '...', '...', '...'],
};

export function measurePixelText(text: string, scale = 1, compact = false): number {
  const safeText = asSafeString(text);
  if (safeText.length === 0) {
    return 0;
  }
  const rawScale: unknown = scale;
  const safeScale =
    typeof rawScale === 'number' && Number.isFinite(rawScale)
      ? Math.max(1, Math.round(rawScale))
      : 1;
  const glyphW = compact ? 3 : 5;
  const gap = 1;
  return (safeText.length * glyphW + (safeText.length - 1) * gap) * safeScale;
}

export function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  scale: number,
  color: string,
  align: 'left' | 'center' | 'right' = 'left',
  compact = false,
): void {
  const rawScale: unknown = scale;
  const s =
    typeof rawScale === 'number' && Number.isFinite(rawScale)
      ? Math.max(1, Math.round(rawScale))
      : 1;
  const upper = asSafeString(text).toUpperCase();
  const safeColor = asSafeColor(color, PALETTE.white);
  const totalW = measurePixelText(upper, s, compact);
  let cursorX = px(x);
  if (align === 'center') {
    cursorX = px(x - totalW / 2);
  } else if (align === 'right') {
    cursorX = px(x - totalW);
  }
  const baseY = px(y);
  const glyphs = compact ? GLYPHS_3X5 : GLYPHS_5X7;
  const fallbackGlyph = compact ? GLYPHS_3X5[' '] : GLYPHS_5X7[' '];
  const glyphW = compact ? 3 : 5;

  ctx.fillStyle = safeColor;
  for (let idx = 0; idx < upper.length; idx += 1) {
    const ch = upper.charAt(idx);
    const rows = (Object.hasOwn(glyphs, ch) ? glyphs[ch] : fallbackGlyph) ?? [];
    for (let r = 0; r < rows.length; r += 1) {
      const row = rows[r] ?? '';
      for (let c = 0; c < row.length; c += 1) {
        if (row.charAt(c) === '#') {
          ctx.fillRect(cursorX + c * s, baseY + r * s, s, s);
        }
      }
    }
    cursorX += (glyphW + 1) * s;
  }
}

export function drawShadeLensWord(
  ctx: CanvasRenderingContext2D,
  rawWord: string,
  x: number,
  y: number,
  w: number,
  h: number,
  tick: number,
  reducedMotion = false,
): void {
  const word: ShadeWord = normalizeShadeWord(asSafeString(rawWord, 'YOLO'));
  const def = getShadeDefinition(word);
  const safeTick = asSafeTick(tick);
  const sx = px(x);
  const sy = px(y);
  const sw = Math.max(24, px(w));
  const sh = Math.max(12, px(h));

  const bridgeW = Math.max(4, px(sw * 0.08));
  const lensW = Math.floor((sw - bridgeW - 6) / 2);
  const leftLensX = sx + 2;
  const rightLensX = leftLensX + lensW + bridgeW + 2;
  const lensY = sy + 2;
  const lensH = sh - 4;

  // Outer black shutter-shade rim & bridge.
  ctx.fillStyle = PALETTE.black;
  ctx.fillRect(sx, sy, sw, sh);

  let leftBg = def.primaryColor;
  let rightBg = def.secondaryColor;
  if (def.rainbowFlash === true && !reducedMotion) {
    const phase = Math.floor(safeTick / 6) % 3;
    if (phase === 1) {
      leftBg = PALETTE.cyan;
      rightBg = PALETTE.yellow;
    } else if (phase === 2) {
      leftBg = PALETTE.yellow;
      rightBg = PALETTE.magenta;
    }
  }

  ctx.fillStyle = leftBg;
  ctx.fillRect(leftLensX, lensY, lensW, lensH);
  ctx.fillStyle = rightBg;
  ctx.fillRect(rightLensX, lensY, lensW, lensH);

  // Subtle top highlight stripe for glossy 90s plastic look.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(leftLensX, lensY, lensW, 2);
  ctx.fillRect(rightLensX, lensY, lensW, 2);

  if (def.isGlitch && !reducedMotion) {
    const sliceOffset = (safeTick % 4) - 2;
    const barX = Math.max(rightLensX, rightLensX + sliceOffset);
    const barEnd = Math.min(rightLensX + lensW, rightLensX + sliceOffset + lensW);
    const barW = Math.max(1, barEnd - barX);
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillRect(leftLensX, lensY + 4 + (safeTick % 5), lensW, 2);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(barX, lensY + lensH - 6, barW, 2);
  }

  const textColor = word === '[OFF]' ? '#A799B7' : word === 'DED' ? PALETTE.bgNight : PALETTE.black;

  // Split text cleanly across left & right lenses so all 21 tokens fit strictly inside each lens.
  const splitPoint = Math.ceil(word.length / 2);
  const leftPart = word.slice(0, splitPoint);
  const rightPart = word.slice(splitPoint);

  const candidates: readonly { readonly scale: number; readonly useCompact: boolean }[] = [
    { scale: 2, useCompact: false },
    { scale: 2, useCompact: true },
    { scale: 1, useCompact: false },
    { scale: 1, useCompact: true },
  ];

  const fitsLens = (candScale: number, candCompact: boolean, padX: number): boolean => {
    const leftW = measurePixelText(leftPart, candScale, candCompact);
    const rightW = measurePixelText(rightPart, candScale, candCompact);
    const maxW = Math.max(leftW, rightW);
    const glyphHNeeded = (candCompact ? 5 : 7) * candScale + 1;
    return maxW + 1 <= lensW - padX && glyphHNeeded <= lensH;
  };

  let scale = 1;
  let useCompact = true;
  let matched = false;
  for (const padX of [2, 0]) {
    for (const candidate of candidates) {
      if (fitsLens(candidate.scale, candidate.useCompact, padX)) {
        scale = candidate.scale;
        useCompact = candidate.useCompact;
        matched = true;
        break;
      }
    }
    if (matched) {
      break;
    }
  }

  const glyphH = (useCompact ? 5 : 7) * scale;
  const availH = lensH - glyphH;
  const textY = availH >= 1 ? lensY + Math.floor((availH - 1) / 2) : lensY + Math.floor(availH / 2);

  // Draw black outline shadow + crisp foreground for high contrast over any lens color.
  const fgColor =
    word === '[OFF]' || word === '[STATIC]' || word === 'NOPE' ? PALETTE.white : textColor;
  const shadowColor = fgColor === PALETTE.white ? PALETTE.black : 'rgba(255,255,255,0.45)';

  const drawLensPart = (part: string, lensLeft: number): void => {
    if (part.length === 0) {
      return;
    }
    const partW = measurePixelText(part, scale, useCompact);
    const availW = lensW - partW;
    const textX =
      availW >= 1 ? lensLeft + Math.floor((availW - 1) / 2) : lensLeft + Math.floor(availW / 2);
    if (availW >= 1 && availH >= 1) {
      drawPixelText(ctx, part, textX + 1, textY + 1, scale, shadowColor, 'left', useCompact);
    }
    drawPixelText(ctx, part, textX, textY, scale, fgColor, 'left', useCompact);
  };

  drawLensPart(leftPart, leftLensX);
  drawLensPart(rightPart, rightLensX);
}

export function drawSoulHeart(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  color: string,
  sizePx = 16,
): void {
  const rawSize: unknown = sizePx;
  const safeSize = typeof rawSize === 'number' && Number.isFinite(rawSize) ? rawSize : 16;
  const s = Math.max(1, Math.round(safeSize / 8));
  const ox = px(centerX - 4 * s);
  const oy = px(centerY - 4 * s);
  const mask = [
    '.##..##.',
    '########',
    '########',
    '########',
    '.######.',
    '..####..',
    '...##...',
    '........',
  ] as const;

  ctx.fillStyle = asSafeColor(color, PALETTE.red);
  for (let r = 0; r < mask.length; r += 1) {
    const row = mask[r] ?? '';
    for (let c = 0; c < row.length; c += 1) {
      if (row.charAt(c) === '#') {
        ctx.fillRect(ox + c * s, oy + r * s, s, s);
      }
    }
  }
}

export function drawFreshOverworldSprite(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  opts: {
    z: number;
    facing: Direction;
    moveState: PlayerMoveState;
    isSkating: boolean;
    maskCrack: number;
    unmaskedOnPorch: boolean;
    invFlash: boolean;
    shadesWord: ShadeWord;
  },
  tick: number,
  reducedMotion: boolean,
): void {
  const cx = px(screenX);
  const groundY = px(screenY);
  const safeTick = asSafeTick(tick);
  const rawZ: unknown = opts.z;
  const safeZ = typeof rawZ === 'number' && Number.isFinite(rawZ) ? rawZ : 0;
  const jumpOffset = safeZ > 0 ? Math.round(safeZ) : 0;
  const walkBob =
    !reducedMotion && (opts.moveState === 'WALK_MOVE' || opts.moveState === 'SKATE_CRUISE')
      ? safeTick % 12 < 6
        ? -1
        : 0
      : 0;
  const bonkTilt =
    opts.moveState === 'WIPEOUT_BONK' ? (reducedMotion ? 2 : safeTick % 8 < 4 ? -2 : 2) : 0;
  const bodyX = cx + bonkTilt;
  const bodyY = groundY - jumpOffset + walkBob;

  ctx.save();
  // Ground shadow stays anchored on floor even mid-kickflip.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(cx - 10, groundY + 11, 20, 5);

  if (opts.invFlash) {
    if (!reducedMotion && safeTick % 6 < 3) {
      ctx.globalAlpha = 0.45;
    } else if (reducedMotion) {
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(bodyX - 13, bodyY - 21, 26, 36);
    }
  }

  // Skateboard / Heelies deck beneath feet when skating.
  if (opts.isSkating || opts.moveState === 'OLLIE_KICKFLIP' || opts.moveState === 'RAIL_GRIND') {
    const flipLift =
      opts.moveState === 'OLLIE_KICKFLIP' && !reducedMotion && safeTick % 6 < 3 ? 2 : 0;
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillRect(bodyX - 13, bodyY + 9 - flipLift, 26, 4);
    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(bodyX - 8, bodyY + 10 - flipLift, 16, 2);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(bodyX - 10, bodyY + 13 - flipLift, 4, 3);
    ctx.fillRect(bodyX + 6, bodyY + 13 - flipLift, 4, 3);
  }

  // Legs / sneakers
  ctx.fillStyle = '#1E1B3A';
  ctx.fillRect(bodyX - 7, bodyY + 4, 5, 7);
  ctx.fillRect(bodyX + 2, bodyY + 4, 5, 7);
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillRect(bodyX - 8, bodyY + 9, 6, 3);
  ctx.fillStyle = PALETTE.magenta;
  ctx.fillRect(bodyX + 2, bodyY + 9, 6, 3);

  // 90s colorblock windbreaker torso
  const rawCrack: unknown = opts.maskCrack;
  const safeCrack = typeof rawCrack === 'number' && Number.isFinite(rawCrack) ? rawCrack : 0;
  const darkJacket = safeCrack >= 3 && !opts.unmaskedOnPorch;
  ctx.fillStyle = darkJacket ? '#1A1423' : PALETTE.purple;
  ctx.fillRect(bodyX - 10, bodyY - 8, 20, 13);
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillRect(bodyX - 10, bodyY - 8, 6, 11);
  ctx.fillStyle = PALETTE.magenta;
  ctx.fillRect(bodyX + 4, bodyY - 8, 6, 11);
  // SWAG fanny pack
  ctx.fillStyle = PALETTE.crimson;
  ctx.fillRect(bodyX - 7, bodyY + 1, 14, 4);
  ctx.fillStyle = PALETTE.yellow;
  ctx.fillRect(bodyX - 2, bodyY + 2, 4, 2);

  // Skeleton head
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(bodyX - 9, bodyY - 21, 18, 13);

  // Backwards cap
  ctx.fillStyle = PALETTE.magenta;
  ctx.fillRect(bodyX - 9, bodyY - 24, 18, 5);
  ctx.fillStyle = PALETTE.cyan;
  const brimX = opts.facing === 'left' ? bodyX - 13 : bodyX + 6;
  ctx.fillRect(brimX, bodyY - 22, 7, 3);

  // Eyes / miniature dynamic shades
  if (opts.unmaskedOnPorch) {
    ctx.fillStyle = '#0D0714';
    ctx.fillRect(bodyX - 6, bodyY - 17, 4, 4);
    ctx.fillRect(bodyX + 2, bodyY - 17, 4, 4);
    ctx.fillStyle = '#C792EA';
    ctx.fillRect(bodyX - 5, bodyY - 16, 2, 2);
    // Shades pushed down on collar/bridge
    ctx.fillStyle = PALETTE.porchAmber;
    ctx.fillRect(bodyX - 7, bodyY - 12, 14, 3);
  } else {
    const shadeDef = getShadeDefinition(asSafeString(opts.shadesWord, 'YOLO'));
    const lensOffset = opts.facing === 'left' ? -2 : opts.facing === 'right' ? 2 : 0;
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(bodyX - 8 + lensOffset, bodyY - 18, 16, 6);
    ctx.fillStyle = shadeDef.primaryColor;
    ctx.fillRect(bodyX - 7 + lensOffset, bodyY - 17, 6, 4);
    ctx.fillStyle = shadeDef.secondaryColor;
    ctx.fillRect(bodyX + 1 + lensOffset, bodyY - 17, 6, 4);
  }

  // Smile
  ctx.fillStyle = PALETTE.bgNight;
  ctx.fillRect(bodyX - 4, bodyY - 10, 8, 2);

  if (opts.moveState === 'WIPEOUT_BONK') {
    drawPixelText(ctx, 'OOF!', bodyX, bodyY - 34, 1, PALETTE.orange, 'center', true);
  }

  ctx.restore();
}

export function drawNpcOverworldSprite(
  ctx: CanvasRenderingContext2D,
  entity: WorldEntitySnapshot,
  screenX: number,
  screenY: number,
  tick: number,
  reducedMotion: boolean,
): void {
  const cx = px(screenX);
  const cy = px(screenY);
  const safeTick = asSafeTick(tick);
  const key = asSafeString(entity.spriteKey).toUpperCase();

  ctx.save();
  if (entity.highlighted) {
    ctx.fillStyle = 'rgba(255, 230, 0, 0.25)';
    ctx.fillRect(cx - 16, cy - 22, 32, 36);
  }

  if (entity.kind === 'SAVE_STAR' || key.includes('SAVE_STAR')) {
    const pulse = !reducedMotion && safeTick % 24 < 12 ? 1 : 0;
    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(cx - 2, cy - 11 - pulse, 4, 22 + pulse * 2);
    ctx.fillRect(cx - 11 - pulse, cy - 2, 22 + pulse * 2, 4);
    ctx.fillRect(cx - 5, cy - 5, 10, 10);
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
    ctx.restore();
    return;
  }

  if (entity.kind === 'FURBY' || key.includes('PEACH') || key.includes('FURBY')) {
    const blink = !reducedMotion && safeTick % 40 < 4;
    ctx.fillStyle = '#FDBA74';
    ctx.fillRect(cx - 8, cy - 10, 16, 16);
    ctx.fillStyle = PALETTE.pink;
    ctx.fillRect(cx - 10, cy - 14, 4, 6);
    ctx.fillRect(cx + 6, cy - 14, 4, 6);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(cx - 6, cy - 6, 12, 8);
    ctx.fillStyle = blink ? PALETTE.bgNight : PALETTE.white;
    ctx.fillRect(cx - 5, cy - 5, 4, 4);
    ctx.fillRect(cx + 1, cy - 5, 4, 4);
    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(cx - 2, cy - 1, 4, 3);
    ctx.restore();
    return;
  }

  if (entity.kind === 'BOOMBOX' || key.includes('BOOMBOX')) {
    ctx.fillStyle = '#312E81';
    ctx.fillRect(cx - 13, cy - 9, 26, 16);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(cx - 11, cy - 6, 7, 7);
    ctx.fillRect(cx + 4, cy - 6, 7, 7);
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillRect(cx - 3, cy - 5, 6, 5);
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(cx - 8, cy - 13, 16, 3);
    ctx.restore();
    return;
  }

  if (entity.kind === 'FANNY_PACK' || key.includes('FANNY')) {
    ctx.fillStyle = PALETTE.crimson;
    ctx.fillRect(cx - 11, cy - 7, 22, 12);
    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(cx - 6, cy - 4, 12, 4);
    ctx.restore();
    return;
  }

  if (entity.kind === 'CASSETTE_BEACON' || key.includes('CASSETTE')) {
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillRect(cx - 11, cy - 8, 22, 14);
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(cx - 8, cy - 6, 16, 5);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(cx - 6, cy + 1, 4, 4);
    ctx.fillRect(cx + 2, cy + 1, 4, 4);
    ctx.restore();
    return;
  }

  if (key.includes('DAD') || key.includes('POPS')) {
    // Pops: warm cardigan, plaid flannel collar, half-moon glasses, apron.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(cx - 10, cy + 11, 20, 5);
    ctx.fillStyle = '#5A6E4C'; // knit cardigan
    ctx.fillRect(cx - 11, cy - 8, 22, 16);
    ctx.fillStyle = '#F4EDE2'; // grill apron
    ctx.fillRect(cx - 6, cy - 4, 12, 13);
    ctx.fillStyle = '#B84A39'; // plaid flannel collar
    ctx.fillRect(cx - 7, cy - 9, 14, 4);
    ctx.fillStyle = PALETTE.porchCream; // skull
    ctx.fillRect(cx - 8, cy - 21, 16, 12);
    ctx.fillStyle = PALETTE.porchAmber;
    ctx.fillRect(cx - 5, cy - 17, 3, 3);
    ctx.fillRect(cx + 2, cy - 17, 3, 3);
    // Half-moon brass glasses
    ctx.fillStyle = '#D4AF37';
    ctx.fillRect(cx - 6, cy - 15, 5, 2);
    ctx.fillRect(cx + 1, cy - 15, 5, 2);
    ctx.restore();
    return;
  }

  if (key.includes('PAPYRUS')) {
    // Canon-unchanged COOL DUDE Papyrus (white battle body + red scarf + COOL chest trim).
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(cx - 9, cy - 10, 18, 18);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(cx - 10, cy - 12, 20, 5);
    ctx.fillStyle = PALETTE.orange;
    ctx.fillRect(cx - 7, cy - 6, 14, 4);
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(cx - 7, cy - 25, 14, 13);
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(cx - 5, cy - 21, 3, 4);
    ctx.fillRect(cx + 2, cy - 21, 3, 4);
    ctx.restore();
    return;
  }

  if (key.includes('ERROR')) {
    const jitter = !reducedMotion && safeTick % 10 < 2 ? 2 : 0;
    ctx.fillStyle = '#141418';
    ctx.fillRect(cx - 10 + jitter, cy - 10, 20, 20);
    ctx.fillStyle = PALETTE.antiVoidBlue;
    ctx.fillRect(cx - 10, cy - 12, 20, 4);
    ctx.fillStyle = '#1E1E24';
    ctx.fillRect(cx - 8 + jitter, cy - 23, 16, 12);
    ctx.fillStyle = PALETTE.crimson;
    ctx.fillRect(cx - 5 + jitter, cy - 19, 3, 3);
    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(cx + 2 + jitter, cy - 19, 3, 3);
    ctx.restore();
    return;
  }

  if (key.includes('GENO')) {
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(cx - 10, cy - 10, 20, 19);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(cx - 9, cy - 11, 18, 4);
    ctx.fillRect(cx - 4, cy - 5, 8, 9);
    ctx.fillStyle = PALETTE.antiVoidWhite;
    ctx.fillRect(cx - 8, cy - 22, 16, 11);
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(cx - 7, cy - 19, 5, 5);
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(cx + 2, cy - 18, 3, 3);
    ctx.restore();
    return;
  }

  if (key.includes('INK')) {
    ctx.fillStyle = '#7F5539';
    ctx.fillRect(cx - 10, cy - 11, 20, 6);
    ctx.fillStyle = '#2B213A';
    ctx.fillRect(cx - 9, cy - 5, 18, 14);
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(cx - 8, cy - 22, 16, 11);
    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(cx - 5, cy - 18, 3, 3);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(cx + 2, cy - 18, 3, 3);
    ctx.restore();
    return;
  }

  if (key.includes('BLOOK')) {
    const floatY = !reducedMotion ? Math.round(Math.sin(safeTick * 0.1) * 2) : 0;
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(cx - 9, cy - 18 + floatY, 18, 22);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(cx - 11, cy - 14 + floatY, 3, 8);
    ctx.fillRect(cx + 8, cy - 14 + floatY, 3, 8);
    ctx.fillStyle = PALETTE.bgNight;
    ctx.fillRect(cx - 5, cy - 11 + floatY, 3, 4);
    ctx.fillRect(cx + 2, cy - 11 + floatY, 3, 4);
    ctx.restore();
    return;
  }

  // Generic crisp prop / NPC fallback (Alphys, Undyne, Grillby, PJ, collectibles, triggers).
  const bodyColor = key.includes('ALPHYS')
    ? PALETTE.yellow
    : key.includes('UNDYNE')
      ? '#38BDF8'
      : key.includes('GRILLBY')
        ? PALETTE.purple
        : key.includes('PJ')
          ? '#18181B'
          : PALETTE.mint;
  ctx.fillStyle = bodyColor;
  ctx.fillRect(cx - 9, cy - 14, 18, 20);
  ctx.fillStyle = PALETTE.magenta;
  ctx.fillRect(cx - 7, cy - 10, 14, 4);
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(cx - 4, cy - 4, 8, 4);
  ctx.restore();
}

export function drawEnemyBattleSprite(
  ctx: CanvasRenderingContext2D,
  enemyId: EnemyId,
  centerX: number,
  centerY: number,
  tick: number,
  mercyPct: number,
  hpPct: number,
  shakeX: number,
  shakeY: number,
  reducedMotion: boolean,
): void {
  const safeTick = asSafeTick(tick);
  const rawShakeX: unknown = shakeX;
  const rawShakeY: unknown = shakeY;
  const safeShakeX = typeof rawShakeX === 'number' && Number.isFinite(rawShakeX) ? rawShakeX : 0;
  const safeShakeY = typeof rawShakeY === 'number' && Number.isFinite(rawShakeY) ? rawShakeY : 0;
  const rawMercy: unknown = mercyPct;
  const safeMercy = typeof rawMercy === 'number' && Number.isFinite(rawMercy) ? rawMercy : 0;
  const rawHp: unknown = hpPct;
  const safeHp = typeof rawHp === 'number' && Number.isFinite(rawHp) ? rawHp : 1;

  const cx = px(centerX + (reducedMotion ? 0 : safeShakeX));
  const cy = px(centerY + (reducedMotion ? 0 : safeShakeY));
  const bob = !reducedMotion ? Math.round(Math.sin(safeTick * 0.09) * 3) : 0;

  ctx.save();
  switch (enemyId) {
    case 'ENEMY_SKATER_MOLDSMAL': {
      ctx.fillStyle = PALETTE.magenta;
      ctx.fillRect(cx - 32, cy + 28 + bob, 64, 8);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(cx - 24, cy + 36 + bob, 10, 8);
      ctx.fillRect(cx + 14, cy + 36 + bob, 10, 8);
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(cx - 28, cy - 16 + bob, 56, 44);
      ctx.fillRect(cx - 20, cy - 28 + bob, 40, 14);
      drawShadeLensWord(
        ctx,
        safeMercy >= 100 ? 'COOL' : 'RAD!',
        cx - 22,
        cy - 14 + bob,
        44,
        16,
        safeTick,
        reducedMotion,
      );
      break;
    }
    case 'ENEMY_HYPER_FURBY': {
      const ears = !reducedMotion && safeTick % 12 < 6 ? 3 : 0;
      ctx.fillStyle = PALETTE.pink;
      ctx.fillRect(cx - 36, cy - 48 - ears + bob, 16, 22);
      ctx.fillRect(cx + 20, cy - 48 - ears + bob, 16, 22);
      ctx.fillStyle = '#FDBA74';
      ctx.fillRect(cx - 34, cy - 28 + bob, 68, 66);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(cx - 24, cy - 18 + bob, 48, 28);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(cx - 20, cy - 14 + bob, 16, 16);
      ctx.fillRect(cx + 4, cy - 14 + bob, 16, 16);
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(cx - 14, cy - 8 + bob, 6, 6);
      ctx.fillRect(cx + 8, cy - 8 + bob, 6, 6);
      ctx.fillStyle = PALETTE.yellow;
      ctx.fillRect(cx - 8, cy + 12 + bob, 16, 12);
      break;
    }
    case 'ENEMY_DJ_BLOOK': {
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(cx - 28, cy - 34 + bob, 56, 66);
      ctx.fillRect(cx - 34, cy + 20 + bob, 68, 16);
      // Giant DJ headphones
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(cx - 36, cy - 20 + bob, 10, 26);
      ctx.fillRect(cx + 26, cy - 20 + bob, 10, 26);
      ctx.fillStyle = PALETTE.magenta;
      ctx.fillRect(cx - 30, cy - 40 + bob, 60, 8);
      // Eyes & turntable deck
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(cx - 14, cy - 12 + bob, 8, 10);
      ctx.fillRect(cx + 6, cy - 12 + bob, 8, 10);
      ctx.fillStyle = '#1E1B4B';
      ctx.fillRect(cx - 42, cy + 32, 84, 16);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(cx - 32, cy + 36, 18, 8);
      ctx.fillStyle = PALETTE.magenta;
      ctx.fillRect(cx + 14, cy + 36, 18, 8);
      break;
    }
    case 'ENEMY_ERROR_SANS': {
      const glitchShift = !reducedMotion && safeTick % 8 < 2 ? 3 : 0;
      // Overhead blue strings
      ctx.fillStyle = PALETTE.antiVoidBlue;
      ctx.fillRect(cx - 42, cy - 88, 2, 54);
      ctx.fillRect(cx + 38, cy - 88, 2, 54);
      // Coat
      ctx.fillStyle = '#111827';
      ctx.fillRect(cx - 36 + glitchShift, cy - 4 + bob, 72, 48);
      ctx.fillStyle = PALETTE.antiVoidBlue;
      ctx.fillRect(cx - 28 + glitchShift, cy - 4 + bob, 56, 12);
      ctx.fillStyle = PALETTE.crimson;
      ctx.fillRect(cx - 18 + glitchShift, cy + 8 + bob, 36, 30);
      // Black skull & tear stripes
      ctx.fillStyle = '#141418';
      ctx.fillRect(cx - 28 + glitchShift, cy - 52 + bob, 56, 46);
      ctx.fillStyle = PALETTE.antiVoidBlue;
      ctx.fillRect(cx - 18 + glitchShift, cy - 28 + bob, 6, 16);
      ctx.fillRect(cx + 12 + glitchShift, cy - 28 + bob, 6, 16);
      // Mismatched eyes
      ctx.fillStyle = PALETTE.crimson;
      ctx.fillRect(cx - 18 + glitchShift, cy - 40 + bob, 12, 12);
      ctx.fillStyle = PALETTE.yellow;
      ctx.fillRect(cx + 6 + glitchShift, cy - 40 + bob, 12, 12);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(cx - 16 + glitchShift, cy - 14 + bob, 32, 6);
      break;
    }
    case 'ENEMY_TRUE_FRESH': {
      // Towering purple-magenta 4-tentacle parasitic silhouette + cracked Fresh skull.
      const sway = !reducedMotion ? Math.round(Math.sin(safeTick * 0.12) * 4) : 0;
      ctx.fillStyle = PALETTE.purple;
      ctx.fillRect(cx - 64 + sway, cy - 38, 18, 72);
      ctx.fillRect(cx + 46 - sway, cy - 38, 18, 72);
      ctx.fillRect(cx - 46 - sway, cy - 66, 16, 62);
      ctx.fillRect(cx + 30 + sway, cy - 66, 16, 62);
      // Dark coat
      ctx.fillStyle = '#181024';
      ctx.fillRect(cx - 38, cy - 8 + bob, 76, 54);
      ctx.fillStyle = PALETTE.crimson;
      ctx.fillRect(cx - 10, cy + 2 + bob, 20, 32);
      // Cracked skull
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(cx - 28, cy - 56 + bob, 56, 46);
      ctx.fillStyle = PALETTE.purple;
      ctx.fillRect(cx - 16, cy - 52 + bob, 3, 14);
      // Parasite star-eye + cracked shades
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(cx - 22, cy - 42 + bob, 20, 14);
      ctx.fillStyle = PALETTE.yellow;
      ctx.fillRect(cx - 15, cy - 38 + bob, 6, 6);
      ctx.fillStyle = PALETTE.crimson;
      ctx.fillRect(cx - 13, cy - 36 + bob, 2, 2);
      const shadeWord: ShadeWord = safeHp < 0.5 ? '[STATIC]' : safeMercy >= 75 ? 'REAL' : 'WAIT';
      drawShadeLensWord(ctx, shadeWord, cx - 2, cy - 44 + bob, 42, 16, safeTick, reducedMotion);
      break;
    }
  }
  ctx.restore();
}
