export type HapticPattern = 'light' | 'medium' | 'success' | 'error';

const PATTERN_MS: Record<HapticPattern, number | number[]> = {
  light: 8,
  medium: 16,
  success: [10, 30, 14],
  error: [22, 40, 22],
};

let lastHapticAt = 0;

export function hapticTap(pattern: HapticPattern = 'light'): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (typeof navigator.vibrate !== 'function') return;
  const now = performance.now();
  if (pattern === 'light' && now - lastHapticAt < 45) return;
  lastHapticAt = now;
  try {
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    navigator.vibrate(PATTERN_MS[pattern]);
  } catch {
    // Ignore unsupported vibration contexts
  }
}
