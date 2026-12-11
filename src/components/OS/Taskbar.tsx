import React, { useEffect, useState } from 'react';
import {
  Battery,
  BatteryCharging,
  Bell,
  Cast,
  Compass,
  Cpu,
  FileText,
  Folder,
  Globe,
  Layers,
  Lock,
  Moon,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Sun,
  Terminal,
  Usb,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { AppId } from '../../types/simulation';
import { ROOT_IDS } from '../../core/FileSystemEngine';
import {
  prepareScreenInputFocus,
  setLastVirtualFocusedInput,
} from '../../core/VirtualPointerEngine';

const PINNED_ICON_MAP: Partial<
  Record<
    AppId,
    { icon: React.ComponentType<{ className?: string }>; ar: string; en: string; color: string }
  >
> = {
  explorer: { icon: Folder, ar: 'مستكشف الملفات', en: 'File Explorer', color: 'text-amber-400' },
  browser: { icon: Globe, ar: 'Microsoft Edge', en: 'Microsoft Edge', color: 'text-sky-400' },
  chrome: { icon: Compass, ar: 'Google Chrome', en: 'Google Chrome', color: 'text-emerald-400' },
  writer: { icon: FileText, ar: 'برنامج الكتابة', en: 'Document Writer', color: 'text-blue-400' },
  store: { icon: Store, ar: 'Microsoft Store', en: 'Microsoft Store', color: 'text-emerald-400' },
  settings: { icon: Settings, ar: 'لوحة التحكم', en: 'Control Panel', color: 'text-slate-300' },
  sysinfo: { icon: Cpu, ar: 'إدارة الأجهزة', en: 'Device Manager', color: 'text-cyan-300' },
  pcmirror: { icon: Cast, ar: 'الكمبيوتر الحقيقي', en: 'Real PC Control', color: 'text-sky-300' },
};

export const Taskbar: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const hardware = useSimulatorStore((s) => s.hardware);
  const desktop = useSimulatorStore((s) => s.desktop);
  const toggleStartMenu = useSimulatorStore((s) => s.toggleStartMenu);
  const toggleTaskView = useSimulatorStore((s) => s.toggleTaskView);
  const toggleRunDialog = useSimulatorStore((s) => s.toggleRunDialog);
  const toggleNightLight = useSimulatorStore((s) => s.toggleNightLight);
  const openApp = useSimulatorStore((s) => s.openApp);
  const focusWindow = useSimulatorStore((s) => s.focusWindow);
  const minimizeWindow = useSimulatorStore((s) => s.minimizeWindow);
  const minimizeAllWindows = useSimulatorStore((s) => s.minimizeAllWindows);
  const toggleWifi = useSimulatorStore((s) => s.toggleWifi);
  const connectWifiNetwork = useSimulatorStore((s) => s.connectWifiNetwork);
  const toggleMute = useSimulatorStore((s) => s.toggleMute);
  const setVolume = useSimulatorStore((s) => s.setVolume);
  const setScreenBrightness = useSimulatorStore((s) => s.setScreenBrightness);
  const toggleKeyboardLang = useSimulatorStore((s) => s.toggleKeyboardLang);
  const toggleUsb = useSimulatorStore((s) => s.toggleUsb);
  const lockDevice = useSimulatorStore((s) => s.lockDevice);
  const restartDevice = useSimulatorStore((s) => s.restartDevice);
  const shutDownDevice = useSimulatorStore((s) => s.shutDownDevice);

  const [now, setNow] = useState(() => new Date());
  const [trayPopover, setTrayPopover] = useState<
    null | 'quick' | 'battery' | 'clock' | 'action'
  >(null);
  const [winXOpen, setWinXOpen] = useState(false);
  const [selectedWifiSsid, setSelectedWifiSsid] = useState<string | null>(null);
  const [wifiPasswordDraft, setWifiPasswordDraft] = useState('');
  const [wifiError, setWifiError] = useState<string | null>(null);
  const [customSsidOpen, setCustomSsidOpen] = useState(false);
  const [customSsidDraft, setCustomSsidDraft] = useState('');

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const pinnedIds = desktop.pinnedTaskbarApps || [
    'explorer',
    'browser',
    'writer',
    'store',
    'settings',
  ];

  const timeString = now.toLocaleTimeString(language === 'ar' ? 'ar-EG' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const dateString = now.toLocaleDateString('en-US', {
    month: 'numeric',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div
      dir="ltr"
      onClick={(e) => e.stopPropagation()}
      className="absolute bottom-0 inset-x-0 h-11 bg-[#0C121E]/97 border-t border-slate-700/90 px-1.5 flex items-center justify-between gap-1 text-white text-xs z-40 select-none"
    >
      {/* Physical LEFT Corner: Windows 10 Pro Start Button + Search Box + Task View + Pinned & Open Windows */}
      <div className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto os-scroll">
        {/* Windows 10 Pro Corner Start Button (Left Click = Start, Right Click = Win+X Tools) */}
        <button
          type="button"
          onClick={() => {
            setTrayPopover(null);
            setWinXOpen(false);
            toggleStartMenu();
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setTrayPopover(null);
            toggleStartMenu(false);
            setWinXOpen((v) => !v);
          }}
          className={`px-2.5 h-8 rounded flex items-center gap-1.5 shrink-0 font-semibold transition-colors ${
            desktop.startMenuOpen
              ? 'bg-[#0078D7] text-white'
              : 'hover:bg-white/12 text-white'
          }`}
          title={
            language === 'ar'
              ? 'قائمة ابدأ (زر أيمن لقائمة النظام Win+X)'
              : 'Start (Right-click for System Tools)'
          }
        >
          <span className="grid grid-cols-2 gap-0.5 w-3.5 h-3.5 shrink-0">
            <span className="bg-[#38BDF8] rounded-[1px]" />
            <span className="bg-[#38BDF8] rounded-[1px]" />
            <span className="bg-[#38BDF8] rounded-[1px]" />
            <span className="bg-[#38BDF8] rounded-[1px]" />
          </span>
          <span className="text-[11px]">
            {language === 'ar' ? 'ابدأ' : 'Start'}
          </span>
        </button>

        {/* Windows 10 Search Bar Button */}
        <button
          type="button"
          onClick={() => {
            setWinXOpen(false);
            setTrayPopover(null);
            toggleStartMenu(true);
          }}
          className="h-7 px-2.5 rounded bg-white text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 shrink-0 text-[11px] border border-slate-300"
          title={language === 'ar' ? 'اكتب هنا للبحث' : 'Type here to search'}
        >
          <Search className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <span className="hidden sm:inline font-medium">
            {language === 'ar' ? 'بحث' : 'Search'}
          </span>
        </button>

        {/* Task View (عرض المهام — Window Switcher) */}
        <button
          type="button"
          onClick={() => {
            setWinXOpen(false);
            setTrayPopover(null);
            toggleTaskView();
          }}
          className={`p-1.5 rounded transition-colors shrink-0 ${
            desktop.taskViewOpen
              ? 'bg-[#0078D7] text-white'
              : 'hover:bg-white/12 text-slate-200'
          }`}
          title={language === 'ar' ? 'عرض المهام (النوافذ المفتوحة)' : 'Task View'}
        >
          <Layers className="w-4 h-4" />
        </button>

        {/* Quick System Tools (Win+X) */}
        <button
          type="button"
          onClick={() => {
            setTrayPopover(null);
            toggleStartMenu(false);
            setWinXOpen((v) => !v);
          }}
          className={`px-2 h-7 rounded text-[11px] font-semibold transition-colors shrink-0 border ${
            winXOpen
              ? 'bg-[#0078D7] border-sky-400 text-white'
              : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
          }`}
          title={language === 'ar' ? 'أدوات النظام (Win+X)' : 'System Tools (Win+X)'}
        >
          {language === 'ar' ? 'النظام' : 'Tools'}
        </button>

        <div className="h-5 w-px bg-slate-700 mx-0.5 shrink-0" />

        {/* Pinned Quick Launch Icons */}
        {pinnedIds.map((appId) => {
          const meta = PINNED_ICON_MAP[appId];
          if (!meta) return null;
          const Icon = meta.icon;
          const running = desktop.windows.find((w) => w.appId === appId);
          if (running) return null;
          return (
            <button
              key={`pin_${appId}`}
              type="button"
              onClick={() => openApp(appId)}
              className="p-1.5 rounded hover:bg-white/12 text-slate-200 transition-colors shrink-0"
              title={language === 'ar' ? meta.ar : meta.en}
            >
              <Icon className={`w-4 h-4 ${meta.color}`} />
            </button>
          );
        })}

        {/* Open & Minimized Application Tabs */}
        {desktop.windows.map((w) => {
          const isFocused = desktop.activeWindowId === w.id && !w.isMinimized;
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => {
                setWinXOpen(false);
                if (w.isMinimized || !isFocused) {
                  focusWindow(w.id);
                } else {
                  minimizeWindow(w.id);
                }
              }}
              className={`relative px-2.5 h-8 rounded border text-[11px] font-medium max-w-[136px] truncate shrink-0 transition-all ${
                isFocused
                  ? 'bg-white/18 border-sky-400/80 text-white shadow-sm'
                  : w.isMinimized
                  ? 'bg-slate-900/60 border-slate-800 text-slate-400 opacity-80 hover:opacity-100 hover:bg-white/10'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-white/10'
              }`}
              title={language === 'ar' ? w.titleAr : w.titleEn}
            >
              <span>{language === 'ar' ? w.titleAr : w.titleEn}</span>
              <span
                className={`block mx-auto mt-0.5 h-0.5 rounded-full transition-all ${
                  isFocused
                    ? 'w-5 bg-sky-400'
                    : w.isMinimized
                    ? 'w-1.5 bg-slate-500'
                    : 'w-3 bg-slate-400'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Physical RIGHT Corner: System Tray, Real-Time Clock & Date, Action Center & Show Desktop */}
      <div className="flex items-center gap-0.5 shrink-0 relative">
        {hardware.usbConnected && (
          <button
            type="button"
            onClick={() => toggleUsb(false)}
            className="p-1.5 rounded hover:bg-white/12 text-sky-400"
            title={language === 'ar' ? 'إزالة USB بأمان' : 'Safely Remove USB'}
          >
            <Usb className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={toggleKeyboardLang}
          className="px-1.5 py-1 rounded hover:bg-white/12 font-semibold text-[11px] text-slate-200"
          title={language === 'ar' ? 'لغة لوحة المفاتيح' : 'Keyboard Language'}
        >
          {hardware.keyboardLang === 'ar' ? 'ع' : 'ENG'}
        </button>

        {/* Quick Settings Group (Wi-Fi + Volume + Brightness) */}
        <button
          type="button"
          onClick={() => {
            setWinXOpen(false);
            setTrayPopover((p) => (p === 'quick' ? null : 'quick'));
          }}
          className="px-1.5 py-1.5 rounded hover:bg-white/12 flex items-center gap-1.5"
          title={language === 'ar' ? 'الشبكة والصوت والسطوع' : 'Network, Sound & Brightness'}
        >
          {desktop.wifiConnected ? (
            <Wifi className="w-3.5 h-3.5 text-sky-400" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-slate-400" />
          )}
          {hardware.isMuted ? (
            <VolumeX className="w-3.5 h-3.5 text-red-400" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-slate-200" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setWinXOpen(false);
            setTrayPopover((p) => (p === 'battery' ? null : 'battery'));
          }}
          className="px-1.5 py-1 rounded hover:bg-white/12 flex items-center gap-1 tabular-nums"
          title={language === 'ar' ? 'البطارية' : 'Battery'}
        >
          {hardware.chargerConnected ? (
            <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Battery className="w-3.5 h-3.5 text-slate-200" />
          )}
          <span className="text-[11px]">{hardware.batteryLevel}%</span>
        </button>

        {/* Dynamic Real-Time Clock & Date Pinned to Physical Right Corner */}
        <button
          type="button"
          onClick={() => {
            setWinXOpen(false);
            setTrayPopover((p) => (p === 'clock' ? null : 'clock'));
          }}
          className="px-1.5 py-1 rounded hover:bg-white/12 text-right leading-tight tabular-nums text-[10px] text-slate-100 shrink-0"
          title={now.toLocaleString()}
        >
          <div className="font-semibold">{timeString}</div>
          <div className="text-slate-400">{dateString}</div>
        </button>

        {/* Windows 10 Action Center / Notifications Button */}
        <button
          type="button"
          onClick={() => {
            setWinXOpen(false);
            setTrayPopover((p) => (p === 'action' ? null : 'action'));
          }}
          className={`p-1.5 rounded transition-colors ${
            trayPopover === 'action'
              ? 'bg-[#0078D7] text-white'
              : 'hover:bg-white/12 text-slate-200'
          }`}
          title={language === 'ar' ? 'مركز الإشعارات والصيانة' : 'Action Center'}
        >
          <Bell className="w-3.5 h-3.5" />
        </button>

        {/* Show Desktop Thin Edge Strip */}
        <button
          type="button"
          onClick={minimizeAllWindows}
          className="w-1.5 h-7 rounded-sm border-s border-slate-700 hover:bg-sky-500/40 transition-colors"
          title={language === 'ar' ? 'إظهار سطح المكتب' : 'Show Desktop'}
        />

        {/* Quick Settings Flyout (Nearby Wi-Fi Networks + Password + Mouse-Draggable Sliders) */}
        {trayPopover === 'quick' && (
          <div
            dir={language === 'ar' ? 'rtl' : 'ltr'}
            className="absolute bottom-13 right-0 w-[min(18rem,calc(100vw-1.5rem))] bg-[#1B2230] border border-slate-600 rounded-xl p-3.5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold truncate">
                  {desktop.wifiConnected
                    ? `Wi-Fi: ${desktop.wifiNetworkName || 'PC-MASTER-Lab'}`
                    : language === 'ar'
                    ? 'Wi-Fi متوقف'
                    : 'Wi-Fi Off'}
                </div>
                <div className="text-[10px] text-slate-400">
                  {typeof navigator !== 'undefined' && navigator.onLine
                    ? language === 'ar'
                      ? 'متصفح الجهاز متصل بالإنترنت'
                      : 'Host browser online'
                    : language === 'ar'
                    ? 'متصفح الجهاز غير متصل'
                    : 'Host browser offline'}
                </div>
              </div>
              <button
                type="button"
                onClick={toggleWifi}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium shrink-0 ${
                  desktop.wifiConnected
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {desktop.wifiConnected
                  ? language === 'ar'
                    ? 'متصل'
                    : 'On'
                  : language === 'ar'
                  ? 'متوقف'
                  : 'Off'}
              </button>
            </div>

            {/* Nearby Wi-Fi Networks List */}
            <div className="space-y-1 max-h-40 overflow-y-auto os-scroll border border-slate-700/80 rounded-lg p-1.5 bg-slate-900/70">
              <div className="flex items-center justify-between px-1 pb-1 text-[10px] text-slate-400">
                <span>
                  {language === 'ar' ? 'الشبكات القريبة' : 'Nearby Networks'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCustomSsidOpen((v) => !v);
                    setSelectedWifiSsid(null);
                    setWifiError(null);
                  }}
                  className="text-sky-400 hover:underline flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" />
                  <span>{language === 'ar' ? 'شبكة جديدة' : 'Add'}</span>
                </button>
              </div>

              {customSsidOpen && (
                <div className="p-2 rounded bg-slate-800/90 space-y-1.5 mb-1">
                  <input
                    type="text"
                    value={customSsidDraft}
                    onFocus={(e) => {
                      prepareScreenInputFocus(e.currentTarget);
                      setLastVirtualFocusedInput(e.currentTarget);
                    }}
                    onChange={(e) => setCustomSsidDraft(e.target.value)}
                    placeholder={language === 'ar' ? 'اسم الشبكة...' : 'Network SSID...'}
                    className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-600 text-[11px] text-white"
                  />
                  <input
                    type="password"
                    value={wifiPasswordDraft}
                    onFocus={(e) => {
                      prepareScreenInputFocus(e.currentTarget);
                      setLastVirtualFocusedInput(e.currentTarget);
                    }}
                    onChange={(e) => setWifiPasswordDraft(e.target.value)}
                    placeholder={language === 'ar' ? 'كلمة المرور...' : 'Password...'}
                    className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-600 text-[11px] text-white"
                  />
                  {wifiError && (
                    <div className="text-[10px] text-amber-300">{wifiError}</div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const res = connectWifiNetwork(customSsidDraft, wifiPasswordDraft);
                      if (res.ok) {
                        setCustomSsidOpen(false);
                        setCustomSsidDraft('');
                        setWifiPasswordDraft('');
                        setWifiError(null);
                      } else {
                        setWifiError(res.error || null);
                      }
                    }}
                    className="w-full py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold"
                  >
                    {language === 'ar' ? 'اتصال' : 'Connect'}
                  </button>
                </div>
              )}

              {(desktop.wifiNetworks || []).map((net) => {
                const isActive =
                  desktop.wifiConnected && desktop.wifiNetworkName === net.ssid;
                const isExpanded = selectedWifiSsid === net.ssid;
                return (
                  <div
                    key={net.ssid}
                    className={`rounded-md px-2 py-1.5 transition-colors ${
                      isActive ? 'bg-sky-600/25 border border-sky-500/40' : 'hover:bg-slate-800/80'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setWifiError(null);
                        if (!net.secured) {
                          connectWifiNetwork(net.ssid, '');
                          setSelectedWifiSsid(null);
                          return;
                        }
                        if (net.savedPassword && !isExpanded) {
                          setWifiPasswordDraft(net.savedPassword);
                        } else {
                          setWifiPasswordDraft('');
                        }
                        setSelectedWifiSsid(isExpanded ? null : net.ssid);
                      }}
                      className="w-full flex items-center justify-between text-start"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Wifi className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-sky-400' : 'text-slate-300'}`} />
                        <span className="truncate font-medium">{net.ssid}</span>
                        {net.secured && (
                          <Lock className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                        )}
                      </span>
                      <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                        {isActive
                          ? language === 'ar'
                            ? 'متصل'
                            : 'Connected'
                          : `${net.signal}%`}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-1.5 pt-1.5 border-t border-slate-700/80 space-y-1.5">
                        <input
                          type="password"
                          value={wifiPasswordDraft}
                          onFocus={(e) => {
                            prepareScreenInputFocus(e.currentTarget);
                            setLastVirtualFocusedInput(e.currentTarget);
                          }}
                          onChange={(e) => setWifiPasswordDraft(e.target.value)}
                          placeholder={
                            language === 'ar'
                              ? 'أدخل كلمة مرور الشبكة...'
                              : 'Enter network password...'
                          }
                          className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-600 text-[11px] text-white"
                        />
                        {wifiError && (
                          <div className="text-[10px] text-amber-300">{wifiError}</div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const res = connectWifiNetwork(net.ssid, wifiPasswordDraft);
                            if (res.ok) {
                              setSelectedWifiSsid(null);
                              setWifiPasswordDraft('');
                              setWifiError(null);
                            } else {
                              setWifiError(res.error || null);
                            }
                          }}
                          className="w-full py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold"
                        >
                          {language === 'ar' ? 'تسجيل الدخول والاتصال' : 'Connect'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>{language === 'ar' ? 'الصوت' : 'Volume'}</span>
                </span>
                <button
                  type="button"
                  onClick={toggleMute}
                  className="text-[11px] text-sky-400 hover:underline"
                >
                  {hardware.isMuted
                    ? language === 'ar'
                      ? 'إلغاء الكتم'
                      : 'Unmute'
                    : language === 'ar'
                    ? 'كتم'
                    : 'Mute'}
                </button>
              </div>
              <input
                type="range"
                dir="ltr"
                min={0}
                max={100}
                value={hardware.isMuted ? 0 : hardware.volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-full accent-sky-500 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                  <span>{language === 'ar' ? 'السطوع' : 'Brightness'}</span>
                </span>
                <span className="tabular-nums text-[11px] text-slate-300">
                  {hardware.screenBrightness ?? 100}%
                </span>
              </div>
              <input
                type="range"
                dir="ltr"
                min={35}
                max={100}
                value={hardware.screenBrightness ?? 100}
                onChange={(e) => setScreenBrightness(Number(e.target.value))}
                className="w-full accent-sky-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {trayPopover === 'battery' && (
          <div
            dir={language === 'ar' ? 'rtl' : 'ltr'}
            className="absolute bottom-13 right-0 w-[min(14rem,calc(100vw-1.5rem))] bg-[#1B2230] border border-slate-600 rounded-xl p-3.5 shadow-2xl space-y-1.5"
          >
            <div className="font-semibold tabular-nums">
              {language === 'ar'
                ? `البطارية: ${hardware.batteryLevel}%`
                : `Battery: ${hardware.batteryLevel}%`}
            </div>
            <div className="text-slate-300 text-[11px]">
              {hardware.chargerConnected
                ? language === 'ar'
                  ? 'الشاحن متصل — جارٍ الشحن'
                  : 'Plugged in — Charging'
                : language === 'ar'
                ? 'يعمل على البطارية'
                : 'Running on battery'}
            </div>
          </div>
        )}

        {trayPopover === 'clock' && (
          <div
            dir={language === 'ar' ? 'rtl' : 'ltr'}
            className="absolute bottom-13 right-0 w-[min(16rem,calc(100vw-1.5rem))] bg-[#1B2230] border border-slate-600 rounded-xl p-4 shadow-2xl space-y-2"
          >
            <div className="text-lg font-bold tabular-nums">{timeString}</div>
            <div className="text-xs text-sky-300">
              {now.toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </div>
          </div>
        )}

        {/* Windows 10 Pro Action Center Side Panel */}
        {trayPopover === 'action' && (
          <div
            dir={language === 'ar' ? 'rtl' : 'ltr'}
            className="absolute bottom-13 right-0 w-[min(18rem,calc(100vw-1.5rem))] bg-[#161C28]/97 border border-slate-600 rounded-xl p-3.5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between font-semibold text-xs text-slate-200">
              <span>{language === 'ar' ? 'مركز الصيانة والإجراءات' : 'Action Center'}</span>
              <span className="text-[10px] text-sky-400">Windows 10 Pro</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={toggleWifi}
                className={`p-2 rounded-lg flex flex-col items-start gap-1 ${
                  desktop.wifiConnected ? 'bg-[#0078D7] text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" />
                <span>Wi-Fi</span>
              </button>
              <button
                type="button"
                onClick={toggleNightLight}
                className={`p-2 rounded-lg flex flex-col items-start gap-1 ${
                  desktop.nightLightEnabled ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>{language === 'ar' ? 'الضوء الليلي' : 'Night light'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  openApp('sysinfo');
                  setTrayPopover(null);
                }}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 flex flex-col items-start gap-1 text-slate-200"
              >
                <Cpu className="w-3.5 h-3.5 text-cyan-300" />
                <span>{language === 'ar' ? 'الأجهزة' : 'Devices'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  openApp('settings');
                  setTrayPopover(null);
                }}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 flex flex-col items-start gap-1 text-slate-200"
              >
                <Settings className="w-3.5 h-3.5 text-slate-300" />
                <span>{language === 'ar' ? 'الإعدادات' : 'Settings'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  openApp('securityshield');
                  setTrayPopover(null);
                }}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 flex flex-col items-start gap-1 text-slate-200"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>{language === 'ar' ? 'الأمان' : 'Security'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleRunDialog(true);
                  setTrayPopover(null);
                }}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 flex flex-col items-start gap-1 text-slate-200"
              >
                <Terminal className="w-3.5 h-3.5 text-amber-300" />
                <span>{language === 'ar' ? 'تشغيل' : 'Run'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Win+X System Quick Menu Anchored Above Bottom-Left Start Corner */}
      {winXOpen && (
        <div
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          className="absolute bottom-12 left-1 z-50 w-[min(15rem,calc(100vw-1.5rem))] max-h-[340px] overflow-y-auto os-scroll bg-[#202020] border border-slate-600 rounded-lg shadow-2xl py-1.5 text-xs text-slate-100"
        >
          {[
            {
              ar: 'التطبيقات والميزات',
              en: 'Apps & Features',
              action: () => openApp('store'),
            },
            {
              ar: 'خيارات الطاقة',
              en: 'Power Options',
              action: () => openApp('settings', { settingsSection: 'power' }),
            },
            {
              ar: 'النظام',
              en: 'System',
              action: () => openApp('sysinfo'),
            },
            {
              ar: 'إدارة الأجهزة',
              en: 'Device Manager',
              action: () => openApp('sysinfo'),
            },
            {
              ar: 'اتصالات الشبكة',
              en: 'Network Connections',
              action: () => openApp('settings', { settingsSection: 'network' }),
            },
            {
              ar: 'إدارة الأقراص',
              en: 'Disk Management',
              action: () => openApp('explorer', { folderId: ROOT_IDS.THIS_PC }),
            },
            {
              ar: 'موجه الأوامر',
              en: 'Command Prompt',
              action: () => openApp('terminal'),
            },
            {
              ar: 'موجه الأوامر (مسؤول)',
              en: 'Command Prompt (Admin)',
              action: () => openApp('terminal', { adminMode: true }),
            },
            { div: true },
            {
              ar: 'مدير المهام',
              en: 'Task Manager',
              action: () => openApp('taskmgr'),
            },
            {
              ar: 'لوحة التحكم والإعدادات',
              en: 'Control Panel / Settings',
              action: () => openApp('settings'),
            },
            {
              ar: 'مستكشف الملفات',
              en: 'File Explorer',
              action: () => openApp('explorer'),
            },
            {
              ar: 'تشغيل (Win + R)',
              en: 'Run (Win + R)',
              action: () => toggleRunDialog(true),
            },
            {
              ar: 'بحث',
              en: 'Search',
              action: () => toggleStartMenu(true),
            },
            { div: true },
            {
              ar: 'قفل الشاشة',
              en: 'Lock Screen',
              action: () => lockDevice(),
            },
            {
              ar: 'إعادة التشغيل',
              en: 'Restart',
              action: () => restartDevice(),
            },
            {
              ar: 'إيقاف التشغيل',
              en: 'Shut down',
              action: () => shutDownDevice(),
            },
            {
              ar: 'سطح المكتب',
              en: 'Desktop',
              action: () => minimizeAllWindows(),
            },
          ].map((item, idx) =>
            'div' in item ? (
              <div key={idx} className="my-1 border-t border-slate-700/80" />
            ) : (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  item.action();
                  setWinXOpen(false);
                }}
                className="w-full px-3.5 py-1.5 text-start hover:bg-[#0078D7] transition-colors"
              >
                {language === 'ar' ? item.ar : item.en}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
};
