import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DadState, EndingId, JokeId, SaveData } from '../../../src/types/game.js';
import { createDefaultSaveData } from '../../../src/engine/SaveManager.js';
import { DAD_JOKES, evaluateDadVisit, selectNextDadJoke } from '../../../src/lore/dadJokes.js';
import { ENDINGS, evaluateEnding } from '../../../src/lore/endings.js';
import { MIXTAPES } from '../../../src/lore/items.js';
import {
  DadPorchOverlayView,
  DialogueController,
  EndingOverlayView,
} from '../../../src/ui/index.js';
import { makeInputSnapshot } from '../combat/helpers.js';

describe('DadPorchOverlayView, Dad Jokes Joke Arc, Setup Pause Guard & Endings', () => {
  let root: HTMLDivElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    root = document.createElement('div');
    document.body.append(root);
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders Pops Porch mixtape reaction, stats, and emits all 4 Dad menu actions', () => {
    const actions: string[] = [];
    const view = new DadPorchOverlayView(document, (action) => {
      actions.push(action);
    });
    root.append(view.getElement());

    const save: SaveData = {
      ...createDefaultSaveData(),
      activeTapeId: 'TAPE_05_PORCH_LIGHT',
      hp: 18,
      maxHp: 20,
      dadState: {
        discovered: true,
        visits: 2,
        jokesHeard: ['JOKE_01', 'JOKE_02'],
        affection: 2,
        hasPolaroid: false,
        hasHelmet: true,
        hasBadge: true,
      },
    };

    view.sync(false, save);
    expect(view.getElement().hidden).toBe(true);

    view.sync(true, save);
    expect(view.getElement().hidden).toBe(false);
    const expectedReaction = MIXTAPES.TAPE_05_PORCH_LIGHT.npcReactions.DAD ?? '';
    expect(view.getElement().textContent).toContain(expectedReaction);
    expect(view.getElement().textContent).toContain(
      'Visits: 2 | Dad Jokes Heard: 2/18 | HP: 18/20',
    );

    const ids = ['btn-dad-joke', 'btn-dad-chat', 'btn-dad-burger', 'btn-dad-leave'] as const;
    for (const id of ids) {
      const btn = root.querySelector(`[data-testid="${id}"]`);
      expect(btn).toBeInstanceOf(HTMLButtonElement);
      if (btn instanceof HTMLButtonElement) {
        btn.click();
      }
    }
    expect(actions).toEqual(['JOKE', 'CHAT', 'BURGER', 'LEAVE']);
  });

  it('enforces Dad Joke setup pause mash-guard against [Z] and [X] until pause elapses', () => {
    const ctrl = new DialogueController();
    const onPauseDone = vi.fn();

    ctrl.start(
      {
        beats: [
          {
            id: 'joke_setup',
            speaker: 'DAD',
            expression: 'warm_porch_smile',
            shadeWord: 'LUVU',
            text: DAD_JOKES[0]?.setup ?? 'Setup?',
          },
          {
            id: 'joke_punchline',
            speaker: 'DAD',
            expression: 'warm_porch_smile',
            shadeWord: 'LUVU',
            text: DAD_JOKES[0]?.punchline ?? 'Punchline!',
          },
        ],
        roomId: 'ROOM_DAD_PORCH',
        initialSetupPauseMs: 450,
        onSetupPauseComplete: onPauseDone,
      },
      'normal',
    );

    expect(ctrl.isSetupPaused()).toBe(true);

    // [Z] confirm mash during setup pause must NOT skip to beat 2 or invoke callback
    ctrl.update(200, makeInputSnapshot({ justPressed: ['CONFIRM'] }), 'normal');
    expect(ctrl.isSetupPaused()).toBe(true);
    expect(ctrl.getUIState().pageIndex).toBe(0);
    expect(onPauseDone).not.toHaveBeenCalled();

    // [X] cancel reveal during setup pause completes line text without skipping pause
    ctrl.update(200, makeInputSnapshot({ justPressed: ['CANCEL'] }), 'normal');
    expect(ctrl.isSetupPaused()).toBe(true);
    expect(ctrl.getUIState().isComplete).toBe(true);
    expect(ctrl.getUIState().pageIndex).toBe(0);
    expect(onPauseDone).not.toHaveBeenCalled();

    // Remaining >= 50ms releases the pause guard, fires callback once, and enters punchline beat
    ctrl.update(60, makeInputSnapshot(), 'normal');
    expect(ctrl.isSetupPaused()).toBe(false);
    expect(onPauseDone).toHaveBeenCalledTimes(1);
    expect(ctrl.getUIState().pageIndex).toBe(1);
  });

  it('cycles all 18 Dad jokes without repeats before returning banter and progresses Visits 1->4 cleanly', () => {
    const heard: JokeId[] = [];
    for (let i = 0; i < 18; i += 1) {
      const pick = selectNextDadJoke(heard, { visitTier: 4, rng: () => 0.123 });
      expect(pick.exhausted).toBe(false);
      expect(pick.joke).not.toBeNull();
      if (pick.joke !== null) {
        expect(heard).not.toContain(pick.joke.id);
        heard.push(pick.joke.id);
      }
      expect(pick.remainingCount).toBe(17 - i);
    }
    expect(new Set(heard).size).toBe(18);

    const exhaustedPick = selectNextDadJoke(heard, { visitTier: 4, rng: () => 0.5 });
    expect(exhaustedPick.exhausted).toBe(true);
    expect(exhaustedPick.joke).toBeNull();
    expect(exhaustedPick.banter).not.toBeNull();
    expect(exhaustedPick.remainingCount).toBe(0);

    const v1State: DadState = {
      discovered: true,
      visits: 0,
      jokesHeard: [],
      affection: 0,
      hasPolaroid: false,
      hasHelmet: false,
      hasBadge: false,
    };
    const v1 = evaluateDadVisit(v1State);
    expect(v1.nextVisitTier).toBe(1);
    expect(v1.stage.unlocksConsumables).toEqual(['ITEM_DAD_BURGER', 'ITEM_AA_PACK']);

    const v2State: DadState = {
      ...v1State,
      visits: 1,
      jokesHeard: ['JOKE_01'],
      affection: 1,
      hasBadge: true,
    };
    const v2 = evaluateDadVisit(v2State);
    expect(v2.nextVisitTier).toBe(2);
    expect(v2.stage.unlocksArmor).toBe('ARMOR_DAD_HELMET');

    const v2Deduped = evaluateDadVisit({ ...v2State, hasHelmet: true });
    expect(v2Deduped.nextVisitTier).toBe(2);
    expect(v2Deduped.stage.unlocksArmor).toBeUndefined();

    const v3State: DadState = {
      ...v2State,
      visits: 2,
      jokesHeard: ['JOKE_01', 'JOKE_02', 'JOKE_03'],
      affection: 2,
      hasHelmet: true,
    };
    const v3 = evaluateDadVisit(v3State);
    expect(v3.nextVisitTier).toBe(3);
    expect(v3.readyForVisit3Unmask).toBe(true);
    expect(v3.stage.unlocksKeyItems).toContain('KEY_DADS_POLAROID');

    const v4 = evaluateDadVisit({ ...v3State, visits: 3, hasPolaroid: true });
    expect(v4.nextVisitTier).toBe(4);
  });

  it('evaluates all 4 endings cleanly and renders EndingOverlayView card state', () => {
    const cleanDad: DadState = {
      discovered: false,
      visits: 0,
      jokesHeard: [],
      affection: 0,
      hasPolaroid: false,
      hasHelmet: false,
      hasBadge: false,
    };
    const polaroidDad: DadState = {
      discovered: true,
      visits: 3,
      jokesHeard: ['JOKE_01', 'JOKE_02', 'JOKE_03'],
      affection: 3,
      hasPolaroid: true,
      hasHelmet: true,
      hasBadge: true,
    };

    const endA = evaluateEnding({
      climaxOutcome: 'MERCY',
      bonkedCount: 0,
      maskCrack: 0,
      dadState: cleanDad,
    });
    expect(endA.id).toBe('ENDING_A');

    const endB = evaluateEnding({
      climaxOutcome: 'MERCY',
      bonkedCount: 1,
      maskCrack: 2,
      dadState: cleanDad,
    });
    expect(endB.id).toBe('ENDING_B');

    const endC = evaluateEnding({
      climaxOutcome: 'TRUE_FRESH_SURGE',
      bonkedCount: 5,
      maskCrack: 5,
      dadState: cleanDad,
    });
    expect(endC.id).toBe('ENDING_C');

    const endStar = evaluateEnding({
      climaxOutcome: 'PORCH_REMEMBERED',
      bonkedCount: 0,
      maskCrack: 0,
      dadState: polaroidDad,
      visit3Unmasked: true,
    });
    expect(endStar.id).toBe('ENDING_STAR');

    const onReturn = vi.fn();
    const overlay = new EndingOverlayView(document, onReturn);
    root.append(overlay.getElement());

    const endingOrder: readonly EndingId[] = ['ENDING_A', 'ENDING_B', 'ENDING_C', 'ENDING_STAR'];
    for (const id of endingOrder) {
      overlay.sync(true, ENDINGS[id], false);
      expect(overlay.getElement().textContent).toContain(ENDINGS[id].title);
      const returnBtn = root.querySelector('[data-testid="btn-ending-return-title"]');
      expect(returnBtn).toBeInstanceOf(HTMLButtonElement);
      if (returnBtn instanceof HTMLButtonElement) {
        expect(returnBtn.hidden).toBe(false);
      }
    }

    overlay.sync(true, ENDINGS.ENDING_A, true);
    const btnDuringEpilogue = root.querySelector('[data-testid="btn-ending-return-title"]');
    expect(btnDuringEpilogue).toBeInstanceOf(HTMLButtonElement);
    if (btnDuringEpilogue instanceof HTMLButtonElement) {
      expect(btnDuringEpilogue.hidden).toBe(true);
    }

    overlay.sync(true, ENDINGS.ENDING_STAR, false);
    const clickTarget = root.querySelector('[data-testid="btn-ending-return-title"]');
    if (clickTarget instanceof HTMLButtonElement) {
      clickTarget.click();
    }
    expect(onReturn).toHaveBeenCalledTimes(1);
  });
});
