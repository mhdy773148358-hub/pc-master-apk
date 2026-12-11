// Dispatches authentic pointer, click, double-click, right-click, range-slider drag,
// and double-click text selection events from the 3D/2D Touchpad onto the virtual screen DOM.

let lastLeftClickAt = 0;
let lastLeftClickTarget: Element | null = null;
let lastHoveredEl: Element | null = null;
let draggingActive = false;
let activeRangeEl: HTMLInputElement | null = null;
let lastVirtualFocusedInput: HTMLInputElement | HTMLTextAreaElement | null = null;

function isTextEditableInput(
  el: Element | null,
): el is HTMLInputElement | HTMLTextAreaElement {
  if (!el) return false;
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName === 'INPUT') {
    const t = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return !['range', 'checkbox', 'radio', 'color', 'file', 'button', 'submit', 'hidden'].includes(
      t,
    );
  }
  return false;
}

function isRangeInput(el: Element | null): el is HTMLInputElement {
  return (
    Boolean(el) &&
    el?.tagName === 'INPUT' &&
    ((el as HTMLInputElement).type || '').toLowerCase() === 'range'
  );
}

function updateRangeInputFromClientX(rangeEl: HTMLInputElement, clientX: number) {
  const rect = rangeEl.getBoundingClientRect();
  if (rect.width <= 0) return;

  let ratio = (clientX - rect.left) / rect.width;
  ratio = Math.max(0, Math.min(1, ratio));
  try {
    if (window.getComputedStyle(rangeEl).direction === 'rtl') {
      ratio = 1 - ratio;
    }
  } catch {
    // ignore
  }

  const min = rangeEl.min !== '' ? Number(rangeEl.min) : 0;
  const max = rangeEl.max !== '' ? Number(rangeEl.max) : 100;
  const step = rangeEl.step !== '' && Number(rangeEl.step) > 0 ? Number(rangeEl.step) : 1;
  const raw = min + ratio * (max - min);
  const snapped = Math.max(min, Math.min(max, min + Math.round((raw - min) / step) * step));
  const nextValue = String(snapped);

  const prevVal = rangeEl.value;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (setter) {
    const tracker = (
      rangeEl as unknown as { _valueTracker?: { setValue: (v: string) => void } }
    )._valueTracker;
    setter.call(rangeEl, nextValue);
    if (tracker && prevVal !== nextValue) {
      tracker.setValue(prevVal);
    }
  } else {
    rangeEl.value = nextValue;
  }

  rangeEl.dispatchEvent(new Event('input', { bubbles: true }));
  rangeEl.dispatchEvent(new Event('change', { bubbles: true }));
}

function selectInputOnDoubleClick(el: HTMLInputElement | HTMLTextAreaElement) {
  prepareScreenInputFocus(el);
  el.focus({ preventScroll: true });
  lastVirtualFocusedInput = el;
  const val = el.value || '';
  if (!val) return;

  if (el.tagName === 'INPUT') {
    try {
      el.setSelectionRange(0, val.length);
    } catch {
      el.select();
    }
    return;
  }

  // Textarea: select current word or entire line/text if caret is at boundary
  try {
    const pos = el.selectionStart ?? val.length;
    const isSep = (ch: string) => /\s|[.,،؛;!?()[\]{}]/.test(ch);
    let start = pos;
    let end = pos;
    while (start > 0 && !isSep(val[start - 1])) start--;
    while (end < val.length && !isSep(val[end])) end++;
    if (start === end) {
      el.setSelectionRange(0, val.length);
    } else {
      el.setSelectionRange(start, end);
    }
  } catch {
    el.select();
  }
}

export function prepareScreenInputFocus(el: Element | null) {
  if (!el) return;
  if (
    (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') &&
    el.closest('[data-pc-css-screen="true"]')
  ) {
    el.setAttribute('inputmode', 'none');
  }
}

export function setLastVirtualFocusedInput(
  el: HTMLInputElement | HTMLTextAreaElement | null,
) {
  prepareScreenInputFocus(el);
  lastVirtualFocusedInput = el;
}

export function getLastVirtualFocusedInput():
  | HTMLInputElement
  | HTMLTextAreaElement
  | null {
  if (
    lastVirtualFocusedInput &&
    lastVirtualFocusedInput.isConnected &&
    lastVirtualFocusedInput.closest('[data-pc-screen-root="true"]')
  ) {
    return lastVirtualFocusedInput;
  }
  return null;
}

function findElementAtVirtualCursor(): {
  target: Element | null;
  clientX: number;
  clientY: number;
} {
  const anchor = document.querySelector('[data-pc-cursor-anchor="true"]');
  const screenRoot = document.querySelector('[data-pc-screen-root="true"]');
  const cssScreen = document.querySelector(
    '[data-pc-css-screen="true"]',
  ) as HTMLElement | null;
  const glass = document.querySelector(
    '[data-pc-screen-glass="true"]',
  ) as HTMLElement | null;

  if (!anchor || !screenRoot) {
    return { target: null, clientX: 0, clientY: 0 };
  }

  const rect = anchor.getBoundingClientRect();
  const clientX = rect.left + rect.width / 2;
  const clientY = rect.top + rect.height / 2;

  const prevCssPe = cssScreen ? cssScreen.style.pointerEvents : '';
  const prevGlassPe = glass ? glass.style.pointerEvents : '';
  if (cssScreen) cssScreen.style.pointerEvents = 'auto';
  if (glass) glass.style.pointerEvents = 'none';

  let hit: Element | null = null;
  try {
    hit = document.elementFromPoint(clientX, clientY);
    if (hit && !screenRoot.contains(hit)) {
      hit = null;
    }
  } finally {
    if (cssScreen) cssScreen.style.pointerEvents = prevCssPe;
    if (glass) glass.style.pointerEvents = prevGlassPe;
  }

  return { target: hit, clientX, clientY };
}

export function dispatchVirtualMove() {
  const { target, clientX, clientY } = findElementAtVirtualCursor();

  if (draggingActive && activeRangeEl && activeRangeEl.isConnected) {
    updateRangeInputFromClientX(activeRangeEl, clientX);
  }

  if (!target) return;

  if (lastHoveredEl && lastHoveredEl !== target) {
    lastHoveredEl.dispatchEvent(
      new MouseEvent('mouseout', { bubbles: true, clientX, clientY }),
    );
  }
  lastHoveredEl = target;

  target.dispatchEvent(
    new MouseEvent('mousemove', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      buttons: draggingActive ? 1 : 0,
    }),
  );
  if (draggingActive) {
    target.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        cancelable: true,
        clientX,
        clientY,
        pointerId: 1,
        buttons: 1,
      }),
    );
  }
}

export function dispatchVirtualLeftDown() {
  const { target, clientX, clientY } = findElementAtVirtualCursor();
  if (!target) return;
  draggingActive = true;

  if (isRangeInput(target)) {
    activeRangeEl = target;
    updateRangeInputFromClientX(target, clientX);
  } else {
    activeRangeEl = null;
  }

  target.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 0,
      buttons: 1,
      pointerId: 1,
    }),
  );
  target.dispatchEvent(
    new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 0,
      buttons: 1,
    }),
  );
}

export function cancelVirtualPointerDrag() {
  draggingActive = false;
  activeRangeEl = null;
}

export function dispatchVirtualLeftUp() {
  const { target, clientX, clientY } = findElementAtVirtualCursor();
  draggingActive = false;
  if (activeRangeEl && activeRangeEl.isConnected) {
    updateRangeInputFromClientX(activeRangeEl, clientX);
  }
  activeRangeEl = null;
  if (!target) return;

  target.dispatchEvent(
    new PointerEvent('pointerup', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 0,
      buttons: 0,
      pointerId: 1,
    }),
  );
  target.dispatchEvent(
    new MouseEvent('mouseup', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 0,
      buttons: 0,
    }),
  );
}

export function dispatchVirtualLeftRelease(emitClick: boolean) {
  const { target, clientX, clientY } = findElementAtVirtualCursor();
  const rangeBeingDragged = activeRangeEl;
  draggingActive = false;
  activeRangeEl = null;

  if (rangeBeingDragged && rangeBeingDragged.isConnected) {
    updateRangeInputFromClientX(rangeBeingDragged, clientX);
  } else if (isRangeInput(target)) {
    updateRangeInputFromClientX(target, clientX);
  }

  if (!target) return;

  const focusable = target.closest(
    'input, textarea, select, button, [tabindex]',
  ) as HTMLElement | null;
  if (emitClick && focusable && typeof focusable.focus === 'function') {
    prepareScreenInputFocus(focusable);
    focusable.focus({ preventScroll: true });
    if (isTextEditableInput(focusable)) {
      lastVirtualFocusedInput = focusable;
    }
  }

  target.dispatchEvent(
    new PointerEvent('pointerup', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 0,
      buttons: 0,
      pointerId: 1,
    }),
  );
  target.dispatchEvent(
    new MouseEvent('mouseup', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 0,
      buttons: 0,
    }),
  );

  if (emitClick) {
    const now = performance.now();
    const isDouble =
      now - lastLeftClickAt < 540 &&
      (lastLeftClickTarget === target ||
        (focusable !== null && lastLeftClickTarget === focusable));
    lastLeftClickAt = isDouble ? 0 : now;
    lastLeftClickTarget = isDouble ? null : focusable || target;

    target.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        clientX,
        clientY,
        button: 0,
      }),
    );

    if (isDouble) {
      if (isTextEditableInput(focusable)) {
        selectInputOnDoubleClick(focusable);
      }
      target.dispatchEvent(
        new MouseEvent('dblclick', {
          bubbles: true,
          cancelable: true,
          clientX,
          clientY,
          button: 0,
        }),
      );
    }
  }
}

export function dispatchVirtualLeftClick(forceDouble = false) {
  const { target, clientX, clientY } = findElementAtVirtualCursor();
  if (!target) return;

  if (isRangeInput(target)) {
    updateRangeInputFromClientX(target, clientX);
  }

  const focusable = target.closest(
    'input, textarea, select, button, [tabindex]',
  ) as HTMLElement | null;

  const now = performance.now();
  const isDouble =
    forceDouble ||
    (now - lastLeftClickAt < 540 &&
      (lastLeftClickTarget === target ||
        (focusable !== null && lastLeftClickTarget === focusable)));
  lastLeftClickAt = isDouble ? 0 : now;
  lastLeftClickTarget = isDouble ? null : focusable || target;

  target.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 0,
      buttons: 1,
      pointerId: 1,
    }),
  );
  target.dispatchEvent(
    new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 0,
      buttons: 1,
    }),
  );

  if (focusable && typeof focusable.focus === 'function') {
    prepareScreenInputFocus(focusable);
    focusable.focus({ preventScroll: true });
    if (isTextEditableInput(focusable)) {
      lastVirtualFocusedInput = focusable;
    }
  }

  target.dispatchEvent(
    new PointerEvent('pointerup', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 0,
      buttons: 0,
      pointerId: 1,
    }),
  );
  target.dispatchEvent(
    new MouseEvent('mouseup', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 0,
      buttons: 0,
    }),
  );
  target.dispatchEvent(
    new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 0,
    }),
  );

  if (isDouble) {
    if (isTextEditableInput(focusable)) {
      selectInputOnDoubleClick(focusable);
    }
    target.dispatchEvent(
      new MouseEvent('dblclick', {
        bubbles: true,
        cancelable: true,
        clientX,
        clientY,
        button: 0,
      }),
    );
  }
}

export function dispatchVirtualRightClick() {
  const { target, clientX, clientY } = findElementAtVirtualCursor();
  if (!target) return;

  target.dispatchEvent(
    new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 2,
      buttons: 2,
    }),
  );
  target.dispatchEvent(
    new MouseEvent('mouseup', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 2,
      buttons: 0,
    }),
  );
  target.dispatchEvent(
    new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 2,
      buttons: 0,
    }),
  );
}
