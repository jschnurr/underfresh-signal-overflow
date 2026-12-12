import type {
  FreshStateSnapshot,
  MetaData,
  SettingsData,
  SpareColor,
  TextSpeed,
  TouchControlsMode,
} from '../types/game.js';
import type { EndingDefinition } from '../types/lore.js';
import { getMetaResetGreeting } from '../lore/characters.js';

export interface TitleScreenCallbacks {
  onNewGame: () => void;
  onContinue: () => void;
  onOpenJukebox: () => void;
  onOpenArchive: () => void;
  onOpenSettings: () => void;
  onConfirmReset: () => void;
  onMoveSelection: () => void;
  /** Optional: opens the How to Play guide (button appended last so key order is stable). */
  onOpenGuide?: () => void;
}

export class TitleScreenView {
  private readonly root: HTMLDivElement;
  private readonly metaGreeting: HTMLDivElement;
  private readonly saveSummaryEl: HTMLDivElement;
  private readonly statusBanner: HTMLDivElement;
  private readonly btnNewGame: HTMLButtonElement;
  private readonly btnContinue: HTMLButtonElement;
  private readonly btnJukebox: HTMLButtonElement;
  private readonly btnArchive: HTMLButtonElement;
  private readonly btnSettings: HTMLButtonElement;
  private readonly btnHowToPlay: HTMLButtonElement;
  private readonly buttons: HTMLButtonElement[];

  private readonly resetDialog: HTMLDivElement;
  private readonly btnConfirmReset: HTMLButtonElement;
  private readonly btnCancelReset: HTMLButtonElement;

  private confirmResetOpen = false;
  private selectedIndex = 0;

  constructor(doc: Document, callbacks: TitleScreenCallbacks) {
    this.root = doc.createElement('div');
    this.root.className = 'title-hub';
    this.root.dataset.testid = 'title-hub';

    this.metaGreeting = doc.createElement('div');
    this.metaGreeting.className = 'title-meta-greeting';
    this.metaGreeting.hidden = true;

    this.saveSummaryEl = doc.createElement('div');
    this.saveSummaryEl.className = 'title-save-summary';
    this.saveSummaryEl.hidden = true;

    const actions = doc.createElement('div');
    actions.className = 'title-actions';

    this.btnNewGame = doc.createElement('button');
    this.btnNewGame.type = 'button';
    this.btnNewGame.className = 'fresh-btn fresh-btn--primary';
    this.btnNewGame.dataset.testid = 'btn-new-game';
    this.btnNewGame.textContent = 'New Game';
    this.btnNewGame.addEventListener('click', () => {
      if (this.btnContinue.disabled) {
        callbacks.onNewGame();
      } else {
        this.confirmResetOpen = true;
        this.resetDialog.hidden = false;
        if (this.resetDialog.parentElement !== this.root) {
          this.root.append(this.resetDialog);
        }
        this.btnConfirmReset.focus();
      }
    });

    this.btnContinue = doc.createElement('button');
    this.btnContinue.type = 'button';
    this.btnContinue.className = 'fresh-btn fresh-btn--primary';
    this.btnContinue.dataset.testid = 'btn-continue';
    this.btnContinue.textContent = 'Continue';
    this.btnContinue.addEventListener('click', () => {
      if (!this.btnContinue.disabled) {
        callbacks.onContinue();
      }
    });

    this.btnJukebox = doc.createElement('button');
    this.btnJukebox.type = 'button';
    this.btnJukebox.className = 'fresh-btn';
    this.btnJukebox.dataset.testid = 'btn-jukebox';
    this.btnJukebox.textContent = 'Mixtape Deck';
    this.btnJukebox.addEventListener('click', () => {
      callbacks.onOpenJukebox();
    });

    this.btnArchive = doc.createElement('button');
    this.btnArchive.type = 'button';
    this.btnArchive.className = 'fresh-btn';
    this.btnArchive.dataset.testid = 'btn-archive';
    this.btnArchive.setAttribute('aria-haspopup', 'dialog');
    this.btnArchive.textContent = 'Lore & Shades Codex';
    this.btnArchive.addEventListener('click', () => {
      callbacks.onOpenArchive();
    });

    this.btnSettings = doc.createElement('button');
    this.btnSettings.type = 'button';
    this.btnSettings.className = 'fresh-btn';
    this.btnSettings.dataset.testid = 'btn-settings';
    this.btnSettings.setAttribute('aria-haspopup', 'dialog');
    this.btnSettings.textContent = 'Controls & Settings';
    this.btnSettings.addEventListener('click', () => {
      callbacks.onOpenSettings();
    });

    this.btnHowToPlay = doc.createElement('button');
    this.btnHowToPlay.type = 'button';
    this.btnHowToPlay.className = 'fresh-btn fresh-btn--magenta';
    this.btnHowToPlay.dataset.testid = 'btn-how-to-play';
    this.btnHowToPlay.setAttribute('aria-haspopup', 'dialog');
    this.btnHowToPlay.textContent = 'How to Play';
    this.btnHowToPlay.addEventListener('click', () => {
      callbacks.onOpenGuide?.();
    });

    this.buttons = [
      this.btnNewGame,
      this.btnContinue,
      this.btnJukebox,
      this.btnArchive,
      this.btnSettings,
      this.btnHowToPlay,
    ];

    for (let idx = 0; idx < this.buttons.length; idx += 1) {
      const btn = this.buttons[idx];
      if (btn !== undefined) {
        const captured = idx;
        btn.addEventListener('mouseenter', () => {
          if (!btn.disabled) {
            this.selectedIndex = captured;
            this.syncSelectionAttributes();
          }
        });
      }
    }

    actions.append(
      this.btnNewGame,
      this.btnContinue,
      this.btnJukebox,
      this.btnArchive,
      this.btnSettings,
      this.btnHowToPlay,
    );

    this.statusBanner = doc.createElement('div');
    this.statusBanner.className = 'm1-title-banner';
    this.statusBanner.dataset.testid = 'title-status-banner';

    this.resetDialog = doc.createElement('div');
    this.resetDialog.className = 'modal-dialog modal-dialog--compact';
    this.resetDialog.setAttribute('role', 'dialog');
    this.resetDialog.setAttribute('aria-modal', 'true');
    this.resetDialog.setAttribute('aria-label', 'Reset Saved Timeline');
    this.resetDialog.hidden = true;

    const resetHeader = doc.createElement('div');
    resetHeader.className = 'modal-header';
    const resetTitle = doc.createElement('h2');
    resetTitle.className = 'modal-title';
    resetTitle.textContent = 'REWIND TAPE TO TRACK 1?';
    resetHeader.append(resetTitle);

    const resetBody = doc.createElement('p');
    resetBody.textContent =
      'Starting a New Game clears your current save file while preserving cross-reset memories and unlocked endings.';

    const resetActions = doc.createElement('div');
    resetActions.className = 'title-actions';

    this.btnConfirmReset = doc.createElement('button');
    this.btnConfirmReset.type = 'button';
    this.btnConfirmReset.className = 'fresh-btn fresh-btn--magenta';
    this.btnConfirmReset.dataset.testid = 'btn-confirm-reset';
    this.btnConfirmReset.textContent = 'Confirm Reset';
    this.btnConfirmReset.addEventListener('click', () => {
      this.confirmResetOpen = false;
      this.resetDialog.hidden = true;
      this.resetDialog.remove();
      callbacks.onConfirmReset();
    });

    this.btnCancelReset = doc.createElement('button');
    this.btnCancelReset.type = 'button';
    this.btnCancelReset.className = 'fresh-btn';
    this.btnCancelReset.textContent = 'Cancel';
    this.btnCancelReset.addEventListener('click', () => {
      this.confirmResetOpen = false;
      this.resetDialog.hidden = true;
      this.resetDialog.remove();
      this.btnNewGame.focus();
    });

    resetActions.append(this.btnConfirmReset, this.btnCancelReset);
    this.resetDialog.append(resetHeader, resetBody, resetActions);

    this.root.append(this.metaGreeting, this.saveSummaryEl, actions, this.statusBanner);
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public getActiveResetDialog(): HTMLElement | null {
    return this.confirmResetOpen ? this.resetDialog : null;
  }

  public closeResetDialog(): boolean {
    if (!this.confirmResetOpen) {
      return false;
    }
    this.confirmResetOpen = false;
    this.resetDialog.hidden = true;
    this.resetDialog.remove();
    return true;
  }

  public moveSelection(delta: -1 | 1, onMove: () => void): void {
    const enabled = this.buttons.filter((b) => !b.disabled);
    if (enabled.length === 0) {
      return;
    }
    for (let step = 1; step <= this.buttons.length; step += 1) {
      const next = (this.selectedIndex + delta * step + this.buttons.length) % this.buttons.length;
      const candidate = this.buttons[next];
      if (candidate !== undefined && !candidate.disabled) {
        this.selectedIndex = next;
        this.syncSelectionAttributes();
        candidate.focus();
        onMove();
        return;
      }
    }
  }

  public activateSelected(): void {
    const target = this.buttons[this.selectedIndex];
    if (target !== undefined && !target.disabled) {
      target.click();
    }
  }

  public sync(snapshot: FreshStateSnapshot, meta: MetaData): void {
    const visible = snapshot.appMode === 'TITLE_SCREEN';
    this.root.hidden = !visible;
    if (!visible) {
      this.confirmResetOpen = false;
      this.resetDialog.hidden = true;
      return;
    }

    const saveExists = snapshot.saveSummary.exists;
    this.btnContinue.disabled = !saveExists;
    this.btnContinue.setAttribute('aria-disabled', saveExists ? 'false' : 'true');

    this.statusBanner.textContent = saveExists
      ? 'SIGNAL LOCKED // SAVE READY — CONTINUE OR NEW GAME'
      : 'SIGNAL READY // PRESS ENTER OR CLICK TO TUNE IN';

    if (saveExists) {
      this.saveSummaryEl.hidden = false;
      this.saveSummaryEl.textContent = `${snapshot.roomId.replace('ROOM_', '').replaceAll('_', ' ')} | LV ${snapshot.player.lv} | HP ${snapshot.player.hp}/${snapshot.player.maxHp} | STYLE ${snapshot.player.styleScore}`;
    } else {
      this.saveSummaryEl.hidden = true;
    }

    const hasMetaMemory = meta.resetCount > 0 || meta.endingsSeen.length > 0 || meta.dadRemembered;
    if (hasMetaMemory) {
      const greeting = getMetaResetGreeting(meta);
      this.metaGreeting.hidden = false;
      this.metaGreeting.textContent = greeting.line;
    } else {
      this.metaGreeting.hidden = true;
    }

    const selected = this.buttons[this.selectedIndex];
    if (selected === undefined || selected.disabled) {
      this.selectedIndex = 0;
    }
    this.syncSelectionAttributes();
  }

  private syncSelectionAttributes(): void {
    for (let idx = 0; idx < this.buttons.length; idx += 1) {
      const btn = this.buttons[idx];
      if (btn !== undefined) {
        btn.dataset.selected = idx === this.selectedIndex ? 'true' : 'false';
      }
    }
  }
}

export interface SettingsOverlayCallbacks {
  onUpdateSettings: (partial: Partial<SettingsData>) => void;
  onClose: () => void;
  /** Optional: closes Settings and opens the How to Play guide. */
  onOpenGuide?: () => void;
}

const TOUCH_CYCLE: readonly TouchControlsMode[] = ['auto', 'on', 'off'];
const TEXT_SPEED_CYCLE: readonly TextSpeed[] = ['normal', 'fast', 'instant'];

export class SettingsOverlayView {
  private readonly root: HTMLDivElement;
  private readonly toggleCrt: HTMLButtonElement;
  private readonly toggleShake: HTMLButtonElement;
  private readonly toggleReducedMotion: HTMLButtonElement;
  private readonly toggleMercyColor: HTMLButtonElement;
  private readonly toggleMute: HTMLButtonElement;
  private readonly cycleTouch: HTMLButtonElement;
  private readonly cycleTextSpeed: HTMLButtonElement;
  private readonly sliderMaster: HTMLInputElement;
  private readonly sliderBgm: HTMLInputElement;
  private readonly sliderSfx: HTMLInputElement;
  private readonly sliderVoice: HTMLInputElement;
  private readonly closeBtn: HTMLButtonElement;

  private currentSettings: SettingsData | null = null;

  constructor(doc: Document, callbacks: SettingsOverlayCallbacks) {
    this.root = doc.createElement('div');
    this.root.className = 'modal-dialog';
    this.root.dataset.testid = 'settings-overlay';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Controls & Settings');
    this.root.hidden = true;

    const header = doc.createElement('div');
    header.className = 'modal-header';
    const title = doc.createElement('h2');
    title.className = 'modal-title';
    title.textContent = 'CONTROLS, AUDIO & ACCESSIBILITY';
    this.closeBtn = doc.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'fresh-btn';
    this.closeBtn.textContent = 'Close [Esc]';
    this.closeBtn.addEventListener('click', () => {
      callbacks.onClose();
    });
    header.append(title, this.closeBtn);

    const grid = doc.createElement('div');
    grid.className = 'modal-grid';

    this.toggleCrt = doc.createElement('button');
    this.toggleCrt.type = 'button';
    this.toggleCrt.className = 'fresh-btn';
    this.toggleCrt.dataset.testid = 'toggle-crt';
    this.toggleCrt.addEventListener('click', () => {
      if (this.currentSettings !== null) {
        callbacks.onUpdateSettings({ crt: !this.currentSettings.crt });
      }
    });

    this.toggleShake = doc.createElement('button');
    this.toggleShake.type = 'button';
    this.toggleShake.className = 'fresh-btn';
    this.toggleShake.dataset.testid = 'toggle-shake';
    this.toggleShake.addEventListener('click', () => {
      if (this.currentSettings !== null) {
        callbacks.onUpdateSettings({ shake: !this.currentSettings.shake });
      }
    });

    this.toggleReducedMotion = doc.createElement('button');
    this.toggleReducedMotion.type = 'button';
    this.toggleReducedMotion.className = 'fresh-btn';
    this.toggleReducedMotion.dataset.testid = 'toggle-reduced-motion';
    this.toggleReducedMotion.addEventListener('click', () => {
      if (this.currentSettings !== null) {
        callbacks.onUpdateSettings({ reducedMotion: !this.currentSettings.reducedMotion });
      }
    });

    this.toggleMercyColor = doc.createElement('button');
    this.toggleMercyColor.type = 'button';
    this.toggleMercyColor.className = 'fresh-btn';
    this.toggleMercyColor.dataset.testid = 'toggle-mercy-color';
    this.toggleMercyColor.addEventListener('click', () => {
      if (this.currentSettings !== null) {
        const next: SpareColor = this.currentSettings.spareColor === 'yellow' ? 'pink' : 'yellow';
        callbacks.onUpdateSettings({ spareColor: next });
      }
    });

    this.toggleMute = doc.createElement('button');
    this.toggleMute.type = 'button';
    this.toggleMute.className = 'fresh-btn';
    this.toggleMute.dataset.testid = 'toggle-mute';
    this.toggleMute.addEventListener('click', () => {
      if (this.currentSettings !== null) {
        callbacks.onUpdateSettings({ muted: !this.currentSettings.muted });
      }
    });

    this.cycleTouch = doc.createElement('button');
    this.cycleTouch.type = 'button';
    this.cycleTouch.className = 'fresh-btn';
    this.cycleTouch.dataset.testid = 'cycle-touch-controls';
    this.cycleTouch.addEventListener('click', () => {
      if (this.currentSettings !== null) {
        const idx = TOUCH_CYCLE.indexOf(this.currentSettings.touchControls);
        const next = TOUCH_CYCLE[(idx + 1) % TOUCH_CYCLE.length] ?? 'auto';
        callbacks.onUpdateSettings({ touchControls: next });
      }
    });

    this.cycleTextSpeed = doc.createElement('button');
    this.cycleTextSpeed.type = 'button';
    this.cycleTextSpeed.className = 'fresh-btn';
    this.cycleTextSpeed.dataset.testid = 'cycle-text-speed';
    this.cycleTextSpeed.addEventListener('click', () => {
      if (this.currentSettings !== null) {
        const idx = TEXT_SPEED_CYCLE.indexOf(this.currentSettings.textSpeed);
        const next = TEXT_SPEED_CYCLE[(idx + 1) % TEXT_SPEED_CYCLE.length] ?? 'normal';
        callbacks.onUpdateSettings({ textSpeed: next });
      }
    });

    grid.append(
      this.toggleCrt,
      this.toggleShake,
      this.toggleReducedMotion,
      this.toggleMercyColor,
      this.toggleMute,
      this.cycleTouch,
      this.cycleTextSpeed,
    );

    const mixerList = doc.createElement('div');
    mixerList.className = 'modal-grid';

    const createSliderRow = (
      labelText: string,
      testId: string,
      onChange: (val: number) => void,
    ): HTMLInputElement => {
      const row = doc.createElement('label');
      row.className = 'setting-row';
      const span = doc.createElement('span');
      span.textContent = labelText;
      const input = doc.createElement('input');
      input.type = 'range';
      input.className = 'setting-slider';
      input.min = '0';
      input.max = '1';
      input.step = '0.05';
      input.dataset.testid = testId;
      input.setAttribute('aria-label', labelText);
      const emit = (): void => {
        const parsed = Number(input.value);
        if (Number.isFinite(parsed)) {
          onChange(Math.max(0, Math.min(1, parsed)));
        }
      };
      input.addEventListener('input', emit);
      input.addEventListener('change', emit);
      input.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          callbacks.onClose();
        }
      });
      row.append(span, input);
      mixerList.append(row);
      return input;
    };

    this.sliderMaster = createSliderRow('Master Volume', 'slider-master-vol', (v) =>
      callbacks.onUpdateSettings({ masterVol: v }),
    );
    this.sliderBgm = createSliderRow('BGM Volume', 'slider-bgm-vol', (v) =>
      callbacks.onUpdateSettings({ bgmVol: v }),
    );
    this.sliderSfx = createSliderRow('SFX Volume', 'slider-sfx-vol', (v) =>
      callbacks.onUpdateSettings({ sfxVol: v }),
    );
    this.sliderVoice = createSliderRow('Voice Volume', 'slider-voice-vol', (v) =>
      callbacks.onUpdateSettings({ voiceVol: v }),
    );

    const keyLegend = doc.createElement('div');
    keyLegend.className = 'lore-card';
    keyLegend.textContent =
      'Keys: Move [WASD/Arrows] | Confirm [Z/Enter] | Cancel/Focus [X/Shift] | Camp [C/Tab] | Sk8 [K] | Trick [Space] | Mixtape [M] | Pause [Esc] | Guide [H]';

    const guideBtn = doc.createElement('button');
    guideBtn.type = 'button';
    guideBtn.className = 'fresh-btn fresh-btn--magenta';
    guideBtn.dataset.testid = 'btn-settings-open-guide';
    guideBtn.setAttribute('aria-haspopup', 'dialog');
    guideBtn.textContent = 'Open How to Play Guide';
    guideBtn.addEventListener('click', () => {
      callbacks.onOpenGuide?.();
    });

    this.root.append(header, grid, mixerList, keyLegend, guideBtn);
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public sync(doc: Document, visible: boolean, settings: SettingsData): void {
    this.root.hidden = !visible;
    if (!visible) {
      return;
    }
    this.currentSettings = settings;
    this.toggleCrt.textContent = `CRT Scanlines: ${settings.crt ? 'ON' : 'OFF'}`;
    this.toggleShake.textContent = `Screen Shake: ${settings.shake ? 'ON' : 'OFF'}`;
    this.toggleReducedMotion.textContent = `Reduced Motion: ${settings.reducedMotion ? 'ON' : 'OFF'}`;
    this.toggleMercyColor.textContent = `Mercy Color: ${settings.spareColor.toUpperCase()}`;
    this.toggleMute.textContent = `Mute Audio: ${settings.muted ? 'ON' : 'OFF'}`;
    this.cycleTouch.textContent = `Touch Controls: ${settings.touchControls.toUpperCase()}`;
    this.cycleTextSpeed.textContent = `Text Speed: ${settings.textSpeed.toUpperCase()}`;

    this.patchSlider(doc, this.sliderMaster, settings.masterVol);
    this.patchSlider(doc, this.sliderBgm, settings.bgmVol);
    this.patchSlider(doc, this.sliderSfx, settings.sfxVol);
    this.patchSlider(doc, this.sliderVoice, settings.voiceVol);
  }

  private patchSlider(doc: Document, slider: HTMLInputElement, val: number): void {
    const formatted = String(val);
    if (doc.activeElement !== slider || slider.value !== formatted) {
      slider.value = formatted;
    }
  }
}

export class GameOverOverlayView {
  private readonly root: HTMLDivElement;
  private readonly reloadBtn: HTMLButtonElement;

  constructor(doc: Document, onReload: () => void) {
    this.root = doc.createElement('div');
    this.root.className = 'modal-dialog modal-dialog--compact';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Game Over Stay Fresh');
    this.root.hidden = true;

    const header = doc.createElement('div');
    header.className = 'modal-header';
    const title = doc.createElement('h2');
    title.className = 'modal-title';
    title.textContent = 'SIGNAL INTERRUPTED — STAY FRESH';
    header.append(title);

    const msg = doc.createElement('p');
    msg.textContent =
      "Don't sweat the wipeout, brah. Rewind the mixtape and keep vibin' from your last SAVE star.";

    this.reloadBtn = doc.createElement('button');
    this.reloadBtn.type = 'button';
    this.reloadBtn.className = 'fresh-btn fresh-btn--primary';
    this.reloadBtn.dataset.testid = 'btn-gameover-reload';
    this.reloadBtn.textContent = 'STAY FRESH // RELOAD SAVE';
    this.reloadBtn.addEventListener('click', () => {
      onReload();
    });

    this.root.append(header, msg, this.reloadBtn);
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public sync(visible: boolean): void {
    this.root.hidden = !visible;
  }
}

export class EndingOverlayView {
  private readonly root: HTMLDivElement;
  private readonly titleEl: HTMLHeadingElement;
  private readonly subtitleEl: HTMLParagraphElement;
  private readonly summaryEl: HTMLParagraphElement;
  private readonly returnBtn: HTMLButtonElement;

  constructor(doc: Document, onReturnTitle: () => void) {
    this.root = doc.createElement('div');
    this.root.className = 'ending-card';
    this.root.dataset.testid = 'ending-card';
    this.root.hidden = true;

    this.titleEl = doc.createElement('h2');
    this.titleEl.className = 'ending-card__title';

    this.subtitleEl = doc.createElement('p');
    this.subtitleEl.className = 'ending-card__subtitle';

    this.summaryEl = doc.createElement('p');
    this.summaryEl.className = 'ending-card__subtitle';

    this.returnBtn = doc.createElement('button');
    this.returnBtn.type = 'button';
    this.returnBtn.className = 'fresh-btn fresh-btn--primary';
    this.returnBtn.dataset.testid = 'btn-ending-return-title';
    this.returnBtn.textContent = 'Return to Title';
    this.returnBtn.addEventListener('click', () => {
      onReturnTitle();
    });

    this.root.append(this.titleEl, this.subtitleEl, this.summaryEl, this.returnBtn);
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public sync(visible: boolean, ending: EndingDefinition | null, epilogueOpen: boolean): void {
    this.root.hidden = !visible || ending === null;
    if (!visible || ending === null) {
      return;
    }
    this.titleEl.textContent = `${ending.id.replace('_', ' ')} // ${ending.title}`;
    this.subtitleEl.textContent = ending.subtitle;
    this.summaryEl.textContent = ending.summary;
    this.returnBtn.hidden = epilogueOpen;
  }
}
