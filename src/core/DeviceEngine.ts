import { BootState, HardwareState } from '../types/simulation';

export const TRAINING_PIN = '000000';

export const INITIAL_HARDWARE_STATE: HardwareState = {
  batteryLevel: 12,
  chargerConnected: false,
  usbConnected: false,
  externalMouseConnected: false,
  volume: 75,
  isMuted: false,
  keyboardLang: 'ar',
  lidOpen: true,
};

export const INITIAL_BOOT_STATE: BootState = {
  powerPhase: 'off',
  bootProgress: 0,
  biosSetupOpen: false,
  pinAttempt: '',
  pinError: null,
};

export function canPowerOn(hw: HardwareState): boolean {
  return hw.chargerConnected || hw.batteryLevel > 0;
}

export function stepBatteryLevel(hw: HardwareState, powerPhase: BootState['powerPhase']): number {
  if (hw.chargerConnected) {
    const rate = powerPhase === 'off' ? 4 : 2;
    return Math.min(100, hw.batteryLevel + rate);
  }
  if (powerPhase === 'off' || powerPhase === 'shutting_down') {
    return hw.batteryLevel;
  }
  return Math.max(0, hw.batteryLevel - 1);
}

export function validateTrainingPin(pin: string): boolean {
  return pin === TRAINING_PIN;
}
