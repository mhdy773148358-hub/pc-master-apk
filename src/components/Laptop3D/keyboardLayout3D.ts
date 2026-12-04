import * as THREE from 'three';

export interface KeyDef3D {
  id: string;
  /** Value passed to useSimulatorStore().triggerVirtualKey */
  keyCode: string;
  /** Physical KeyboardEvent.code equivalents for visual key press sync */
  physicalCodes: string[];
  en: string;
  ar?: string;
  sub?: string;
  row: number;
  xUnits: number;
  widthUnits: number;
  heightUnits: number;
  isModifier?: 'ctrl' | 'shift' | 'alt';
  isWin?: boolean;
}

export const KEYBOARD_ROW_HEIGHT_UNITS = [
  0.86, 0.96, 0.96, 0.96, 0.96, 1.0,
] as const;

export const KEYBOARD_TOTAL_ROW_HEIGHT_UNITS = KEYBOARD_ROW_HEIGHT_UNITS.reduce(
  (acc, h) => acc + h,
  0,
);

const RAW_ROWS: Array<{
  heightUnits: number;
  keys: Array<Omit<KeyDef3D, 'row' | 'xUnits' | 'heightUnits'>>;
}> = [
  {
    heightUnits: KEYBOARD_ROW_HEIGHT_UNITS[0],
    keys: [
      { id: 'esc', keyCode: 'Escape', physicalCodes: ['Escape'], en: 'ESC', widthUnits: 1.0 },
      { id: 'f1', keyCode: 'F1', physicalCodes: ['F1'], en: 'F1', sub: '?', widthUnits: 0.95 },
      { id: 'f2', keyCode: 'F2', physicalCodes: ['F2'], en: 'F2', sub: '☼-', widthUnits: 0.95 },
      { id: 'f3', keyCode: 'F3', physicalCodes: ['F3'], en: 'F3', sub: '☼+', widthUnits: 0.95 },
      { id: 'f4', keyCode: 'F4', physicalCodes: ['F4'], en: 'F4', sub: '❐', widthUnits: 0.95 },
      { id: 'f5', keyCode: 'F5', physicalCodes: ['F5'], en: 'F5', sub: '↻', widthUnits: 0.95 },
      { id: 'f6', keyCode: 'F6', physicalCodes: ['F6'], en: 'F6', sub: '◀◀', widthUnits: 0.95 },
      { id: 'f7', keyCode: 'F7', physicalCodes: ['F7'], en: 'F7', sub: '▶❚', widthUnits: 0.95 },
      { id: 'f8', keyCode: 'F8', physicalCodes: ['F8'], en: 'F8', sub: '▶▶', widthUnits: 0.95 },
      { id: 'f9', keyCode: 'F9', physicalCodes: ['F9'], en: 'F9', sub: '♪-', widthUnits: 0.95 },
      { id: 'f10', keyCode: 'F10', physicalCodes: ['F10'], en: 'F10', sub: '♪+', widthUnits: 0.95 },
      { id: 'f11', keyCode: 'F11', physicalCodes: ['F11'], en: 'F11', sub: '♪✕', widthUnits: 0.95 },
      { id: 'f12', keyCode: 'F12', physicalCodes: ['F12'], en: 'F12', sub: 'WiFi', widthUnits: 0.95 },
      { id: 'ins', keyCode: 'Insert', physicalCodes: ['Insert'], en: 'INS', widthUnits: 1.2 },
      { id: 'prtsc', keyCode: 'PrintScreen', physicalCodes: ['PrintScreen'], en: 'PRT SC', widthUnits: 1.2 },
      { id: 'del', keyCode: 'Delete', physicalCodes: ['Delete'], en: 'DEL', widthUnits: 1.2 },
    ],
  },
  {
    heightUnits: KEYBOARD_ROW_HEIGHT_UNITS[1],
    keys: [
      { id: 'backquote', keyCode: '`', physicalCodes: ['Backquote'], en: '~', ar: 'ذ', widthUnits: 1.0 },
      { id: '1', keyCode: '1', physicalCodes: ['Digit1', 'Numpad1'], en: '1', ar: '١', widthUnits: 1.0 },
      { id: '2', keyCode: '2', physicalCodes: ['Digit2', 'Numpad2'], en: '2', ar: '٢', widthUnits: 1.0 },
      { id: '3', keyCode: '3', physicalCodes: ['Digit3', 'Numpad3'], en: '3', ar: '٣', widthUnits: 1.0 },
      { id: '4', keyCode: '4', physicalCodes: ['Digit4', 'Numpad4'], en: '4', ar: '٤', widthUnits: 1.0 },
      { id: '5', keyCode: '5', physicalCodes: ['Digit5', 'Numpad5'], en: '5', ar: '٥', widthUnits: 1.0 },
      { id: '6', keyCode: '6', physicalCodes: ['Digit6', 'Numpad6'], en: '6', ar: '٦', widthUnits: 1.0 },
      { id: '7', keyCode: '7', physicalCodes: ['Digit7', 'Numpad7'], en: '7', ar: '٧', widthUnits: 1.0 },
      { id: '8', keyCode: '8', physicalCodes: ['Digit8', 'Numpad8'], en: '8', ar: '٨', widthUnits: 1.0 },
      { id: '9', keyCode: '9', physicalCodes: ['Digit9', 'Numpad9'], en: '9', ar: '٩', widthUnits: 1.0 },
      { id: '0', keyCode: '0', physicalCodes: ['Digit0', 'Numpad0'], en: '0', ar: '٠', widthUnits: 1.0 },
      { id: 'minus', keyCode: '-', physicalCodes: ['Minus'], en: '-', ar: '_', widthUnits: 1.0 },
      { id: 'equal', keyCode: '=', physicalCodes: ['Equal'], en: '=', ar: '+', widthUnits: 1.0 },
      { id: 'backspace', keyCode: 'Backspace', physicalCodes: ['Backspace'], en: '⌫ BACK', widthUnits: 1.8 },
      { id: 'home', keyCode: 'Home', physicalCodes: ['Home'], en: 'HOME', widthUnits: 1.2 },
    ],
  },
  {
    heightUnits: KEYBOARD_ROW_HEIGHT_UNITS[2],
    keys: [
      { id: 'tab', keyCode: 'Tab', physicalCodes: ['Tab'], en: 'TAB ⇄', widthUnits: 1.45 },
      { id: 'q', keyCode: 'Q', physicalCodes: ['KeyQ'], en: 'Q', ar: 'ض', widthUnits: 1.0 },
      { id: 'w', keyCode: 'W', physicalCodes: ['KeyW'], en: 'W', ar: 'ص', widthUnits: 1.0 },
      { id: 'e', keyCode: 'E', physicalCodes: ['KeyE'], en: 'E', ar: 'ث', widthUnits: 1.0 },
      { id: 'r', keyCode: 'R', physicalCodes: ['KeyR'], en: 'R', ar: 'ق', widthUnits: 1.0 },
      { id: 't', keyCode: 'T', physicalCodes: ['KeyT'], en: 'T', ar: 'ف', widthUnits: 1.0 },
      { id: 'y', keyCode: 'Y', physicalCodes: ['KeyY'], en: 'Y', ar: 'غ', widthUnits: 1.0 },
      { id: 'u', keyCode: 'U', physicalCodes: ['KeyU'], en: 'U', ar: 'ع', widthUnits: 1.0 },
      { id: 'i', keyCode: 'I', physicalCodes: ['KeyI'], en: 'I', ar: 'ه', widthUnits: 1.0 },
      { id: 'o', keyCode: 'O', physicalCodes: ['KeyO'], en: 'O', ar: 'خ', widthUnits: 1.0 },
      { id: 'p', keyCode: 'P', physicalCodes: ['KeyP'], en: 'P', ar: 'ح', widthUnits: 1.0 },
      { id: 'lbracket', keyCode: '[', physicalCodes: ['BracketLeft'], en: '[', ar: 'ج', widthUnits: 1.0 },
      { id: 'rbracket', keyCode: ']', physicalCodes: ['BracketRight'], en: ']', ar: 'د', widthUnits: 1.0 },
      { id: 'backslash', keyCode: '\\', physicalCodes: ['Backslash'], en: '\\', ar: '|', widthUnits: 1.35 },
      { id: 'pgup', keyCode: 'PageUp', physicalCodes: ['PageUp'], en: 'PG UP', widthUnits: 1.2 },
    ],
  },
  {
    heightUnits: KEYBOARD_ROW_HEIGHT_UNITS[3],
    keys: [
      { id: 'caps', keyCode: 'CapsLock', physicalCodes: ['CapsLock'], en: 'CAPS', widthUnits: 1.7 },
      { id: 'a', keyCode: 'A', physicalCodes: ['KeyA'], en: 'A', ar: 'ش', widthUnits: 1.0 },
      { id: 's', keyCode: 'S', physicalCodes: ['KeyS'], en: 'S', ar: 'س', widthUnits: 1.0 },
      { id: 'd', keyCode: 'D', physicalCodes: ['KeyD'], en: 'D', ar: 'ي', widthUnits: 1.0 },
      { id: 'f', keyCode: 'F', physicalCodes: ['KeyF'], en: 'F', ar: 'ب', widthUnits: 1.0 },
      { id: 'g', keyCode: 'G', physicalCodes: ['KeyG'], en: 'G', ar: 'ل', widthUnits: 1.0 },
      { id: 'h', keyCode: 'H', physicalCodes: ['KeyH'], en: 'H', ar: 'ا', widthUnits: 1.0 },
      { id: 'j', keyCode: 'J', physicalCodes: ['KeyJ'], en: 'J', ar: 'ت', widthUnits: 1.0 },
      { id: 'k', keyCode: 'K', physicalCodes: ['KeyK'], en: 'K', ar: 'ن', widthUnits: 1.0 },
      { id: 'l', keyCode: 'L', physicalCodes: ['KeyL'], en: 'L', ar: 'م', widthUnits: 1.0 },
      { id: 'semicolon', keyCode: ';', physicalCodes: ['Semicolon'], en: ';', ar: 'ك', widthUnits: 1.0 },
      { id: 'quote', keyCode: "'", physicalCodes: ['Quote'], en: "'", ar: 'ط', widthUnits: 1.0 },
      { id: 'enter', keyCode: 'Enter', physicalCodes: ['Enter', 'NumpadEnter'], en: '↵ ENTER', widthUnits: 2.1 },
      { id: 'pgdn', keyCode: 'PageDown', physicalCodes: ['PageDown'], en: 'PG DN', widthUnits: 1.2 },
    ],
  },
  {
    heightUnits: KEYBOARD_ROW_HEIGHT_UNITS[4],
    keys: [
      { id: 'lshift', keyCode: 'Shift', physicalCodes: ['ShiftLeft'], en: '⇧ SHIFT', widthUnits: 2.1, isModifier: 'shift' },
      { id: 'z', keyCode: 'Z', physicalCodes: ['KeyZ'], en: 'Z', ar: 'ئ', widthUnits: 1.0 },
      { id: 'x', keyCode: 'X', physicalCodes: ['KeyX'], en: 'X', ar: 'ء', widthUnits: 1.0 },
      { id: 'c', keyCode: 'C', physicalCodes: ['KeyC'], en: 'C', ar: 'ؤ', widthUnits: 1.0 },
      { id: 'v', keyCode: 'V', physicalCodes: ['KeyV'], en: 'V', ar: 'ر', widthUnits: 1.0 },
      { id: 'b', keyCode: 'B', physicalCodes: ['KeyB'], en: 'B', ar: 'لا', widthUnits: 1.0 },
      { id: 'n', keyCode: 'N', physicalCodes: ['KeyN'], en: 'N', ar: 'ى', widthUnits: 1.0 },
      { id: 'm', keyCode: 'M', physicalCodes: ['KeyM'], en: 'M', ar: 'ة', widthUnits: 1.0 },
      { id: 'comma', keyCode: ',', physicalCodes: ['Comma'], en: ',', ar: 'و', widthUnits: 1.0 },
      { id: 'period', keyCode: '.', physicalCodes: ['Period'], en: '.', ar: 'ز', widthUnits: 1.0 },
      { id: 'slash', keyCode: '/', physicalCodes: ['Slash'], en: '/', ar: 'ظ', widthUnits: 1.0 },
      { id: 'rshift', keyCode: 'Shift', physicalCodes: ['ShiftRight'], en: 'SHIFT ⇧', widthUnits: 1.7, isModifier: 'shift' },
      { id: 'up', keyCode: 'ArrowUp', physicalCodes: ['ArrowUp'], en: '▲', widthUnits: 1.0 },
      { id: 'end', keyCode: 'End', physicalCodes: ['End'], en: 'END', widthUnits: 1.2 },
    ],
  },
  {
    heightUnits: KEYBOARD_ROW_HEIGHT_UNITS[5],
    keys: [
      { id: 'lctrl', keyCode: 'Ctrl', physicalCodes: ['ControlLeft'], en: 'CTRL', widthUnits: 1.25, isModifier: 'ctrl' },
      { id: 'fn', keyCode: 'Fn', physicalCodes: [], en: 'FN', widthUnits: 1.05 },
      { id: 'win', keyCode: 'Win', physicalCodes: ['MetaLeft', 'MetaRight'], en: 'WIN', widthUnits: 1.15, isWin: true },
      { id: 'lalt', keyCode: 'Alt', physicalCodes: ['AltLeft'], en: 'ALT', widthUnits: 1.15, isModifier: 'alt' },
      { id: 'space', keyCode: 'Space', physicalCodes: ['Space'], en: '', widthUnits: 5.65 },
      { id: 'ralt', keyCode: 'Alt', physicalCodes: ['AltRight'], en: 'ALT', widthUnits: 1.15, isModifier: 'alt' },
      { id: 'rctrl', keyCode: 'Ctrl', physicalCodes: ['ControlRight'], en: 'CTRL', widthUnits: 1.4, isModifier: 'ctrl' },
      { id: 'left', keyCode: 'ArrowLeft', physicalCodes: ['ArrowLeft'], en: '◀', widthUnits: 1.0 },
      { id: 'down', keyCode: 'ArrowDown', physicalCodes: ['ArrowDown'], en: '▼', widthUnits: 1.0 },
      { id: 'right', keyCode: 'ArrowRight', physicalCodes: ['ArrowRight'], en: '▶', widthUnits: 1.2 },
    ],
  },
];

export const KEYBOARD_KEYS_3D: KeyDef3D[] = (() => {
  const result: KeyDef3D[] = [];
  RAW_ROWS.forEach((rowDef, rowIdx) => {
    let cursor = 0;
    rowDef.keys.forEach((k) => {
      result.push({
        ...k,
        row: rowIdx,
        xUnits: cursor,
        heightUnits: rowDef.heightUnits,
      });
      cursor += k.widthUnits;
    });
  });
  return result;
})();

export const KEYBOARD_TOTAL_UNITS = 16.0;
export const KEYBOARD_DECK_W = 13.12;
export const KEYBOARD_DECK_D = 5.44;
export const KEYBOARD_KEY_GAP = 0.062;

/**
 * Renders a 4096x2048 (or 2048x1024 on software WebGL) CanvasTexture atlas
 * (10 columns x 9 rows = 90 cells) with exact 1:1 world-aspect text compensation
 * and large high-contrast bilingual legends + sculpted 3D bevel shading.
 */
export function buildKeyboardAtlasTexture(
  maxAnisotropy: number,
  highRes = true,
): {
  texture: THREE.CanvasTexture;
  getCellUV: (index: number) => { u0: number; v0: number; u1: number; v1: number };
} {
  const cols = 10;
  const rows = 9;
  const scale = highRes ? 2 : 1;
  const cellW = 204 * scale;
  const cellH = 112 * scale;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cellW;
  canvas.height = rows * cellH;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c0f15';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Match exact physical 3D keycap geometry proportions from LaptopStudio3D
  const unitW = KEYBOARD_DECK_W / KEYBOARD_TOTAL_UNITS;
  const unitD = KEYBOARD_DECK_D / KEYBOARD_TOTAL_ROW_HEIGHT_UNITS;

  KEYBOARD_KEYS_3D.forEach((key, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = col * cellW;
    const y = row * cellH;
    const pad = 3 * scale;
    const innerW = cellW - pad * 2;
    const innerH = cellH - pad * 2;

    // Distinct sculpted charcoal keycap surface with higher-contrast top dome sheen
    const grad = ctx.createRadialGradient(
      x + cellW * 0.5,
      y + cellH * 0.36,
      10 * scale,
      x + cellW * 0.5,
      y + cellH * 0.5,
      cellW * 0.72,
    );
    grad.addColorStop(0, '#54627d');
    grad.addColorStop(0.55, '#333e54');
    grad.addColorStop(1, '#1c2333');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x + pad, y + pad, innerW, innerH, 13 * scale);
    ctx.fill();

    // Crisp sculpted bright bevel rim
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.8 * scale;
    ctx.stroke();

    // Aspect-ratio compensation around cell center so letters are never horizontally squished
    const kw = key.widthUnits * unitW - KEYBOARD_KEY_GAP;
    const kd = key.heightUnits * unitD - KEYBOARD_KEY_GAP;
    const keyWorldAspect = Math.max(0.4, kw / kd);
    const innerAspect = innerW / innerH;
    const compX = innerAspect / keyWorldAspect;
    const virtualW = innerW / compX;
    const virtualH = innerH;
    const cx = x + cellW / 2;
    const cy = y + cellH / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(compX, 1);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 4 * scale;
    ctx.shadowOffsetY = 1.5 * scale;

    if (key.isWin) {
      const s = 24 * scale;
      const g = 3.5 * scale;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-s - g, -s - g, s, s);
      ctx.fillRect(g, -s - g, s, s);
      ctx.fillRect(-s - g, g, s, s);
      ctx.fillRect(g, g, s, s);
      ctx.restore();
      return;
    }

    if (key.id === 'space') {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-virtualW * 0.21, -3.5 * scale, virtualW * 0.42, 7 * scale, 3.5 * scale);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (key.ar) {
      // Bilingual keycap: Large crisp White English (top-left) + Bright Cyan Arabic (bottom-right)
      const leftX = -virtualW / 2 + virtualW * 0.08;
      const topY = -virtualH / 2 + virtualH * 0.06;
      const rightX = virtualW / 2 - virtualW * 0.08;
      const botY = virtualH / 2 - virtualH * 0.05;

      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${46 * scale}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(key.en, leftX, topY);

      const arSize = key.ar.length > 1 ? 42 * scale : 48 * scale;
      ctx.fillStyle = '#bae6fd';
      ctx.font = `900 ${arSize}px Cairo, Tahoma, system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(key.ar, rightX, botY);
    } else if (key.sub) {
      // Top Function row (F1..F12): Bold high-contrast yellow F-number + crisp white icon
      ctx.fillStyle = '#fde047';
      ctx.font = `900 ${34 * scale}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(key.en, -virtualW / 2 + virtualW * 0.08, -virtualH / 2 + virtualH * 0.07);

      ctx.fillStyle = '#ffffff';
      const subSize = key.sub.length >= 3 ? 25 : 34;
      ctx.font = `800 ${subSize * scale}px system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(key.sub, virtualW / 2 - virtualW * 0.08, virtualH / 2 - virtualH * 0.07);
    } else {
      ctx.fillStyle =
        key.id === 'esc'
          ? '#fde047'
          : key.id === 'del'
          ? '#fca5a5'
          : '#ffffff';
      const baseSize =
        key.en.length > 6
          ? 33
          : key.en.length > 4
          ? 37
          : ['◀', '▲', '▼', '▶'].includes(key.en)
          ? 46
          : 42;
      ctx.font = `900 ${baseSize * scale}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(key.en, 0, 0);
    }

    ctx.restore();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.max(4, maxAnisotropy);
  texture.needsUpdate = true;

  const getCellUV = (index: number) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const padX = (4 * scale) / canvas.width;
    const padY = (4 * scale) / canvas.height;
    const u0 = (col * cellW) / canvas.width + padX;
    const u1 = ((col + 1) * cellW) / canvas.width - padX;
    const v1 = 1 - (row * cellH) / canvas.height - padY;
    const v0 = 1 - ((row + 1) * cellH) / canvas.height + padY;
    return { u0, v0, u1, v1 };
  };

  return { texture, getCellUV };
}
