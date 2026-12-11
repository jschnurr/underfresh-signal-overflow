import type {
  InputSnapshot,
  PortraitExpression,
  RoomId,
  SfxId,
  ShadeWord,
  SpeakerId,
  TextSpeed,
} from '../types/game.js';
import type { CensorSpan, DialogueBeat, RadCensorOptions, RadCensorResult } from '../types/lore.js';
import type { DialogueUIState } from '../types/ui.js';
import { getCharacterProfile } from '../lore/characters.js';
import { radCensor } from '../lore/radCensor.js';

export interface StartDialogueOptions {
  beats: readonly DialogueBeat[];
  roomId: RoomId;
  anchorScreenY?: number | undefined;
  porchVisit3Active?: boolean | undefined;
  battleUncensorOverride?: boolean | undefined;
  initialSetupPauseMs?: number | undefined;
  onBeatEnter?: ((beat: DialogueBeat, index: number, censor: RadCensorResult) => void) | undefined;
  onSetupPauseComplete?: (() => void) | undefined;
  onComplete?: (() => void) | undefined;
}

export interface DialogueTickEffects {
  sfxEvents: SfxId[];
  censorFlashTicks: number;
  blipSpeaker: SpeakerId | null;
  blipExpression: PortraitExpression | null;
  ariaAnnouncement: string | null;
  shadeUpdate: ShadeWord | null;
  completedScript: boolean;
}

function getCharsPerSecond(speed: TextSpeed): number {
  switch (speed) {
    case 'normal':
      return 30;
    case 'fast':
      return 120;
    case 'instant':
      return Number.POSITIVE_INFINITY;
  }
}

export function normalizeBeatTextForSpeaker(text: string, speaker: SpeakerId): string {
  const profile = getCharacterProfile(speaker);
  let out = text;
  if (profile.noLeadingAsterisk) {
    out = out.replace(/^\*\s*/, '');
  }
  if (profile.textTransform === 'uppercase') {
    out = out.toUpperCase();
  } else if (profile.textTransform === 'lowercase') {
    out = out.toLowerCase();
  }
  return out;
}

export class DialogueController {
  private open = false;
  private beats: readonly DialogueBeat[] = [];
  private beatIndex = 0;
  private roomId: RoomId = 'ROOM_FRESH_CRIB';
  private anchorScreenY = 120;
  private porchVisit3Active = false;
  private battleUncensorOverride = false;
  private setupPauseRemainingMs = 0;

  private fullText = '';
  private visibleChars = 0;
  private charAccumulator = 0;
  private blipCounter = 0;
  private spans: readonly CensorSpan[] = [];
  private censoredCount = 0;
  private uncensoredByTrust = false;

  private onBeatEnter?:
    ((beat: DialogueBeat, index: number, censor: RadCensorResult) => void) | undefined;
  private onSetupPauseComplete?: (() => void) | undefined;
  private onComplete?: (() => void) | undefined;

  public isOpen(): boolean {
    return this.open;
  }

  public isSetupPaused(): boolean {
    return this.open && this.setupPauseRemainingMs > 0;
  }

  public start(options: StartDialogueOptions, textSpeed: TextSpeed): DialogueTickEffects {
    this.beats = options.beats;
    this.beatIndex = 0;
    this.roomId = options.roomId;
    this.anchorScreenY = options.anchorScreenY ?? 120;
    this.porchVisit3Active = options.porchVisit3Active === true;
    this.battleUncensorOverride = options.battleUncensorOverride === true;
    this.setupPauseRemainingMs = Math.max(0, options.initialSetupPauseMs ?? 0);
    this.onBeatEnter = options.onBeatEnter;
    this.onSetupPauseComplete = options.onSetupPauseComplete;
    this.onComplete = options.onComplete;

    if (this.beats.length === 0) {
      this.open = false;
      this.fullText = '';
      this.visibleChars = 0;
      this.spans = [];
      this.censoredCount = 0;
      this.uncensoredByTrust = false;
      return {
        sfxEvents: [],
        censorFlashTicks: 0,
        blipSpeaker: null,
        blipExpression: null,
        ariaAnnouncement: null,
        shadeUpdate: null,
        completedScript: true,
      };
    }

    this.open = true;
    return this.enterBeat(0, textSpeed);
  }

  public close(): void {
    this.open = false;
    this.beats = [];
    this.beatIndex = 0;
    this.setupPauseRemainingMs = 0;
    this.fullText = '';
    this.visibleChars = 0;
    this.charAccumulator = 0;
    this.spans = [];
    this.censoredCount = 0;
    this.uncensoredByTrust = false;
    this.onBeatEnter = undefined;
    this.onSetupPauseComplete = undefined;
    this.onComplete = undefined;
  }

  public update(dtMs: number, input: InputSnapshot, textSpeed: TextSpeed): DialogueTickEffects {
    const effects: DialogueTickEffects = {
      sfxEvents: [],
      censorFlashTicks: 0,
      blipSpeaker: null,
      blipExpression: null,
      ariaAnnouncement: null,
      shadeUpdate: null,
      completedScript: false,
    };

    if (!this.open) {
      return effects;
    }

    const currentBeat = this.beats[this.beatIndex];
    if (currentBeat === undefined) {
      this.close();
      effects.completedScript = true;
      return effects;
    }

    const cancelPressed = input.consumeJustPressed('CANCEL');
    const confirmPressed = input.consumeJustPressed('CONFIRM');

    if (this.setupPauseRemainingMs > 0) {
      if (cancelPressed && this.visibleChars < this.fullText.length) {
        this.visibleChars = this.fullText.length;
      }
      this.setupPauseRemainingMs = Math.max(0, this.setupPauseRemainingMs - dtMs);
      if (this.setupPauseRemainingMs <= 0) {
        const setupDone = this.onSetupPauseComplete;
        this.onSetupPauseComplete = undefined;
        setupDone?.();
        if (this.beatIndex + 1 < this.beats.length) {
          const nextEffects = this.enterBeat(this.beatIndex + 1, textSpeed);
          return {
            ...nextEffects,
            sfxEvents: [...effects.sfxEvents, ...nextEffects.sfxEvents],
          };
        }
      }
      this.advanceTypewriter(dtMs, textSpeed, currentBeat, effects);
      return effects;
    }

    const isComplete = this.visibleChars >= this.fullText.length;

    if (!isComplete) {
      if (cancelPressed || confirmPressed) {
        this.visibleChars = this.fullText.length;
        return effects;
      }
      this.advanceTypewriter(dtMs, textSpeed, currentBeat, effects);
      return effects;
    }

    if (confirmPressed) {
      if (this.beatIndex + 1 < this.beats.length) {
        return this.enterBeat(this.beatIndex + 1, textSpeed);
      }
      const completeCb = this.onComplete;
      this.close();
      effects.completedScript = true;
      completeCb?.();
      return effects;
    }

    return effects;
  }

  public setRoomContext(roomId: RoomId, porchVisit3Active: boolean): void {
    this.roomId = roomId;
    this.porchVisit3Active = porchVisit3Active;
  }

  public getCurrentSpans(): readonly CensorSpan[] {
    return this.spans;
  }

  public getCurrentBeat(): DialogueBeat | null {
    if (!this.open) {
      return null;
    }
    return this.beats[this.beatIndex] ?? null;
  }

  public getUIState(): DialogueUIState {
    const beat = this.beats[this.beatIndex];
    if (!this.open || beat === undefined) {
      return {
        open: false,
        speaker: null,
        expression: null,
        shadeWord: 'YOLO',
        fullText: '',
        visibleText: '',
        isComplete: false,
        censoredCount: 0,
        uncensoredOverride: this.porchVisit3Active || this.battleUncensorOverride,
        pageIndex: 0,
        totalPages: 0,
        position: this.anchorScreenY > 280 ? 'top' : 'bottom',
      };
    }

    const safeLen = Math.max(0, Math.min(this.fullText.length, this.visibleChars));
    return {
      open: true,
      speaker: beat.speaker,
      expression: beat.expression,
      shadeWord: beat.shadeWord,
      fullText: this.fullText,
      visibleText: this.fullText.slice(0, safeLen),
      isComplete: safeLen >= this.fullText.length,
      censoredCount: this.censoredCount,
      uncensoredOverride:
        this.uncensoredByTrust || this.porchVisit3Active || this.battleUncensorOverride,
      pageIndex: this.beatIndex,
      totalPages: this.beats.length,
      position: this.anchorScreenY > 280 ? 'top' : 'bottom',
    };
  }

  private enterBeat(index: number, textSpeed: TextSpeed): DialogueTickEffects {
    this.beatIndex = index;
    const beat = this.beats[index];
    if (beat === undefined) {
      this.close();
      return {
        sfxEvents: [],
        censorFlashTicks: 0,
        blipSpeaker: null,
        blipExpression: null,
        ariaAnnouncement: null,
        shadeUpdate: null,
        completedScript: true,
      };
    }

    const uncensorAllowed =
      beat.censorMode === 'never' ||
      (beat.censorMode === 'bypass_on_visit3' &&
        (this.porchVisit3Active || this.battleUncensorOverride));

    const censorOpts: RadCensorOptions = {
      roomId: this.roomId,
      speakerId: beat.speaker,
      trustLevel: uncensorAllowed ? 3 : 0,
      uncensorOverride: uncensorAllowed,
      censorProfanity: beat.censorMode !== 'never',
      maskEmotions: beat.censorMode !== 'never',
      uncensorTokens: beat.censorMode === 'never',
    };

    const censorResult = radCensor(beat.text, censorOpts);
    const normalized = normalizeBeatTextForSpeaker(censorResult.text, beat.speaker);
    this.fullText = normalized;
    this.spans = censorResult.spans;
    this.censoredCount = censorResult.censoredCount;
    this.uncensoredByTrust =
      censorResult.uncensoredByTrust ||
      beat.censorMode === 'never' ||
      (this.porchVisit3Active && beat.censorMode === 'bypass_on_visit3');

    this.charAccumulator = 0;
    this.blipCounter = 0;
    this.visibleChars = textSpeed === 'instant' ? this.fullText.length : 0;

    if (
      beat.delayBeforeMs !== undefined &&
      beat.delayBeforeMs > 0 &&
      this.setupPauseRemainingMs <= 0
    ) {
      this.setupPauseRemainingMs = beat.delayBeforeMs;
    }

    const sfxEvents: SfxId[] = [];
    if (beat.sfxOnEnter !== undefined) {
      sfxEvents.push(beat.sfxOnEnter);
    }
    if (censorResult.censoredCount > 0) {
      for (const ev of censorResult.sfxEvents) {
        sfxEvents.push(ev);
      }
    }

    this.onBeatEnter?.(beat, index, censorResult);

    return {
      sfxEvents,
      censorFlashTicks: censorResult.censoredCount > 0 ? 12 : 0,
      blipSpeaker: null,
      blipExpression: null,
      ariaAnnouncement: normalized,
      shadeUpdate: beat.shadeWord,
      completedScript: false,
    };
  }

  private advanceTypewriter(
    dtMs: number,
    textSpeed: TextSpeed,
    beat: DialogueBeat,
    effects: DialogueTickEffects,
  ): void {
    if (this.visibleChars >= this.fullText.length) {
      return;
    }
    const rate = getCharsPerSecond(textSpeed);
    if (!Number.isFinite(rate)) {
      this.visibleChars = this.fullText.length;
      effects.blipSpeaker = beat.speaker;
      effects.blipExpression = beat.expression;
      return;
    }

    this.charAccumulator += (dtMs / 1000) * rate;
    const step = Math.floor(this.charAccumulator);
    if (step <= 0) {
      return;
    }
    this.charAccumulator -= step;
    const prev = this.visibleChars;
    this.visibleChars = Math.min(this.fullText.length, prev + step);

    let revealedVisibleChar = false;
    for (let i = prev; i < this.visibleChars; i += 1) {
      const ch = this.fullText[i];
      if (ch !== undefined && ch.trim().length > 0) {
        this.blipCounter += 1;
        if (this.blipCounter % 2 === 1) {
          revealedVisibleChar = true;
        }
      }
    }

    if (revealedVisibleChar) {
      effects.blipSpeaker = beat.speaker;
      effects.blipExpression = beat.expression;
    }
  }
}
