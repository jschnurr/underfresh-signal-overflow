const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function isElementVisibleForFocus(el: HTMLElement, doc: Document): boolean {
  if (el.hasAttribute('hidden') || el.closest('[hidden]') !== null) {
    return false;
  }
  const win = doc.defaultView;
  if (win !== null) {
    const style = win.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }
  }
  return true;
}

export class ModalFocusManager {
  private win: Window | null = null;
  private doc: Document | null = null;
  private overlayRoot: HTMLElement | null = null;
  private activeDialog: HTMLElement | null = null;
  private previousFocus: HTMLElement | null = null;
  private fallbackFocusTarget: HTMLElement | null = null;
  private attached = false;

  private readonly onKeyDownCapture = (event: KeyboardEvent): void => {
    if (this.doc === null || this.overlayRoot === null) {
      return;
    }
    const dialog = this.resolveCurrentDialog();
    if (dialog === null) {
      return;
    }
    if (event.key !== 'Tab' && event.code !== 'Tab') {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const focusables = this.collectFocusables(dialog);
    if (focusables.length === 0) {
      dialog.focus();
      return;
    }

    const active = this.doc.activeElement;
    const currentIdx = active instanceof HTMLElement ? focusables.indexOf(active) : -1;

    let nextIdx: number;
    if (currentIdx === -1) {
      nextIdx = event.shiftKey ? focusables.length - 1 : 0;
    } else if (event.shiftKey) {
      nextIdx = (currentIdx - 1 + focusables.length) % focusables.length;
    } else {
      nextIdx = (currentIdx + 1) % focusables.length;
    }

    const target = focusables[nextIdx];
    target?.focus();
  };

  public attach(
    win: Window,
    doc: Document,
    overlayRoot: HTMLElement,
    fallbackFocusTarget: HTMLElement | null = null,
  ): void {
    if (this.attached) {
      this.detach();
    }
    this.win = win;
    this.doc = doc;
    this.overlayRoot = overlayRoot;
    this.fallbackFocusTarget = fallbackFocusTarget;
    this.win.addEventListener('keydown', this.onKeyDownCapture, { capture: true });
    this.attached = true;
  }

  public detach(): void {
    if (this.attached && this.win !== null) {
      this.win.removeEventListener('keydown', this.onKeyDownCapture, { capture: true });
    }
    this.attached = false;
    this.win = null;
    this.doc = null;
    this.overlayRoot = null;
    this.activeDialog = null;
    this.previousFocus = null;
    this.fallbackFocusTarget = null;
  }

  public syncActiveDialog(dialogEl: HTMLElement | null): void {
    if (this.doc === null) {
      return;
    }
    if (dialogEl === this.activeDialog) {
      if (
        dialogEl !== null &&
        dialogEl.isConnected &&
        (this.doc.activeElement === null || !dialogEl.contains(this.doc.activeElement))
      ) {
        this.focusInitialInDialog(dialogEl);
      }
      return;
    }

    if (dialogEl !== null) {
      if (this.activeDialog === null) {
        const currentActive = this.doc.activeElement;
        if (currentActive instanceof HTMLElement && !dialogEl.contains(currentActive)) {
          this.previousFocus = currentActive;
        }
      }
      this.activeDialog = dialogEl;
      this.focusInitialInDialog(dialogEl);
      return;
    }

    this.activeDialog = null;
    const restoreTarget = this.previousFocus;
    this.previousFocus = null;

    if (
      restoreTarget !== null &&
      restoreTarget.isConnected &&
      isElementVisibleForFocus(restoreTarget, this.doc) &&
      !(restoreTarget instanceof HTMLButtonElement && restoreTarget.disabled)
    ) {
      restoreTarget.focus();
    } else if (this.fallbackFocusTarget?.isConnected === true) {
      this.fallbackFocusTarget.focus();
    }
  }

  public hasOpenDialog(): boolean {
    return this.resolveCurrentDialog() !== null;
  }

  private resolveCurrentDialog(): HTMLElement | null {
    if (this.activeDialog?.isConnected === true) {
      return this.activeDialog;
    }
    if (this.overlayRoot === null) {
      return null;
    }
    const found = this.overlayRoot.querySelector('[role="dialog"]');
    return found instanceof HTMLElement ? found : null;
  }

  private collectFocusables(dialog: HTMLElement): HTMLElement[] {
    if (this.doc === null) {
      return [];
    }
    const nodes = dialog.querySelectorAll(FOCUSABLE_SELECTOR);
    const result: HTMLElement[] = [];
    for (const node of nodes) {
      if (node instanceof HTMLElement && isElementVisibleForFocus(node, this.doc)) {
        result.push(node);
      }
    }
    return result;
  }

  private focusInitialInDialog(dialog: HTMLElement): void {
    const focusables = this.collectFocusables(dialog);
    if (focusables.length > 0 && focusables[0] !== undefined) {
      focusables[0].focus();
    } else {
      if (!dialog.hasAttribute('tabindex')) {
        dialog.setAttribute('tabindex', '-1');
      }
      dialog.focus();
    }
  }
}
