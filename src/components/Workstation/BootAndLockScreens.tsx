import React, { useEffect, useState } from 'react';
import {
  BatteryCharging,
  KeyRound,
  Loader2,
  Plug,
  Power,
  ShieldAlert,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { TRAINING_PIN } from '../../core/DeviceEngine';
import { getWallpaperStyle } from '../../core/Wallpapers';

interface BootAndLockScreensProps {
  immersive3D?: boolean;
}

export const BootAndLockScreens: React.FC<BootAndLockScreensProps> = ({
  immersive3D = false,
}) => {
  const language = useSimulatorStore((s) => s.language);
  const hardware = useSimulatorStore((s) => s.hardware);
  const boot = useSimulatorStore((s) => s.boot);
  const wallpaperId = useSimulatorStore((s) => s.desktop.wallpaperId);
  const learnerName = useSimulatorStore((s) => s.progress.learnerName);
  const virtualCursor = useSimulatorStore((s) => s.virtualCursor);
  const toggleCharger = useSimulatorStore((s) => s.toggleCharger);
  const pressPowerButton = useSimulatorStore((s) => s.pressPowerButton);
  const enterBiosSetup = useSimulatorStore((s) => s.enterBiosSetup);
  const exitBiosSetup = useSimulatorStore((s) => s.exitBiosSetup);
  const appendPinDigit = useSimulatorStore((s) => s.appendPinDigit);
  const backspacePin = useSimulatorStore((s) => s.backspacePin);
  const submitPin = useSimulatorStore((s) => s.submitPin);

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const cursorAndGlass = immersive3D ? (
    <>
      {virtualCursor.active && (
        <div
          className="pointer-events-none absolute z-[9990]"
          style={{
            left: `${virtualCursor.x}%`,
            top: `${virtualCursor.y}%`,
          }}
        >
          <span data-pc-cursor-anchor="true" className="block w-px h-px" />
          <svg
            width="20"
            height="24"
            viewBox="0 0 20 24"
            className="-mt-px -ms-px drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]"
          >
            <path
              d="M1 1 L1 18 L5.5 14 L9 21 L12 19.5 L8.5 12.5 L14.5 12.5 Z"
              fill="#FFFFFF"
              stroke="#0F172A"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}
      <div
        data-pc-screen-glass="true"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute inset-0 z-[9995] bg-transparent cursor-default"
      />
    </>
  ) : null;

  if (boot.powerPhase === 'off') {
    if (immersive3D) {
      return (
        <div className="w-full h-full bg-[#06090E] pointer-events-none flex flex-col items-center justify-center text-slate-500/80 gap-2 p-6 text-center">
          <Power className="w-8 h-8 text-slate-600" />
          <span className="text-xs font-medium">
            {language === 'ar'
              ? 'اضغط زر التشغيل ⏻ أعلى يسار لوحة المفاتيح'
              : 'Press the Power button ⏻ at the top-left of the keyboard'}
          </span>
        </div>
      );
    }

    return (
      <div className="w-full h-full bg-[#070B11] text-slate-200 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-4">
          <Power className="w-8 h-8 text-slate-400" />
        </div>
        <h3 className="text-lg font-semibold text-white">
          {language === 'ar' ? 'اللابتوب مطفأ حالياً' : 'Laptop is Powered Off'}
        </h3>
        <p className="text-sm text-slate-400 max-w-md mt-2">
          {language === 'ar'
            ? 'لبدء التشغيل: تأكد من شحن البطارية أو توصيل الشاحن بمنفذ الشحن، ثم اضغط زر التشغيل.'
            : 'To start: verify battery charge or plug in the charger, then press the Power button.'}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => toggleCharger()}
            className={`px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
              hardware.chargerConnected
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700'
            }`}
          >
            {hardware.chargerConnected ? (
              <BatteryCharging className="w-4 h-4" />
            ) : (
              <Plug className="w-4 h-4" />
            )}
            <span>
              {hardware.chargerConnected
                ? language === 'ar'
                  ? `الشاحن موصول (${hardware.batteryLevel}%)`
                  : `Charger Plugged (${hardware.batteryLevel}%)`
                : language === 'ar'
                ? 'توصيل الشاحن'
                : 'Plug Charger'}
            </span>
          </button>

          <button
            type="button"
            onClick={pressPowerButton}
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Power className="w-4 h-4" />
            <span>{language === 'ar' ? 'ضغط زر التشغيل' : 'Press Power Button'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (boot.powerPhase === 'bios') {
    if (boot.biosSetupOpen) {
      return (
        <div
          dir="ltr"
          data-pc-screen-root="true"
          className="relative w-full h-full bg-[#0A192F] text-slate-100 font-mono-tabular p-6 flex flex-col justify-between text-xs sm:text-sm"
        >
          <div>
            <div className="bg-sky-700 text-white px-4 py-2 font-bold flex items-center justify-between">
              <span>PC MASTER BIOS Setup Utility — HP Pavilion g4</span>
              <span>Rev 2.4</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 border border-slate-700 p-4 bg-slate-950/60">
              <div className="space-y-2">
                <div className="text-sky-400 font-semibold">System Summary</div>
                <div>Processor: Intel Core i3 @ 2.40 GHz</div>
                <div>System Memory: 16,384 MB DDR5</div>
                <div>Storage: Local Disk (C:) 16.0 GB</div>
                <div>BIOS Mode: UEFI Windows 10 Pro</div>
              </div>
              <div className="space-y-2">
                <div className="text-sky-400 font-semibold">Power & I/O Status</div>
                <div>Battery Charge: {hardware.batteryLevel}%</div>
                <div>
                  AC Adapter:{' '}
                  {hardware.chargerConnected ? 'Connected (65W)' : 'Disconnected'}
                </div>
                <div>
                  USB Storage:{' '}
                  {hardware.usbConnected ? 'Detected (USB E:)' : 'Not Inserted'}
                </div>
                <div>
                  External Mouse:{' '}
                  {hardware.externalMouseConnected ? 'Connected' : 'Touchpad Only'}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-700 pt-3">
            <span className="text-amber-300">
              Boot Order: 1. Windows 10 Pro OS Partition 2. USB Drive
            </span>
            <button
              type="button"
              onClick={exitBiosSetup}
              className="px-4 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded font-semibold"
            >
              F10: Save & Boot OS
            </button>
          </div>
          {cursorAndGlass}
        </div>
      );
    }

    return (
      <div
        dir="ltr"
        data-pc-screen-root="true"
        className="relative w-full h-full bg-[#07162B] text-slate-100 font-mono-tabular p-6 flex flex-col justify-between text-xs sm:text-sm"
      >
        <div className="space-y-2">
          <div className="text-sky-300 font-bold text-base">
            HP Pavilion Firmware BIOS v2.4 — UEFI Pro
          </div>
          <div>Checking System Memory... 16384 MB OK</div>
          <div>Initializing Windows 10 Pro Partition (16.0 GB)... OK</div>
          <div>
            Power Source: {hardware.chargerConnected ? 'AC + Battery' : 'Battery'} (
            {hardware.batteryLevel}%)
          </div>
          <div className="mt-4 w-64 h-2.5 bg-slate-800 rounded-full overflow-hidden border border-sky-500/30">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-200"
              style={{ width: `${boot.bootProgress}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-700 pt-3 text-amber-300">
          <span>POST Self-Test Passed</span>
          <button
            type="button"
            onClick={enterBiosSetup}
            className="px-3 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-semibold"
          >
            F2 - Setup
          </button>
        </div>
        {cursorAndGlass}
      </div>
    );
  }

  if (boot.powerPhase === 'booting' || boot.powerPhase === 'shutting_down') {
    return (
      <div
        data-pc-screen-root="true"
        className="relative w-full h-full bg-gradient-to-br from-[#005A9E] via-[#0078D7] to-[#004578] text-white flex flex-col items-center justify-center p-6"
      >
        <div className="grid grid-cols-2 gap-1.5 mb-5 drop-shadow-[0_4px_16px_rgba(255,255,255,0.35)]">
          <span className="w-8 h-8 bg-white rounded-sm" />
          <span className="w-8 h-8 bg-white rounded-sm" />
          <span className="w-8 h-8 bg-white rounded-sm" />
          <span className="w-8 h-8 bg-white rounded-sm" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight drop-shadow">
          Windows 10 Pro
        </h2>
        <p className="text-xs font-medium text-sky-100 mt-2 flex items-center gap-2">
          <Loader2 className="w-4 h-4 text-white animate-spin" />
          <span>
            {boot.powerPhase === 'shutting_down'
              ? language === 'ar'
                ? 'جارٍ إيقاف التشغيل...'
                : 'Shutting down...'
              : language === 'ar'
              ? 'مرحباً — جارٍ تشغيل النظام والموسيقى...'
              : 'Welcome — Starting Windows 10 Pro...'}
          </span>
        </p>
        <div className="mt-5 w-56 h-2 bg-white/25 rounded-full overflow-hidden">
          <div
            className="h-full bg-white transition-all duration-200 rounded-full"
            style={{ width: `${boot.bootProgress}%` }}
          />
        </div>
        {cursorAndGlass}
      </div>
    );
  }

  // Lock Screen — Vivid Classic Tiger Wallpaper + Clock + Windows Hello PIN
  const lockTime = now.toLocaleTimeString(language === 'ar' ? 'ar-EG' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const lockDate = now.toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div
      data-pc-screen-root="true"
      className={`w-full h-full relative flex flex-col items-center justify-between text-white overflow-hidden ${
        immersive3D ? 'px-4 py-3' : 'p-8'
      }`}
      style={{
        ...getWallpaperStyle(wallpaperId),
        boxShadow: 'inset 0 0 120px rgba(10,16,28,0.45)',
      }}
    >
      {/* Large Windows 11 Lock Clock */}
      <div className="text-center drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
        <div
          className={`font-bold tracking-tight tabular-nums ${
            immersive3D ? 'text-3xl' : 'text-5xl sm:text-6xl'
          }`}
        >
          {lockTime}
        </div>
        <div className="text-xs font-medium text-white/95 mt-0.5">
          {lockDate}
        </div>
      </div>

      {/* Sign-in Box */}
      <div
        className={`w-full max-w-[296px] bg-slate-950/82 border border-white/25 rounded-2xl text-center shadow-2xl ${
          immersive3D ? 'p-3' : 'p-5'
        }`}
      >
        <div
          className={`mx-auto rounded-xl overflow-hidden bg-[#0369A1] border border-sky-300/60 flex items-center justify-center ${
            immersive3D ? 'w-11 h-11 mb-1.5' : 'w-16 h-16 mb-2'
          }`}
        >
          <img
            src="/icons/icon-192x192.png?v=20261204"
            alt={learnerName}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <h3 className="text-sm font-semibold">{learnerName}</h3>
        <p className="text-xs text-slate-200 mt-0.5 flex items-center justify-center gap-1">
          <KeyRound className="w-3.5 h-3.5 text-sky-400" />
          <span>
            {language === 'ar'
              ? `رمز PIN: (${TRAINING_PIN})`
              : `PIN (${TRAINING_PIN})`}
          </span>
        </p>

        {/* PIN dots */}
        <div
          dir="ltr"
          className="mt-2 flex items-center justify-center gap-2.5 h-8 bg-slate-900/95 border border-slate-600 rounded-lg px-3"
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <span
              key={i}
              className={`w-2.5 h-2.5 rounded-full transition-colors ${
                i < boot.pinAttempt.length
                  ? 'bg-sky-400'
                  : 'bg-slate-700 border border-slate-500'
              }`}
            />
          ))}
        </div>

        {boot.pinError && (
          <div className="mt-1.5 text-[11px] text-red-300 flex items-center justify-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>{boot.pinError}</span>
          </div>
        )}

        {/* Clickable Numeric Keypad (operable via 3D touchpad & keyboard) */}
        <div dir="ltr" className="grid grid-cols-3 gap-1.5 mt-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => appendPinDigit(digit)}
              className="py-1 rounded-lg bg-slate-800/95 hover:bg-slate-700 text-xs font-semibold tabular-nums transition-colors"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={backspacePin}
            className="py-1 rounded-lg bg-slate-800/95 hover:bg-slate-700 text-[11px] font-medium text-slate-200"
          >
            {language === 'ar' ? 'مسح' : 'Del'}
          </button>
          <button
            type="button"
            onClick={() => appendPinDigit('0')}
            className="py-1 rounded-lg bg-slate-800/95 hover:bg-slate-700 text-xs font-semibold tabular-nums"
          >
            0
          </button>
          <button
            type="button"
            onClick={submitPin}
            className="py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white"
          >
            {language === 'ar' ? 'دخول' : 'Enter'}
          </button>
        </div>
      </div>

      {cursorAndGlass}
    </div>
  );
};
