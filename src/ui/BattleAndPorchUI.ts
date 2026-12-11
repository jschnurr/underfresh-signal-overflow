import type { SubmenuOptionView } from '../combat/BattleEngine.js';
import type { BattleMenuButton, BattleRenderSnapshot } from '../types/combat.js';
import type { SaveData, SpareColor } from '../types/game.js';
import type { DadMenuAction } from '../types/ui.js';
import { MIXTAPES } from '../lore/items.js';

export interface BattleUICallbacks {
  onSelectRootButton: (button: BattleMenuButton) => void;
  onHoverRootButton: (index: number) => void;
  onSelectSubmenuIndex: (index: number) => void;
  onCancelSubmenu: () => void;
  onConfirmTimingStrike: () => void;
}

const ROOT_COMMANDS: readonly {
  button: BattleMenuButton;
  label: string;
  testId: string;
}[] = [
  { button: 'FIGHT', label: 'FIGHT', testId: 'battle-btn-fight' },
  { button: 'ACT', label: 'ACT', testId: 'battle-btn-act' },
  { button: 'ITEM', label: 'ITEM', testId: 'battle-btn-item' },
  { button: 'MERCY', label: 'MERCY', testId: 'battle-btn-mercy' },
];

function resolveActTestId(optionId: string, index: number): string {
  switch (optionId) {
    case 'ACT_CENSOR':
      return 'battle-act-censor';
    case 'ACT_INVADE_SPACE':
      return 'battle-act-hug';
    case 'ACT_JOKE':
      return 'battle-act-undernovela';
    case 'ACT_REMEMBER_PORCH':
      return 'battle-act-remember-porch';
    default:
      return `battle-act-${index}`;
  }
}

export class BattleUIView {
  private readonly root: HTMLDivElement;
  private readonly rootBar: HTMLDivElement;
  private readonly rootButtons: HTMLButtonElement[] = [];
  private readonly submenuPanel: HTMLDivElement;
  private readonly submenuTitle: HTMLSpanElement;
  private readonly submenuBackBtn: HTMLButtonElement;
  private readonly submenuGrid: HTMLDivElement;
  private readonly strikeBar: HTMLDivElement;
  private readonly strikeBtn: HTMLButtonElement;

  private lastSubmenuSignature = '';

  constructor(
    doc: Document,
    private readonly callbacks: BattleUICallbacks,
  ) {
    this.root = doc.createElement('div');
    this.root.className = 'battle-ui';
    this.root.dataset.testid = 'battle-ui';
    this.root.hidden = true;

    this.submenuPanel = doc.createElement('div');
    this.submenuPanel.className = 'battle-submenu';
    this.submenuPanel.hidden = true;

    const submenuHeader = doc.createElement('div');
    submenuHeader.className = 'battle-submenu-header';
    this.submenuTitle = doc.createElement('span');
    this.submenuBackBtn = doc.createElement('button');
    this.submenuBackBtn.type = 'button';
    this.submenuBackBtn.className = 'fresh-btn';
    this.submenuBackBtn.textContent = 'Back [X]';
    this.submenuBackBtn.addEventListener('click', () => {
      this.callbacks.onCancelSubmenu();
    });
    submenuHeader.append(this.submenuTitle, this.submenuBackBtn);

    this.submenuGrid = doc.createElement('div');
    this.submenuGrid.className = 'battle-submenu-grid';
    this.submenuPanel.append(submenuHeader, this.submenuGrid);

    this.strikeBar = doc.createElement('div');
    this.strikeBar.className = 'battle-submenu';
    this.strikeBar.hidden = true;
    this.strikeBtn = doc.createElement('button');
    this.strikeBtn.type = 'button';
    this.strikeBtn.className = 'fresh-btn fresh-btn--primary';
    this.strikeBtn.dataset.testid = 'battle-strike-btn';
    this.strikeBtn.textContent = 'STRIKE [Z]';
    this.strikeBtn.addEventListener('click', () => {
      this.callbacks.onConfirmTimingStrike();
    });
    this.strikeBar.append(this.strikeBtn);

    this.rootBar = doc.createElement('div');
    this.rootBar.className = 'battle-root-bar';

    for (let i = 0; i < ROOT_COMMANDS.length; i += 1) {
      const cmd = ROOT_COMMANDS[i];
      if (cmd === undefined) {
        continue;
      }
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'battle-cmd-btn';
      btn.dataset.testid = cmd.testId;
      btn.textContent = cmd.label;
      const capturedIdx = i;
      btn.addEventListener('mouseenter', () => {
        this.callbacks.onHoverRootButton(capturedIdx);
      });
      btn.addEventListener('pointerenter', () => {
        this.callbacks.onHoverRootButton(capturedIdx);
      });
      btn.addEventListener('click', () => {
        this.callbacks.onSelectRootButton(cmd.button);
      });
      this.rootButtons.push(btn);
      this.rootBar.append(btn);
    }

    this.root.append(this.submenuPanel, this.strikeBar, this.rootBar);
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public sync(
    doc: Document,
    visible: boolean,
    battleSnap: BattleRenderSnapshot | null,
    submenuOptions: readonly SubmenuOptionView[],
    spareColor: SpareColor,
    hoverIdxOverride: number | null,
    isTouchMode: boolean,
  ): void {
    this.root.hidden = !visible || battleSnap === null;
    if (!visible || battleSnap === null) {
      this.lastSubmenuSignature = '';
      return;
    }

    const activeIdx = hoverIdxOverride ?? battleSnap.menuCursor;
    for (let i = 0; i < this.rootButtons.length; i += 1) {
      const btn = this.rootButtons[i];
      const cmd = ROOT_COMMANDS[i];
      if (btn === undefined || cmd === undefined) {
        continue;
      }
      const selected = i === activeIdx;
      btn.dataset.selected = selected ? 'true' : 'false';
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      if (cmd.button === 'MERCY' && battleSnap.canSpare) {
        btn.dataset.mercyColor = spareColor;
      } else {
        delete btn.dataset.mercyColor;
      }
    }

    const inSubmenu =
      battleSnap.phase === 'SUBMENU_TARGET' ||
      battleSnap.phase === 'SUBMENU_ACT' ||
      battleSnap.phase === 'SUBMENU_ITEM' ||
      battleSnap.phase === 'SUBMENU_MERCY';

    this.submenuPanel.hidden = !inSubmenu;
    this.strikeBar.hidden = !(isTouchMode && battleSnap.phase === 'FIGHT_TIMING_BAR');

    if (!inSubmenu) {
      this.lastSubmenuSignature = '';
      return;
    }

    const sig = `${battleSnap.phase}|${battleSnap.submenuCursor}|${battleSnap.canSpare}|${spareColor}|${submenuOptions.map((o) => `${o.id}:${o.disabled}:${o.highlightGold}`).join(',')}`;
    if (sig === this.lastSubmenuSignature) {
      return;
    }
    this.lastSubmenuSignature = sig;

    this.submenuTitle.textContent = battleSnap.phase.replace('SUBMENU_', '');
    const nodes: HTMLButtonElement[] = [];

    for (let idx = 0; idx < submenuOptions.length; idx += 1) {
      const opt = submenuOptions[idx];
      if (opt === undefined) {
        continue;
      }
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'fresh-btn';
      btn.textContent = opt.label;
      btn.title = opt.description;
      btn.dataset.selected = idx === battleSnap.submenuCursor ? 'true' : 'false';

      if (battleSnap.phase === 'SUBMENU_TARGET') {
        btn.dataset.testid = `battle-act-${idx}`;
        if (opt.highlightGold) {
          btn.dataset.highlight = 'gold';
        }
      } else if (battleSnap.phase === 'SUBMENU_ACT') {
        btn.dataset.testid = resolveActTestId(opt.id, idx);
        if (opt.highlightGold) {
          btn.dataset.highlight = 'gold';
        }
      } else if (battleSnap.phase === 'SUBMENU_ITEM') {
        btn.dataset.testid = `item-${opt.id}`;
        if (opt.highlightGold) {
          btn.dataset.highlight = 'gold';
        }
      } else if (battleSnap.phase === 'SUBMENU_MERCY') {
        if (opt.id === 'MERCY_SPARE') {
          btn.dataset.testid = 'battle-mercy-spare';
          if (battleSnap.canSpare) {
            btn.dataset.mercyColor = spareColor;
          }
        } else {
          btn.dataset.testid = 'battle-mercy-flee';
          if (opt.disabled) {
            btn.setAttribute('aria-disabled', 'true');
            btn.dataset.locked = 'true';
          }
        }
      }

      const capturedIdx = idx;
      btn.addEventListener('click', () => {
        this.callbacks.onSelectSubmenuIndex(capturedIdx);
      });
      nodes.push(btn);
    }

    this.submenuGrid.replaceChildren(...nodes);
  }
}

export class DadPorchOverlayView {
  private readonly root: HTMLDivElement;
  private readonly tapeCaption: HTMLParagraphElement;
  private readonly statsCaption: HTMLParagraphElement;
  private readonly btnJoke: HTMLButtonElement;
  private readonly btnChat: HTMLButtonElement;
  private readonly btnBurger: HTMLButtonElement;
  private readonly btnLeave: HTMLButtonElement;

  constructor(doc: Document, onAction: (action: DadMenuAction) => void) {
    this.root = doc.createElement('div');
    this.root.className = 'modal-dialog modal-dialog--porch';
    this.root.dataset.testid = 'dad-porch-menu';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', "Pops's Porch — Channel 04");
    this.root.hidden = true;

    const header = doc.createElement('div');
    header.className = 'modal-header';
    const title = doc.createElement('h2');
    title.className = 'modal-title';
    title.textContent = "POPS'S PORCH // CHANNEL 04";
    header.append(title);

    this.tapeCaption = doc.createElement('p');
    this.tapeCaption.className = 'dad-tape-caption';

    this.statsCaption = doc.createElement('p');
    this.statsCaption.className = 'dad-tape-caption';

    const grid = doc.createElement('div');
    grid.className = 'dad-menu-grid';

    this.btnJoke = doc.createElement('button');
    this.btnJoke.type = 'button';
    this.btnJoke.className = 'fresh-btn fresh-btn--porch';
    this.btnJoke.dataset.testid = 'btn-dad-joke';
    this.btnJoke.textContent = 'Swap Dad Jokes';
    this.btnJoke.addEventListener('click', () => {
      onAction('JOKE');
    });

    this.btnChat = doc.createElement('button');
    this.btnChat.type = 'button';
    this.btnChat.className = 'fresh-btn fresh-btn--porch';
    this.btnChat.dataset.testid = 'btn-dad-chat';
    this.btnChat.textContent = 'Check In / Chat';
    this.btnChat.addEventListener('click', () => {
      onAction('CHAT');
    });

    this.btnBurger = doc.createElement('button');
    this.btnBurger.type = 'button';
    this.btnBurger.className = 'fresh-btn fresh-btn--porch';
    this.btnBurger.dataset.testid = 'btn-dad-burger';
    this.btnBurger.textContent = 'Porch Grill Burger';
    this.btnBurger.addEventListener('click', () => {
      onAction('BURGER');
    });

    this.btnLeave = doc.createElement('button');
    this.btnLeave.type = 'button';
    this.btnLeave.className = 'fresh-btn fresh-btn--porch';
    this.btnLeave.dataset.testid = 'btn-dad-leave';
    this.btnLeave.textContent = 'Leave Porch';
    this.btnLeave.addEventListener('click', () => {
      onAction('LEAVE');
    });

    grid.append(this.btnJoke, this.btnChat, this.btnBurger, this.btnLeave);
    this.root.append(header, this.tapeCaption, this.statsCaption, grid);
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public sync(visible: boolean, save: SaveData): void {
    this.root.hidden = !visible;
    if (!visible) {
      return;
    }

    const tapeReaction =
      MIXTAPES[save.activeTapeId].npcReactions.DAD ??
      "Take a seat on the cedar boards, champ. You're doing great.";
    this.tapeCaption.textContent = `Pops: "${tapeReaction}"`;
    this.statsCaption.textContent = `Visits: ${save.dadState.visits} | Dad Jokes Heard: ${save.dadState.jokesHeard.length}/18 | HP: ${save.hp}/${save.maxHp}`;
  }
}
