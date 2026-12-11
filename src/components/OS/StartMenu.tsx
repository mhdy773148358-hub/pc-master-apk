import React, { useState } from 'react';
import {
  Activity,
  Calculator,
  Camera,
  Cast,
  Code2,
  Compass,
  Cpu,
  FileText,
  Folder,
  Gamepad2,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Link2,
  Lock,
  PlayCircle,
  Power,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Terminal,
  Trash2,
  User,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { AppId } from '../../types/simulation';
import { STORE_APP_CATALOG } from '../../core/AppCatalog';
import { ROOT_IDS } from '../../core/FileSystemEngine';

export const StartMenu: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const startMenuOpen = useSimulatorStore((s) => s.desktop.startMenuOpen);
  const hardware = useSimulatorStore((s) => s.hardware);
  const learnerName = useSimulatorStore((s) => s.progress.learnerName);
  const installedApps = useSimulatorStore((s) => s.installedApps);
  const openApp = useSimulatorStore((s) => s.openApp);
  const toggleRunDialog = useSimulatorStore((s) => s.toggleRunDialog);
  const shutDownDevice = useSimulatorStore((s) => s.shutDownDevice);
  const restartDevice = useSimulatorStore((s) => s.restartDevice);
  const lockDevice = useSimulatorStore((s) => s.lockDevice);

  const [query, setQuery] = useState('');
  const [powerOpen, setPowerOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'apps' | 'tiles'>('apps');

  if (!startMenuOpen) return null;

  const coreApps: Array<{
    key: string;
    id: AppId;
    folderId?: string;
    ar: string;
    en: string;
    icon: React.ComponentType<{ className?: string }>;
    color: string;
  }> = [
    { key: 'this_pc', id: 'explorer', folderId: ROOT_IDS.THIS_PC, ar: 'الكمبيوتر الشخصي', en: 'This PC', icon: HardDrive, color: 'text-sky-300' },
    { key: 'sysinfo', id: 'sysinfo', ar: 'إدارة الأجهزة', en: 'Device Manager', icon: Cpu, color: 'text-cyan-300' },
    { key: 'settings', id: 'settings', ar: 'لوحة التحكم والإعدادات', en: 'Control Panel & Settings', icon: Settings, color: 'text-slate-200' },
    { key: 'explorer', id: 'explorer', ar: 'مستكشف الملفات', en: 'File Explorer', icon: Folder, color: 'text-amber-400' },
    { key: 'browser', id: 'browser', ar: 'Microsoft Edge', en: 'Microsoft Edge', icon: Globe, color: 'text-sky-400' },
    { key: 'chrome', id: 'chrome', ar: 'Google Chrome', en: 'Google Chrome', icon: Compass, color: 'text-emerald-400' },
    { key: 'terminal', id: 'terminal', ar: 'موجه الأوامر (CMD)', en: 'Command Prompt', icon: Terminal, color: 'text-slate-100' },
    { key: 'taskmgr', id: 'taskmgr', ar: 'مدير المهام', en: 'Task Manager', icon: Activity, color: 'text-emerald-300' },
    { key: 'securityshield', id: 'securityshield', ar: 'Windows Defender', en: 'Windows Defender', icon: ShieldCheck, color: 'text-sky-300' },
    { key: 'writer', id: 'writer', ar: 'برنامج الكتابة', en: 'Writer', icon: FileText, color: 'text-blue-400' },
    { key: 'store', id: 'store', ar: 'متجر البرامج', en: 'Microsoft Store', icon: Store, color: 'text-emerald-400' },
    { key: 'calculator', id: 'calculator', ar: 'الحاسبة', en: 'Calculator', icon: Calculator, color: 'text-teal-300' },
    { key: 'photostudio', id: 'photostudio', ar: 'الصور', en: 'Photos', icon: ImageIcon, color: 'text-cyan-300' },
    { key: 'media', id: 'media', ar: 'مشغل الوسائط', en: 'Media Player', icon: PlayCircle, color: 'text-indigo-400' },
    { key: 'camera', id: 'camera', ar: 'الكاميرا الحقيقية', en: 'Device Camera', icon: Camera, color: 'text-sky-300' },
    { key: 'pcmirror', id: 'pcmirror', ar: 'التحكم بالكمبيوتر الحقيقي', en: 'Real PC Control', icon: Cast, color: 'text-sky-300' },
    { key: 'launcher', id: 'launcher', ar: 'مركز الاختصارات وتطبيقات الويب', en: 'Shortcuts & Web Apps', icon: Link2, color: 'text-emerald-300' },
    { key: 'codepad', id: 'codepad', ar: 'مفكرة الأكواد', en: 'Code Pad', icon: Code2, color: 'text-violet-300' },
    { key: 'games', id: 'games', ar: 'الألعاب', en: 'Games', icon: Gamepad2, color: 'text-amber-300' },
    { key: 'recycle', id: 'recycle', ar: 'سلة المحذوفات', en: 'Recycle Bin', icon: Trash2, color: 'text-slate-400' },
  ];

  const installedItems = STORE_APP_CATALOG.filter(
    (a) => installedApps[a.id] && !coreApps.some((c) => c.id === a.id),
  ).map((a) => ({
    key: a.id,
    id: a.id,
    folderId: undefined as string | undefined,
    ar: a.nameAr,
    en: a.nameEn,
    icon: Store,
    color: 'text-sky-300',
  }));

  const allItems = [...coreApps, ...installedItems].filter(
    (item) =>
      item.ar.includes(query) ||
      item.en.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div
      dir="ltr"
      onClick={(e) => e.stopPropagation()}
      className="absolute bottom-11 left-1 z-50 w-[min(560px,calc(100%-0.5rem))] h-[min(368px,calc(100%-52px))] flex bg-[#1B1F27]/98 border border-slate-600/90 rounded-tr-xl shadow-2xl text-white overflow-hidden"
    >
      {/* 1. Windows 10 Left Sidebar Rail */}
      <div className="w-11 bg-[#14171E] border-r border-slate-700/80 flex flex-col items-center justify-between py-2.5 shrink-0 relative">
        <button
          type="button"
          onClick={() => openApp('settings')}
          className="p-2 rounded-lg hover:bg-white/10 text-sky-300"
          title={learnerName}
        >
          <User className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => openApp('explorer', { folderId: ROOT_IDS.DOCUMENTS })}
            className="p-2 rounded-lg hover:bg-white/10 text-slate-300"
            title={language === 'ar' ? 'المستندات' : 'Documents'}
          >
            <FileText className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openApp('explorer', { folderId: ROOT_IDS.PICTURES })}
            className="p-2 rounded-lg hover:bg-white/10 text-slate-300"
            title={language === 'ar' ? 'الصور' : 'Pictures'}
          >
            <ImageIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openApp('settings')}
            className="p-2 rounded-lg hover:bg-white/10 text-slate-300"
            title={language === 'ar' ? 'لوحة التحكم والإعدادات' : 'Settings'}
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={lockDevice}
            className="p-2 rounded-lg hover:bg-white/10 text-slate-300"
            title={language === 'ar' ? 'قفل الشاشة' : 'Lock'}
          >
            <Lock className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setPowerOpen((v) => !v)}
            className={`p-2 rounded-lg hover:bg-white/10 ${
              powerOpen ? 'bg-sky-600 text-white' : 'text-slate-200'
            }`}
            title={language === 'ar' ? 'الطاقة' : 'Power'}
          >
            <Power className="w-4 h-4" />
          </button>
        </div>

        {powerOpen && (
          <div
            dir={language === 'ar' ? 'rtl' : 'ltr'}
            className="absolute bottom-11 left-11 z-50 w-44 bg-[#20252F] border border-slate-600 rounded-lg shadow-2xl py-1 text-xs"
          >
            <button
              type="button"
              onClick={lockDevice}
              className="w-full px-3 py-1.5 text-start hover:bg-white/10 flex items-center gap-2"
            >
              <Lock className="w-3.5 h-3.5 text-slate-300" />
              <span>{language === 'ar' ? 'قفل' : 'Lock'}</span>
            </button>
            <button
              type="button"
              onClick={restartDevice}
              className="w-full px-3 py-1.5 text-start hover:bg-white/10 flex items-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
              <span>{language === 'ar' ? 'إعادة التشغيل' : 'Restart'}</span>
            </button>
            <button
              type="button"
              onClick={shutDownDevice}
              className="w-full px-3 py-1.5 text-start hover:bg-red-600/35 text-red-300 flex items-center gap-2"
            >
              <Power className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'إيقاف التشغيل' : 'Shut down'}</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. Middle Scrollable Windows 10 Pro Apps List */}
      <div
        dir={language === 'ar' ? 'rtl' : 'ltr'}
        className={`${
          mobileTab === 'apps' ? 'flex flex-1' : 'hidden'
        } sm:flex sm:flex-none sm:w-48 border-r border-slate-700/80 flex-col p-2 min-h-0`}
      >
        <div className="sm:hidden flex items-center gap-1 mb-2 p-0.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab('apps')}
            className="flex-1 py-1 rounded bg-[#0078D7] text-white font-semibold"
          >
            {language === 'ar' ? 'التطبيقات' : 'Apps'}
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('tiles')}
            className="flex-1 py-1 rounded text-slate-300"
          >
            {language === 'ar' ? 'الاختصارات' : 'Tiles'}
          </button>
        </div>
        <div className="relative mb-2 shrink-0">
          <Search className="w-3.5 h-3.5 text-sky-400 absolute top-1/2 -translate-y-1/2 start-2.5" />
          <input
            type="text"
            data-pc-start-search="true"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={language === 'ar' ? 'بحث...' : 'Search...'}
            className="w-full ps-8 pe-2.5 py-1 rounded bg-slate-950/90 border border-slate-600 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
          />
        </div>

        <div className="flex-1 overflow-y-auto os-scroll space-y-0.5 pe-0.5">
          {allItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  openApp(
                    item.id,
                    item.folderId ? { folderId: item.folderId } : undefined,
                  )
                }
                className="w-full px-2 py-1.5 rounded-md hover:bg-white/12 flex items-center gap-2 text-start transition-colors"
              >
                <div className="w-6 h-6 rounded bg-[#0078D7]/25 border border-sky-500/30 flex items-center justify-center shrink-0">
                  <Icon className={`w-3.5 h-3.5 ${item.color}`} />
                </div>
                <span className="text-[11px] font-medium truncate">
                  {language === 'ar' ? item.ar : item.en}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => toggleRunDialog(true)}
            className="w-full px-2 py-1.5 rounded-md hover:bg-white/12 flex items-center gap-2 text-start transition-colors"
          >
            <div className="w-6 h-6 rounded bg-amber-500/25 border border-amber-400/30 flex items-center justify-center shrink-0">
              <Terminal className="w-3.5 h-3.5 text-amber-300" />
            </div>
            <span className="text-[11px] font-medium truncate">
              {language === 'ar' ? 'تشغيل (Win + R)' : 'Run (Win + R)'}
            </span>
          </button>
        </div>
      </div>

      {/* 3. Right Windows 10 Pro Live Tiles Grid */}
      <div
        dir={language === 'ar' ? 'rtl' : 'ltr'}
        className={`${
          mobileTab === 'tiles' ? 'flex' : 'hidden'
        } sm:flex flex-1 p-3 overflow-y-auto os-scroll flex-col gap-2 min-w-0`}
      >
        <div className="sm:hidden flex items-center gap-1 mb-1 p-0.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab('apps')}
            className="flex-1 py-1 rounded text-slate-300"
          >
            {language === 'ar' ? 'التطبيقات' : 'Apps'}
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('tiles')}
            className="flex-1 py-1 rounded bg-[#0078D7] text-white font-semibold"
          >
            {language === 'ar' ? 'الاختصارات' : 'Tiles'}
          </button>
        </div>
        <div className="text-[11px] font-semibold text-slate-300 flex items-center justify-between">
          <span>Windows 10 Pro</span>
          <span className="text-sky-400 text-[10px]">{hardware.batteryLevel}%</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 auto-rows-[68px]">
          <button
            type="button"
            onClick={() => openApp('explorer', { folderId: ROOT_IDS.THIS_PC })}
            className="col-span-2 bg-[#0078D7] hover:bg-[#1084E0] rounded p-2.5 flex flex-col justify-between text-start transition-colors shadow"
          >
            <HardDrive className="w-5 h-5 text-white" />
            <div>
              <div className="text-xs font-bold leading-tight">
                {language === 'ar' ? 'الكمبيوتر (C:)' : 'This PC (C:)'}
              </div>
              <div className="text-[10px] text-sky-100">16.0 GB Pro</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => openApp('sysinfo')}
            className="bg-[#0E7490] hover:bg-[#0891B2] rounded p-2 flex flex-col justify-between text-start transition-colors shadow"
          >
            <Cpu className="w-4 h-4 text-white" />
            <span className="text-[11px] font-semibold leading-tight">
              {language === 'ar' ? 'إدارة الأجهزة' : 'Devices'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openApp('browser')}
            className="bg-[#0284C7] hover:bg-[#0369A1] rounded p-2 flex flex-col justify-between text-start transition-colors shadow"
          >
            <Globe className="w-4 h-4 text-white" />
            <span className="text-[11px] font-semibold leading-tight">Edge</span>
          </button>

          <button
            type="button"
            onClick={() => openApp('chrome')}
            className="bg-[#047857] hover:bg-[#059669] rounded p-2 flex flex-col justify-between text-start transition-colors shadow"
          >
            <Compass className="w-4 h-4 text-white" />
            <span className="text-[11px] font-semibold leading-tight">Chrome</span>
          </button>

          <button
            type="button"
            onClick={() => openApp('settings')}
            className="bg-[#334155] hover:bg-[#475569] rounded p-2 flex flex-col justify-between text-start transition-colors shadow"
          >
            <Settings className="w-4 h-4 text-white" />
            <span className="text-[11px] font-semibold leading-tight">
              {language === 'ar' ? 'لوحة التحكم' : 'Control'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openApp('store')}
            className="bg-[#059669] hover:bg-[#10B981] rounded p-2 flex flex-col justify-between text-start transition-colors shadow"
          >
            <Store className="w-4 h-4 text-white" />
            <span className="text-[11px] font-semibold leading-tight">
              {language === 'ar' ? 'المتجر' : 'Store'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openApp('terminal', { adminMode: true })}
            className="bg-[#1E293B] hover:bg-[#334155] border border-slate-600 rounded p-2 flex flex-col justify-between text-start transition-colors shadow"
          >
            <Terminal className="w-4 h-4 text-sky-300" />
            <span className="text-[11px] font-semibold leading-tight">CMD</span>
          </button>

          <button
            type="button"
            onClick={() => openApp('taskmgr')}
            className="bg-[#4F46E5] hover:bg-[#6366F1] rounded p-2 flex flex-col justify-between text-start transition-colors shadow"
          >
            <Activity className="w-4 h-4 text-white" />
            <span className="text-[11px] font-semibold leading-tight">
              {language === 'ar' ? 'المهام' : 'Tasks'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => toggleRunDialog(true)}
            className="bg-[#B45309] hover:bg-[#D97706] rounded p-2 flex flex-col justify-between text-start transition-colors shadow"
          >
            <PlayCircle className="w-4 h-4 text-white" />
            <span className="text-[11px] font-semibold leading-tight">
              {language === 'ar' ? 'تشغيل Win+R' : 'Run'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openApp('writer')}
            className="col-span-2 bg-[#1D4ED8] hover:bg-[#2563EB] rounded p-2.5 flex flex-col justify-between text-start transition-colors shadow"
          >
            <FileText className="w-4 h-4 text-white" />
            <span className="text-xs font-semibold leading-tight">
              {language === 'ar' ? 'برنامج الكتابة والمستندات' : 'Document Writer'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openApp('calculator')}
            className="bg-[#0F766E] hover:bg-[#0D9488] rounded p-2 flex flex-col justify-between text-start transition-colors shadow"
          >
            <Calculator className="w-4 h-4 text-white" />
            <span className="text-[11px] font-semibold leading-tight">
              {language === 'ar' ? 'الحاسبة' : 'Calc'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openApp('pcmirror')}
            className="col-span-3 bg-[#0369A1] hover:bg-[#0284C7] rounded p-2.5 flex items-center gap-2.5 text-start transition-colors shadow"
          >
            <Cast className="w-4 h-4 text-white shrink-0" />
            <span className="text-xs font-semibold leading-tight">
              {language === 'ar'
                ? 'مشاركة والتحكم بالكمبيوتر الحقيقي'
                : 'Real Windows PC Mirror & Control'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
