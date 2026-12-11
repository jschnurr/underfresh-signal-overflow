import { InputManager, SeededRNG, createDefaultSaveData } from '../../../src/engine/index.js';
import type { InputAction, InputSnapshot, SaveData } from '../../../src/types/game.js';

export function makeSave(overrides?: Partial<SaveData>): SaveData {
  const base = createDefaultSaveData();
  if (overrides === undefined) {
    return base;
  }
  return {
    ...base,
    ...overrides,
    inventory: overrides.inventory !== undefined ? [...overrides.inventory] : [...base.inventory],
    dimensionalBox:
      overrides.dimensionalBox !== undefined
        ? [...overrides.dimensionalBox]
        : [...base.dimensionalBox],
    unlockedTapes:
      overrides.unlockedTapes !== undefined
        ? [...overrides.unlockedTapes]
        : [...base.unlockedTapes],
    collectibles:
      overrides.collectibles !== undefined ? [...overrides.collectibles] : [...base.collectibles],
    flags: overrides.flags !== undefined ? { ...overrides.flags } : { ...base.flags },
    dadState:
      overrides.dadState !== undefined
        ? { ...base.dadState, ...overrides.dadState }
        : { ...base.dadState },
  };
}

export function makeRng(seed = 0x19950401): SeededRNG {
  return new SeededRNG(seed);
}

export function makeInputSnapshot(options?: {
  readonly held?: readonly InputAction[];
  readonly justPressed?: readonly InputAction[];
  readonly phaseLocked?: boolean;
  readonly pointer?: {
    readonly x: number;
    readonly y: number;
    readonly down: boolean;
    readonly justClicked: boolean;
  };
}): InputSnapshot {
  const heldSet = new Set<InputAction>(options?.held ?? []);
  const justSet = new Set<InputAction>(options?.justPressed ?? []);

  const right = heldSet.has('RIGHT') ? 1 : 0;
  const left = heldSet.has('LEFT') ? 1 : 0;
  const down = heldSet.has('DOWN') ? 1 : 0;
  const up = heldSet.has('UP') ? 1 : 0;
  const diffX = right - left;
  const diffY = down - up;
  const rawX: -1 | 0 | 1 = diffX > 0 ? 1 : diffX < 0 ? -1 : 0;
  const rawY: -1 | 0 | 1 = diffY > 0 ? 1 : diffY < 0 ? -1 : 0;
  const diag = rawX !== 0 && rawY !== 0;

  return {
    moveX: rawX === 0 ? 0 : diag ? rawX * Math.SQRT1_2 : rawX,
    moveY: rawY === 0 ? 0 : diag ? rawY * Math.SQRT1_2 : rawY,
    rawX,
    rawY,
    phaseLocked: options?.phaseLocked ?? false,
    pointer: options?.pointer ?? { x: 0, y: 0, down: false, justClicked: false },
    isHeld: (action) => heldSet.has(action),
    isJustPressed: (action) => !(options?.phaseLocked ?? false) && justSet.has(action),
    consumeJustPressed: (action) => {
      if (options?.phaseLocked === true || !justSet.has(action)) {
        return false;
      }
      justSet.delete(action);
      return true;
    },
  };
}

export function makeInputManager(): InputManager {
  return new InputManager();
}
