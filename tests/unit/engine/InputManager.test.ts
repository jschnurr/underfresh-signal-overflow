import { describe, expect, it, vi } from 'vitest';
import { InputManager } from '../../../src/engine/InputManager.js';

describe('InputManager', () => {
  it('maps canonical keys and ignores unmapped keys', () => {
    const input = new InputManager();

    expect(input.handleKeyDown('KeyW')).toBe('UP');
    expect(input.handleKeyDown('ArrowDown')).toBe('DOWN');
    expect(input.handleKeyDown('KeyA')).toBe('LEFT');
    expect(input.handleKeyDown('ArrowRight')).toBe('RIGHT');
    expect(input.handleKeyDown('KeyZ')).toBe('CONFIRM');
    expect(input.handleKeyDown('Enter')).toBe('CONFIRM');
    expect(input.handleKeyDown('KeyX')).toBe('CANCEL');
    expect(input.handleKeyDown('ShiftLeft')).toBe('CANCEL');
    expect(input.handleKeyDown('KeyC')).toBe('MENU');
    expect(input.handleKeyDown('Tab')).toBe('MENU');
    expect(input.handleKeyDown('KeyK')).toBe('SKATE');
    expect(input.handleKeyDown('Space')).toBe('TRICK');
    expect(input.handleKeyDown('KeyM')).toBe('BOOMBOX');
    expect(input.handleKeyDown('Escape')).toBe('PAUSE');
    expect(input.handleKeyDown('F12')).toBeNull();
  });

  it('cancels simultaneous opposite keys cleanly to 0 across keyboard and virtual inputs', () => {
    const input = new InputManager();

    input.handleKeyDown('ArrowLeft');
    input.handleKeyDown('ArrowRight');
    expect(input.getMovementVector()).toEqual({ x: 0, y: 0, rawX: 0, rawY: 0 });

    input.handleKeyUp('ArrowLeft');
    expect(input.getMovementVector()).toEqual({ x: 1, y: 0, rawX: 1, rawY: 0 });

    input.setVirtualButton('LEFT', true);
    expect(input.getMovementVector()).toEqual({ x: 0, y: 0, rawX: 0, rawY: 0 });

    input.setVirtualButton('UP', true);
    input.handleKeyDown('KeyS');
    expect(input.getMovementVector().y).toBe(0);
  });

  it('normalizes diagonal movement by 1/sqrt(2)', () => {
    const input = new InputManager();
    input.handleKeyDown('ArrowUp');
    input.handleKeyDown('ArrowRight');

    const vec = input.getMovementVector();
    expect(vec.rawX).toBe(1);
    expect(vec.rawY).toBe(-1);
    expect(vec.x).toBeCloseTo(1 / Math.SQRT2, 10);
    expect(vec.y).toBeCloseTo(-1 / Math.SQRT2, 10);
    expect(Math.hypot(vec.x, vec.y)).toBeCloseTo(1, 10);
  });

  it('ignores OS repeat for justPressed and handles multi-source held tracking', () => {
    const input = new InputManager();
    input.handleKeyDown('KeyA', false);
    expect(input.isJustPressed('LEFT')).toBe(true);
    expect(input.consumeJustPressed('LEFT')).toBe(true);
    expect(input.consumeJustPressed('LEFT')).toBe(false);

    input.handleKeyDown('KeyA', true);
    expect(input.isJustPressed('LEFT')).toBe(false);

    // Multi-source held: KeyA + ArrowLeft + virtual LEFT
    input.handleKeyDown('ArrowLeft', false);
    input.setVirtualButton('LEFT', true);
    input.handleKeyUp('KeyA');
    expect(input.isHeld('LEFT')).toBe(true);
    input.handleKeyUp('ArrowLeft');
    expect(input.isHeld('LEFT')).toBe(true);
    input.setVirtualButton('LEFT', false);
    expect(input.isHeld('LEFT')).toBe(false);
  });

  it('enforces phaseLockMs anti-mash guard while preserving movement vector', () => {
    const input = new InputManager();
    input.handleKeyDown('KeyZ');
    expect(input.isJustPressed('CONFIRM')).toBe(true);

    input.lockPhase(100);
    expect(input.getPhaseLockRemainingMs()).toBe(100);
    expect(input.isJustPressed('CONFIRM')).toBe(false);

    input.handleKeyDown('Enter');
    input.handleKeyDown('ArrowRight');
    const snapLocked = input.getSnapshot();
    expect(snapLocked.phaseLocked).toBe(true);
    expect(snapLocked.isJustPressed('CONFIRM')).toBe(false);
    expect(snapLocked.consumeJustPressed('CONFIRM')).toBe(false);
    expect(snapLocked.moveX).toBe(1);

    input.advanceFrame(60);
    expect(input.getPhaseLockRemainingMs()).toBe(40);
    input.advanceFrame(45);
    expect(input.getPhaseLockRemainingMs()).toBe(0);

    input.handleKeyDown('Space');
    expect(input.getSnapshot().isJustPressed('TRICK')).toBe(true);
  });

  it('tracks pointer clicks, virtual pointer actions, and clears on blur/clearAll', () => {
    const input = new InputManager();
    input.setPointerState(120, 80, true, 'CONFIRM');
    expect(input.isHeld('CONFIRM')).toBe(true);
    expect(input.isJustPressed('CONFIRM')).toBe(true);
    expect(input.getSnapshot().pointer).toEqual({
      x: 120,
      y: 80,
      down: true,
      justClicked: true,
    });

    input.setPointerState(120, 80, false, 'CONFIRM');
    expect(input.isHeld('CONFIRM')).toBe(false);

    input.handleKeyDown('KeyK');
    input.clearAll();
    expect(input.isHeld('SKATE')).toBe(false);
    expect(input.isJustPressed('SKATE')).toBe(false);
  });

  it('attaches DOM listeners with scroll prevention, coordinate scaling, blur clear, and clean detach', () => {
    const input = new InputManager();
    const div = document.createElement('div');
    document.body.appendChild(div);
    vi.spyOn(div, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      top: 20,
      width: 320,
      height: 240,
      right: 330,
      bottom: 260,
      x: 10,
      y: 20,
      toJSON: () => ({}),
    });

    const cleanup = input.attach(window, div);

    const arrowEv = new KeyboardEvent('keydown', { code: 'ArrowUp', cancelable: true });
    window.dispatchEvent(arrowEv);
    expect(arrowEv.defaultPrevented).toBe(true);
    expect(input.isHeld('UP')).toBe(true);

    // Editable input targets should not be hijacked
    const field = document.createElement('input');
    document.body.appendChild(field);
    field.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true }),
    );
    expect(input.isHeld('TRICK')).toBe(false);

    // Pointer scaling to 640x480 logical space
    const ptrDown = new MouseEvent('pointerdown', { clientX: 170, clientY: 140 });
    div.dispatchEvent(ptrDown);
    expect(input.getSnapshot().pointer.x).toBeCloseTo(320, 5);
    expect(input.getSnapshot().pointer.y).toBeCloseTo(240, 5);
    expect(input.getSnapshot().pointer.down).toBe(true);

    const ptrUp = new MouseEvent('pointerup', { clientX: 170, clientY: 140 });
    div.dispatchEvent(ptrUp);
    expect(input.getSnapshot().pointer.down).toBe(false);

    window.dispatchEvent(new Event('blur'));
    expect(input.isHeld('UP')).toBe(false);

    cleanup();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM' }));
    expect(input.isHeld('BOOMBOX')).toBe(false);

    div.remove();
    field.remove();
  });
});
