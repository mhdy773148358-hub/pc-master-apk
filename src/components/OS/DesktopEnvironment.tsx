import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Cpu,
  Edit3,
  Eye,
  FileText,
  Folder,
  FolderOpen,
  Gamepad2,
  Globe,
  HardDrive,
  Link2,
  Paintbrush,
  Pin,
  PlayCircle,
  RefreshCw,
  Scissors,
  Settings,
  Shield,
  ShieldAlert,
  Store,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { AppId, VFSNode } from '../../types/simulation';
import { getChildren, ROOT_IDS } from '../../core/FileSystemEngine';
import {
  classifyMediaExtension,
  formatBytes,
  realMediaRegistry,
} from '../../core/RealStorageBridge';
import { STORE_APP_CATALOG } from '../../core/AppCatalog';
import { getWallpaperStyle } from '../../core/Wallpapers';
import { FilePropertiesModal } from '../../apps/SystemToolsApps';
import { WindowFrame } from './WindowFrame';
import { StartMenu } from './StartMenu';
import { Taskbar } from './Taskbar';

interface DesktopEnvironmentProps {
  nonTouchScreen?: boolean;
}

type DesktopContextTarget =
  | { kind: 'desktop' }
  | { kind: 'system'; appId: AppId; folderId?: string; label: string }
  | { kind: 'node'; nodeId: string };

export const DesktopEnvironment: React.FC<DesktopEnvironmentProps> = ({
  nonTouchScreen = false,
}) => {
  const language = useSimulatorStore((s) => s.language);
  const desktop = useSimulatorStore((s) => s.desktop);
  const hardware = useSimulatorStore((s) => s.hardware);
  const vfs = useSimulatorStore((s) => s.vfs);
  const installedApps = useSimulatorStore((s) => s.installedApps);
  const virtualCursor = useSimulatorStore((s) => s.virtualCursor);

  const openApp = useSimulatorStore((s) => s.openApp);
  const toggleStartMenu = useSimulatorStore((s) => s.toggleStartMenu);
  const markRightClickOpened = useSimulatorStore((s) => s.markRightClickOpened);
  const createVfsFolder = useSimulatorStore((s) => s.createVfsFolder);
  const createVfsFile = useSimulatorStore((s) => s.createVfsFile);
  const createVfsShortcut = useSimulatorStore((s) => s.createVfsShortcut);
  const renameVfsNode = useSimulatorStore((s) => s.renameVfsNode);
  const moveVfsNodes = useSimulatorStore((s) => s.moveVfsNodes);
  const copyNodesToUsb = useSimulatorStore((s) => s.setClipboard);
  const pasteClipboard = useSimulatorStore((s) => s.pasteClipboard);
  const deleteVfsNodes = useSimulatorStore((s) => s.deleteVfsNodes);
  const compressVfsNodes = useSimulatorStore((s) => s.compressVfsNodes);
  const extractVfsZip = useSimulatorStore((s) => s.extractVfsZip);
  const refreshDesktop = useSimulatorStore((s) => s.refreshDesktop);
  const setDesktopIconSize = useSimulatorStore((s) => s.setDesktopIconSize);
  const setScreenResolution = useSimulatorStore((s) => s.setScreenResolution);
  const setDisplayScale = useSimulatorStore((s) => s.setDisplayScale);
  const togglePinTaskbarApp = useSimulatorStore((s) => s.togglePinTaskbarApp);
  const togglePinStartApp = useSimulatorStore((s) => s.togglePinStartApp);
  const openPropertiesModal = useSimulatorStore((s) => s.openPropertiesModal);
  const runDefenderScanOnNode = useSimulatorStore((s) => s.runDefenderScanOnNode);
  const toggleTaskView = useSimulatorStore((s) => s.toggleTaskView);
  const toggleRunDialog = useSimulatorStore((s) => s.toggleRunDialog);
  const setDesktopSortOrder = useSimulatorStore((s) => s.setDesktopSortOrder);
  const focusWindow = useSimulatorStore((s) => s.focusWindow);
  const closeWindow = useSimulatorStore((s) => s.closeWindow);
  const minimizeAllWindows = useSimulatorStore((s) => s.minimizeAllWindows);
  const showToast = useSimulatorStore((s) => s.showToast);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    target: DesktopContextTarget;
  } | null>(null);
  const [subMenu, setSubMenu] = useState<
    null | 'view' | 'sort' | 'resolution' | 'new' | 'sendTo'
  >(null);
  const [selectedIcons, setSelectedIcons] = useState<string[]>([]);
  const [renamingNodeId, setRenamingNodeId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [refreshFlash, setRefreshFlash] = useState(false);
  const [runCommandInput, setRunCommandInput] = useState('devmgmt.msc');

  useEffect(() => {
    if (desktop.desktopRefreshTick === 0) return;
    setRefreshFlash(true);
    const t = window.setTimeout(() => setRefreshFlash(false), 160);
    return () => window.clearTimeout(t);
  }, [desktop.desktopRefreshTick]);

  // Inside the 3D laptop screen, mark all text inputs/textareas with inputmode="none"
  // so mobile browsers never pop up the phone's soft keyboard over the 3D keyboard.
  useEffect(() => {
    if (!nonTouchScreen) return;
    const root = containerRef.current;
    if (!root) return;

    const applyNoSoftKeyboard = (scope: Element) => {
      if (scope.tagName === 'INPUT' || scope.tagName === 'TEXTAREA') {
        scope.setAttribute('inputmode', 'none');
      }
      scope.querySelectorAll('input, textarea').forEach((el) => {
        el.setAttribute('inputmode', 'none');
      });
    };

    applyNoSoftKeyboard(root);

    const observer = new MutationObserver((mutations) => {
      mutations.forEach((m) => {
        m.addedNodes.forEach((node) => {
          if (node instanceof Element) {
            applyNoSoftKeyboard(node);
          }
        });
      });
    });
    observer.observe(root, { childList: true, subtree: true });

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement
      ) {
        target.setAttribute('inputmode', 'none');
      }
    };
    root.addEventListener('focusin', onFocusIn, true);

    return () => {
      observer.disconnect();
      root.removeEventListener('focusin', onFocusIn, true);
    };
  }, [nonTouchScreen]);

  const rawDesktopFiles = getChildren(vfs, ROOT_IDS.DESKTOP);
  const desktopFiles =
    desktop.desktopSortOrder === 'name'
      ? [...rawDesktopFiles].sort((a, b) => a.name.localeCompare(b.name))
      : desktop.desktopSortOrder === 'type'
      ? [...rawDesktopFiles].sort((a, b) => a.type.localeCompare(b.type))
      : rawDesktopFiles;

  // Handle Desktop-level Windows keyboard shortcuts (when no FileExplorer/Writer/CodePad window is focused)
  useEffect(() => {
    const onShortcut = (e: Event) => {
      const detail = (e as CustomEvent<{ action: string }>).detail;
      if (!detail) return;
      const activeWin = desktop.windows.find(
        (w) => w.id === desktop.activeWindowId && !w.isMinimized,
      );
      if (
        activeWin &&
        ['explorer', 'recycle', 'writer', 'codepad'].includes(activeWin.appId)
      ) {
        return;
      }

      const selectedNodeIds = selectedIcons.filter((id) => Boolean(vfs[id]));
      if (detail.action === 'selectAll') {
        setSelectedIcons(desktopFiles.map((n) => n.id));
      } else if (detail.action === 'copy' && selectedNodeIds.length > 0) {
        copyNodesToUsb('copy', selectedNodeIds);
      } else if (detail.action === 'cut' && selectedNodeIds.length > 0) {
        copyNodesToUsb('cut', selectedNodeIds);
      } else if (detail.action === 'paste' && desktop.clipboard) {
        pasteClipboard(ROOT_IDS.DESKTOP);
      } else if (
        (detail.action === 'delete' || detail.action === 'permDelete') &&
        selectedNodeIds.length > 0
      ) {
        deleteVfsNodes(selectedNodeIds);
        setSelectedIcons([]);
      } else if (detail.action === 'refresh') {
        setRefreshFlash(true);
        window.setTimeout(() => setRefreshFlash(false), 160);
      }
    };
    window.addEventListener('pcmaster:shortcut', onShortcut);
    return () => window.removeEventListener('pcmaster:shortcut', onShortcut);
  }, [
    copyNodesToUsb,
    deleteVfsNodes,
    desktop.activeWindowId,
    desktop.clipboard,
    desktop.windows,
    desktopFiles,
    pasteClipboard,
    selectedIcons,
    vfs,
  ]);

  // Handle Desktop-level Windows keyboard shortcuts (when no FileExplorer/Writer/CodePad window is focused)
  useEffect(() => {
    const onShortcut = (e: Event) => {
      const detail = (e as CustomEvent<{ action: string }>).detail;
      if (!detail) return;
      const activeWin = desktop.windows.find(
        (w) => w.id === desktop.activeWindowId && !w.isMinimized,
      );
      if (
        activeWin &&
        ['explorer', 'recycle', 'writer', 'codepad'].includes(activeWin.appId)
      ) {
        return;
      }

      const selectedNodeIds = selectedIcons.filter((id) => Boolean(vfs[id]));
      if (detail.action === 'selectAll') {
        setSelectedIcons(desktopFiles.map((n) => n.id));
      } else if (detail.action === 'copy' && selectedNodeIds.length > 0) {
        copyNodesToUsb('copy', selectedNodeIds);
      } else if (detail.action === 'cut' && selectedNodeIds.length > 0) {
        copyNodesToUsb('cut', selectedNodeIds);
      } else if (detail.action === 'paste' && desktop.clipboard) {
        pasteClipboard(ROOT_IDS.DESKTOP);
      } else if (
        (detail.action === 'delete' || detail.action === 'permDelete') &&
        selectedNodeIds.length > 0
      ) {
        deleteVfsNodes(selectedNodeIds);
        setSelectedIcons([]);
      } else if (detail.action === 'refresh') {
        setRefreshFlash(true);
        window.setTimeout(() => setRefreshFlash(false), 160);
      }
    };
    window.addEventListener('pcmaster:shortcut', onShortcut);
    return () => window.removeEventListener('pcmaster:shortcut', onShortcut);
  }, [
    copyNodesToUsb,
    deleteVfsNodes,
    desktop.activeWindowId,
    desktop.clipboard,
    desktop.windows,
    desktopFiles,
    pasteClipboard,
    selectedIcons,
    vfs,
  ]);

  const executeRunCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = runCommandInput.trim().toLowerCase();
    toggleRunDialog(false);
    if (!cmd) return;
    if (cmd === 'cmd' || cmd === 'powershell') {
      openApp('terminal');
    } else if (cmd === 'calc' || cmd === 'calculator') {
      openApp('calculator');
    } else if (cmd === 'devmgmt.msc' || cmd === 'winver' || cmd === 'msinfo32') {
      openApp('sysinfo');
    } else if (cmd === 'diskmgmt.msc' || cmd === 'explorer') {
      openApp('explorer', { folderId: ROOT_IDS.THIS_PC });
    } else if (cmd === 'taskmgr') {
      openApp('taskmgr');
    } else if (cmd === 'control' || cmd === 'ms-settings:') {
      openApp('settings');
    } else if (cmd === 'notepad' || cmd === 'write') {
      openApp('writer');
    } else if (cmd === 'msedge') {
      openApp('browser');
    } else if (cmd === 'chrome' || cmd === 'google') {
      openApp('chrome');
    } else {
      showToast(
        language === 'ar'
          ? `لم يتم العثور على الأمر '${cmd}'. جرب: cmd, calc, devmgmt.msc, taskmgr, control`
          : `Windows cannot find '${cmd}'. Try: cmd, calc, devmgmt.msc, taskmgr, control`,
        'warn',
      );
    }
  };

  const systemIcons: Array<{
    key: string;
    id: AppId;
    folderId?: string;
    ar: string;
    en: string;
    icon: React.ComponentType<{ className?: string }>;
    color: string;
  }> = [
    {
      key: 'this_pc',
      id: 'explorer',
      folderId: ROOT_IDS.THIS_PC,
      ar: 'الكمبيوتر الشخصي',
      en: 'This PC',
      icon: HardDrive,
      color: 'text-sky-300',
    },
    {
      key: 'sysinfo',
      id: 'sysinfo',
      ar: 'إدارة الأجهزة',
      en: 'Device Manager',
      icon: Cpu,
      color: 'text-cyan-300',
    },
    {
      key: 'explorer',
      id: 'explorer',
      ar: 'مستكشف الملفات',
      en: 'File Explorer',
      icon: Folder,
      color: 'text-amber-300',
    },
    {
      key: 'browser',
      id: 'browser',
      ar: 'Microsoft Edge',
      en: 'Microsoft Edge',
      icon: Globe,
      color: 'text-sky-300',
    },
    {
      key: 'chrome',
      id: 'chrome',
      ar: 'Google Chrome',
      en: 'Google Chrome',
      icon: Compass,
      color: 'text-emerald-300',
    },
    {
      key: 'writer',
      id: 'writer',
      ar: 'برنامج الكتابة',
      en: 'Writer',
      icon: FileText,
      color: 'text-blue-300',
    },
    {
      key: 'store',
      id: 'store',
      ar: 'متجر البرامج',
      en: 'App Store',
      icon: Store,
      color: 'text-emerald-300',
    },
    {
      key: 'media',
      id: 'media',
      ar: 'مشغل الوسائط',
      en: 'Media Player',
      icon: PlayCircle,
      color: 'text-indigo-300',
    },
    {
      key: 'camera',
      id: 'camera',
      ar: 'الكاميرا',
      en: 'Camera',
      icon: Camera,
      color: 'text-sky-300',
    },
    {
      key: 'launcher',
      id: 'launcher',
      ar: 'الاختصارات والتطبيقات',
      en: 'Shortcuts & Apps',
      icon: Link2,
      color: 'text-emerald-300',
    },
    {
      key: 'terminal',
      id: 'terminal',
      ar: 'موجه الأوامر',
      en: 'Terminal',
      icon: Terminal,
      color: 'text-slate-100',
    },
    {
      key: 'taskmgr',
      id: 'taskmgr',
      ar: 'مدير المهام',
      en: 'Task Manager',
      icon: Activity,
      color: 'text-emerald-300',
    },
    {
      key: 'settings',
      id: 'settings',
      ar: 'لوحة التحكم',
      en: 'Control Panel',
      icon: Settings,
      color: 'text-slate-200',
    },
    {
      key: 'games',
      id: 'games',
      ar: 'الألعاب',
      en: 'Games',
      icon: Gamepad2,
      color: 'text-amber-200',
    },
    {
      key: 'recycle',
      id: 'recycle',
      ar: 'سلة المحذوفات',
      en: 'Recycle Bin',
      icon: Trash2,
      color: 'text-slate-300',
    },
  ];

  const storeDesktopIcons = STORE_APP_CATALOG.filter(
    (a) => installedApps[a.id],
  ).map((a) => ({
    key: a.id,
    id: a.id,
    folderId: undefined as string | undefined,
    ar: a.nameAr,
    en: a.nameEn,
    icon: Store,
    color: 'text-sky-200',
  }));

  const browserNewTab = useSimulatorStore((s) => s.browserNewTab);

  const handleOpenVfsNode = (node: VFSNode) => {
    if (node.externalUrl) {
      browserNewTab(node.externalUrl);
      openApp('browser');
      return;
    }
    if (node.mediaTrackId && realMediaRegistry.getQueue().some((q) => q.key === node.mediaTrackId)) {
      realMediaRegistry.setActiveKey(node.mediaTrackId);
      openApp('media', { realMediaKey: node.mediaTrackId });
      return;
    }
    if (node.hostDrive && node.hostPath) {
      openApp('explorer', {
        hostDrive: node.hostDrive,
        hostPath: node.hostPath.slice(0, -1),
      });
      return;
    }
    if (node.type === 'shortcut' && node.shortcutTargetId) {
      const target = vfs[node.shortcutTargetId];
      if (target) {
        handleOpenVfsNode(target);
        return;
      }
    }
    if (node.type === 'folder') {
      openApp('explorer', { folderId: node.id });
    } else if (node.type === 'zip') {
      extractVfsZip(node.id);
    } else if (node.type === 'document' || node.type === 'text') {
      openApp('writer', { fileId: node.id });
    } else {
      openApp('media', { mediaId: node.id });
    }
  };

  const submitInlineRename = () => {
    if (renamingNodeId && renameDraft.trim()) {
      renameVfsNode(renamingNodeId, renameDraft.trim());
    }
    setRenamingNodeId(null);
  };

  const wallpaperStyle = getWallpaperStyle(desktop.wallpaperId);
  const iconSize = desktop.desktopIconSize || 'medium';
  const displayScale = desktop.displayScale || 100;
  const screenResolution = desktop.screenResolution || '1920x1080';
  const tileSizeCls =
    iconSize === 'small'
      ? 'w-[74px] p-1'
      : iconSize === 'large' || displayScale === 115
      ? 'w-24 p-2'
      : 'w-[86px] p-1.5';
  const iconBoxCls =
    iconSize === 'small'
      ? 'w-8 h-8'
      : iconSize === 'large' || displayScale === 115
      ? 'w-11 h-11'
      : 'w-10 h-10';

  const brightnessDarkOverlay = Math.max(
    0,
    Math.min(0.65, (100 - (hardware.screenBrightness ?? 100)) / 115),
  );

  const openContextAt = (
    e: React.MouseEvent,
    target: DesktopContextTarget,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    markRightClickOpened();
    setSubMenu(null);
    const rootRect = containerRef.current?.getBoundingClientRect();
    if (!rootRect) return;
    const estH = target.kind === 'desktop' ? 320 : 380;
    const estW = 248;
    setContextMenu({
      x: Math.min(rootRect.width - estW - 8, Math.max(8, e.clientX - rootRect.left)),
      y: Math.min(rootRect.height - estH - 52, Math.max(8, e.clientY - rootRect.top)),
      target,
    });
  };

  const ChevronSub = language === 'ar' ? ChevronLeft : ChevronRight;

  return (
    <div
      ref={containerRef}
      data-pc-screen-root="true"
      style={wallpaperStyle}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
        }
      }}
      onDrop={(e) => {
        const files = Array.from(e.dataTransfer?.files || []);
        if (files.length === 0) return;
        e.preventDefault();
        e.stopPropagation();
        files.forEach((file) => {
          const cat = classifyMediaExtension(file.name, file.type);
          if (cat === 'video' || cat === 'audio' || cat === 'image') {
            const key = `drop_${Date.now()}_${file.name}`;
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
          } else if (file.size <= 512 * 1024 && /\.(txt|md|json|html|css|js|ts|csv)$/i.test(file.name)) {
            void file.text().then((txt) => {
              createVfsFile(ROOT_IDS.DESKTOP, file.name, 'text', txt, {
                fileSizeBytes: file.size,
                sizeLabel: formatBytes(file.size),
              });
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
            ? `تم نسخ/إسقاط ${files.length} ملف إلى سطح مكتب اللابتوب.`
            : `Dropped ${files.length} file(s) onto Laptop Desktop.`,
          'success',
        );
      }}
      onClick={() => {
        setContextMenu(null);
        setSubMenu(null);
        setSelectedIcons([]);
        if (desktop.startMenuOpen) toggleStartMenu(false);
        if (desktop.taskViewOpen) toggleTaskView(false);
      }}
      onContextMenu={(e) => openContextAt(e, { kind: 'desktop' })}
      className={`relative w-full h-full overflow-hidden select-none ${
        displayScale === 115 ? 'text-[13px]' : displayScale === 90 ? 'text-[11px]' : ''
      }`}
    >
      {/* Night Light Warm Filter Overlay */}
      {desktop.nightLightEnabled && (
        <div className="pointer-events-none absolute inset-0 bg-amber-500/20 mix-blend-multiply z-30" />
      )}

      {/* Screen Brightness Dimming Overlay */}
      {brightnessDarkOverlay > 0 && (
        <div
          className="pointer-events-none absolute inset-0 bg-black z-30"
          style={{ opacity: brightnessDarkOverlay }}
        />
      )}

      {/* Desktop Icons Grid */}
      <div
        className={`p-2.5 pb-12 grid grid-flow-col grid-rows-5 gap-1.5 w-fit max-w-full transition-opacity duration-100 ${
          refreshFlash ? 'opacity-25' : 'opacity-100'
        }`}
      >
        {[...systemIcons, ...storeDesktopIcons].map((item) => {
          const Icon = item.icon;
          const isRecycle = item.id === 'recycle';
          const selected = selectedIcons.includes(item.key);

          return (
            <button
              key={item.key}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setContextMenu(null);
                setSelectedIcons((prev) =>
                  e.ctrlKey || e.metaKey
                    ? prev.includes(item.key)
                      ? prev.filter((k) => k !== item.key)
                      : [...prev, item.key]
                    : [item.key],
                );
              }}
              onDoubleClick={() =>
                openApp(
                  item.id,
                  item.folderId ? { folderId: item.folderId } : undefined,
                )
              }
              onContextMenu={(e) => {
                setSelectedIcons([item.key]);
                openContextAt(e, {
                  kind: 'system',
                  appId: item.id,
                  folderId: item.folderId,
                  label: language === 'ar' ? item.ar : item.en,
                });
              }}
              onDragOver={(e) => {
                if (isRecycle) e.preventDefault();
              }}
              onDrop={(e) => {
                if (!isRecycle) return;
                e.preventDefault();
                const draggedNodeId = e.dataTransfer.getData('text/plain');
                if (draggedNodeId) deleteVfsNodes([draggedNodeId]);
              }}
              className={`${tileSizeCls} rounded-xl flex flex-col items-center gap-1 text-center transition-colors ${
                selected
                  ? 'bg-sky-500/40 border border-sky-300/70 shadow'
                  : 'hover:bg-white/12 border border-transparent'
              }`}
            >
              <div
                className={`${iconBoxCls} rounded-xl bg-slate-900/70 border border-white/20 flex items-center justify-center shadow-md`}
              >
                <Icon className={`w-5 h-5 ${item.color}`} />
              </div>
              <span className="text-xs font-semibold text-white drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.98)] leading-tight line-clamp-2">
                {language === 'ar' ? item.ar : item.en}
              </span>
            </button>
          );
        })}

        {/* User Desktop Files, Folders & Shortcuts */}
        {desktopFiles.map((node) => {
          const selected = selectedIcons.includes(node.id);
          return (
            <div
              key={node.id}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('text/plain', node.id)}
              onDragOver={(e) => {
                if (node.type === 'folder') e.preventDefault();
              }}
              onDrop={(e) => {
                if (node.type !== 'folder') return;
                e.preventDefault();
                const draggedId = e.dataTransfer.getData('text/plain');
                if (draggedId && draggedId !== node.id) {
                  moveVfsNodes([draggedId], node.id);
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                setContextMenu(null);
                setSelectedIcons((prev) =>
                  e.ctrlKey || e.metaKey
                    ? prev.includes(node.id)
                      ? prev.filter((k) => k !== node.id)
                      : [...prev, node.id]
                    : [node.id],
                );
              }}
              onDoubleClick={() => handleOpenVfsNode(node)}
              onContextMenu={(e) => {
                setSelectedIcons([node.id]);
                openContextAt(e, { kind: 'node', nodeId: node.id });
              }}
              className={`${tileSizeCls} rounded-xl flex flex-col items-center gap-1 text-center cursor-pointer transition-colors ${
                selected
                  ? 'bg-sky-500/40 border border-sky-300/70 shadow'
                  : 'hover:bg-white/12 border border-transparent'
              }`}
            >
              <div
                className={`${iconBoxCls} relative rounded-xl bg-slate-900/70 border border-white/20 flex items-center justify-center shadow-md`}
              >
                {node.type === 'folder' ? (
                  <Folder className="w-5 h-5 text-amber-300" />
                ) : node.type === 'zip' ? (
                  <Archive className="w-5 h-5 text-amber-400" />
                ) : node.externalUrl ? (
                  <Globe className="w-5 h-5 text-sky-300" />
                ) : node.mediaTrackId ? (
                  <PlayCircle className="w-5 h-5 text-indigo-300" />
                ) : (
                  <FileText className="w-5 h-5 text-slate-200" />
                )}
                {node.type === 'shortcut' && (
                  <span className="absolute -bottom-1 -left-1 w-4 h-4 rounded bg-white text-sky-700 flex items-center justify-center shadow">
                    <Link2 className="w-2.5 h-2.5" />
                  </span>
                )}
              </div>
              {renamingNodeId === node.id ? (
                <input
                  autoFocus
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  onBlur={submitInlineRename}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitInlineRename();
                    if (e.key === 'Escape') setRenamingNodeId(null);
                  }}
                  className="w-full px-1 py-0.5 rounded bg-white text-slate-900 text-[10px] text-center"
                />
              ) : (
                <span className="text-xs font-semibold text-white drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.98)] leading-tight line-clamp-2">
                  {node.name}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Windows Layer */}
      {desktop.windows.map((win) => (
        <WindowFrame key={win.id} win={win} containerRef={containerRef} />
      ))}

      {/* Right-Click Context Menus (Desktop + File/App Arabic Windows Style — Photo 3) */}
      {contextMenu && (
        <div
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          onClick={(e) => e.stopPropagation()}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="absolute z-50 w-60 max-h-[380px] overflow-y-auto os-scroll bg-[#F3F3F3] border border-slate-300 rounded-xl shadow-2xl py-1.5 text-xs text-slate-900"
        >
          {contextMenu.target.kind === 'desktop' ? (
            <>
              <div
                className="relative"
                onMouseEnter={() => setSubMenu('view')}
              >
                <button
                  type="button"
                  onClick={() =>
                    setSubMenu((s) => (s === 'view' ? null : 'view'))
                  }
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-sky-500/15"
                >
                  <span className="flex items-center gap-2">
                    <Eye className="w-3.5 h-3.5 text-slate-600" />
                    <span>{language === 'ar' ? 'عرض وحجم الأيقونات' : 'View & Icon Size'}</span>
                  </span>
                  <ChevronSub className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {subMenu === 'view' && (
                  <div className="absolute top-0 start-full ms-1 w-44 bg-[#F3F3F3] border border-slate-300 rounded-xl shadow-xl py-1 z-50">
                    {(
                      [
                        { id: 'large', ar: 'أيقونات كبيرة', en: 'Large icons' },
                        { id: 'medium', ar: 'أيقونات متوسطة', en: 'Medium icons' },
                        { id: 'small', ar: 'أيقونات صغيرة', en: 'Small icons' },
                      ] as const
                    ).map((sz) => (
                      <button
                        key={sz.id}
                        type="button"
                        onClick={() => {
                          setDesktopIconSize(sz.id);
                          setContextMenu(null);
                        }}
                        className={`w-full px-3 py-1.5 text-start hover:bg-sky-500/15 ${
                          iconSize === sz.id ? 'font-bold text-sky-700' : ''
                        }`}
                      >
                        {language === 'ar' ? sz.ar : sz.en}
                      </button>
                    ))}
                    <div className="my-1 border-t border-slate-200" />
                    {([90, 100, 115] as const).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => {
                          setDisplayScale(sc);
                          setContextMenu(null);
                        }}
                        className={`w-full px-3 py-1.5 text-start hover:bg-sky-500/15 ${
                          displayScale === sc ? 'font-bold text-sky-700' : ''
                        }`}
                      >
                        {language === 'ar' ? `حجم التطبيقات ${sc}%` : `App Scale ${sc}%`}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div
                className="relative"
                onMouseEnter={() => setSubMenu('resolution')}
              >
                <button
                  type="button"
                  onClick={() =>
                    setSubMenu((s) => (s === 'resolution' ? null : 'resolution'))
                  }
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-sky-500/15"
                >
                  <span className="flex items-center gap-2">
                    <Settings className="w-3.5 h-3.5 text-sky-600" />
                    <span>{language === 'ar' ? 'ضبط الشاشة والجودة' : 'Display Quality'}</span>
                  </span>
                  <ChevronSub className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {subMenu === 'resolution' && (
                  <div className="absolute top-0 start-full ms-1 w-44 bg-[#F3F3F3] border border-slate-300 rounded-xl shadow-xl py-1 z-50">
                    {(
                      [
                        { id: '1920x1080', label: '1920x1080 (Full HD)' },
                        { id: '1600x900', label: '1600x900 (HD+)' },
                        { id: '1366x768', label: '1366x768 (Standard)' },
                      ] as const
                    ).map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() => {
                          setScreenResolution(res.id);
                          setContextMenu(null);
                        }}
                        className={`w-full px-3 py-1.5 text-start hover:bg-sky-500/15 ${
                          screenResolution === res.id ? 'font-bold text-sky-700' : ''
                        }`}
                      >
                        {res.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div
                className="relative"
                onMouseEnter={() => setSubMenu('sort')}
              >
                <button
                  type="button"
                  onClick={() =>
                    setSubMenu((s) => (s === 'sort' ? null : 'sort'))
                  }
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-sky-500/15"
                >
                  <span>{language === 'ar' ? 'فرز حسب' : 'Sort by'}</span>
                  <ChevronSub className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {subMenu === 'sort' && (
                  <div className="absolute top-0 start-full ms-1 w-36 bg-[#F3F3F3] border border-slate-300 rounded-xl shadow-xl py-1 z-50">
                    {(
                      [
                        { id: 'name', ar: 'الاسم', en: 'Name' },
                        { id: 'type', ar: 'نوع العنصر', en: 'Item type' },
                        { id: 'default', ar: 'الترتيب الافتراضي', en: 'Default' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setDesktopSortOrder(opt.id);
                          setContextMenu(null);
                        }}
                        className={`w-full px-3 py-1.5 text-start hover:bg-sky-500/15 ${
                          (desktop.desktopSortOrder || 'default') === opt.id
                            ? 'font-bold text-sky-700'
                            : ''
                        }`}
                      >
                        {language === 'ar' ? opt.ar : opt.en}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  refreshDesktop();
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-sky-500/15"
              >
                <span className="flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 text-slate-600" />
                  <span>{language === 'ar' ? 'تحديث' : 'Refresh'}</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono">F5</span>
              </button>

              <div className="my-1 border-t border-slate-200" />

              <button
                type="button"
                onClick={() => {
                  createVfsFolder(
                    ROOT_IDS.DESKTOP,
                    language === 'ar' ? 'مجلد جديد' : 'New Folder',
                  );
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
              >
                <Folder className="w-3.5 h-3.5 text-amber-600" />
                <span>{language === 'ar' ? 'مجلد جديد' : 'New Folder'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const created = createVfsFile(
                    ROOT_IDS.DESKTOP,
                    language === 'ar' ? 'مستند نصي جديد.txt' : 'New_Text.txt',
                    'text',
                    '',
                  );
                  openApp('writer', { fileId: created.id });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
              >
                <FileText className="w-3.5 h-3.5 text-sky-600" />
                <span>{language === 'ar' ? 'مستند نصي جديد' : 'New Text Document'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedIcons(desktopFiles.map((n) => n.id));
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-sky-500/15"
              >
                <span>{language === 'ar' ? 'تحديد كل الملفات' : 'Select All'}</span>
                <span className="text-[10px] text-slate-400 font-mono">Ctrl+A</span>
              </button>

              {desktop.clipboard && (
                <button
                  type="button"
                  onClick={() => {
                    pasteClipboard(ROOT_IDS.DESKTOP);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-sky-500/15"
                >
                  <span className="flex items-center gap-2">
                    <Copy className="w-3.5 h-3.5 text-slate-600" />
                    <span>{language === 'ar' ? 'لصق' : 'Paste'}</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">Ctrl+V</span>
                </button>
              )}

              <div className="my-1 border-t border-slate-200" />

              <button
                type="button"
                onClick={() => {
                  openApp('terminal');
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
              >
                <Terminal className="w-3.5 h-3.5 text-slate-700" />
                <span>{language === 'ar' ? 'فتح موجه الأوامر هنا' : 'Open Terminal here'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  toggleRunDialog(true);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-sky-500/15"
              >
                <span className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-amber-600" />
                  <span>{language === 'ar' ? 'تشغيل' : 'Run'}</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono">Win+R</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  openApp('settings', { settingsSection: 'display' });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
              >
                <Paintbrush className="w-3.5 h-3.5 text-sky-600" />
                <span>{language === 'ar' ? 'تخصيص وإعدادات العرض' : 'Personalize & Display'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  openApp('settings', { settingsSection: 'permissions' });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
              >
                <Shield className="w-3.5 h-3.5 text-emerald-600" />
                <span>{language === 'ar' ? 'أذونات التطبيق والخصوصية' : 'App Permissions'}</span>
              </button>
            </>
          ) : contextMenu.target.kind === 'system' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  const t = contextMenu.target as {
                    kind: 'system';
                    appId: AppId;
                    folderId?: string;
                  };
                  openApp(t.appId, t.folderId ? { folderId: t.folderId } : undefined);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 font-semibold hover:bg-sky-500/15"
              >
                <FolderOpen className="w-3.5 h-3.5 text-sky-600" />
                <span>{language === 'ar' ? 'فتح' : 'Open'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const t = contextMenu.target as {
                    kind: 'system';
                    appId: AppId;
                    folderId?: string;
                  };
                  openApp(t.appId, {
                    ...(t.folderId ? { folderId: t.folderId } : {}),
                    adminMode: true,
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
              >
                <Shield className="w-3.5 h-3.5 text-amber-600" />
                <span>{language === 'ar' ? 'تشغيل كمسؤول' : 'Run as administrator'}</span>
              </button>
              <div className="my-1 border-t border-slate-200" />
              <button
                type="button"
                onClick={() => {
                  const t = contextMenu.target as { kind: 'system'; appId: AppId };
                  togglePinStartApp(t.appId);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
              >
                <Pin className="w-3.5 h-3.5 text-slate-600" />
                <span>
                  {language === 'ar' ? 'تثبيت بالقائمة "ابدأ"' : 'Pin to Start'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const t = contextMenu.target as { kind: 'system'; appId: AppId };
                  togglePinTaskbarApp(t.appId);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
              >
                <Pin className="w-3.5 h-3.5 text-sky-600" />
                <span>
                  {language === 'ar' ? 'التثبيت على شريط المهام' : 'Pin to taskbar'}
                </span>
              </button>
              <div className="my-1 border-t border-slate-200" />
              <button
                type="button"
                onClick={() => {
                  openApp('sysinfo');
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
              >
                <Settings className="w-3.5 h-3.5 text-slate-600" />
                <span>{language === 'ar' ? 'خصائص' : 'Properties'}</span>
              </button>
            </>
          ) : (
            (() => {
              const nodeId = (contextMenu.target as { kind: 'node'; nodeId: string })
                .nodeId;
              const node = vfs[nodeId];
              if (!node) return null;
              return (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      handleOpenVfsNode(node);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 font-semibold hover:bg-sky-500/15"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-sky-600" />
                    <span>{language === 'ar' ? 'فتح' : 'Open'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openApp('explorer', {
                        folderId: node.parentId || ROOT_IDS.DESKTOP,
                      });
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
                  >
                    <Folder className="w-3.5 h-3.5 text-amber-600" />
                    <span>{language === 'ar' ? 'فتح موقع الملف' : 'Open file location'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleOpenVfsNode(node);
                      showToast(
                        language === 'ar'
                          ? `تم تشغيل ${node.name} بصلاحيات المسؤول.`
                          : `Launched ${node.name} as Administrator.`,
                        'info',
                      );
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
                  >
                    <Shield className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      {language === 'ar' ? 'تشغيل كمسؤول' : 'Run as administrator'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      showToast(
                        language === 'ar'
                          ? `تم فحص توافق ${node.name}: متوافق تماماً مع Windows 10 Pro.`
                          : `Compatibility check for ${node.name}: Compatible with Windows 10 Pro.`,
                        'success',
                      );
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
                  >
                    <span>
                      {language === 'ar'
                        ? 'استكشاف مشاكل التوافق وإصلاحها'
                        : 'Troubleshoot compatibility'}
                    </span>
                  </button>

                  <div className="my-1 border-t border-slate-200" />

                  <button
                    type="button"
                    onClick={() => {
                      compressVfsNodes([node.id], ROOT_IDS.DESKTOP);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
                  >
                    <Archive className="w-3.5 h-3.5 text-amber-700" />
                    <span>
                      {language === 'ar' ? 'ضغط إلى أرشيف .zip' : 'Compress to .zip'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      runDefenderScanOnNode(node.id);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 text-sky-600" />
                    <span>
                      {language === 'ar'
                        ? 'الفحص باستخدام Windows Defender'
                        : 'Scan with Windows Defender'}
                    </span>
                  </button>

                  <div className="my-1 border-t border-slate-200" />

                  <div
                    className="relative"
                    onMouseEnter={() => setSubMenu('sendTo')}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSubMenu((s) => (s === 'sendTo' ? null : 'sendTo'))
                      }
                      className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-sky-500/15"
                    >
                      <span>{language === 'ar' ? 'إرسال إلى' : 'Send to'}</span>
                      <ChevronSub className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    {subMenu === 'sendTo' && (
                      <div className="absolute top-0 start-full ms-1 w-40 bg-[#F3F3F3] border border-slate-300 rounded-xl shadow-xl py-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (!hardware.usbConnected) {
                              showToast(
                                language === 'ar'
                                  ? 'يرجى توصيل وحدة USB (E:) أولاً من الجانب الأيسر.'
                                  : 'Please plug USB Drive (E:) first.',
                                'warn',
                              );
                            } else {
                              copyNodesToUsb('copy', [node.id]);
                              pasteClipboard(ROOT_IDS.USB);
                            }
                            setContextMenu(null);
                          }}
                          className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
                        >
                          {language === 'ar' ? 'وحدة USB (E:)' : 'USB Drive (E:)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            createVfsShortcut(node.id, ROOT_IDS.DESKTOP);
                            setContextMenu(null);
                          }}
                          className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
                        >
                          {language === 'ar'
                            ? 'سطح المكتب (اختصار)'
                            : 'Desktop (create shortcut)'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="my-1 border-t border-slate-200" />

                  <button
                    type="button"
                    onClick={() => {
                      copyNodesToUsb('cut', [node.id]);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
                  >
                    <Scissors className="w-3.5 h-3.5 text-slate-600" />
                    <span>{language === 'ar' ? 'قص' : 'Cut'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      copyNodesToUsb('copy', [node.id]);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
                  >
                    <Copy className="w-3.5 h-3.5 text-slate-600" />
                    <span>{language === 'ar' ? 'نسخ' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      createVfsShortcut(node.id, ROOT_IDS.DESKTOP);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
                  >
                    <Link2 className="w-3.5 h-3.5 text-slate-600" />
                    <span>{language === 'ar' ? 'إنشاء اختصار' : 'Create shortcut'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteVfsNodes([node.id]);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-red-50 text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{language === 'ar' ? 'حذف' : 'Delete'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingNodeId(node.id);
                      setRenameDraft(node.name);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                    <span>{language === 'ar' ? 'إعادة التسمية' : 'Rename'}</span>
                  </button>

                  <div className="my-1 border-t border-slate-200" />

                  <button
                    type="button"
                    onClick={() => {
                      openPropertiesModal(node.id);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
                  >
                    <span>{language === 'ar' ? 'خصائص' : 'Properties'}</span>
                  </button>
                </>
              );
            })()
          )}
        </div>
      )}

      {/* Windows File Properties Modal */}
      <FilePropertiesModal />

      {/* Windows 10 Task View Multi-Window Switcher */}
      {desktop.taskViewOpen && (
        <div
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          onClick={() => toggleTaskView(false)}
          className="absolute inset-0 bottom-11 z-45 bg-slate-950/80 p-5 flex flex-col gap-3 overflow-y-auto os-scroll"
        >
          <div className="flex items-center justify-between text-white">
            <span className="text-sm font-bold">
              {language === 'ar' ? 'عرض المهام — النوافذ المفتوحة' : 'Task View — Open Windows'}
            </span>
            <button
              type="button"
              onClick={() => {
                minimizeAllWindows();
                toggleTaskView(false);
              }}
              className="px-3 py-1 rounded bg-[#0078D7] hover:bg-sky-500 text-xs font-semibold"
            >
              {language === 'ar' ? 'تصغير الكل' : 'Minimize All'}
            </button>
          </div>
          {desktop.windows.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-slate-300 text-xs">
              {language === 'ar'
                ? 'لا توجد نوافذ مفتوحة حالياً.'
                : 'No open windows at the moment.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {desktop.windows.map((w) => (
                <div
                  key={w.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    focusWindow(w.id);
                    toggleTaskView(false);
                  }}
                  className="bg-slate-900 border border-slate-600 hover:border-sky-400 rounded-xl p-3 text-white cursor-pointer flex flex-col justify-between h-28 shadow-lg"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">
                      {language === 'ar' ? w.titleAr : w.titleEn}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeWindow(w.id);
                      }}
                      className="px-1.5 py-0.5 rounded bg-red-600/80 hover:bg-red-500 text-[10px]"
                    >
                      ×
                    </button>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {w.isMinimized
                      ? language === 'ar'
                        ? 'مصغّرة — انقر للاستعادة'
                        : 'Minimized — click to restore'
                      : language === 'ar'
                      ? 'نشطة — انقر للتركيز'
                      : 'Active — click to focus'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Windows 10 Run Dialog (Win + R) */}
      {desktop.runDialogOpen && (
        <div
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-14 left-3 z-50 w-80 bg-[#F3F3F3] border border-slate-400 rounded-xl shadow-2xl overflow-hidden text-xs text-slate-900"
        >
          <div className="bg-white px-3 py-2 border-b border-slate-200 flex items-center justify-between font-semibold">
            <span>{language === 'ar' ? 'تشغيل (Run)' : 'Run'}</span>
            <button
              type="button"
              onClick={() => toggleRunDialog(false)}
              className="px-2 py-0.5 rounded hover:bg-red-500 hover:text-white"
            >
              ×
            </button>
          </div>
          <form onSubmit={executeRunCommand} className="p-3 space-y-2.5">
            <p className="text-[11px] text-slate-600">
              {language === 'ar'
                ? 'اكتب اسم برنامج أو أداة (cmd, calc, devmgmt.msc, taskmgr, control):'
                : 'Type a program or tool (cmd, calc, devmgmt.msc, taskmgr, control):'}
            </p>
            <input
              autoFocus
              dir="ltr"
              value={runCommandInput}
              onChange={(e) => setRunCommandInput(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs font-mono"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => toggleRunDialog(false)}
                className="px-3 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100"
              >
                {language === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded bg-[#0078D7] hover:bg-sky-600 text-white font-semibold"
              >
                {language === 'ar' ? 'موافق' : 'OK'}
              </button>
            </div>
          </form>
        </div>
      )}

      <StartMenu />
      <Taskbar />

      {/* Virtual Windows Arrow Cursor (Controlled by 3D Touchpad / External Mouse) */}
      {virtualCursor.active && (
        <div
          className="pointer-events-none absolute z-[9990]"
          style={{
            left: `${virtualCursor.x}%`,
            top: `${virtualCursor.y}%`,
          }}
        >
          <span
            data-pc-cursor-anchor="true"
            className="block w-px h-px"
          />
          <svg
            width="20"
            height="24"
            viewBox="0 0 20 24"
            className="-mt-px -ms-px drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]"
          >
            <path
              d="M1 1 L1 18 L5.5 14 L9 21 L12 19.5 L8.5 12.5 L14.5 12.5 Z"
              fill="#FFFFFF"
              stroke="#0F172A"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}

      {/* Strict Non-Touch Fixed Screen Glass Shield for 3D Mode */}
      {nonTouchScreen && (
        <div
          data-pc-screen-glass="true"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          className="absolute inset-0 z-[9995] bg-transparent cursor-default"
        />
      )}
    </div>
  );
};
