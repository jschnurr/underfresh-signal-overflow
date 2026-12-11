import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IRenderer } from '../../../src/types/render.js';
import { getMetaResetGreeting } from '../../../src/lore/characters.js';
import {
  DialogueBoxView,
  DialogueController,
  EndingOverlayView,
  GameOverOverlayView,
} from '../../../src/ui/index.js';
import { ENDINGS } from '../../../src/lore/endings.js';
import { makeInputSnapshot } from '../combat/helpers.js';

describe('DialogueController, DialogueBoxView, RadCensor, GameOver & Meta-Reset', () => {
  let root: HTMLDivElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    root = document.createElement('div');
    document.body.append(root);
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('reveals text progressively, respects [X] skip and [Z] complete-before-advance, and emits voice blips', () => {
    const ctrl = new DialogueController();
    const onComplete = vi.fn();

    ctrl.start(
      {
        beats: [
          {
            id: 'b1',
            speaker: 'PAPYRUS',
            expression: 'proud_pose',
            shadeWord: 'COOL',
            text: '* NYEH HEH HEH! COOL DUDE ENERGY!!',
          },
          {
            id: 'b2',
            speaker: 'GENO',
            expression: 'weary_smile',
            shadeWord: 'WAIT',
            text: 'Careful Out There.',
          },
        ],
        roomId: 'ROOM_NEON_SNOWDIN',
        anchorScreenY: 360,
        onComplete,
      },
      'normal',
    );

    let state = ctrl.getUIState();
    expect(state.position).toBe('top');
    expect(state.visibleText).toBe('');
    expect(state.fullText).toBe('NYEH HEH HEH! COOL DUDE ENERGY!!');

    const blipSpeakers: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      const fx = ctrl.update(100, makeInputSnapshot(), 'normal');
      if (fx.blipSpeaker !== null) {
        blipSpeakers.push(fx.blipSpeaker);
      }
    }
    expect(blipSpeakers.length).toBeGreaterThan(0);
    expect(ctrl.getUIState().visibleText.length).toBeGreaterThan(4);
    expect(ctrl.getUIState().isComplete).toBe(false);

    // [Z] mid-line completes current line instead of skipping straight to beat 2
    ctrl.update(16, makeInputSnapshot({ justPressed: ['CONFIRM'] }), 'normal');
    state = ctrl.getUIState();
    expect(state.isComplete).toBe(true);
    expect(state.pageIndex).toBe(0);

    // Next [Z] advances to beat 2 (GENO lowercase)
    ctrl.update(16, makeInputSnapshot({ justPressed: ['CONFIRM'] }), 'normal');
    state = ctrl.getUIState();
    expect(state.pageIndex).toBe(1);
    expect(state.fullText).toBe('careful out there.');

    ctrl.update(16, makeInputSnapshot({ justPressed: ['CANCEL'] }), 'normal');
    expect(ctrl.getUIState().isComplete).toBe(true);
    const finalFx = ctrl.update(16, makeInputSnapshot({ justPressed: ['CONFIRM'] }), 'normal');
    expect(finalFx.completedScript).toBe(true);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(ctrl.isOpen()).toBe(false);
  });

  it('pre-censors beats atomically, triggers SFX_CENSOR_CHIRP after sfxOnEnter, and enforces Visit-3 uncensor scoping', () => {
    const ctrl = new DialogueController();

    const fxOutside = ctrl.start(
      {
        beats: [
          {
            id: 'err1',
            speaker: 'ERROR',
            expression: 'scowling_glitch',
            shadeWord: 'NOPE',
            text: '{{censor:fucking|funky}} parasite!!',
            sfxOnEnter: 'SFX_ERROR_GLITCH',
            censorMode: 'bypass_on_visit3',
          },
        ],
        roomId: 'ROOM_ANTI_VOID',
        porchVisit3Active: false,
      },
      'normal',
    );

    expect(fxOutside.sfxEvents).toEqual(['SFX_ERROR_GLITCH', 'SFX_CENSOR_CHIRP']);
    expect(fxOutside.censorFlashTicks).toBe(12);
    expect(fxOutside.ariaAnnouncement).toContain('funky');
    expect(fxOutside.ariaAnnouncement).toContain('[ULTIMATE PARTY GUEST]');
    expect(fxOutside.ariaAnnouncement).not.toContain('{{censor:');

    ctrl.start(
      {
        beats: [
          {
            id: 'porch_v3',
            speaker: 'FRESH',
            expression: 'shaken_wait',
            shadeWord: 'WAIT',
            text: '{{sincere:a hungry parasite afraid to disappear|[TOTES FINE]}}',
            censorMode: 'bypass_on_visit3',
          },
        ],
        roomId: 'ROOM_DAD_PORCH',
        porchVisit3Active: true,
      },
      'instant',
    );

    const v3State = ctrl.getUIState();
    expect(v3State.uncensoredOverride).toBe(true);
    expect(v3State.visibleText).toBe('a hungry parasite afraid to disappear');
  });

  it('sets speaker fontFamily directly on dialogue-box, draws 112x112 portrait, and renders .censor-glitch spans', () => {
    const boxView = new DialogueBoxView(document, {
      onTouchConfirm: vi.fn(),
      onTouchCancel: vi.fn(),
    });
    root.append(boxView.getElement());

    const drawPortraitSpy = vi.fn();
    const rendererStub: IRenderer = {
      renderFrame: vi.fn(),
      drawPortrait: drawPortraitSpy,
    };

    const portraitCanvas = root.querySelector('[data-testid="portrait-canvas"]');
    expect(portraitCanvas).toBeInstanceOf(HTMLCanvasElement);
    if (!(portraitCanvas instanceof HTMLCanvasElement)) {
      throw new Error('Expected portrait-canvas');
    }
    vi.spyOn(portraitCanvas, 'getContext').mockReturnValue({
      imageSmoothingEnabled: true,
    } as unknown as CanvasRenderingContext2D);

    const ctrl = new DialogueController();
    ctrl.start(
      {
        beats: [
          {
            id: 'err_font',
            speaker: 'ERROR',
            expression: 'scowling_glitch',
            shadeWord: '[STATIC]',
            text: '{{censor:shit|[unrad]}} code!',
          },
        ],
        roomId: 'ROOM_ANTI_VOID',
      },
      'instant',
    );

    boxView.sync(
      document,
      ctrl.getUIState(),
      ctrl.getCurrentSpans(),
      rendererStub,
      10,
      'WORLD',
      false,
    );

    const dialogueBox = root.querySelector('[data-testid="dialogue-box"]');
    expect(dialogueBox).toBeInstanceOf(HTMLElement);
    if (!(dialogueBox instanceof HTMLElement)) {
      throw new Error('Expected dialogue-box');
    }
    expect(dialogueBox.style.fontFamily.toLowerCase()).toContain('glitch');
    expect(dialogueBox.querySelector('.censor-glitch')?.textContent).toBe('[unrad]');
    expect(drawPortraitSpy).toHaveBeenCalledWith(
      expect.anything(),
      'ERROR',
      'scowling_glitch',
      '[STATIC]',
      10,
    );

    ctrl.start(
      {
        beats: [
          {
            id: 'fresh_font',
            speaker: 'FRESH',
            expression: 'chill_yolo',
            shadeWord: 'YOLO',
            text: 'Wiggity-yo!',
          },
        ],
        roomId: 'ROOM_FRESH_CRIB',
      },
      'instant',
    );
    boxView.sync(
      document,
      ctrl.getUIState(),
      ctrl.getCurrentSpans(),
      rendererStub,
      11,
      'WORLD',
      false,
    );
    expect(dialogueBox.style.fontFamily.toLowerCase()).toContain('comic');
  });

  it('renders GameOverOverlay, EndingOverlay, and meta-reset greetings accurately', () => {
    const onReload = vi.fn();
    const gameOver = new GameOverOverlayView(document, onReload);
    root.append(gameOver.getElement());
    gameOver.sync(true);

    expect(gameOver.getElement().textContent).toContain('STAY FRESH');
    const reloadBtn = root.querySelector('[data-testid="btn-gameover-reload"]');
    expect(reloadBtn).toBeInstanceOf(HTMLButtonElement);
    if (reloadBtn instanceof HTMLButtonElement) {
      reloadBtn.click();
    }
    expect(onReload).toHaveBeenCalledTimes(1);

    const onReturn = vi.fn();
    const endingView = new EndingOverlayView(document, onReturn);
    root.append(endingView.getElement());
    endingView.sync(true, ENDINGS.ENDING_STAR, false);
    expect(endingView.getElement().textContent).toContain('PORCHLIGHT FREQUENCY');
    const returnBtn = root.querySelector('[data-testid="btn-ending-return-title"]');
    expect(returnBtn).toBeInstanceOf(HTMLButtonElement);
    if (returnBtn instanceof HTMLButtonElement) {
      returnBtn.click();
    }
    expect(onReturn).toHaveBeenCalledTimes(1);

    const metaStar = getMetaResetGreeting({
      resetCount: 1,
      endingsSeen: ['ENDING_STAR'],
      dadRemembered: true,
    });
    expect(metaStar.speakerId).toBe('DAD');
    expect(metaStar.shadeWord).toBe('LUVU');
  });
});
