import type { PortraitExpression, ShadeWord, SpeakerId } from '../types/game.js';
import type { CensorSpan } from '../types/lore.js';
import type { IRenderer } from '../types/render.js';
import type { DialogueUIState } from '../types/ui.js';
import { getCharacterProfile } from '../lore/characters.js';
import { SPEAKER_DEFAULT_EXPR } from '../render/Portraits.js';

const SPEAKER_FONT_FAMILIES: Readonly<Record<SpeakerId, string>> = {
  NARRATOR: "'VT323', monospace",
  FRESH: "'Comic Neue', cursive, sans-serif",
  FRESH_LAUGHING: "'Comic Neue', cursive, sans-serif",
  TRUE_FRESH: "'Comic Neue', cursive, sans-serif",
  DAD: "'VT323', monospace",
  ERROR: "'Rubik Glitch', monospace",
  GENO: "'VT323', monospace",
  INK: "'VT323', monospace",
  FRESH_INK: "'Comic Neue', cursive, sans-serif",
  PAPYRUS: "'Bangers', Impact, sans-serif",
  UNDYNE: "'VT323', monospace",
  ALPHYS: "'VT323', monospace",
  GRILLBY: "'VT323', monospace",
  DJ_BLOOK: "'VT323', monospace",
  FURBY: "'VT323', monospace",
  PEACH: "'VT323', monospace",
  BLUEBERRY: "'VT323', monospace",
  PJ: "'VT323', monospace",
};

export interface DialogueBoxCallbacks {
  onTouchConfirm: () => void;
  onTouchCancel: () => void;
}

export class DialogueBoxView {
  private readonly wrapper: HTMLDivElement;
  private readonly box: HTMLDivElement;
  private readonly portraitCanvas: HTMLCanvasElement;
  private readonly textEl: HTMLParagraphElement;
  private readonly hintBadge: HTMLDivElement;
  private readonly touchRow: HTMLDivElement;

  private lastSignature = '';

  constructor(doc: Document, callbacks: DialogueBoxCallbacks) {
    this.wrapper = doc.createElement('div');
    this.wrapper.className = 'dialogue-wrapper pos-bottom';
    this.wrapper.hidden = true;

    this.box = doc.createElement('div');
    this.box.className = 'dialogue-box';
    this.box.dataset.testid = 'dialogue-box';
    this.box.setAttribute('role', 'region');
    this.box.setAttribute('aria-label', 'Dialogue');

    this.portraitCanvas = doc.createElement('canvas');
    this.portraitCanvas.className = 'portrait-canvas';
    this.portraitCanvas.dataset.testid = 'portrait-canvas';
    this.portraitCanvas.width = 112;
    this.portraitCanvas.height = 112;

    this.textEl = doc.createElement('p');
    this.textEl.className = 'dialogue-text';
    this.textEl.dataset.testid = 'dialogue-text';

    this.box.append(this.portraitCanvas, this.textEl);

    this.hintBadge = doc.createElement('div');
    this.hintBadge.className = 'dialogue-hint-badge';
    this.hintBadge.setAttribute('aria-hidden', 'true');

    this.touchRow = doc.createElement('div');
    this.touchRow.className = 'dialogue-touch-advance';

    const fillBtn = doc.createElement('button');
    fillBtn.type = 'button';
    fillBtn.className = 'fresh-btn';
    fillBtn.textContent = '[X] Skip Text';
    fillBtn.addEventListener('click', () => {
      callbacks.onTouchCancel();
    });

    const nextBtn = doc.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'fresh-btn fresh-btn--primary';
    nextBtn.textContent = '[Z] Next';
    nextBtn.addEventListener('click', () => {
      callbacks.onTouchConfirm();
    });

    this.touchRow.append(fillBtn, nextBtn);
    this.wrapper.append(this.box, this.hintBadge, this.touchRow);
  }

  public getElement(): HTMLElement {
    return this.wrapper;
  }

  public sync(
    doc: Document,
    state: DialogueUIState,
    spans: readonly CensorSpan[],
    renderer: IRenderer | null,
    tick: number,
    modeContext: 'WORLD' | 'BATTLE' | 'ENDING',
    _isTouchMode: boolean,
  ): void {
    if (!state.open || state.speaker === null) {
      this.wrapper.hidden = true;
      this.lastSignature = '';
      return;
    }

    this.wrapper.hidden = false;
    this.wrapper.className =
      modeContext === 'BATTLE'
        ? 'dialogue-wrapper pos-battle'
        : `dialogue-wrapper pos-${state.position}`;

    const speaker = state.speaker;
    const expr: PortraitExpression = state.expression ?? SPEAKER_DEFAULT_EXPR[speaker];
    const profile = getCharacterProfile(speaker);

    this.box.dataset.speaker = speaker;
    this.box.style.fontFamily = SPEAKER_FONT_FAMILIES[speaker];
    this.portraitCanvas.setAttribute('aria-label', `${profile.displayName} portrait (${expr})`);

    const hideControls = modeContext === 'BATTLE' || profile.textTransform === 'uppercase';
    this.hintBadge.hidden = hideControls;
    this.hintBadge.textContent = state.isComplete
      ? `[Z] CONTINUE (${state.pageIndex + 1}/${Math.max(1, state.totalPages)})`
      : '[X] SKIP  [Z] ADVANCE';

    this.touchRow.hidden = true;

    const textColorClass =
      profile.textColorMode === 'rainbow'
        ? 'dialogue-text dialogue-text--rainbow'
        : profile.textColorMode === 'red_glitch'
          ? 'dialogue-text dialogue-text--glitch'
          : profile.textColorMode === 'amber'
            ? 'dialogue-text dialogue-text--amber'
            : 'dialogue-text';
    this.textEl.className = textColorClass;

    const textSig = `${speaker}:${state.visibleText}:${spans.length}`;
    if (textSig !== this.lastSignature) {
      this.lastSignature = textSig;
      this.renderCensoredSegments(doc, state.visibleText, spans);
    }

    const pCtx = this.portraitCanvas.getContext('2d');
    if (pCtx !== null && renderer !== null) {
      pCtx.imageSmoothingEnabled = false;
      renderer.drawPortrait(pCtx, speaker, expr, state.shadeWord, tick);
    }
  }

  private renderCensoredSegments(
    doc: Document,
    visibleText: string,
    spans: readonly CensorSpan[],
  ): void {
    const glitchSpans = spans
      .filter((s) => s.kind !== 'override' && s.start < visibleText.length && s.end > s.start)
      .sort((a, b) => a.start - b.start);

    if (glitchSpans.length === 0) {
      this.textEl.textContent = visibleText;
      return;
    }

    const nodes: (Text | HTMLSpanElement)[] = [];
    let cursor = 0;

    for (const span of glitchSpans) {
      const start = Math.max(cursor, span.start);
      const end = Math.min(visibleText.length, span.end);
      if (start >= visibleText.length || end <= start) {
        continue;
      }
      if (start > cursor) {
        nodes.push(doc.createTextNode(visibleText.slice(cursor, start)));
      }
      const glitchEl = doc.createElement('span');
      glitchEl.className = 'censor-glitch';
      glitchEl.textContent = visibleText.slice(start, end);
      nodes.push(glitchEl);
      cursor = end;
    }

    if (cursor < visibleText.length) {
      nodes.push(doc.createTextNode(visibleText.slice(cursor)));
    }

    this.textEl.replaceChildren(...nodes);
  }
}

export function resolveSafeShadeDisplay(shade: ShadeWord): ShadeWord {
  return shade;
}
