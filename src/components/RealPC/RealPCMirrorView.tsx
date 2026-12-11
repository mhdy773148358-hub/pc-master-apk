import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  Keyboard,
  Maximize2,
  Minimize2,
  Monitor,
  MousePointer2,
  RefreshCw,
  Send,
  Server,
  ShieldCheck,
  Square,
  Terminal,
  Wifi,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { isNativeCapacitorAndroid } from '../../core/CapacitorNativeBridge';

const DEFAULT_CLOUD_RELAY_URL =
  'https://ais-dev-imssija3smr6lbunx5imir-12963819649.europe-west2.run.app';
const RELAY_STORAGE_KEY = 'pcmaster_pc_mirror_relay_url';

function createSessionCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function normalizeHttpRelayBase(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) {
    if (
      typeof window !== 'undefined' &&
      !isNativeCapacitorAndroid() &&
      window.location.origin.startsWith('http')
    ) {
      return window.location.origin;
    }
    return DEFAULT_CLOUD_RELAY_URL;
  }
  if (/^wss?:\/\//i.test(trimmed)) {
    return trimmed.replace(/^ws/i, 'http');
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    return `http://${trimmed}`;
  }
  return trimmed;
}

function getDefaultRelayBase(): string {
  try {
    const saved = localStorage.getItem(RELAY_STORAGE_KEY);
    if (saved) return normalizeHttpRelayBase(saved);
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    if (isNativeCapacitorAndroid() || window.location.protocol === 'capacitor:') {
      return DEFAULT_CLOUD_RELAY_URL;
    }
    if (window.location.origin.startsWith('http')) {
      return window.location.origin;
    }
  }
  return DEFAULT_CLOUD_RELAY_URL;
}

function buildMirrorWsUrl(
  relayHttpBase: string,
  session: string,
  role: 'viewer' | 'host',
): string {
  const cleanBase = normalizeHttpRelayBase(relayHttpBase);
  const wsBase = cleanBase.replace(/^http/i, 'ws');
  return `${wsBase}/ws/pc-mirror?session=${encodeURIComponent(session)}&role=${role}`;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

interface RealPCMirrorViewProps {
  embeddedInDesktop?: boolean;
  winId?: string;
}

export const RealPCMirrorView: React.FC<RealPCMirrorViewProps> = ({
  embeddedInDesktop = false,
  winId,
}) => {
  const language = useSimulatorStore((s) => s.language);
  const showToast = useSimulatorStore((s) => s.showToast);
  const setWindowMaximized = useSimulatorStore((s) => s.setWindowMaximized);

  const [sessionId, setSessionId] = useState<string>(() => createSessionCode());
  const [joinCodeDraft, setJoinCodeDraft] = useState('');
  const [relayBaseUrl, setRelayBaseUrl] = useState<string>(() => getDefaultRelayBase());
  const [relayDraft, setRelayDraft] = useState<string>(() => getDefaultRelayBase());
  const [relayEditorOpen, setRelayEditorOpen] = useState(false);

  const [wsConnected, setWsConnected] = useState(false);
  const [wsError, setWsError] = useState<string | null>(null);
  const [hostOnline, setHostOnline] = useState(false);
  const [agentOnline, setAgentOnline] = useState(false);
  const [streamActive, setStreamActive] = useState(false);
  const [remoteControlEnabled, setRemoteControlEnabled] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [textToSend, setTextToSend] = useState('');
  const [videoDims, setVideoDims] = useState<{ w: number; h: number } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const lastMoveSentRef = useRef<number>(0);

  const hostShareUrl = useMemo(
    () => `${relayBaseUrl}/?pcHost=${encodeURIComponent(sessionId)}`,
    [relayBaseUrl, sessionId],
  );

  const agentDownloadUrl = useMemo(
    () => `${relayBaseUrl}/api/pc-mirror/agent-script?session=${encodeURIComponent(sessionId)}`,
    [relayBaseUrl, sessionId],
  );

  const oneLinePsCommand = useMemo(
    () =>
      `powershell -ExecutionPolicy Bypass -Command "Invoke-WebRequest '${agentDownloadUrl}' -OutFile \\"$env:TEMP\\pcmaster-agent.ps1\\"; & \\"$env:TEMP\\pcmaster-agent.ps1\\""`,
    [agentDownloadUrl],
  );

  const closePeerConnection = useCallback(() => {
    pendingIceRef.current = [];
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStreamActive(false);
    setVideoDims(null);
  }, []);

  const sendSignal = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  }, []);

  const sendInputCommand = useCallback(
    (payload: Record<string, unknown>) => {
      if (!remoteControlEnabled) return;
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({ type: 'input', ...payload }));
    },
    [remoteControlEnabled],
  );

  useEffect(() => {
    let cancelled = false;
    closePeerConnection();
    setHostOnline(false);
    setAgentOnline(false);
    setWsConnected(false);
    setWsError(null);

    const wsUrl = buildMirrorWsUrl(relayBaseUrl, sessionId, 'viewer');
    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch (err) {
      setWsError(err instanceof Error ? err.message : 'Invalid relay WebSocket URL');
      return;
    }
    wsRef.current = ws;

    const ensurePeer = () => {
      if (pcRef.current) return pcRef.current;
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal({ type: 'ice-candidate', candidate: ev.candidate });
        }
      };
      pc.ontrack = (ev) => {
        const stream = ev.streams[0];
        if (videoRef.current && stream) {
          videoRef.current.srcObject = stream;
          setStreamActive(true);
        }
      };
      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === 'disconnected' ||
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed'
        ) {
          setStreamActive(false);
        }
      };
      pcRef.current = pc;
      return pc;
    };

    const pingInterval = window.setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, 20000);

    ws.onopen = () => {
      if (cancelled) return;
      setWsConnected(true);
      setWsError(null);
    };

    ws.onerror = () => {
      if (cancelled) return;
      setWsError(
        language === 'ar'
          ? 'تعذر الاتصال بخادم البث. تأكد من عنوان الوكيل أو الاتصال بالشبكة.'
          : 'Could not reach relay server. Verify relay URL or network connection.',
      );
    };

    ws.onclose = () => {
      if (cancelled) return;
      setWsConnected(false);
    };

    ws.onmessage = async (event) => {
      if (cancelled) return;
      try {
        const msg = JSON.parse(String(event.data));
        if (msg.type === 'presence') {
          const hasHost = Number(msg.hostCount) > 0;
          const hasAgent = Number(msg.agentCount) > 0;
          setHostOnline(hasHost);
          setAgentOnline(hasAgent);
          if (hasHost && !pcRef.current) {
            sendSignal({ type: 'request-offer' });
          } else if (!hasHost) {
            closePeerConnection();
          }
        } else if (msg.type === 'offer' && msg.sdp) {
          closePeerConnection();
          const pc = ensurePeer();
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          for (const cand of pendingIceRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          pendingIceRef.current = [];
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignal({ type: 'answer', sdp: pc.localDescription });
        } else if (msg.type === 'ice-candidate' && msg.candidate) {
          const pc = pcRef.current;
          if (pc && pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
          } else {
            pendingIceRef.current.push(msg.candidate as RTCIceCandidateInit);
          }
        }
      } catch {
        // Ignore malformed signal payload
      }
    };

    return () => {
      cancelled = true;
      window.clearInterval(pingInterval);
      closePeerConnection();
      ws.close();
      wsRef.current = null;
    };
  }, [closePeerConnection, language, relayBaseUrl, sendSignal, sessionId]);

  const computeNormalizedCoords = (clientX: number, clientY: number) => {
    const el = videoRef.current || stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    return { nx, ny };
  };

  const handleCopyHostUrl = async () => {
    try {
      await navigator.clipboard.writeText(hostShareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
      showToast(
        language === 'ar'
          ? 'تم نسخ رابط البث للكمبيوتر الحقيقي.'
          : 'Host broadcast link copied.',
        'success',
      );
    } catch {
      showToast(hostShareUrl, 'info');
    }
  };

  const handleCopyPsCommand = async () => {
    try {
      await navigator.clipboard.writeText(oneLinePsCommand);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 2000);
      showToast(
        language === 'ar'
          ? 'تم نسخ أمر تشغيل وكيل التحكم لـ PowerShell.'
          : 'PowerShell command copied.',
        'success',
      );
    } catch {
      showToast(oneLinePsCommand, 'info');
    }
  };

  // Strictly contained fullscreen inside virtual laptop / app stage — NEVER native phone fullscreen
  const handleToggleContainedFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (embeddedInDesktop && winId) {
        setWindowMaximized(winId, next);
      }
      return next;
    });
  }, [embeddedInDesktop, setWindowMaximized, winId]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleToggleContainedFullscreen();
      }
    };
    const onContainedBack = (e: Event) => {
      const st = useSimulatorStore.getState();
      if (embeddedInDesktop && winId && st.desktop.activeWindowId !== winId) return;
      e.preventDefault();
      handleToggleContainedFullscreen();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pcmaster:contained-back', onContainedBack);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pcmaster:contained-back', onContainedBack);
    };
  }, [embeddedInDesktop, handleToggleContainedFullscreen, isFullscreen, winId]);

  const handleSaveRelay = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeHttpRelayBase(relayDraft);
    setRelayDraft(normalized);
    setRelayBaseUrl(normalized);
    try {
      localStorage.setItem(RELAY_STORAGE_KEY, normalized);
    } catch {
      // ignore
    }
    setRelayEditorOpen(false);
  };

  const handleJoinSession = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCodeDraft
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 16);
    if (!cleaned) return;
    setSessionId(cleaned);
    setJoinCodeDraft('');
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textToSend) return;
    sendInputCommand({ action: 'text', text: textToSend });
    setTextToSend('');
  };

  return (
    <div
      className={`${
        embeddedInDesktop
          ? isFullscreen
            ? 'absolute inset-0 z-30 h-full flex flex-col bg-slate-950'
            : 'h-full flex flex-col bg-white overflow-y-auto os-scroll'
          : isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-slate-950'
          : 'bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm'
      }`}
    >
      {/* Header Status Strip */}
      {!isFullscreen && (
        <div className="px-3 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Monitor className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                {language === 'ar'
                  ? 'عرض والتحكم بالكمبيوتر الحقيقي'
                  : 'Real Windows PC Mirror & Control'}
              </h2>
              <p className="text-[10px] text-slate-500">
                {language === 'ar'
                  ? 'اعرض شاشة كمبيوترك وتحكم بالفأرة والكتابة مباشرة من داخل المحاكي.'
                  : 'Stream your physical PC screen and control mouse/keyboard directly.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
            <span className="px-2 py-1 rounded-md border border-slate-200 bg-white text-slate-700 font-semibold">
              {language === 'ar' ? `الجلسة: ${sessionId}` : `Session: ${sessionId}`}
            </span>
            <span
              className={`px-2 py-1 rounded-md border font-medium ${
                wsConnected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              {wsConnected
                ? language === 'ar'
                  ? 'متصل'
                  : 'Connected'
                : language === 'ar'
                ? 'جاري الاتصال...'
                : 'Connecting...'}
            </span>
            <span
              className={`px-2 py-1 rounded-md border font-medium ${
                hostOnline
                  ? 'border-sky-200 bg-sky-50 text-sky-800'
                  : 'border-slate-200 bg-white text-slate-500'
              }`}
            >
              {hostOnline
                ? language === 'ar'
                  ? 'الشاشة تبث'
                  : 'Streaming'
                : language === 'ar'
                ? 'بانتظار الشاشة'
                : 'No Host'}
            </span>
            <span
              className={`px-2 py-1 rounded-md border font-medium ${
                agentOnline
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
                  : 'border-slate-200 bg-white text-slate-500'
              }`}
            >
              {agentOnline
                ? language === 'ar'
                  ? 'الوكيل متصل'
                  : 'Agent Ready'
                : language === 'ar'
                ? 'وكيل الفأرة: متوقف'
                : 'Agent Off'}
            </span>
            <button
              type="button"
              onClick={() => setRelayEditorOpen((v) => !v)}
              className={`px-2 py-1 rounded-md border flex items-center gap-1 ${
                relayEditorOpen
                  ? 'bg-sky-600 border-sky-600 text-white'
                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
              }`}
              title={language === 'ar' ? 'إعداد عنوان الخادم / الشبكة المحلية' : 'Relay Server Settings'}
            >
              <Server className="w-3 h-3" />
              <span>{language === 'ar' ? 'الخادم' : 'Relay'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSessionId(createSessionCode())}
              className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
              title={language === 'ar' ? 'توليد رمز جلسة جديد' : 'New Session Code'}
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Configurable Cloud / Local LAN Relay Editor */}
      {relayEditorOpen && !isFullscreen && (
        <form
          onSubmit={handleSaveRelay}
          className="px-3 py-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs shrink-0"
        >
          <span className="font-semibold text-slate-700">
            {language === 'ar' ? 'عنوان الخادم (سحابي أو محلي LAN):' : 'Relay Server (Cloud or LAN):'}
          </span>
          <input
            dir="ltr"
            value={relayDraft}
            onChange={(e) => setRelayDraft(e.target.value)}
            placeholder="http://192.168.1.10:3000"
            className="flex-1 min-w-[200px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono-tabular text-[11px]"
          />
          <button
            type="button"
            onClick={() => setRelayDraft(DEFAULT_CLOUD_RELAY_URL)}
            className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px]"
          >
            {language === 'ar' ? 'السحابي الافتراضي' : 'Default Cloud'}
          </button>
          <button
            type="submit"
            className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold"
          >
            {language === 'ar' ? 'حفظ واتصال' : 'Save & Connect'}
          </button>
        </form>
      )}

      {/* Contained Fullscreen Top Back Bar */}
      {isFullscreen && (
        <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 text-xs text-white shrink-0">
          <button
            type="button"
            onClick={handleToggleContainedFullscreen}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5"
          >
            {language === 'ar' ? (
              <ArrowRight className="w-3.5 h-3.5" />
            ) : (
              <ArrowLeft className="w-3.5 h-3.5" />
            )}
            <span>
              {language === 'ar'
                ? 'رجوع / تصغير الشاشة'
                : 'Back / Exit Fullscreen'}
            </span>
          </button>
          <div className="text-[11px] text-slate-300 tabular-nums">
            {language === 'ar' ? `جلسة: ${sessionId}` : `Session: ${sessionId}`}{' '}
            {videoDims ? `· ${videoDims.w}×${videoDims.h}` : ''}
          </div>
        </div>
      )}

      {/* Live Video Stage */}
      <div
        ref={stageRef}
        dir="ltr"
        className={`relative bg-slate-950 flex items-center justify-center overflow-hidden ${
          isFullscreen
            ? 'flex-1 min-h-0'
            : embeddedInDesktop
            ? 'flex-1 min-h-[240px]'
            : 'aspect-video min-h-[340px]'
        }`}
        onContextMenu={(e) => {
          if (!streamActive || !remoteControlEnabled) return;
          e.preventDefault();
          const coords = computeNormalizedCoords(e.clientX, e.clientY);
          if (coords) {
            sendInputCommand({ action: 'rightclick', ...coords });
          }
        }}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={() => {
            if (videoRef.current) {
              setVideoDims({
                w: videoRef.current.videoWidth,
                h: videoRef.current.videoHeight,
              });
            }
          }}
          onPointerMove={(e) => {
            if (!streamActive || !agentOnline || !remoteControlEnabled) return;
            const now = performance.now();
            if (now - lastMoveSentRef.current < 32) return;
            lastMoveSentRef.current = now;
            const coords = computeNormalizedCoords(e.clientX, e.clientY);
            if (coords) {
              sendInputCommand({ action: 'move', ...coords });
            }
          }}
          onPointerDown={(e) => {
            if (!streamActive || !agentOnline || !remoteControlEnabled) return;
            if (e.button !== 0) return;
            const coords = computeNormalizedCoords(e.clientX, e.clientY);
            if (coords) {
              sendInputCommand({ action: 'down', ...coords });
            }
          }}
          onPointerUp={(e) => {
            if (!streamActive || !agentOnline || !remoteControlEnabled) return;
            if (e.button !== 0) return;
            const coords = computeNormalizedCoords(e.clientX, e.clientY);
            if (coords) {
              sendInputCommand({ action: 'up', ...coords });
            }
          }}
          onDoubleClick={(e) => {
            if (!streamActive || !agentOnline || !remoteControlEnabled) return;
            const coords = computeNormalizedCoords(e.clientX, e.clientY);
            if (coords) {
              sendInputCommand({ action: 'dblclick', ...coords });
            }
          }}
          onWheel={(e) => {
            if (!streamActive || !agentOnline || !remoteControlEnabled) return;
            sendInputCommand({ action: 'scroll', deltaY: e.deltaY });
          }}
          className={`w-full h-full object-contain touch-none ${
            streamActive
              ? remoteControlEnabled && agentOnline
                ? 'cursor-crosshair opacity-100'
                : 'opacity-100'
              : 'opacity-0 pointer-events-none'
          }`}
        />

        {!streamActive && (
          <div
            dir={language === 'ar' ? 'rtl' : 'ltr'}
            className="absolute inset-0 overflow-y-auto os-scroll flex flex-col items-center justify-center p-4 text-center text-slate-200 max-w-xl mx-auto space-y-3"
          >
            <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0">
              <Wifi className="w-5 h-5 text-sky-400" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white">
                {language === 'ar'
                  ? 'ربط شاشة الكمبيوتر الحقيقي والتحكم به'
                  : 'Connect & Control Your Real Windows PC'}
              </h3>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'افتح رابط البث على متصفح الكمبيوتر الحقيقي واضغط «بدء مشاركة الشاشة»، وللتحكم بالفأرة والكتابة شغّل أمر الوكيل على Windows.'
                  : 'Open the broadcast URL on your PC browser to stream the screen, and run the Windows PowerShell agent to enable mouse & keyboard control.'}
              </p>
              {wsError && (
                <p className="text-[11px] text-amber-300 font-medium">{wsError}</p>
              )}
            </div>

            <div className="w-full bg-slate-900/95 border border-slate-700 rounded-xl p-3 text-start space-y-2.5">
              <div className="text-[11px] font-semibold text-sky-300">
                {language === 'ar'
                  ? '1. افتح هذا الرابط على متصفح الكمبيوتر الحقيقي:'
                  : '1. Open this link on your Windows PC browser:'}
              </div>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  dir="ltr"
                  value={hostShareUrl}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px] text-slate-200 font-mono-tabular"
                />
                <button
                  type="button"
                  onClick={handleCopyHostUrl}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
                >
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{language === 'ar' ? 'نسخ' : 'Copy'}</span>
                </button>
              </div>

              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-300 font-medium">
                    {language === 'ar'
                      ? '2. تفعيل التحكم بالفأرة ولوحة المفاتيح (PowerShell):'
                      : '2. Enable mouse & keyboard control (PowerShell):'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyPsCommand}
                      className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-semibold flex items-center gap-1"
                    >
                      {copiedCmd ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{language === 'ar' ? 'نسخ أمر التشغيل' : 'Copy Command'}</span>
                    </button>
                    <a
                      href={agentDownloadUrl}
                      download={`pcmaster-agent-${sessionId}.ps1`}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-[11px] font-semibold flex items-center gap-1"
                    >
                      <Download className="w-3 h-3 text-emerald-400" />
                      <span>.ps1</span>
                    </a>
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleJoinSession}
                className="pt-2 border-t border-slate-800 flex items-center gap-2"
              >
                <span className="text-[11px] text-slate-400 shrink-0">
                  {language === 'ar' ? 'أو أدخل رمز جلسة جاهز:' : 'Join code:'}
                </span>
                <input
                  dir="ltr"
                  value={joinCodeDraft}
                  onChange={(e) => setJoinCodeDraft(e.target.value)}
                  placeholder="ABC123"
                  className="w-28 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] text-white font-mono-tabular uppercase"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] text-white font-semibold"
                >
                  {language === 'ar' ? 'انضمام' : 'Join'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Stage Overlay Controls (Contained inside stage) */}
        <div className="absolute bottom-2.5 end-2.5 flex items-center gap-1.5 z-10">
          {videoDims && (
            <span className="px-2 py-1 rounded bg-slate-900/85 border border-white/15 text-[10px] text-slate-200 tabular-nums">
              {videoDims.w}×{videoDims.h}
            </span>
          )}
          <button
            type="button"
            onClick={() => setRemoteControlEnabled((v) => !v)}
            className={`px-2.5 py-1 rounded text-[11px] font-medium border flex items-center gap-1 ${
              remoteControlEnabled
                ? 'bg-sky-600/90 border-sky-400 text-white'
                : 'bg-slate-900/85 border-white/15 text-slate-300'
            }`}
          >
            <MousePointer2 className="w-3 h-3" />
            <span>
              {language === 'ar'
                ? remoteControlEnabled
                  ? 'التحكم بالفأرة: مفعّل'
                  : 'مشاهدة فقط'
                : remoteControlEnabled
                ? 'Mouse Control: ON'
                : 'View Only'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleToggleContainedFullscreen}
            className="px-2 py-1 rounded bg-slate-900/90 border border-white/15 text-white hover:bg-slate-800 flex items-center gap-1 text-[11px]"
            title={
              isFullscreen
                ? language === 'ar'
                  ? 'تصغير الشاشة'
                  : 'Exit Fullscreen'
                : language === 'ar'
                ? 'تكبير داخل المحاكي'
                : 'Expand Inside Simulator'
            }
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>{language === 'ar' ? 'رجوع' : 'Back'}</span>
              </>
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Bottom Remote Keyboard & Agent Bar */}
      <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        <form onSubmit={handleSendText} className="flex-1 min-w-[200px] flex items-center gap-2">
          <Keyboard className="w-4 h-4 text-slate-500 shrink-0" />
          <input
            value={textToSend}
            onChange={(e) => setTextToSend(e.target.value)}
            disabled={!agentOnline}
            placeholder={
              agentOnline
                ? language === 'ar'
                  ? 'اكتب نصاً لإرساله إلى الكمبيوتر الحقيقي...'
                  : 'Type text to send to Windows PC...'
                : language === 'ar'
                ? 'شغّل وكيل ويندوز لتفعيل الإرسال المباشر للنص والفأرة'
                : 'Run Windows Agent to enable text & mouse input'
            }
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs disabled:bg-slate-100"
          />
          <button
            type="submit"
            disabled={!agentOnline || !textToSend}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-semibold flex items-center gap-1"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'إرسال' : 'Send'}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { label: 'Enter', keys: '{ENTER}' },
            { label: 'Backspace', keys: '{BACKSPACE}' },
            { label: 'Esc', keys: '{ESC}' },
            { label: 'Alt+Tab', keys: '%{TAB}' },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              disabled={!agentOnline}
              onClick={() => sendInputCommand({ action: 'key', key: item.keys })}
              className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-mono-tabular"
            >
              {item.label}
            </button>
          ))}
          <a
            href={agentDownloadUrl}
            download={`pcmaster-agent-${sessionId}.ps1`}
            className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium flex items-center gap-1"
          >
            <Terminal className="w-3 h-3 text-sky-600" />
            <span>{language === 'ar' ? 'ملف الوكيل' : 'Agent .ps1'}</span>
          </a>
        </div>
      </div>
    </div>
  );
};

interface RealPCHostBroadcasterProps {
  sessionId: string;
  onExit: () => void;
}

export const RealPCHostBroadcaster: React.FC<RealPCHostBroadcasterProps> = ({
  sessionId,
  onExit,
}) => {
  const [wsConnected, setWsConnected] = useState(false);
  const [viewerOnline, setViewerOnline] = useState(false);
  const [agentOnline, setAgentOnline] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  const sendSignal = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  }, []);

  const stopSharing = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = null;
    }
    setSharing(false);
  }, []);

  const startOffer = useCallback(async () => {
    const stream = streamRef.current;
    if (!stream) return;
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        sendSignal({ type: 'ice-candidate', candidate: ev.candidate });
      }
    };
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendSignal({ type: 'offer', sdp: pc.localDescription });
  }, [sendSignal]);

  useEffect(() => {
    const origin =
      typeof window !== 'undefined' && window.location.origin.startsWith('http')
        ? window.location.origin
        : DEFAULT_CLOUD_RELAY_URL;
    const ws = new WebSocket(buildMirrorWsUrl(origin, sessionId, 'host'));
    wsRef.current = ws;

    const pingInterval = window.setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, 20000);

    ws.onopen = () => {
      setWsConnected(true);
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(String(event.data));
        if (msg.type === 'presence') {
          const hasViewer = Number(msg.viewerCount) > 0;
          const hasAgent = Number(msg.agentCount) > 0;
          setViewerOnline(hasViewer);
          setAgentOnline(hasAgent);
          if (hasViewer && streamRef.current && !pcRef.current) {
            await startOffer();
          }
        } else if (msg.type === 'request-offer' && streamRef.current) {
          await startOffer();
        } else if (msg.type === 'answer' && msg.sdp && pcRef.current) {
          await pcRef.current.setRemoteDescription(
            new RTCSessionDescription(msg.sdp),
          );
        } else if (msg.type === 'ice-candidate' && msg.candidate && pcRef.current) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
        }
      } catch {
        // ignore
      }
    };

    return () => {
      window.clearInterval(pingInterval);
      stopSharing();
      ws.close();
    };
  }, [sessionId, startOffer, stopSharing]);

  const handleStartBroadcast = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setErrorMsg('هذا المتصفح لا يدعم التقاط الشاشة عبر getDisplayMedia.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: false,
      });
      streamRef.current = stream;
      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => stopSharing();
      }
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
      }
      setSharing(true);
      await startOffer();
    } catch {
      setErrorMsg('تم إلغاء اختيار الشاشة أو رُفضت الصلاحية.');
    }
  };

  const agentUrl = `/api/pc-mirror/agent-script?session=${encodeURIComponent(
    sessionId,
  )}`;

  return (
    <div dir="rtl" className="min-h-screen bg-[#F4F6F9] text-slate-900 p-4 sm:p-8">
      <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-sky-700">PC MASTER · HOST STREAM</div>
            <h1 className="text-lg font-bold text-slate-900 mt-0.5">
              بث شاشة الكمبيوتر الحقيقي إلى المحاكي
            </h1>
          </div>
          <div className="flex items-center gap-2 text-xs tabular-nums">
            <span className="px-2.5 py-1 rounded bg-slate-100 border border-slate-200 font-semibold">
              جلسة: {sessionId}
            </span>
            <button
              type="button"
              onClick={onExit}
              className="px-3 py-1 rounded border border-slate-200 hover:bg-slate-50"
            >
              فتح المحاكي هنا
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <div className="text-slate-500">حالة الخادم</div>
              <div className="font-bold mt-1 text-slate-900">
                {wsConnected ? 'متصل بالخادم' : 'غير متصل'}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <div className="text-slate-500">المتلقي (الهاتف / المحاكي)</div>
              <div className="font-bold mt-1 text-slate-900">
                {viewerOnline ? 'متصل وجاهز' : 'بانتظار فتح صفحة العرض'}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <div className="text-slate-500">وكيل الفأرة والكتابة (.ps1)</div>
              <div className="font-bold mt-1 text-slate-900">
                {agentOnline ? 'نشط ومرتبط' : 'اختياري — غير مشغل بعد'}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-red-800 text-xs">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {!sharing ? (
              <button
                type="button"
                onClick={handleStartBroadcast}
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold flex items-center gap-2"
              >
                <Monitor className="w-4 h-4" />
                <span>بدء مشاركة شاشة الكمبيوتر</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopSharing}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold flex items-center gap-2"
              >
                <Square className="w-4 h-4" />
                <span>إيقاف البث</span>
              </button>
            )}

            <a
              href={agentUrl}
              download={`pcmaster-agent-${sessionId}.ps1`}
              className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-2"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              <span>تنزيل وكيل التحكم بالفأرة لـ Windows</span>
            </a>
          </div>

          <div className="aspect-video bg-slate-950 rounded-xl overflow-hidden border border-slate-200 flex items-center justify-center">
            <video
              ref={previewVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-contain"
            />
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-sky-600" />
              <span>خطوة تشغيل وكيل التحكم الحقيقي على ويندوز:</span>
            </div>
            <p className="text-slate-600 leading-relaxed">
              بعد تنزيل الملف <span className="font-mono-tabular">pcmaster-agent-{sessionId}.ps1</span> في مجلد التنزيلات، افتح PowerShell وشغّل الأمر التالي لتفعيل تحريك الفأرة والضغط من المحاكي:
            </p>
            <pre
              dir="ltr"
              className="p-2.5 rounded-lg bg-slate-900 text-emerald-300 text-[11px] overflow-x-auto font-mono-tabular"
            >
              {`powershell -ExecutionPolicy Bypass -File "$HOME\\Downloads\\pcmaster-agent-${sessionId}.ps1"`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
