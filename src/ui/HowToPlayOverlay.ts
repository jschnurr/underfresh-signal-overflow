export type GuideTabId = 'BASICS' | 'SKATE' | 'COMBAT' | 'SOULS' | 'SECRETS';

export const GUIDE_TAB_ORDER: readonly GuideTabId[] = [
  'BASICS',
  'SKATE',
  'COMBAT',
  'SOULS',
  'SECRETS',
];

export interface GuideRow {
  /** Keycap / swatch label shown on the left (e.g. "Z / Enter"). */
  readonly key: string;
  /** Plain-English explanation. */
  readonly text: string;
  /** Optional color swatch (CSS color) for SOUL / bullet rows. */
  readonly swatch?: string;
}

export interface GuideSection {
  readonly heading: string;
  readonly rows: readonly GuideRow[];
}

export interface GuideTabContent {
  readonly id: GuideTabId;
  readonly label: string;
  readonly testId: string;
  readonly intro: string;
  readonly sections: readonly GuideSection[];
}

export const GUIDE_CONTENT: Readonly<Record<GuideTabId, GuideTabContent>> = {
  BASICS: {
    id: 'BASICS',
    label: 'BASICS',
    testId: 'guide-tab-basics',
    intro:
      "Yo, new homie! I'm Fresh — your host. Explore the AU, chat with the locals, and decide who you FIGHT and who you SPARE. Your choices shape which of the 4 endings you land. Totally radical, no pressure.",
    sections: [
      {
        heading: 'The Goal',
        rows: [
          {
            key: 'Route',
            text: "Fresh's Crib → Neon Snowdin → Carpet Alley → Anti-Void → SAVE Screen → Doodle Sphere. Walk through doorways at the edges of each room to travel.",
          },
          {
            key: 'Endings',
            text: 'Spare everyone, fight everyone, or mix it up. Enemies remember. So does the game.',
          },
        ],
      },
      {
        heading: 'Keyboard Controls',
        rows: [
          { key: 'WASD / Arrows', text: 'Walk around (and move your SOUL in battle).' },
          { key: 'Z / Enter', text: 'Confirm: talk, check stuff, SAVE, pick menu options.' },
          { key: 'X / Shift', text: 'Cancel / back. Hold in battle to slow down and focus.' },
          { key: 'C / Tab', text: 'Camp Menu: items, stats, mixtapes, codex.' },
          { key: 'K', text: 'Toggle Heelies skate mode (way faster).' },
          { key: 'Space', text: 'Kickflip while skating.' },
          { key: 'M', text: 'Boombox Mixtape Deck + FM dial.' },
          { key: 'Esc', text: 'Controls & Settings (accessibility, volume, CRT).' },
          { key: 'H', text: 'Open / close this guide any time you are exploring.' },
        ],
      },
      {
        heading: 'Phone / Touch',
        rows: [
          {
            key: '◀ ▲ ▼ ▶',
            text: 'The on-screen D-pad walks. Z confirms, X cancels, SK8 toggles skating, M opens the Boombox.',
          },
          {
            key: '? GUIDE',
            text: 'Tap the ? GUIDE button in the top bar to open this guide. Battle menus can be tapped directly.',
          },
        ],
      },
      {
        heading: 'Saving & Items',
        rows: [
          {
            key: '★ SAVE',
            text: 'Walk up to a glowing yellow star and press Z to SAVE and heal. Save often, brah.',
          },
          {
            key: 'Fanny Pack',
            text: 'Your bag holds a few items. Stash extras in the Dimensional Fanny Pack box at SAVE points.',
          },
          {
            key: '[ ? ] prompt',
            text: 'When a label pops up over something, you are facing it — press Z to interact.',
          },
        ],
      },
    ],
  },
  SKATE: {
    id: 'SKATE',
    label: 'SKATE',
    testId: 'guide-tab-skate',
    intro:
      'Walking is for squares. Strap on the Heelies and shred the Underground — style points make everything cooler.',
    sections: [
      {
        heading: 'Heelies 101',
        rows: [
          { key: 'K', text: 'Toggle skate mode. You zoom from 135 to 225 px/s.' },
          {
            key: 'Space',
            text: 'Kickflip! Jump over orange cones and curb gaps while rolling.',
          },
          {
            key: 'Rails',
            text: 'Skate onto glowing neon rails to grind them automatically for big STYLE.',
          },
          {
            key: 'OOF!',
            text: 'Bonking a wall is harmless — just a little embarrassing. Pop back up and keep rolling.',
          },
        ],
      },
      {
        heading: 'STYLE',
        rows: [
          {
            key: 'STYLE',
            text: 'Tricks, grinds, rhythm pads and close dodges in battle raise your STYLE (shown in the top bar).',
          },
          {
            key: 'Rhythm Pads',
            text: 'When a button prompt flashes on a pad, hit it on the beat for a combo. Totally PaRappa.',
          },
          {
            key: 'Indoors',
            text: 'Some cozy places ask you to walk. Respect the porch, dude.',
          },
        ],
      },
    ],
  },
  COMBAT: {
    id: 'COMBAT',
    label: 'COMBAT',
    testId: 'guide-tab-combat',
    intro:
      "Battles are turn-based, Undertale style. Pick an action, then survive the enemy's bullet wave inside the box.",
    sections: [
      {
        heading: 'Your Turn',
        rows: [
          {
            key: 'FIGHT',
            text: 'A bar slides across the target. Press Z when it hits the CENTER for max damage (up to 3 hits).',
          },
          {
            key: 'ACT',
            text: 'Talk, joke, censor, hug… Each enemy has ACTs that raise its Mercy. Find what they vibe with.',
          },
          { key: 'ITEM', text: 'Eat snacks to heal or use gear for buffs.' },
          {
            key: 'MERCY',
            text: "When an enemy's name glows yellow (or pink), choose MERCY → Spare. FLEE escapes most fights.",
          },
        ],
      },
      {
        heading: "Enemy's Turn",
        rows: [
          { key: 'Move', text: 'Steer your SOUL heart away from bullets with WASD / Arrows.' },
          {
            key: 'Hold X',
            text: 'Focus: hold X / Shift to move at half speed for tight squeezes.',
          },
          {
            key: 'Graze',
            text: 'Brushing past a bullet without getting hit gives +5 STYLE. Risky. Rad.',
          },
        ],
      },
    ],
  },
  SOULS: {
    id: 'SOULS',
    label: 'SOULS & BULLETS',
    testId: 'guide-tab-souls',
    intro:
      'Your SOUL changes color depending on who you face. The color tells you how it moves — and bullet colors tell you how to dodge.',
    sections: [
      {
        heading: 'SOUL Modes',
        rows: [
          { key: 'RED', swatch: '#ff2a2a', text: 'Free movement in all 8 directions.' },
          {
            key: 'CYAN',
            swatch: '#00f5d4',
            text: 'Skate gravity! Up / W to jump — hold longer to jump higher.',
          },
          {
            key: 'GREEN',
            swatch: '#3cff6e',
            text: 'You stay put. Point your shield with the arrows to block incoming shots.',
          },
          {
            key: 'PURPLE',
            swatch: '#b06cff',
            text: 'Snap between 3 VHS tracks with Up / Down.',
          },
          {
            key: 'YELLOW',
            swatch: '#ffe600',
            text: 'Move freely and press Z to blast attacks out of the air.',
          },
        ],
      },
      {
        heading: 'Bullet Colors',
        rows: [
          { key: 'WHITE', swatch: '#ffffff', text: 'Normal. Just dodge it.' },
          { key: 'CYAN', swatch: '#00f5d4', text: 'Stay STILL and it passes right through you.' },
          {
            key: 'ORANGE',
            swatch: '#ff9f1c',
            text: 'Keep MOVING and it passes right through you.',
          },
          { key: 'GREEN', swatch: '#3cff6e', text: 'Touch it to heal!' },
          {
            key: 'STATIC',
            swatch: '#b06cff',
            text: 'Purple static drains HP over time (KARMA). It will not finish you off by itself.',
          },
        ],
      },
    ],
  },
  SECRETS: {
    id: 'SECRETS',
    label: 'SECRETS',
    testId: 'guide-tab-secrets',
    intro: "No spoilers, homie — but this AU is packed with deep cuts. Here's how to dig.",
    sections: [
      {
        heading: 'Boombox & Mixtapes',
        rows: [
          {
            key: 'M',
            text: 'Swap mixtapes to change the music — NPCs react to what you are spinning.',
          },
          {
            key: 'FM Dial',
            text: 'The Boombox can tune any FM frequency. Most are static… most.',
          },
        ],
      },
      {
        heading: 'Read the Room',
        rows: [
          {
            key: 'Shades',
            text: "Fresh's shades flash words that react to what's happening. They sometimes say more than Fresh does.",
          },
          {
            key: 'Censor',
            text: 'Fresh keeps things rad by censoring the heavy stuff. Not every voice gets censored, though…',
          },
          {
            key: 'Clues',
            text: 'Check sticky notes, cassettes and posters. Listen to what NPCs whisper. Dead ends are not always dead.',
          },
          {
            key: 'Codex',
            text: 'Found something? The Lore & Shades Codex (title screen or Camp → CODEX) remembers it.',
          },
        ],
      },
    ],
  },
};

export interface HowToPlayCallbacks {
  onClose: () => void;
}

export class HowToPlayOverlayView {
  private readonly root: HTMLDivElement;
  private readonly tabButtons = new Map<GuideTabId, HTMLButtonElement>();
  private readonly panel: HTMLDivElement;
  private activeTab: GuideTabId = 'BASICS';
  private renderedTab: GuideTabId | null = null;
  private lastVisible = false;

  constructor(
    private readonly doc: Document,
    callbacks: HowToPlayCallbacks,
  ) {
    this.root = doc.createElement('div');
    this.root.className = 'modal-dialog guide-dialog';
    this.root.dataset.testid = 'how-to-play';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'How to Play');
    this.root.hidden = true;

    const header = doc.createElement('div');
    header.className = 'modal-header';
    const title = doc.createElement('h2');
    title.className = 'modal-title';
    title.textContent = 'HOW TO PLAY // RAD GUIDE';

    const closeBtn = doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'fresh-btn';
    closeBtn.dataset.testid = 'btn-close-guide';
    closeBtn.textContent = 'Close [X]';
    closeBtn.addEventListener('click', () => {
      callbacks.onClose();
    });
    header.append(title, closeBtn);

    const tablist = doc.createElement('div');
    tablist.className = 'modal-tablist';
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', 'Guide sections');
    for (const id of GUIDE_TAB_ORDER) {
      const content = GUIDE_CONTENT[id];
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'fresh-btn';
      btn.dataset.testid = content.testId;
      btn.setAttribute('role', 'tab');
      btn.textContent = content.label;
      btn.addEventListener('click', () => {
        this.setTab(id);
      });
      this.tabButtons.set(id, btn);
      tablist.append(btn);
    }

    this.panel = doc.createElement('div');
    this.panel.className = 'guide-panel';
    this.panel.dataset.testid = 'guide-panel';
    this.panel.setAttribute('role', 'tabpanel');

    const footer = doc.createElement('p');
    footer.className = 'guide-footer';
    footer.textContent = '◀ ▶ switch tabs • Esc / X / H close';

    this.root.append(header, tablist, this.panel, footer);
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public getActiveTab(): GuideTabId {
    return this.activeTab;
  }

  public setTab(id: GuideTabId): void {
    this.activeTab = id;
    this.render();
  }

  /** Cycle tabs (wraps). Positive = next, negative = previous. */
  public cycleTab(delta: number): void {
    const idx = GUIDE_TAB_ORDER.indexOf(this.activeTab);
    const len = GUIDE_TAB_ORDER.length;
    const next = GUIDE_TAB_ORDER[(((idx + delta) % len) + len) % len];
    if (next !== undefined) {
      this.setTab(next);
    }
  }

  public sync(visible: boolean): void {
    this.root.hidden = !visible;
    if (!visible) {
      this.lastVisible = false;
      return;
    }
    if (!this.lastVisible) {
      this.lastVisible = true;
      this.render();
    }
  }

  private render(): void {
    for (const [id, btn] of this.tabButtons) {
      const selected = id === this.activeTab;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      btn.dataset.selected = selected ? 'true' : 'false';
    }
    if (this.renderedTab === this.activeTab && this.panel.childElementCount > 0) {
      return;
    }
    this.renderedTab = this.activeTab;

    const content = GUIDE_CONTENT[this.activeTab];
    const nodes: HTMLElement[] = [];
    const intro = this.doc.createElement('p');
    intro.className = 'guide-intro';
    intro.textContent = content.intro;
    nodes.push(intro);

    for (const section of content.sections) {
      const card = this.doc.createElement('section');
      card.className = 'lore-card guide-section';
      const h = this.doc.createElement('h3');
      h.className = 'guide-heading';
      h.textContent = section.heading;
      const list = this.doc.createElement('dl');
      list.className = 'guide-rows';
      for (const row of section.rows) {
        const dt = this.doc.createElement('dt');
        dt.className = 'guide-key';
        if (row.swatch !== undefined) {
          const sw = this.doc.createElement('span');
          sw.className = 'guide-swatch';
          sw.style.backgroundColor = row.swatch;
          sw.setAttribute('aria-hidden', 'true');
          dt.append(sw);
        }
        const kbd = this.doc.createElement('kbd');
        kbd.textContent = row.key;
        dt.append(kbd);
        const dd = this.doc.createElement('dd');
        dd.className = 'guide-text';
        dd.textContent = row.text;
        list.append(dt, dd);
      }
      card.append(h, list);
      nodes.push(card);
    }
    this.panel.replaceChildren(...nodes);
    this.panel.scrollTop = 0;
  }
}
