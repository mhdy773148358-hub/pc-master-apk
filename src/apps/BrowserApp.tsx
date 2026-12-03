import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Compass,
  Download,
  ExternalLink,
  FilePlus2,
  Globe,
  History,
  Loader2,
  Plus,
  RotateCw,
  Search,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { SIMULATED_PAGES } from '../core/AppCatalog';
import { ROOT_IDS } from '../core/FileSystemEngine';
import {
  prepareScreenInputFocus,
  setLastVirtualFocusedInput,
} from '../core/VirtualPointerEngine';

interface BrowserAppProps {
  brand?: 'edge' | 'chrome';
}

interface LiveSearchPayload {
  query: string;
  summary: string;
  results: Array<{ title: string; url: string; snippet: string }>;
  source?: string;
}

export const BrowserApp: React.FC<BrowserAppProps> = ({ brand = 'edge' }) => {
  const language = useSimulatorStore((s) => s.language);
  const wifiConnected = useSimulatorStore((s) => s.desktop.wifiConnected);
  const wifiNetworkName = useSimulatorStore(
    (s) => s.desktop.wifiNetworkName || 'PC-MASTER-Lab',
  );
  const edgeTabs = useSimulatorStore((s) => s.desktop.browserTabs);
  const activeEdgeTabId = useSimulatorStore((s) => s.desktop.activeBrowserTabId);
  const chromeTabs = useSimulatorStore((s) => s.desktop.chromeTabs);
  const activeChromeTabId = useSimulatorStore(
    (s) => s.desktop.activeChromeTabId,
  );
  const historyList = useSimulatorStore((s) => s.desktop.browserHistory);
  const bookmarks = useSimulatorStore((s) => s.desktop.bookmarks);
  const browserNavigate = useSimulatorStore((s) => s.browserNavigate);
  const browserNewTab = useSimulatorStore((s) => s.browserNewTab);
  const browserCloseTab = useSimulatorStore((s) => s.browserCloseTab);
  const browserSelectTab = useSimulatorStore((s) => s.browserSelectTab);
  const browserBack = useSimulatorStore((s) => s.browserBack);
  const browserForward = useSimulatorStore((s) => s.browserForward);
  const browserClearHistory = useSimulatorStore((s) => s.browserClearHistory);
  const browserDownloadFile = useSimulatorStore((s) => s.browserDownloadFile);
  const createVfsFile = useSimulatorStore((s) => s.createVfsFile);
  const showToast = useSimulatorStore((s) => s.showToast);
  const toggleWifi = useSimulatorStore((s) => s.toggleWifi);

  const tabs =
    brand === 'chrome' && chromeTabs && chromeTabs.length > 0
      ? chromeTabs
      : edgeTabs;
  const activeTabId =
    brand === 'chrome'
      ? activeChromeTabId || tabs[0].id
      : activeEdgeTabId;
  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  const extractQuery = (url: string): string => {
    try {
      const parsed = new URL(url);
      return parsed.searchParams.get('q') || '';
    } catch {
      if (url.includes('?q=')) {
        return decodeURIComponent(url.split('?q=')[1].split('&')[0] || '');
      }
      return '';
    }
  };

  const searchQuery = extractQuery(activeTab.url);
  const [urlInput, setUrlInput] = useState(activeTab.url);
  const [searchDraft, setSearchDraft] = useState(searchQuery);
  const [showHistory, setShowHistory] = useState(false);

  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveSearch, setLiveSearch] = useState<LiveSearchPayload | null>(null);
  const lastFetchedQueryRef = useRef<string>('');

  useEffect(() => {
    setUrlInput(activeTab.url);
    setSearchDraft(extractQuery(activeTab.url));
  }, [activeTab.id, activeTab.url]);

  const buildOfflineSearchPayload = (
    q: string,
    lang: 'ar' | 'en',
  ): LiveSearchPayload => {
    const lower = q.toLowerCase();
    const matches = SIMULATED_PAGES.filter((p) => {
      const hay = [
        p.url,
        p.titleAr,
        p.titleEn,
        p.summaryAr,
        p.summaryEn,
        ...p.sections.flatMap((sec) => [
          sec.headingAr,
          sec.headingEn,
          sec.bodyAr,
          sec.bodyEn,
        ]),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(lower);
    });

    const sourcePages = matches.length > 0 ? matches : SIMULATED_PAGES.slice(0, 3);
    const results = sourcePages.map((p) => ({
      title: lang === 'ar' ? p.titleAr : p.titleEn,
      url: p.url,
      snippet: lang === 'ar' ? p.summaryAr : p.summaryEn,
    }));

    const summary =
      matches.length > 0
        ? lang === 'ar'
          ? `نتائج البحث المحلية (بدون إنترنت) حول "${q}": تم العثور على ${matches.length} صفحة تدريبية مطابقة داخل نظام PC MASTER.`
          : `Offline local results for "${q}": found ${matches.length} matching training pages inside PC MASTER.`
        : lang === 'ar'
        ? `يعمل المتصفح حالياً في الوضع المحلي الكامل بدون إنترنت. لا توجد نتائج ويب حية لـ "${q}" بدون اتصال، ويمكنك تصفح الدروس والملفات التدريبية المحلية أدناه.`
        : `Browser is running in 100% offline mode. Live web search for "${q}" requires internet; local training pages and downloadable files are shown below.`;

    return {
      query: q,
      summary,
      results,
      source: 'offline_local',
    };
  };

  // Perform live web search when online, seamlessly falling back to local offline training pages in standalone APK
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q || !wifiConnected) {
      if (!q) {
        setLiveSearch(null);
        setLiveError(null);
        lastFetchedQueryRef.current = '';
      }
      return;
    }

    const cacheKey = `${brand}:${language}:${q}`;
    if (lastFetchedQueryRef.current === cacheKey && liveSearch) {
      return;
    }

    const isNativeOrOffline =
      typeof navigator !== 'undefined' && navigator.onLine === false;
    if (isNativeOrOffline) {
      lastFetchedQueryRef.current = cacheKey;
      setLiveSearch(buildOfflineSearchPayload(q, language));
      setLiveLoading(false);
      setLiveError(null);
      return;
    }

    const controller = new AbortController();
    setLiveLoading(true);
    setLiveError(null);

    fetch('/api/browser/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        query: q,
        lang: language,
        engine: brand,
      }),
    })
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error('OFFLINE_STATIC_HOST');
        }
        const data = (await res.json()) as LiveSearchPayload & { error?: string };
        if (!res.ok) {
          throw new Error(data.summary || data.error || 'Search error');
        }
        lastFetchedQueryRef.current = cacheKey;
        setLiveSearch(data);
        setLiveLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        lastFetchedQueryRef.current = cacheKey;
        setLiveSearch(buildOfflineSearchPayload(q, language));
        setLiveLoading(false);
        setLiveError(null);
      });

    return () => controller.abort();
  }, [brand, language, liveSearch, searchQuery, wifiConnected]);

  const baseUrl = activeTab.url.split('?')[0];
  const isGoogleHome =
    baseUrl === 'https://www.google.com' || baseUrl === 'https://google.com';
  const isExternalWebUrl =
    baseUrl.startsWith('http') &&
    !baseUrl.includes('.pcmaster') &&
    !searchQuery &&
    !isGoogleHome;
  const matchedPage =
    SIMULATED_PAGES.find((p) => p.url === baseUrl) || SIMULATED_PAGES[0];

  const matchingSearchPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SIMULATED_PAGES;
    const filtered = SIMULATED_PAGES.filter((p) => {
      const hay = [
        p.url,
        p.titleAr,
        p.titleEn,
        p.summaryAr,
        p.summaryEn,
        ...p.sections.flatMap((sec) => [
          sec.headingAr,
          sec.headingEn,
          sec.bodyAr,
          sec.bodyEn,
        ]),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
    return filtered;
  }, [searchQuery]);

  const handleSubmitUrl = (e: React.FormEvent) => {
    e.preventDefault();
    browserNavigate(activeTab.id, urlInput, brand);
    setShowHistory(false);
  };

  const handleSubmitPageSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchDraft.trim();
    const target = q
      ? brand === 'chrome'
        ? `https://www.google.com/search?q=${encodeURIComponent(q)}`
        : `https://search.pcmaster?q=${encodeURIComponent(q)}`
      : brand === 'chrome'
      ? 'https://www.google.com'
      : 'https://search.pcmaster';
    lastFetchedQueryRef.current = '';
    browserNavigate(activeTab.id, target, brand);
    setShowHistory(false);
  };

  const handleSaveSearchToDocs = () => {
    if (!liveSearch) return;
    const content = [
      `${language === 'ar' ? 'نتائج البحث عن' : 'Search Query'}: ${liveSearch.query}`,
      '',
      liveSearch.summary,
      '',
      ...(liveSearch.results || []).map((r) => `- ${r.title}: ${r.url}`),
    ].join('\n');
    const cleanName = liveSearch.query
      .replace(/[\\/:*?"<>|]/g, '_')
      .slice(0, 32);
    createVfsFile(ROOT_IDS.DOCUMENTS, `Search_${cleanName}.txt`, 'text', content);
    showToast(
      language === 'ar'
        ? 'تم حفظ ملخص البحث في مجلد المستندات.'
        : 'Saved search summary to Documents.',
      'success',
    );
  };

  const isChrome = brand === 'chrome';

  return (
    <div className="h-full flex flex-col bg-white text-slate-900 text-xs">
      {/* Tab Strip */}
      <div
        className={`flex items-center gap-1 px-2 pt-2 border-b border-slate-200 overflow-x-auto ${
          isChrome ? 'bg-[#DEE1E6]' : 'bg-slate-100'
        }`}
      >
        {tabs.map((tab) => {
          const active = tab.id === activeTab.id;
          return (
            <div
              key={tab.id}
              onClick={() => browserSelectTab(tab.id, brand)}
              className={`group flex items-center gap-2 px-3 py-1.5 rounded-t-lg border border-b-0 cursor-pointer max-w-[180px] ${
                active
                  ? 'bg-white border-slate-200 font-semibold text-slate-900'
                  : 'bg-slate-200/70 border-transparent text-slate-600 hover:bg-slate-200'
              }`}
            >
              {isChrome ? (
                <Compass className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Globe className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              )}
              <span className="truncate">{tab.title}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  browserCloseTab(tab.id, brand);
                }}
                className="p-0.5 rounded hover:bg-slate-200 text-slate-500"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => browserNewTab(undefined, brand)}
          className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-700"
          title={language === 'ar' ? 'تبويب جديد' : 'New Tab'}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation & Address Bar */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-200 bg-white">
        <button
          type="button"
          disabled={activeTab.historyIndex <= 0}
          onClick={() => browserBack(activeTab.id, brand)}
          className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-35"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={activeTab.historyIndex >= activeTab.history.length - 1}
          onClick={() => browserForward(activeTab.id, brand)}
          className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-35"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            lastFetchedQueryRef.current = '';
            browserNavigate(activeTab.id, activeTab.url, brand);
          }}
          className="p-1.5 rounded-lg hover:bg-slate-100"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>

        <form onSubmit={handleSubmitUrl} className="flex-1 flex items-center gap-1.5">
          <input
            type="text"
            dir="ltr"
            value={urlInput}
            onFocus={(e) => {
              prepareScreenInputFocus(e.currentTarget);
              setLastVirtualFocusedInput(e.currentTarget);
            }}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder={
              isChrome
                ? 'ابحث في Google أو اكتب عنوان URL...'
                : 'https://search.pcmaster أو اكتب ما تبحث عنه...'
            }
            className="flex-1 px-3 py-1.5 rounded-full border border-slate-300 bg-slate-50 text-xs focus:outline-none focus:border-sky-500 focus:bg-white"
          />
          <button
            type="submit"
            className={`px-3 py-1.5 rounded-full text-white font-medium flex items-center gap-1 ${
              isChrome
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-sky-600 hover:bg-sky-500'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'انتقال' : 'Go'}</span>
          </button>
        </form>

        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1 ${
            showHistory
              ? 'bg-sky-50 border-sky-300 text-sky-700'
              : 'border-slate-200 hover:bg-slate-100 text-slate-700'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>{language === 'ar' ? 'السجل' : 'History'}</span>
        </button>
      </div>

      {/* Bookmarks Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-50 border-b border-slate-200 overflow-x-auto">
        <div className="flex items-center gap-2">
          <Bookmark className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          {bookmarks.map((bm) => (
            <button
              key={bm.url}
              type="button"
              onClick={() => {
                browserNavigate(activeTab.id, bm.url, brand);
                setShowHistory(false);
              }}
              className="px-2 py-0.5 rounded hover:bg-slate-200 text-slate-700 font-medium whitespace-nowrap"
            >
              {bm.title}
            </button>
          ))}
        </div>
        <span className="text-[10px] text-slate-500 shrink-0">
          {wifiConnected
            ? `${language === 'ar' ? 'متصل' : 'Connected'}: ${wifiNetworkName}`
            : language === 'ar'
            ? 'غير متصل'
            : 'Offline'}
        </span>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto os-scroll p-5 bg-slate-50/40">
        {!wifiConnected ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-3">
            <WifiOff className="w-10 h-10 text-slate-400" />
            <h4 className="text-base font-semibold text-slate-800">
              {language === 'ar' ? 'لا يوجد اتصال بالشبكة' : 'No Internet Connection'}
            </h4>
            <p className="text-slate-500 max-w-sm">
              {language === 'ar'
                ? 'شبكة Wi-Fi متوقفة حالياً. قم بتشغيلها أو اختر شبكة من شريط المهام لتصفح الإنترنت والبحث.'
                : 'Wi-Fi is currently turned off. Enable Wi-Fi or select a network in the Taskbar.'}
            </p>
            <button
              type="button"
              onClick={toggleWifi}
              className="px-4 py-2 rounded-lg bg-sky-600 text-white font-medium"
            >
              {language === 'ar' ? 'تشغيل Wi-Fi' : 'Turn On Wi-Fi'}
            </button>
          </div>
        ) : showHistory ? (
          <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="font-semibold text-sm">
                {language === 'ar' ? 'سجل التصفح' : 'Browsing History'}
              </h4>
              <button
                type="button"
                onClick={browserClearHistory}
                className="text-red-600 hover:underline flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{language === 'ar' ? 'مسح السجل' : 'Clear History'}</span>
              </button>
            </div>
            {historyList.length === 0 ? (
              <div className="text-slate-400 py-6 text-center">
                {language === 'ar' ? 'لا توجد زيارات مسجلة بعد' : 'No history entries yet'}
              </div>
            ) : (
              <div className="space-y-1.5">
                {historyList.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      browserNavigate(activeTab.id, entry.url, brand);
                      setShowHistory(false);
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-50 border border-slate-100 flex items-center justify-between text-start"
                  >
                    <span className="font-medium text-sky-700 truncate" dir="ltr">
                      {entry.url}
                    </span>
                    <span className="text-slate-400 tabular-nums shrink-0 ms-2">
                      {new Date(entry.visitedAt).toLocaleTimeString()}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : isExternalWebUrl ? (
          <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <Globe className="w-5 h-5 text-sky-600 shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-sm text-slate-900">
                  {language === 'ar' ? 'تطبيق أو موقع ويب خارجي' : 'External Website'}
                </div>
                <div className="text-[11px] text-slate-500 truncate" dir="ltr">
                  {activeTab.url}
                </div>
              </div>
            </div>
            <p className="text-slate-600 leading-relaxed">
              {language === 'ar'
                ? 'بعض المواقع تمنع عرضها مباشرة داخل إطار محاكاة (X-Frame-Options). يمكنك فتح الصفحة كاملة في تبويب متصفح الجهاز بنقرة واحدة أو العودة لمحرك البحث.'
                : 'Some external websites block iframe embedding for security. Open this page in a device browser tab or return to Search.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={activeTab.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>
                  {language === 'ar' ? 'فتح الموقع في نافذة جديدة' : 'Open in New Tab'}
                </span>
              </a>
              <button
                type="button"
                onClick={() =>
                  browserNavigate(
                    activeTab.id,
                    isChrome ? 'https://www.google.com' : 'https://search.pcmaster',
                    brand,
                  )
                }
                className="px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium"
              >
                {language === 'ar' ? 'العودة للبحث' : 'Back to Search'}
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto space-y-4">
            {/* Search Box Header Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {isChrome
                      ? language === 'ar'
                        ? 'Google Chrome — بحث الويب المباشر'
                        : 'Google Chrome — Live Web Search'
                      : language === 'ar'
                      ? matchedPage.titleAr
                      : matchedPage.titleEn}
                  </h3>
                  <p className="text-slate-600 mt-0.5">
                    {isChrome
                      ? language === 'ar'
                        ? 'ابحث عن أي اسم أو موضوع أو موقع على الإنترنت واحصل على نتائج ومصادر حية.'
                        : 'Search any topic, person, or website to view live grounded web results.'
                      : language === 'ar'
                      ? matchedPage.summaryAr
                      : matchedPage.summaryEn}
                  </p>
                </div>
              </div>

              {/* Search Input (Only focuses when user clicks it — never auto-steals focus!) */}
              <form
                onSubmit={handleSubmitPageSearch}
                className="flex items-center gap-2 pt-1"
              >
                <input
                  type="text"
                  value={searchDraft}
                  onFocus={(e) => {
                    prepareScreenInputFocus(e.currentTarget);
                    setLastVirtualFocusedInput(e.currentTarget);
                  }}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  placeholder={
                    language === 'ar'
                      ? 'ابحث في الإنترنت (مثال: عبدالله غارب الشمري)...'
                      : 'Search the live web...'
                  }
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                />
                <button
                  type="submit"
                  className={`px-4 py-2 rounded-xl text-white font-semibold flex items-center gap-1.5 shrink-0 ${
                    isChrome
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-sky-600 hover:bg-sky-500'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{language === 'ar' ? 'بحث' : 'Search'}</span>
                </button>
              </form>

              {/* Quick Internal Pages (Curriculum / Downloads) */}
              {!searchQuery && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {SIMULATED_PAGES.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => browserNavigate(activeTab.id, p.url, brand)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                        baseUrl === p.url
                          ? 'bg-sky-600 border-sky-600 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {language === 'ar' ? p.titleAr : p.titleEn}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Live Web Search Results */}
            {searchQuery && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {language === 'ar'
                        ? `نتائج البحث الحية عن: "${searchQuery}"`
                        : `Live Web Results for "${searchQuery}"`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {liveSearch && (
                      <button
                        type="button"
                        onClick={handleSaveSearchToDocs}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 flex items-center gap-1"
                      >
                        <FilePlus2 className="w-3.5 h-3.5 text-sky-600" />
                        <span>
                          {language === 'ar' ? 'حفظ في المستندات' : 'Save to Docs'}
                        </span>
                      </button>
                    )}
                    <a
                      href={`https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Google</span>
                    </a>
                  </div>
                </div>

                {liveLoading ? (
                  <div className="py-6 flex items-center justify-center gap-2 text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
                    <span>
                      {language === 'ar'
                        ? 'جارٍ البحث عبر الإنترنت...'
                        : 'Searching the live web...'}
                    </span>
                  </div>
                ) : liveError ? (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                    {liveError}
                  </div>
                ) : liveSearch ? (
                  <div className="space-y-3">
                    {liveSearch.summary && (
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 leading-relaxed whitespace-pre-line">
                        {liveSearch.summary}
                      </div>
                    )}

                    {liveSearch.results.length > 0 && (
                      <div className="space-y-2">
                        <div className="font-semibold text-slate-700">
                          {language === 'ar'
                            ? `المصادر والروابط (${liveSearch.results.length})`
                            : `Sources & Links (${liveSearch.results.length})`}
                        </div>
                        {liveSearch.results.map((item, idx) => (
                          <a
                            key={`${item.url}_${idx}`}
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block p-3 rounded-xl border border-slate-200 hover:border-sky-400 hover:bg-sky-50/40 transition-colors space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-sky-700 truncate">
                                {item.title}
                              </span>
                              <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            </div>
                            <div className="text-[11px] text-emerald-700 truncate" dir="ltr">
                              {item.url}
                            </div>
                            {item.snippet && (
                              <p className="text-slate-600 line-clamp-2">
                                {item.snippet}
                              </p>
                            )}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}

                {matchingSearchPages.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      {language === 'ar'
                        ? 'صفحات التدريب المطابقة:'
                        : 'Matching Training Pages:'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {matchingSearchPages.map((p) => (
                        <button
                          key={p.url}
                          type="button"
                          onClick={() => browserNavigate(activeTab.id, p.url, brand)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800"
                        >
                          {language === 'ar' ? p.titleAr : p.titleEn}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Internal Page Sections & Downloads (when browsing .pcmaster pages) */}
            {!searchQuery && !isGoogleHome && (
              <>
                {matchedPage.sections.map((sec, i) => (
                  <div
                    key={i}
                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5"
                  >
                    <h4 className="font-semibold text-slate-900">
                      {language === 'ar' ? sec.headingAr : sec.headingEn}
                    </h4>
                    <p className="text-slate-600 leading-relaxed">
                      {language === 'ar' ? sec.bodyAr : sec.bodyEn}
                    </p>
                  </div>
                ))}

                {matchedPage.downloadables && (
                  <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                    <h4 className="font-semibold text-slate-900">
                      {language === 'ar' ? 'ملفات جاهزة للتنزيل' : 'Available Downloads'}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {matchedPage.downloadables.map((item) => (
                        <button
                          key={item.fileName}
                          type="button"
                          onClick={() =>
                            browserDownloadFile(
                              item.fileName,
                              item.type,
                              item.content,
                            )
                          }
                          className="p-3 rounded-xl border border-slate-200 hover:border-sky-400 hover:bg-sky-50/50 flex items-center justify-between text-start transition-colors"
                        >
                          <div>
                            <div className="font-semibold text-slate-800">
                              {language === 'ar' ? item.labelAr : item.labelEn}
                            </div>
                            <div className="text-[11px] text-slate-400" dir="ltr">
                              {item.fileName}
                            </div>
                          </div>
                          <Download className="w-4 h-4 text-sky-600 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
