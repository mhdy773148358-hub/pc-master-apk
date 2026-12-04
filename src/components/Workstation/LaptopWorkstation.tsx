import React from 'react';
import {
  BatteryCharging,
  Mouse,
  Plug,
  Power,
  Usb,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { BootAndLockScreens } from './BootAndLockScreens';
import { DesktopEnvironment } from '../OS/DesktopEnvironment';
import { VirtualKeyboard } from './VirtualKeyboard';
import { VirtualTouchpad } from './VirtualTouchpad';

interface LaptopWorkstationProps {
  screenFocusOnly?: boolean;
}

export const LaptopWorkstation: React.FC<LaptopWorkstationProps> = ({
  screenFocusOnly = false,
}) => {
  const language = useSimulatorStore((s) => s.language);
  const hardware = useSimulatorStore((s) => s.hardware);
  const boot = useSimulatorStore((s) => s.boot);
  const toggleCharger = useSimulatorStore((s) => s.toggleCharger);
  const toggleUsb = useSimulatorStore((s) => s.toggleUsb);
  const toggleExternalMouse = useSimulatorStore((s) => s.toggleExternalMouse);
  const pressPowerButton = useSimulatorStore((s) => s.pressPowerButton);

  return (
    <div className="space-y-3">
      {/* Brushed Aluminum Display Bezel */}
      <div className="rounded-2xl bg-[#141B24] border border-slate-700/80 p-2.5 sm:p-3 shadow-2xl">
        {/* Top Bezel Webcam & Hardware Quick Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 px-1 text-[11px] text-slate-300">
          <div className="flex items-center gap-2">
            <img
              src="/app-icon.png"
              alt="PC MASTER"
              referrerPolicy="no-referrer"
              className="h-5 w-auto rounded object-contain shrink-0"
            />
            <span className="font-semibold text-slate-200">PC MASTER Book 15</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="tabular-nums text-slate-400">
              {language === 'ar'
                ? `البطارية ${hardware.batteryLevel}%`
                : `Battery ${hardware.batteryLevel}%`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleCharger()}
              className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                hardware.chargerConnected
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {hardware.chargerConnected ? (
                <BatteryCharging className="w-3.5 h-3.5" />
              ) : (
                <Plug className="w-3.5 h-3.5" />
              )}
              <span>
                {hardware.chargerConnected
                  ? language === 'ar'
                    ? 'الشاحن متصل'
                    : 'Charger On'
                  : language === 'ar'
                  ? 'توصيل الشاحن'
                  : 'Plug Charger'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleUsb()}
              className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                hardware.usbConnected
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Usb className="w-3.5 h-3.5" />
              <span>USB</span>
            </button>

            <button
              type="button"
              onClick={() => toggleExternalMouse()}
              className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                hardware.externalMouseConnected
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Mouse className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'فأرة' : 'Mouse'}</span>
            </button>

            <button
              type="button"
              onClick={pressPowerButton}
              className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                boot.powerPhase === 'off'
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-slate-800 text-amber-300 hover:bg-slate-700'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {boot.powerPhase === 'off'
                  ? language === 'ar'
                    ? 'تشغيل'
                    : 'Power On'
                  : language === 'ar'
                  ? 'إيقاف'
                  : 'Power Off'}
              </span>
            </button>
          </div>
        </div>

        {/* Crisp Interactive 2D OS Screen */}
        <div
          className={`w-full rounded-xl overflow-hidden border border-slate-800 bg-black ${
            screenFocusOnly ? 'h-[620px]' : 'h-[480px]'
          }`}
        >
          {boot.powerPhase === 'desktop' ? (
            <DesktopEnvironment />
          ) : (
            <BootAndLockScreens />
          )}
        </div>
      </div>

      {/* Tactile Keyboard & Touchpad Deck (shown in Workstation mode) */}
      {!screenFocusOnly && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          <div className="lg:col-span-8">
            <VirtualKeyboard />
          </div>
          <div className="lg:col-span-4">
            <VirtualTouchpad />
          </div>
        </div>
      )}
    </div>
  );
};
