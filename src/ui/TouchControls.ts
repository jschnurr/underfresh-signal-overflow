import type { InputManager } from '../engine/InputManager.js';
import type { InputAction, TouchControlsMode } from '../types/game.js';

interface TouchButtonSpec {
  testId: string;
  label: string;
  ariaLabel: string;
  action: InputAction;
}

const DPAD_SLOTS: readonly (TouchButtonSpec | null)[] = [
  null,
  { testId: 'touch-up', label: '▲', ariaLabel: 'Up', action: 'UP' },
  null,
  { testId: 'touch-left', label: '◀', ariaLabel: 'Left', action: 'LEFT' },
  null,
  { testId: 'touch-right', label: '▶', ariaLabel: 'Right', action: 'RIGHT' },
  null,
  { testId: 'touch-down', label: '▼', ariaLabel: 'Down', action: 'DOWN' },
  null,
];

const ACTION_SLOTS: readonly TouchButtonSpec[] = [
  { testId: 'touch-z', label: 'Z', ariaLabel: 'Z Confirm', action: 'CONFIRM' },
  { testId: 'touch-x', label: 'X', ariaLabel: 'X Cancel', action: 'CANCEL' },
  { testId: 'touch-sk8', label: 'SK8', ariaLabel: 'Skate Toggle', action: 'SKATE' },
  { testId: 'touch-m', label: 'M', ariaLabel: 'M Mixtape', action: 'BOOMBOX' },
];

export function shouldShowTouchControls(mode: TouchControlsMode, win: Window | null): boolean {
  if (mode === 'on') {
    return true;
  }
  if (mode === 'off') {
    return false;
  }
  if (win === null) {
    return false;
  }
  const narrow = win.innerWidth < 768;
  const coarse =
    typeof win.matchMedia === 'function' && win.matchMedia('(pointer: coarse)').matches;
  const touchPoints = typeof win.navigator !== 'undefined' && win.navigator.maxTouchPoints > 0;
  return narrow || coarse || touchPoints;
}

export class TouchControlsView {
  private container: HTMLElement | null = null;
  private input: InputManager | null = null;
  private onGestureUnlock: (() => void) | null = null;

  public mount(
    doc: Document,
    container: HTMLElement,
    input: InputManager,
    onGestureUnlock: () => void,
  ): void {
    this.container = container;
    this.input = input;
    this.onGestureUnlock = onGestureUnlock;

    const dpad = doc.createElement('div');
    dpad.className = 'touch-dpad';
    for (const slot of DPAD_SLOTS) {
      if (slot === null) {
        const spacer = doc.createElement('div');
        spacer.className = 'touch-spacer';
        spacer.setAttribute('aria-hidden', 'true');
        dpad.append(spacer);
      } else {
        dpad.append(this.createTouchButton(doc, slot));
      }
    }

    const actions = doc.createElement('div');
    actions.className = 'touch-actions';
    for (const spec of ACTION_SLOTS) {
      actions.append(this.createTouchButton(doc, spec));
    }

    container.replaceChildren(dpad, actions);
  }

  public sync(mode: TouchControlsMode, win: Window | null, hiddenByModal = false): boolean {
    const visible = !hiddenByModal && shouldShowTouchControls(mode, win);
    if (this.container !== null) {
      this.container.hidden = !visible;
    }
    return visible;
  }

  public unmount(): void {
    if (this.container !== null) {
      this.container.replaceChildren();
      this.container.hidden = true;
    }
    this.container = null;
    this.input = null;
    this.onGestureUnlock = null;
  }

  private createTouchButton(doc: Document, spec: TouchButtonSpec): HTMLButtonElement {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'touch-btn';
    btn.dataset.testid = spec.testId;
    btn.setAttribute('aria-label', spec.ariaLabel);
    btn.textContent = spec.label;

    const press = (): void => {
      btn.dataset.active = 'true';
      this.onGestureUnlock?.();
      this.input?.setVirtualButton(spec.action, true);
    };

    const release = (): void => {
      delete btn.dataset.active;
      this.input?.setVirtualButton(spec.action, false);
    };

    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('touchstart', press, { passive: true });
    btn.addEventListener('touchend', release);
    btn.addEventListener('touchcancel', release);

    return btn;
  }
}
