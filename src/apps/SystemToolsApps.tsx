import React, { useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  Monitor,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { ROOT_IDS } from '../core/FileSystemEngine';
import {
  formatBytes,
  getDriveMountInfos,
  subscribeRealDrives,
} from '../core/RealStorageBridge';
import {
  enumerateRealCameras,
  getRealNetworkTelemetry,
  RealCameraInfo,
} from '../core/RealHardwareBridge';

export const TerminalApp: React.FC<{ adminMode?: boolean }> = ({ adminMode }) => {
  const language = useSimulatorStore((s) => s.language);
  const hardware = useSimulatorStore((s) => s.hardware);
  const vfs = useSimulatorStore((s) => s.vfs);
  const [cmdInput, setCmdInput] = useState('');
  const [lines, setLines] = useState<string[]>([
    'Microsoft Windows [Version 10.0.22631.4317]',
    '(c) Microsoft Corporation. All rights reserved.',
    adminMode
      ? language === 'ar'
        ? 'وضع المسؤول: C:\\Windows\\System32>'
        : 'Administrator: C:\\Windows\\System32>'
      : 'C:\\Users\\PCMASTER>',
    language === 'ar'
      ? 'اكتب help لعرض الأوامر المتاحة (dir, winver, systeminfo, cls).'
      : 'Type help for available commands (dir, winver, systeminfo, cls).',
  ]);

  const runCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = cmdInput.trim();
    if (!raw) return;
    const cmd = raw.toLowerCase();
    const prefix = adminMode ? 'C:\\Windows\\System32>' : 'C:\\Users\\PCMASTER>';

    if (cmd === 'cls' || cmd === 'clear') {
      setLines([]);
      setCmdInput('');
      return;
    }

    let out: string[] = [];
    if (cmd === 'help') {
      out = [
        'DIR         Displays files on Desktop and Documents.',
        'WINVER      Displays Windows 10 Pro version details.',
        'SYSTEMINFO  Displays virtual hardware & 16 GB C: partition info.',
        'IPCONFIG    Displays PC-MASTER-Lab Wi-Fi configuration.',
        'CLS         Clears the screen.',
      ];
    } else if (cmd === 'winver') {
      out = [
        'Windows 10 Pro (PC MASTER Interactive Edition)',
        'Version 22H2 (OS Build 19045.5011)',
        'Licensed to: PC MASTER Learner',
      ];
    } else if (cmd === 'systeminfo') {
      out = [
        'Host Name:                 HP-PAVILION-G4-SIM',
        'OS Name:                   Microsoft Windows 10 Pro',
        'Processor:                 Intel(R) Core(TM) i3 CPU @ 2.40GHz',
        'Total Physical Memory:     16,384 MB',
        'Local Disk (C:):           16.0 GB NTFS (Virtual Partition)',
        `Battery Status:            ${hardware.batteryLevel}% (${hardware.chargerConnected ? 'AC Charging' : 'Discharging'})`,
        `USB Drive (E:):            ${hardware.usbConnected ? 'Mounted (16 GB)' : 'Not Inserted'}`,
      ];
    } else if (cmd === 'ipconfig') {
      out = [
        'Wireless LAN adapter Wi-Fi:',
        '   Connection-specific DNS Suffix  . : pcmaster.local',
        '   IPv4 Address. . . . . . . . . . . : 192.168.1.42',
        '   Default Gateway . . . . . . . . . : 192.168.1.1',
      ];
    } else if (cmd === 'dir') {
      const desktopNodes = Object.values(vfs).filter(
        (n) => n.parentId === ROOT_IDS.DESKTOP,
      );
      out = [
        ' Directory of C:\\Users\\PCMASTER\\Desktop',
        ...desktopNodes.map(
          (n) => `  ${n.type === 'folder' ? '<DIR>' : '     '}  ${n.sizeLabel.padEnd(8)} ${n.name}`,
        ),
      ];
    } else {
      out = [`'${raw}' is not recognized as an internal or external command.`];
    }

    setLines((prev) => [...prev, `${prefix} ${raw}`, ...out]);
    setCmdInput('');
  };

  return (
    <div
      dir="ltr"
      className="h-full bg-[#0C0C0C] text-slate-100 font-mono text-xs flex flex-col p-3"
    >
      <div className="flex items-center gap-2 pb-2 mb-2 border-b border-slate-800 text-slate-400">
        <Terminal className="w-3.5 h-3.5 text-sky-400" />
        <span>
          {adminMode ? 'Administrator: Command Prompt' : 'Command Prompt'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto os-scroll space-y-1 leading-relaxed">
        {lines.map((line, i) => (
          <div key={i} className="whitespace-pre-wrap break-words">
            {line}
          </div>
        ))}
      </div>

      <form onSubmit={runCommand} className="mt-2 pt-2 border-t border-slate-800 flex items-center gap-2">
        <span className="text-sky-400 shrink-0">
          {adminMode ? 'C:\\Windows\\System32>' : 'C:\\Users\\PCMASTER>'}
        </span>
        <input
          data-pc-preferred-input="true"
          value={cmdInput}
          onChange={(e) => setCmdInput(e.target.value)}
          placeholder="Type command (e.g. systeminfo)"
          className="flex-1 bg-transparent text-white focus:outline-none"
        />
      </form>
    </div>
  );
};

export const TaskManagerApp: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const windows = useSimulatorStore((s) => s.desktop.windows);
  const hardware = useSimulatorStore((s) => s.hardware);
  const closeWindow = useSimulatorStore((s) => s.closeWindow);
  const focusWindow = useSimulatorStore((s) => s.focusWindow);

  return (
    <div className="h-full bg-white text-slate-900 text-xs flex flex-col">
      <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
        <div className="font-semibold flex items-center gap-2">
          <Activity className="w-4 h-4 text-sky-600" />
          <span>{language === 'ar' ? 'العمليات والتطبيقات المفتوحة' : 'Processes & Open Apps'}</span>
        </div>
        <div className="flex items-center gap-4 text-[11px] text-slate-600 tabular-nums">
          <span>CPU: {Math.min(78, 8 + windows.length * 6)}%</span>
          <span>RAM: {Math.min(82, 24 + windows.length * 7)}%</span>
          <span>Disk (C:): 16.0 GB</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto os-scroll p-3">
        <table className="w-full text-start border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 text-start font-medium">{language === 'ar' ? 'الاسم' : 'Name'}</th>
              <th className="py-2 text-start font-medium">{language === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className="py-2 text-start font-medium">CPU</th>
              <th className="py-2 text-start font-medium">{language === 'ar' ? 'الذاكرة' : 'Memory'}</th>
              <th className="py-2 text-end font-medium">{language === 'ar' ? 'إجراء' : 'Action'}</th>
            </tr>
          </thead>
          <tbody>
            {windows.map((w, idx) => (
              <tr key={w.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="py-2 font-medium">
                  <button
                    type="button"
                    onClick={() => focusWindow(w.id)}
                    className="hover:text-sky-700"
                  >
                    {language === 'ar' ? w.titleAr : w.titleEn}
                  </button>
                </td>
                <td className="py-2 text-slate-500">
                  {w.isMinimized
                    ? language === 'ar'
                      ? 'مصغّرة'
                      : 'Minimized'
                    : language === 'ar'
                    ? 'قيد التشغيل'
                    : 'Running'}
                </td>
                <td className="py-2 tabular-nums">{(1.2 + idx * 0.7).toFixed(1)}%</td>
                <td className="py-2 tabular-nums">{64 + idx * 28} MB</td>
                <td className="py-2 text-end">
                  <button
                    type="button"
                    onClick={() => closeWindow(w.id)}
                    className="px-2.5 py-1 rounded bg-red-50 text-red-700 hover:bg-red-100 font-medium"
                  >
                    {language === 'ar' ? 'إنهاء المهمة' : 'End Task'}
                  </button>
                </td>
              </tr>
            ))}
            <tr className="border-b border-slate-100 text-slate-500">
              <td className="py-2">Windows Explorer & Shell</td>
              <td className="py-2">{language === 'ar' ? 'نظام' : 'System'}</td>
              <td className="py-2 tabular-nums">1.8%</td>
              <td className="py-2 tabular-nums">142 MB</td>
              <td className="py-2 text-end tabular-nums">
                {hardware.batteryLevel}% {language === 'ar' ? 'طاقة' : 'Power'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const SystemInfoApp: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const hardware = useSimulatorStore((s) => s.hardware);
  const wifiConnected = useSimulatorStore((s) => s.desktop.wifiConnected);
  const toggleWifi = useSimulatorStore((s) => s.toggleWifi);
  const showToast = useSimulatorStore((s) => s.showToast);

  const [tab, setTab] = useState<'devmgmt' | 'diskmgmt' | 'about'>('devmgmt');
  const [selectedDevice, setSelectedDevice] = useState<string>('cpu');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [disabledDevices, setDisabledDevices] = useState<Record<string, boolean>>({});
  const [scanning, setScanning] = useState(false);
  const [mounts, setMounts] = useState(() => getDriveMountInfos());
  const [realCameras, setRealCameras] = useState<RealCameraInfo[]>([]);
  const netTelemetry = getRealNetworkTelemetry();

  useEffect(() => {
    const unsub = subscribeRealDrives(() => setMounts(getDriveMountInfos()));
    void enumerateRealCameras().then((cams) => setRealCameras(cams));
    return unsub;
  }, []);

  const mountedRealDiskItems = (['C', 'D', 'E', 'F'] as const)
    .filter((d) => mounts[d].mode !== 'none')
    .map((d) => ({
      id: `real_disk_${d}`,
      nameAr: `${mounts[d].titleAr} — ${mounts[d].folderName}`,
      nameEn: `${mounts[d].titleEn} — ${mounts[d].folderName}`,
      statusAr: `${mounts[d].itemCount} عنصر · ${formatBytes(mounts[d].totalBytes)}`,
      statusEn: `${mounts[d].itemCount} items · ${formatBytes(mounts[d].totalBytes)}`,
      ok: true,
      driver: mounts[d].writable ? 'FSA-RW-10.0' : 'Stream-RO-10.0',
      hwId: `HOST\\STORAGE_DRIVE_${d}`,
      provider: 'Host Device Storage',
    }));

  const deviceGroups: Array<{
    catAr: string;
    catEn: string;
    items: Array<{
      id: string;
      nameAr: string;
      nameEn: string;
      statusAr: string;
      statusEn: string;
      ok: boolean;
      driver: string;
      hwId: string;
      provider: string;
    }>;
  }> = [
    {
      catAr: 'المعالجات (Processors)',
      catEn: 'Processors',
      items: [
        {
          id: 'cpu',
          nameAr: 'Intel(R) Core(TM) i3-2370M CPU @ 2.40GHz',
          nameEn: 'Intel(R) Core(TM) i3-2370M CPU @ 2.40GHz',
          statusAr: 'يعمل بشكل صحيح',
          statusEn: 'Working properly',
          ok: !disabledDevices.cpu,
          driver: '10.0.22631.1',
          hwId: 'ACPI\\GenuineIntel_-_Intel64',
          provider: 'Microsoft / Intel',
        },
      ],
    },
    {
      catAr: 'محولات العرض (Display adapters)',
      catEn: 'Display adapters',
      items: [
        {
          id: 'gpu',
          nameAr: 'Intel(R) HD Graphics 3000 (WDDM HD)',
          nameEn: 'Intel(R) HD Graphics 3000 (WDDM HD)',
          statusAr: 'يعمل بشكل صحيح',
          statusEn: 'Working properly',
          ok: !disabledDevices.gpu,
          driver: '9.17.10.4459',
          hwId: 'PCI\\VEN_8086&DEV_0116',
          provider: 'Intel Corporation',
        },
      ],
    },
    {
      catAr: 'الكاميرات الحقيقية (Cameras)',
      catEn: 'Cameras',
      items:
        realCameras.length > 0
          ? realCameras.map((c, idx) => ({
              id: `cam_${idx}`,
              nameAr: c.label || `كاميرا الجهاز ${idx + 1}`,
              nameEn: c.label || `Host Camera ${idx + 1}`,
              statusAr: 'متاحة عبر WebRTC',
              statusEn: 'Available via WebRTC',
              ok: true,
              driver: 'WebRTC-UVC',
              hwId: `USB\\VID_CAM_${idx}`,
              provider: 'Host Camera',
            }))
          : [
              {
                id: 'cam_default',
                nameAr: 'كاميرا الويب / الهاتف (تُفعّل عند منح الإذن)',
                nameEn: 'Webcam / Device Camera (Grant Permission)',
                statusAr: 'جاهزة لطلب الإذن',
                statusEn: 'Ready for permission',
                ok: true,
                driver: 'WebRTC-UVC',
                hwId: 'USB\\VID_CAM_DEFAULT',
                provider: 'Host Camera',
              },
            ],
    },
    {
      catAr: 'محركات الأقراص (Disk drives)',
      catEn: 'Disk drives',
      items: [
        {
          id: 'disk_c',
          nameAr: 'HP Virtual NVMe SSD 16.0 GB (Training OS)',
          nameEn: 'HP Virtual NVMe SSD 16.0 GB (Training OS)',
          statusAr: 'نشط — 16.0 GB',
          statusEn: 'Active — 16.0 GB',
          ok: true,
          driver: '10.0.22631.3007',
          hwId: 'SCSI\\DISK&VEN_HP&PROD_NVME_16GB',
          provider: 'Microsoft',
        },
        ...mountedRealDiskItems,
        ...(hardware.usbConnected
          ? [
              {
                id: 'disk_usb',
                nameAr: 'SanDisk USB Flash Drive (Training USB)',
                nameEn: 'SanDisk USB Flash Drive (Training USB)',
                statusAr: 'متصل وجاهز',
                statusEn: 'Mounted & Ready',
                ok: true,
                driver: '10.0.22631.1',
                hwId: 'USBSTOR\\DISK&VEN_SANDISK',
                provider: 'Microsoft',
              },
            ]
          : []),
      ],
    },
    {
      catAr: 'لوحات المفاتيح وأجهزة التأشير',
      catEn: 'Keyboards & Pointing Devices',
      items: [
        {
          id: 'kbd',
          nameAr: 'Standard PS/2 Bilingual Keyboard (AR/EN)',
          nameEn: 'Standard PS/2 Bilingual Keyboard (AR/EN)',
          statusAr: `لغة الإدخال: ${hardware.keyboardLang === 'ar' ? 'العربية' : 'EN'}`,
          statusEn: `Input: ${hardware.keyboardLang === 'ar' ? 'Arabic' : 'English'}`,
          ok: !disabledDevices.kbd,
          driver: '10.0.22631.1',
          hwId: 'ACPI\\PNP0303',
          provider: 'Microsoft',
        },
        {
          id: 'touchpad',
          nameAr: 'Synaptics Oval TouchPad (PS/2)',
          nameEn: 'Synaptics Oval TouchPad (PS/2)',
          statusAr: 'مفعّل ويعمل بدقة',
          statusEn: 'Enabled & Active',
          ok: !disabledDevices.touchpad,
          driver: '19.5.10.75',
          hwId: 'ACPI\\SYN1E7E',
          provider: 'Synaptics Incorporated',
        },
      ],
    },
    {
      catAr: 'محولات الشبكة والبطارية و USB',
      catEn: 'Network, Batteries & USB',
      items: [
        {
          id: 'wifi',
          nameAr: `Host & Virtual Network (${netTelemetry.effectiveType.toUpperCase()})`,
          nameEn: `Host & Virtual Network (${netTelemetry.effectiveType.toUpperCase()})`,
          statusAr: wifiConnected
            ? netTelemetry.online
              ? 'متصل'
              : 'بدون إنترنت فعلي'
            : 'معطّل',
          statusEn: wifiConnected
            ? netTelemetry.online
              ? 'Connected'
              : 'Host Offline'
            : 'Disabled',
          ok: wifiConnected && netTelemetry.online,
          driver: '2024.0.10.135',
          hwId: 'PCI\\VEN_10EC&DEV_8176',
          provider: 'Realtek / Host NetInfo',
        },
        {
          id: 'batt',
          nameAr: 'Microsoft ACPI Control Method Battery',
          nameEn: 'Microsoft ACPI Control Method Battery',
          statusAr: `${hardware.batteryLevel}% — ${
            hardware.chargerConnected ? 'شاحن AC متصل' : 'على البطارية'
          }`,
          statusEn: `${hardware.batteryLevel}% — ${
            hardware.chargerConnected ? 'AC Plugged' : 'On Battery'
          }`,
          ok: true,
          driver: '10.0.22631.1',
          hwId: 'ACPI\\PNP0C0A',
          provider: 'Microsoft',
        },
        {
          id: 'usb_ctrl',
          nameAr: 'Intel(R) 7 Series USB Enhanced Controller',
          nameEn: 'Intel(R) 7 Series USB Enhanced Controller',
          statusAr: hardware.usbConnected ? 'جهاز USB متصل' : 'جاهز للاتصال',
          statusEn: hardware.usbConnected ? 'USB Mounted' : 'Ready',
          ok: true,
          driver: '10.0.22631.2506',
          hwId: 'PCI\\VEN_8086&DEV_1E26',
          provider: 'Intel Corporation',
        },
      ],
    },
  ];

  const allItems = deviceGroups.flatMap((g) => g.items);
  const activeItem = allItems.find((i) => i.id === selectedDevice) || allItems[0];

  const handleScanHardware = () => {
    setScanning(true);
    void enumerateRealCameras().then((cams) => setRealCameras(cams));
    window.setTimeout(() => {
      setScanning(false);
      showToast(
        language === 'ar'
          ? 'تم فحص جميع مكونات الجهاز وتحديث قائمة الأجهزة.'
          : 'Scanned for hardware changes — all drivers up to date.',
        'success',
      );
    }, 350);
  };

  return (
    <div className="h-full bg-slate-50 text-slate-900 text-xs flex flex-col">
      {/* Toolbar Tabs */}
      <div className="bg-white border-b border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('devmgmt')}
            className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 ${
              tab === 'devmgmt'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'إدارة الأجهزة' : 'Device Manager'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('diskmgmt')}
            className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 ${
              tab === 'diskmgmt'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span>{language === 'ar' ? 'إدارة الأقراص' : 'Disk Management'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('about')}
            className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 ${
              tab === 'about'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'مواصفات Windows 10 Pro' : 'System Specs'}</span>
          </button>
        </div>

        {tab === 'devmgmt' && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleScanHardware}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium"
            >
              {scanning
                ? language === 'ar'
                  ? 'جارٍ الفحص...'
                  : 'Scanning...'
                : language === 'ar'
                ? 'فحص تغييرات الأجهزة'
                : 'Scan Hardware'}
            </button>
            <button
              type="button"
              onClick={() =>
                showToast(
                  language === 'ar'
                    ? `التعريف (${activeItem.driver}) لـ ${activeItem.nameEn} محدّث بالكامل.`
                    : `Driver (${activeItem.driver}) for ${activeItem.nameEn} is up to date.`,
                  'info',
                )
              }
              className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 font-medium"
            >
              {language === 'ar' ? 'تحديث التعريف' : 'Update Driver'}
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
        {tab === 'devmgmt' ? (
          <>
            <div className="space-y-2">
              {deviceGroups.map((grp) => {
                const isCollapsed = Boolean(collapsedGroups[grp.catEn]);
                return (
                  <div
                    key={grp.catEn}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedGroups((prev) => ({
                          ...prev,
                          [grp.catEn]: !prev[grp.catEn],
                        }))
                      }
                      className="w-full px-3 py-1.5 bg-slate-100/80 border-b border-slate-200 font-semibold text-slate-700 flex items-center justify-between text-start hover:bg-slate-200/70"
                    >
                      <span>{language === 'ar' ? grp.catAr : grp.catEn}</span>
                      <span className="text-[11px] text-slate-500">
                        {isCollapsed ? '+' : '−'}
                      </span>
                    </button>
                    {!isCollapsed && (
                      <div className="divide-y divide-slate-100">
                        {grp.items.map((item) => {
                          const isDisabled = item.id === 'wifi' ? !wifiConnected : Boolean(disabledDevices[item.id]);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setSelectedDevice(item.id)}
                              className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-start transition-colors ${
                                selectedDevice === item.id
                                  ? 'bg-sky-50 border-s-2 border-sky-600'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 truncate">
                                  {language === 'ar' ? item.nameAr : item.nameEn}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {language === 'ar' ? 'التعريف:' : 'Driver:'} {item.driver} • {item.provider}
                                </div>
                              </div>
                              <span
                                className={`shrink-0 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                  !isDisabled && item.ok
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {isDisabled
                                  ? language === 'ar'
                                    ? 'معطّل'
                                    : 'Disabled'
                                  : language === 'ar'
                                  ? item.statusAr
                                  : item.statusEn}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {activeItem && (
              <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <div className="font-semibold text-slate-900 truncate">
                    {language === 'ar' ? 'خصائص:' : 'Properties:'} {activeItem.nameEn}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono truncate">
                    ID: {activeItem.hwId} | Ver: {activeItem.driver}
                  </div>
                </div>
                {activeItem.id === 'wifi' ? (
                  <button
                    type="button"
                    onClick={toggleWifi}
                    className="px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-medium"
                  >
                    {wifiConnected
                      ? language === 'ar'
                        ? 'تعطيل المحوّل'
                        : 'Disable Adapter'
                      : language === 'ar'
                      ? 'تمكين المحوّل'
                      : 'Enable Adapter'}
                  </button>
                ) : activeItem.id !== 'cpu' && activeItem.id !== 'disk_c' && activeItem.id !== 'batt' ? (
                  <button
                    type="button"
                    onClick={() =>
                      setDisabledDevices((prev) => ({
                        ...prev,
                        [activeItem.id]: !prev[activeItem.id],
                      }))
                    }
                    className="px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-medium"
                  >
                    {disabledDevices[activeItem.id]
                      ? language === 'ar'
                        ? 'تمكين الجهاز'
                        : 'Enable Device'
                      : language === 'ar'
                      ? 'تعطيل الجهاز'
                      : 'Disable Device'}
                  </button>
                ) : null}
              </div>
            )}
          </>
        ) : tab === 'diskmgmt' ? (
          <div className="space-y-3">
            <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
              <div className="font-semibold text-slate-800">
                {language === 'ar'
                  ? 'القرص 0 — الأساسي (16.0 GB NVMe متصل)'
                  : 'Disk 0 — Basic (16.0 GB NVMe Online)'}
              </div>
              <div className="grid grid-cols-12 gap-1.5 text-[11px]">
                <div className="col-span-2 p-2 rounded-lg bg-slate-100 border border-slate-300">
                  <div className="font-semibold">EFI</div>
                  <div className="text-slate-500">100 MB</div>
                </div>
                <div className="col-span-8 p-2 rounded-lg bg-sky-50 border border-sky-400">
                  <div className="font-semibold text-sky-900">
                    {language === 'ar'
                      ? 'نظام Windows 10 Pro (C:)'
                      : 'Windows 10 Pro (C:)'}
                  </div>
                  <div className="text-sky-700">15.4 GB NTFS • Healthy (Boot)</div>
                </div>
                <div className="col-span-2 p-2 rounded-lg bg-slate-100 border border-slate-300">
                  <div className="font-semibold">Recovery</div>
                  <div className="text-slate-500">500 MB</div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-3">
              <div className="font-semibold text-slate-800 mb-1.5">
                {language === 'ar'
                  ? 'القرص 1 — قابل للإزالة (USB E:)'
                  : 'Disk 1 — Removable (USB E:)'}
              </div>
              {hardware.usbConnected ? (
                <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-400 text-[11px]">
                  <span className="font-semibold text-emerald-900">
                    USB Flash Drive (E:)
                  </span>{' '}
                  — 16.0 GB FAT32 • Healthy (Active)
                </div>
              ) : (
                <div className="p-2 rounded-lg bg-slate-100 border border-slate-200 text-slate-500 text-[11px]">
                  {language === 'ar'
                    ? 'لا توجد وسائط USB موصلة حالياً (اسحب فلاش USB من اليسار لتوصيله).'
                    : 'No removable media inserted (drag USB plug on left side to connect).'}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="font-semibold text-sm flex items-center gap-2">
                <Monitor className="w-4 h-4 text-sky-600" />
                <span>
                  {language === 'ar'
                    ? 'مواصفات الجهاز — Windows 10 Pro'
                    : 'Device Specifications — Windows 10 Pro'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 text-slate-600">
                <div>{language === 'ar' ? 'اسم الجهاز:' : 'Device Name:'}</div>
                <div className="font-semibold text-slate-900">HP-Pavilion-g4</div>
                <div>{language === 'ar' ? 'المعالج:' : 'Processor:'}</div>
                <div className="font-semibold text-slate-900">Intel Core i3 @ 2.40GHz</div>
                <div>{language === 'ar' ? 'الذاكرة المثبتة (RAM):' : 'Installed RAM:'}</div>
                <div className="font-semibold text-slate-900">16.0 GB</div>
                <div>{language === 'ar' ? 'القرص المحلي (C:):' : 'Local Disk (C:):'}</div>
                <div className="font-semibold text-slate-900">16.0 GB NTFS Partition</div>
                <div>{language === 'ar' ? 'إصدار النظام:' : 'Edition:'}</div>
                <div className="font-semibold text-slate-900">Windows 10 Pro (22H2)</div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
              <span className="flex items-center gap-2 font-medium text-slate-700">
                <ShieldCheck className="w-4 h-4 text-sky-600" />
                <span>Windows Defender & Security</span>
              </span>
              <span className="text-emerald-700 font-semibold">
                {language === 'ar' ? 'مفعّل ومحدّث' : 'Active & Protected'}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export const FilePropertiesModal: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const nodeId = useSimulatorStore((s) => s.propertiesNodeId);
  const vfs = useSimulatorStore((s) => s.vfs);
  const openPropertiesModal = useSimulatorStore((s) => s.openPropertiesModal);

  if (!nodeId || !vfs[nodeId]) return null;
  const node = vfs[nodeId];
  const parentName = node.parentId ? vfs[node.parentId]?.name || 'C:\\' : 'C:\\';

  return (
    <div
      onClick={() => openPropertiesModal(null)}
      className="absolute inset-0 z-50 bg-black/35 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs bg-[#F3F3F3] border border-slate-300 rounded-xl shadow-2xl overflow-hidden text-xs text-slate-900"
      >
        <div className="bg-white px-3 py-2 border-b border-slate-200 flex items-center justify-between">
          <span className="font-semibold truncate">
            {language === 'ar' ? `خصائص: ${node.name}` : `Properties: ${node.name}`}
          </span>
          <button
            type="button"
            onClick={() => openPropertiesModal(null)}
            className="p-1 rounded hover:bg-red-500 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 space-y-2.5">
          <div className="font-semibold text-sm border-b border-slate-300 pb-2">
            {node.name}
          </div>
          <div className="grid grid-cols-2 gap-y-1.5 text-[11px]">
            <span className="text-slate-500">{language === 'ar' ? 'النوع:' : 'Type:'}</span>
            <span className="font-medium">{node.type.toUpperCase()}</span>
            <span className="text-slate-500">{language === 'ar' ? 'الموقع:' : 'Location:'}</span>
            <span className="font-medium truncate">C:\Users\PCMASTER\{parentName}</span>
            <span className="text-slate-500">{language === 'ar' ? 'الحجم:' : 'Size:'}</span>
            <span className="font-medium tabular-nums">{node.sizeLabel}</span>
            <span className="text-slate-500">{language === 'ar' ? 'تاريخ الإنشاء:' : 'Created:'}</span>
            <span className="font-medium tabular-nums">
              {new Date(node.createdAt).toLocaleDateString()}
            </span>
            <span className="text-slate-500">{language === 'ar' ? 'تاريخ التعديل:' : 'Modified:'}</span>
            <span className="font-medium tabular-nums">
              {new Date(node.updatedAt).toLocaleString()}
            </span>
          </div>
        </div>

        <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={() => openPropertiesModal(null)}
            className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium"
          >
            {language === 'ar' ? 'موافق' : 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
};
