import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  isTrustedGitHubUrl,
  parseGitHubRepoInput,
} from '../../core/GitHubBuildHelpers';

interface AndroidApkCloudBuilderProps {
  language: 'ar' | 'en';
  onToast: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

type BuildPhase = 'idle' | 'pushing' | 'building' | 'ready' | 'error';

interface BuildStatusSnapshot {
  runStatus: string;
  runConclusion: string | null;
  runNumber: number | null;
  runUrl: string;
  releaseTag: string | null;
  releasePageUrl: string | null;
  apkDownloadUrl: string | null;
  apkName: string | null;
  apkSizeBytes: number | null;
}

export const AndroidApkCloudBuilder: React.FC<AndroidApkCloudBuilderProps> = ({
  language,
  onToast,
}) => {
  const isAr = language === 'ar';
  const [repoInput, setRepoInput] = useState('pc-master-apk');
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [createIfMissing, setCreateIfMissing] = useState(true);
  const [isPrivate, setIsPrivate] = useState(false);

  const [phase, setPhase] = useState<BuildPhase>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resolvedTarget, setResolvedTarget] = useState<{
    owner: string;
    repo: string;
    repoUrl: string;
    actionsUrl: string;
  } | null>(null);
  const [statusSnap, setStatusSnap] = useState<BuildStatusSnapshot | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [copiedCli, setCopiedCli] = useState(false);

  const pollTimerRef = useRef<number | null>(null);
  const elapsedTimerRef = useRef<number | null>(null);

  const parsedRepo = useMemo(() => parseGitHubRepoInput(repoInput), [repoInput]);

  const stopTimers = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (elapsedTimerRef.current !== null) {
      window.clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopTimers();
  }, [stopTimers]);

  const pollOnce = useCallback(
    async (owner: string, repo: string, token: string) => {
      try {
        const res = await fetch(
          `/api/github/build-status?owner=${encodeURIComponent(
            owner,
          )}&repo=${encodeURIComponent(repo)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );
        if (!res.ok) return;
        const data = (await res.json()) as BuildStatusSnapshot;
        setStatusSnap(data);

        if (data.apkDownloadUrl && isTrustedGitHubUrl(data.apkDownloadUrl)) {
          stopTimers();
          setPhase('ready');
          onToast(
            isAr
              ? 'ملف APK الموقّع جاهز للتنزيل والتثبيت الآن.'
              : 'Signed APK is ready for download.',
            'success',
          );
          return;
        }

        if (
          data.runStatus === 'completed' &&
          data.runConclusion &&
          data.runConclusion !== 'success'
        ) {
          stopTimers();
          setPhase('error');
          setErrorMsg(
            isAr
              ? `توقف البناء على GitHub Actions بالحالة: ${data.runConclusion}. افتح سجل التشغيل للتفاصيل.`
              : `GitHub Actions build finished with conclusion: ${data.runConclusion}.`,
          );
        }
      } catch {
        // Ignore transient poll glitches while CI spins up
      }
    },
    [isAr, onToast, stopTimers],
  );

  const handleStartCloudBuild = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanToken = tokenInput.trim();
    if (!parsedRepo) {
      setErrorMsg(
        isAr
          ? 'أدخل اسم مستودع صحيحاً مثل pc-master-apk أو username/pc-master-apk.'
          : 'Enter a valid repository name such as pc-master-apk or username/pc-master-apk.',
      );
      return;
    }
    if (!cleanToken) {
      setErrorMsg(
        isAr
          ? 'أدخل رمز GitHub Personal Access Token (بصلاحيتي repo و workflow).'
          : 'Enter a GitHub Personal Access Token with repo and workflow permissions.',
      );
      return;
    }

    stopTimers();
    setErrorMsg(null);
    setStatusSnap(null);
    setElapsedSec(0);
    setPhase('pushing');

    try {
      const res = await fetch('/api/github/push-and-build', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cleanToken}`,
        },
        body: JSON.stringify({
          repoInput: repoInput.trim(),
          createIfMissing,
          isPrivate,
          lang: language,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        owner?: string;
        repo?: string;
        repoUrl?: string;
        actionsUrl?: string;
        message?: string;
      };

      if (!res.ok || !data.ok || !data.owner || !data.repo) {
        setPhase('error');
        setErrorMsg(
          data.message ||
            (isAr
              ? 'فشل رفع المشروع إلى GitHub.'
              : 'Failed to push project to GitHub.'),
        );
        return;
      }

      const target = {
        owner: data.owner,
        repo: data.repo,
        repoUrl: data.repoUrl || `https://github.com/${data.owner}/${data.repo}`,
        actionsUrl:
          data.actionsUrl || `https://github.com/${data.owner}/${data.repo}/actions`,
      };
      setResolvedTarget(target);
      setPhase('building');
      onToast(
        isAr
          ? 'تم رفع المشروع وبدأ بناء ملف APK الموقّع على GitHub.'
          : 'Pushed to GitHub; signed APK workflow started.',
        'info',
      );

      elapsedTimerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);

      void pollOnce(target.owner, target.repo, cleanToken);
      pollTimerRef.current = window.setInterval(() => {
        void pollOnce(target.owner, target.repo, cleanToken);
      }, 6000);
    } catch {
      setPhase('error');
      setErrorMsg(
        isAr
          ? 'تعذر الاتصال بخادم التطبيق. تأكد من استمرار تشغيل الخادم.'
          : 'Network error while reaching the app server.',
      );
    }
  };

  const manualGitSnippet = useMemo(() => {
    const slug = parsedRepo
      ? `${parsedRepo.owner || '<USERNAME>'}/${parsedRepo.repo}`
      : '<USERNAME>/pc-master-apk';
    return `git remote add origin https://github.com/${slug}.git\ngit branch -M main\ngit push -u origin main`;
  }, [parsedRepo]);

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(manualGitSnippet);
      setCopiedCli(true);
      window.setTimeout(() => setCopiedCli(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const formattedApkSizeMb =
    statusSnap?.apkSizeBytes && statusSnap.apkSizeBytes > 0
      ? (statusSnap.apkSizeBytes / (1024 * 1024)).toFixed(1)
      : null;

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <Smartphone className="w-4 h-4 text-sky-600 shrink-0" />
          <span>
            {isAr
              ? 'بناء وتوقيع APK جاهز للتثبيت عبر GitHub Actions'
              : 'Build & Sign Ready-to-Install APK via GitHub Actions'}
          </span>
        </div>
        <p className="text-slate-600 leading-relaxed text-[11px]">
          {isAr
            ? 'يرفع هذا المعالج ملفات المشروع كاملةً مع بلجن Kotlin الأصلي إلى مستودع GitHub الخاص بك، ثم يبني ويوقّع ملف pc-master-ready.apk سحابياً ويعرض رابط التحميل المباشر هنا.'
            : 'Pushes the full project and native Kotlin MediaProjection plugin to GitHub, signs pc-master-ready.apk on Ubuntu runners, and surfaces your direct installable download link.'}
        </p>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 pt-0.5">
          <span>Java 21</span>
          <span aria-hidden="true">·</span>
          <span>Android SDK 35</span>
          <span aria-hidden="true">·</span>
          <span>apksigner v2/v3</span>
          <span aria-hidden="true">·</span>
          <span>pc-master-ready.apk</span>
        </div>
      </div>

      <form onSubmit={handleStartCloudBuild} className="space-y-3">
        <div>
          <label className="block font-semibold text-slate-800 mb-1">
            {isAr
              ? 'اسم مستودع GitHub (أو username/repo)'
              : 'GitHub Repository (name or owner/repo)'}
          </label>
          <input
            type="text"
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="pc-master-apk"
            dir="ltr"
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono text-xs focus:outline-none focus:border-sky-600"
          />
          {!parsedRepo && repoInput.trim().length > 0 && (
            <p className="text-[11px] text-red-600 mt-1">
              {isAr
                ? 'استخدم حروفاً إنجليزية وأرقاماً وشرطات فقط (مثال: pc-master-apk).'
                : 'Use valid repository characters only (e.g. pc-master-apk).'}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label className="font-semibold text-slate-800">
              {isAr ? 'رمز GitHub Personal Access Token' : 'GitHub Personal Access Token'}
            </label>
            <a
              href="https://github.com/settings/tokens/new?scopes=repo,workflow&description=PC+MASTER+APK+Builder"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-semibold text-sky-700 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{isAr ? 'إنشاء رمز جديد' : 'Create Token'}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="relative">
            <input
              type={showToken ? 'text' : 'password'}
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
              dir="ltr"
              autoComplete="off"
              className="w-full min-h-[44px] pl-3 pr-10 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono text-xs focus:outline-none focus:border-sky-600"
            />
            <button
              type="button"
              onClick={() => setShowToken((v) => !v)}
              aria-label={showToken ? 'Hide token' : 'Show token'}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800"
            >
              {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              {isAr
                ? 'يبقى الرمز في الذاكرة المؤقتة فقط ولا يُحفظ في الخادم أو المتصفح. فعّل صلاحيتي repo و workflow.'
                : 'Token stays in memory only and is never stored. Enable both repo and workflow scopes.'}
            </span>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={createIfMissing}
              onChange={(e) => setCreateIfMissing(e.target.checked)}
              className="w-4 h-4 accent-sky-600"
            />
            <span className="text-[11px] font-medium text-slate-700">
              {isAr ? 'إنشاء المستودع تلقائياً' : 'Auto-create repo if missing'}
            </span>
          </label>
          <label className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
              className="w-4 h-4 accent-sky-600"
            />
            <span className="text-[11px] font-medium text-slate-700">
              {isAr ? 'مستودع خاص (Private)' : 'Private repository'}
            </span>
          </label>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-red-800 text-xs leading-relaxed">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={phase === 'pushing' || phase === 'building'}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
        >
          {phase === 'pushing' || phase === 'building' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Rocket className="w-4 h-4" />
          )}
          <span>
            {phase === 'pushing'
              ? isAr
                ? 'جاري رفع المشروع إلى GitHub...'
                : 'Pushing source to GitHub...'
              : phase === 'building'
              ? isAr
                ? 'جاري بناء وتوقيع APK على GitHub...'
                : 'Building & signing APK on GitHub...'
              : isAr
              ? 'رفع وبناء ملف APK الموقّع الآن'
              : 'Push & Build Signed APK'}
          </span>
        </button>
      </form>

      {/* Live Build Progress & Direct APK Download */}
      {resolvedTarget && phase !== 'idle' && (
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-900">
              {resolvedTarget.owner}/{resolvedTarget.repo}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 tabular-nums">
              {statusSnap?.runNumber && <span>#{statusSnap.runNumber}</span>}
              {statusSnap?.runNumber && <span aria-hidden="true">·</span>}
              <span>
                {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() =>
                  void pollOnce(resolvedTarget.owner, resolvedTarget.repo, tokenInput.trim())
                }
                className="p-1 rounded-lg hover:bg-slate-200 text-slate-600"
                title={isAr ? 'تحديث الحالة' : 'Refresh status'}
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div
              className={`p-2 rounded-lg border ${
                phase === 'pushing'
                  ? 'border-sky-300 bg-sky-50 text-sky-900 font-semibold'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold'
              }`}
            >
              {isAr ? '1. رفع الكود' : '1. Push Source'}
            </div>
            <div
              className={`p-2 rounded-lg border ${
                phase === 'ready'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold'
                  : phase === 'building'
                  ? 'border-sky-300 bg-sky-50 text-sky-900 font-semibold'
                  : 'border-slate-200 bg-white text-slate-500'
              }`}
            >
              {isAr ? '2. بناء وتوقيع APK' : '2. Sign APK'}
            </div>
            <div
              className={`p-2 rounded-lg border ${
                phase === 'ready'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-bold'
                  : 'border-slate-200 bg-white text-slate-500'
              }`}
            >
              {isAr ? '3. جاهز للتثبيت' : '3. Ready APK'}
            </div>
          </div>

          {statusSnap?.apkDownloadUrl && isTrustedGitHubUrl(statusSnap.apkDownloadUrl) ? (
            <div className="space-y-2 pt-1">
              <a
                href={statusSnap.apkDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>
                  {isAr
                    ? `تنزيل ${statusSnap.apkName || 'pc-master-ready.apk'}`
                    : `Download ${statusSnap.apkName || 'pc-master-ready.apk'}`}
                </span>
                {formattedApkSizeMb && (
                  <span className="tabular-nums opacity-90">({formattedApkSizeMb} MB)</span>
                )}
              </a>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {isAr ? 'موقّع بشهادة وجاهز للتثبيت المباشر' : 'Signed & ready to install'}
                  </span>
                </span>
                {statusSnap.releasePageUrl &&
                  isTrustedGitHubUrl(statusSnap.releasePageUrl) && (
                    <a
                      href={statusSnap.releasePageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-700 font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <span>{statusSnap.releaseTag || 'Release'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 pt-1">
              <span>
                {isAr
                  ? 'يستغرق البناء السحابي عادةً من 2 إلى 4 دقائق.'
                  : 'Cloud build typically completes in 2–4 minutes.'}
              </span>
              <a
                href={statusSnap?.runUrl || resolvedTarget.actionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-700 font-semibold hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>{isAr ? 'متابعة على GitHub' : 'View Actions Log'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      )}

      {/* Optional CLI fallback for desktop users */}
      <div className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-700">
            {isAr
              ? 'بديل يدوي عبر الطرفية (اختياري):'
              : 'Manual terminal push alternative:'}
          </span>
          <button
            type="button"
            onClick={handleCopyCli}
            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Copy className="w-3 h-3" />
            <span>{copiedCli ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ الأوامر' : 'Copy'}</span>
          </button>
        </div>
        <pre
          dir="ltr"
          className="text-[10px] font-mono bg-slate-900 text-slate-100 p-2.5 rounded-lg overflow-x-auto leading-relaxed"
        >
          {manualGitSnippet}
        </pre>
      </div>
    </div>
  );
};
