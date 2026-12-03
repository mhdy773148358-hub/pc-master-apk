export interface CapabilityReportItem {
  id:
    | 'camera'
    | 'storage_fsa'
    | 'storage_stream'
    | 'bluetooth'
    | 'contacts'
    | 'network_info'
    | 'wifi_os_toggle'
    | 'hotspot'
    | 'android_apps';
  supported: boolean;
  level: 'real_rw' | 'real_stream' | 'os_blocked';
  titleAr: string;
  titleEn: string;
  statusAr: string;
  statusEn: string;
}

export interface RealBluetoothResult {
  id: string;
  name: string;
  gattConnected: boolean;
  batteryPercent: number | null;
}

export interface RealContactResult {
  name: string;
  tel: string[];
  email: string[];
}

export interface RealNetworkTelemetry {
  online: boolean;
  effectiveType: string;
  downlinkMbps: number | null;
  rttMs: number | null;
  saveData: boolean;
  connectionType: string;
}

export interface RealCameraInfo {
  deviceId: string;
  label: string;
}

export function probeBrowserCapabilities(): CapabilityReportItem[] {
  const hasWindow = typeof window !== 'undefined';
  const hasNav = typeof navigator !== 'undefined';
  const isSecure = hasWindow ? window.isSecureContext : false;
  const inIframe = hasWindow
    ? (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })()
    : false;

  const hasCamera =
    hasNav &&
    typeof navigator.mediaDevices !== 'undefined' &&
    typeof navigator.mediaDevices.getUserMedia === 'function';

  const hasFsa =
    hasWindow &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker ===
      'function';

  const hasBluetooth =
    hasNav &&
    typeof (navigator as unknown as { bluetooth?: { requestDevice?: unknown } }).bluetooth
      ?.requestDevice === 'function';

  const hasContacts =
    hasNav &&
    typeof (navigator as unknown as { contacts?: { select?: unknown } }).contacts?.select ===
      'function' &&
    !inIframe;

  const hasConn =
    hasNav &&
    typeof (navigator as unknown as { connection?: unknown }).connection !== 'undefined';

  return [
    {
      id: 'camera',
      supported: hasCamera && isSecure,
      level: hasCamera && isSecure ? 'real_rw' : 'os_blocked',
      titleAr: 'الكاميرا الأمامية والخلفية والميكروفون',
      titleEn: 'Front & Rear Camera + Mic',
      statusAr:
        hasCamera && isSecure
          ? 'متاح حقيقياً عبر WebRTC (getUserMedia)'
          : 'غير متاح أو يتطلب سياق HTTPS آمن',
      statusEn:
        hasCamera && isSecure
          ? 'Real access available via getUserMedia'
          : 'Unavailable or requires HTTPS secure context',
    },
    {
      id: 'storage_fsa',
      supported: hasFsa && !inIframe,
      level: hasFsa && !inIframe ? 'real_rw' : 'real_stream',
      titleAr: 'التحكم المباشر بالمجلدات (نسخ/لصق/حذف/نقل)',
      titleEn: 'Direct Read/Write Folder Access (C/D/E/F)',
      statusAr: hasFsa
        ? inIframe
          ? 'قد يُحظر showDirectoryPicker داخل الإطار المدمج — البديل البثي مفعل تلقائياً'
          : 'متاح للقراءة والكتابة الحقيقية على القرص'
        : 'غير مدعوم بهذا المتصفح — يُستخدم استيراد المجلدات البثي',
      statusEn: hasFsa
        ? inIframe
          ? 'Directory picker may be blocked inside embedded iframe — streaming fallback ready'
          : 'Full read/write disk access available'
        : 'Unsupported in this browser — streaming folder fallback active',
    },
    {
      id: 'storage_stream',
      supported: true,
      level: 'real_stream',
      titleAr: 'تشغيل فيديوهات وصوتيات بحجم جيجابايت+',
      titleEn: 'Multi-GB Video & Audio Zero-Copy Streaming',
      statusAr: 'متاح حقيقياً عبر ObjectURL Streaming دون تحميل كامل الملف في الرام',
      statusEn: 'Real zero-copy streaming via URL.createObjectURL',
    },
    {
      id: 'bluetooth',
      supported: hasBluetooth && isSecure,
      level: hasBluetooth && isSecure ? 'real_rw' : 'os_blocked',
      titleAr: 'البلوتوث الحقيقي (Web Bluetooth)',
      titleEn: 'Real Bluetooth Scan (Web Bluetooth)',
      statusAr:
        hasBluetooth && isSecure
          ? 'متاح لفحص الأجهزة القريبة والربط عبر GATT'
          : 'غير مدعوم في هذا المتصفح (يتطلب Chrome/Edge على HTTPS)',
      statusEn:
        hasBluetooth && isSecure
          ? 'Available for nearby BLE scan & GATT pairing'
          : 'Not supported in this browser (requires Chrome/Edge over HTTPS)',
    },
    {
      id: 'contacts',
      supported: hasContacts,
      level: hasContacts ? 'real_rw' : 'os_blocked',
      titleAr: 'جهات اتصال الهاتف (Contact Picker API)',
      titleEn: 'Device Contacts (Contact Picker API)',
      statusAr: hasContacts
        ? 'متاح للاستيراد الفوري لجهات الاتصال بموافقتك'
        : inIframe
        ? 'يتطلب فتح التطبيق في نافذة متصفح أندرويد مستقلة (يمنعه الإطار المدمج أمنياً)'
        : 'متاح فقط في Chrome Android بإطار علوي آمن',
      statusEn: hasContacts
        ? 'Available on Android Chrome with explicit user consent'
        : inIframe
        ? 'Blocked inside embedded iframe — requires standalone Android Chrome tab'
        : 'Supported only in top-level Android Chrome HTTPS',
    },
    {
      id: 'network_info',
      supported: hasConn,
      level: hasConn ? 'real_stream' : 'real_stream',
      titleAr: 'قراءة حالة الاتصال والسرعة الفعلية',
      titleEn: 'Live Network & Bandwidth Telemetry',
      statusAr: hasConn
        ? 'متاح لقراءة نوع الشبكة والسرعة وزمن الاستجابة الفعلي'
        : 'قراءة الاتصال الأساسي (متصل/غير متصل) متاحة',
      statusEn: hasConn
        ? 'Live connection type, downlink & RTT available'
        : 'Basic online/offline telemetry available',
    },
    {
      id: 'wifi_os_toggle',
      supported: false,
      level: 'os_blocked',
      titleAr: 'تشغيل/إطفاء Wi-Fi الهاردوير للنظام',
      titleEn: 'OS Hardware Wi-Fi Toggle',
      statusAr: 'مقيد من نظام أندرويد والمتصفح — لا يُسمح لتطبيقات الويب بتعطيل واي فاي الهاتف',
      statusEn: 'Blocked by OS & browser security sandbox — web apps cannot toggle host Wi-Fi',
    },
    {
      id: 'hotspot',
      supported: false,
      level: 'os_blocked',
      titleAr: 'تفعيل نقطة الاتصال المحمولة (Hotspot)',
      titleEn: 'Mobile Hotspot Hardware Control',
      statusAr: 'مقيد من نظام أندرويد والمتصفح — يتطلب تطبيق أندرويد أصلي بصلاحيات النظام',
      statusEn: 'Blocked by OS/Browser security — requires native Android system privileges',
    },
    {
      id: 'android_apps',
      supported: false,
      level: 'os_blocked',
      titleAr: 'استنساخ تطبيقات أندرويد الداخلية (GBox APK)',
      titleEn: 'Native Android App Cloning (GBox APK)',
      statusAr: 'تطبيقات الويب لا تستطيع قراءة أو تشغيل حزم APK المثبتة — البديل المتاح: اختصارات الويب وملفات الجهاز الحقيقية',
      statusEn: 'Web sandbox cannot read/launch native APKs — use real Web App & local file shortcuts instead',
    },
  ];
}

export async function enumerateRealCameras(): Promise<RealCameraInfo[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  try {
    const list = await navigator.mediaDevices.enumerateDevices();
    return list
      .filter((d) => d.kind === 'videoinput')
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label || `Camera ${idx + 1}`,
      }));
  } catch {
    return [];
  }
}

export async function scanBluetoothDevice(): Promise<{
  ok: boolean;
  device?: RealBluetoothResult;
  error?: string;
}> {
  const bt = (
    navigator as unknown as {
      bluetooth?: {
        requestDevice: (opts: {
          acceptAllDevices?: boolean;
          optionalServices?: string[];
        }) => Promise<{
          id: string;
          name?: string;
          gatt?: {
            connect: () => Promise<{
              getPrimaryService: (svc: string) => Promise<{
                getCharacteristic: (chr: string) => Promise<{
                  readValue: () => Promise<DataView>;
                }>;
              }>;
            }>;
          };
        }>;
      };
    }
  ).bluetooth;

  if (!bt?.requestDevice) {
    return { ok: false, error: 'Web Bluetooth API unavailable in this browser.' };
  }

  try {
    const dev = await bt.requestDevice({
      acceptAllDevices: true,
      optionalServices: ['battery_service', 'device_information'],
    });
    let gattConnected = false;
    let batteryPercent: number | null = null;
    if (dev.gatt) {
      try {
        const server = await dev.gatt.connect();
        gattConnected = true;
        try {
          const svc = await server.getPrimaryService('battery_service');
          const chr = await svc.getCharacteristic('battery_level');
          const val = await chr.readValue();
          batteryPercent = val.getUint8(0);
        } catch {
          // Device does not expose battery_service
        }
      } catch {
        // GATT connection skipped/rejected by peripheral
      }
    }
    return {
      ok: true,
      device: {
        id: dev.id,
        name: dev.name || 'Unnamed Bluetooth Device',
        gattConnected,
        batteryPercent,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: msg };
  }
}

export async function pickRealContacts(): Promise<{
  ok: boolean;
  contacts: RealContactResult[];
  error?: string;
}> {
  const contactsApi = (
    navigator as unknown as {
      contacts?: {
        select: (
          props: string[],
          opts?: { multiple?: boolean },
        ) => Promise<Array<{ name?: string[]; tel?: string[]; email?: string[] }>>;
      };
    }
  ).contacts;

  if (!contactsApi?.select) {
    return {
      ok: false,
      contacts: [],
      error: 'Contact Picker API requires top-level Android Chrome HTTPS.',
    };
  }

  try {
    const rows = await contactsApi.select(['name', 'tel', 'email'], {
      multiple: true,
    });
    return {
      ok: true,
      contacts: rows.map((r) => ({
        name: r.name?.[0] || 'Contact',
        tel: r.tel || [],
        email: r.email || [],
      })),
    };
  } catch (err) {
    return {
      ok: false,
      contacts: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function getRealNetworkTelemetry(): RealNetworkTelemetry {
  if (typeof navigator === 'undefined') {
    return {
      online: true,
      effectiveType: 'unknown',
      downlinkMbps: null,
      rttMs: null,
      saveData: false,
      connectionType: 'unknown',
    };
  }
  const conn = (
    navigator as unknown as {
      connection?: {
        effectiveType?: string;
        downlink?: number;
        rtt?: number;
        saveData?: boolean;
        type?: string;
      };
    }
  ).connection;

  const online = typeof navigator.onLine === 'boolean' ? navigator.onLine : true;

  return {
    online,
    effectiveType: conn?.effectiveType || 'unknown',
    downlinkMbps: typeof conn?.downlink === 'number' ? conn.downlink : null,
    rttMs: typeof conn?.rtt === 'number' ? conn.rtt : null,
    saveData: Boolean(conn?.saveData),
    connectionType: conn?.type || (online ? 'wifi/cellular' : 'offline'),
  };
}

export async function getRealStorageQuota(): Promise<{
  usageBytes: number;
  quotaBytes: number;
} | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return null;
  }
  try {
    const est = await navigator.storage.estimate();
    return {
      usageBytes: est.usage || 0,
      quotaBytes: est.quota || 0,
    };
  } catch {
    return null;
  }
}
