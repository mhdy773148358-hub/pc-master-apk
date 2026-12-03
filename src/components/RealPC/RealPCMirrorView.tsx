import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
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
  ShieldCheck,
  Square,
  Terminal,
  Wifi,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';

function createSessionCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/pc-mirror`;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

export const RealPCMirrorView: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const showToast = useSimulatorStore((s) => s.showToast);

  const [sessionId, setSessionId] = useState<string>(() => createSessionCode());
  const [wsConnected, setWsConnected] = useState(false);
  const [hostOnline, setHostOnline] = useState(false);
  const [agentOnline, setAgentOnline] = useState(false);
  const [streamActive, setStreamActive] = useState(false);
  const [remoteControlEnabled, setRemoteControlEnabled] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [textToSend, setTextToSend] = useState('');
  const [videoDims, setVideoDims] = useState<{ w: number; h: number } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const lastMoveSentRef = useRef<number>(0);

  const hostShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?pcHost=${encodeURIComponent(sessionId)}`
      : `/?pcHost=${sessionId}`;

  const agentDownloadUrl = `/api/pc-mirror/agent-script?session=${encodeURIComponent(
    sessionId,
  )}`;

  const closePeerConnection = useCallback(() => {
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

  const sendSignal = useCallback((targetRole: 'host', data: unknown) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'signal', targetRole, data }));
  }, []);

  const sendInputCommand = useCallback(
    (payload: Record<string, unknown>) => {
      if (!remoteControlEnabled) return;
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({ type: 'input', payload }));
    },
    [remoteControlEnabled],
  );

  useEffect(() => {
    let cancelled = false;
    closePeerConnection();
    setHostOnline(false);
    setAgentOnline(false);
    setWsConnected(false);

    const ws = new WebSocket(getWsUrl());
    wsRef.current = ws;

    const ensurePeer = () => {
      if (pcRef.current) return pcRef.current;
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal('host', { type: 'ice-candidate', candidate: ev.candidate });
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

    ws.onopen = () => {
      if (cancelled) return;
      setWsConnected(true);
      ws.send(JSON.stringify({ type: 'join', sessionId, role: 'viewer' }));
    };

    ws.onclose = () => {
      if (cancelled) return;
      setWsConnected(false);
    };

    ws.onmessage = async (event) => {
      if (cancelled) return;
      try {
        const msg = JSON.parse(String(event.data));
        if (msg.type === 'session-state') {
          setHostOnline(Boolean(msg.hasHost));
          setAgentOnline(Boolean(msg.hasAgent));
          if (msg.hasHost) {
            sendSignal('host', { type: 'request-offer' });
          }
        } else if (msg.type === 'peer-joined') {
          if (msg.role === 'host') {
            setHostOnline(true);
            sendSignal('host', { type: 'request-offer' });
          } else if (msg.role === 'agent') {
            setAgentOnline(true);
          }
        } else if (msg.type === 'peer-left') {
          if (msg.role === 'host') {
            setHostOnline(false);
            closePeerConnection();
          } else if (msg.role === 'agent') {
            setAgentOnline(false);
          }
        } else if (msg.type === 'signal' && msg.data) {
          const data = msg.data;
          if (data.type === 'offer' && data.sdp) {
            closePeerConnection();
            const pc = ensurePeer();
            await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendSignal('host', { type: 'answer', sdp: pc.localDescription });
          } else if (data.type === 'ice-candidate' && data.candidate) {
            const pc = pcRef.current;
            if (pc) {
              await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
            }
          }
        }
      } catch {
        // Ignore malformed signal payload
      }
    };

    return () => {
      cancelled = true;
      closePeerConnection();
      ws.close();
      wsRef.current = null;
    };
  }, [closePeerConnection, sendSignal, sessionId]);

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

  const handleToggleFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      try {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } catch {
        setIsFullscreen((v) => !v);
      }
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textToSend) return;
    sendInputCommand({ kind: 'text', text: textToSend });
    setTextToSend('');
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
      {/* Header Status Strip */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
            <Monitor className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {language === 'ar'
                ? 'عرض والتحكم بالكمبيوتر الحقيقي (بث مباشر)'
                : 'Real Windows PC Mirror & Control'}
            </h2>
            <p className="text-[11px] text-slate-500">
              {language === 'ar'
                ? 'اعرض شاشة لابتوبك الحقيقي عبر WebRTC وتحكم بالفأرة عبر سكريبت ويندوز المرافق.'
                : 'Stream your physical Windows screen via WebRTC and control mouse/keyboard via companion agent.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
          <span className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700 font-semibold">
            {language === 'ar' ? `الجلسة: ${sessionId}` : `Session: ${sessionId}`}
          </span>
          <span
            className={`px-2.5 py-1 rounded-md border font-medium ${
              wsConnected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-slate-100 text-slate-600'
            }`}
          >
            {wsConnected
              ? language === 'ar'
                ? 'الخادم متصل'
                : 'Relay Connected'
              : language === 'ar'
              ? 'جاري الاتصال...'
              : 'Connecting...'}
          </span>
          <span
            className={`px-2.5 py-1 rounded-md border font-medium ${
              hostOnline
                ? 'border-sky-200 bg-sky-50 text-sky-800'
                : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            {hostOnline
              ? language === 'ar'
                ? 'الشاشة تبث'
                : 'Screen Streaming'
              : language === 'ar'
              ? 'بانتظار الشاشة'
              : 'Waiting Host'}
          </span>
          <span
            className={`px-2.5 py-1 rounded-md border font-medium ${
              agentOnline
                ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
                : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            {agentOnline
              ? language === 'ar'
                ? 'وكيل الفأرة متصل'
                : 'Mouse Agent Ready'
              : language === 'ar'
              ? 'وكيل الفأرة غير متصل'
              : 'Agent Offline'}
          </span>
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

      {/* Live Video Stage */}
      <div
        ref={stageRef}
        dir="ltr"
        className={`relative bg-slate-950 flex items-center justify-center overflow-hidden ${
          isFullscreen ? 'w-screen h-screen' : 'aspect-video min-h-[340px]'
        }`}
        onContextMenu={(e) => {
          if (!streamActive || !remoteControlEnabled) return;
          e.preventDefault();
          const coords = computeNormalizedCoords(e.clientX, e.clientY);
          if (coords) {
            sendInputCommand({ kind: 'click', button: 'right', ...coords });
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
              sendInputCommand({ kind: 'move', ...coords });
            }
          }}
          onPointerDown={(e) => {
            if (!streamActive || !agentOnline || !remoteControlEnabled) return;
            if (e.button !== 0) return;
            const coords = computeNormalizedCoords(e.clientX, e.clientY);
            if (coords) {
              sendInputCommand({ kind: 'down', button: 'left', ...coords });
            }
          }}
          onPointerUp={(e) => {
            if (!streamActive || !agentOnline || !remoteControlEnabled) return;
            if (e.button !== 0) return;
            const coords = computeNormalizedCoords(e.clientX, e.clientY);
            if (coords) {
              sendInputCommand({ kind: 'up', button: 'left', ...coords });
            }
          }}
          onDoubleClick={(e) => {
            if (!streamActive || !agentOnline || !remoteControlEnabled) return;
            const coords = computeNormalizedCoords(e.clientX, e.clientY);
            if (coords) {
              sendInputCommand({ kind: 'dblclick', button: 'left', ...coords });
            }
          }}
          onWheel={(e) => {
            if (!streamActive || !agentOnline || !remoteControlEnabled) return;
            sendInputCommand({ kind: 'wheel', deltaY: e.deltaY });
          }}
          className={`w-full h-full object-contain ${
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
            className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-200 max-w-xl mx-auto space-y-4"
          >
            <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center">
              <Wifi className="w-6 h-6 text-sky-400" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-white">
                {language === 'ar'
                  ? 'ربط شاشة الكمبيوتر الحقيقي بخطوتين'
                  : 'Connect Your Windows PC in 2 Steps'}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'افتح رابط البث على متصفح الكمبيوتر الحقيقي واضغط «مشاركة الشاشة». وللتحكم بالفأرة والكتابة من هنا، شغّل ملف وكيل ويندوز المرافق.'
                  : 'Open the broadcast link on your real PC browser and start screen sharing. To control the mouse and keyboard from here, run the companion Windows PowerShell agent.'}
              </p>
            </div>

            <div className="w-full bg-slate-900/90 border border-slate-700 rounded-xl p-3 text-start space-y-2.5">
              <div className="text-[11px] font-semibold text-sky-300">
                {language === 'ar'
                  ? '1. افتح هذا الرابط في متصفح الكمبيوتر الحقيقي:'
                  : '1. Open this URL on your Windows PC browser:'}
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

              <div className="pt-1 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-300">
                  {language === 'ar'
                    ? '2. للتحكم بالفأرة ولوحة المفاتيح على ويندوز:'
                    : '2. For Windows mouse & keyboard control:'}
                </span>
                <a
                  href={agentDownloadUrl}
                  download={`pcmaster-agent-${sessionId}.ps1`}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-[11px] font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {language === 'ar'
                      ? 'تنزيل وكيل ويندوز (.ps1)'
                      : 'Download Windows Agent (.ps1)'}
                  </span>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Stage Overlay Controls */}
        <div className="absolute bottom-2.5 end-2.5 flex items-center gap-1.5">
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
            onClick={handleToggleFullscreen}
            className="p-1.5 rounded bg-slate-900/85 border border-white/15 text-white hover:bg-slate-800"
            title={language === 'ar' ? 'ملء الشاشة' : 'Fullscreen'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Bottom Remote Keyboard & Agent Bar */}
      <div className="p-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <form onSubmit={handleSendText} className="flex-1 min-w-[220px] flex items-center gap-2">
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
                ? 'شغّل وكيل ويندوز (.ps1) لتفعيل الإرسال المباشر للنص والفأرة'
                : 'Run Windows Agent (.ps1) to enable direct text & mouse input'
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
              onClick={() => sendInputCommand({ kind: 'hotkey', keys: item.keys })}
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

  const sendSignal = useCallback((data: unknown) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'signal', targetRole: 'viewer', data }));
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
    const ws = new WebSocket(getWsUrl());
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      ws.send(JSON.stringify({ type: 'join', sessionId, role: 'host' }));
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(String(event.data));
        if (msg.type === 'session-state') {
          setViewerOnline(Boolean(msg.hasViewer));
          setAgentOnline(Boolean(msg.hasAgent));
        } else if (msg.type === 'peer-joined') {
          if (msg.role === 'viewer') {
            setViewerOnline(true);
            if (streamRef.current) {
              await startOffer();
            }
          } else if (msg.role === 'agent') {
            setAgentOnline(true);
          }
        } else if (msg.type === 'peer-left') {
          if (msg.role === 'viewer') setViewerOnline(false);
          if (msg.role === 'agent') setAgentOnline(false);
        } else if (msg.type === 'signal' && msg.data) {
          const data = msg.data;
          if (data.type === 'request-offer' && streamRef.current) {
            await startOffer();
          } else if (data.type === 'answer' && data.sdp && pcRef.current) {
            await pcRef.current.setRemoteDescription(
              new RTCSessionDescription(data.sdp),
            );
          } else if (data.type === 'ice-candidate' && data.candidate && pcRef.current) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(data.candidate));
          }
        }
      } catch {
        // ignore
      }
    };

    return () => {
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
