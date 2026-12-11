import type { ItemId, SaveData } from '../types/game.js';
import { MAX_BOX_SLOTS, MAX_INVENTORY_SLOTS } from '../engine/constants.js';
import { getArmorById, getAnyItemById, getWeaponById, canDropItem } from '../lore/items.js';
import { MIXTAPES } from '../lore/items.js';

export type CampTabId = 'ITEM' | 'STAT' | 'MIXTAPE' | 'CODEX';

export interface CampMenuCallbacks {
  onUseOrSelectItem: (index: number) => void;
  onDropItem: (index: number) => void;
  onOpenArchive: () => void;
  onOpenMixtapeDeck: () => void;
  onClose: () => void;
}

export class CampMenuView {
  private readonly root: HTMLDivElement;
  private readonly tabItem: HTMLButtonElement;
  private readonly tabStat: HTMLButtonElement;
  private readonly tabMixtape: HTMLButtonElement;
  private readonly tabCodex: HTMLButtonElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly leftStats: HTMLDivElement;
  private readonly rightPane: HTMLDivElement;
  private readonly dropBtn: HTMLButtonElement;
  private readonly statusLine: HTMLDivElement;

  private activeTab: CampTabId = 'ITEM';
  private selectedIndex = 0;
  private lastRenderSignature = '';
  private lastVisible = false;

  constructor(
    doc: Document,
    private readonly callbacks: CampMenuCallbacks,
  ) {
    this.root = doc.createElement('div');
    this.root.className = 'modal-dialog';
    this.root.dataset.testid = 'camp-menu';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Camp Menu');
    this.root.hidden = true;

    const header = doc.createElement('div');
    header.className = 'modal-header';
    const title = doc.createElement('h2');
    title.className = 'modal-title';
    title.textContent = 'FRESH // CAMP MENU';

    const tablist = doc.createElement('div');
    tablist.className = 'modal-tablist';
    tablist.setAttribute('role', 'tablist');

    this.tabItem = this.makeTabButton(doc, 'ITEM', 'camp-tab-item', 'ITEM');
    this.tabStat = this.makeTabButton(doc, 'STAT', 'camp-tab-stat', 'STAT');
    this.tabMixtape = this.makeTabButton(doc, 'MIXTAPE', 'camp-tab-mixtape', 'MIXTAPE');
    this.tabCodex = this.makeTabButton(doc, 'CODEX', 'camp-tab-codex', 'CODEX');
    tablist.append(this.tabItem, this.tabStat, this.tabMixtape, this.tabCodex);

    this.closeBtn = doc.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'fresh-btn';
    this.closeBtn.textContent = 'Close [X]';
    this.closeBtn.addEventListener('click', () => {
      callbacks.onClose();
    });

    header.append(title, tablist, this.closeBtn);

    const body = doc.createElement('div');
    body.className = 'camp-twin-pane';

    this.leftStats = doc.createElement('div');
    this.leftStats.className = 'camp-left-rail';

    this.rightPane = doc.createElement('div');
    this.rightPane.className = 'camp-stats-card';

    this.dropBtn = doc.createElement('button');
    this.dropBtn.type = 'button';
    this.dropBtn.className = 'fresh-btn fresh-btn--magenta';
    this.dropBtn.dataset.testid = 'camp-drop-btn';
    this.dropBtn.textContent = 'Drop Selected Item';
    this.dropBtn.addEventListener('click', () => {
      this.callbacks.onDropItem(this.selectedIndex);
      this.lastRenderSignature = '';
    });

    this.statusLine = doc.createElement('div');
    this.statusLine.className = 'lore-card';

    body.append(this.leftStats, this.rightPane);
    this.root.append(header, body, this.statusLine);
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public setStatus(message: string): void {
    this.statusLine.textContent = message;
  }

  public resetToDefaultTab(): void {
    this.activeTab = 'ITEM';
    this.selectedIndex = 0;
    this.lastRenderSignature = '';
  }

  public sync(doc: Document, visible: boolean, save: SaveData): void {
    this.root.hidden = !visible;
    if (!visible) {
      this.lastVisible = false;
      return;
    }
    if (!this.lastVisible) {
      this.activeTab = 'ITEM';
      this.selectedIndex = 0;
      this.lastRenderSignature = '';
      this.statusLine.textContent = 'Select an item to use, equip, or inspect.';
      this.lastVisible = true;
    }

    if (this.selectedIndex >= save.inventory.length) {
      this.selectedIndex = Math.max(0, save.inventory.length - 1);
    }

    const sig = `${this.activeTab}|${this.selectedIndex}|${save.hp}/${save.maxHp}|${save.lv}|${save.weaponId}|${save.armorId}|${save.activeTapeId}|${save.inventory.join(',')}|${save.collectibles.length}`;
    if (sig === this.lastRenderSignature) {
      return;
    }
    this.lastRenderSignature = sig;

    this.syncTabs();
    this.renderLeftRail(doc, save);
    this.renderRightPane(doc, save);
  }

  private makeTabButton(
    doc: Document,
    label: string,
    testId: string,
    tabId: CampTabId,
  ): HTMLButtonElement {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'fresh-btn';
    btn.dataset.testid = testId;
    btn.setAttribute('role', 'tab');
    btn.textContent = label;
    btn.addEventListener('click', () => {
      this.activeTab = tabId;
      this.lastRenderSignature = '';
    });
    return btn;
  }

  private syncTabs(): void {
    const pairs: readonly [HTMLButtonElement, CampTabId][] = [
      [this.tabItem, 'ITEM'],
      [this.tabStat, 'STAT'],
      [this.tabMixtape, 'MIXTAPE'],
      [this.tabCodex, 'CODEX'],
    ];
    for (const [btn, id] of pairs) {
      const selected = this.activeTab === id;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      btn.dataset.selected = selected ? 'true' : 'false';
    }
  }

  private renderLeftRail(doc: Document, save: SaveData): void {
    const weapon = getWeaponById(save.weaponId);
    const armor = getArmorById(save.armorId);
    const atTotal = 10 + (save.lv - 1) * 2 + weapon.atBonus;
    const dfTotal = 10 + (save.lv - 1) * 2 + armor.dfBonus;

    const card = doc.createElement('div');
    card.className = 'camp-stats-card';
    card.innerHTML = '';
    const lines = [
      'FRESH // HOST',
      `LV ${save.lv}`,
      `HP ${save.hp}/${save.maxHp}`,
      `AT ${atTotal} | DF ${dfTotal}`,
      `STYLE ${save.styleScore}`,
      `BAG ${save.inventory.length}/${MAX_INVENTORY_SLOTS}`,
      `BOX ${save.dimensionalBox.length}/${MAX_BOX_SLOTS}`,
      `DAD VISITS ${save.dadState.visits}`,
    ];
    for (const line of lines) {
      const p = doc.createElement('div');
      p.textContent = line;
      card.append(p);
    }
    this.leftStats.replaceChildren(card);
  }

  private renderRightPane(doc: Document, save: SaveData): void {
    if (this.activeTab === 'STAT') {
      const weapon = getWeaponById(save.weaponId);
      const armor = getArmorById(save.armorId);
      const atTotal = 10 + (save.lv - 1) * 2 + weapon.atBonus;
      const dfTotal = 10 + (save.lv - 1) * 2 + armor.dfBonus;

      const statWrap = doc.createElement('div');
      statWrap.className = 'modal-grid';
      const detail = doc.createElement('div');
      detail.className = 'lore-card';
      const lines = [
        `"FRESH" — LV ${save.lv} (EXP ${save.exp})`,
        `HP: ${save.hp} / ${save.maxHp}`,
        `AT: ${atTotal} (${weapon.name} +${weapon.atBonus})`,
        `DF: ${dfTotal} (${armor.name} +${armor.dfBonus})`,
        `SPARED: ${save.sparedCount} | BONKED: ${save.bonkedCount}`,
        `COLLECTIBLES: ${save.collectibles.length}/11`,
        `ACTIVE TAPE: ${MIXTAPES[save.activeTapeId].title}`,
      ];
      for (const l of lines) {
        const div = doc.createElement('div');
        div.textContent = l;
        detail.append(div);
      }
      statWrap.append(detail);
      this.rightPane.replaceChildren(statWrap);
      return;
    }

    if (this.activeTab === 'MIXTAPE') {
      const card = doc.createElement('div');
      card.className = 'lore-card';
      const summary = doc.createElement('div');
      summary.textContent = `Spinning: ${MIXTAPES[save.activeTapeId].title} (${save.unlockedTapes.length}/6 unlocked)`;
      const openDeckBtn = doc.createElement('button');
      openDeckBtn.type = 'button';
      openDeckBtn.className = 'fresh-btn fresh-btn--primary';
      openDeckBtn.textContent = 'Open Boombox Deck';
      openDeckBtn.addEventListener('click', () => {
        this.callbacks.onOpenMixtapeDeck();
      });
      card.append(summary, openDeckBtn);
      this.rightPane.replaceChildren(card);
      return;
    }

    if (this.activeTab === 'CODEX') {
      const card = doc.createElement('div');
      card.className = 'lore-card';
      const summary = doc.createElement('div');
      summary.textContent = `Collectibles: ${save.collectibles.length}/11 | Jokes Heard: ${save.dadState.jokesHeard.length}/18 | Porchlight Discovered: ${save.dadState.discovered ? 'YES' : 'NO'}`;
      const openArchiveBtn = doc.createElement('button');
      openArchiveBtn.type = 'button';
      openArchiveBtn.className = 'fresh-btn fresh-btn--primary';
      openArchiveBtn.textContent = 'Open Full Lore & Shades Codex';
      openArchiveBtn.addEventListener('click', () => {
        this.callbacks.onOpenArchive();
      });
      card.append(summary, openArchiveBtn);
      this.rightPane.replaceChildren(card);
      return;
    }

    if (save.inventory.length === 0) {
      const empty = doc.createElement('div');
      empty.textContent = 'Your SWAG Fanny Pack is empty, brah!';
      this.rightPane.replaceChildren(empty);
      return;
    }

    const list = doc.createElement('div');
    list.className = 'modal-grid';
    for (let idx = 0; idx < save.inventory.length; idx += 1) {
      const itemId = save.inventory[idx];
      if (itemId === undefined) {
        continue;
      }
      const def = getAnyItemById(itemId);
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'fresh-btn';
      btn.dataset.testid = `item-${itemId}`;
      btn.dataset.selected = idx === this.selectedIndex ? 'true' : 'false';
      btn.textContent = def.name;
      const capturedIdx = idx;
      btn.addEventListener('click', () => {
        this.selectedIndex = capturedIdx;
        this.callbacks.onUseOrSelectItem(capturedIdx);
        this.lastRenderSignature = '';
      });
      list.append(btn);
    }

    const selectedId: ItemId | undefined = save.inventory[this.selectedIndex];
    const infoBox = doc.createElement('div');
    infoBox.className = 'lore-card';
    if (selectedId !== undefined) {
      const def = getAnyItemById(selectedId);
      infoBox.textContent = `${def.name}: ${def.description}`;
      const droppable = canDropItem(selectedId);
      this.dropBtn.disabled = !droppable;
      this.dropBtn.setAttribute('aria-disabled', droppable ? 'false' : 'true');
      this.rightPane.replaceChildren(list, infoBox, this.dropBtn);
    } else {
      this.rightPane.replaceChildren(list);
    }
  }
}

export interface FannyPackCallbacks {
  onStash: (index: number) => void;
  onWithdraw: (index: number) => void;
  onClose: () => void;
}

export class FannyPackOverlayView {
  private readonly root: HTMLDivElement;
  private readonly invPane: HTMLDivElement;
  private readonly boxPane: HTMLDivElement;
  private readonly closeBtn: HTMLButtonElement;
  private lastSignature = '';

  constructor(
    doc: Document,
    private readonly callbacks: FannyPackCallbacks,
  ) {
    this.root = doc.createElement('div');
    this.root.className = 'modal-dialog';
    this.root.dataset.testid = 'fanny-pack-overlay';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Dimensional Fanny Pack');
    this.root.hidden = true;

    const header = doc.createElement('div');
    header.className = 'modal-header';
    const title = doc.createElement('h2');
    title.className = 'modal-title';
    title.textContent = 'DIMENSIONAL FANNY PACK';
    this.closeBtn = doc.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'fresh-btn';
    this.closeBtn.dataset.testid = 'btn-close-fanny-pack';
    this.closeBtn.textContent = 'Close';
    this.closeBtn.addEventListener('click', () => {
      callbacks.onClose();
    });
    header.append(title, this.closeBtn);

    const grid = doc.createElement('div');
    grid.className = 'modal-grid';
    this.invPane = doc.createElement('div');
    this.invPane.className = 'camp-stats-card';
    this.boxPane = doc.createElement('div');
    this.boxPane.className = 'camp-stats-card';
    grid.append(this.invPane, this.boxPane);

    this.root.append(header, grid);
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public sync(doc: Document, visible: boolean, save: SaveData): void {
    this.root.hidden = !visible;
    if (!visible) {
      this.lastSignature = '';
      return;
    }

    const sig = `${save.inventory.join(',')}|${save.dimensionalBox.join(',')}`;
    if (sig === this.lastSignature) {
      return;
    }
    this.lastSignature = sig;

    const invHeading = doc.createElement('strong');
    invHeading.textContent = `Active Bag (${save.inventory.length}/${MAX_INVENTORY_SLOTS}) — Tap to Stash`;
    const invNodes: HTMLElement[] = [invHeading];
    for (let i = 0; i < save.inventory.length; i += 1) {
      const id = save.inventory[i];
      if (id === undefined) {
        continue;
      }
      const def = getAnyItemById(id);
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'fresh-btn';
      btn.dataset.testid = `box-stash-${id}`;
      btn.textContent = `Stash ${def.name}`;
      btn.disabled = save.dimensionalBox.length >= MAX_BOX_SLOTS;
      const idx = i;
      btn.addEventListener('click', () => {
        this.callbacks.onStash(idx);
      });
      invNodes.push(btn);
    }
    if (save.inventory.length === 0) {
      const empty = doc.createElement('span');
      empty.textContent = 'Bag is empty.';
      invNodes.push(empty);
    }
    this.invPane.replaceChildren(...invNodes);

    const boxHeading = doc.createElement('strong');
    boxHeading.textContent = `Stash Box (${save.dimensionalBox.length}/${MAX_BOX_SLOTS}) — Tap to Withdraw`;
    const boxNodes: HTMLElement[] = [boxHeading];
    for (let i = 0; i < save.dimensionalBox.length; i += 1) {
      const id = save.dimensionalBox[i];
      if (id === undefined) {
        continue;
      }
      const def = getAnyItemById(id);
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'fresh-btn fresh-btn--primary';
      btn.dataset.testid = `box-withdraw-${id}`;
      btn.textContent = `Withdraw ${def.name}`;
      btn.disabled = save.inventory.length >= MAX_INVENTORY_SLOTS;
      const idx = i;
      btn.addEventListener('click', () => {
        this.callbacks.onWithdraw(idx);
      });
      boxNodes.push(btn);
    }
    if (save.dimensionalBox.length === 0) {
      const empty = doc.createElement('span');
      empty.textContent = 'Stash box is empty.';
      boxNodes.push(empty);
    }
    this.boxPane.replaceChildren(...boxNodes);
  }
}
