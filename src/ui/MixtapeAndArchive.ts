import type { MetaData, SaveData, TapeId } from '../types/game.js';
import type { MixtapeToast } from '../types/ui.js';
import { TAPE_IDS } from '../engine/constants.js';
import { CHARACTERS, CHARACTER_IDS } from '../lore/characters.js';
import { ENDINGS } from '../lore/endings.js';
import { ARMORS, COLLECTIBLES, CONSUMABLES, KEY_ITEMS, MIXTAPES, WEAPONS } from '../lore/items.js';
import { ALL_SHADE_WORDS, SHADE_DEFINITIONS } from '../lore/shades.js';
import { clampFmFrequency, stepFmFrequency } from '../world/interactables.js';

export interface MixtapeDeckCallbacks {
  onSelectTape: (tapeId: TapeId) => void;
  onTuneFm: (freqMhz: number) => void;
  onClose: () => void;
}

export class MixtapeDeckView {
  private readonly root: HTMLDivElement;
  private readonly fmInput: HTMLInputElement;
  private readonly fmButton: HTMLButtonElement;
  private readonly fmStatus: HTMLDivElement;
  private readonly tapeGrid: HTMLDivElement;
  private readonly tapeButtons = new Map<TapeId, HTMLButtonElement>();
  private readonly closeBtn: HTMLButtonElement;

  constructor(
    doc: Document,
    private readonly callbacks: MixtapeDeckCallbacks,
  ) {
    this.root = doc.createElement('div');
    this.root.className = 'modal-dialog';
    this.root.dataset.testid = 'mixtape-deck';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Boombox Mixtape Deck');
    this.root.hidden = true;

    const header = doc.createElement('div');
    header.className = 'modal-header';
    const title = doc.createElement('h2');
    title.className = 'modal-title';
    title.textContent = 'BOOMBOX // MIXTAPE DECK & FM TUNER';
    this.closeBtn = doc.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'fresh-btn';
    this.closeBtn.textContent = 'Close [M]';
    this.closeBtn.addEventListener('click', () => {
      callbacks.onClose();
    });
    header.append(title, this.closeBtn);

    this.tapeGrid = doc.createElement('div');
    this.tapeGrid.className = 'modal-grid';

    for (const tapeId of TAPE_IDS) {
      const def = MIXTAPES[tapeId];
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'fresh-btn';
      btn.dataset.testid = `tape-${tapeId}`;
      btn.textContent = `${def.id.replace('_', ' ')}: ${def.title}`;
      btn.addEventListener('click', () => {
        this.callbacks.onSelectTape(tapeId);
      });
      this.tapeButtons.set(tapeId, btn);
      this.tapeGrid.append(btn);
    }

    const tunerPanel = doc.createElement('div');
    tunerPanel.className = 'tuner-panel';

    const tunerRow = doc.createElement('div');
    tunerRow.className = 'fm-tuner-row';

    const fmLabel = doc.createElement('label');
    fmLabel.textContent = 'FM Frequency (MHz):';

    this.fmInput = doc.createElement('input');
    this.fmInput.type = 'number';
    this.fmInput.className = 'fm-input';
    this.fmInput.min = '87.5';
    this.fmInput.max = '108.0';
    this.fmInput.step = '0.1';
    this.fmInput.value = '88.5';
    this.fmInput.dataset.testid = 'boombox-fm-input';
    this.fmInput.setAttribute('aria-label', 'FM Frequency');

    this.fmInput.addEventListener('input', () => {
      const parsed = Number(this.fmInput.value);
      if (Number.isFinite(parsed) && this.fmInput.value.trim() !== '') {
        if (parsed < 87.5 || parsed > 108.0) {
          this.fmInput.value = clampFmFrequency(parsed).toFixed(1);
        }
      }
    });

    this.fmInput.addEventListener('blur', () => {
      const parsed = Number(this.fmInput.value);
      this.fmInput.value = clampFmFrequency(parsed).toFixed(1);
    });

    this.fmInput.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
        event.preventDefault();
        const next = stepFmFrequency(Number(this.fmInput.value), -0.1);
        this.fmInput.value = next.toFixed(1);
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
        event.preventDefault();
        const next = stepFmFrequency(Number(this.fmInput.value), 0.1);
        this.fmInput.value = next.toFixed(1);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        this.submitFmTune();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.callbacks.onClose();
      }
    });

    this.fmButton = doc.createElement('button');
    this.fmButton.type = 'button';
    this.fmButton.className = 'fresh-btn fresh-btn--primary';
    this.fmButton.dataset.testid = 'btn-tune-fm';
    this.fmButton.textContent = 'Tune FM';
    this.fmButton.addEventListener('click', () => {
      this.submitFmTune();
    });

    tunerRow.append(fmLabel, this.fmInput, this.fmButton);

    this.fmStatus = doc.createElement('div');
    this.fmStatus.textContent = 'Dial between 87.5 and 108.0 MHz.';

    tunerPanel.append(tunerRow, this.fmStatus);
    this.root.append(header, this.tapeGrid, tunerPanel);
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public setStatus(message: string): void {
    this.fmStatus.textContent = message;
  }

  public setFrequencyValue(freqMhz: number): void {
    this.fmInput.value = clampFmFrequency(freqMhz).toFixed(1);
  }

  public sync(doc: Document, visible: boolean, save: SaveData, currentFreqMhz: number): void {
    this.root.hidden = !visible;
    if (!visible) {
      return;
    }

    if (doc.activeElement !== this.fmInput) {
      this.fmInput.value = clampFmFrequency(currentFreqMhz).toFixed(1);
    }

    for (const tapeId of TAPE_IDS) {
      const btn = this.tapeButtons.get(tapeId);
      if (btn === undefined) {
        continue;
      }
      const def = MIXTAPES[tapeId];
      const unlocked = save.unlockedTapes.includes(tapeId);
      const active = save.activeTapeId === tapeId;
      btn.dataset.locked = unlocked ? 'false' : 'true';
      btn.setAttribute('aria-disabled', unlocked ? 'false' : 'true');
      btn.dataset.selected = active ? 'true' : 'false';
      btn.textContent = unlocked
        ? `${active ? '▶ ' : ''}${def.id.slice(0, 7).replace('_', ' ')}: ${def.title}`
        : `🔒 ${def.title}`;
    }
  }

  private submitFmTune(): void {
    const raw = Number(this.fmInput.value);
    const clamped = clampFmFrequency(raw);
    this.fmInput.value = clamped.toFixed(1);
    this.callbacks.onTuneFm(clamped);
  }
}

export class MixtapeToastView {
  private readonly el: HTMLDivElement;

  constructor(doc: Document) {
    this.el = doc.createElement('div');
    this.el.className = 'mixtape-toast';
    this.el.dataset.testid = 'mixtape-toast';
    this.el.hidden = true;
  }

  public getElement(): HTMLElement {
    return this.el;
  }

  public sync(toast: MixtapeToast | null): void {
    if (toast?.visible !== true) {
      this.el.hidden = true;
      return;
    }
    this.el.hidden = false;
    this.el.textContent = `♪ NOW SPINNING: ${toast.title}`;
  }
}

export type ArchiveTabId = 'CHARACTERS' | 'SHADES' | 'ITEMS' | 'ENDINGS';

export interface LoreArchiveCallbacks {
  onSelectTape: (tapeId: TapeId) => void;
  onClose: () => void;
}

export class LoreArchiveView {
  private readonly root: HTMLDivElement;
  private readonly tabChars: HTMLButtonElement;
  private readonly tabShades: HTMLButtonElement;
  private readonly tabItems: HTMLButtonElement;
  private readonly tabEndings: HTMLButtonElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly contentEl: HTMLDivElement;

  private activeTab: ArchiveTabId = 'CHARACTERS';
  private lastSignature = '';
  private lastVisible = false;

  constructor(
    doc: Document,
    private readonly callbacks: LoreArchiveCallbacks,
  ) {
    this.root = doc.createElement('div');
    this.root.className = 'modal-dialog';
    this.root.dataset.testid = 'lore-archive';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Lore, Shades & Jukebox Codex');
    this.root.hidden = true;

    const header = doc.createElement('div');
    header.className = 'modal-header';
    const title = doc.createElement('h2');
    title.className = 'modal-title';
    title.textContent = 'LORE, SHADES & JUKEBOX CODEX';

    const tablist = doc.createElement('div');
    tablist.className = 'modal-tablist';
    tablist.setAttribute('role', 'tablist');

    this.tabChars = this.makeTab(doc, 'Characters', 'tab-characters', 'CHARACTERS');
    this.tabShades = this.makeTab(doc, 'Shades', 'tab-shades', 'SHADES');
    this.tabItems = this.makeTab(doc, 'Gear & Items', 'tab-items', 'ITEMS');
    this.tabEndings = this.makeTab(doc, 'Endings', 'tab-endings', 'ENDINGS');
    tablist.append(this.tabChars, this.tabShades, this.tabItems, this.tabEndings);

    this.closeBtn = doc.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'fresh-btn';
    this.closeBtn.textContent = 'Close [Esc]';
    this.closeBtn.addEventListener('click', () => {
      callbacks.onClose();
    });
    header.append(title, tablist, this.closeBtn);

    this.contentEl = doc.createElement('div');
    this.contentEl.className = 'modal-grid';

    this.root.append(header, this.contentEl);
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public setDefaultTab(tab: ArchiveTabId): void {
    this.activeTab = tab;
    this.lastSignature = '';
  }

  public sync(doc: Document, visible: boolean, save: SaveData, meta: MetaData): void {
    this.root.hidden = !visible;
    if (!visible) {
      this.lastVisible = false;
      return;
    }
    if (!this.lastVisible) {
      this.lastSignature = '';
      this.lastVisible = true;
    }

    const sig = `${this.activeTab}|${save.dadState.discovered}|${save.dadState.hasPolaroid}|${save.dadState.hasHelmet}|${save.dadState.hasBadge}|${save.activeTapeId}|${save.unlockedTapes.join(',')}|${meta.endingsSeen.join(',')}|${meta.dadRemembered}`;
    if (sig === this.lastSignature) {
      return;
    }
    this.lastSignature = sig;

    this.syncTabAttrs();
    const porchUnlocked = save.dadState.hasPolaroid || meta.dadRemembered;

    if (this.activeTab === 'CHARACTERS') {
      const cards: HTMLElement[] = [];
      for (const id of CHARACTER_IDS) {
        const profile = CHARACTERS[id];
        const card = doc.createElement('div');
        card.className = 'lore-card';

        if (id === 'DAD' && !save.dadState.discovered && !porchUnlocked) {
          const h = doc.createElement('strong');
          h.textContent = 'CH.?? // [SIGNAL LOCKED]';
          const p = doc.createElement('span');
          p.textContent = 'Follow static rumors beyond the dead-end cone to tune in.';
          card.append(h, p);
        } else {
          const h = doc.createElement('strong');
          h.textContent = `${profile.displayName} — ${profile.title}`;
          const bio = doc.createElement('span');
          bio.textContent = porchUnlocked
            ? profile.loreBio
            : profile.loreBio
                .replace(/Shades Off on the Porch/gi, '[LOCKED PORCH EVENT]')
                .replace(/Dad's Polaroid/gi, '[LOCKED KEEPSAKE]');
          const notes = doc.createElement('span');
          const safeNotes = porchUnlocked
            ? profile.canonNotes.join(' ')
            : profile.canonNotes
                .filter((n) => !/shades off on the porch|polaroid/i.test(n))
                .join(' ');
          notes.textContent = safeNotes;
          card.append(h, bio, notes);
        }
        cards.push(card);
      }
      this.contentEl.replaceChildren(...cards);
      return;
    }

    if (this.activeTab === 'SHADES') {
      const cards: HTMLElement[] = [];
      for (const word of ALL_SHADE_WORDS) {
        const def = SHADE_DEFINITIONS[word];
        const card = doc.createElement('div');
        card.className = 'lore-card';
        const h = doc.createElement('strong');
        h.textContent = `${def.word} (${def.primaryColor})`;
        const desc = doc.createElement('span');
        const masked = def.word === 'LUVU' && !porchUnlocked;
        desc.textContent = masked
          ? '[LOCKED — Discover the hidden porchlight bond to decode this lens.]'
          : `${def.trigger} — ${def.meaning}`;
        card.append(h, desc);
        cards.push(card);
      }
      this.contentEl.replaceChildren(...cards);
      return;
    }

    if (this.activeTab === 'ITEMS') {
      const cards: HTMLElement[] = [];
      const addItemGroup = (
        heading: string,
        entries: readonly { id: string; name: string; description: string }[],
      ): void => {
        for (const entry of entries) {
          const card = doc.createElement('div');
          card.className = 'lore-card';
          const hiddenPolaroid =
            (entry.id === 'KEY_DADS_POLAROID' && !save.dadState.hasPolaroid) ||
            (entry.id === 'KEY_RAD_SON_BADGE' && !save.dadState.hasBadge) ||
            (entry.id === 'ARMOR_DAD_HELMET' && !save.dadState.hasHelmet);
          const h = doc.createElement('strong');
          h.textContent = hiddenPolaroid
            ? `[${heading}] [SIGNAL LOCKED]`
            : `[${heading}] ${entry.name}`;
          const p = doc.createElement('span');
          p.textContent = hiddenPolaroid
            ? 'Hidden porch keepsake locked until discovered.'
            : entry.description;
          card.append(h, p);
          cards.push(card);
        }
      };

      addItemGroup('WEAPON', Object.values(WEAPONS));
      addItemGroup('ARMOR', Object.values(ARMORS));
      addItemGroup('CONSUMABLE', Object.values(CONSUMABLES));
      addItemGroup('KEY ITEM', Object.values(KEY_ITEMS));
      addItemGroup(
        'COLLECTIBLE',
        Object.values(COLLECTIBLES).map((c) => ({
          id: c.id,
          name: c.title,
          description: c.description,
        })),
      );

      for (const tapeId of TAPE_IDS) {
        const tape = MIXTAPES[tapeId];
        const unlocked = save.unlockedTapes.includes(tapeId);
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'fresh-btn';
        btn.dataset.testid = `tape-${tapeId}`;
        btn.dataset.locked = unlocked ? 'false' : 'true';
        btn.setAttribute('aria-disabled', unlocked ? 'false' : 'true');
        btn.dataset.selected = save.activeTapeId === tapeId ? 'true' : 'false';
        btn.textContent = unlocked ? `♪ ${tape.title}` : `🔒 ${tape.title}`;
        btn.addEventListener('click', () => {
          this.callbacks.onSelectTape(tapeId);
        });
        cards.push(btn);
      }

      this.contentEl.replaceChildren(...cards);
      return;
    }

    const endingCards: HTMLElement[] = [];
    for (const def of Object.values(ENDINGS)) {
      const card = doc.createElement('div');
      card.className = 'lore-card';
      const unlockedStar =
        def.id !== 'ENDING_STAR' || porchUnlocked || meta.endingsSeen.includes('ENDING_STAR');
      const seen = meta.endingsSeen.includes(def.id);
      const h = doc.createElement('strong');
      h.textContent = unlockedStar
        ? `${def.id.replace('_', ' ')} — ${def.title}${seen ? ' ★' : ''}`
        : 'ENDING ★ // [SIGNAL LOCKED]';
      const p = doc.createElement('span');
      p.textContent = unlockedStar
        ? `${def.subtitle} — ${def.summary}`
        : 'Follow a warm frequency off the beaten path to unlock this secret ending.';
      card.append(h, p);
      endingCards.push(card);
    }
    this.contentEl.replaceChildren(...endingCards);
  }

  private makeTab(
    doc: Document,
    label: string,
    testId: string,
    tabId: ArchiveTabId,
  ): HTMLButtonElement {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'fresh-btn';
    btn.dataset.testid = testId;
    btn.setAttribute('role', 'tab');
    btn.textContent = label;
    btn.addEventListener('click', () => {
      this.activeTab = tabId;
      this.lastSignature = '';
    });
    return btn;
  }

  private syncTabAttrs(): void {
    const pairs: readonly [HTMLButtonElement, ArchiveTabId][] = [
      [this.tabChars, 'CHARACTERS'],
      [this.tabShades, 'SHADES'],
      [this.tabItems, 'ITEMS'],
      [this.tabEndings, 'ENDINGS'],
    ];
    for (const [btn, id] of pairs) {
      const selected = this.activeTab === id;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      btn.dataset.selected = selected ? 'true' : 'false';
    }
  }
}
