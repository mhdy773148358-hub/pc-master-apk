import React, { useState } from 'react';
import {
  BatteryCharging,
  Keyboard,
  Layers,
  Mouse,
  Plug,
  Power,
  Touchpad,
  Usb,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { BootAndLockScreens } from './BootAndLockScreens';
import { DesktopEnvironment } from '../OS/DesktopEnvironment';
import { VirtualKeyboard } from './VirtualKeyboard';
import { VirtualTouchpad } from './VirtualTouchpad';
import { hapticTap } from '../../core/HapticsEngine';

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
  const [mobileDeck, setMobileDeck] = useState<'both' | 'touchpad' | 'keyboard'>('both');

  return (
    <div className="space-y-3">
      {/* Brushed Aluminum Display Bezel */}
      <div className="rounded-2xl bg-[#141B24] border border-slate-700/80 p-2 sm:p-3 shadow-2xl">
        {/* Top Bezel Webcam & Hardware Quick Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 px-1 text-[11px] text-slate-300">
          <div className="flex items-center gap-2">
            <img
              src="/icons/icon-192x192.png?v=20261204"
              alt="PC MASTER"
              referrerPolicy="no-referrer"
              className="h-5 w-5 rounded object-cover shrink-0"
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
            screenFocusOnly
              ? 'h-[66vh] min-h-[400px] sm:h-[620px]'
              : 'h-[50vh] min-h-[340px] sm:h-[480px]'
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
        <div className="space-y-2">
          {/* Mobile Thumb Deck Switcher */}
          <div className="lg:hidden flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => {
                hapticTap('light');
                setMobileDeck('both');
              }}
              className={`flex-1 py-1.5 px-2 rounded-lg font-medium flex items-center justify-center gap-1.5 transition-colors ${
                mobileDeck === 'both'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'الكل' : 'Both'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap('light');
                setMobileDeck('touchpad');
              }}
              className={`flex-1 py-1.5 px-2 rounded-lg font-medium flex items-center justify-center gap-1.5 transition-colors ${
                mobileDeck === 'touchpad'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Touchpad className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'اللمس' : 'Touchpad'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap('light');
                setMobileDeck('keyboard');
              }}
              className={`flex-1 py-1.5 px-2 rounded-lg font-medium flex items-center justify-center gap-1.5 transition-colors ${
                mobileDeck === 'keyboard'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'الكيبورد' : 'Keyboard'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            <div
              className={`lg:col-span-8 ${
                mobileDeck === 'touchpad' ? 'hidden lg:block' : 'block'
              }`}
            >
              <VirtualKeyboard />
            </div>
            <div
              className={`lg:col-span-4 ${
                mobileDeck === 'keyboard' ? 'hidden lg:block' : 'block'
              }`}
            >
              <VirtualTouchpad />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
