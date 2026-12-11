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

import type {
  EnemyId,
  FreshDebugBridge,
  FreshStateSnapshot,
  ItemId,
  RoomId,
  SaveData,
} from './types/game.js';
import {
  AppStateMachine,
  GameLoop,
  InputManager,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_INVENTORY_SLOTS,
  SaveManager,
  SeededRNG,
  TAPE_IDS,
  TelemetryBridge,
  createDefaultSaveData,
  isKeyItemId,
} from './engine/index.js';

export interface BootHandle {
  fsm: AppStateMachine;
  loop: GameLoop;
  input: InputManager;
  rng: SeededRNG;
  saveManager: SaveManager;
  telemetry: TelemetryBridge;
  destroy: () => void;
}

const ENEMY_BASE_MAX_HP: Readonly<Record<EnemyId, number>> = {
  ENEMY_SKATER_MOLDSMAL: 36,
  ENEMY_HYPER_FURBY: 65,
  ENEMY_DJ_BLOOK: 80,
  ENEMY_ERROR_SANS: 120,
  ENEMY_TRUE_FRESH: 180,
};

function resolveThemeForRoom(roomId: RoomId): string {
  if (roomId === 'ROOM_DAD_PORCH') {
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

  // Fresh silhouette + 90s collar + YOLO shades emblem
  ctx.fillStyle = '#8a2be2';
  ctx.fillRect(256, 212, 128, 92);
  ctx.fillStyle = '#00f5d4';
  ctx.fillRect(264, 220, 40, 84);
  ctx.fillStyle = '#ff3cac';
  ctx.fillRect(336, 220, 40, 84);

  // Backwards cap & skull
  ctx.fillStyle = '#ff3cac';
  ctx.fillRect(272, 114, 96, 26);
  ctx.fillStyle = '#00f5d4';
  ctx.fillRect(352, 124, 34, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(276, 136, 88, 74);

  // YOLO sunglasses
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

  // Grin
  ctx.fillStyle = '#0b0714';
  ctx.fillRect(292, 190, 56, 8);

  // Title header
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
  const uiOverlay = doc.getElementById('ui-overlay');
  const liveRegion = doc.getElementById('sr-live-region');

  const saveManager = new SaveManager();
  const metaResult = saveManager.loadMeta();
  const saveResult = saveManager.loadSave();

  const activeMeta = metaResult.data;
  const saveExists = saveResult.data !== null;
  const corruptedRecovered = saveResult.recoveredFromCorruption;
  const activeSave: SaveData = saveResult.data ?? createDefaultSaveData();

  const rng = new SeededRNG();
  const input = new InputManager();
  const fsm = new AppStateMachine('BOOT');
  const telemetry = new TelemetryBridge(doc.defaultView ?? undefined);

  fsm.transition('TITLE_SCREEN');

  let currentTick = 0;
  let battleState: FreshStateSnapshot['battle'] = {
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

  const syncShellAttributes = (): void => {
    if (appShell === null) {
      return;
    }
    appShell.dataset.theme = resolveThemeForRoom(activeSave.roomId);
    appShell.dataset.crt = activeMeta.settings.crt ? 'on' : 'off';
    appShell.dataset.reducedMotion = activeMeta.settings.reducedMotion ? 'on' : 'off';
    appShell.dataset.mercyColor = activeMeta.settings.spareColor;
    appShell.dataset.touchControls = activeMeta.settings.touchControls;
  };

  const buildSnapshot = (): FreshStateSnapshot => ({
    appMode: fsm.getMode(),
    roomId: activeSave.roomId,
    tick: currentTick,
    seed: rng.getSeed(),
    player: {
      x: activeSave.x,
      y: activeSave.y,
      facing: activeSave.facing,
      moveState: 'WALK_IDLE',
      hp: activeSave.hp,
      maxHp: activeSave.maxHp,
      lv: activeSave.lv,
      styleScore: activeSave.styleScore,
      isSkating: false,
    },
    shadesWord: 'YOLO',
    dialogue: {
      open: false,
      speaker: null,
      text: '',
      censoredCount: 0,
      uncensoredOverride: false,
    },
    battle: {
      ...battleState,
      soulPos: { ...battleState.soulPos },
    },
    audio: {
      unlocked: false,
      contextState: 'uninitialized',
      currentTrackId: null,
      currentTime: 0,
      analyserEnergy: 0,
      muted: activeMeta.settings.muted,
      lastSfxId: null,
    },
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
  });

  const debugHandlers: FreshDebugBridge = {
    setSeed: (seed: number): void => {
      rng.setSeed(seed);
      telemetry.updateSnapshot(buildSnapshot());
    },
    warp: (roomId: RoomId, x?: number, y?: number): void => {
      activeSave.roomId = roomId;
      activeSave.x = x ?? 320;
      activeSave.y = y ?? 240;
      syncShellAttributes();
      telemetry.updateSnapshot(buildSnapshot());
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
      const maxHp = ENEMY_BASE_MAX_HP[enemyId];
      battleState = {
        active: true,
        phase: 'INTRO_TWEEN',
        enemyId,
        enemyHp: maxHp,
        enemyMaxHp: maxHp,
        enemyMercy: 0,
        canSpare: false,
        soulMode: 'RED',
        soulPos: { x: 320, y: 315 },
        waveActive: false,
        karma: 0,
      };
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

  syncShellAttributes();
  telemetry.attach(buildSnapshot(), debugHandlers);

  const ctx = canvasEl.getContext('2d');
  if (ctx !== null) {
    renderTitlePlaceholder(ctx);
  }

  if (uiOverlay !== null) {
    const banner = doc.createElement('div');
    banner.className = 'm1-title-banner';
    banner.dataset.testid = 'title-status-banner';
    banner.textContent = saveExists
      ? 'SIGNAL LOCKED // SAVE READY — CONTINUE OR NEW GAME'
      : 'SIGNAL READY // PRESS ENTER OR CLICK TO TUNE IN';
    uiOverlay.replaceChildren(banner);
  }

  if (liveRegion !== null) {
    liveRegion.textContent = 'UNDERFRESH // SIGNAL OVERFLOW. Title screen ready.';
  }

  if (doc.defaultView !== null) {
    input.attach(doc.defaultView, canvasEl);
  }

  const loop = new GameLoop({
    onTick: (stepSec, tickCount) => {
      currentTick = tickCount;
      input.advanceFrame(stepSec * 1000);
      telemetry.updateSnapshot(buildSnapshot());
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
      telemetry.detach();
    },
  };
}

if (import.meta.env.MODE !== 'test' && typeof document !== 'undefined') {
  bootApp(document);
}
