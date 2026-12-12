import type { InputAction, InputSnapshot, PointerSnapshot } from '../types/game.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants.js';

export const KEY_TO_ACTION: ReadonlyMap<string, InputAction> = new Map<string, InputAction>([
  ['KeyW', 'UP'],
  ['ArrowUp', 'UP'],
  ['KeyS', 'DOWN'],
  ['ArrowDown', 'DOWN'],
  ['KeyA', 'LEFT'],
  ['ArrowLeft', 'LEFT'],
  ['KeyD', 'RIGHT'],
  ['ArrowRight', 'RIGHT'],
  ['KeyZ', 'CONFIRM'],
  ['Enter', 'CONFIRM'],
  ['KeyX', 'CANCEL'],
  ['ShiftLeft', 'CANCEL'],
  ['ShiftRight', 'CANCEL'],
  ['KeyC', 'MENU'],
  ['Tab', 'MENU'],
  ['KeyK', 'SKATE'],
  ['Space', 'TRICK'],
  ['KeyM', 'BOOMBOX'],
  ['Escape', 'PAUSE'],
  ['KeyH', 'HELP'],
]);

const PREVENT_DEFAULT_CODES: ReadonlySet<string> = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'Tab',
]);

function isEditableTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export class InputManager {
  private readonly heldKeyCodes = new Set<string>();
  private readonly virtualHeld = new Set<InputAction>();
  private readonly pointerActionHeld = new Set<InputAction>();
  private readonly justPressedSet = new Set<InputAction>();
  private phaseLockRemainingMs = 0;
  private pointerState: PointerSnapshot = {
    x: 0,
    y: 0,
    down: false,
    justClicked: false,
  };
  private detachCallback: (() => void) | null = null;

  public handleKeyDown(code: string, repeat = false): InputAction | null {
    const action = KEY_TO_ACTION.get(code);
    if (action === undefined) {
      return null;
    }
    if (repeat) {
      return action;
    }
    const wasHeld = this.isHeld(action);
    this.heldKeyCodes.add(code);
    if (!wasHeld && this.phaseLockRemainingMs <= 0) {
      this.justPressedSet.add(action);
    }
    return action;
  }

  public handleKeyUp(code: string): void {
    this.heldKeyCodes.delete(code);
  }

  public setVirtualButton(action: InputAction, pressed: boolean): void {
    if (pressed) {
      const wasHeld = this.isHeld(action);
      this.virtualHeld.add(action);
      if (!wasHeld && this.phaseLockRemainingMs <= 0) {
        this.justPressedSet.add(action);
      }
    } else {
      this.virtualHeld.delete(action);
    }
  }

  public setPointerState(x: number, y: number, down: boolean, action?: InputAction): void {
    const prevDown = this.pointerState.down;
    const safeX = Number.isFinite(x) ? x : this.pointerState.x;
    const safeY = Number.isFinite(y) ? y : this.pointerState.y;
    const clicked = !prevDown && down && this.phaseLockRemainingMs <= 0;

    this.pointerState = {
      x: safeX,
      y: safeY,
      down,
      justClicked: this.pointerState.justClicked || clicked,
    };

    if (action !== undefined) {
      if (down) {
        const wasHeld = this.isHeld(action);
        this.pointerActionHeld.add(action);
        if (!wasHeld && this.phaseLockRemainingMs <= 0) {
          this.justPressedSet.add(action);
        }
      } else {
        this.pointerActionHeld.delete(action);
      }
    }
  }

  public lockPhase(durationMs: number): void {
    const safeMs = Number.isFinite(durationMs) ? Math.max(0, durationMs) : 0;
    this.phaseLockRemainingMs = Math.max(this.phaseLockRemainingMs, safeMs);
    this.justPressedSet.clear();
    this.pointerState = {
      ...this.pointerState,
      justClicked: false,
    };
  }

  public getPhaseLockRemainingMs(): number {
    return this.phaseLockRemainingMs;
  }

  public advanceFrame(dtMs: number): void {
    this.justPressedSet.clear();
    this.pointerState = {
      ...this.pointerState,
      justClicked: false,
    };
    const safeDt = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
    this.phaseLockRemainingMs = Math.max(0, this.phaseLockRemainingMs - safeDt);
  }

  public isHeld(action: InputAction): boolean {
    if (this.virtualHeld.has(action) || this.pointerActionHeld.has(action)) {
      return true;
    }
    for (const code of this.heldKeyCodes) {
      if (KEY_TO_ACTION.get(code) === action) {
        return true;
      }
    }
    return false;
  }

  public isJustPressed(action: InputAction): boolean {
    if (this.phaseLockRemainingMs > 0) {
      return false;
    }
    return this.justPressedSet.has(action);
  }

  public consumeJustPressed(action: InputAction): boolean {
    if (!this.isJustPressed(action)) {
      return false;
    }
    this.justPressedSet.delete(action);
    return true;
  }

  public getMovementVector(): {
    x: number;
    y: number;
    rawX: -1 | 0 | 1;
    rawY: -1 | 0 | 1;
  } {
    const right = this.isHeld('RIGHT') ? 1 : 0;
    const left = this.isHeld('LEFT') ? 1 : 0;
    const down = this.isHeld('DOWN') ? 1 : 0;
    const up = this.isHeld('UP') ? 1 : 0;

    const diffX = right - left;
    const diffY = down - up;
    const rawX: -1 | 0 | 1 = diffX > 0 ? 1 : diffX < 0 ? -1 : 0;
    const rawY: -1 | 0 | 1 = diffY > 0 ? 1 : diffY < 0 ? -1 : 0;

    if (rawX !== 0 && rawY !== 0) {
      return {
        x: rawX / Math.SQRT2,
        y: rawY / Math.SQRT2,
        rawX,
        rawY,
      };
    }

    return {
      x: rawX === 0 ? 0 : rawX,
      y: rawY === 0 ? 0 : rawY,
      rawX,
      rawY,
    };
  }

  public getSnapshot(): InputSnapshot {
    const vec = this.getMovementVector();
    const pointerCopy: PointerSnapshot = { ...this.pointerState };
    return {
      moveX: vec.x,
      moveY: vec.y,
      rawX: vec.rawX,
      rawY: vec.rawY,
      phaseLocked: this.phaseLockRemainingMs > 0,
      pointer: pointerCopy,
      isHeld: (action) => this.isHeld(action),
      isJustPressed: (action) => this.isJustPressed(action),
      consumeJustPressed: (action) => this.consumeJustPressed(action),
    };
  }

  public clearAll(): void {
    this.heldKeyCodes.clear();
    this.virtualHeld.clear();
    this.pointerActionHeld.clear();
    this.justPressedSet.clear();
    this.pointerState = {
      ...this.pointerState,
      down: false,
      justClicked: false,
    };
  }

  public attach(keyTarget: EventTarget, pointerTarget?: HTMLElement): () => void {
    this.detach();

    const onKeyDown = (event: Event): void => {
      if (!('code' in event) || typeof event.code !== 'string') {
        return;
      }
      if (isEditableTarget(event.target)) {
        return;
      }
      if (PREVENT_DEFAULT_CODES.has(event.code)) {
        event.preventDefault();
      }
      const repeat = 'repeat' in event && event.repeat === true;
      this.handleKeyDown(event.code, repeat);
    };

    const onKeyUp = (event: Event): void => {
      if (!('code' in event) || typeof event.code !== 'string') {
        return;
      }
      this.handleKeyUp(event.code);
    };

    const onBlur = (): void => {
      this.clearAll();
    };

    const onVisibilityChange = (): void => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        this.clearAll();
      }
    };

    keyTarget.addEventListener('keydown', onKeyDown);
    keyTarget.addEventListener('keyup', onKeyUp);
    keyTarget.addEventListener('blur', onBlur);

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    const toLogical = (clientX: number, clientY: number): { x: number; y: number } => {
      if (pointerTarget === undefined) {
        return { x: clientX, y: clientY };
      }
      const rect = pointerTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return { x: 0, y: 0 };
      }
      const lx = Math.max(
        0,
        Math.min(LOGICAL_WIDTH, ((clientX - rect.left) / rect.width) * LOGICAL_WIDTH),
      );
      const ly = Math.max(
        0,
        Math.min(LOGICAL_HEIGHT, ((clientY - rect.top) / rect.height) * LOGICAL_HEIGHT),
      );
      return { x: lx, y: ly };
    };

    const onPointerDown = (event: Event): void => {
      if (
        !('clientX' in event) ||
        typeof event.clientX !== 'number' ||
        !('clientY' in event) ||
        typeof event.clientY !== 'number'
      ) {
        return;
      }
      const coords = toLogical(event.clientX, event.clientY);
      this.setPointerState(coords.x, coords.y, true);
    };

    const onPointerMove = (event: Event): void => {
      if (
        !('clientX' in event) ||
        typeof event.clientX !== 'number' ||
        !('clientY' in event) ||
        typeof event.clientY !== 'number'
      ) {
        return;
      }
      const coords = toLogical(event.clientX, event.clientY);
      this.setPointerState(coords.x, coords.y, this.pointerState.down);
    };

    const onPointerUp = (event: Event): void => {
      if (
        !('clientX' in event) ||
        typeof event.clientX !== 'number' ||
        !('clientY' in event) ||
        typeof event.clientY !== 'number'
      ) {
        return;
      }
      const coords = toLogical(event.clientX, event.clientY);
      this.setPointerState(coords.x, coords.y, false);
    };

    if (pointerTarget !== undefined) {
      pointerTarget.addEventListener('pointerdown', onPointerDown);
      pointerTarget.addEventListener('pointermove', onPointerMove);
      pointerTarget.addEventListener('pointerup', onPointerUp);
      pointerTarget.addEventListener('pointercancel', onPointerUp);
    }

    const cleanup = (): void => {
      keyTarget.removeEventListener('keydown', onKeyDown);
      keyTarget.removeEventListener('keyup', onKeyUp);
      keyTarget.removeEventListener('blur', onBlur);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      if (pointerTarget !== undefined) {
        pointerTarget.removeEventListener('pointerdown', onPointerDown);
        pointerTarget.removeEventListener('pointermove', onPointerMove);
        pointerTarget.removeEventListener('pointerup', onPointerUp);
        pointerTarget.removeEventListener('pointercancel', onPointerUp);
      }
      this.detachCallback = null;
    };

    this.detachCallback = cleanup;
    return cleanup;
  }

  public detach(): void {
    this.detachCallback?.();
  }
}
