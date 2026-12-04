import React, { useRef, useState } from 'react';
import {
  FileVideo,
  Globe,
  HardDrive,
  Info,
  Link2,
  Plus,
  Smartphone,
  Upload,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { ROOT_IDS } from '../core/FileSystemEngine';
import {
  classifyMediaExtension,
  formatBytes,
  getDriveMountInfos,
  realMediaRegistry,
} from '../core/RealStorageBridge';

interface PresetWebApp {
  id: string;
  nameAr: string;
  nameEn: string;
  url: string;
  categoryAr: string;
  categoryEn: string;
}

const PRESET_WEB_APPS: PresetWebApp[] = [
  {
    id: 'youtube',
    nameAr: 'YouTube Web',
    nameEn: 'YouTube Web',
    url: 'https://www.youtube.com',
    categoryAr: 'فيديو وتعلم',
    categoryEn: 'Video',
  },
  {
    id: 'drive',
    nameAr: 'Google Drive',
    nameEn: 'Google Drive',
    url: 'https://drive.google.com',
    categoryAr: 'تخزين سحابي',
    categoryEn: 'Cloud',
  },
  {
    id: 'whatsapp',
    nameAr: 'WhatsApp Web',
    nameEn: 'WhatsApp Web',
    url: 'https://web.whatsapp.com',
    categoryAr: 'مراسلة',
    categoryEn: 'Chat',
  },
  {
    id: 'office',
    nameAr: 'Microsoft 365 Web',
    nameEn: 'Microsoft 365 Web',
    url: 'https://www.office.com',
    categoryAr: 'مستندات',
    categoryEn: 'Docs',
  },
  {
    id: 'wikipedia',
    nameAr: 'ويكيبيديا العربية',
    nameEn: 'Wikipedia',
    url: 'https://ar.wikipedia.org',
    categoryAr: 'موسوعة',
    categoryEn: 'Wiki',
  },
  {
    id: 'github',
    nameAr: 'GitHub',
    nameEn: 'GitHub',
    url: 'https://github.com',
    categoryAr: 'برمجة',
    categoryEn: 'Dev',
  },
];

export const AppLauncherApp: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const createVfsFile = useSimulatorStore((s) => s.createVfsFile);
  const openApp = useSimulatorStore((s) => s.openApp);
  const showToast = useSimulatorStore((s) => s.showToast);

  const [tab, setTab] = useState<'webapps' | 'files' | 'compat'>('webapps');
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const filePickerRef = useRef<HTMLInputElement | null>(null);
  const mounts = getDriveMountInfos();

  const createWebDesktopShortcut = (name: string, rawUrl: string) => {
    const url = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
    createVfsFile(ROOT_IDS.DESKTOP, name, 'shortcut', url, {
      externalUrl: url,
      sizeLabel: 'Web App',
    });
    showToast(
      language === 'ar'
        ? `تم إنشاء اختصار "${name}" على سطح المكتب.`
        : `Created Desktop shortcut "${name}".`,
      'success',
    );
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const url = customUrl.trim();
    const name = customName.trim() || url.replace(/^https?:\/\//, '').split('/')[0];
    if (!url) return;
    createWebDesktopShortcut(name, url);
    setCustomName('');
    setCustomUrl('');
  };

  const handlePickLocalFilesForShortcuts = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    files.forEach((file) => {
      const cat = classifyMediaExtension(file.name, file.type);
      const key = `shortcut_file_${Date.now()}_${file.name}`;
      if (cat === 'video' || cat === 'audio' || cat === 'image') {
        realMediaRegistry.appendItems(
          [
            {
              key,
              name: file.name,
              sizeBytes: file.size,
              sizeLabel: formatBytes(file.size),
              mimeType: file.type,
              kind: cat,
              getFile: async () => file,
            },
          ],
          false,
        );
        createVfsFile(ROOT_IDS.DESKTOP, file.name, 'shortcut', file.name, {
          mediaTrackId: key,
          mimeType: file.type,
          fileSizeBytes: file.size,
          sizeLabel: formatBytes(file.size),
        });
      } else {
        createVfsFile(ROOT_IDS.DESKTOP, file.name, 'shortcut', file.name, {
          mimeType: file.type,
          fileSizeBytes: file.size,
          sizeLabel: formatBytes(file.size),
        });
      }
    });

    showToast(
      language === 'ar'
        ? `تمت إضافة ${files.length} اختصار ملفات حقيقية إلى سطح المكتب.`
        : `Added ${files.length} real file shortcut(s) to Desktop.`,
      'success',
    );
    e.target.value = '';
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 text-slate-900 text-xs">
      {/* Header */}
      <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-sky-600" />
          <span className="font-semibold text-sm">
            {language === 'ar'
              ? 'مركز الاختصارات وتطبيقات الويب (نمط GBox)'
              : 'Shortcuts & Web Apps Hub'}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {(
            [
              { id: 'webapps', ar: 'تطبيقات الويب', en: 'Web Apps' },
              { id: 'files', ar: 'اختصارات ملفات الجهاز', en: 'Device Files' },
              { id: 'compat', ar: 'قيود الأمان و APK', en: 'APK & Security' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg font-medium ${
                tab === t.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {language === 'ar' ? t.ar : t.en}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto os-scroll p-4 space-y-4">
        {tab === 'webapps' && (
          <>
            <form
              onSubmit={handleCustomSubmit}
              className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5"
            >
              <div className="font-semibold text-slate-800">
                {language === 'ar'
                  ? 'إنشاء اختصار تطبيق ويب أو رابط على سطح مكتب اللابتوب'
                  : 'Pin a Custom Web App or URL to Laptop Desktop'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder={language === 'ar' ? 'اسم الاختصار...' : 'App name...'}
                  className="sm:col-span-2 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 focus:outline-none focus:border-sky-500"
                />
                <input
                  dir="ltr"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="sm:col-span-2 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 focus:outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{language === 'ar' ? 'إضافة' : 'Add'}</span>
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {PRESET_WEB_APPS.map((app) => (
                <div
                  key={app.id}
                  className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        {language === 'ar' ? app.nameAr : app.nameEn}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate" dir="ltr">
                        {app.url} · {language === 'ar' ? app.categoryAr : app.categoryEn}
                      </div>
                    </div>
                    <Globe className="w-4 h-4 text-sky-600 shrink-0" />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        createWebDesktopShortcut(
                          language === 'ar' ? app.nameAr : app.nameEn,
                          app.url,
                        )
                      }
                      className="flex-1 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium flex items-center justify-center gap-1"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>
                        {language === 'ar' ? 'اختصار لسطح المكتب' : 'Pin Shortcut'}
                      </span>
                    </button>
                    <a
                      href={app.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium"
                    >
                      {language === 'ar' ? 'فتح' : 'Open'}
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'files' && (
          <div className="space-y-3">
            <div
              onDragOver={(e) => {
                if (e.dataTransfer?.types?.includes('Files')) {
                  e.preventDefault();
                }
              }}
              onDrop={(e) => {
                const files = Array.from(e.dataTransfer?.files || []);
                if (files.length === 0) return;
                e.preventDefault();
                handlePickLocalFilesForShortcuts({
                  target: { files, value: '' },
                } as unknown as React.ChangeEvent<HTMLInputElement>);
              }}
              className="bg-white border-2 border-dashed border-sky-300 hover:border-sky-500 rounded-xl p-4 space-y-3 transition-colors"
            >
              <div className="flex items-start gap-3">
                <FileVideo className="w-6 h-6 text-indigo-600 shrink-0 mt-0.5" />
                <div className="space-y-1 flex-1">
                  <div className="font-semibold text-sm">
                    {language === 'ar'
                      ? 'سحب وإفلات / نسخ الملفات من الهاتف إلى سطح مكتب اللابتوب'
                      : 'Drag & Drop / Copy Real Device Files to Laptop Desktop'}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {language === 'ar'
                      ? 'اسحب أي ملف أو فيديو أو صورة وأفلته هنا أو مباشرة فوق سطح مكتب اللابتوب لإنشاء اختصار حقيقي وتشغيله فوراً، أو اختر ملفات من جهازك.'
                      : 'Drag and drop any video, audio, image, or file here (or directly onto the Desktop) to pin and run it immediately.'}
                  </p>
                </div>
              </div>

              <input
                ref={filePickerRef}
                type="file"
                multiple
                onChange={handlePickLocalFilesForShortcuts}
                className="hidden"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => filePickerRef.current?.click()}
                  className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {language === 'ar'
                      ? 'استيراد ملفات من الهاتف/الجهاز'
                      : 'Import Files from Device'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openApp('explorer', { folderId: ROOT_IDS.THIS_PC })}
                  className="px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-100 font-medium flex items-center gap-1.5"
                >
                  <HardDrive className="w-4 h-4 text-sky-600" />
                  <span>
                    {language === 'ar'
                      ? 'فتح أقراص C / D / E / F'
                      : 'Open C / D / E / F Drives'}
                  </span>
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
              <div className="font-semibold text-slate-800">
                {language === 'ar' ? 'حالة الأقراص المرتبطة' : 'Mounted Drives Status'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['C', 'D', 'E', 'F'] as const).map((d) => (
                  <div
                    key={d}
                    className="p-2.5 rounded-lg border border-slate-200 bg-slate-50"
                  >
                    <div className="font-semibold text-slate-900">
                      {d}:\ {mounts[d].folderName || (language === 'ar' ? 'غير مرتبط' : 'Unmounted')}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                      {mounts[d].mode === 'none'
                        ? language === 'ar'
                          ? 'ربط من المستكشف'
                          : 'Mount in Explorer'
                        : `${mounts[d].itemCount} ${language === 'ar' ? 'عنصر' : 'items'}`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'compat' && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <Smartphone className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <div className="font-semibold text-sm text-slate-900">
                  {language === 'ar'
                    ? 'الشفافية التقنية: استنساخ تطبيقات أندرويد (GBox) وأذونات النظام'
                    : 'Technical Transparency: Android App Cloning & OS Permissions'}
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {language === 'ar'
                    ? 'يعمل هذا التطبيق كمحاكي ويب آمن داخل المتصفح. لذلك لا يمنح نظام أندرويد أي صفحة ويب صلاحية قراءة قائمة تطبيقات الهاتف المثبتة، أو تشغيل حزم APK، أو إطفاء نقطة الاتصال و Wi-Fi الخاص بالهاتف.'
                    : 'Because this simulator runs inside the browser sandbox, Android does not allow web pages to enumerate installed APK packages, launch native apps inside a virtual container like GBox, or toggle host Hotspot/Wi-Fi hardware.'}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2 text-slate-700">
              <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                {language === 'ar'
                  ? 'ما يعمل حقيقياً الآن: الكاميرا الأمامية والخلفية، قراءة وكتابة المجلدات الحقيقية (C/D/E/F)، تشغيل فيديوهات وموسيقى بحجم جيجابايت+ مباشرة دون امتلاء الذاكرة، البلوتوث الحقيقي، وجهات الاتصال في Chrome Android، واختصارات تطبيقات الويب.'
                  : 'What runs genuinely right now: Front/Rear Camera, real folder C/D/E/F read/write & copy/move, zero-copy 1GB+ video/music streaming, Web Bluetooth, Android Chrome Contact Picker, and Web App shortcuts.'}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
