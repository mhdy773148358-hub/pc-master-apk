import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  FolderOpen,
  PlayCircle,
  RefreshCw,
  SwitchCamera,
  Video,
  VideoOff,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { ROOT_IDS } from '../core/FileSystemEngine';
import {
  enumerateRealCameras,
  RealCameraInfo,
} from '../core/RealHardwareBridge';
import {
  formatBytes,
  getDriveMountInfos,
  realMediaRegistry,
  subscribeRealDrives,
  writeRealBlobFile,
} from '../core/RealStorageBridge';
import { DriveLetter } from '../types/simulation';

interface CapturedShot {
  id: string;
  name: string;
  kind: 'image' | 'video';
  url: string;
  blob: Blob;
  sizeLabel: string;
  savedTargetLabel: string;
}

export const CameraApp: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const createVfsFile = useSimulatorStore((s) => s.createVfsFile);
  const openApp = useSimulatorStore((s) => s.openApp);
  const showToast = useSimulatorStore((s) => s.showToast);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const createdUrlsRef = useRef<string[]>([]);

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameras, setCameras] = useState<RealCameraInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [cameraActive, setCameraActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [shots, setShots] = useState<CapturedShot[]>([]);
  const [saveDrive, setSaveDrive] = useState<DriveLetter | 'VFS'>('VFS');
  const [mounts, setMounts] = useState(() => getDriveMountInfos());

  useEffect(() => {
    const unsub = subscribeRealDrives(() => setMounts(getDriveMountInfos()));
    return unsub;
  }, []);

  const stopStream = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setRecording(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'user' | 'environment', explicitDeviceId?: string) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setErrorMsg(
          language === 'ar'
            ? 'متصفحك أو السياق الحالي لا يدعم الوصول المباشر للكاميرا (getUserMedia).'
            : 'Camera access (getUserMedia) is unavailable in this browser/context.',
        );
        return;
      }

      setLoading(true);
      setErrorMsg(null);
      stopStream();

      const videoConstraints: MediaTrackConstraints = explicitDeviceId
        ? { deviceId: { exact: explicitDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
        : { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } };

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: true,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraActive(true);
        const list = await enumerateRealCameras();
        setCameras(list);
      } catch {
        // Retry video-only if microphone permission denied
        try {
          const videoOnly = await navigator.mediaDevices.getUserMedia({
            video: videoConstraints,
            audio: false,
          });
          streamRef.current = videoOnly;
          if (videoRef.current) {
            videoRef.current.srcObject = videoOnly;
            await videoRef.current.play().catch(() => undefined);
          }
          setCameraActive(true);
          const list = await enumerateRealCameras();
          setCameras(list);
        } catch (innerErr) {
          const msg = innerErr instanceof Error ? innerErr.message : String(innerErr);
          setErrorMsg(
            language === 'ar'
              ? `تعذر تشغيل الكاميرا: ${msg}. تأكد من منح إذن الكاميرا للمتصفح.`
              : `Could not start camera: ${msg}. Please grant browser camera permission.`,
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [language, stopStream],
  );

  useEffect(() => {
    void startCamera(facingMode);
    return () => {
      stopStream();
      createdUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  useEffect(() => {
    if (!recording) {
      setRecordSeconds(0);
      return;
    }
    const id = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recording]);

  const persistCapture = async (
    blob: Blob,
    fileName: string,
    kind: 'image' | 'video',
    dataUrlForVfs?: string,
  ) => {
    const objectUrl = URL.createObjectURL(blob);
    createdUrlsRef.current.push(objectUrl);

    let savedTargetLabel =
      language === 'ar' ? 'صور المحاكي (Pictures)' : 'Simulator Pictures';

    if (saveDrive !== 'VFS' && mounts[saveDrive].mode !== 'none') {
      const res = await writeRealBlobFile(saveDrive, [], fileName, blob);
      if (res.ok) {
        savedTargetLabel =
          res.savedLocation === 'fsa'
            ? `${saveDrive}:\\${fileName} (${language === 'ar' ? 'حقيقي على القرص' : 'Disk'})`
            : `${saveDrive}:\\${fileName}`;
      }
    }

    if (kind === 'image' && dataUrlForVfs) {
      createVfsFile(ROOT_IDS.PICTURES, fileName, 'image', fileName, {
        imageSrc: dataUrlForVfs,
        fileSizeBytes: blob.size,
      });
    } else if (kind === 'video') {
      const key = `cam_${Date.now()}_${fileName}`;
      realMediaRegistry.appendItems(
        [
          {
            key,
            name: fileName,
            sizeBytes: blob.size,
            sizeLabel: formatBytes(blob.size),
            mimeType: blob.type || 'video/webm',
            kind: 'video',
            getFile: async () =>
              new File([blob], fileName, { type: blob.type || 'video/webm' }),
          },
        ],
        false,
      );
    }

    setShots((prev) => [
      {
        id: `shot_${Date.now()}`,
        name: fileName,
        kind,
        url: objectUrl,
        blob,
        sizeLabel: formatBytes(blob.size),
        savedTargetLabel,
      },
      ...prev,
    ]);

    showToast(
      language === 'ar'
        ? `تم حفظ ${fileName} في ${savedTargetLabel}`
        : `Saved ${fileName} to ${savedTargetLabel}`,
      'success',
    );
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || !cameraActive) return;
    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const fileName = `IMG_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.jpg`;
    canvas.toBlob(
      (blob) => {
        if (blob) void persistCapture(blob, fileName, 'image', dataUrl);
      },
      'image/jpeg',
      0.92,
    );
  };

  const handleToggleRecord = () => {
    if (!streamRef.current) return;
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }

    chunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : MediaRecorder.isTypeSupported('video/webm')
      ? 'video/webm'
      : '';
    const recorder = mimeType
      ? new MediaRecorder(streamRef.current, { mimeType })
      : new MediaRecorder(streamRef.current);

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, {
        type: recorder.mimeType || 'video/webm',
      });
      const fileName = `VID_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.webm`;
      void persistCapture(blob, fileName, 'video');
    };

    recorderRef.current = recorder;
    recorder.start(250);
    setRecording(true);
  };

  const handleSwitchFacing = () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextMode);
    setSelectedDeviceId('');
    void startCamera(nextMode);
  };

  const openShotInPlayer = (shot: CapturedShot) => {
    const key = `cam_open_${shot.id}`;
    realMediaRegistry.setSession(
      [
        {
          key,
          name: shot.name,
          sizeBytes: shot.blob.size,
          sizeLabel: shot.sizeLabel,
          mimeType: shot.blob.type || (shot.kind === 'video' ? 'video/webm' : 'image/jpeg'),
          kind: shot.kind,
          getFile: async () =>
            new File([shot.blob], shot.name, { type: shot.blob.type }),
        },
      ],
      key,
    );
    openApp('media', { realMediaKey: key });
  };

  const availableDrives = (['C', 'D', 'E', 'F'] as DriveLetter[]).filter(
    (d) => mounts[d].mode !== 'none',
  );

  return (
    <div className="h-full flex flex-col bg-[#070B11] text-slate-100 text-xs select-none">
      {/* Top Bar */}
      <div className="px-3 py-2 bg-[#0D131D] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-sky-400" />
          <span className="font-semibold text-white">
            {language === 'ar'
              ? 'كاميرا الجهاز الحقيقية (الأمامية والخلفية)'
              : 'Real Device Camera (Front & Rear)'}
          </span>
          <span className="text-[11px] text-slate-400">
            ·{' '}
            {facingMode === 'user'
              ? language === 'ar'
                ? 'أمامية'
                : 'Front'
              : language === 'ar'
              ? 'خلفية'
              : 'Rear'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {cameras.length > 1 && (
            <select
              value={selectedDeviceId}
              onChange={(e) => {
                setSelectedDeviceId(e.target.value);
                void startCamera(facingMode, e.target.value || undefined);
              }}
              className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-200 max-w-[140px]"
            >
              <option value="">
                {language === 'ar' ? 'تلقائي' : 'Auto Select'}
              </option>
              {cameras.map((cam) => (
                <option key={cam.deviceId} value={cam.deviceId}>
                  {cam.label}
                </option>
              ))}
            </select>
          )}

          <select
            value={saveDrive}
            onChange={(e) => setSaveDrive(e.target.value as DriveLetter | 'VFS')}
            className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-200"
            title={language === 'ar' ? 'مكان الحفظ' : 'Save destination'}
          >
            <option value="VFS">
              {language === 'ar' ? 'حفظ في: Pictures' : 'Save to: Pictures'}
            </option>
            {availableDrives.map((d) => (
              <option key={d} value={d}>
                {language === 'ar'
                  ? `حفظ في قرص ${d}:\\ (${mounts[d].folderName})`
                  : `Save to ${d}:\\ (${mounts[d].folderName})`}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleSwitchFacing}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center gap-1.5"
          >
            <SwitchCamera className="w-3.5 h-3.5 text-sky-400" />
            <span>{language === 'ar' ? 'تبديل الكاميرا' : 'Flip'}</span>
          </button>
        </div>
      </div>

      {/* Main Preview + Captures Split */}
      <div className="flex-1 flex min-h-0">
        <div className="flex-1 flex flex-col items-center justify-center p-3 relative bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`w-full h-full max-h-full object-contain rounded-lg border border-slate-800 ${
              facingMode === 'user' ? 'scale-x-[-1]' : ''
            } ${cameraActive ? 'block' : 'hidden'}`}
          />

          {!cameraActive && (
            <div className="flex flex-col items-center text-center max-w-sm gap-3 p-5 rounded-xl bg-[#0D131D] border border-slate-800">
              <VideoOff className="w-9 h-9 text-amber-400" />
              <div className="font-semibold text-white">
                {loading
                  ? language === 'ar'
                    ? 'جارٍ طلب إذن الكاميرا...'
                    : 'Requesting camera permission...'
                  : language === 'ar'
                  ? 'الكاميرا متوقفة أو تحتاج إذن الوصول'
                  : 'Camera inactive or permission required'}
              </div>
              {errorMsg && (
                <p className="text-[11px] text-amber-300 leading-relaxed">{errorMsg}</p>
              )}
              <button
                type="button"
                onClick={() => void startCamera(facingMode, selectedDeviceId || undefined)}
                className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {language === 'ar' ? 'السماح وتشغيل الكاميرا' : 'Grant & Start Camera'}
                </span>
              </button>
            </div>
          )}

          {recording && (
            <div className="absolute top-5 start-5 px-2.5 py-1 rounded bg-red-600 text-white font-semibold tabular-nums flex items-center gap-1.5">
              <span>REC</span>
              <span>
                {String(Math.floor(recordSeconds / 60)).padStart(2, '0')}:
                {String(recordSeconds % 60).padStart(2, '0')}
              </span>
            </div>
          )}
        </div>

        {/* Captured Gallery Sidebar */}
        <div className="w-52 border-s border-slate-800 bg-[#0D131D] p-2.5 flex flex-col gap-2 overflow-y-auto os-scroll">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
            <span className="font-semibold text-slate-200">
              {language === 'ar' ? 'الالتقاطات' : 'Captures'} ({shots.length})
            </span>
            <button
              type="button"
              onClick={() => openApp('explorer', { folderId: ROOT_IDS.PICTURES })}
              className="text-[11px] text-sky-400 hover:underline flex items-center gap-1"
            >
              <FolderOpen className="w-3 h-3" />
              <span>{language === 'ar' ? 'المجلد' : 'Folder'}</span>
            </button>
          </div>

          {shots.length === 0 ? (
            <div className="text-slate-500 text-[11px] py-6 text-center leading-relaxed">
              {language === 'ar'
                ? 'التقط صورة أو سجّل فيديو ليُحفظ في القرص المختار.'
                : 'Capture a photo or record a video to save directly.'}
            </div>
          ) : (
            shots.map((shot) => (
              <div
                key={shot.id}
                className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 space-y-1.5"
              >
                {shot.kind === 'image' ? (
                  <img
                    src={shot.url}
                    alt={shot.name}
                    className="w-full h-20 object-cover rounded border border-slate-800"
                  />
                ) : (
                  <video
                    src={shot.url}
                    controls
                    className="w-full h-20 object-cover rounded border border-slate-800 bg-black"
                  />
                )}
                <div className="truncate font-medium text-slate-200">{shot.name}</div>
                <div className="text-[10px] text-slate-400 tabular-nums">
                  {shot.sizeLabel} · {shot.savedTargetLabel}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openShotInPlayer(shot)}
                    className="flex-1 py-1 rounded bg-sky-600/90 hover:bg-sky-500 text-white flex items-center justify-center gap-1"
                  >
                    <PlayCircle className="w-3 h-3" />
                    <span>{language === 'ar' ? 'تشغيل' : 'Open'}</span>
                  </button>
                  <a
                    href={shot.url}
                    download={shot.name}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                    title={language === 'ar' ? 'تنزيل للجهاز' : 'Download'}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Bottom Shutter Controls */}
      <div className="px-4 py-2.5 bg-[#0D131D] border-t border-slate-800 flex items-center justify-center gap-3">
        <button
          type="button"
          disabled={!cameraActive}
          onClick={handleCapturePhoto}
          className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-semibold flex items-center gap-1.5"
        >
          <Camera className="w-4 h-4" />
          <span>{language === 'ar' ? 'التقاط صورة' : 'Take Photo'}</span>
        </button>

        <button
          type="button"
          disabled={!cameraActive}
          onClick={handleToggleRecord}
          className={`px-4 py-1.5 rounded-lg disabled:opacity-40 font-semibold flex items-center gap-1.5 ${
            recording
              ? 'bg-red-600 hover:bg-red-500 text-white'
              : 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100'
          }`}
        >
          <Video className="w-4 h-4" />
          <span>
            {recording
              ? language === 'ar'
                ? 'إيقاف وحفظ الفيديو'
                : 'Stop & Save Video'
              : language === 'ar'
              ? 'تسجيل فيديو'
              : 'Record Video'}
          </span>
        </button>
      </div>
    </div>
  );
};
