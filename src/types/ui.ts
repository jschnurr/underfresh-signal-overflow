import type {
  FreshStateSnapshot,
  PortraitExpression,
  SettingsData,
  ShadeWord,
  SpeakerId,
  TapeId,
} from './game.js';

export interface DialogueUIState {
  open: boolean;
  speaker: SpeakerId | null;
  expression: PortraitExpression | null;
  shadeWord: ShadeWord;
  fullText: string;
  visibleText: string;
  isComplete: boolean;
  censoredCount: number;
  uncensoredOverride: boolean;
  pageIndex: number;
  totalPages: number;
  position: 'top' | 'bottom';
}

export interface MixtapeToast {
  tapeId: TapeId;
  title: string;
  visible: boolean;
  remainingMs: number;
}

export type DadMenuAction = 'JOKE' | 'CHAT' | 'BURGER' | 'KEEPSAKE' | 'LEAVE';

export interface UIActionCallbacks {
  onNewGame: () => void;
  onContinue: () => void;
  onOpenArchive: () => void;
  onOpenSettings: () => void;
  onCloseOverlay: () => void;
  onResetGame: () => void;
  onReloadLastSave: () => void;
  onSelectTape: (tapeId: TapeId) => void;
  onUpdateSettings: (partial: Partial<SettingsData>) => void;
  onDadMenuAction: (action: DadMenuAction) => void;
  onUnlockAudioGesture: () => void;
}

export interface IUIShell {
  mount(root: HTMLElement, callbacks: UIActionCallbacks): void;
  sync(
    snapshot: FreshStateSnapshot,
    settings: SettingsData,
    dialogueState: DialogueUIState,
    toast: MixtapeToast | null,
  ): void;
  announceAria(message: string): void;
  showToast(message: string, durationMs?: number): void;
  unmount(): void;
}
