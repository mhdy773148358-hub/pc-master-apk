import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  Search,
  Store,
  Trash2,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { STORE_APP_CATALOG } from '../core/AppCatalog';
import { AppId } from '../types/simulation';

export const AppStoreApp: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const installedApps = useSimulatorStore((s) => s.installedApps);
  const installStoreApp = useSimulatorStore((s) => s.installStoreApp);
  const updateStoreApp = useSimulatorStore((s) => s.updateStoreApp);
  const uninstallStoreApp = useSimulatorStore((s) => s.uninstallStoreApp);
  const openApp = useSimulatorStore((s) => s.openApp);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'installed'>('all');
  const [downloadingId, setDownloadingId] = useState<AppId | null>(null);
  const [progressPct, setProgressPct] = useState(0);

  const filtered = STORE_APP_CATALOG.filter((app) => {
    const matchesText =
      app.nameAr.includes(query) ||
      app.nameEn.toLowerCase().includes(query.toLowerCase());
    if (!matchesText) return false;
    if (filter === 'installed') return Boolean(installedApps[app.id]);
    return true;
  });

  const handleInstall = (id: AppId) => {
    if (downloadingId) return;
    setDownloadingId(id);
    setProgressPct(20);
    const timer = window.setInterval(() => {
      setProgressPct((prev) => {
        if (prev >= 100) {
          window.clearInterval(timer);
          installStoreApp(id);
          setDownloadingId(null);
          return 0;
        }
        return prev + 25;
      });
    }, 180);
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 text-slate-900 text-xs">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
          <Store className="w-4 h-4 text-sky-600" />
          <span>{language === 'ar' ? 'متجر برامج PC MASTER' : 'PC MASTER App Store'}</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={language === 'ar' ? 'ابحث عن برنامج...' : 'Search apps...'}
              className="ps-8 pe-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 w-44 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 rounded-md font-medium ${
                filter === 'all' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'
              }`}
            >
              {language === 'ar' ? 'الكل' : 'All'}
            </button>
            <button
              type="button"
              onClick={() => setFilter('installed')}
              className={`px-2.5 py-1 rounded-md font-medium ${
                filter === 'installed' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'
              }`}
            >
              {language === 'ar' ? 'المثبتة' : 'Installed'}
            </button>
          </div>
        </div>
      </div>

      {/* Catalog Grid */}
      <div className="flex-1 overflow-y-auto os-scroll p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
        {filtered.map((app) => {
          const installed = installedApps[app.id];
          const isDownloading = downloadingId === app.id;
          const hasUpdate = installed && installed.version !== app.latestVersion;

          return (
            <div
              key={app.id}
              className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-sm text-slate-900">
                      {language === 'ar' ? app.nameAr : app.nameEn}
                    </h4>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                      <span>{language === 'ar' ? app.categoryAr : app.categoryEn}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{app.sizeMb} MB</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        v{installed ? installed.version : app.latestVersion}
                      </span>
                    </div>
                  </div>
                  {installed && (
                    <span className="text-emerald-700 text-[11px] font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{language === 'ar' ? 'مثبت' : 'Installed'}</span>
                    </span>
                  )}
                </div>

                <p className="text-slate-600 mt-2 leading-relaxed">
                  {language === 'ar' ? app.descAr : app.descEn}
                </p>
              </div>

              {isDownloading ? (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-sky-700 font-medium tabular-nums">
                    <span>{language === 'ar' ? 'جارٍ التنزيل والتثبيت...' : 'Installing...'}</span>
                    <span>{progressPct}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sky-600 transition-all duration-150"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              ) : installed ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openApp(app.id)}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{language === 'ar' ? 'تشغيل' : 'Launch'}</span>
                  </button>
                  {hasUpdate && (
                    <button
                      type="button"
                      onClick={() => updateStoreApp(app.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{language === 'ar' ? 'تحديث' : 'Update'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => uninstallStoreApp(app.id)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-red-50 text-red-600 flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{language === 'ar' ? 'إزالة' : 'Uninstall'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleInstall(app.id)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{language === 'ar' ? 'تنزيل وتثبيت' : 'Download & Install'}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
