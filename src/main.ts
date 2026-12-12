import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-400.css';
import '@fontsource/bangers/latin-400.css';
import '@fontsource/rubik-glitch/latin-400.css';
import '@fontsource/comic-neue/latin-400.css';
import '@fontsource/comic-neue/latin-700.css';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/shell.css';
import './styles/effects.css';
import './styles/ui.css';

import { WebAudioEngine } from './audio/WebAudioEngine.js';
import { BattleEngine, type SubmenuOptionView } from './combat/BattleEngine.js';
import { addItemToInventory, dropInventoryItem, useCombatItem } from './combat/inventory.js';
import {
  AppStateMachine,
  GameLoop,
  InputManager,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_BOX_SLOTS,
  MAX_INVENTORY_SLOTS,
  SaveManager,
  SeededRNG,
  TAPE_IDS,
  TelemetryBridge,
  createDefaultSaveData,
  isKeyItemId,
} from './engine/index.js';
import { getMetaResetGreeting } from './lore/characters.js';
import { DAD_VISIT_STAGES, evaluateDadVisit, selectNextDadJoke } from './lore/dadJokes.js';
import { ENDINGS } from './lore/endings.js';
import { MIXTAPES, getAnyItemById } from './lore/items.js';
import { radCensor } from './lore/radCensor.js';
import { resolveShadeWord } from './lore/shades.js';
import { Canvas2DRenderer } from './render/Canvas2DRenderer.js';
import type {
  AppMode,
  EnemyId,
  FreshDebugBridge,
  FreshStateSnapshot,
  ItemId,
  PortraitExpression,
  RoomId,
  SaveData,
  SettingsData,
  SfxId,
  ShadeWord,
  SpeakerId,
  TapeId,
} from './types/game.js';
import type { CensorSpan, DialogueBeat, EndingDefinition } from './types/lore.js';
import type { ParticleSnapshot, RenderViewState } from './types/render.js';
import type { DadMenuAction, DialogueUIState, MixtapeToast } from './types/ui.js';
import { OverworldEngine } from './world/OverworldEngine.js';
import { getWorldDialogueScript } from './world/dialogues.js';
import { clampFmFrequency } from './world/interactables.js';
import { DialogueController, type DialogueTickEffects, UIShell } from './ui/index.js';

export interface BootHandle {
  fsm: AppStateMachine;
  loop: GameLoop;
  input: InputManager;
  rng: SeededRNG;
  saveManager: SaveManager;
  telemetry: TelemetryBridge;
  destroy: () => void;
}

function resolveThemeForState(
  appMode: AppMode,
  roomId: RoomId,
  enemyId: EnemyId | null,
  endingId: string | null,
): 'underfresh' | 'porch' | 'antivoid' | 'true-fresh' {
  if (
    ((appMode === 'BATTLE' || appMode === 'BATTLE_TRANSITION') && enemyId === 'ENEMY_TRUE_FRESH') ||
    (appMode === 'ENDING_SEQUENCE' && endingId === 'ENDING_C')
  ) {
    return 'true-fresh';
  }
  if (
    roomId === 'ROOM_DAD_PORCH' ||
    (appMode === 'ENDING_SEQUENCE' && endingId === 'ENDING_STAR')
  ) {
    return 'porch';
  }
  if (roomId === 'ROOM_ANTI_VOID') {
    return 'antivoid';
  }
  return 'underfresh';
}

export function renderTitlePlaceholder(ctx: CanvasRenderingContext2D): void {
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#0b0714';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const confettiColors = ['#00f5d4', '#ff3cac', '#ffe600', '#8a2be2'];
  for (let i = 0; i < 24; i += 1) {
    const color = confettiColors[i % confettiColors.length] ?? '#00f5d4';
    const tx = 44 + ((i * 97) % (LOGICAL_WIDTH - 88));
    const ty = 36 + ((i * 67) % (LOGICAL_HEIGHT - 72));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + 12, ty + 6);
    ctx.lineTo(tx + 4, ty + 16);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#00f5d4';
  ctx.lineWidth = 3;
  for (let s = 0; s < 6; s += 1) {
    const sx = 60 + s * 100;
    const sy = s % 2 === 0 ? 78 : 392;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 16, sy - 8);
    ctx.lineTo(sx + 32, sy + 6);
    ctx.stroke();
  }

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, LOGICAL_WIDTH - 36, LOGICAL_HEIGHT - 36);

  ctx.fillStyle = '#8a2be2';
  ctx.fillRect(256, 212, 128, 92);
  ctx.fillStyle = '#00f5d4';
  ctx.fillRect(264, 220, 40, 84);
  ctx.fillStyle = '#ff3cac';
  ctx.fillRect(336, 220, 40, 84);

  ctx.fillStyle = '#ff3cac';
  ctx.fillRect(272, 114, 96, 26);
  ctx.fillStyle = '#00f5d4';
  ctx.fillRect(352, 124, 34, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(276, 136, 88, 74);

  ctx.fillStyle = '#ffe600';
  ctx.fillRect(272, 154, 44, 22);
  ctx.fillStyle = '#00f5d4';
  ctx.fillRect(324, 154, 44, 22);
  ctx.fillStyle = '#000000';
  ctx.fillRect(316, 160, 8, 8);
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('YO', 294, 170);
  ctx.fillText('LO', 346, 170);

  ctx.fillStyle = '#0b0714';
  ctx.fillRect(292, 190, 56, 8);

  ctx.fillStyle = '#00f5d4';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('UNDERFRESH // SIGNAL OVERFLOW', LOGICAL_WIDTH / 2, 72);

  ctx.fillStyle = '#ff3cac';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('90s RADICAL SKATE RPG', LOGICAL_WIDTH / 2, 98);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('READY FOR RAD VIBES — PRESS ENTER OR CLICK', LOGICAL_WIDTH / 2, 354);
}

export function bootApp(doc: Document = document): BootHandle | null {
  const canvasEl = doc.getElementById('game-canvas');
  if (typeof HTMLCanvasElement === 'undefined' || !(canvasEl instanceof HTMLCanvasElement)) {
    return null;
  }

  const appShell = doc.getElementById('app-shell');
  const topBarEl = doc.getElementById('top-bar');
  const uiOverlay = doc.getElementById('ui-overlay');
  const touchContainer = doc.getElementById('touch-controls');
  const liveRegion = doc.getElementById('sr-live-region');

  const saveManager = new SaveManager();
  const metaResult = saveManager.loadMeta();
  const saveResult = saveManager.loadSave();

  let activeMeta = metaResult.data;
  let saveExists = saveResult.data !== null;
  let corruptedRecovered = saveResult.recoveredFromCorruption || metaResult.recoveredFromCorruption;
  let activeSave: SaveData = saveResult.data ?? createDefaultSaveData();

  const rng = new SeededRNG();
  const input = new InputManager();
  const fsm = new AppStateMachine('BOOT');
  const telemetry = new TelemetryBridge(doc.defaultView ?? undefined);
  const audio = new WebAudioEngine({ initialSettings: activeMeta.settings });
  const renderer = new Canvas2DRenderer();
  const overworld = new OverworldEngine();
  const battleEngine = new BattleEngine();
  const dialogueCtrl = new DialogueController();
  const uiShell = new UIShell();

  overworld.syncFromSave(activeSave);
  audio.playTrack(activeSave.activeTapeId);
  fsm.transition('TITLE_SCREEN');

  let currentTick = 0;
  let currentShadesWord: ShadeWord = 'YOLO';
  let mixtapeDeckOpen = false;
  let fannyPackOpen = false;
  let howToPlayOpen = false;
  let porchVisitIncrementedThisSession = false;
  let porchVisit3Uncensored = activeSave.dadState.hasPolaroid;
  let overworldFreezeFromPorchHangout = false;
  let activeEnding: EndingDefinition | null = null;
  let censorFlashTicks = 0;
  let shakeTicks = 0;
  let transitionKind: 'NONE' | 'POOF' | 'BATTLE_FLASH' | 'FADE_AMBER' | 'REWIND' = 'NONE';
  let transitionElapsedMs = 0;
  const transitionDurationMs = 280;
  let transitionFlashPhase: 0 | 1 | 2 | 3 = 0;
  let soulShatterCountdownMs = -1;
  let nextParticleId = 1;
  let particles: ParticleSnapshot[] = [];
  let mixtapeToast: MixtapeToast | null = null;
  let pendingBattleHoverIdx: number | null = null;
  let buttonActionTriggeredThisTick = false;

  // Battle DOM dialogue mirror state
  let battleDialogueText = '';
  let battleDialogueSpans: readonly CensorSpan[] = [];
  let battleDialogueCensoredCount = 0;
  let battleDialogueSpeaker: SpeakerId = 'NARRATOR';
  let lastBattleMenuText = '';
  let lastBattlePhase: string | null = null;

  const sanitizeShadeForRoom = (candidate: ShadeWord): ShadeWord =>
    resolveShadeWord([{ word: candidate, weight: 100 }], {
      roomId: activeSave.roomId,
      inDadHangout: fsm.getMode() === 'DAD_PORCH_HANGOUT' || overworldFreezeFromPorchHangout,
      visit3Unmasked: activeSave.dadState.hasPolaroid || porchVisit3Uncensored,
      hasPorchlightKeepsake: activeSave.dadState.hasPolaroid,
      trustLevel: activeSave.dadState.visits >= 3 ? 3 : activeSave.dadState.visits,
    }).word;

  const playSfxList = (sfxList: readonly SfxId[]): void => {
    for (const sfx of sfxList) {
      audio.playSfx(sfx);
    }
  };

  const applyDialogueEffects = (effects: DialogueTickEffects): void => {
    if (effects.sfxEvents.length > 0) {
      playSfxList(effects.sfxEvents);
    }
    if (effects.censorFlashTicks > 0) {
      censorFlashTicks = Math.max(censorFlashTicks, effects.censorFlashTicks);
    }
    if (effects.blipSpeaker !== null) {
      audio.playBlip(effects.blipSpeaker, effects.blipExpression ?? undefined);
    }
    if (effects.shadeUpdate !== null) {
      currentShadesWord = sanitizeShadeForRoom(effects.shadeUpdate);
    }
    if (effects.ariaAnnouncement !== null) {
      uiShell.announceAria(effects.ariaAnnouncement);
    }
  };

  const spawnParticles = (
    kind: ParticleSnapshot['kind'],
    x: number,
    y: number,
    count: number,
    color: string,
    text?: string,
  ): void => {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / Math.max(1, count);
      const speed = kind === 'SOUL_SHARD' ? 95 : kind === 'FRESH_POOF' ? 55 : 35;
      particles.push({
        id: nextParticleId,
        kind,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === 'SKATE_SPARK' ? 20 : 0),
        size: kind === 'FRESH_POOF' ? 6 : 4,
        color,
        alpha: 1,
        ...(text !== undefined && i === 0 ? { text } : {}),
      });
      nextParticleId += 1;
    }
    if (particles.length > 64) {
      particles = particles.slice(particles.length - 64);
    }
  };

  const stepParticles = (dtSec: number): void => {
    if (particles.length === 0) {
      return;
    }
    const next: ParticleSnapshot[] = [];
    for (const p of particles) {
      const nextAlpha = p.alpha - dtSec * 2.1;
      if (nextAlpha > 0.05) {
        next.push({
          ...p,
          x: p.x + p.vx * dtSec,
          y: p.y + p.vy * dtSec,
          alpha: nextAlpha,
        });
      }
    }
    particles = next;
  };

  const startCanvasTransition = (kind: 'POOF' | 'BATTLE_FLASH' | 'FADE_AMBER' | 'REWIND'): void => {
    transitionKind = kind;
    transitionElapsedMs = 0;
  };

  const syncShellAttributes = (): void => {
    if (appShell === null) {
      return;
    }
    const battleSnap =
      fsm.getMode() === 'BATTLE' || fsm.getMode() === 'BATTLE_TRANSITION'
        ? battleEngine.getRenderSnapshot()
        : null;
    appShell.dataset.theme = resolveThemeForState(
      fsm.getMode(),
      activeSave.roomId,
      battleSnap?.enemyId ?? fsm.getPendingEnemyId(),
      activeEnding?.id ?? null,
    );
    appShell.dataset.crt = activeMeta.settings.crt ? 'on' : 'off';
    appShell.dataset.reducedMotion = activeMeta.settings.reducedMotion ? 'on' : 'off';
    appShell.dataset.mercyColor = activeMeta.settings.spareColor;
    appShell.dataset.touchControls = activeMeta.settings.touchControls;
  };

  const unlockAudioFromGesture = (): void => {
    void audio.unlockFromGesture().then(() => {
      telemetry.updateSnapshot(buildSnapshot());
    });
  };

  const forceFsmToOverworld = (): void => {
    mixtapeDeckOpen = false;
    fannyPackOpen = false;
    dialogueCtrl.close();
    overworldFreezeFromPorchHangout = false;
    uiShell.getTitleScreenView()?.closeResetDialog();

    for (let guard = 0; guard < 6; guard += 1) {
      const m = fsm.getMode();
      if (m === 'OVERWORLD') {
        return;
      }
      if (m === 'SETTINGS_OVERLAY' || m === 'LORE_AND_MIXTAPE_ARCHIVE') {
        fsm.closeOverlay();
      } else if (m === 'TITLE_SCREEN') {
        fsm.transition('HOST_INTRO');
        fsm.transition('OVERWORLD');
      } else if (m === 'HOST_INTRO') {
        fsm.transition('OVERWORLD');
      } else if (
        m === 'CAMP_MENU' ||
        m === 'DIALOGUE' ||
        m === 'DAD_PORCH_HANGOUT' ||
        m === 'BATTLE'
      ) {
        fsm.transition('OVERWORLD');
      } else if (m === 'GAME_OVER') {
        fsm.transition('OVERWORLD', { saveExists: true });
      } else if (m === 'ENDING_SEQUENCE') {
        fsm.transition('TITLE_SCREEN');
      } else if (m === 'BATTLE_TRANSITION') {
        fsm.tick(1);
        fsm.transition('OVERWORLD');
      } else {
        fsm.transition('TITLE_SCREEN');
      }
    }
  };

  const enterEndingSequence = (ending: EndingDefinition): void => {
    dialogueCtrl.close();
    mixtapeDeckOpen = false;
    fannyPackOpen = false;
    activeEnding = ending;
    battleDialogueText = '';
    battleDialogueSpans = [];
    battleDialogueCensoredCount = 0;

    if (!activeMeta.endingsSeen.includes(ending.id)) {
      activeMeta.endingsSeen.push(ending.id);
    }
    if (ending.id === 'ENDING_STAR') {
      activeMeta.dadRemembered = true;
    }
    saveManager.saveMeta(activeMeta);

    activeSave.flags.climaxResolved = true;
    saveManager.saveGame(activeSave);
    saveExists = true;

    currentShadesWord = ending.shadeWord;
    audio.playTrack(ending.trackId);
    fsm.transition('ENDING_SEQUENCE');
    overworld.setAppMode('ENDING_SEQUENCE');

    const epilogueFx = dialogueCtrl.start(
      {
        beats: ending.epilogueBeats,
        roomId: ending.id === 'ENDING_STAR' ? 'ROOM_DAD_PORCH' : activeSave.roomId,
        anchorScreenY: 120,
        porchVisit3Active: ending.id === 'ENDING_STAR' || activeSave.dadState.hasPolaroid,
      },
      activeMeta.settings.textSpeed,
    );
    applyDialogueEffects(epilogueFx);
    uiShell.announceAria(`${ending.title}. ${ending.summary}`);
    input.clearAll();
  };

  const startBattleWithEnemy = (enemyId: EnemyId): void => {
    forceFsmToOverworld();
    activeEnding = null;
    battleDialogueText = '';
    battleDialogueSpans = [];
    battleDialogueCensoredCount = 0;
    lastBattleMenuText = '';
    lastBattlePhase = null;
    pendingBattleHoverIdx = null;
    soulShatterCountdownMs = -1;

    fsm.startBattleTransition(enemyId);
    overworld.setAppMode('BATTLE_TRANSITION');
    battleEngine.startEncounter(enemyId, activeSave);
    if (enemyId === 'ENEMY_TRUE_FRESH') {
      audio.playTrack('TAPE_06_MEGALORADICAL');
    } else if (enemyId === 'ENEMY_HYPER_FURBY' || enemyId === 'ENEMY_DJ_BLOOK') {
      audio.playTrack('TAPE_04_FURBY_FUNK');
    } else if (enemyId === 'ENEMY_ERROR_SANS') {
      if (activeSave.activeTapeId !== 'TAPE_05_PORCH_LIGHT') {
        audio.playTrack('TAPE_03_STATIC_ERROR');
      }
    } else if (activeSave.activeTapeId !== 'TAPE_05_PORCH_LIGHT') {
      audio.playTrack('TAPE_02_SKATE_OR_BE_SK8D');
    }
    audio.playSfx('SFX_BATTLE_FLASH');
    startCanvasTransition('BATTLE_FLASH');
    uiShell.announceAria(
      `Encounter started: ${enemyId.replace('ENEMY_', '').replaceAll('_', ' ')}`,
    );
    input.clearAll();
  };

  const beginHostIntro = (resetExisting: boolean): void => {
    activeMeta = saveManager.loadMeta().data;
    if (resetExisting) {
      const resetRes = saveManager.performReset({
        preserveDadRemembered: activeMeta.dadRemembered,
      });
      activeMeta = resetRes.meta;
    } else {
      saveManager.saveMeta(activeMeta);
      saveManager.clearSave();
    }

    activeSave = createDefaultSaveData();
    saveExists = false;
    corruptedRecovered = false;
    activeEnding = null;
    porchVisit3Uncensored = false;
    currentShadesWord = 'YOLO';
    overworld.syncFromSave(activeSave);
    audio.playTrack(activeSave.activeTapeId);

    const greeting = getMetaResetGreeting({
      resetCount:
        activeMeta.resetCount > 0
          ? activeMeta.resetCount
          : activeMeta.endingsSeen.length > 0 || activeMeta.dadRemembered
            ? 1
            : 0,
      endingsSeen: activeMeta.endingsSeen,
      dadRemembered: activeMeta.dadRemembered,
    });

    const introExpr: PortraitExpression =
      greeting.speakerId === 'DAD'
        ? 'warm_porch_smile'
        : greeting.speakerId === 'GENO'
          ? 'weary_smile'
          : 'chill_yolo';

    const beats: DialogueBeat[] = [
      {
        id: 'host_intro_meta',
        speaker: greeting.speakerId,
        expression: introExpr,
        shadeWord: greeting.shadeWord,
        text: greeting.line,
        censorMode: greeting.speakerId === 'DAD' ? 'never' : 'auto',
      },
      {
        id: 'host_intro_fresh',
        speaker: 'FRESH',
        expression: 'hype_rad',
        shadeWord: 'RAD!',
        text: 'Welcome to Fresh Crib, homie! Walk with [WASD/Arrows]. Press [Z] to check stuff, talk, or SAVE at glowing yellow stars. Doorways lead to new rooms!',
        censorMode: 'auto',
      },
      {
        id: 'host_intro_controls',
        speaker: 'FRESH',
        expression: 'chill_yolo',
        shadeWord: 'YOLO',
        text: 'Hit [K] for Heelies, [Space] to kickflip, [C] for Camp, [M] for your Boombox. Lost? Press [H] or tap ? GUIDE for the full How to Play!',
        censorMode: 'auto',
      },
    ];

    fsm.transition('HOST_INTRO');
    overworld.setAppMode('HOST_INTRO');
    const fx = dialogueCtrl.start(
      {
        beats,
        roomId: activeSave.roomId,
        anchorScreenY: 120,
        onComplete: () => {
          fsm.transition('OVERWORLD');
          overworld.setAppMode('OVERWORLD');
          currentShadesWord = 'YOLO';
          input.clearAll();
        },
      },
      activeMeta.settings.textSpeed,
    );
    applyDialogueEffects(fx);
    input.clearAll();
  };

  const canOpenGuideNow = (): boolean => {
    if (howToPlayOpen || mixtapeDeckOpen || fannyPackOpen) {
      return false;
    }
    const m = fsm.getMode();
    if (m === 'TITLE_SCREEN') {
      return (uiShell.getTitleScreenView()?.getActiveResetDialog() ?? null) === null;
    }
    return m === 'OVERWORLD' && !dialogueCtrl.isOpen();
  };

  const openGuide = (): void => {
    if (fsm.getMode() === 'SETTINGS_OVERLAY') {
      fsm.closeOverlay();
      overworld.setAppMode(fsm.getMode());
    }
    if (!canOpenGuideNow()) {
      return;
    }
    howToPlayOpen = true;
    audio.playSfx('SFX_MENU_CONFIRM');
    input.clearAll();
  };

  const closeGuide = (): void => {
    if (!howToPlayOpen) {
      return;
    }
    howToPlayOpen = false;
    audio.playSfx('SFX_MENU_CANCEL');
    input.clearAll();
  };

  const resolveOverworldHint = (): string | null => {
    if (
      fsm.getMode() !== 'OVERWORLD' ||
      howToPlayOpen ||
      mixtapeDeckOpen ||
      fannyPackOpen ||
      dialogueCtrl.isOpen()
    ) {
      return null;
    }
    const p = overworld.getPlayerState();
    if (p.activePrompt !== null) {
      return `[Z] ${p.activePrompt}`;
    }
    if (p.isSkating) {
      return 'SK8 MODE • [Space] Kickflip • Grind neon rails • [K] Walk';
    }
    if (activeSave.roomId === 'ROOM_FRESH_CRIB') {
      return 'Move [WASD/Arrows] • Check [Z] • Sk8 [K] • Camp [C] • Boombox [M] • Guide [H]';
    }
    return 'Check [Z] • Sk8 [K] • Camp [C] • Boombox [M] • Guide [H]';
  };

  const continueSavedGame = (): void => {
    const loaded = saveManager.loadSave();
    if (loaded.data === null) {
      return;
    }
    activeSave = loaded.data;
    saveExists = true;
    porchVisit3Uncensored = activeSave.dadState.hasPolaroid;
    overworld.syncFromSave(activeSave);
    audio.playTrack(activeSave.activeTapeId);
    fsm.transition('OVERWORLD', { saveExists: true });
    overworld.setAppMode('OVERWORLD');
    currentShadesWord =
      activeSave.roomId === 'ROOM_DAD_PORCH' && activeSave.dadState.hasPolaroid ? 'LUVU' : 'YOLO';
    input.clearAll();
  };

  const handleSelectTape = (tapeId: TapeId): void => {
    if (!activeSave.unlockedTapes.includes(tapeId)) {
      audio.playSfx('SFX_TAPE_LOCKED');
      uiShell.setMixtapeStatus(`Locked tape: ${MIXTAPES[tapeId].unlockHint}`);
      uiShell.announceAria(`Tape locked: ${MIXTAPES[tapeId].title}`);
      return;
    }

    activeSave.activeTapeId = tapeId;
    audio.playTrack(tapeId);
    audio.playSfx('SFX_TAPE_SWAP');
    const title = MIXTAPES[tapeId].title;
    mixtapeToast = {
      tapeId,
      title,
      visible: true,
      remainingMs: 3000,
    };
    saveManager.saveGame(activeSave);
    saveExists = true;
    uiShell.setMixtapeStatus(`Spinning: ${title}`);
    uiShell.announceAria(`Now spinning ${title}`);
  };

  const handleUpdateSettings = (partial: Partial<SettingsData>): void => {
    activeMeta = saveManager.updateSettings(partial);
    audio.applySettings(activeMeta.settings);
    syncShellAttributes();
    telemetry.updateSnapshot(buildSnapshot());
  };

  const handleDadAction = (action: DadMenuAction): void => {
    if (fsm.getMode() !== 'DAD_PORCH_HANGOUT') {
      return;
    }

    const ensureVisitRecorded = (): void => {
      if (!porchVisitIncrementedThisSession) {
        activeSave.dadState.visits += 1;
        porchVisitIncrementedThisSession = true;
      }
    };

    if (action === 'LEAVE') {
      ensureVisitRecorded();
      saveManager.saveGame(activeSave);
      saveExists = true;
      audio.playSfx('SFX_MENU_CANCEL');
      overworld.syncFromSave(activeSave);
      overworldFreezeFromPorchHangout = false;
      fsm.transition('OVERWORLD');
      overworld.setAppMode('OVERWORLD');
      input.clearAll();
      return;
    }

    if (action === 'BURGER') {
      activeSave.hp = activeSave.maxHp;
      audio.playSfx('SFX_HEAL');
      audio.playSfx('SFX_DAD_CHUCKLE');
      let burgerText: string;
      if (activeSave.inventory.length < MAX_INVENTORY_SLOTS) {
        activeSave.inventory.push('ITEM_DAD_BURGER');
        burgerText =
          "Ate a hot charcoal burger right off Pops's grill (HP maxed!) and packed a spare—now did you check your kneepads? Surge soda does not count!";
      } else {
        audio.playSfx('SFX_MENU_CANCEL');
        burgerText =
          'Ate a hot charcoal burger by the grill (HP maxed!), though your 8-slot SWAG fanny pack is full! Stash something in the fanny pack crate to pack a spare.';
      }
      saveManager.saveGame(activeSave);
      saveExists = true;
      overworldFreezeFromPorchHangout = true;
      fsm.transition('DIALOGUE');
      const fx = dialogueCtrl.start(
        {
          beats: [
            {
              id: 'dad_burger_beat',
              speaker: 'DAD',
              expression: 'grill_apron_care',
              shadeWord: activeSave.dadState.hasPolaroid ? 'LUVU' : 'THX',
              text: burgerText,
              censorMode: 'never',
            },
          ],
          roomId: 'ROOM_DAD_PORCH',
          anchorScreenY: 120,
          porchVisit3Active: activeSave.dadState.hasPolaroid || porchVisit3Uncensored,
          onComplete: () => {
            overworldFreezeFromPorchHangout = false;
            fsm.transition('DAD_PORCH_HANGOUT');
            input.clearAll();
          },
        },
        activeMeta.settings.textSpeed,
      );
      applyDialogueEffects(fx);
      input.clearAll();
      return;
    }

    if (action === 'JOKE') {
      const prog = evaluateDadVisit(activeSave.dadState, {
        bonkedCount: activeSave.bonkedCount,
        maskCrack: activeSave.maskCrack,
      });
      const selection = selectNextDadJoke(activeSave.dadState.jokesHeard, {
        visitTier: prog.nextVisitTier,
        rng: () => rng.nextFloat(),
      });

      if (selection.exhausted || selection.joke === null) {
        audio.playSfx('SFX_DAD_CHUCKLE');
        overworldFreezeFromPorchHangout = true;
        fsm.transition('DIALOGUE');
        const fx = dialogueCtrl.start(
          {
            beats: [
              {
                id: 'dad_joke_exhausted',
                speaker: 'DAD',
                expression: 'dad_pun_wink',
                shadeWord: activeSave.dadState.hasPolaroid ? 'LUVU' : 'HAHA',
                text:
                  selection.banter ??
                  'Looks like you heard all eighteen from the old index-card tin, champ!',
                censorMode: 'never',
              },
            ],
            roomId: 'ROOM_DAD_PORCH',
            anchorScreenY: 120,
            porchVisit3Active: activeSave.dadState.hasPolaroid || porchVisit3Uncensored,
            onComplete: () => {
              overworldFreezeFromPorchHangout = false;
              fsm.transition('DAD_PORCH_HANGOUT');
              input.clearAll();
            },
          },
          activeMeta.settings.textSpeed,
        );
        applyDialogueEffects(fx);
        input.clearAll();
        return;
      }

      const joke = selection.joke;
      const laughShade = resolveShadeWord(
        [
          { word: joke.shadeTransition.to, weight: 100, source: 'dad_joke' },
          ...(joke.shadeTransition.to === 'LOL'
            ? [{ word: 'HAHA' as const, weight: 20, source: 'dad_joke' as const }]
            : []),
        ],
        {
          roomId: 'ROOM_DAD_PORCH',
          inDadHangout: true,
          visit3Unmasked: activeSave.dadState.hasPolaroid || porchVisit3Uncensored,
          hasPorchlightKeepsake: activeSave.dadState.hasPolaroid,
          trustLevel: activeSave.dadState.visits >= 3 ? 3 : activeSave.dadState.visits,
        },
      ).word;

      overworldFreezeFromPorchHangout = true;
      fsm.transition('DIALOGUE');
      const fx = dialogueCtrl.start(
        {
          beats: [
            {
              id: `${joke.id}_setup`,
              speaker: 'DAD',
              expression: 'dad_pun_wink',
              shadeWord: 'WAIT',
              text: joke.setup,
              sfxOnEnter: 'SFX_DAD_CHUCKLE',
              censorMode: 'never',
            },
            {
              id: `${joke.id}_punch`,
              speaker: 'FRESH_LAUGHING',
              expression: 'genuine_laugh',
              shadeWord: laughShade,
              text: `${joke.punchline} — ${joke.freshReaction}`,
              sfxOnEnter: 'SFX_FRESH_LAUGH',
              censorMode: 'never',
            },
          ],
          roomId: 'ROOM_DAD_PORCH',
          anchorScreenY: 120,
          porchVisit3Active: activeSave.dadState.hasPolaroid || porchVisit3Uncensored,
          initialSetupPauseMs: joke.pauseMs,
          onSetupPauseComplete: () => {
            if (!activeSave.dadState.jokesHeard.includes(joke.id)) {
              activeSave.dadState.jokesHeard.push(joke.id);
              activeSave.dadState.affection += 1;
            }
            saveManager.saveGame(activeSave);
            saveExists = true;
          },
          onComplete: () => {
            overworldFreezeFromPorchHangout = false;
            fsm.transition('DAD_PORCH_HANGOUT');
            input.clearAll();
          },
        },
        activeMeta.settings.textSpeed,
      );
      applyDialogueEffects(fx);
      input.clearAll();
      return;
    }

    if (action === 'CHAT') {
      const prog = evaluateDadVisit(activeSave.dadState, {
        bonkedCount: activeSave.bonkedCount,
        maskCrack: activeSave.maskCrack,
      });

      const isVisit3 = prog.nextVisitTier === 3;
      const isVisit4Plus = prog.nextVisitTier === 4;

      if (isVisit3) {
        porchVisit3Uncensored = true;
        activeSave.dadState.hasPolaroid = true;
        activeSave.dadState.hasBadge = true;
        activeSave.dadState.affection = Math.max(activeSave.dadState.affection, 3);
        if (!activeSave.inventory.includes('KEY_DADS_POLAROID')) {
          if (activeSave.inventory.length < MAX_INVENTORY_SLOTS) {
            addItemToInventory(activeSave, 'KEY_DADS_POLAROID');
          } else if (activeSave.dimensionalBox.length < MAX_BOX_SLOTS) {
            activeSave.dimensionalBox.push('KEY_DADS_POLAROID');
          }
        }
        if (!activeSave.inventory.includes('KEY_RAD_SON_BADGE')) {
          if (activeSave.inventory.length < MAX_INVENTORY_SLOTS) {
            addItemToInventory(activeSave, 'KEY_RAD_SON_BADGE');
          } else if (activeSave.dimensionalBox.length < MAX_BOX_SLOTS) {
            activeSave.dimensionalBox.push('KEY_RAD_SON_BADGE');
          }
        }
        ensureVisitRecorded();
        saveManager.saveGame(activeSave);
        saveExists = true;
      } else if (prog.nextVisitTier === 2) {
        activeSave.dadState.affection = Math.max(activeSave.dadState.affection, 2);
        if (!activeSave.dadState.hasHelmet) {
          activeSave.dadState.hasHelmet = true;
          if (
            activeSave.armorId !== 'ARMOR_DAD_HELMET' &&
            !activeSave.inventory.includes('ARMOR_DAD_HELMET')
          ) {
            if (activeSave.inventory.length < MAX_INVENTORY_SLOTS) {
              addItemToInventory(activeSave, 'ARMOR_DAD_HELMET');
            } else if (activeSave.dimensionalBox.length < MAX_BOX_SLOTS) {
              activeSave.dimensionalBox.push('ARMOR_DAD_HELMET');
            }
          }
        }
        saveManager.saveGame(activeSave);
        saveExists = true;
      } else if (isVisit4Plus) {
        porchVisit3Uncensored = true;
        ensureVisitRecorded();
        saveManager.saveGame(activeSave);
        saveExists = true;
      } else {
        activeSave.dadState.affection = Math.max(activeSave.dadState.affection, 1);
        saveManager.saveGame(activeSave);
        saveExists = true;
      }

      const stageBeats: DialogueBeat[] = [...DAD_VISIT_STAGES[prog.nextVisitTier].beats];
      if (activeSave.activeTapeId !== 'TAPE_05_PORCH_LIGHT') {
        const tapeNote = MIXTAPES[activeSave.activeTapeId].npcReactions.DAD;
        if (tapeNote !== undefined) {
          stageBeats.push({
            id: `dad_tape_react_${activeSave.activeTapeId}`,
            speaker: 'DAD',
            expression: 'warm_porch_smile',
            shadeWord: activeSave.dadState.hasPolaroid ? 'LUVU' : 'REAL',
            text: tapeNote,
            sfxOnEnter: 'SFX_DAD_CHUCKLE',
            censorMode: 'never',
          });
        }
      }

      overworldFreezeFromPorchHangout = true;
      fsm.transition('DIALOGUE');
      const fx = dialogueCtrl.start(
        {
          beats: stageBeats,
          roomId: 'ROOM_DAD_PORCH',
          anchorScreenY: 120,
          porchVisit3Active: isVisit3 || isVisit4Plus || activeSave.dadState.hasPolaroid,
          onComplete: () => {
            overworldFreezeFromPorchHangout = false;
            if (isVisit3 || isVisit4Plus) {
              currentShadesWord = 'LUVU';
            }
            fsm.transition('DAD_PORCH_HANGOUT');
            input.clearAll();
          },
        },
        activeMeta.settings.textSpeed,
      );
      applyDialogueEffects(fx);
      if (isVisit3) {
        audio.playSfx('SFX_SAVE_STAR');
      }
      input.clearAll();
    }
  };

  const buildBattleSnapshotForTelemetry = (): FreshStateSnapshot['battle'] => {
    const mode = fsm.getMode();
    const isBattleOrTransition = mode === 'BATTLE' || mode === 'BATTLE_TRANSITION';
    if (!isBattleOrTransition) {
      return {
        active: false,
        phase: null,
        enemyId: null,
        enemyHp: 0,
        enemyMaxHp: 0,
        enemyMercy: 0,
        canSpare: false,
        soulMode: 'RED',
        soulPos: { x: 320, y: 315 },
        waveActive: false,
        karma: 0,
      };
    }

    const snap = battleEngine.getRenderSnapshot();
    return {
      active: true,
      phase: snap.phase,
      enemyId: snap.enemyId,
      enemyHp: snap.enemyHp,
      enemyMaxHp: snap.enemyMaxHp,
      enemyMercy: snap.enemyMercy,
      canSpare: snap.canSpare,
      soulMode: snap.soulMode,
      soulPos: { ...snap.soulPos },
      waveActive: snap.phase === 'ENEMY_BULLET_WAVE',
      karma: snap.karma,
    };
  };

  const buildSnapshot = (): FreshStateSnapshot => {
    const mode = fsm.getMode();
    const overworldPlayer = overworld.getPlayerState();
    const audioSnap = audio.getTelemetry();
    const dlgState = dialogueCtrl.getUIState();
    const inBattle = mode === 'BATTLE';
    const battleExt = inBattle ? battleEngine.getExtendedSnapshot() : null;

    const dialoguePayload = inBattle
      ? {
          open: battleDialogueText.length > 0 && battleExt?.phase === 'PLAYER_ACTION_RESOLVE',
          speaker: battleDialogueText.length > 0 ? battleDialogueSpeaker : null,
          text: battleDialogueText,
          censoredCount: battleDialogueCensoredCount,
          uncensoredOverride: battleExt?.uncensorOverride === true,
        }
      : {
          open: dlgState.open,
          speaker: dlgState.speaker,
          text: dlgState.visibleText,
          censoredCount: dlgState.censoredCount,
          uncensoredOverride:
            dlgState.uncensoredOverride ||
            (activeSave.roomId === 'ROOM_DAD_PORCH' &&
              (porchVisit3Uncensored || activeSave.dadState.hasPolaroid)),
        };

    return {
      appMode: mode,
      roomId: activeSave.roomId,
      tick: currentTick,
      seed: rng.getSeed(),
      player: {
        x: activeSave.x,
        y: activeSave.y,
        facing: activeSave.facing,
        moveState: overworldPlayer.moveState,
        hp: activeSave.hp,
        maxHp: activeSave.maxHp,
        lv: activeSave.lv,
        styleScore: activeSave.styleScore,
        isSkating: overworldPlayer.isSkating,
      },
      shadesWord: sanitizeShadeForRoom(currentShadesWord),
      dialogue: dialoguePayload,
      battle: buildBattleSnapshotForTelemetry(),
      audio: audioSnap,
      dadState: {
        ...activeSave.dadState,
        jokesHeard: [...activeSave.dadState.jokesHeard],
      },
      saveSummary: {
        exists: saveExists,
        corruptedRecovered,
        weaponId: activeSave.weaponId,
        armorId: activeSave.armorId,
        inventory: [...activeSave.inventory],
        unlockedTapes: [...activeSave.unlockedTapes],
        collectibles: [...activeSave.collectibles],
        sparedCount: activeSave.sparedCount,
        bonkedCount: activeSave.bonkedCount,
        maskCrack: activeSave.maskCrack,
      },
      meta: {
        resetCount: activeMeta.resetCount,
        endingsSeen: [...activeMeta.endingsSeen],
        dadRemembered: activeMeta.dadRemembered,
      },
      settings: { ...activeMeta.settings },
    };
  };

  const buildRenderViewState = (): RenderViewState => {
    const mode = fsm.getMode();
    const overworldPlayer = overworld.getPlayerState();
    const overworldSnap =
      mode === 'OVERWORLD' ||
      mode === 'BATTLE_TRANSITION' ||
      (mode === 'DIALOGUE' && !overworldFreezeFromPorchHangout) ||
      (mode === 'CAMP_MENU' && activeSave.roomId !== 'ROOM_DAD_PORCH')
        ? overworld.getRenderSnapshot()
        : null;
    const battleSnap = mode === 'BATTLE' ? battleEngine.getRenderSnapshot() : null;
    const cam = overworld.getCameraPosition();
    const isShakeActive =
      activeMeta.settings.shake &&
      !activeMeta.settings.reducedMotion &&
      (shakeTicks > 0 ||
        (battleSnap !== null &&
          (battleSnap.enemyShakeOffset.x !== 0 || battleSnap.enemyShakeOffset.y !== 0)));

    const glitchIntensity =
      activeSave.roomId === 'ROOM_DAD_PORCH'
        ? 0
        : mode === 'ENDING_SEQUENCE' && activeEnding?.id === 'ENDING_C'
          ? 0.85
          : activeSave.roomId === 'ROOM_ANTI_VOID'
            ? 0.3
            : battleSnap?.enemyId === 'ENEMY_ERROR_SANS' ||
                battleSnap?.enemyId === 'ENEMY_TRUE_FRESH'
              ? 0.45
              : 0;

    return {
      tick: currentTick,
      timeSec: currentTick / 60,
      appMode: mode,
      roomId: activeSave.roomId,
      shadesWord: sanitizeShadeForRoom(currentShadesWord),
      player: {
        x: activeSave.x,
        y: activeSave.y,
        z: overworldPlayer.z,
        facing: activeSave.facing,
        moveState: overworldPlayer.moveState,
        hp: activeSave.hp,
        maxHp: activeSave.maxHp,
        lv: activeSave.lv,
        styleScore: activeSave.styleScore,
        isSkating: overworldPlayer.isSkating,
        maskCrack: activeSave.maskCrack,
        unmaskedOnPorch:
          activeSave.roomId === 'ROOM_DAD_PORCH' &&
          (activeSave.dadState.hasPolaroid || porchVisit3Uncensored),
        invFlash: battleSnap !== null && battleSnap.soulInvTicks > 0,
      },
      camera: {
        x: cam.x,
        y: cam.y,
        shakeOffsetX: isShakeActive ? ((currentTick % 3) - 1) * 3 : 0,
        shakeOffsetY: isShakeActive ? (((currentTick + 1) % 3) - 1) * 2 : 0,
      },
      overworld: overworldSnap,
      battle: battleSnap,
      glitch: {
        intensity: glitchIntensity,
        censorFlashTicks,
        sliceSeed: (currentTick * 7919) % 997,
      },
      settings: {
        crt: activeMeta.settings.crt,
        shake: activeMeta.settings.shake,
        reducedMotion: activeMeta.settings.reducedMotion,
        spareColor: activeMeta.settings.spareColor,
      },
      particles,
      transition: {
        active: mode === 'BATTLE_TRANSITION' || transitionKind !== 'NONE',
        progress:
          mode === 'BATTLE_TRANSITION'
            ? Math.min(1, fsm.getBattleTransitionElapsedMs() / 480)
            : transitionKind !== 'NONE'
              ? Math.min(1, transitionElapsedMs / transitionDurationMs)
              : 0,
        flashPhase: mode === 'BATTLE_TRANSITION' ? transitionFlashPhase : 0,
        kind: mode === 'BATTLE_TRANSITION' ? 'BATTLE_FLASH' : transitionKind,
      },
    };
  };

  const debugHandlers: FreshDebugBridge = {
    setSeed: (seed: number): void => {
      rng.setSeed(seed);
      telemetry.updateSnapshot(buildSnapshot());
    },
    warp: (roomId: RoomId, x?: number, y?: number): void => {
      const targetX = x ?? 320;
      const targetY = y ?? 240;
      const prevRoom = activeSave.roomId;
      activeSave.roomId = roomId;
      activeSave.x = targetX;
      activeSave.y = targetY;
      overworld.loadRoom(roomId, { x: targetX, y: targetY });

      if (roomId === 'ROOM_DAD_PORCH') {
        activeSave.dadState.discovered = true;
        activeSave.flags.porchUnlocked = true;
        if (!activeSave.unlockedTapes.includes('TAPE_05_PORCH_LIGHT')) {
          activeSave.unlockedTapes.push('TAPE_05_PORCH_LIGHT');
        }
        activeSave.activeTapeId = 'TAPE_05_PORCH_LIGHT';
        audio.playTrack('TAPE_05_PORCH_LIGHT');
        censorFlashTicks = 0;
        if (currentShadesWord === '[STATIC]') {
          currentShadesWord = activeSave.dadState.hasPolaroid ? 'LUVU' : 'REAL';
        }
      } else if (prevRoom !== roomId) {
        startCanvasTransition('POOF');
        spawnParticles('FRESH_POOF', targetX, targetY, 8, '#00f5d4', 'FRESH POOF!');
      }

      syncShellAttributes();
      telemetry.updateSnapshot(buildSnapshot());
      if (ctx !== null) {
        renderer.renderFrame(ctx, buildRenderViewState());
      }
    },
    setHp: (hp: number): void => {
      const clamped = Math.max(0, Math.min(activeSave.maxHp, hp));
      activeSave.hp = clamped;
      telemetry.updateSnapshot(buildSnapshot());
    },
    unlockAllTapes: (): void => {
      activeSave.unlockedTapes = [...TAPE_IDS];
      telemetry.updateSnapshot(buildSnapshot());
    },
    triggerEncounter: (enemyId: EnemyId): void => {
      startBattleWithEnemy(enemyId);
      telemetry.updateSnapshot(buildSnapshot());
    },
    grantItem: (itemId: ItemId): void => {
      if (itemId === 'KEY_DADS_POLAROID') {
        activeSave.dadState.hasPolaroid = true;
      } else if (itemId === 'KEY_RAD_SON_BADGE') {
        activeSave.dadState.hasBadge = true;
      } else if (itemId === 'ARMOR_DAD_HELMET') {
        activeSave.dadState.hasHelmet = true;
      }

      if (activeSave.inventory.length < MAX_INVENTORY_SLOTS) {
        if (!isKeyItemId(itemId) || !activeSave.inventory.includes(itemId)) {
          activeSave.inventory.push(itemId);
        }
      }
      telemetry.updateSnapshot(buildSnapshot());
    },
    getSnapshot: (): FreshStateSnapshot => telemetry.getSnapshot(),
  };

  if (uiOverlay !== null) {
    uiShell.mountWithRuntime(
      doc,
      uiOverlay,
      topBarEl,
      liveRegion,
      touchContainer,
      canvasEl,
      input,
      {
        onNewGame: () => {
          buttonActionTriggeredThisTick = true;
          beginHostIntro(false);
        },
        onConfirmReset: () => {
          buttonActionTriggeredThisTick = true;
          beginHostIntro(true);
        },
        onContinue: () => {
          buttonActionTriggeredThisTick = true;
          continueSavedGame();
        },
        onOpenJukebox: () => {
          buttonActionTriggeredThisTick = true;
          uiShell.setArchiveDefaultTab('ITEMS');
          fsm.transition('LORE_AND_MIXTAPE_ARCHIVE');
          audio.playSfx('SFX_MENU_CONFIRM');
          input.clearAll();
        },
        onOpenArchive: () => {
          buttonActionTriggeredThisTick = true;
          uiShell.setArchiveDefaultTab('CHARACTERS');
          fsm.transition('LORE_AND_MIXTAPE_ARCHIVE');
          audio.playSfx('SFX_MENU_CONFIRM');
          input.clearAll();
        },
        onOpenSettings: () => {
          buttonActionTriggeredThisTick = true;
          fsm.transition('SETTINGS_OVERLAY');
          audio.playSfx('SFX_MENU_CONFIRM');
          input.clearAll();
        },
        onCloseOverlay: () => {
          buttonActionTriggeredThisTick = true;
          const m = fsm.getMode();
          if (m === 'SETTINGS_OVERLAY' || m === 'LORE_AND_MIXTAPE_ARCHIVE') {
            fsm.closeOverlay();
          } else if (m === 'CAMP_MENU') {
            fsm.transition('OVERWORLD');
          }
          overworld.setAppMode(fsm.getMode());
          audio.playSfx('SFX_MENU_CANCEL');
          input.clearAll();
        },
        onResetGame: () => {
          buttonActionTriggeredThisTick = true;
          beginHostIntro(true);
        },
        onReloadLastSave: () => {
          buttonActionTriggeredThisTick = true;
          const loaded = saveManager.loadSave();
          if (loaded.data !== null) {
            activeSave = loaded.data;
            saveExists = true;
            porchVisit3Uncensored = activeSave.dadState.hasPolaroid;
          } else {
            activeSave = createDefaultSaveData();
            saveExists = false;
            porchVisit3Uncensored = false;
          }
          overworld.syncFromSave(activeSave);
          audio.playTrack(activeSave.activeTapeId);
          soulShatterCountdownMs = -1;
          battleDialogueText = '';
          battleDialogueSpans = [];
          battleDialogueCensoredCount = 0;
          fsm.transition('OVERWORLD', { saveExists: true });
          overworld.setAppMode('OVERWORLD');
          input.clearAll();
        },
        onSelectTape: handleSelectTape,
        onUpdateSettings: handleUpdateSettings,
        onDadMenuAction: handleDadAction,
        onUnlockAudioGesture: unlockAudioFromGesture,
        onTitleMoveSelection: () => {
          audio.playSfx('SFX_MENU_MOVE');
        },
        onCampUseOrSelectItem: (index: number) => {
          const itemId = activeSave.inventory[index];
          if (itemId === undefined) {
            return;
          }
          if (isKeyItemId(itemId)) {
            const def = getAnyItemById(itemId);
            uiShell.setCampStatus(`${def.name}: ${def.description}`);
            audio.playSfx('SFX_MENU_CONFIRM');
            return;
          }
          const res = useCombatItem(activeSave, index, {
            enemyId: 'ENEMY_SKATER_MOLDSMAL',
            rngFloat: () => rng.nextFloat(),
          });
          playSfxList(res.sfxEvents);
          if (res.shadeEvent !== undefined) {
            currentShadesWord = sanitizeShadeForRoom(res.shadeEvent);
          }
          uiShell.setCampStatus(res.dialogueLines.join(' '));
          saveManager.saveGame(activeSave);
          saveExists = true;
        },
        onCampDropItem: (index: number) => {
          const res = dropInventoryItem(activeSave, index);
          uiShell.setCampStatus(res.message);
          audio.playSfx(res.ok ? 'SFX_MENU_MOVE' : 'SFX_MENU_CANCEL');
          if (res.ok) {
            saveManager.saveGame(activeSave);
            saveExists = true;
          }
        },
        onCampOpenMixtapeDeck: () => {
          fsm.transition('OVERWORLD');
          overworld.setAppMode('OVERWORLD');
          mixtapeDeckOpen = true;
          audio.playSfx('SFX_TAPE_SWAP');
          input.clearAll();
        },
        onFannyStash: (index: number) => {
          const itemId = activeSave.inventory[index];
          if (itemId === undefined || activeSave.dimensionalBox.length >= MAX_BOX_SLOTS) {
            audio.playSfx('SFX_MENU_CANCEL');
            return;
          }
          activeSave.inventory.splice(index, 1);
          activeSave.dimensionalBox.push(itemId);
          audio.playSfx('SFX_EQUIP');
          saveManager.saveGame(activeSave);
          saveExists = true;
        },
        onFannyWithdraw: (index: number) => {
          const itemId = activeSave.dimensionalBox[index];
          if (itemId === undefined || activeSave.inventory.length >= MAX_INVENTORY_SLOTS) {
            audio.playSfx('SFX_MENU_CANCEL');
            return;
          }
          activeSave.dimensionalBox.splice(index, 1);
          activeSave.inventory.push(itemId);
          audio.playSfx('SFX_EQUIP');
          saveManager.saveGame(activeSave);
          saveExists = true;
        },
        onCloseFannyPack: () => {
          buttonActionTriggeredThisTick = true;
          fannyPackOpen = false;
          audio.playSfx('SFX_MENU_CANCEL');
          input.clearAll();
        },
        onCloseMixtapeDeck: () => {
          buttonActionTriggeredThisTick = true;
          mixtapeDeckOpen = false;
          audio.playSfx('SFX_MENU_CANCEL');
          input.clearAll();
        },
        onTuneFm: (freqMhz: number) => {
          const clamped = clampFmFrequency(freqMhz);
          const tuneRes = overworld.tuneBoomboxFrequency(clamped, activeSave);
          playSfxList(tuneRes.sfxEvents);
          if (tuneRes.shadeEvent !== undefined) {
            currentShadesWord = sanitizeShadeForRoom(tuneRes.shadeEvent);
          }
          uiShell.setMixtapeFrequency(clamped);

          if (tuneRes.unlocked) {
            mixtapeDeckOpen = false;
            porchVisit3Uncensored = activeSave.dadState.hasPolaroid;
            activeSave.roomId = 'ROOM_DAD_PORCH';
            const pState = overworld.getPlayerState();
            activeSave.x = pState.x;
            activeSave.y = pState.y;
            audio.playTrack('TAPE_05_PORCH_LIGHT');
            startCanvasTransition('FADE_AMBER');
            saveManager.saveGame(activeSave);
            saveExists = true;
            uiShell.announceAria(
              'Signal locked at 89.4 FM! Arrived at Pops Porch under warm lantern light.',
            );
            input.clearAll();
          } else {
            const msg = `Static hiss at ${clamped.toFixed(1)} MHz (${tuneRes.messageId}). Try tuning near 89.4 FM at the alley cone!`;
            uiShell.setMixtapeStatus(msg);
            uiShell.announceAria(msg);
          }
        },
        onSelectBattleRoot: (button) => {
          buttonActionTriggeredThisTick = true;
          pendingBattleHoverIdx = null;
          battleEngine.selectMenuButton(button);
          input.clearAll();
        },
        onHoverBattleRoot: (index) => {
          if (
            fsm.getMode() === 'BATTLE' &&
            battleEngine.getRenderSnapshot().phase === 'MENU_ROOT'
          ) {
            pendingBattleHoverIdx = index;
          }
        },
        onSelectBattleSubmenu: (index) => {
          buttonActionTriggeredThisTick = true;
          pendingBattleHoverIdx = null;
          battleEngine.selectSubmenuIndex(index);
          input.clearAll();
        },
        onCancelBattleSubmenu: () => {
          buttonActionTriggeredThisTick = true;
          pendingBattleHoverIdx = null;
          input.setVirtualButton('CANCEL', true);
          input.setVirtualButton('CANCEL', false);
        },
        onConfirmTimingStrike: () => {
          buttonActionTriggeredThisTick = true;
          input.setVirtualButton('CONFIRM', true);
          input.setVirtualButton('CONFIRM', false);
        },
        onReturnToTitleFromEnding: () => {
          buttonActionTriggeredThisTick = true;
          dialogueCtrl.close();
          activeEnding = null;
          fsm.transition('TITLE_SCREEN');
          overworld.setAppMode('TITLE_SCREEN');
          audio.playTrack(activeSave.activeTapeId);
          currentShadesWord = 'YOLO';
          input.clearAll();
        },
        onDialogueTouchConfirm: () => {
          buttonActionTriggeredThisTick = true;
          input.setVirtualButton('CONFIRM', true);
          input.setVirtualButton('CONFIRM', false);
        },
        onOpenGuide: () => {
          buttonActionTriggeredThisTick = true;
          openGuide();
        },
        onCloseGuide: () => {
          buttonActionTriggeredThisTick = true;
          closeGuide();
        },
        onDialogueTouchCancel: () => {
          buttonActionTriggeredThisTick = true;
          input.setVirtualButton('CANCEL', true);
          input.setVirtualButton('CANCEL', false);
        },
      },
    );
  }

  const onShellPointerDown = (): void => {
    unlockAudioFromGesture();
  };
  const onShellKeyDown = (): void => {
    unlockAudioFromGesture();
  };
  appShell?.addEventListener('pointerdown', onShellPointerDown);
  doc.defaultView?.addEventListener('keydown', onShellKeyDown);

  syncShellAttributes();
  telemetry.attach(buildSnapshot(), debugHandlers);

  const ctx = canvasEl.getContext('2d');
  if (ctx !== null) {
    renderTitlePlaceholder(ctx);
  }
  uiShell.announceAria('UNDERFRESH // SIGNAL OVERFLOW. Title screen ready.');

  if (doc.defaultView !== null) {
    input.attach(doc.defaultView, canvasEl);
  }

  const syncFullUI = (stepMs: number): void => {
    syncShellAttributes();
    const snapshot = buildSnapshot();
    telemetry.updateSnapshot(snapshot);

    const mode = fsm.getMode();
    const battleSnap = mode === 'BATTLE' ? battleEngine.getRenderSnapshot() : null;
    const battleSubmenuOptions: readonly SubmenuOptionView[] =
      mode === 'BATTLE' ? battleEngine.getSubmenuOptions(activeSave) : [];

    const dialogueState: DialogueUIState =
      mode === 'BATTLE' && battleSnap !== null
        ? {
            open: battleDialogueText.length > 0 && battleSnap.phase === 'PLAYER_ACTION_RESOLVE',
            speaker: battleDialogueSpeaker,
            expression: null,
            shadeWord: snapshot.shadesWord,
            fullText: battleDialogueText,
            visibleText: battleDialogueText,
            isComplete: true,
            censoredCount: battleDialogueCensoredCount,
            uncensoredOverride: battleEngine.getExtendedSnapshot().uncensorOverride,
            pageIndex: 0,
            totalPages: 1,
            position: 'bottom',
          }
        : dialogueCtrl.getUIState();

    const dialogueSpans = mode === 'BATTLE' ? battleDialogueSpans : dialogueCtrl.getCurrentSpans();

    uiShell.syncExtended(
      {
        snapshot,
        save: activeSave,
        meta: activeMeta,
        dialogueState,
        dialogueSpans,
        renderer,
        toast: mixtapeToast,
        mixtapeDeckOpen,
        fannyPackOpen,
        boomboxFreqMhz: overworld.getBoomboxFrequency(),
        battleSnap,
        battleSubmenuOptions,
        battleHoverIdx: pendingBattleHoverIdx,
        activeEnding,
        howToPlayOpen,
        guideAvailable: canOpenGuideNow(),
        overworldHint: resolveOverworldHint(),
      },
      stepMs,
    );
  };

  syncFullUI(0);

  const loop = new GameLoop({
    onTick: (stepSec, tickCount) => {
      currentTick = tickCount;
      const stepMs = stepSec * 1000;
      const snap = input.getSnapshot();

      if (censorFlashTicks > 0) {
        censorFlashTicks -= 1;
      }
      if (shakeTicks > 0) {
        shakeTicks -= 1;
      }
      if (transitionKind !== 'NONE') {
        transitionElapsedMs += stepMs;
        if (transitionElapsedMs >= transitionDurationMs) {
          transitionKind = 'NONE';
          transitionElapsedMs = 0;
        }
      }
      if (mixtapeToast?.visible === true) {
        const nextRemaining = mixtapeToast.remainingMs - stepMs;
        if (nextRemaining <= 0) {
          mixtapeToast = { ...mixtapeToast, visible: false, remainingMs: 0 };
        } else {
          mixtapeToast = { ...mixtapeToast, remainingMs: nextRemaining };
        }
      }
      stepParticles(stepSec);

      const mode = fsm.getMode();

      if (howToPlayOpen) {
        if (
          snap.consumeJustPressed('PAUSE') ||
          snap.consumeJustPressed('CANCEL') ||
          snap.consumeJustPressed('HELP')
        ) {
          closeGuide();
        } else if (snap.consumeJustPressed('RIGHT')) {
          uiShell.getGuideView()?.cycleTab(1);
          audio.playSfx('SFX_MENU_MOVE');
        } else if (snap.consumeJustPressed('LEFT')) {
          uiShell.getGuideView()?.cycleTab(-1);
          audio.playSfx('SFX_MENU_MOVE');
        }
      } else if (mixtapeDeckOpen) {
        const activeTag = doc.activeElement?.tagName ?? '';
        const isFmInputFocused = activeTag === 'INPUT';
        const closeByKey =
          snap.consumeJustPressed('PAUSE') ||
          snap.consumeJustPressed('BOOMBOX') ||
          snap.consumeJustPressed('CANCEL') ||
          (!isFmInputFocused &&
            !buttonActionTriggeredThisTick &&
            snap.consumeJustPressed('CONFIRM'));
        if (closeByKey) {
          mixtapeDeckOpen = false;
          audio.playSfx('SFX_MENU_CANCEL');
          input.clearAll();
        }
      } else if (fannyPackOpen) {
        if (snap.consumeJustPressed('PAUSE') || snap.consumeJustPressed('CANCEL')) {
          fannyPackOpen = false;
          audio.playSfx('SFX_MENU_CANCEL');
          input.clearAll();
        }
      } else if (mode === 'TITLE_SCREEN') {
        const titleView = uiShell.getTitleScreenView();
        if (titleView !== null && titleView.getActiveResetDialog() !== null) {
          if (snap.consumeJustPressed('PAUSE') || snap.consumeJustPressed('CANCEL')) {
            titleView.closeResetDialog();
            audio.playSfx('SFX_MENU_CANCEL');
            input.clearAll();
          }
        } else {
          if (snap.consumeJustPressed('PAUSE')) {
            fsm.transition('SETTINGS_OVERLAY');
            audio.playSfx('SFX_MENU_CONFIRM');
            input.clearAll();
          } else if (snap.consumeJustPressed('HELP')) {
            openGuide();
          } else if (snap.consumeJustPressed('DOWN') || snap.consumeJustPressed('RIGHT')) {
            titleView?.moveSelection(1, () => audio.playSfx('SFX_MENU_MOVE'));
          } else if (snap.consumeJustPressed('UP') || snap.consumeJustPressed('LEFT')) {
            titleView?.moveSelection(-1, () => audio.playSfx('SFX_MENU_MOVE'));
          } else if (!buttonActionTriggeredThisTick && snap.consumeJustPressed('CONFIRM')) {
            titleView?.activateSelected();
            input.clearAll();
          }
        }
      } else if (mode === 'SETTINGS_OVERLAY' || mode === 'LORE_AND_MIXTAPE_ARCHIVE') {
        if (snap.consumeJustPressed('PAUSE')) {
          fsm.closeOverlay();
          overworld.setAppMode(fsm.getMode());
          audio.playSfx('SFX_MENU_CANCEL');
          input.clearAll();
        }
      } else if (mode === 'CAMP_MENU') {
        if (
          snap.consumeJustPressed('PAUSE') ||
          snap.consumeJustPressed('CANCEL') ||
          snap.consumeJustPressed('MENU')
        ) {
          fsm.transition('OVERWORLD');
          overworld.setAppMode('OVERWORLD');
          audio.playSfx('SFX_MENU_CANCEL');
          input.clearAll();
        }
      } else if (mode === 'HOST_INTRO' || mode === 'DIALOGUE') {
        const fx = dialogueCtrl.update(stepMs, snap, activeMeta.settings.textSpeed);
        applyDialogueEffects(fx);
      } else if (mode === 'ENDING_SEQUENCE') {
        if (dialogueCtrl.isOpen()) {
          const fx = dialogueCtrl.update(stepMs, snap, activeMeta.settings.textSpeed);
          applyDialogueEffects(fx);
        }
      } else if (mode === 'OVERWORLD') {
        if (snap.consumeJustPressed('MENU')) {
          fsm.transition('CAMP_MENU');
          overworld.setAppMode('CAMP_MENU');
          audio.playSfx('SFX_MENU_CONFIRM');
          input.clearAll();
        } else if (snap.consumeJustPressed('BOOMBOX')) {
          mixtapeDeckOpen = true;
          audio.playSfx('SFX_TAPE_SWAP');
          input.clearAll();
        } else if (snap.consumeJustPressed('PAUSE')) {
          fsm.transition('SETTINGS_OVERLAY');
          overworld.setAppMode('SETTINGS_OVERLAY');
          audio.playSfx('SFX_MENU_CONFIRM');
          input.clearAll();
        } else if (snap.consumeJustPressed('HELP')) {
          openGuide();
        } else {
          const wRes = overworld.update(stepSec, snap, activeSave, 'OVERWORLD');
          if (wRes.sfxEvents.length > 0) {
            playSfxList(wRes.sfxEvents);
          }
          if (wRes.shadeEvent !== undefined) {
            currentShadesWord = sanitizeShadeForRoom(wRes.shadeEvent);
          }

          const pState = overworld.getPlayerState();
          if (!activeMeta.settings.reducedMotion) {
            if (pState.moveState === 'SKATE_CRUISE' || pState.moveState === 'RAIL_GRIND') {
              if (tickCount % 5 === 0) {
                spawnParticles('SKATE_SPARK', pState.x, pState.y + 10, 2, '#00f5d4');
              }
            } else if (activeSave.roomId === 'ROOM_DAD_PORCH' && tickCount % 22 === 0) {
              spawnParticles(
                'FIREFLY',
                rng.rangeFloat(80, 560),
                rng.rangeFloat(80, 400),
                1,
                '#ffbe76',
              );
            } else if (activeSave.roomId === 'ROOM_ANTI_VOID' && tickCount % 14 === 0) {
              spawnParticles('GLITCH_SNOW', rng.rangeFloat(20, 620), 20, 1, '#ff3cac');
            }
          }

          if (wRes.roomChanged !== undefined) {
            const rc = wRes.roomChanged;
            startCanvasTransition(rc.transitionKind === 'AMBER' ? 'FADE_AMBER' : 'POOF');
            spawnParticles('FRESH_POOF', rc.spawn.x, rc.spawn.y, 8, '#00f5d4', 'FRESH POOF!');
            if (rc.to === 'ROOM_DAD_PORCH') {
              activeSave.dadState.discovered = true;
              activeSave.flags.porchUnlocked = true;
              if (!activeSave.unlockedTapes.includes('TAPE_05_PORCH_LIGHT')) {
                activeSave.unlockedTapes.push('TAPE_05_PORCH_LIGHT');
              }
              activeSave.activeTapeId = 'TAPE_05_PORCH_LIGHT';
              audio.playTrack('TAPE_05_PORCH_LIGHT');
              censorFlashTicks = 0;
              if (currentShadesWord === '[STATIC]') {
                currentShadesWord = activeSave.dadState.hasPolaroid ? 'LUVU' : 'REAL';
              }
            }
          }

          if (wRes.tapeUnlocked !== undefined) {
            const tMeta = MIXTAPES[wRes.tapeUnlocked];
            mixtapeToast = {
              tapeId: wRes.tapeUnlocked,
              title: tMeta.title,
              visible: true,
              remainingMs: 3000,
            };
          }

          if (wRes.saveStarTriggered === true) {
            activeSave.hp = activeSave.maxHp;
            saveManager.saveGame(activeSave);
            saveExists = true;
            uiShell.announceAria('Rad-Point SAVE Star reached. HP restored and saved!');
          }

          if (wRes.dadHangoutTrigger === true) {
            porchVisitIncrementedThisSession = false;
            overworldFreezeFromPorchHangout = true;
            fsm.transition('DAD_PORCH_HANGOUT');
            overworld.setAppMode('DAD_PORCH_HANGOUT');
            currentShadesWord = sanitizeShadeForRoom(
              activeSave.dadState.hasPolaroid ? 'LUVU' : 'REAL',
            );
            audio.playSfx('SFX_MENU_CONFIRM');
            input.clearAll();
          } else if (wRes.endingTriggered !== undefined) {
            enterEndingSequence(ENDINGS[wRes.endingTriggered]);
          } else if (wRes.encounterTrigger !== undefined) {
            startBattleWithEnemy(wRes.encounterTrigger.enemyId);
          } else if (wRes.dialogueTrigger !== undefined) {
            const trig = wRes.dialogueTrigger;
            if (
              trig.scriptId === 'dlg_snowdin_dead_channel_post' ||
              trig.scriptId === 'dlg_alley_radio_post'
            ) {
              mixtapeDeckOpen = true;
              const fmHint =
                'Static hisses near 89.4 FM! Tune the Boombox dial between 87.5 and 108.0 MHz.';
              uiShell.setMixtapeStatus(fmHint);
              uiShell.announceAria(fmHint);
              audio.playSfx('SFX_TUNER_STATIC');
              input.clearAll();
            } else if (
              trig.scriptId === 'dlg_fanny_pack' ||
              trig.scriptId === 'dlg_porch_gear_crate'
            ) {
              fannyPackOpen = true;
              uiShell.announceAria('Dimensional Fanny Pack opened.');
              input.clearAll();
            } else {
              const script = getWorldDialogueScript(trig.scriptId);
              const beats: readonly DialogueBeat[] = script?.beats ?? [
                {
                  id: trig.scriptId,
                  speaker: trig.speaker,
                  expression: 'neutral',
                  shadeWord: 'COOL',
                  text: '* (Nothing out of the ordinary here, brah.)',
                },
              ];
              overworldFreezeFromPorchHangout = false;
              fsm.transition('DIALOGUE');
              overworld.setAppMode('DIALOGUE');
              const fx = dialogueCtrl.start(
                {
                  beats,
                  roomId: activeSave.roomId,
                  anchorScreenY: trig.anchorScreenY,
                  porchVisit3Active:
                    activeSave.roomId === 'ROOM_DAD_PORCH' &&
                    (porchVisit3Uncensored || activeSave.dadState.hasPolaroid),
                  onComplete: () => {
                    fsm.transition('OVERWORLD');
                    overworld.setAppMode('OVERWORLD');
                    input.clearAll();
                  },
                },
                activeMeta.settings.textSpeed,
              );
              applyDialogueEffects(fx);
              input.clearAll();
            }
          }
        }
      } else if (mode === 'BATTLE_TRANSITION') {
        const t = fsm.tick(stepSec);
        transitionFlashPhase = t.flashPhase;
        if (t.autoTransitionedToBattle) {
          overworld.setAppMode('BATTLE');
          transitionKind = 'NONE';
        }
      } else if (mode === 'BATTLE') {
        if (snap.isJustPressed('LEFT') || snap.isJustPressed('RIGHT')) {
          pendingBattleHoverIdx = null;
        }
        if (pendingBattleHoverIdx !== null) {
          const bSnapPre = battleEngine.getRenderSnapshot();
          const bExtPre = battleEngine.getExtendedSnapshot();
          if (bSnapPre.phase === 'MENU_ROOT' && bExtPre.phaseInputLockMs <= 0) {
            if (bSnapPre.menuCursor === pendingBattleHoverIdx) {
              pendingBattleHoverIdx = null;
            } else if (pendingBattleHoverIdx > bSnapPre.menuCursor) {
              input.setVirtualButton('RIGHT', true);
              input.setVirtualButton('RIGHT', false);
            } else {
              input.setVirtualButton('LEFT', true);
              input.setVirtualButton('LEFT', false);
            }
          }
        }

        const preSnap = input.getSnapshot();
        const bRes = battleEngine.update(stepSec, preSnap, activeSave, rng);
        const bExt = battleEngine.getExtendedSnapshot();

        if (bRes.sfxEvents.length > 0) {
          playSfxList(bRes.sfxEvents);
        }
        if (bRes.sfxEvents.includes('SFX_HURT') || bRes.sfxEvents.includes('SFX_CRIT')) {
          shakeTicks = 10;
        }
        if (bRes.shadeEvent !== undefined) {
          currentShadesWord = sanitizeShadeForRoom(bRes.shadeEvent);
        }

        if (bRes.dialogueLines !== undefined && bRes.dialogueLines.length > 0) {
          lastBattleMenuText = bExt.menuText;
          const joined = bRes.dialogueLines.join(' ');
          const censorRes = radCensor(joined, {
            roomId: activeSave.roomId,
            speakerId: bExt.speechSpeaker,
            trustLevel: bExt.uncensorOverride ? 3 : 0,
            uncensorOverride: bExt.uncensorOverride,
            censorProfanity: true,
            maskEmotions: !bExt.uncensorOverride,
          });
          battleDialogueText = censorRes.text;
          battleDialogueSpans = censorRes.spans;
          battleDialogueCensoredCount = censorRes.censoredCount;
          battleDialogueSpeaker = bExt.speechSpeaker;
          if (censorRes.censoredCount > 0) {
            playSfxList(censorRes.sfxEvents);
            censorFlashTicks = 12;
          }
          uiShell.announceAria(censorRes.text);
        } else if (bExt.menuText !== lastBattleMenuText) {
          lastBattleMenuText = bExt.menuText;
          const censorRes = radCensor(bExt.menuText, {
            roomId: activeSave.roomId,
            trustLevel: bExt.uncensorOverride ? 3 : 0,
            uncensorOverride: bExt.uncensorOverride,
            censorProfanity: true,
            maskEmotions: !bExt.uncensorOverride,
          });
          uiShell.announceAria(censorRes.text);
          if (bRes.phase === 'PLAYER_ACTION_RESOLVE') {
            battleDialogueText = censorRes.text;
            battleDialogueSpans = censorRes.spans;
            battleDialogueCensoredCount = censorRes.censoredCount;
            battleDialogueSpeaker = bExt.speechSpeaker;
          }
        }

        if (lastBattlePhase !== 'PLAYER_ACTION_RESOLVE' && bRes.phase === 'PLAYER_ACTION_RESOLVE') {
          if (battleDialogueText.length === 0) {
            const censorRes = radCensor(bExt.menuText, {
              roomId: activeSave.roomId,
              trustLevel: bExt.uncensorOverride ? 3 : 0,
              uncensorOverride: bExt.uncensorOverride,
              censorProfanity: true,
              maskEmotions: !bExt.uncensorOverride,
            });
            battleDialogueText = censorRes.text;
            battleDialogueSpans = censorRes.spans;
            battleDialogueCensoredCount = censorRes.censoredCount;
            battleDialogueSpeaker = bExt.speechSpeaker;
          }
        } else if (bRes.phase === 'MENU_ROOT' || bRes.phase === 'ENEMY_BULLET_WAVE') {
          battleDialogueText = '';
          battleDialogueSpans = [];
          battleDialogueCensoredCount = 0;
        }
        lastBattlePhase = bRes.phase;

        if (bRes.outcome === 'VICTORY_SPARE' || bRes.outcome === 'VICTORY_BONK') {
          activeSave.flags[`defeated_${bExt.enemyId}`] = true;
          battleDialogueText = '';
          battleDialogueSpans = [];
          const victoryMsg =
            bRes.outcome === 'VICTORY_SPARE'
              ? `YOU WON! Spared ${bExt.enemyName}! Style ${activeSave.styleScore}.`
              : `YOU WON! Bonked ${bExt.enemyName}! EXP up.`;
          uiShell.announceAria(victoryMsg);
          fsm.transition('OVERWORLD');
          overworld.setAppMode('OVERWORLD');
          audio.playTrack(activeSave.activeTapeId);
          input.clearAll();
        } else if (bRes.outcome === 'FLED') {
          battleDialogueText = '';
          battleDialogueSpans = [];
          uiShell.announceAria('Skated away safely!');
          fsm.transition('OVERWORLD');
          overworld.setAppMode('OVERWORLD');
          audio.playTrack(activeSave.activeTapeId);
          input.clearAll();
        } else if (bRes.outcome === 'FINAL_RESOLVED') {
          const ending = battleEngine.evaluateClimaxEnding(activeSave);
          enterEndingSequence(ending);
        } else if (bRes.outcome === 'DEFEAT_HP_ZERO' || bRes.phase === 'SOUL_SHATTER') {
          if (soulShatterCountdownMs < 0) {
            audio.stopTrack();
            spawnParticles('SOUL_SHARD', bRes.soulPos.x, bRes.soulPos.y, 8, '#ff0000');
            soulShatterCountdownMs = 420;
          } else {
            soulShatterCountdownMs -= stepMs;
            if (soulShatterCountdownMs <= 0) {
              soulShatterCountdownMs = -1;
              battleDialogueText = '';
              battleDialogueSpans = [];
              fsm.transition('GAME_OVER');
              overworld.setAppMode('GAME_OVER');
              uiShell.announceAria('Game Over. Stay Fresh and reload your last save.');
              input.clearAll();
            }
          }
        }
      }

      buttonActionTriggeredThisTick = false;
      input.advanceFrame(stepMs);
      syncFullUI(stepMs);
    },
    onRender: () => {
      if (ctx !== null) {
        renderer.renderFrame(ctx, buildRenderViewState());
      }
    },
  });
  loop.start();

  return {
    fsm,
    loop,
    input,
    rng,
    saveManager,
    telemetry,
    destroy: () => {
      loop.stop();
      input.detach();
      appShell?.removeEventListener('pointerdown', onShellPointerDown);
      doc.defaultView?.removeEventListener('keydown', onShellKeyDown);
      uiShell.unmount();
      audio.dispose();
      telemetry.detach();
    },
  };
}

if (import.meta.env.MODE !== 'test' && typeof document !== 'undefined') {
  bootApp(document);
}
