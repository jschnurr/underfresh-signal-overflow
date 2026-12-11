import { describe, expect, it } from 'vitest';
import { AppStateMachine, BATTLE_TRANSITION_MS } from '../../../src/engine/AppStateMachine.js';
import { STEP } from '../../../src/engine/GameLoop.js';

describe('AppStateMachine', () => {
  it('starts in BOOT and routes through TITLE_SCREEN -> HOST_INTRO -> OVERWORLD', () => {
    const fsm = new AppStateMachine();
    expect(fsm.getMode()).toBe('BOOT');
    expect(fsm.isOverworldFrozen()).toBe(true);
    expect(fsm.isOverworldSimulationActive()).toBe(false);

    expect(fsm.transition('TITLE_SCREEN').ok).toBe(true);
    expect(fsm.transition('HOST_INTRO').ok).toBe(true);
    expect(fsm.transition('OVERWORLD').ok).toBe(true);
    expect(fsm.isOverworldSimulationActive()).toBe(true);
    expect(fsm.isOverworldFrozen()).toBe(false);
  });

  it('guards CONTINUE (TITLE_SCREEN -> OVERWORLD) behind saveExists === true', () => {
    const fsm = new AppStateMachine('TITLE_SCREEN');
    const denied = fsm.transition('OVERWORLD', { saveExists: false });
    expect(denied.ok).toBe(false);
    expect(denied.reason).toBe('NO_SAVE_EXISTS');
    expect(fsm.getMode()).toBe('TITLE_SCREEN');

    const deniedDefault = fsm.transition('OVERWORLD');
    expect(deniedDefault.ok).toBe(false);

    const allowed = fsm.transition('OVERWORLD', { saveExists: true });
    expect(allowed.ok).toBe(true);
    expect(fsm.getMode()).toBe('OVERWORLD');
  });

  it('freezes overworld simulation in modal, dialogue, hangout, and battle modes', () => {
    const fsm = new AppStateMachine('OVERWORLD');
    expect(fsm.isOverworldSimulationActive()).toBe(true);

    fsm.transition('DIALOGUE');
    expect(fsm.isOverworldSimulationActive()).toBe(false);
    expect(fsm.isOverworldFrozen()).toBe(true);
    fsm.transition('OVERWORLD');

    fsm.transition('CAMP_MENU');
    expect(fsm.isOverworldFrozen()).toBe(true);
    fsm.transition('OVERWORLD');

    fsm.transition('DAD_PORCH_HANGOUT');
    expect(fsm.isOverworldFrozen()).toBe(true);
    fsm.transition('OVERWORLD');
  });

  it('enforces 480ms battle transition phases before entering BATTLE', () => {
    const fsm = new AppStateMachine('OVERWORLD');
    expect(fsm.tick(STEP)).toEqual({
      autoTransitionedToBattle: false,
      flashPhase: 0,
      progress: 0,
    });

    const start = fsm.startBattleTransition('ENEMY_ERROR_SANS');
    expect(start.ok).toBe(true);
    expect(fsm.getPendingEnemyId()).toBe('ENEMY_ERROR_SANS');

    const earlyTick = fsm.tick(0.1);
    expect(earlyTick.autoTransitionedToBattle).toBe(false);
    expect(earlyTick.flashPhase).toBe(1);
    expect(fsm.transition('BATTLE').ok).toBe(false);

    const midTick = fsm.tick(0.1);
    expect(midTick.flashPhase).toBe(2);

    const lateTick = fsm.tick(0.2);
    expect(lateTick.autoTransitionedToBattle).toBe(false);
    expect(lateTick.flashPhase).toBe(3);
    expect(fsm.getBattleTransitionElapsedMs()).toBeCloseTo(400, 6);
    expect(fsm.transition('BATTLE').ok).toBe(false);

    const finalTick = fsm.tick(0.1);
    expect(finalTick.autoTransitionedToBattle).toBe(true);
    expect(finalTick.progress).toBe(1);
    expect(fsm.getMode()).toBe('BATTLE');
    expect(BATTLE_TRANSITION_MS).toBe(480);
  });

  it('supports 29 60Hz ticks completing BATTLE_TRANSITION automatically', () => {
    const fsm = new AppStateMachine('OVERWORLD');
    fsm.startBattleTransition('ENEMY_SKATER_MOLDSMAL');

    let transitioned = false;
    for (let i = 0; i < 29; i += 1) {
      const res = fsm.tick(STEP);
      if (res.autoTransitionedToBattle) {
        transitioned = true;
      }
    }
    expect(transitioned).toBe(true);
    expect(fsm.getMode()).toBe('BATTLE');
  });

  it('routes BATTLE outcomes to OVERWORLD, GAME_OVER, and ENDING_SEQUENCE cleanly', () => {
    const fsm = new AppStateMachine('BATTLE');
    expect(fsm.transition('OVERWORLD').ok).toBe(true);
    expect(fsm.getPendingEnemyId()).toBeNull();

    fsm.startBattleTransition('ENEMY_TRUE_FRESH');
    fsm.tick(0.5);
    expect(fsm.getMode()).toBe('BATTLE');

    expect(fsm.transition('GAME_OVER').ok).toBe(true);
    expect(fsm.transition('OVERWORLD', { saveExists: false }).ok).toBe(false);
    expect(fsm.transition('OVERWORLD', { saveExists: true }).ok).toBe(true);

    fsm.startBattleTransition('ENEMY_TRUE_FRESH');
    fsm.tick(0.5);
    expect(fsm.transition('ENDING_SEQUENCE').ok).toBe(true);
    expect(fsm.transition('TITLE_SCREEN').ok).toBe(true);
  });

  it('preserves returnMode stack across overlays and dialogue contexts', () => {
    const fsm = new AppStateMachine('TITLE_SCREEN');
    expect(fsm.closeOverlay().ok).toBe(false);

    fsm.transition('SETTINGS_OVERLAY');
    expect(fsm.getReturnMode()).toBe('TITLE_SCREEN');
    expect(fsm.transition('OVERWORLD').ok).toBe(false);
    expect(fsm.closeOverlay().to).toBe('TITLE_SCREEN');

    fsm.transition('OVERWORLD', { saveExists: true });
    fsm.transition('CAMP_MENU');
    fsm.transition('LORE_AND_MIXTAPE_ARCHIVE');
    expect(fsm.getReturnMode()).toBe('CAMP_MENU');
    expect(fsm.closeOverlay().to).toBe('CAMP_MENU');
    fsm.transition('OVERWORLD');

    fsm.transition('DAD_PORCH_HANGOUT');
    fsm.transition('DIALOGUE');
    expect(fsm.transition('OVERWORLD').ok).toBe(false);
    expect(fsm.transition('DAD_PORCH_HANGOUT').ok).toBe(true);
  });

  it('rejects invalid transitions and same-mode jumps without mutating mode', () => {
    const fsm = new AppStateMachine('BOOT');
    expect(fsm.transition('BOOT').ok).toBe(false);
    expect(fsm.transition('BATTLE').ok).toBe(false);
    expect(fsm.getMode()).toBe('BOOT');

    fsm.transition('TITLE_SCREEN');
    fsm.transition('HOST_INTRO');
    fsm.transition('OVERWORLD');
    fsm.transition('DIALOGUE');
    expect(fsm.transition('HOST_INTRO').ok).toBe(false);
    expect(fsm.getMode()).toBe('DIALOGUE');
  });
});
