import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Mic,
  MicOff,
  Monitor,
  Pause,
  Play,
  Save,
  Smartphone,
  Square,
  User,
  Video,
  X,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { ROOT_IDS } from '../../core/FileSystemEngine';
import {
  isNativeAndroidScreenRecorderAvailable,
  isNativeCapacitorAndroid,
  pauseAndroidNativeScreenRecording,
  resumeAndroidNativeScreenRecording,
  startAndroidNativeScreenRecording,
  stopAndroidNativeScreenRecording,
} from '../../core/CapacitorNativeBridge';
import { saveFilesToPersistentVault } from '../../core/RealStorageBridge';

export type ExternalModalKind = 'recorder' | 'profile' | null;

export interface ScreenRecorderController {
  status: 'idle' | 'recording' | 'paused';
  mode: 'simulator' | 'display' | 'android_native';
  isNativeAndroid: boolean;
  nativeAudioEnabled: boolean;
  setNativeAudioEnabled: (enabled: boolean) => void;
  elapsedSeconds: number;
  recordedUrl: string | null;
  recordedFileName: string | null;
  recordedMimeType: string;
  recordedSizeBytes: number;
  errorMsg: string | null;
  startSimulatorRecording: () => void;
  startDisplayRecording: () => Promise<void>;
  pauseOrResume: () => void;
  stopRecording: () => void;
  clearRecording: () => void;
}

export function formatDurationClock(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function pickSupportedRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'video/webm';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return 'video/webm';
}

export function useScreenRecorderController(): ScreenRecorderController {
  const language = useSimulatorStore((s) => s.language);
  const showToast = useSimulatorStore((s) => s.showToast);
  const isNativeAndroid = isNativeCapacitorAndroid();
  const [status, setStatus] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [mode, setMode] = useState<'simulator' | 'display' | 'android_native'>('simulator');
  const [nativeAudioEnabled, setNativeAudioEnabled] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedFileName, setRecordedFileName] = useState<string | null>(null);
  const [recordedMimeType, setRecordedMimeType] = useState('video/webm');
  const [recordedSizeBytes, setRecordedSizeBytes] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const recordedUrlRef = useRef<string | null>(null);
  const nativeActiveRef = useRef(false);

  const cleanupStreamsAndLoops = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupStreamsAndLoops();
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
      }
    };
  }, [cleanupStreamsAndLoops]);

  const startTimerLoop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
    }
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
  }, []);

  const clearRecording = useCallback(() => {
    if (recordedUrlRef.current && recordedUrlRef.current.startsWith('blob:')) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setRecordedUrl(null);
    setRecordedFileName(null);
    setRecordedSizeBytes(0);
    setElapsedSeconds(0);
    setErrorMsg(null);
  }, []);

  const attachMediaRecorder = useCallback(
    (stream: MediaStream, activeMode: 'simulator' | 'display') => {
      if (typeof MediaRecorder === 'undefined') {
        setErrorMsg(
          language === 'ar'
            ? 'هذا المتصفح لا يدعم واجهة MediaRecorder لتسجيل الفيديو.'
            : 'MediaRecorder is not supported in this browser.',
        );
        cleanupStreamsAndLoops();
        return;
      }

      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
        recordedUrlRef.current = null;
      }
      setRecordedUrl(null);
      setRecordedSizeBytes(0);
      setErrorMsg(null);
      setElapsedSeconds(0);
      chunksRef.current = [];

      const mimeType = pickSupportedRecorderMime();
      setRecordedMimeType(mimeType);
      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;
      streamRef.current = stream;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        cleanupStreamsAndLoops();
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        recordedUrlRef.current = url;
        setRecordedUrl(url);
        setRecordedFileName(`pc-master-recording-${Date.now()}.webm`);
        setRecordedSizeBytes(blob.size);
        setStatus('idle');
      };

      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        };
      }

      recorder.start(500);
      setMode(activeMode);
      setStatus('recording');
      startTimerLoop();
    },
    [cleanupStreamsAndLoops, language, startTimerLoop],
  );

  const startSimulatorRecording = useCallback(() => {
    const offscreen = document.createElement('canvas');
    offscreen.width = 1280;
    offscreen.height = 720;
    const ctx = offscreen.getContext('2d');
    if (!ctx) {
      setErrorMsg('Canvas 2D context unavailable.');
      return;
    }

    const drawFrame = () => {
      const storeState = useSimulatorStore.getState();
      const stageCanvas = document.querySelector(
        '[data-pc-simulator-stage="true"] canvas',
      ) as HTMLCanvasElement | null;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, offscreen.width, offscreen.height);

      if (stageCanvas && stageCanvas.width > 0 && stageCanvas.height > 0) {
        const scale = Math.min(
          offscreen.width / stageCanvas.width,
          (offscreen.height - 56) / stageCanvas.height,
        );
        const dw = stageCanvas.width * scale;
        const dh = stageCanvas.height * scale;
        const dx = (offscreen.width - dw) / 2;
        const dy = 56 + (offscreen.height - 56 - dh) / 2;
        try {
          ctx.drawImage(stageCanvas, dx, dy, dw, dh);
        } catch {
          // Ignore transient WebGL readback glitch
        }
      } else {
        // Clean telemetry/workspace frame when in DOM 2D Workstation view
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(48, 84, offscreen.width - 96, offscreen.height - 132);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(48, 84, offscreen.width - 96, offscreen.height - 132);

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 28px Inter, system-ui, sans-serif';
        ctx.fillText('PC MASTER · Simulator Session Recording', 84, 148);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '18px Inter, system-ui, sans-serif';
        const activeWin = storeState.desktop.windows.find(
          (w) => w.id === storeState.desktop.activeWindowId,
        );
        ctx.fillText(
          `Power: ${storeState.boot.powerPhase.toUpperCase()}  |  Active App: ${
            activeWin ? activeWin.titleEn : 'Desktop'
          }  |  Windows Open: ${storeState.desktop.windows.length}`,
          84,
          196,
        );
        ctx.fillText(
          `Wi-Fi: ${
            storeState.desktop.wifiConnected
              ? storeState.desktop.wifiNetworkName
              : 'Disconnected'
          }  |  Battery: ${storeState.hardware.batteryLevel}%`,
          84,
          232,
        );
        ctx.fillText(
          `Cursor: (${Math.round(storeState.virtualCursor.x)}%, ${Math.round(
            storeState.virtualCursor.y,
          )}%)  |  Active Level: ${storeState.activeLevelId}/10`,
          84,
          268,
        );
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(
          'Tip: Use Full Browser Screen Capture mode for live 2D HTML app video.',
          84,
          330,
        );
      }

      // Top status strip
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, offscreen.width, 56);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(32, 28, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 18px Inter, system-ui, sans-serif';
      ctx.fillText(
        `REC · ${storeState.progress.learnerName} · Level ${storeState.activeLevelId}/10`,
        54,
        34,
      );
      ctx.fillStyle = '#94a3b8';
      ctx.font = '16px monospace';
      ctx.fillText(new Date().toLocaleTimeString(), offscreen.width - 170, 34);

      rafRef.current = requestAnimationFrame(drawFrame);
    };

    drawFrame();
    const stream = offscreen.captureStream(24);
    attachMediaRecorder(stream, 'simulator');
  }, [attachMediaRecorder]);

  const startDisplayRecording = useCallback(async () => {
    setErrorMsg(null);

    if (isNativeAndroidScreenRecorderAvailable()) {
      try {
        if (recordedUrlRef.current && recordedUrlRef.current.startsWith('blob:')) {
          URL.revokeObjectURL(recordedUrlRef.current);
          recordedUrlRef.current = null;
        }
        setRecordedUrl(null);
        setRecordedFileName(null);
        setRecordedSizeBytes(0);
        setElapsedSeconds(0);

        await startAndroidNativeScreenRecording(nativeAudioEnabled);
        nativeActiveRef.current = true;
        setMode('android_native');
        setStatus('recording');
        startTimerLoop();
      } catch (err) {
        nativeActiveRef.current = false;
        const msg = err instanceof Error ? err.message : '';
        setErrorMsg(
          language === 'ar'
            ? `تعذر بدء مسجل أندرويد الأصلي: ${msg || 'تم رفض إذن التقاط الشاشة.'}`
            : `Native Android screen capture failed: ${msg || 'Permission denied.'}`,
        );
      }
      return;
    }

    if (isNativeCapacitorAndroid()) {
      setErrorMsg(
        language === 'ar'
          ? 'ملحق تسجيل الشاشة الأصلي غير مسجل في نسخة APK الحالية. يرجى مزامنة مشروع أندرويد وإعادة البناء.'
          : 'NativeScreenRecorder plugin is not registered in this Android build. Run npx cap sync android and rebuild APK.',
      );
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setErrorMsg(
        language === 'ar'
          ? 'هذا المتصفح لا يدعم التقاط الشاشة الكاملة عبر getDisplayMedia. استخدم خيار التسجيل الفوري للمحاكي.'
          : 'getDisplayMedia is unsupported in this browser. Use instant simulator capture.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      });
      attachMediaRecorder(stream, 'display');
    } catch {
      setErrorMsg(
        language === 'ar'
          ? 'تم إلغاء اختيار نافذة الشاشة أو رفض الإذن.'
          : 'Screen capture was cancelled or permission was denied.',
      );
    }
  }, [attachMediaRecorder, language, nativeAudioEnabled, startTimerLoop]);

  const pauseOrResume = useCallback(() => {
    if (nativeActiveRef.current) {
      if (status === 'recording') {
        void pauseAndroidNativeScreenRecording().then(() => {
          if (timerRef.current !== null) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          setStatus('paused');
        });
      } else if (status === 'paused') {
        void resumeAndroidNativeScreenRecording().then(() => {
          startTimerLoop();
          setStatus('recording');
        });
      }
      return;
    }

    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setStatus('paused');
    } else if (rec.state === 'paused') {
      rec.resume();
      startTimerLoop();
      setStatus('recording');
    }
  }, [startTimerLoop, status]);

  const stopRecording = useCallback(() => {
    if (nativeActiveRef.current) {
      nativeActiveRef.current = false;
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      void stopAndroidNativeScreenRecording()
        .then(async (res) => {
          const fileName = res.fileName || `PC_MASTER_${Date.now()}.mp4`;
          const mimeType = res.mimeType || 'video/mp4';
          setRecordedFileName(fileName);
          setRecordedMimeType(mimeType);
          setRecordedSizeBytes(res.sizeBytes || 0);

          if (res.playableUrl) {
            try {
              const response = await fetch(res.playableUrl);
              const blob = await response.blob();
              const file = new File([blob], fileName, { type: mimeType });
              const objUrl = URL.createObjectURL(blob);
              recordedUrlRef.current = objUrl;
              setRecordedUrl(objUrl);
              if (!res.sizeBytes && blob.size > 0) {
                setRecordedSizeBytes(blob.size);
              }
              await saveFilesToPersistentVault('E', [file]);
            } catch {
              setRecordedUrl(res.playableUrl);
            }
          }
          showToast(
            language === 'ar'
              ? `تم حفظ التسجيل (${fileName}) في معرض الهاتف ومشغل وسائط المحاكي.`
              : `Saved recording (${fileName}) to phone Gallery and Simulator Media Player.`,
            'success',
          );
        })
        .catch((err) => {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Failed to finalize native Android recording.',
          );
        })
        .finally(() => {
          setStatus('idle');
        });
      return;
    }

    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      cleanupStreamsAndLoops();
      setStatus('idle');
    }
  }, [cleanupStreamsAndLoops, language, showToast]);

  return {
    status,
    mode,
    isNativeAndroid,
    nativeAudioEnabled,
    setNativeAudioEnabled,
    elapsedSeconds,
    recordedUrl,
    recordedFileName,
    recordedMimeType,
    recordedSizeBytes,
    errorMsg,
    startSimulatorRecording,
    startDisplayRecording,
    pauseOrResume,
    stopRecording,
    clearRecording,
  };
}

interface ExternalToolbarModalsProps {
  activeModal: ExternalModalKind;
  onClose: () => void;
  recorder: ScreenRecorderController;
}

export const ExternalToolbarModals: React.FC<ExternalToolbarModalsProps> = ({
  activeModal,
  onClose,
  recorder,
}) => {
  const language = useSimulatorStore((s) => s.language);
  const progress = useSimulatorStore((s) => s.progress);
  const setLearnerProfile = useSimulatorStore((s) => s.setLearnerProfile);
  const createVfsFile = useSimulatorStore((s) => s.createVfsFile);
  const showToast = useSimulatorStore((s) => s.showToast);

  const [nameInput, setNameInput] = useState(progress.learnerName);
  const [ageInput, setAgeInput] = useState(progress.learnerAge || '');
  const [notesInput, setNotesInput] = useState(progress.learnerNotes || '');
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    if (activeModal === 'profile') {
      setNameInput(progress.learnerName);
      setAgeInput(progress.learnerAge || '');
      setNotesInput(progress.learnerNotes || '');
      setProfileSaved(false);
    }
  }, [activeModal, progress.learnerAge, progress.learnerName, progress.learnerNotes]);

  if (!activeModal) return null;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setLearnerProfile({
      learnerName: nameInput,
      learnerAge: ageInput,
      learnerNotes: notesInput,
    });
    setProfileSaved(true);
    showToast(
      language === 'ar'
        ? 'تم حفظ بيانات المتعلم وتحديث الشهادة.'
        : 'Trainee profile saved.',
      'success',
    );
  };

  const handleSaveRecordingLogToVfs = () => {
    const fileName = `ScreenRecording_${new Date()
      .toISOString()
      .slice(0, 16)
      .replace(/[:T]/g, '-')}.txt`;
    const kb = Math.round(recorder.recordedSizeBytes / 1024);
    createVfsFile(
      ROOT_IDS.DOCUMENTS,
      fileName,
      'text',
      `PC MASTER Session Recording Log\nTrainee: ${progress.learnerName}\nMode: ${recorder.mode}\nDuration: ${formatDurationClock(
        recorder.elapsedSeconds,
      )}\nSize: ${kb} KB\nRecorded At: ${new Date().toLocaleString()}`,
    );
    showToast(
      language === 'ar'
        ? `تم تسجيل بيانات المقطع (${fileName}) في مجلد المستندات.`
        : `Saved recording summary (${fileName}) to Documents.`,
      'success',
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
      <div
        dir={language === 'ar' ? 'rtl' : 'ltr'}
        className="w-full max-w-lg max-h-[90vh] flex flex-col bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden text-slate-900"
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-bold text-sm">
            {activeModal === 'recorder' && (
              <>
                <Video className="w-4 h-4 text-red-600" />
                <span>
                  {language === 'ar'
                    ? 'مسجل الشاشة الخارجي (للمتعلم والمحاضر)'
                    : 'External Screen Recorder'}
                </span>
              </>
            )}
            {activeModal === 'profile' && (
              <>
                <User className="w-4 h-4 text-sky-600" />
                <span>
                  {language === 'ar'
                    ? 'بيانات المتعلم والشهادة'
                    : 'Trainee Profile & Notes'}
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        {activeModal === 'recorder' && (
          <div className="p-5 space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed">
              {language === 'ar'
                ? 'سجّل خطوات التدريب بالفيديو للمراجعة أو التقييم. يمكنك بدء تسجيل داخل المحاكي فوراً أو تسجيل شاشة المتصفح بالكامل.'
                : 'Record training steps as WebM video using instant simulator capture or full browser screen capture.'}
            </p>

            {recorder.errorMsg && (
              <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-red-800">
                {recorder.errorMsg}
              </div>
            )}

            {recorder.status === 'idle' ? (
              <div className="space-y-3">
                {recorder.isNativeAndroid && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50">
                    <span className="flex items-center gap-2 font-medium text-slate-800">
                      {recorder.nativeAudioEnabled ? (
                        <Mic className="w-4 h-4 text-sky-600" />
                      ) : (
                        <MicOff className="w-4 h-4 text-slate-400" />
                      )}
                      <span>
                        {language === 'ar'
                          ? 'تسجيل صوت الميكروفون مع الشاشة'
                          : 'Record Microphone Audio'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        recorder.setNativeAudioEnabled(!recorder.nativeAudioEnabled)
                      }
                      className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        recorder.nativeAudioEnabled
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {recorder.nativeAudioEnabled
                        ? language === 'ar'
                          ? 'مفعل'
                          : 'Enabled'
                        : language === 'ar'
                        ? 'فيديو فقط'
                        : 'Video Only'}
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={recorder.startSimulatorRecording}
                    className="p-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold flex flex-col items-start gap-1 text-start"
                  >
                    <span className="flex items-center gap-1.5 text-sm">
                      <Video className="w-4 h-4" />
                      <span>
                        {language === 'ar'
                          ? 'تسجيل المحاكي فوراً'
                          : 'Record Simulator Now'}
                      </span>
                    </span>
                    <span className="text-[11px] text-red-100 font-normal">
                      {language === 'ar'
                        ? 'يبدأ مباشرة دون نوافذ أذونات — مناسب للهاتف و3D'
                        : 'Starts instantly — ideal for mobile & 3D'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={recorder.startDisplayRecording}
                    className="p-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold flex flex-col items-start gap-1 text-start"
                  >
                    <span className="flex items-center gap-1.5 text-sm">
                      {recorder.isNativeAndroid ? (
                        <Smartphone className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Monitor className="w-4 h-4 text-sky-400" />
                      )}
                      <span>
                        {recorder.isNativeAndroid
                          ? language === 'ar'
                            ? 'تسجيل شاشة أندرويد الكاملة'
                            : 'Native Android Screen'
                          : language === 'ar'
                          ? 'تسجيل الشاشة الكاملة'
                          : 'Full Browser Screen'}
                      </span>
                    </span>
                    <span className="text-[11px] text-slate-300 font-normal">
                      {recorder.isNativeAndroid
                        ? language === 'ar'
                          ? 'التقاط شاشة النظام مباشرة عبر MediaProjection والحفظ بالمعرض'
                          : 'Uses Android MediaProjection & saves MP4 to Gallery'
                        : language === 'ar'
                        ? 'يسجل كامل نافذة المتصفح مع الصوت عبر getDisplayMedia'
                        : 'Captures entire tab or screen via getDisplayMedia'}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-red-200 bg-red-50 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-red-800 text-sm">
                    {recorder.status === 'paused'
                      ? language === 'ar'
                        ? 'التسجيل متوقف مؤقتاً'
                        : 'Recording Paused'
                      : language === 'ar'
                      ? 'جاري تسجيل الفيديو...'
                      : 'Recording Live...'}
                  </div>
                  <div className="text-xs text-red-700 font-mono-tabular mt-0.5">
                    {formatDurationClock(recorder.elapsedSeconds)} ·{' '}
                    {recorder.mode === 'simulator'
                      ? language === 'ar'
                        ? 'داخل المحاكي'
                        : 'Simulator'
                      : recorder.mode === 'android_native'
                      ? language === 'ar'
                        ? 'مسجل أندرويد الأصلي (MP4)'
                        : 'Android Native (MP4)'
                      : language === 'ar'
                      ? 'الشاشة الكاملة'
                      : 'Full Display'}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={recorder.pauseOrResume}
                    className="px-3 py-1.5 rounded-lg border border-red-300 bg-white text-slate-800 font-semibold flex items-center gap-1"
                  >
                    {recorder.status === 'paused' ? (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>{language === 'ar' ? 'استئناف' : 'Resume'}</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>{language === 'ar' ? 'إيقاف مؤقت' : 'Pause'}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={recorder.stopRecording}
                    className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold flex items-center gap-1"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>{language === 'ar' ? 'إنهاء وحفظ' : 'Stop'}</span>
                  </button>
                </div>
              </div>
            )}

            {recorder.recordedUrl && (
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                  <span className="font-semibold text-slate-800">
                    {language === 'ar' ? 'معاينة التسجيل الجاهز' : 'Recorded Clip Preview'}
                  </span>
                  <span>
                    {Math.max(1, Math.round(recorder.recordedSizeBytes / 1024))} KB ·{' '}
                    {formatDurationClock(recorder.elapsedSeconds)}
                  </span>
                </div>
                <video
                  controls
                  src={recorder.recordedUrl}
                  className="w-full max-h-52 rounded-xl bg-slate-950 border border-slate-200"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={recorder.clearRecording}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                  >
                    {language === 'ar' ? 'حذف المقطع' : 'Discard'}
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveRecordingLogToVfs}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium"
                    >
                      {language === 'ar' ? 'توثيق في المستندات' : 'Log to Documents'}
                    </button>
                    <a
                      href={recorder.recordedUrl}
                      download={
                        recorder.recordedFileName ||
                        `pc-master-recording-${Date.now()}.${
                          recorder.recordedMimeType.includes('mp4') ? 'mp4' : 'webm'
                        }`
                      }
                      className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {recorder.recordedMimeType.includes('mp4')
                          ? language === 'ar'
                            ? 'تنزيل الفيديو (.mp4)'
                            : 'Download .mp4'
                          : language === 'ar'
                          ? 'تنزيل الفيديو (.webm)'
                          : 'Download .webm'}
                      </span>
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeModal === 'profile' && (
          <form onSubmit={handleSaveProfile} className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500">
                  {language === 'ar' ? 'المستويات' : 'Levels'}
                </div>
                <div className="font-bold text-sm mt-0.5">
                  {progress.completedLevels.length} / 10
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500">
                  {language === 'ar' ? 'الشارات' : 'Badges'}
                </div>
                <div className="font-bold text-sm mt-0.5">
                  {progress.earnedBadges.length}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500">
                  {language === 'ar' ? 'الاختبار' : 'Exam'}
                </div>
                <div className="font-bold text-sm mt-0.5">
                  {progress.finalExamScore !== null
                    ? `${progress.finalExamScore}%`
                    : '—'}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {language === 'ar' ? 'اسم المتعلم / الطالب' : 'Trainee Full Name'}
                </label>
                <input
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={language === 'ar' ? 'اكتب الاسم هنا' : 'Enter name'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {language === 'ar' ? 'العمر / المرحلة الدراسية' : 'Age / Grade Level'}
                </label>
                <input
                  value={ageInput}
                  onChange={(e) => setAgeInput(e.target.value)}
                  placeholder={language === 'ar' ? 'مثال: 15 سنة أو متوسط' : 'e.g. 15'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {language === 'ar' ? 'ملاحظات أو أهداف التدريب' : 'Notes / Learning Goals'}
                </label>
                <textarea
                  rows={3}
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder={
                    language === 'ar'
                      ? 'سجّل ملاحظاتك أو الدروس التي تحتاج تركيزاً...'
                      : 'Training notes or target topics...'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-sky-500 resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              {profileSaved ? (
                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{language === 'ar' ? 'تم الحفظ' : 'Saved'}</span>
                </span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{language === 'ar' ? 'حفظ البيانات' : 'Save Profile'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
