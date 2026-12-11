import React, { useEffect, useState } from 'react';
import {
  BatteryCharging,
  Bluetooth,
  Camera,
  CheckCircle2,
  Contact,
  FolderOpen,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Info,
  Lock,
  MapPin,
  Mic,
  Monitor,
  Music,
  RefreshCw,
  ShieldCheck,
  Unlock,
  Video,
  Volume2,
  Wifi,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { AppPermissionKey } from '../types/simulation';
import { AudioEngine } from '../core/AudioEngine';
import { isNativeCapacitorAndroid } from '../core/CapacitorNativeBridge';
import { WALLPAPER_PRESETS } from '../core/Wallpapers';
import {
  getRealNetworkTelemetry,
  getRealStorageQuota,
  pickRealContacts,
  probeBrowserCapabilities,
  RealBluetoothResult,
  RealContactResult,
  scanBluetoothDevice,
} from '../core/RealHardwareBridge';
import {
  formatBytes,
  getDriveMountInfos,
  subscribeRealDrives,
} from '../core/RealStorageBridge';
import { ROOT_IDS } from '../core/FileSystemEngine';

interface SettingsAppProps {
  initialSection?:
    | 'display'
    | 'network'
    | 'power'
    | 'security'
    | 'devices'
    | 'permissions';
}

export const SettingsApp: React.FC<SettingsAppProps> = ({ initialSection }) => {
  const language = useSimulatorStore((s) => s.language);
  const hardware = useSimulatorStore((s) => s.hardware);
  const desktop = useSimulatorStore((s) => s.desktop);
  const sandboxUnlockedAll = useSimulatorStore(
    (s) => s.progress.sandboxUnlockedAll,
  );
  const setLanguage = useSimulatorStore((s) => s.setLanguage);
  const setVolume = useSimulatorStore((s) => s.setVolume);
  const setScreenBrightness = useSimulatorStore((s) => s.setScreenBrightness);
  const toggleWifi = useSimulatorStore((s) => s.toggleWifi);
  const setWallpaper = useSimulatorStore((s) => s.setWallpaper);
  const setScreenResolution = useSimulatorStore((s) => s.setScreenResolution);
  const setDisplayScale = useSimulatorStore((s) => s.setDisplayScale);
  const setAppPermission = useSimulatorStore((s) => s.setAppPermission);
  const grantAllAppPermissions = useSimulatorStore((s) => s.grantAllAppPermissions);
  const connectWifiNetwork = useSimulatorStore((s) => s.connectWifiNetwork);
  const runMaintenanceScan = useSimulatorStore((s) => s.runMaintenanceScan);
  const cleanTempFiles = useSimulatorStore((s) => s.cleanTempFiles);
  const toggleSandboxUnlockAll = useSimulatorStore(
    (s) => s.toggleSandboxUnlockAll,
  );
  const resetAllSimulation = useSimulatorStore((s) => s.resetAllSimulation);
  const openApp = useSimulatorStore((s) => s.openApp);
  const showToast = useSimulatorStore((s) => s.showToast);

  const [section, setSection] = useState<
    'display' | 'network' | 'power' | 'security' | 'devices' | 'permissions'
  >(initialSection || 'display');
  const [liveGeoStatus, setLiveGeoStatus] = useState<string | null>(null);
  const [wifiPickSsid, setWifiPickSsid] = useState<string | null>(null);
  const [wifiPwd, setWifiPwd] = useState('');
  const [wifiMsg, setWifiMsg] = useState<string | null>(null);

  const [mounts, setMounts] = useState(() => getDriveMountInfos());
  const [btDevices, setBtDevices] = useState<RealBluetoothResult[]>([]);
  const [btError, setBtError] = useState<string | null>(null);
  const [btScanning, setBtScanning] = useState(false);

  const [contactsList, setContactsList] = useState<RealContactResult[]>([]);
  const [contactsError, setContactsError] = useState<string | null>(null);

  const [netInfo, setNetInfo] = useState(() => getRealNetworkTelemetry());
  const [storageQuota, setStorageQuota] = useState<{
    usageBytes: number;
    quotaBytes: number;
  } | null>(null);

  const capabilities = probeBrowserCapabilities();

  useEffect(() => {
    const unsub = subscribeRealDrives(() => setMounts(getDriveMountInfos()));
    void getRealStorageQuota().then((q) => setStorageQuota(q));
    const onOnlineChange = () => setNetInfo(getRealNetworkTelemetry());
    window.addEventListener('online', onOnlineChange);
    window.addEventListener('offline', onOnlineChange);
    return () => {
      unsub();
      window.removeEventListener('online', onOnlineChange);
      window.removeEventListener('offline', onOnlineChange);
    };
  }, []);

  const handleBluetoothScan = async () => {
    setBtScanning(true);
    setBtError(null);
    const res = await scanBluetoothDevice();
    setBtScanning(false);
    if (res.ok && res.device) {
      setBtDevices((prev) => {
        const filtered = prev.filter((d) => d.id !== res.device!.id);
        return [res.device!, ...filtered];
      });
    } else if (res.error) {
      setBtError(res.error);
    }
  };

  const handlePickContacts = async () => {
    setContactsError(null);
    const res = await pickRealContacts();
    if (res.ok) {
      setContactsList(res.contacts);
    } else if (res.error) {
      setContactsError(res.error);
    }
  };

  const handleRequestLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLiveGeoStatus(
        language === 'ar'
          ? 'خدمة الموقع غير متوفرة في هذا المتصفح.'
          : 'Geolocation unavailable in this browser.',
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setAppPermission('location', true);
        setLiveGeoStatus(
          language === 'ar'
            ? `تم التحقق (${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)})`
            : `Verified (${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)})`,
        );
      },
      (err) => {
        setLiveGeoStatus(err.message);
      },
      { timeout: 6000 },
    );
  };

  const navItems = [
    { id: 'display', ar: 'التخصيص والعرض', en: 'Personalize & Display', icon: Monitor },
    { id: 'permissions', ar: 'صلاحيات التطبيق والأذونات', en: 'App Permissions', icon: Lock },
    { id: 'devices', ar: 'الأجهزة والاتصال', en: 'Real Devices', icon: Bluetooth },
    { id: 'network', ar: 'الشبكة والواي فاي', en: 'Network & Wi-Fi', icon: Wifi },
    { id: 'power', ar: 'الطاقة والصوت', en: 'Power & Audio', icon: BatteryCharging },
    { id: 'security', ar: 'الصيانة والأمان', en: 'Security & Care', icon: ShieldCheck },
  ] as const;

  const appPerms = desktop.appPermissions || {
    storage: true,
    photos: true,
    audio: true,
    video: true,
    location: true,
    wifi: true,
    contacts: true,
    camera: true,
    bluetooth: true,
    microphone: true,
  };

  const permissionItems: Array<{
    key: AppPermissionKey;
    ar: string;
    en: string;
    descAr: string;
    descEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: 'storage',
      ar: 'التخزين والملفات (C / D / E / F)',
      en: 'Storage & Files (C/D/E/F)',
      descAr: 'الوصول إلى الذاكرة الداخلية ومجلدات الهاتف والأقراص',
      descEn: 'Read and manage internal storage, device folders, and drives',
      icon: FolderOpen,
    },
    {
      key: 'photos',
      ar: 'الصور والمعرض',
      en: 'Photos & Gallery',
      descAr: 'عرض الصور من الذاكرة وفتحها في مشغل الوسائط واستوديو الصور',
      descEn: 'Browse device photos inside Media Player and Photo Studio',
      icon: ImageIcon,
    },
    {
      key: 'audio',
      ar: 'الموسيقى والصوتيات',
      en: 'Music & Audio',
      descAr: 'تشغيل ملفات MP3 والصوتيات وموسيقى بدء تشغيل الويندوز',
      descEn: 'Play MP3/audio tracks and Windows startup chimes',
      icon: Music,
    },
    {
      key: 'video',
      ar: 'الفيديوهات',
      en: 'Videos',
      descAr: 'تشغيل فيديوهات MP4/MKV بدقة عالية HD وشاشة كاملة',
      descEn: 'Play HD MP4/MKV videos in fullscreen cinema mode',
      icon: Video,
    },
    {
      key: 'location',
      ar: 'الموقع الجغرافي',
      en: 'Location Access',
      descAr: 'قراءة الإحداثيات عند الطلب لتطبيقات الخرائط والطقس',
      descEn: 'Allow geolocation access when requested by apps',
      icon: MapPin,
    },
    {
      key: 'wifi',
      ar: 'الشبكات والواي فاي',
      en: 'Networks & Wi-Fi',
      descAr: 'فحص حالة الاتصال وإدارة الشبكات القريبة',
      descEn: 'Read real network telemetry and manage Wi-Fi profiles',
      icon: Wifi,
    },
    {
      key: 'contacts',
      ar: 'جهات الاتصال',
      en: 'Contacts',
      descAr: 'قراءة جهات الاتصال عبر واجهة النظام الآمنة',
      descEn: 'Pick device contacts using system Contacts Picker',
      icon: Contact,
    },
    {
      key: 'camera',
      ar: 'الكاميرا',
      en: 'Camera',
      descAr: 'تشغيل الكاميرا الأمامية والخلفية والتقاط الصور',
      descEn: 'Use front/rear camera inside the Camera app',
      icon: Camera,
    },
    {
      key: 'bluetooth',
      ar: 'البلوتوث',
      en: 'Bluetooth',
      descAr: 'البحث عن الأجهزة القريبة والاقتران اللاسلكي',
      descEn: 'Scan nearby wireless Bluetooth devices',
      icon: Bluetooth,
    },
    {
      key: 'microphone',
      ar: 'الميكروفون',
      en: 'Microphone',
      descAr: 'دعم التسجيل الصوتي والأوامر الصوتية',
      descEn: 'Audio input for recording and media tools',
      icon: Mic,
    },
  ];

  return (
    <div className="h-full flex bg-slate-50 text-slate-900 text-xs">
      {/* Sidebar */}
      <div className="w-44 border-e border-slate-200 bg-white p-2.5 space-y-1 shrink-0">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`w-full px-3 py-2 rounded-lg flex items-center gap-2 text-start font-medium ${
                active
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{language === 'ar' ? item.ar : item.en}</span>
            </button>
          );
        })}
      </div>

      {/* Panel */}
      <div className="flex-1 p-5 overflow-y-auto os-scroll space-y-4">
        {section === 'display' && (
          <>
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="font-semibold text-sm flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-600" />
                <span>{language === 'ar' ? 'لغة الواجهة' : 'Interface Language'}</span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLanguage('ar')}
                  className={`px-4 py-2 rounded-lg border font-medium ${
                    language === 'ar'
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  العربية (RTL)
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-4 py-2 rounded-lg border font-medium ${
                    language === 'en'
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  English (LTR)
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="font-semibold text-sm">
                {language === 'ar' ? 'خلفية سطح المكتب وشاشة القفل' : 'Desktop & Lock Screen Wallpaper'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {WALLPAPER_PRESETS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => setWallpaper(wp.id)}
                    className={`p-2 rounded-xl border text-center font-medium transition-all overflow-hidden ${
                      desktop.wallpaperId === wp.id
                        ? 'border-sky-600 bg-sky-50 text-sky-900 ring-1 ring-sky-500'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {'previewSrc' in wp && wp.previewSrc ? (
                      <img
                        src={wp.previewSrc}
                        alt={wp.en}
                        className="w-full h-14 object-cover rounded-lg mb-1.5 border border-slate-200"
                      />
                    ) : (
                      <div
                        className="w-full h-14 rounded-lg mb-1.5 border border-slate-200"
                        style={{
                          background:
                            'previewGradient' in wp ? wp.previewGradient : '#0F172A',
                        }}
                      />
                    )}
                    <div className="text-[11px] truncate">
                      {language === 'ar' ? wp.ar : wp.en}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="font-semibold text-sm">
                {language === 'ar'
                  ? 'دقة الشاشة وحجم التطبيقات والخطوط'
                  : 'Display Resolution & App Scaling'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-500">
                    {language === 'ar' ? 'جودة ودقة العرض' : 'Resolution & Quality'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['1920x1080', '1600x900', '1366x768'] as const).map((res) => (
                      <button
                        key={res}
                        type="button"
                        onClick={() => setScreenResolution(res)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono-tabular ${
                          (desktop.screenResolution || '1920x1080') === res
                            ? 'bg-sky-600 border-sky-600 text-white font-semibold'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {res}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-500">
                    {language === 'ar' ? 'حجم التطبيقات والنصوص' : 'App & Text Scale'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {([90, 100, 115] as const).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setDisplayScale(sc)}
                        className={`px-3 py-1.5 rounded-lg border text-[11px] font-mono-tabular ${
                          (desktop.displayScale || 100) === sc
                            ? 'bg-sky-600 border-sky-600 text-white font-semibold'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {sc}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="font-semibold text-sm">
                {language === 'ar' ? 'سطوع الشاشة' : 'Screen Brightness'}
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={35}
                  max={100}
                  value={hardware.screenBrightness ?? 100}
                  onChange={(e) => setScreenBrightness(Number(e.target.value))}
                  className="flex-1 accent-sky-600"
                />
                <span className="w-10 text-end font-mono-tabular">
                  {hardware.screenBrightness ?? 100}%
                </span>
              </div>
            </div>
          </>
        )}

        {section === 'permissions' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm text-slate-900">
                  {language === 'ar'
                    ? 'معلومات التطبيق والأذونات (Android APK & Web)'
                    : 'App Info & Permissions (Android APK & Web)'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums" dir="ltr">
                  Package: com.pcmaster.app ·{' '}
                  {isNativeCapacitorAndroid() ? 'Native Android Runtime' : 'Web / PWA Runtime'}
                </div>
              </div>
              <button
                type="button"
                onClick={grantAllAppPermissions}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {language === 'ar' ? 'تفعيل جميع الأذونات' : 'Grant All Permissions'}
                </span>
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {permissionItems.map((perm) => {
                const Icon = perm.icon;
                const enabled = appPerms[perm.key] ?? true;
                return (
                  <div
                    key={perm.key}
                    className="p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          enabled
                            ? 'bg-sky-50 text-sky-600 border border-sky-200'
                            : 'bg-slate-100 text-slate-400 border border-slate-200'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">
                          {language === 'ar' ? perm.ar : perm.en}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {language === 'ar' ? perm.descAr : perm.descEn}
                        </div>
                        {perm.key === 'location' && liveGeoStatus && (
                          <div className="text-[10px] text-sky-700 mt-0.5 font-mono-tabular">
                            {liveGeoStatus}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {perm.key === 'location' && (
                        <button
                          type="button"
                          onClick={handleRequestLocation}
                          className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-[11px] font-medium"
                        >
                          {language === 'ar' ? 'فحص الموقع' : 'Verify GPS'}
                        </button>
                      )}
                      {perm.key === 'camera' && (
                        <button
                          type="button"
                          onClick={() => openApp('camera')}
                          className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-[11px] font-medium"
                        >
                          {language === 'ar' ? 'اختبار' : 'Test'}
                        </button>
                      )}
                      {perm.key === 'storage' && (
                        <button
                          type="button"
                          onClick={() => openApp('explorer', { folderId: ROOT_IDS.THIS_PC })}
                          className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-[11px] font-medium"
                        >
                          {language === 'ar' ? 'الأقراص' : 'Drives'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setAppPermission(perm.key, !enabled);
                          showToast(
                            language === 'ar'
                              ? `${!enabled ? 'تم تفعيل' : 'تم إيقاف'} إذن ${perm.ar}`
                              : `${perm.en} ${!enabled ? 'allowed' : 'revoked'}`,
                            'info',
                          );
                        }}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                          enabled
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {enabled
                          ? language === 'ar'
                            ? 'مسموح'
                            : 'Allowed'
                          : language === 'ar'
                          ? 'موقوف'
                          : 'Blocked'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {section === 'devices' && (
          <div className="space-y-4">
            {/* Real Camera & Storage Quick Links */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="font-semibold text-sm text-slate-900">
                {language === 'ar'
                  ? 'الأجهزة والأذونات الحقيقية لجهازك'
                  : 'Real Hardware & Storage Integration'}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openApp('camera')}
                  className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium flex items-center gap-1.5"
                >
                  <Camera className="w-4 h-4" />
                  <span>
                    {language === 'ar' ? 'فتح الكاميرا الحقيقية' : 'Open Real Camera'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openApp('explorer', { folderId: ROOT_IDS.THIS_PC })}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-100 font-medium flex items-center gap-1.5"
                >
                  <HardDrive className="w-4 h-4 text-sky-600" />
                  <span>
                    {language === 'ar'
                      ? 'إدارة أقراص C / D / E / F'
                      : 'Manage C / D / E / F Drives'}
                  </span>
                </button>
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {language === 'ar'
                  ? `الأقراص المرتبطة: ${
                      (['C', 'D', 'E', 'F'] as const).filter((d) => mounts[d].mode !== 'none').length
                    } من 4`
                  : `Mounted Drives: ${
                      (['C', 'D', 'E', 'F'] as const).filter((d) => mounts[d].mode !== 'none').length
                    } / 4`}
                {storageQuota
                  ? ` · ${
                      language === 'ar' ? 'سعة المتصفح:' : 'Browser Quota:'
                    } ${formatBytes(storageQuota.usageBytes)} / ${formatBytes(storageQuota.quotaBytes)}`
                  : ''}
              </div>
            </div>

            {/* Real Web Bluetooth */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-sm flex items-center gap-2">
                  <Bluetooth className="w-4 h-4 text-sky-600" />
                  <span>
                    {language === 'ar' ? 'البلوتوث الحقيقي (Web Bluetooth)' : 'Real Web Bluetooth'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={btScanning}
                  onClick={() => void handleBluetoothScan()}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-medium"
                >
                  {btScanning
                    ? language === 'ar'
                      ? 'جارٍ البحث...'
                      : 'Scanning...'
                    : language === 'ar'
                    ? 'بحث عن أجهزة بلوتوث'
                    : 'Scan Bluetooth Devices'}
                </button>
              </div>
              {btError && <div className="text-amber-700 text-[11px]">{btError}</div>}
              {btDevices.length > 0 && (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {btDevices.map((d) => (
                    <div
                      key={d.id}
                      className="px-3 py-2 flex items-center justify-between text-[11px]"
                    >
                      <span className="font-semibold text-slate-900">{d.name}</span>
                      <span className="text-slate-500 tabular-nums">
                        {d.gattConnected ? 'GATT Connected' : 'Paired'}
                        {d.batteryPercent !== null ? ` · ${d.batteryPercent}%` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Real Contact Picker */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-sm flex items-center gap-2">
                  <Contact className="w-4 h-4 text-emerald-600" />
                  <span>
                    {language === 'ar' ? 'جهات اتصال الهاتف' : 'Device Contacts'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handlePickContacts()}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 font-medium"
                >
                  {language === 'ar' ? 'اختيار جهات اتصال' : 'Pick Contacts'}
                </button>
              </div>
              {contactsError && (
                <div className="text-amber-700 text-[11px]">{contactsError}</div>
              )}
              {contactsList.length > 0 && (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-40 overflow-y-auto os-scroll">
                  {contactsList.map((c, idx) => (
                    <div key={idx} className="px-3 py-1.5 flex items-center justify-between">
                      <span className="font-medium">{c.name}</span>
                      <span className="text-slate-500 tabular-nums" dir="ltr">
                        {c.tel[0] || c.email[0] || ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live Browser Capability Diagnostics Matrix */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="font-semibold text-sm flex items-center gap-2">
                <Info className="w-4 h-4 text-slate-600" />
                <span>
                  {language === 'ar'
                    ? 'حالة الصلاحيات الفعلية وقيود نظام التشغيل'
                    : 'Live Hardware Capability & OS Sandbox Report'}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {capabilities.map((cap) => (
                  <div
                    key={cap.id}
                    className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                  >
                    <span className="font-medium text-slate-800">
                      {language === 'ar' ? cap.titleAr : cap.titleEn}
                    </span>
                    <span
                      className={`text-[11px] ${
                        cap.level === 'os_blocked'
                          ? 'text-amber-700'
                          : 'text-emerald-700 font-medium'
                      }`}
                    >
                      {language === 'ar' ? cap.statusAr : cap.statusEn}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {section === 'network' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm">
                    {language === 'ar'
                      ? 'شبكة المحاكي الافتراضية (Wi-Fi)'
                      : 'Simulator Virtual Wi-Fi'}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {desktop.wifiConnected
                      ? language === 'ar'
                        ? `متصل بشبكة ${desktop.wifiNetworkName || 'PC-MASTER-Lab'}`
                        : `Connected to ${desktop.wifiNetworkName || 'PC-MASTER-Lab'}`
                      : language === 'ar'
                      ? 'غير متصل'
                      : 'Disconnected'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={toggleWifi}
                  className={`px-4 py-2 rounded-lg font-medium ${
                    desktop.wifiConnected
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-white'
                  }`}
                >
                  {desktop.wifiConnected
                    ? language === 'ar'
                      ? 'متصل — إيقاف'
                      : 'Connected — Turn Off'
                    : language === 'ar'
                    ? 'تشغيل Wi-Fi'
                    : 'Turn On Wi-Fi'}
                </button>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="font-medium text-slate-700">
                  {language === 'ar' ? 'الشبكات القريبة المتوفرة' : 'Available Nearby Networks'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(desktop.wifiNetworks || []).map((net) => {
                    const active =
                      desktop.wifiConnected && desktop.wifiNetworkName === net.ssid;
                    const expanded = wifiPickSsid === net.ssid;
                    return (
                      <div
                        key={net.ssid}
                        className={`p-2.5 rounded-lg border ${
                          active
                            ? 'border-sky-500 bg-sky-50/70'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setWifiMsg(null);
                            if (!net.secured) {
                              connectWifiNetwork(net.ssid, '');
                              setWifiPickSsid(null);
                              return;
                            }
                            setWifiPwd(net.savedPassword || '');
                            setWifiPickSsid(expanded ? null : net.ssid);
                          }}
                          className="w-full flex items-center justify-between text-start"
                        >
                          <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                            <Wifi className="w-3.5 h-3.5 text-sky-600" />
                            <span>{net.ssid}</span>
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {active
                              ? language === 'ar'
                                ? 'متصل'
                                : 'Connected'
                              : `${net.signal}%`}
                          </span>
                        </button>
                        {expanded && (
                          <div className="mt-2 space-y-1.5">
                            <input
                              type="password"
                              value={wifiPwd}
                              onChange={(e) => setWifiPwd(e.target.value)}
                              placeholder={
                                language === 'ar'
                                  ? 'أدخل كلمة المرور...'
                                  : 'Enter password...'
                              }
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                            />
                            {wifiMsg && (
                              <div className="text-[11px] text-red-600">{wifiMsg}</div>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const res = connectWifiNetwork(net.ssid, wifiPwd);
                                if (res.ok) {
                                  setWifiPickSsid(null);
                                  setWifiPwd('');
                                  setWifiMsg(null);
                                } else {
                                  setWifiMsg(res.error || null);
                                }
                              }}
                              className="w-full py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold"
                            >
                              {language === 'ar' ? 'تسجيل الدخول والاتصال' : 'Connect'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="font-semibold text-sm">
                {language === 'ar'
                  ? 'قراءة الشبكة الحقيقية لجهازك (Telemetry)'
                  : 'Real Host Network Telemetry'}
              </div>
              <div className="grid grid-cols-2 gap-2 text-slate-600 tabular-nums">
                <span>{language === 'ar' ? 'الحالة الحقيقية:' : 'Host Status:'}</span>
                <span className="font-semibold text-slate-900">
                  {netInfo.online
                    ? language === 'ar'
                      ? 'متصل بالإنترنت'
                      : 'Online'
                    : language === 'ar'
                    ? 'غير متصل'
                    : 'Offline'}
                </span>
                <span>{language === 'ar' ? 'النوع / الجيل:' : 'Effective Type:'}</span>
                <span className="font-semibold text-slate-900">
                  {netInfo.effectiveType.toUpperCase()} ({netInfo.connectionType})
                </span>
                {netInfo.downlinkMbps !== null && (
                  <>
                    <span>{language === 'ar' ? 'السرعة التقديرية:' : 'Downlink:'}</span>
                    <span className="font-semibold text-slate-900">
                      {netInfo.downlinkMbps} Mbps
                    </span>
                  </>
                )}
                {netInfo.rttMs !== null && (
                  <>
                    <span>{language === 'ar' ? 'زمن الاستجابة (RTT):' : 'RTT:'}</span>
                    <span className="font-semibold text-slate-900">
                      {netInfo.rttMs} ms
                    </span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-amber-700 pt-1">
                {language === 'ar'
                  ? 'ملاحظة: لا يسمح المتصفح بتشغيل/إطفاء Wi-Fi أو نقطة الاتصال (Hotspot) الخاصة بالهاتف؛ التحكم هنا ينطبق على متصفح المحاكي مع قراءة سرعة شبكتك الحقيقية.'
                  : 'Note: Browser security blocks toggling host OS Wi-Fi or Mobile Hotspot hardware; live host connection telemetry is displayed above.'}
              </p>
            </div>
          </div>
        )}

        {section === 'power' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="font-semibold text-sm">
                {language === 'ar' ? 'حالة البطارية والشحن' : 'Battery & Power'}
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>{language === 'ar' ? 'مستوى الشحن الحالي' : 'Current Charge'}</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {hardware.batteryLevel}%
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full ${
                    hardware.chargerConnected ? 'bg-emerald-500' : 'bg-sky-600'
                  }`}
                  style={{ width: `${hardware.batteryLevel}%` }}
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="font-semibold text-sm flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-sky-600" />
                  <span>{language === 'ar' ? 'مستوى الصوت وموسيقى الويندوز' : 'System Volume & Startup Sound'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => AudioEngine.playStartupMusic()}
                  className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold"
                >
                  {language === 'ar' ? 'تشغيل موسيقى الويندوز' : 'Play Startup Chime'}
                </button>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={hardware.volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="flex-1 accent-sky-600"
                />
                <span className="w-10 text-end font-mono-tabular">
                  {hardware.volume}%
                </span>
              </div>
            </div>
          </div>
        )}

        {section === 'security' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="font-semibold text-sm">
                {language === 'ar'
                  ? 'الصيانة والأمان الدوري'
                  : 'System Security & Maintenance'}
              </div>
              <p className="text-slate-600">
                {language === 'ar'
                  ? 'افحص النظام للتحقق من سلامة الملفات ونظف الملفات المؤقتة لتحسين الأداء.'
                  : 'Run a system health scan and clean temporary storage.'}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={runMaintenanceScan}
                  className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{language === 'ar' ? 'بدء الفحص الأمني' : 'Run Security Scan'}</span>
                </button>
                <button
                  type="button"
                  onClick={cleanTempFiles}
                  className="px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-100 font-medium"
                >
                  {language === 'ar' ? 'تنظيف الملفات المؤقتة' : 'Clean Temp Files'}
                </button>
              </div>
              {desktop.lastMaintenanceScanAt && (
                <div className="text-emerald-700 font-medium">
                  {language === 'ar'
                    ? 'آخر فحص ناجح: النظام سليم تماماً.'
                    : 'Last scan: System healthy.'}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="font-semibold text-sm">
                {language === 'ar' ? 'خيارات التدريب المتقدمة' : 'Training Controls'}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={toggleSandboxUnlockAll}
                  className={`px-3.5 py-2 rounded-lg border font-medium flex items-center gap-1.5 ${
                    sandboxUnlockedAll
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>
                    {sandboxUnlockedAll
                      ? language === 'ar'
                        ? 'جميع المستويات مفتوحة (وضع حر)'
                        : 'All Levels Unlocked (Free Mode)'
                      : language === 'ar'
                      ? 'فتح جميع المستويات للتجربة الحرة'
                      : 'Unlock All Levels'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => resetAllSimulation()}
                  className="px-3.5 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 font-medium flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{language === 'ar' ? 'إعادة ضبط المحاكي' : 'Reset Simulator'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
