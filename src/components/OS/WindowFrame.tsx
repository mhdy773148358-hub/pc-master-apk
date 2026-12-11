import React, { useEffect, useRef } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { WindowInstance } from '../../types/simulation';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { hapticTap } from '../../core/HapticsEngine';
import { FileExplorerApp } from '../../apps/FileExplorerApp';
import { BrowserApp } from '../../apps/BrowserApp';
import { WriterApp } from '../../apps/WriterApp';
import { AppStoreApp } from '../../apps/AppStoreApp';
import { MediaPlayerApp } from '../../apps/MediaPlayerApp';
import { CameraApp } from '../../apps/CameraApp';
import { AppLauncherApp } from '../../apps/AppLauncherApp';
import { GamesApp } from '../../apps/GamesApp';
import { SettingsApp } from '../../apps/SettingsApp';
import {
  CalculatorApp,
  CodePadApp,
  PhotoStudioApp,
  SecurityShieldApp,
} from '../../apps/MiniApps';
import {
  SystemInfoApp,
  TaskManagerApp,
  TerminalApp,
} from '../../apps/SystemToolsApps';
import { RealPCMirrorView } from '../RealPC/RealPCMirrorView';
import { ROOT_IDS } from '../../core/FileSystemEngine';

interface WindowFrameProps {
  win: WindowInstance;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

export const WindowFrame: React.FC<WindowFrameProps> = ({ win, containerRef }) => {
  const language = useSimulatorStore((s) => s.language);
  const activeWindowId = useSimulatorStore((s) => s.desktop.activeWindowId);
  const focusWindow = useSimulatorStore((s) => s.focusWindow);
  const closeWindow = useSimulatorStore((s) => s.closeWindow);
  const minimizeWindow = useSimulatorStore((s) => s.minimizeWindow);
  const toggleMaximizeWindow = useSimulatorStore((s) => s.toggleMaximizeWindow);
  const moveWindow = useSimulatorStore((s) => s.moveWindow);

  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    winX: number;
    winY: number;
  } | null>(null);

  useEffect(() => {
    const onGlobalMouseMove = (e: MouseEvent) => {
      if (!dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.pointerX;
      const dy = e.clientY - dragStartRef.current.pointerY;
      const maxW = containerRef.current?.clientWidth || 1000;
      const maxH = containerRef.current?.clientHeight || 620;
      const nextX = Math.max(0, Math.min(maxW - 180, dragStartRef.current.winX + dx));
      const nextY = Math.max(0, Math.min(maxH - 80, dragStartRef.current.winY + dy));
      moveWindow(win.id, nextX, nextY);
    };
    const onGlobalMouseUp = () => {
      dragStartRef.current = null;
    };
    window.addEventListener('mousemove', onGlobalMouseMove);
    window.addEventListener('mouseup', onGlobalMouseUp);
    return () => {
      window.removeEventListener('mousemove', onGlobalMouseMove);
      window.removeEventListener('mouseup', onGlobalMouseUp);
    };
  }, [containerRef, moveWindow, win.id]);

  if (win.isMinimized) return null;

  const isActive = activeWindowId === win.id;

  const onHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    focusWindow(win.id);
    if (win.isMaximized) return;
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      winX: win.x,
      winY: win.y,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events from 3D touchpad use global mousemove/mouseup
    }
  };

  const onHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;
    const maxW = containerRef.current?.clientWidth || 1000;
    const maxH = containerRef.current?.clientHeight || 620;
    const nextX = Math.max(0, Math.min(maxW - 180, dragStartRef.current.winX + dx));
    const nextY = Math.max(0, Math.min(maxH - 80, dragStartRef.current.winY + dy));
    moveWindow(win.id, nextX, nextY);
  };

  const onHeaderPointerUp = () => {
    dragStartRef.current = null;
  };

  const renderAppBody = () => {
    switch (win.appId) {
      case 'explorer':
        return (
          <FileExplorerApp
            initialFolderId={win.payload?.folderId}
            initialHostDrive={win.payload?.hostDrive}
            initialHostPath={win.payload?.hostPath}
            winId={win.id}
            isWindowMaximized={win.isMaximized}
          />
        );
      case 'recycle':
        return (
          <FileExplorerApp
            initialFolderId={ROOT_IDS.RECYCLE}
            winId={win.id}
            isWindowMaximized={win.isMaximized}
          />
        );
      case 'browser':
        return <BrowserApp brand="edge" />;
      case 'chrome':
        return <BrowserApp brand="chrome" />;
      case 'writer':
        return <WriterApp initialFileId={win.payload?.fileId} />;
      case 'store':
        return <AppStoreApp />;
      case 'media':
        return (
          <MediaPlayerApp
            initialMediaId={win.payload?.mediaId}
            initialRealMediaKey={win.payload?.realMediaKey}
            winId={win.id}
            isWindowMaximized={win.isMaximized}
          />
        );
      case 'camera':
        return <CameraApp />;
      case 'launcher':
        return <AppLauncherApp />;
      case 'games':
        return <GamesApp />;
      case 'settings':
        return <SettingsApp initialSection={win.payload?.settingsSection} />;
      case 'calculator':
        return <CalculatorApp />;
      case 'photostudio':
        return <PhotoStudioApp />;
      case 'codepad':
        return <CodePadApp />;
      case 'securityshield':
        return <SecurityShieldApp />;
      case 'terminal':
        return <TerminalApp adminMode={win.payload?.adminMode} />;
      case 'taskmgr':
        return <TaskManagerApp />;
      case 'sysinfo':
        return <SystemInfoApp />;
      case 'pcmirror':
        return <RealPCMirrorView embeddedInDesktop winId={win.id} />;
      default:
        return null;
    }
  };

  const style: React.CSSProperties = win.isMaximized
    ? {
        inset: 0,
        bottom: 46,
        zIndex: win.zIndex,
      }
    : {
        left: win.x,
        top: win.y,
        width: `min(${win.width}px, calc(100% - 16px))`,
        height: `min(${win.height}px, calc(100% - 58px))`,
        zIndex: win.zIndex,
      };

  return (
    <div
      data-pc-window-active={isActive ? 'true' : 'false'}
      onMouseDown={() => focusWindow(win.id)}
      style={style}
      className={`absolute flex flex-col rounded-xl overflow-hidden bg-white shadow-2xl border ${
        isActive
          ? 'border-sky-500/70 ring-1 ring-sky-500/25'
          : 'border-slate-300/90'
      }`}
    >
      {/* Windows 11 Authentic Title Bar */}
      <div
        onPointerDown={onHeaderPointerDown}
        onPointerMove={onHeaderPointerMove}
        onPointerUp={onHeaderPointerUp}
        onDoubleClick={() => toggleMaximizeWindow(win.id)}
        className={`h-10 sm:h-9 flex items-center justify-between border-b select-none cursor-move shrink-0 ${
          isActive
            ? 'bg-[#F3F6FA] text-slate-900 border-slate-200'
            : 'bg-slate-100 text-slate-500 border-slate-200'
        }`}
      >
        <span className="px-3 text-xs font-semibold truncate">
          {language === 'ar' ? win.titleAr : win.titleEn}
          {win.payload?.adminMode
            ? language === 'ar'
              ? ' (مسؤول)'
              : ' (Administrator)'
            : ''}
        </span>

        {/* Window Controls: Minimize (-), Maximize/Restore (□), Close (X red hover) */}
        <div className="flex items-center h-full shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              hapticTap('light');
              minimizeWindow(win.id);
            }}
            className="w-10 h-full hover:bg-slate-200/80 flex items-center justify-center transition-colors"
            title={language === 'ar' ? 'تصغير' : 'Minimize'}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              hapticTap('light');
              toggleMaximizeWindow(win.id);
            }}
            className="w-10 h-full hover:bg-slate-200/80 flex items-center justify-center transition-colors"
            title={language === 'ar' ? 'تكبير / استعادة' : 'Maximize / Restore'}
          >
            {win.isMaximized ? (
              <Minimize2 className="w-3 h-3" />
            ) : (
              <Maximize2 className="w-3 h-3" />
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              hapticTap('light');
              closeWindow(win.id);
            }}
            className="w-11 h-full hover:bg-[#C42B1C] hover:text-white flex items-center justify-center transition-colors"
            title={language === 'ar' ? 'إغلاق' : 'Close'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Window Content */}
      <div className="flex-1 min-h-0 overflow-hidden">{renderAppBody()}</div>
    </div>
  );
};
