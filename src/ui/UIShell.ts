import type { SubmenuOptionView } from '../combat/BattleEngine.js';
import type { InputManager } from '../engine/InputManager.js';
import type { BattleMenuButton, BattleRenderSnapshot } from '../types/combat.js';
import type { FreshStateSnapshot, MetaData, SaveData, SettingsData } from '../types/game.js';
import type { CensorSpan, EndingDefinition } from '../types/lore.js';
import type { IRenderer } from '../types/render.js';
import type { DialogueUIState, IUIShell, MixtapeToast, UIActionCallbacks } from '../types/ui.js';
import { MIXTAPES } from '../lore/items.js';
import { BattleUIView, DadPorchOverlayView } from './BattleAndPorchUI.js';
import { CampMenuView, FannyPackOverlayView } from './CampAndStorage.js';
import { DialogueBoxView } from './DialogueBox.js';
import { HowToPlayOverlayView } from './HowToPlayOverlay.js';
import { LoreArchiveView, MixtapeDeckView, MixtapeToastView } from './MixtapeAndArchive.js';
import { ModalFocusManager } from './ModalFocusManager.js';
import {
  EndingOverlayView,
  GameOverOverlayView,
  SettingsOverlayView,
  TitleScreenView,
} from './TitleAndSettings.js';
import { TouchControlsView, shouldShowTouchControls } from './TouchControls.js';

export interface ExtendedUICallbacks extends UIActionCallbacks {
  onOpenJukebox: () => void;
  onConfirmReset: () => void;
  onTitleMoveSelection: () => void;
  onCampUseOrSelectItem: (index: number) => void;
  onCampDropItem: (index: number) => void;
  onCampOpenMixtapeDeck: () => void;
  onFannyStash: (index: number) => void;
  onFannyWithdraw: (index: number) => void;
  onCloseFannyPack: () => void;
  onCloseMixtapeDeck: () => void;
  onTuneFm: (freqMhz: number) => void;
  onSelectBattleRoot: (button: BattleMenuButton) => void;
  onHoverBattleRoot: (index: number) => void;
  onSelectBattleSubmenu: (index: number) => void;
  onCancelBattleSubmenu: () => void;
  onConfirmTimingStrike: () => void;
  onReturnToTitleFromEnding: () => void;
  onDialogueTouchConfirm: () => void;
  onDialogueTouchCancel: () => void;
  onOpenGuide: () => void;
  onCloseGuide: () => void;
}

export interface ExtendedSyncContext {
  snapshot: FreshStateSnapshot;
  save: SaveData;
  meta: MetaData;
  dialogueState: DialogueUIState;
  dialogueSpans: readonly CensorSpan[];
  renderer: IRenderer | null;
  toast: MixtapeToast | null;
  mixtapeDeckOpen: boolean;
  fannyPackOpen: boolean;
  boomboxFreqMhz: number;
  battleSnap: BattleRenderSnapshot | null;
  battleSubmenuOptions: readonly SubmenuOptionView[];
  battleHoverIdx: number | null;
  activeEnding: EndingDefinition | null;
  howToPlayOpen: boolean;
  /** Whether the HUD "? GUIDE" button may be used right now. */
  guideAvailable: boolean;
  /** Subtle non-blocking overworld control hint (null hides it). */
  overworldHint: string | null;
}

export class UIShell implements IUIShell {
  private doc: Document | null = null;
  private root: HTMLElement | null = null;
  private topBarEl: HTMLElement | null = null;
  private liveRegionEl: HTMLElement | null = null;

  private readonly focusManager = new ModalFocusManager();
  private readonly touchControls = new TouchControlsView();

  private titleView: TitleScreenView | null = null;
  private settingsView: SettingsOverlayView | null = null;
  private campView: CampMenuView | null = null;
  private fannyPackView: FannyPackOverlayView | null = null;
  private mixtapeView: MixtapeDeckView | null = null;
  private toastView: MixtapeToastView | null = null;
  private archiveView: LoreArchiveView | null = null;
  private battleView: BattleUIView | null = null;
  private dadPorchView: DadPorchOverlayView | null = null;
  private gameOverView: GameOverOverlayView | null = null;
  private endingView: EndingOverlayView | null = null;
  private dialogueView: DialogueBoxView | null = null;
  private guideView: HowToPlayOverlayView | null = null;
  private hudGuideBtn: HTMLButtonElement | null = null;
  private topStripHost: HTMLDivElement | null = null;
  private overworldHintEl: HTMLDivElement | null = null;

  private topBarSignature = '';
  private transientToastTimerMs = 0;
  private transientToastMsg = '';
  private transientNoticeEl: HTMLDivElement | null = null;

  private extCallbacks: ExtendedUICallbacks | null = null;

  public mountWithRuntime(
    doc: Document,
    overlayRoot: HTMLElement,
    topBarEl: HTMLElement | null,
    liveRegionEl: HTMLElement | null,
    touchContainerEl: HTMLElement | null,
    canvasEl: HTMLElement | null,
    input: InputManager,
    callbacks: ExtendedUICallbacks,
  ): void {
    this.unmount();
    this.doc = doc;
    this.root = overlayRoot;
    this.topBarEl = topBarEl;
    this.liveRegionEl = liveRegionEl;
    this.extCallbacks = callbacks;

    this.titleView = new TitleScreenView(doc, {
      onNewGame: callbacks.onNewGame,
      onContinue: callbacks.onContinue,
      onOpenJukebox: callbacks.onOpenJukebox,
      onOpenArchive: callbacks.onOpenArchive,
      onOpenSettings: callbacks.onOpenSettings,
      onConfirmReset: callbacks.onConfirmReset,
      onMoveSelection: callbacks.onTitleMoveSelection,
      onOpenGuide: callbacks.onOpenGuide,
    });

    this.settingsView = new SettingsOverlayView(doc, {
      onUpdateSettings: callbacks.onUpdateSettings,
      onClose: callbacks.onCloseOverlay,
      onOpenGuide: callbacks.onOpenGuide,
    });

    this.campView = new CampMenuView(doc, {
      onUseOrSelectItem: callbacks.onCampUseOrSelectItem,
      onDropItem: callbacks.onCampDropItem,
      onOpenArchive: callbacks.onOpenArchive,
      onOpenMixtapeDeck: callbacks.onCampOpenMixtapeDeck,
      onClose: callbacks.onCloseOverlay,
    });

    this.fannyPackView = new FannyPackOverlayView(doc, {
      onStash: callbacks.onFannyStash,
      onWithdraw: callbacks.onFannyWithdraw,
      onClose: callbacks.onCloseFannyPack,
    });

    this.mixtapeView = new MixtapeDeckView(doc, {
      onSelectTape: callbacks.onSelectTape,
      onTuneFm: callbacks.onTuneFm,
      onClose: callbacks.onCloseMixtapeDeck,
    });

    this.toastView = new MixtapeToastView(doc);

    this.archiveView = new LoreArchiveView(doc, {
      onSelectTape: callbacks.onSelectTape,
      onClose: callbacks.onCloseOverlay,
    });

    this.battleView = new BattleUIView(doc, {
      onSelectRootButton: callbacks.onSelectBattleRoot,
      onHoverRootButton: callbacks.onHoverBattleRoot,
      onSelectSubmenuIndex: callbacks.onSelectBattleSubmenu,
      onCancelSubmenu: callbacks.onCancelBattleSubmenu,
      onConfirmTimingStrike: callbacks.onConfirmTimingStrike,
    });

    this.dadPorchView = new DadPorchOverlayView(doc, callbacks.onDadMenuAction);
    this.gameOverView = new GameOverOverlayView(doc, callbacks.onReloadLastSave);
    this.endingView = new EndingOverlayView(doc, callbacks.onReturnToTitleFromEnding);
    this.dialogueView = new DialogueBoxView(doc, {
      onTouchConfirm: callbacks.onDialogueTouchConfirm,
      onTouchCancel: callbacks.onDialogueTouchCancel,
    });

    this.transientNoticeEl = doc.createElement('div');
    this.transientNoticeEl.className = 'mixtape-toast';
    this.transientNoticeEl.hidden = true;

    this.guideView = new HowToPlayOverlayView(doc, { onClose: callbacks.onCloseGuide });

    this.overworldHintEl = doc.createElement('div');
    this.overworldHintEl.className = 'overworld-hint';
    this.overworldHintEl.dataset.testid = 'overworld-hint-bar';
    this.overworldHintEl.setAttribute('aria-hidden', 'true');

    if (topBarEl !== null) {
      this.topStripHost = doc.createElement('div');
      this.topStripHost.className = 'top-strip-host';
      this.hudGuideBtn = doc.createElement('button');
      this.hudGuideBtn.type = 'button';
      this.hudGuideBtn.className = 'fresh-btn hud-guide-btn';
      this.hudGuideBtn.dataset.testid = 'btn-hud-guide';
      this.hudGuideBtn.setAttribute('aria-haspopup', 'dialog');
      this.hudGuideBtn.title = 'How to Play [H]';
      this.hudGuideBtn.textContent = '? GUIDE [H]';
      this.hudGuideBtn.hidden = true;
      this.hudGuideBtn.addEventListener('click', () => {
        callbacks.onOpenGuide();
      });
      topBarEl.replaceChildren(this.topStripHost, this.hudGuideBtn);
    }

    overlayRoot.replaceChildren();

    if (touchContainerEl !== null) {
      this.touchControls.mount(doc, touchContainerEl, input, callbacks.onUnlockAudioGesture);
    }

    if (doc.defaultView !== null) {
      this.focusManager.attach(doc.defaultView, doc, overlayRoot, canvasEl);
    }
  }

  public mount(root: HTMLElement, callbacks: UIActionCallbacks): void {
    const doc = root.ownerDocument;
    this.doc = doc;
    this.root = root;
    this.extCallbacks = {
      ...callbacks,
      onOpenJukebox: callbacks.onOpenArchive,
      onConfirmReset: callbacks.onResetGame,
      onTitleMoveSelection: () => undefined,
      onCampUseOrSelectItem: () => undefined,
      onCampDropItem: () => undefined,
      onCampOpenMixtapeDeck: () => undefined,
      onFannyStash: () => undefined,
      onFannyWithdraw: () => undefined,
      onCloseFannyPack: callbacks.onCloseOverlay,
      onCloseMixtapeDeck: callbacks.onCloseOverlay,
      onTuneFm: () => undefined,
      onSelectBattleRoot: () => undefined,
      onHoverBattleRoot: () => undefined,
      onSelectBattleSubmenu: () => undefined,
      onCancelBattleSubmenu: () => undefined,
      onConfirmTimingStrike: () => undefined,
      onReturnToTitleFromEnding: callbacks.onCloseOverlay,
      onDialogueTouchConfirm: () => undefined,
      onDialogueTouchCancel: () => undefined,
      onOpenGuide: () => undefined,
      onCloseGuide: () => undefined,
    };
  }

  public sync(
    snapshot: FreshStateSnapshot,
    settings: SettingsData,
    dialogueState: DialogueUIState,
    toast: MixtapeToast | null,
  ): void {
    if (this.doc === null) {
      return;
    }
    this.setMounted(this.toastView?.getElement() ?? null, toast?.visible === true);
    this.toastView?.sync(toast);
    this.setMounted(
      this.settingsView?.getElement() ?? null,
      snapshot.appMode === 'SETTINGS_OVERLAY',
    );
    this.settingsView?.sync(this.doc, snapshot.appMode === 'SETTINGS_OVERLAY', settings);
    this.setMounted(this.dialogueView?.getElement() ?? null, dialogueState.open);
    this.dialogueView?.sync(
      this.doc,
      dialogueState,
      [],
      null,
      snapshot.tick,
      snapshot.appMode === 'BATTLE' ? 'BATTLE' : 'WORLD',
      false,
    );
  }

  public syncExtended(ctx: ExtendedSyncContext, stepMs: number): void {
    if (this.doc === null) {
      return;
    }

    const win = this.doc.defaultView;
    const isTouchMode = shouldShowTouchControls(ctx.meta.settings.touchControls, win);

    if (this.transientToastTimerMs > 0 && this.transientNoticeEl !== null) {
      this.transientToastTimerMs = Math.max(0, this.transientToastTimerMs - stepMs);
      if (this.transientToastTimerMs <= 0) {
        this.transientNoticeEl.hidden = true;
        this.setMounted(this.transientNoticeEl, false);
      } else {
        this.transientNoticeEl.hidden = false;
        this.transientNoticeEl.textContent = this.transientToastMsg;
        this.setMounted(this.transientNoticeEl, true);
      }
    }

    this.syncTopBar(ctx);

    const isTitle = ctx.snapshot.appMode === 'TITLE_SCREEN';
    const isSettings = ctx.snapshot.appMode === 'SETTINGS_OVERLAY';
    const isCamp = ctx.snapshot.appMode === 'CAMP_MENU';
    const isArchive = ctx.snapshot.appMode === 'LORE_AND_MIXTAPE_ARCHIVE';
    const isBattle = ctx.snapshot.appMode === 'BATTLE';
    const isGameOver = ctx.snapshot.appMode === 'GAME_OVER';
    const isEnding = ctx.snapshot.appMode === 'ENDING_SEQUENCE';
    const showDadMenu = ctx.snapshot.appMode === 'DAD_PORCH_HANGOUT' && !ctx.dialogueState.open;
    const showToast = ctx.toast?.visible === true;

    this.setMounted(this.titleView?.getElement() ?? null, isTitle);
    this.titleView?.sync(ctx.snapshot, ctx.meta);

    this.setMounted(this.endingView?.getElement() ?? null, isEnding && ctx.activeEnding !== null);
    this.endingView?.sync(isEnding, ctx.activeEnding, ctx.dialogueState.open);

    this.setMounted(this.battleView?.getElement() ?? null, isBattle && ctx.battleSnap !== null);
    this.battleView?.sync(
      this.doc,
      isBattle,
      ctx.battleSnap,
      ctx.battleSubmenuOptions,
      ctx.meta.settings.spareColor,
      ctx.battleHoverIdx,
      isTouchMode,
    );

    this.setMounted(this.dadPorchView?.getElement() ?? null, showDadMenu);
    this.dadPorchView?.sync(showDadMenu, ctx.save);

    const dialogueModeContext: 'WORLD' | 'BATTLE' | 'ENDING' = isBattle
      ? 'BATTLE'
      : isEnding
        ? 'ENDING'
        : 'WORLD';
    this.setMounted(
      this.dialogueView?.getElement() ?? null,
      ctx.dialogueState.open && ctx.dialogueState.speaker !== null,
    );
    this.dialogueView?.sync(
      this.doc,
      ctx.dialogueState,
      ctx.dialogueSpans,
      ctx.renderer,
      ctx.snapshot.tick,
      dialogueModeContext,
      isTouchMode,
    );

    this.setMounted(this.campView?.getElement() ?? null, isCamp);
    this.campView?.sync(this.doc, isCamp, ctx.save);

    this.setMounted(this.fannyPackView?.getElement() ?? null, ctx.fannyPackOpen);
    this.fannyPackView?.sync(this.doc, ctx.fannyPackOpen, ctx.save);

    this.setMounted(this.mixtapeView?.getElement() ?? null, ctx.mixtapeDeckOpen);
    this.mixtapeView?.sync(this.doc, ctx.mixtapeDeckOpen, ctx.save, ctx.boomboxFreqMhz);

    this.setMounted(this.archiveView?.getElement() ?? null, isArchive);
    this.archiveView?.sync(this.doc, isArchive, ctx.save, ctx.meta);

    this.setMounted(this.settingsView?.getElement() ?? null, isSettings);
    this.settingsView?.sync(this.doc, isSettings, ctx.meta.settings);

    this.setMounted(this.gameOverView?.getElement() ?? null, isGameOver);
    this.gameOverView?.sync(isGameOver);

    this.setMounted(this.toastView?.getElement() ?? null, showToast);
    this.toastView?.sync(ctx.toast);

    this.setMounted(this.guideView?.getElement() ?? null, ctx.howToPlayOpen);
    this.guideView?.sync(ctx.howToPlayOpen);

    if (this.hudGuideBtn !== null) {
      this.hudGuideBtn.hidden = !ctx.guideAvailable;
    }
    if (this.overworldHintEl !== null) {
      const hint = ctx.howToPlayOpen ? null : ctx.overworldHint;
      if (hint !== null && this.overworldHintEl.textContent !== hint) {
        this.overworldHintEl.textContent = hint;
      }
      this.setMounted(this.overworldHintEl, hint !== null);
    }

    const activeDialog = this.resolveActiveDialog(ctx);
    this.focusManager.syncActiveDialog(activeDialog);

    const hideTouchForFullModal =
      isCamp ||
      isSettings ||
      isArchive ||
      ctx.mixtapeDeckOpen ||
      ctx.fannyPackOpen ||
      ctx.howToPlayOpen;
    this.touchControls.sync(ctx.meta.settings.touchControls, win, hideTouchForFullModal);
  }

  private setMounted(el: HTMLElement | null, shouldMount: boolean): void {
    if (el === null || this.root === null) {
      return;
    }
    if (shouldMount) {
      if (el.parentElement !== this.root) {
        this.root.append(el);
      }
    } else if (el.parentElement === this.root) {
      el.remove();
    }
  }

  public setArchiveDefaultTab(tab: 'CHARACTERS' | 'SHADES' | 'ITEMS' | 'ENDINGS'): void {
    this.archiveView?.setDefaultTab(tab);
  }

  public setCampStatus(message: string): void {
    this.campView?.setStatus(message);
  }

  public setMixtapeStatus(message: string): void {
    this.mixtapeView?.setStatus(message);
  }

  public setMixtapeFrequency(freqMhz: number): void {
    this.mixtapeView?.setFrequencyValue(freqMhz);
  }

  public getTitleScreenView(): TitleScreenView | null {
    return this.titleView;
  }

  public getGuideView(): HowToPlayOverlayView | null {
    return this.guideView;
  }

  public announceAria(message: string): void {
    if (this.liveRegionEl === null) {
      return;
    }
    const sanitized = message.replace(/\{\{(?:censor|sincere):([^|}]+)\|([^}]+)\}\}/gi, '$2');
    this.liveRegionEl.textContent = sanitized;
  }

  public showToast(message: string, durationMs = 2400): void {
    this.transientToastMsg = message;
    this.transientToastTimerMs = durationMs;
    if (this.transientNoticeEl !== null) {
      this.transientNoticeEl.textContent = message;
      this.transientNoticeEl.hidden = false;
    }
  }

  public unmount(): void {
    this.focusManager.detach();
    this.touchControls.unmount();
    if (this.root !== null) {
      this.root.replaceChildren();
    }
    if (this.topBarEl !== null) {
      this.topBarEl.replaceChildren();
    }
    this.doc = null;
    this.root = null;
    this.topBarEl = null;
    this.liveRegionEl = null;
    this.titleView = null;
    this.settingsView = null;
    this.campView = null;
    this.fannyPackView = null;
    this.mixtapeView = null;
    this.toastView = null;
    this.archiveView = null;
    this.battleView = null;
    this.dadPorchView = null;
    this.gameOverView = null;
    this.endingView = null;
    this.dialogueView = null;
    this.guideView = null;
    this.hudGuideBtn = null;
    this.topStripHost = null;
    this.overworldHintEl = null;
    this.transientNoticeEl = null;
    this.extCallbacks = null;
    this.topBarSignature = '';
  }

  public getLastCallbackRef(): ExtendedUICallbacks | null {
    return this.extCallbacks;
  }

  private resolveActiveDialog(ctx: ExtendedSyncContext): HTMLElement | null {
    if (ctx.howToPlayOpen) {
      return this.guideView?.getElement() ?? null;
    }
    if (ctx.snapshot.appMode === 'SETTINGS_OVERLAY') {
      return this.settingsView?.getElement() ?? null;
    }
    if (ctx.snapshot.appMode === 'LORE_AND_MIXTAPE_ARCHIVE') {
      return this.archiveView?.getElement() ?? null;
    }
    if (ctx.snapshot.appMode === 'CAMP_MENU') {
      return this.campView?.getElement() ?? null;
    }
    if (ctx.fannyPackOpen) {
      return this.fannyPackView?.getElement() ?? null;
    }
    if (ctx.mixtapeDeckOpen) {
      return this.mixtapeView?.getElement() ?? null;
    }
    if (ctx.snapshot.appMode === 'GAME_OVER') {
      return this.gameOverView?.getElement() ?? null;
    }
    if (ctx.snapshot.appMode === 'DAD_PORCH_HANGOUT' && !ctx.dialogueState.open) {
      return this.dadPorchView?.getElement() ?? null;
    }
    if (ctx.snapshot.appMode === 'TITLE_SCREEN') {
      return this.titleView?.getActiveResetDialog() ?? null;
    }
    return null;
  }

  private syncTopBar(ctx: ExtendedSyncContext): void {
    if (this.topBarEl === null || this.doc === null) {
      return;
    }
    const sig = `${ctx.snapshot.roomId}|${ctx.snapshot.player.hp}/${ctx.snapshot.player.maxHp}|${ctx.snapshot.player.lv}|${ctx.snapshot.player.styleScore}|${ctx.snapshot.shadesWord}|${ctx.save.activeTapeId}|${ctx.snapshot.appMode}`;
    if (sig === this.topBarSignature) {
      return;
    }
    this.topBarSignature = sig;

    const strip = this.doc.createElement('div');
    strip.className = 'top-status-strip';

    const roomPill = this.doc.createElement('span');
    roomPill.className =
      ctx.snapshot.roomId === 'ROOM_DAD_PORCH' ? 'status-pill status-pill--porch' : 'status-pill';
    roomPill.textContent = ctx.snapshot.roomId.replace('ROOM_', '').replaceAll('_', ' ');

    const hpPill = this.doc.createElement('span');
    hpPill.className = 'status-pill status-pill--accent';
    hpPill.textContent = `LV ${ctx.snapshot.player.lv} | HP ${ctx.snapshot.player.hp}/${ctx.snapshot.player.maxHp} | STYLE ${ctx.snapshot.player.styleScore}`;

    const shadePill = this.doc.createElement('span');
    shadePill.className = 'status-pill';
    const tapeTitle = MIXTAPES[ctx.save.activeTapeId].title;
    shadePill.textContent = `SHADES: ${ctx.snapshot.shadesWord} | ♪ ${tapeTitle}`;

    strip.append(roomPill, hpPill, shadePill);
    if (this.topStripHost !== null) {
      this.topStripHost.replaceChildren(strip);
    } else {
      this.topBarEl.replaceChildren(strip);
    }
  }
}
