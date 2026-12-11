import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Cloud,
  FileAudio,
  FileVideo,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  ListMusic,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  PictureInPicture2,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { AudioEngine } from '../core/AudioEngine';
import {
  classifyMediaExtension,
  formatBytes,
  getDriveMountInfos,
  loadPersistentVaultIntoRegistry,
  mountDriveWithFileList,
  realMediaRegistry,
  RealMediaQueueEntry,
  reauthorizeAllPromptDrives,
  removeVaultMediaItem,
  saveFilesToPersistentVault,
  scanAllMountedDrivesMedia,
  subscribeRealDrives,
} from '../core/RealStorageBridge';
import {
  ensureAndroidStoragePermissions,
  getAndroidStorageStatus,
  isNativeCapacitorAndroid,
  requestAndroidAllFilesAccess,
} from '../core/CapacitorNativeBridge';
import { ROOT_IDS } from '../core/FileSystemEngine';
import { DriveLetter } from '../types/simulation';

interface MediaPlayerAppProps {
  initialMediaId?: string;
  initialRealMediaKey?: string;
  winId?: string;
  isWindowMaximized?: boolean;
}

type MediaCategoryFilter = 'all' | 'video' | 'audio' | 'image';

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MediaPlayerApp: React.FC<MediaPlayerAppProps> = ({
  initialMediaId,
  initialRealMediaKey,
  winId,
  isWindowMaximized,
}) => {
  const language = useSimulatorStore((s) => s.language);
  const vfs = useSimulatorStore((s) => s.vfs);
  const volume = useSimulatorStore((s) => s.hardware.volume);
  const isMuted = useSimulatorStore((s) => s.hardware.isMuted);
  const setVolume = useSimulatorStore((s) => s.setVolume);
  const toggleMute = useSimulatorStore((s) => s.toggleMute);
  const markMediaPlayed = useSimulatorStore((s) => s.markMediaPlayed);
  const openApp = useSimulatorStore((s) => s.openApp);
  const setWindowMaximized = useSimulatorStore((s) => s.setWindowMaximized);
  const showToast = useSimulatorStore((s) => s.showToast);

  const vfsMediaItems = useMemo(
    () =>
      Object.values(vfs).filter(
        (n) => n.type === 'video' || n.type === 'audio' || n.type === 'image',
      ),
    [vfs],
  );

  const [realQueue, setRealQueue] = useState<RealMediaQueueEntry[]>(() =>
    realMediaRegistry.getQueue(),
  );
  const [promptDrives, setPromptDrives] = useState<DriveLetter[]>([]);
  const [mountedDrives, setMountedDrives] = useState<DriveLetter[]>([]);
  const [scanningDrives, setScanningDrives] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<MediaCategoryFilter>('all');
  const [showLibrary, setShowLibrary] = useState(true);

  const [selectedSource, setSelectedSource] = useState<{
    kind: 'real' | 'vfs';
    id: string;
  }>(() => {
    const regActive = initialRealMediaKey || realMediaRegistry.getActiveKey();
    if (regActive && realMediaRegistry.getQueue().some((q) => q.key === regActive)) {
      return { kind: 'real', id: regActive };
    }
    if (initialMediaId && vfs[initialMediaId]) {
      return { kind: 'vfs', id: initialMediaId };
    }
    if (realMediaRegistry.getQueue().length > 0) {
      return { kind: 'real', id: realMediaRegistry.getQueue()[0].key };
    }
    return { kind: 'vfs', id: vfsMediaItems[0]?.id || '' };
  });

  const [realObjectUrl, setRealObjectUrl] = useState<string | null>(null);
  const [realLoadError, setRealLoadError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [playerBrightness, setPlayerBrightness] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFrostedBlur, setIsFrostedBlur] = useState(false);
  const [isFloatingMini, setIsFloatingMini] = useState(false);
  const [dragHover, setDragHover] = useState(false);
  const [androidStorageBanner, setAndroidStorageBanner] = useState<{
    showMediaBtn: boolean;
    showAllFilesBtn: boolean;
  } | null>(null);

  const rootContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const prevWinMaximizedRef = useRef<boolean>(false);

  const checkAndroidAccess = useCallback(async () => {
    if (!isNativeCapacitorAndroid()) return;
    const status = await getAndroidStorageStatus();
    if (!status) return;
    if (!status.hasMediaAccess || !status.hasAllFilesAccess) {
      setAndroidStorageBanner({
        showMediaBtn: !status.hasMediaAccess,
        showAllFilesBtn: !status.hasAllFilesAccess,
      });
    } else {
      setAndroidStorageBanner(null);
    }
  }, []);

  const runDriveMediaScan = useCallback(async (notifyIfFound = false) => {
    setScanningDrives(true);
    try {
      const res = await scanAllMountedDrivesMedia();
      setPromptDrives(res.promptDrives);
      setMountedDrives(res.mountedDrives);
      if (res.items.length > 0 && !realMediaRegistry.getActiveKey()) {
        realMediaRegistry.setActiveKey(res.items[0].key);
        setSelectedSource({ kind: 'real', id: res.items[0].key });
      }
      await checkAndroidAccess();
      if (notifyIfFound) {
        showToast(
          language === 'ar'
            ? res.items.length > 0
              ? `تم العثور على ${res.items.length} ملف وسائط وصور في الهاتف والأقراص.`
              : 'لم يتم العثور على ملفات فيديو أو صوت أو صور في الأقراص المركبة.'
            : res.items.length > 0
            ? `Found ${res.items.length} media & photo files across device storage & drives.`
            : 'No video, audio, or photo files found in mounted drives.',
          res.items.length > 0 ? 'success' : 'info',
        );
      }
    } finally {
      setScanningDrives(false);
    }
  }, [checkAndroidAccess, language, showToast]);

  // Automatically load internal laptop vault + mounted C/D/E/F + Capacitor Android native MediaStore
  useEffect(() => {
    void loadPersistentVaultIntoRegistry().then(() => runDriveMediaScan(false));
    const unsubDrives = subscribeRealDrives(() => {
      void runDriveMediaScan(false);
    });
    return unsubDrives;
  }, [runDriveMediaScan]);

  useEffect(() => {
    const unsub = realMediaRegistry.subscribe(() => {
      const nextQueue = realMediaRegistry.getQueue();
      setRealQueue([...nextQueue]);
      const nextActive = realMediaRegistry.getActiveKey();
      if (nextActive) {
        setSelectedSource({ kind: 'real', id: nextActive });
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (initialRealMediaKey) {
      setSelectedSource({ kind: 'real', id: initialRealMediaKey });
    } else if (initialMediaId && vfs[initialMediaId]) {
      setSelectedSource({ kind: 'vfs', id: initialMediaId });
    }
  }, [initialMediaId, initialRealMediaKey, vfs]);

  // Filtered counts and items by category tab (All / Video / Audio / Image)
  const counts = useMemo(() => {
    const allItems = [
      ...realQueue.map((r) => r.kind),
      ...vfsMediaItems.map((v) => v.type as 'video' | 'audio' | 'image'),
    ];
    return {
      all: allItems.length,
      video: allItems.filter((k) => k === 'video').length,
      audio: allItems.filter((k) => k === 'audio').length,
      image: allItems.filter((k) => k === 'image').length,
    };
  }, [realQueue, vfsMediaItems]);

  const filteredRealQueue = useMemo(
    () =>
      categoryFilter === 'all'
        ? realQueue
        : realQueue.filter((item) => item.kind === categoryFilter),
    [categoryFilter, realQueue],
  );

  const filteredVfsItems = useMemo(
    () =>
      categoryFilter === 'all'
        ? vfsMediaItems
        : vfsMediaItems.filter((item) => item.type === categoryFilter),
    [categoryFilter, vfsMediaItems],
  );

  const activeRealItem =
    selectedSource.kind === 'real'
      ? realQueue.find((r) => r.key === selectedSource.id) || null
      : null;
  const activeVfsItem =
    selectedSource.kind === 'vfs'
      ? vfs[selectedSource.id] || vfsMediaItems[0] || null
      : null;

  // Load direct streaming URL (for Android native files) or ObjectURL for browser media
  useEffect(() => {
    let cancelled = false;

    const cleanupPrevUrl = () => {
      if (activeObjectUrlRef.current && activeObjectUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
      activeObjectUrlRef.current = null;
    };

    if (!activeRealItem) {
      cleanupPrevUrl();
      setRealObjectUrl(null);
      setRealLoadError(null);
      return;
    }

    setRealLoadError(null);
    setProgress(0);
    setCurrentTime(0);
    setDuration(0);

    const resolvePlayable = async () => {
      if (activeRealItem.getMediaUrl) {
        try {
          const directUrl = await activeRealItem.getMediaUrl();
          if (directUrl) return directUrl;
        } catch {
          // Fall through to getFile()
        }
      }
      const file = await activeRealItem.getFile();
      return URL.createObjectURL(file);
    };

    resolvePlayable()
      .then((url) => {
        if (cancelled) {
          if (url.startsWith('blob:')) URL.revokeObjectURL(url);
          return;
        }
        cleanupPrevUrl();
        activeObjectUrlRef.current = url;
        setRealObjectUrl(url);
        setIsPlaying(activeRealItem.kind !== 'image');
        markMediaPlayed();
      })
      .catch((err) => {
        if (cancelled) return;
        setRealLoadError(
          err instanceof Error ? err.message : 'Failed to open media file',
        );
      });

    return () => {
      cancelled = true;
      cleanupPrevUrl();
    };
  }, [activeRealItem, markMediaPlayed]);

  useEffect(() => {
    return () => {
      AudioEngine.stopAmbientTrack();
      if (activeObjectUrlRef.current && activeObjectUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
      activeObjectUrlRef.current = null;
    };
  }, []);

  // Sync volume & mute to native <video> / <audio> elements
  useEffect(() => {
    const mediaEl = videoElRef.current || audioElRef.current;
    if (!mediaEl) return;
    mediaEl.volume = Math.max(0, Math.min(1, volume / 100));
    mediaEl.muted = isMuted;
    mediaEl.playbackRate = playbackRate;
  }, [isMuted, playbackRate, realObjectUrl, volume]);

  // VFS virtual synth fallback playback
  useEffect(() => {
    if (activeRealItem) {
      AudioEngine.stopAmbientTrack();
      return;
    }
    if (!isPlaying || activeVfsItem?.type === 'image') {
      AudioEngine.stopAmbientTrack();
      return;
    }

    markMediaPlayed();
    if (activeVfsItem?.type === 'audio' || activeVfsItem?.type === 'video') {
      AudioEngine.startAmbientTrack(activeVfsItem.type === 'video' ? 0 : 1);
    }

    const timer = window.setInterval(() => {
      setProgress((prev) => (prev >= 100 ? 0 : prev + 2));
    }, 300);

    return () => {
      window.clearInterval(timer);
      AudioEngine.stopAmbientTrack();
    };
  }, [activeRealItem, activeVfsItem?.type, isPlaying, markMediaPlayed]);

  // Procedural Canvas Visualizer for built-in VFS Audio/Video items
  useEffect(() => {
    if (activeRealItem) return;
    const canvas = canvasRef.current;
    if (!canvas || activeVfsItem?.type === 'image') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let phase = 0;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#0B1220';
      ctx.fillRect(0, 0, w, h);

      const bars = 24;
      const barW = (w - 80) / bars;
      for (let i = 0; i < bars; i++) {
        const amp = isPlaying
          ? 24 + Math.abs(Math.sin(phase + i * 0.45)) * 75
          : 18;
        ctx.fillStyle = i % 2 === 0 ? '#0284C7' : '#38BDF8';
        ctx.fillRect(40 + i * barW, h / 2 - amp / 2, barW - 4, amp);
      }

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(activeVfsItem?.name || 'PC MASTER Media', w / 2, h - 22);

      if (isPlaying) {
        phase += 0.08;
        animId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(animId);
  }, [activeRealItem, activeVfsItem?.name, activeVfsItem?.type, isPlaying]);

  const handleTogglePlay = () => {
    if (activeRealItem?.kind === 'image' || (!activeRealItem && activeVfsItem?.type === 'image')) {
      return;
    }
    if (activeRealItem && (activeRealItem.kind === 'video' || activeRealItem.kind === 'audio')) {
      const el =
        activeRealItem.kind === 'video' ? videoElRef.current : audioElRef.current;
      if (!el) return;
      if (el.paused) {
        void el.play().then(() => {
          setIsPlaying(true);
          markMediaPlayed();
        });
      } else {
        el.pause();
        setIsPlaying(false);
      }
      return;
    }
    setIsPlaying((v) => !v);
  };

  const handleSeek = (nextPct: number) => {
    const clamped = Math.max(0, Math.min(100, nextPct));
    setProgress(clamped);
    const el = videoElRef.current || audioElRef.current;
    if (activeRealItem && el && Number.isFinite(el.duration) && el.duration > 0) {
      el.currentTime = (clamped / 100) * el.duration;
      setCurrentTime(el.currentTime);
    }
  };

  const handleSkipSeconds = (deltaSec: number) => {
    const el = videoElRef.current || audioElRef.current;
    if (activeRealItem && el && Number.isFinite(el.duration) && el.duration > 0) {
      const next = Math.max(0, Math.min(el.duration, el.currentTime + deltaSec));
      el.currentTime = next;
      setCurrentTime(next);
      setProgress(Math.round((next / el.duration) * 100));
    } else {
      setProgress((prev) => Math.max(0, Math.min(100, prev + (deltaSec > 0 ? 10 : -10))));
    }
  };

  // Strictly contained fullscreen inside the Media Player & Simulated Laptop Screen ONLY
  // Never invokes native phone/browser document.requestFullscreen() so users can never get trapped.
  const handleToggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (winId) {
        if (next) {
          prevWinMaximizedRef.current = Boolean(isWindowMaximized);
          setWindowMaximized(winId, true);
        } else if (!prevWinMaximizedRef.current) {
          setWindowMaximized(winId, false);
        }
      }
      return next;
    });
  }, [isWindowMaximized, setWindowMaximized, winId]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleToggleFullscreen();
      }
    };
    const onContainedBack = (e: Event) => {
      const activeWinId = useSimulatorStore.getState().desktop.activeWindowId;
      if (winId && activeWinId !== winId) return;
      e.preventDefault();
      handleToggleFullscreen();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pcmaster:contained-back', onContainedBack);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pcmaster:contained-back', onContainedBack);
    };
  }, [handleToggleFullscreen, isFullscreen, winId]);

  const loadFilesIntoQueue = async (files: File[], isFromFolder = false) => {
    if (files.length === 0) return;

    const infos = getDriveMountInfos();
    const targetDrive: DriveLetter =
      infos.E.mode === 'none'
        ? 'E'
        : infos.F.mode === 'none'
        ? 'F'
        : infos.D.mode === 'none'
        ? 'D'
        : 'E';

    // If picked via folder picker, also mount on an available media drive (E:, D:, F:, C:) so it persists in Explorer
    if (isFromFolder) {
      mountDriveWithFileList(targetDrive, files);
    }

    const mediaOnly = files
      .map((file) => ({
        file,
        cat: classifyMediaExtension(file.name, file.type),
      }))
      .filter((x) => x.cat === 'video' || x.cat === 'audio' || x.cat === 'image');

    if (mediaOnly.length === 0) {
      showToast(
        language === 'ar'
          ? 'لم يحتوي الاختيار على ملفات فيديو أو موسيقى أو صور مدعومة.'
          : 'No supported video, audio, or photo files were found in selection.',
        'warn',
      );
      return;
    }

    // Save <=150MB files permanently into laptop internal IndexedDB vault so user never needs chooser again
    const vaultRes = await saveFilesToPersistentVault(
      targetDrive,
      mediaOnly.map((m) => m.file),
    );

    if (vaultRes.entries.length > 0) {
      realMediaRegistry.setActiveKey(vaultRes.entries[0].key);
      setSelectedSource({ kind: 'real', id: vaultRes.entries[0].key });
    } else if (!isFromFolder) {
      const entries: RealMediaQueueEntry[] = mediaOnly.map(({ file, cat }, idx) => ({
        key: `direct_${Date.now()}_${idx}_${file.name}`,
        name: file.name,
        sizeBytes: file.size,
        sizeLabel: formatBytes(file.size),
        mimeType: file.type,
        kind: cat as 'video' | 'audio' | 'image',
        source: 'direct',
        getFile: async () => file,
      }));
      realMediaRegistry.appendItems(entries, true);
      setSelectedSource({ kind: 'real', id: entries[0].key });
    }

    showToast(
      language === 'ar'
        ? vaultRes.savedCount > 0
          ? `تم حفظ ${vaultRes.savedCount} ملف داخل ذاكرة اللابتوب الداخلية للأبد.`
          : `تم تحميل ${mediaOnly.length} ملف بنجاح.`
        : vaultRes.savedCount > 0
        ? `Saved ${vaultRes.savedCount} file(s) permanently inside the laptop's internal gallery.`
        : `Loaded ${mediaOnly.length} media & photo files successfully.`,
      'success',
    );
  };

  const handlePickDeviceMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    void loadFilesIntoQueue(files, false);
    e.target.value = '';
  };

  const handlePickDeviceFolder = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    void loadFilesIntoQueue(files, true);
    e.target.value = '';
  };

  const handleReauthorizeDrives = async () => {
    const granted = await reauthorizeAllPromptDrives();
    await runDriveMediaScan(true);
    if (granted.length === 0) {
      showToast(
        language === 'ar'
          ? 'يمكنك اختيار المجلدات مباشرة من زر "مجلد وسائط" أو ربط الأقراص.'
          : 'You can pick folders directly using Folder Picker or Drives.',
        'info',
      );
    }
  };

  const stepPlaylist = (delta: number) => {
    if (selectedSource.kind === 'real' && filteredRealQueue.length > 0) {
      const idx = filteredRealQueue.findIndex((r) => r.key === selectedSource.id);
      const nextIdx =
        (Math.max(0, idx) + delta + filteredRealQueue.length) % filteredRealQueue.length;
      const next = filteredRealQueue[nextIdx];
      realMediaRegistry.setActiveKey(next.key);
      setSelectedSource({ kind: 'real', id: next.key });
      return;
    }
    if (filteredVfsItems.length > 0) {
      const idx = filteredVfsItems.findIndex((v) => v.id === activeVfsItem?.id);
      const nextIdx =
        (Math.max(0, idx) + delta + filteredVfsItems.length) % filteredVfsItems.length;
      setSelectedSource({ kind: 'vfs', id: filteredVfsItems[nextIdx].id });
      setProgress(0);
    }
  };

  const activeTitle = activeRealItem?.name || activeVfsItem?.name || 'PC MASTER Media';
  const activeMeta = activeRealItem
    ? `${activeRealItem.drive ? `${activeRealItem.drive}:\\ · ` : ''}${activeRealItem.sizeLabel}`
    : activeVfsItem?.sizeLabel || '';

  return (
    <div
      ref={rootContainerRef}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          setDragHover(true);
        }
      }}
      onDragLeave={() => setDragHover(false)}
      onDrop={(e) => {
        setDragHover(false);
        const files = Array.from(e.dataTransfer?.files || []);
        if (files.length > 0) {
          e.preventDefault();
          loadFilesIntoQueue(files, false);
        }
      }}
      className={`h-full flex flex-col bg-slate-950 text-slate-100 text-xs overflow-hidden ${
        isFullscreen ? 'absolute inset-0 z-30' : 'relative'
      } ${dragHover ? 'ring-2 ring-sky-400' : ''}`}
    >
      {/* Top Action Header (collapsed when expanded inside laptop stage) */}
      {!isFullscreen && (
      <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {activeRealItem?.kind === 'video' || (!activeRealItem && activeVfsItem?.type === 'video') ? (
            <FileVideo className="w-4 h-4 text-sky-400 shrink-0" />
          ) : activeRealItem?.kind === 'image' || (!activeRealItem && activeVfsItem?.type === 'image') ? (
            <ImageIcon className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <FileAudio className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="font-semibold text-white truncate max-w-[160px] sm:max-w-[200px]">
            {activeTitle}
          </span>
          {activeMeta && (
            <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
              · {activeMeta}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="video/*,audio/*,image/*,.mkv,.avi,.mov,.mp4,.mp3,.flac,.wav,.m4a,.ogg,.3gp"
            onChange={handlePickDeviceMedia}
            className="hidden"
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            webkitdirectory=""
            onChange={handlePickDeviceFolder}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="px-2 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium flex items-center gap-1"
            title={language === 'ar' ? 'استيراد مجلد لحفظه داخل ذاكرة اللابتوب' : 'Import & save folder into laptop gallery'}
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'استيراد مجلد' : 'Import Folder'}</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-medium flex items-center gap-1"
            title={language === 'ar' ? 'إضافة ملفات للذاكرة الداخلية للابتوب' : 'Add files to internal gallery'}
          >
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            <span>{language === 'ar' ? 'إضافة ملفات' : 'Add Files'}</span>
          </button>
          <button
            type="button"
            onClick={() => void runDriveMediaScan(true)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
            title={language === 'ar' ? 'مسح أقراص C/D/E/F الآن' : 'Rescan C/D/E/F drives'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanningDrives ? 'animate-spin text-sky-400' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => openApp('explorer', { folderId: ROOT_IDS.THIS_PC })}
            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center gap-1"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>{language === 'ar' ? 'الأقراص' : 'Drives'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsFrostedBlur((v) => !v)}
            className={`px-2 py-1 rounded-lg border flex items-center gap-1 ${
              isFrostedBlur
                ? 'bg-indigo-600/35 border-indigo-400 text-indigo-100'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title={language === 'ar' ? 'وضع غائم سينمائي' : 'Frosted Blur Cinema'}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'غائم' : 'Blur'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsFloatingMini((v) => !v);
              setShowLibrary((prev) => (isFloatingMini ? true : prev));
            }}
            className={`px-2 py-1 rounded-lg border flex items-center gap-1 ${
              isFloatingMini
                ? 'bg-sky-600/30 border-sky-400 text-sky-200'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title={language === 'ar' ? 'نافذة عائمة مصغّرة' : 'Floating Mini View'}
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'عائم' : 'Mini'}</span>
          </button>
          {!isFullscreen && !isFloatingMini && (
            <button
              type="button"
              onClick={() => setShowLibrary((v) => !v)}
              className={`px-2 py-1 rounded-lg border flex items-center gap-1 ${
                showLibrary
                  ? 'bg-sky-600/20 border-sky-500 text-sky-300'
                  : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
              title={language === 'ar' ? 'إظهار/إخفاء المكتبة' : 'Toggle Media Library'}
            >
              <ListMusic className="w-3.5 h-3.5" />
              <span className="tabular-nums">{counts.all}</span>
            </button>
          )}
        </div>
      </div>
      )}

      {/* Category Filter Tabs Strip */}
      {!isFullscreen && (
      <div className="px-3 py-1.5 bg-slate-900/70 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 flex-wrap">
          {(
            [
              { id: 'all', ar: 'الكل', en: 'All', count: counts.all },
              { id: 'video', ar: 'الفيديوهات', en: 'Videos', count: counts.video },
              { id: 'audio', ar: 'الموسيقى', en: 'Music', count: counts.audio },
              { id: 'image', ar: 'الصور', en: 'Photos', count: counts.image },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setCategoryFilter(tab.id);
                setShowLibrary(true);
              }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1.5 transition-colors ${
                categoryFilter === tab.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span>{language === 'ar' ? tab.ar : tab.en}</span>
              <span className="text-[10px] opacity-80 tabular-nums">({tab.count})</span>
            </button>
          ))}
        </div>

        {mountedDrives.length > 0 && (
          <span className="text-[10px] text-emerald-400 tabular-nums">
            {language === 'ar'
              ? `الذاكرة ممسوحة: ${mountedDrives.map((d) => `${d}:`).join(' · ')}`
              : `Scanned: ${mountedDrives.map((d) => `${d}:`).join(' · ')}`}
          </span>
        )}
      </div>
      )}

      {/* Android native automatic storage permission prompt when needed */}
      {!isFullscreen && androidStorageBanner && (
        <div className="px-3 py-2 bg-sky-950/70 border-b border-sky-700/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-sky-100">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
            <span>
              {language === 'ar'
                ? 'اسمح لتطبيق اللابتوب بالوصول التلقائي إلى تخزين الهاتف لعرض الفيديوهات والصور والموسيقى فوراً.'
                : 'Allow full phone storage access to auto-display all videos, music, and photos.'}
            </span>
          </span>
          <div className="flex items-center gap-1.5">
            {androidStorageBanner.showMediaBtn && (
              <button
                type="button"
                onClick={async () => {
                  await ensureAndroidStoragePermissions();
                  await runDriveMediaScan(true);
                }}
                className="px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-500 text-white font-semibold"
              >
                {language === 'ar' ? 'السماح بالوسائط' : 'Allow Media'}
              </button>
            )}
            {androidStorageBanner.showAllFilesBtn && (
              <button
                type="button"
                onClick={async () => {
                  await requestAndroidAllFilesAccess();
                  await runDriveMediaScan(true);
                }}
                className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                {language === 'ar' ? 'السماح الكامل بالملفات' : 'Full File Access'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Re-authorize banner when previously linked FSA drives need one click after reload */}
      {!isFullscreen && promptDrives.length > 0 && (
        <div className="px-3 py-2 bg-amber-950/60 border-b border-amber-700/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-200">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {language === 'ar'
                ? `الأقراص (${promptDrives.join('، ')}) مربوطة مسبقاً وتحتاج ضغطة لتفعيل القراءة وعرض ملفاتها.`
                : `Linked drives (${promptDrives.join(', ')}) need one click to re-enable media access.`}
            </span>
          </span>
          <button
            type="button"
            onClick={() => void handleReauthorizeDrives()}
            className="px-3 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
          >
            {language === 'ar' ? 'تفعيل وعرض الملفات' : 'Unlock & Scan'}
          </button>
        </div>
      )}

      {/* Main Stage + Categorized Library Sidebar */}
      <div className="flex-1 flex min-h-0 relative">
        <div
          onClick={handleTogglePlay}
          onDoubleClick={handleToggleFullscreen}
          style={{ filter: `brightness(${playerBrightness}%)` }}
          className={`flex-1 flex flex-col items-center justify-center p-3 relative min-w-0 cursor-pointer transition-all ${
            isFrostedBlur
              ? 'bg-gradient-to-br from-slate-900/80 via-indigo-950/60 to-slate-950/90 backdrop-blur-2xl'
              : 'bg-[#070B11]'
          }`}
        >
          {/* Persistent Visible Back/Minimize Bar when Fullscreen Inside Laptop */}
          {isFullscreen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-2.5 inset-x-3 z-30 flex items-center justify-between gap-2 pointer-events-none"
            >
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="pointer-events-auto min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-white/25 text-white font-semibold flex items-center gap-1.5 shadow-lg"
              >
                <ArrowLeft className="w-4 h-4 text-sky-400" />
                <span>{language === 'ar' ? 'رجوع / تصغير الشاشة' : 'Back / Exit Expand'}</span>
              </button>
              <span className="pointer-events-auto px-2.5 py-1 rounded-lg bg-slate-900/80 border border-white/15 text-[11px] text-slate-200 truncate max-w-[200px]">
                {activeTitle}
              </span>
            </div>
          )}
          {isFrostedBlur && (
            <div className="pointer-events-none absolute inset-4 rounded-2xl bg-sky-400/10 blur-2xl" />
          )}
          <div
            className={`relative z-10 w-full h-full flex items-center justify-center transition-all ${
              isFloatingMini ? 'max-w-[78%] max-h-[78%] rounded-2xl shadow-2xl border border-white/20 bg-black/75 p-2' : ''
            } ${
              isFrostedBlur ? 'rounded-2xl backdrop-blur-xl bg-white/5 ring-1 ring-white/20 p-2' : ''
            }`}
          >
          {realLoadError ? (
            <div className="text-center text-amber-300 p-4 max-w-sm">
              {realLoadError}
            </div>
          ) : activeRealItem && realObjectUrl ? (
            activeRealItem.kind === 'video' ? (
              <video
                ref={videoElRef}
                src={realObjectUrl}
                autoPlay
                playsInline
                onPlay={() => {
                  setIsPlaying(true);
                  markMediaPlayed();
                }}
                onPause={() => setIsPlaying(false)}
                onEnded={() => stepPlaylist(1)}
                onLoadedMetadata={(e) => {
                  setDuration(e.currentTarget.duration || 0);
                }}
                onTimeUpdate={(e) => {
                  const cur = e.currentTarget.currentTime;
                  const dur = e.currentTarget.duration || 0;
                  setCurrentTime(cur);
                  setDuration(dur);
                  if (dur > 0) setProgress(Math.round((cur / dur) * 100));
                }}
                className="w-full h-full max-h-full rounded-lg object-contain bg-black border border-slate-800"
              />
            ) : activeRealItem.kind === 'audio' ? (
              <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900/90 p-6 flex flex-col items-center gap-3 text-center">
                <div className="w-14 h-14 rounded-xl bg-sky-600/20 border border-sky-500/40 flex items-center justify-center">
                  <Music className="w-7 h-7 text-sky-400" />
                </div>
                <div className="font-semibold text-sm text-white truncate max-w-full">
                  {activeRealItem.name}
                </div>
                <div className="text-[11px] text-slate-400 tabular-nums">
                  {activeRealItem.sizeLabel} · {formatDuration(currentTime)} /{' '}
                  {formatDuration(duration)}
                </div>
                <audio
                  ref={audioElRef}
                  src={realObjectUrl}
                  autoPlay
                  onPlay={() => {
                    setIsPlaying(true);
                    markMediaPlayed();
                  }}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => stepPlaylist(1)}
                  onLoadedMetadata={(e) => {
                    setDuration(e.currentTarget.duration || 0);
                  }}
                  onTimeUpdate={(e) => {
                    const cur = e.currentTarget.currentTime;
                    const dur = e.currentTarget.duration || 0;
                    setCurrentTime(cur);
                    setDuration(dur);
                    if (dur > 0) setProgress(Math.round((cur / dur) * 100));
                  }}
                />
              </div>
            ) : (
              <img
                src={realObjectUrl}
                alt={activeRealItem.name}
                className="max-h-full max-w-full rounded-lg object-contain border border-slate-800"
              />
            )
          ) : activeVfsItem?.type === 'image' && activeVfsItem.imageSrc ? (
            <img
              src={activeVfsItem.imageSrc}
              alt={activeVfsItem.name}
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full rounded-lg object-contain border border-slate-800"
            />
          ) : (
            <canvas
              ref={canvasRef}
              width={480}
              height={240}
              className="w-full max-w-md rounded-xl border border-slate-800"
            />
          )}
          </div>
        </div>

        {/* Categorized Library Sidebar */}
        {!isFullscreen && !isFloatingMini && showLibrary && (
          <div className="w-56 sm:w-64 border-s border-slate-800 bg-slate-900 p-2.5 space-y-3 overflow-y-auto os-scroll shrink-0">
            {/* Internal Laptop Vault, Native Android & C/D/E/F Drives */}
            <div className="space-y-1.5">
              <div className="font-semibold text-sky-400 px-1 pb-1 border-b border-slate-800 flex items-center justify-between">
                <span>
                  {language === 'ar'
                    ? `معرض اللابتوب والذاكرة (${filteredRealQueue.length})`
                    : `Laptop Internal Gallery (${filteredRealQueue.length})`}
                </span>
              </div>

              {filteredRealQueue.length === 0 ? (
                <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2 text-[11px] text-slate-400">
                  <p className="leading-relaxed">
                    {realQueue.length === 0
                      ? language === 'ar'
                        ? 'اسحب الملفات هنا أو استورد مجلد وسائط ليُحفظ دائماً داخل ذاكرة اللابتوب بدون اختيار متكرر.'
                        : 'Drop files here or import a folder once to keep media stored inside the laptop permanently.'
                      : language === 'ar'
                      ? 'لا توجد ملفات مطابقة لهذا التصنيف في الذاكرة الداخلية أو الأقراص.'
                      : 'No matching files in this category.'}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-medium"
                    >
                      {language === 'ar' ? 'إضافة ملفات' : 'Add Files'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openApp('explorer', { folderId: ROOT_IDS.THIS_PC })}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                    >
                      {language === 'ar' ? 'أقراص C/D/E/F' : 'Drives'}
                    </button>
                  </div>
                </div>
              ) : (
                filteredRealQueue.map((item) => {
                  const active =
                    selectedSource.kind === 'real' && selectedSource.id === item.key;
                  const Icon =
                    item.kind === 'video'
                      ? FileVideo
                      : item.kind === 'image'
                      ? ImageIcon
                      : Music;
                  return (
                    <div
                      key={item.key}
                      className={`w-full px-2 py-1.5 rounded-lg flex items-center gap-1.5 ${
                        active
                          ? 'bg-sky-600 text-white'
                          : 'hover:bg-slate-800 text-slate-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          realMediaRegistry.setActiveKey(item.key);
                          setSelectedSource({ kind: 'real', id: item.key });
                        }}
                        className="flex-1 min-w-0 text-start flex items-center gap-2"
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{item.name}</div>
                          <div className="text-[10px] opacity-75 tabular-nums">
                            {item.source === 'vault'
                              ? language === 'ar'
                                ? 'ذاكرة اللابتوب · '
                                : 'Internal · '
                              : item.drive
                              ? `${item.drive}:\\ · `
                              : ''}
                            {item.sizeLabel}
                          </div>
                        </div>
                      </button>
                      {item.source === 'vault' && (
                        <button
                          type="button"
                          onClick={() => void removeVaultMediaItem(item.key)}
                          className={`p-1 rounded hover:bg-black/25 shrink-0 ${
                            active ? 'text-white/90' : 'text-slate-400 hover:text-red-400'
                          }`}
                          title={language === 'ar' ? 'إزالة من الذاكرة الداخلية' : 'Remove from internal gallery'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Built-in Training Media & Photos Section */}
            <div className="space-y-1">
              <div className="font-semibold text-slate-300 px-1 pb-1 border-b border-slate-800">
                {language === 'ar'
                  ? `مكتبة التدريب (${filteredVfsItems.length})`
                  : `Training Library (${filteredVfsItems.length})`}
              </div>
              {filteredVfsItems.map((item) => {
                const active =
                  selectedSource.kind === 'vfs' && activeVfsItem?.id === item.id;
                const Icon =
                  item.type === 'video'
                    ? FileVideo
                    : item.type === 'image'
                    ? ImageIcon
                    : Music;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedSource({ kind: 'vfs', id: item.id });
                      setProgress(0);
                      setIsPlaying(item.type !== 'image');
                    }}
                    className={`w-full px-2 py-1.5 rounded-lg text-start flex items-center gap-2 ${
                      active
                        ? 'bg-sky-600 text-white'
                        : 'hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    {item.type === 'image' && item.imageSrc ? (
                      <img
                        src={item.imageSrc}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-5 h-5 rounded object-cover shrink-0 border border-white/15"
                      />
                    ) : (
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{item.name}</div>
                      <div className="text-[10px] opacity-70 tabular-nums">
                        {item.sizeLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Transport Controls */}
      <div
        dir="ltr"
        className="bg-slate-900 border-t border-slate-800 px-3.5 py-2.5 space-y-2"
      >
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
            {activeRealItem ? formatDuration(currentTime) : `${progress}%`}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={progress}
            onChange={(e) => handleSeek(Number(e.target.value))}
            className="flex-1 accent-sky-500 cursor-pointer"
            aria-label="Seek media"
          />
          {activeRealItem && (
            <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
              {formatDuration(duration)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepPlaylist(-1)}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300"
              title={language === 'ar' ? 'السابق' : 'Previous'}
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleSkipSeconds(-10)}
              className="px-1.5 py-1 rounded-lg hover:bg-slate-800 text-slate-300 flex items-center gap-0.5 text-[10px] tabular-nums"
              title={language === 'ar' ? 'تأخير 10 ثوانٍ' : 'Rewind 10s'}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>10</span>
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium flex items-center gap-1.5"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>
                {isPlaying
                  ? language === 'ar'
                    ? 'إيقاف'
                    : 'Pause'
                  : language === 'ar'
                  ? 'تشغيل'
                  : 'Play'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSkipSeconds(10)}
              className="px-1.5 py-1 rounded-lg hover:bg-slate-800 text-slate-300 flex items-center gap-0.5 text-[10px] tabular-nums"
              title={language === 'ar' ? 'تقديم 10 ثوانٍ' : 'Forward 10s'}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>10</span>
            </button>
            <button
              type="button"
              onClick={() => stepPlaylist(1)}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300"
              title={language === 'ar' ? 'التالي' : 'Next'}
            >
              <SkipForward className="w-4 h-4" />
            </button>

            {activeRealItem && activeRealItem.kind !== 'image' && (
              <select
                value={playbackRate}
                onChange={(e) => setPlaybackRate(Number(e.target.value))}
                className="ms-1 px-1.5 py-1 rounded bg-slate-800 border border-slate-700 text-[11px] text-slate-200 tabular-nums"
              >
                {[0.5, 1, 1.25, 1.5, 2].map((spd) => (
                  <option key={spd} value={spd}>
                    {spd}x
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Player Brightness Control */}
            <div className="flex items-center gap-1" title={language === 'ar' ? 'سطوع الشاشة' : 'Brightness'}>
              <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <input
                type="range"
                min={30}
                max={150}
                value={playerBrightness}
                onChange={(e) => setPlayerBrightness(Number(e.target.value))}
                className="w-16 accent-amber-400 cursor-pointer"
                aria-label="Player brightness"
              />
              <span className="text-[10px] text-slate-400 tabular-nums w-8">
                {playerBrightness}%
              </span>
            </div>

            {/* Volume Control */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleMute}
                className="p-1 rounded hover:bg-slate-800"
                title={language === 'ar' ? 'كتم / صوت' : 'Mute / Unmute'}
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4 text-red-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-slate-300" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-16 accent-sky-500 cursor-pointer"
                aria-label="Media volume"
              />
            </div>

            {/* Fullscreen */}
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="p-1.5 rounded hover:bg-slate-800 text-slate-300"
              title={language === 'ar' ? 'ملء الشاشة' : 'Fullscreen'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
