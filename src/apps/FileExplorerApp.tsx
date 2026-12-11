import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ClipboardPaste,
  Copy,
  Edit3,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  List,
  Minimize2,
  Music,
  Printer,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  Shield,
  ShieldAlert,
  Smartphone,
  Trash2,
  Upload,
  Usb,
  Video,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { getChildren, ROOT_IDS } from '../core/FileSystemEngine';
import { DriveLetter, VFSNode } from '../types/simulation';
import {
  getAndroidStorageStatus,
  isNativeCapacitorAndroid,
  requestAndroidAllFilesAccess,
} from '../core/CapacitorNativeBridge';
import {
  copyOrMoveRealEntries,
  createRealFolder,
  deleteRealEntry,
  formatBytes,
  getDriveMountInfos,
  getRealFileFromEntry,
  getRealPlayableUrlFromEntry,
  listRealDirectory,
  loadSavedDriveHandles,
  mountDriveWithDirectoryPicker,
  mountDriveWithFileList,
  RealFileEntry,
  realMediaRegistry,
  RealMediaQueueEntry,
  reauthorizeDrive,
  renameRealEntry,
  subscribeRealDrives,
  unmountDrive,
  writeRealBlobFile,
} from '../core/RealStorageBridge';

interface FileExplorerAppProps {
  initialFolderId?: string;
  initialHostDrive?: DriveLetter;
  initialHostPath?: string[];
  winId?: string;
  isWindowMaximized?: boolean;
}

interface NavLocation {
  hostDrive: DriveLetter | null;
  hostPath: string[];
  folderId: string;
}

interface RealClipboard {
  mode: 'copy' | 'cut';
  items: Array<{ drive: DriveLetter; pathSegments: string[]; name: string }>;
}

const HOST_DRIVES: DriveLetter[] = ['C', 'D', 'E', 'F'];

export const FileExplorerApp: React.FC<FileExplorerAppProps> = ({
  initialFolderId,
  initialHostDrive,
  initialHostPath,
  winId,
  isWindowMaximized,
}) => {
  const language = useSimulatorStore((s) => s.language);
  const vfs = useSimulatorStore((s) => s.vfs);
  const usbConnected = useSimulatorStore((s) => s.hardware.usbConnected);
  const currentFolderId = useSimulatorStore(
    (s) => s.desktop.explorerCurrentFolderId,
  );
  const clipboard = useSimulatorStore((s) => s.desktop.clipboard);
  const setExplorerFolder = useSimulatorStore((s) => s.setExplorerFolder);
  const setWindowMaximized = useSimulatorStore((s) => s.setWindowMaximized);
  const createVfsFolder = useSimulatorStore((s) => s.createVfsFolder);
  const createVfsFile = useSimulatorStore((s) => s.createVfsFile);
  const createVfsShortcut = useSimulatorStore((s) => s.createVfsShortcut);
  const renameVfsNode = useSimulatorStore((s) => s.renameVfsNode);
  const setClipboard = useSimulatorStore((s) => s.setClipboard);
  const pasteClipboard = useSimulatorStore((s) => s.pasteClipboard);
  const moveVfsNodes = useSimulatorStore((s) => s.moveVfsNodes);
  const deleteVfsNodes = useSimulatorStore((s) => s.deleteVfsNodes);
  const restoreVfsNodes = useSimulatorStore((s) => s.restoreVfsNodes);
  const emptyBin = useSimulatorStore((s) => s.emptyBin);
  const compressVfsNodes = useSimulatorStore((s) => s.compressVfsNodes);
  const extractVfsZip = useSimulatorStore((s) => s.extractVfsZip);
  const openApp = useSimulatorStore((s) => s.openApp);
  const markRightClickOpened = useSimulatorStore((s) => s.markRightClickOpened);
  const openPropertiesModal = useSimulatorStore((s) => s.openPropertiesModal);
  const runDefenderScanOnNode = useSimulatorStore((s) => s.runDefenderScanOnNode);
  const markDocumentPrinted = useSimulatorStore((s) => s.markDocumentPrinted);
  const showToast = useSimulatorStore((s) => s.showToast);

  const explorerRootRef = useRef<HTMLDivElement | null>(null);
  const dirPickerInputRef = useRef<HTMLInputElement | null>(null);
  const filesPickerInputRef = useRef<HTMLInputElement | null>(null);
  const pendingMountDriveRef = useRef<DriveLetter>('C');

  // Navigation state: either VFS folder or Real Host Drive (C:, D:, E:, F:)
  const [activeHostDrive, setActiveHostDrive] = useState<DriveLetter | null>(
    initialHostDrive || null,
  );
  const [hostPath, setHostPath] = useState<string[]>(initialHostPath || []);
  const [navHistory, setNavHistory] = useState<NavLocation[]>([]);
  const [mounts, setMounts] = useState(() => getDriveMountInfos());
  const [realEntries, setRealEntries] = useState<RealFileEntry[]>([]);
  const [realLoading, setRealLoading] = useState(false);
  const [realNeedsReauth, setRealNeedsReauth] = useState(false);
  const [realNeedsAllFilesAccess, setRealNeedsAllFilesAccess] = useState(false);
  const [androidHasAllFiles, setAndroidHasAllFiles] = useState(true);
  const [realClipboard, setRealClipboard] = useState<RealClipboard | null>(null);
  const [realSelectedIds, setRealSelectedIds] = useState<string[]>([]);
  const [realRenamingName, setRealRenamingName] = useState<string | null>(null);
  const [realRenameText, setRealRenameText] = useState('');
  const [realBusyMsg, setRealBusyMsg] = useState<string | null>(null);

  // VFS state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [newFolderModal, setNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'details' | 'grid'>('details');
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    nodeId?: string;
    realEntry?: RealFileEntry;
  } | null>(null);

  const isNativeAndroid = isNativeCapacitorAndroid();

  useEffect(() => {
    void loadSavedDriveHandles();
    if (isNativeAndroid) {
      void getAndroidStorageStatus().then((st) => {
        if (st) setAndroidHasAllFiles(st.hasAllFilesAccess);
      });
    }
    const unsub = subscribeRealDrives(() => setMounts(getDriveMountInfos()));
    return unsub;
  }, [isNativeAndroid]);

  const refreshRealDir = useCallback(
    async (drive: DriveLetter, path: string[]) => {
      setRealLoading(true);
      const res = await listRealDirectory(drive, path);
      setRealEntries(res.entries);
      setRealNeedsReauth(Boolean(res.needsReauth));
      setRealNeedsAllFilesAccess(Boolean(res.needsAllFilesAccess));
      if (isNativeAndroid && typeof res.needsAllFilesAccess === 'boolean') {
        setAndroidHasAllFiles(!res.needsAllFilesAccess);
      }
      setRealLoading(false);
    },
    [isNativeAndroid],
  );

  useEffect(() => {
    if (!activeHostDrive) return;
    void refreshRealDir(activeHostDrive, hostPath);
  }, [activeHostDrive, hostPath, mounts, refreshRealDir]);

  const activeFolderId =
    initialFolderId && (vfs[initialFolderId] || initialFolderId === ROOT_IDS.THIS_PC)
      ? initialFolderId
      : currentFolderId;
  const isRealView = activeHostDrive !== null;
  const isThisPc = !isRealView && activeFolderId === ROOT_IDS.THIS_PC;
  const currentFolder = vfs[activeFolderId] || vfs[ROOT_IDS.DOCUMENTS];

  const navigateTo = useCallback(
    (next: NavLocation) => {
      setNavHistory((prev) => [
        ...prev.slice(-24),
        {
          hostDrive: activeHostDrive,
          hostPath: [...hostPath],
          folderId: activeFolderId,
        },
      ]);
      setActiveHostDrive(next.hostDrive);
      setHostPath(next.hostPath);
      setExplorerFolder(next.folderId);
      setSelectedIds([]);
      setRealSelectedIds([]);
      setSearchQuery('');
    },
    [activeFolderId, activeHostDrive, hostPath, setExplorerFolder],
  );

  const canNavigateBack =
    navHistory.length > 0 ||
    isRealView ||
    (!isThisPc && activeFolderId !== ROOT_IDS.DOCUMENTS);

  const handleGoBack = useCallback(() => {
    if (navHistory.length > 0) {
      const prev = navHistory[navHistory.length - 1];
      setNavHistory((h) => h.slice(0, -1));
      setActiveHostDrive(prev.hostDrive);
      setHostPath(prev.hostPath);
      setExplorerFolder(prev.folderId);
      setSelectedIds([]);
      setRealSelectedIds([]);
      setSearchQuery('');
      return;
    }
    if (isRealView) {
      if (hostPath.length > 0) {
        setHostPath((p) => p.slice(0, -1));
      } else {
        setActiveHostDrive(null);
        setExplorerFolder(ROOT_IDS.THIS_PC);
      }
      setRealSelectedIds([]);
      return;
    }
    if (!isThisPc) {
      const parentId = currentFolder.parentId;
      if (parentId && vfs[parentId]) {
        setExplorerFolder(parentId);
      } else {
        setExplorerFolder(ROOT_IDS.THIS_PC);
      }
      setSelectedIds([]);
    }
  }, [currentFolder.parentId, hostPath.length, isRealView, isThisPc, navHistory, setExplorerFolder, vfs]);

  useEffect(() => {
    if (!canNavigateBack) return;
    const onContainedBack = (e: Event) => {
      const st = useSimulatorStore.getState();
      if (winId && st.desktop.activeWindowId !== winId) return;
      e.preventDefault();
      handleGoBack();
    };
    window.addEventListener('pcmaster:contained-back', onContainedBack);
    return () => {
      window.removeEventListener('pcmaster:contained-back', onContainedBack);
    };
  }, [canNavigateBack, handleGoBack, winId]);

  const handleGrantAndroidAllFiles = async () => {
    const granted = await requestAndroidAllFilesAccess();
    setAndroidHasAllFiles(granted);
    await loadSavedDriveHandles();
    if (activeHostDrive) {
      await refreshRealDir(activeHostDrive, hostPath);
    }
    showToast(
      granted
        ? language === 'ar'
          ? 'تم تفعيل الوصول الكامل لجميع ملفات الهاتف بنجاح.'
          : 'Full phone storage access granted.'
        : language === 'ar'
        ? 'فعّل إذن "الوصول إلى جميع الملفات" من إعدادات أندرويد ثم اضغط تحديث.'
        : 'Enable "All files access" in Android settings, then tap Refresh.',
      granted ? 'success' : 'info',
    );
  };

  const rawItems = useMemo(
    () => (isThisPc || isRealView ? [] : getChildren(vfs, currentFolder.id)),
    [currentFolder.id, isRealView, isThisPc, vfs],
  );

  const items = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rawItems;
    return rawItems.filter((n) => n.name.toLowerCase().includes(q));
  }, [rawItems, searchQuery]);

  const filteredRealEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return realEntries;
    return realEntries.filter((e) => e.name.toLowerCase().includes(q));
  }, [realEntries, searchQuery]);

  const isRecycle = !isRealView && !isThisPc && currentFolder.id === ROOT_IDS.RECYCLE;

  useEffect(() => {
    const onShortcut = (e: Event) => {
      const detail = (e as CustomEvent<{ action: string }>).detail;
      if (!detail) return;
      if (!explorerRootRef.current?.closest('[data-pc-window-active="true"]')) return;

      if (isRealView && activeHostDrive) {
        if (detail.action === 'selectAll') {
          setRealSelectedIds(filteredRealEntries.map((x) => x.id));
        } else if (detail.action === 'copy' && selectedRealEntries.length > 0) {
          setRealClipboard({
            mode: 'copy',
            items: selectedRealEntries.map((x) => ({
              drive: x.drive,
              pathSegments: x.pathSegments,
              name: x.name,
            })),
          });
        } else if (detail.action === 'cut' && selectedRealEntries.length > 0) {
          setRealClipboard({
            mode: 'cut',
            items: selectedRealEntries.map((x) => ({
              drive: x.drive,
              pathSegments: x.pathSegments,
              name: x.name,
            })),
          });
        } else if (detail.action === 'paste' && realClipboard) {
          void handleRealPaste();
        } else if (
          (detail.action === 'delete' || detail.action === 'permDelete') &&
          selectedRealEntries.length > 0
        ) {
          void handleRealDelete(selectedRealEntries);
        } else if (detail.action === 'refresh') {
          void refreshRealDir(activeHostDrive, hostPath);
        }
        return;
      }

      if (isThisPc) return;

      if (detail.action === 'selectAll') {
        setSelectedIds(items.map((n) => n.id));
      } else if (detail.action === 'copy' && selectedIds.length > 0) {
        setClipboard('copy', selectedIds);
      } else if (detail.action === 'cut' && selectedIds.length > 0) {
        setClipboard('cut', selectedIds);
      } else if (detail.action === 'paste' && clipboard) {
        pasteClipboard(currentFolder.id);
      } else if (
        (detail.action === 'delete' || detail.action === 'permDelete') &&
        selectedIds.length > 0
      ) {
        deleteVfsNodes(selectedIds);
        setSelectedIds([]);
      }
    };
    window.addEventListener('pcmaster:shortcut', onShortcut);
    return () => window.removeEventListener('pcmaster:shortcut', onShortcut);
  });

  const triggerFallbackFolderInput = (drive: DriveLetter) => {
    pendingMountDriveRef.current = drive;
    if (dirPickerInputRef.current) {
      dirPickerInputRef.current.setAttribute('webkitdirectory', '');
      dirPickerInputRef.current.setAttribute('directory', '');
      dirPickerInputRef.current.click();
    }
  };

  const triggerFallbackFilesInput = (drive: DriveLetter) => {
    pendingMountDriveRef.current = drive;
    filesPickerInputRef.current?.click();
  };

  const handleMountDrive = async (drive: DriveLetter) => {
    const res = await mountDriveWithDirectoryPicker(drive);
    if (res.ok) {
      showToast(
        language === 'ar'
          ? `تم ربط القرص ${drive}: بمجلد حقيقي مع صلاحية القراءة والكتابة.`
          : `Mounted drive ${drive}: with real read/write folder access.`,
        'success',
      );
      return;
    }
    if (res.needsFallback) {
      triggerFallbackFolderInput(drive);
    } else if (res.error && res.error !== 'cancelled') {
      showToast(res.error, 'warn');
    }
  };

  const onFallbackFolderSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const drive = pendingMountDriveRef.current;
    const files = e.target.files;
    if (files && files.length > 0) {
      const res = mountDriveWithFileList(drive, files);
      showToast(
        language === 'ar'
          ? `تم ربط القرص ${drive}: (${res.count} عنصر · ${formatBytes(res.totalBytes)}).`
          : `Mounted ${drive}: (${res.count} items · ${formatBytes(res.totalBytes)}).`,
        'success',
      );
    }
    e.target.value = '';
  };

  const onFallbackFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const drive = pendingMountDriveRef.current;
    const files = e.target.files;
    if (files && files.length > 0) {
      const res = mountDriveWithFileList(drive, files, `${drive}: Media & Files`);
      showToast(
        language === 'ar'
          ? `تمت إضافة ${res.count} ملف بحجم ${formatBytes(res.totalBytes)} في القرص ${drive}:`
          : `Added ${res.count} file(s) (${formatBytes(res.totalBytes)}) to ${drive}:`,
        'success',
      );
    }
    e.target.value = '';
  };

  const openRealEntry = async (entry: RealFileEntry) => {
    if (entry.kind === 'directory') {
      navigateTo({
        hostDrive: entry.drive,
        hostPath: entry.pathSegments,
        folderId: activeFolderId,
      });
      return;
    }

    if (
      entry.mediaCategory === 'video' ||
      entry.mediaCategory === 'audio' ||
      entry.mediaCategory === 'image'
    ) {
      const siblingMedia = realEntries.filter(
        (e) =>
          e.kind === 'file' &&
          (e.mediaCategory === 'video' ||
            e.mediaCategory === 'audio' ||
            e.mediaCategory === 'image'),
      );
      const queue: RealMediaQueueEntry[] = siblingMedia.map((m) => ({
        key: m.id,
        drive: m.drive,
        pathSegments: m.pathSegments,
        name: m.name,
        sizeBytes: m.sizeBytes,
        sizeLabel: m.sizeLabel,
        mimeType: m.mimeType,
        kind: m.mediaCategory as 'video' | 'audio' | 'image',
        source: m.androidFileUri ? 'android' : 'drive',
        getMediaUrl: m.androidFileUri
          ? async () => getRealPlayableUrlFromEntry(m) || ''
          : undefined,
        getFile: () => getRealFileFromEntry(m),
      }));
      realMediaRegistry.setSession(queue, entry.id);
      openApp('media', { realMediaKey: entry.id });
      return;
    }

    // Text / Document / Code preview inside Writer or Info Toast
    if (entry.mediaCategory === 'document' && entry.sizeBytes <= 2 * 1024 * 1024) {
      try {
        const f = await getRealFileFromEntry(entry);
        const text = await f.text();
        const docNode = createVfsFile(ROOT_IDS.DOCUMENTS, entry.name, 'text', text, {
          hostDrive: entry.drive,
          hostPath: entry.pathSegments,
          fileSizeBytes: entry.sizeBytes,
        });
        openApp('writer', { fileId: docNode.id });
      } catch {
        showToast(
          language === 'ar'
            ? 'تعذر قراءة محتوى المستند.'
            : 'Could not read document contents.',
          'warn',
        );
      }
      return;
    }

    if (entry.mediaCategory === 'installer') {
      showToast(
        language === 'ar'
          ? `${entry.name} (${entry.sizeLabel}): ملف حزمة تثبيت (${entry.name.split('.').pop()?.toUpperCase()}). تشغيل الحزم التنفيذية الأصلية محظور أمنياً في المتصفح.`
          : `${entry.name} (${entry.sizeLabel}): Installer package. Native OS execution is sandboxed by browser security.`,
        'info',
      );
      return;
    }

    showToast(
      language === 'ar'
        ? `${entry.name} (${entry.sizeLabel})`
        : `${entry.name} (${entry.sizeLabel})`,
      'info',
    );
  };

  const handleCreateRealDesktopShortcut = (entry: RealFileEntry) => {
    if (
      entry.mediaCategory === 'video' ||
      entry.mediaCategory === 'audio' ||
      entry.mediaCategory === 'image'
    ) {
      realMediaRegistry.appendItems(
        [
          {
            key: entry.id,
            drive: entry.drive,
            pathSegments: entry.pathSegments,
            name: entry.name,
            sizeBytes: entry.sizeBytes,
            sizeLabel: entry.sizeLabel,
            mimeType: entry.mimeType,
            kind: entry.mediaCategory,
            getFile: () => getRealFileFromEntry(entry),
          },
        ],
        false,
      );
    }
    createVfsFile(ROOT_IDS.DESKTOP, entry.name, 'shortcut', entry.name, {
      hostDrive: entry.drive,
      hostPath: entry.pathSegments,
      mediaTrackId:
        entry.mediaCategory === 'video' ||
        entry.mediaCategory === 'audio' ||
        entry.mediaCategory === 'image'
          ? entry.id
          : undefined,
      fileSizeBytes: entry.sizeBytes,
      sizeLabel: entry.sizeLabel,
    });
    showToast(
      language === 'ar'
        ? `تم إنشاء اختصار "${entry.name}" على سطح المكتب.`
        : `Created Desktop shortcut for "${entry.name}".`,
      'success',
    );
  };

  const handleRealPaste = async () => {
    if (!activeHostDrive || !realClipboard || realClipboard.items.length === 0) return;
    setRealBusyMsg(
      language === 'ar' ? 'جارٍ نقل/نسخ الملفات...' : 'Transferring files...',
    );
    const res = await copyOrMoveRealEntries({
      mode: realClipboard.mode,
      items: realClipboard.items,
      destDrive: activeHostDrive,
      destPath: hostPath,
    });
    setRealBusyMsg(null);
    if (res.ok) {
      if (realClipboard.mode === 'cut') setRealClipboard(null);
      await refreshRealDir(activeHostDrive, hostPath);
      showToast(
        language === 'ar'
          ? `تم ${realClipboard.mode === 'copy' ? 'نسخ' : 'نقل'} ${res.transferred} عنصر بنجاح إلى ${activeHostDrive}:\\`
          : `${realClipboard.mode === 'copy' ? 'Copied' : 'Moved'} ${res.transferred} item(s) to ${activeHostDrive}:\\`,
        'success',
      );
    } else {
      showToast(res.error || 'Transfer failed', 'warn');
    }
  };

  const handleRealDelete = async (targets: RealFileEntry[]) => {
    if (!activeHostDrive || targets.length === 0) return;
    for (const item of targets) {
      await deleteRealEntry(item.drive, item.pathSegments);
    }
    setRealSelectedIds([]);
    await refreshRealDir(activeHostDrive, hostPath);
    showToast(
      language === 'ar'
        ? `تم حذف ${targets.length} عنصر.`
        : `Deleted ${targets.length} item(s).`,
      'info',
    );
  };

  const submitRealRename = async () => {
    if (!activeHostDrive || !realRenamingName || !realRenameText.trim()) {
      setRealRenamingName(null);
      return;
    }
    const targetPath = [...hostPath, realRenamingName];
    const res = await renameRealEntry(activeHostDrive, targetPath, realRenameText.trim());
    setRealRenamingName(null);
    if (res.ok) {
      await refreshRealDir(activeHostDrive, hostPath);
    } else if (res.error) {
      showToast(res.error, 'warn');
    }
  };

  const openExplorerContext = (
    e: React.MouseEvent,
    options: { nodeId?: string; realEntry?: RealFileEntry } = {},
  ) => {
    e.preventDefault();
    e.stopPropagation();
    markRightClickOpened();
    const rect = explorerRootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuW = 232;
    const menuH = options.nodeId || options.realEntry ? 280 : 110;
    setContextMenu({
      x: Math.min(Math.max(8, rect.width - menuW - 8), Math.max(8, e.clientX - rect.left)),
      y: Math.min(Math.max(40, rect.height - menuH - 8), Math.max(40, e.clientY - rect.top)),
      ...options,
    });
  };

  const sidebarLocations = [
    { id: ROOT_IDS.THIS_PC, ar: 'الكمبيوتر الشخصي', en: 'This PC', icon: HardDrive },
    { id: ROOT_IDS.DESKTOP, ar: 'سطح المكتب', en: 'Desktop', icon: HardDrive },
    { id: ROOT_IDS.DOCUMENTS, ar: 'المستندات', en: 'Documents', icon: FileText },
    { id: ROOT_IDS.PICTURES, ar: 'الصور', en: 'Pictures', icon: ImageIcon },
    { id: ROOT_IDS.DOWNLOADS, ar: 'التنزيلات', en: 'Downloads', icon: Archive },
    ...(usbConnected
      ? [{ id: ROOT_IDS.USB, ar: 'وحدة USB التدريبية', en: 'Training USB', icon: Usb }]
      : []),
    { id: ROOT_IDS.RECYCLE, ar: 'سلة المحذوفات', en: 'Recycle Bin', icon: Trash2 },
  ];

  const handleOpenItem = (node: VFSNode) => {
    if (node.hostDrive && node.hostPath) {
      navigateTo({
        hostDrive: node.hostDrive,
        hostPath: node.hostPath.slice(0, -1),
        folderId: activeFolderId,
      });
      return;
    }
    if (node.type === 'shortcut' && node.shortcutTargetId && vfs[node.shortcutTargetId]) {
      handleOpenItem(vfs[node.shortcutTargetId]);
      return;
    }
    if (node.type === 'folder') {
      navigateTo({
        hostDrive: null,
        hostPath: [],
        folderId: node.id,
      });
      return;
    }
    if (node.type === 'zip') {
      extractVfsZip(node.id);
      return;
    }
    if (node.type === 'document' || node.type === 'text') {
      openApp('writer', { fileId: node.id });
      return;
    }
    if (node.type === 'image' || node.type === 'audio' || node.type === 'video') {
      openApp('media', { mediaId: node.id });
    }
  };

  const renderNodeIcon = (node: VFSNode, sizeCls = 'w-5 h-5') => {
    switch (node.type) {
      case 'folder':
        return <Folder className={`${sizeCls} text-amber-500`} />;
      case 'image':
        return <ImageIcon className={`${sizeCls} text-sky-600`} />;
      case 'audio':
        return <Music className={`${sizeCls} text-emerald-600`} />;
      case 'video':
        return <Video className={`${sizeCls} text-indigo-600`} />;
      case 'zip':
        return <Archive className={`${sizeCls} text-amber-700`} />;
      case 'shortcut':
        return <Link2 className={`${sizeCls} text-sky-700`} />;
      default:
        return <FileText className={`${sizeCls} text-slate-600`} />;
    }
  };

  const renderRealEntryIcon = (entry: RealFileEntry, sizeCls = 'w-5 h-5') => {
    if (entry.kind === 'directory') {
      return <Folder className={`${sizeCls} text-amber-500`} />;
    }
    switch (entry.mediaCategory) {
      case 'video':
        return <Video className={`${sizeCls} text-indigo-600`} />;
      case 'audio':
        return <Music className={`${sizeCls} text-emerald-600`} />;
      case 'image':
        return <ImageIcon className={`${sizeCls} text-sky-600`} />;
      case 'archive':
        return <Archive className={`${sizeCls} text-amber-700`} />;
      case 'installer':
        return <HardDrive className={`${sizeCls} text-violet-600`} />;
      default:
        return <FileText className={`${sizeCls} text-slate-600`} />;
    }
  };

  const getTypeLabel = (node: VFSNode) => {
    if (language === 'ar') {
      if (node.type === 'folder') return 'مجلد ملفات';
      if (node.type === 'shortcut') return 'اختصار';
      if (node.type === 'zip') return 'أرشيف مضغوط';
      if (node.type === 'image') return 'ملف صورة';
      if (node.type === 'audio') return 'مقطع صوتي';
      if (node.type === 'video') return 'ملف فيديو';
      return 'مستند نص';
    }
    return node.type.toUpperCase();
  };

  const submitRename = () => {
    if (renamingId && renameText.trim()) {
      renameVfsNode(renamingId, renameText.trim());
    }
    setRenamingId(null);
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const name =
      newFolderName.trim() ||
      (language === 'ar' ? 'مجلد جديد' : 'New Folder');
    if (isRealView && activeHostDrive) {
      const res = await createRealFolder(activeHostDrive, hostPath, name);
      if (res.ok) {
        await refreshRealDir(activeHostDrive, hostPath);
      } else if (res.error) {
        showToast(res.error, 'warn');
      }
      setNewFolderName('');
      setNewFolderModal(false);
      return;
    }

    const targetParent = isThisPc ? ROOT_IDS.DOCUMENTS : currentFolder.id;
    createVfsFolder(targetParent, name);
    setNewFolderName('');
    setNewFolderModal(false);
  };

  const selectedRealEntries = realEntries.filter((e) => realSelectedIds.includes(e.id));

  return (
    <div
      ref={explorerRootRef}
      className="h-full flex flex-col bg-white text-slate-900 text-xs select-none relative"
      onClick={() => setContextMenu(null)}
    >
      {/* Hidden Real Device Folder & Media Importers */}
      <input
        ref={dirPickerInputRef}
        type="file"
        multiple
        onChange={onFallbackFolderSelected}
        className="hidden"
      />
      <input
        ref={filesPickerInputRef}
        type="file"
        multiple
        onChange={onFallbackFilesSelected}
        className="hidden"
      />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 bg-slate-50">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Always-visible Back button across all sub-views + Restore button when window is maximized */}
          {canNavigateBack && (
            <button
              type="button"
              onClick={handleGoBack}
              className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center gap-1.5 shadow-xs"
              title={language === 'ar' ? 'رجوع' : 'Back'}
            >
              {language === 'ar' ? (
                <ArrowRight className="w-3.5 h-3.5" />
              ) : (
                <ArrowLeft className="w-3.5 h-3.5" />
              )}
              <span>{language === 'ar' ? 'رجوع' : 'Back'}</span>
            </button>
          )}
          {isWindowMaximized && winId && (
            <button
              type="button"
              onClick={() => setWindowMaximized(winId, false)}
              className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-semibold flex items-center gap-1"
              title={language === 'ar' ? 'تصغير الشاشة' : 'Restore window'}
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'تصغير' : 'Restore'}</span>
            </button>
          )}

          {isRealView && activeHostDrive ? (
            <>
              <button
                type="button"
                onClick={() => {
                  if (hostPath.length > 0) {
                    setHostPath((p) => p.slice(0, -1));
                  } else {
                    setActiveHostDrive(null);
                    setExplorerFolder(ROOT_IDS.THIS_PC);
                  }
                  setRealSelectedIds([]);
                }}
                className="min-h-[34px] px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 flex items-center gap-1"
                title={language === 'ar' ? 'للأعلى' : 'Up'}
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setNewFolderModal(true)}
                className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium flex items-center gap-1"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>{language === 'ar' ? 'مجلد جديد' : 'New Folder'}</span>
              </button>
              <button
                type="button"
                onClick={() => triggerFallbackFilesInput(activeHostDrive)}
                className="px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 font-medium flex items-center gap-1"
              >
                <Upload className="w-3.5 h-3.5 text-sky-600" />
                <span>{language === 'ar' ? 'إضافة ملفات' : 'Import Files'}</span>
              </button>
              <button
                type="button"
                disabled={selectedRealEntries.length === 0}
                onClick={() =>
                  setRealClipboard({
                    mode: 'copy',
                    items: selectedRealEntries.map((e) => ({
                      drive: e.drive,
                      pathSegments: e.pathSegments,
                      name: e.name,
                    })),
                  })
                }
                className="p-1.5 rounded-lg hover:bg-slate-200 disabled:opacity-35"
                title={language === 'ar' ? 'نسخ' : 'Copy'}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={selectedRealEntries.length === 0}
                onClick={() =>
                  setRealClipboard({
                    mode: 'cut',
                    items: selectedRealEntries.map((e) => ({
                      drive: e.drive,
                      pathSegments: e.pathSegments,
                      name: e.name,
                    })),
                  })
                }
                className="p-1.5 rounded-lg hover:bg-slate-200 disabled:opacity-35"
                title={language === 'ar' ? 'قص' : 'Cut'}
              >
                <Scissors className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!realClipboard}
                onClick={() => void handleRealPaste()}
                className="p-1.5 rounded-lg hover:bg-slate-200 disabled:opacity-35"
                title={language === 'ar' ? 'لصق' : 'Paste'}
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={selectedRealEntries.length !== 1}
                onClick={() => {
                  const target = selectedRealEntries[0];
                  if (target) {
                    setRealRenamingName(target.name);
                    setRealRenameText(target.name);
                  }
                }}
                className="p-1.5 rounded-lg hover:bg-slate-200 disabled:opacity-35"
                title={language === 'ar' ? 'إعادة تسمية' : 'Rename'}
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={selectedRealEntries.length === 0}
                onClick={() => void handleRealDelete(selectedRealEntries)}
                className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 disabled:opacity-35"
                title={language === 'ar' ? 'حذف' : 'Delete'}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void refreshRealDir(activeHostDrive, hostPath)}
                className="p-1.5 rounded-lg hover:bg-slate-200"
                title={language === 'ar' ? 'تحديث' : 'Refresh'}
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </>
          ) : !isRecycle && !isThisPc ? (
            <>
              <button
                type="button"
                onClick={() => setNewFolderModal(true)}
                className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium flex items-center gap-1"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>{language === 'ar' ? 'مجلد جديد' : 'New Folder'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const created = createVfsFile(
                    currentFolder.id,
                    language === 'ar' ? 'ملاحظة.txt' : 'Note.txt',
                    'text',
                    '',
                  );
                  openApp('writer', { fileId: created.id });
                }}
                className="px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 font-medium flex items-center gap-1"
              >
                <FileText className="w-3.5 h-3.5 text-slate-600" />
                <span>{language === 'ar' ? 'ملف نصي' : 'New File'}</span>
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => setClipboard('copy', selectedIds)}
                className="p-1.5 rounded-lg hover:bg-slate-200 disabled:opacity-35"
                title={language === 'ar' ? 'نسخ' : 'Copy'}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => setClipboard('cut', selectedIds)}
                className="p-1.5 rounded-lg hover:bg-slate-200 disabled:opacity-35"
                title={language === 'ar' ? 'قص' : 'Cut'}
              >
                <Scissors className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!clipboard}
                onClick={() => pasteClipboard(currentFolder.id)}
                className="p-1.5 rounded-lg hover:bg-slate-200 disabled:opacity-35"
                title={language === 'ar' ? 'لصق' : 'Paste'}
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={selectedIds.length !== 1}
                onClick={() => {
                  const target = vfs[selectedIds[0]];
                  if (target) {
                    setRenamingId(target.id);
                    setRenameText(target.name);
                  }
                }}
                className="p-1.5 rounded-lg hover:bg-slate-200 disabled:opacity-35"
                title={language === 'ar' ? 'إعادة تسمية' : 'Rename'}
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => {
                  deleteVfsNodes(selectedIds);
                  setSelectedIds([]);
                }}
                className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 disabled:opacity-35"
                title={language === 'ar' ? 'حذف' : 'Delete'}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          ) : isRecycle ? (
            <>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => {
                  restoreVfsNodes(selectedIds);
                  setSelectedIds([]);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 font-medium flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{language === 'ar' ? 'استعادة' : 'Restore'}</span>
              </button>
              <button
                type="button"
                disabled={items.length === 0}
                onClick={() => {
                  emptyBin();
                  setSelectedIds([]);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white disabled:opacity-40 font-medium flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{language === 'ar' ? 'إفراغ السلة' : 'Empty Bin'}</span>
              </button>
            </>
          ) : (
            <div className="font-semibold text-slate-700 px-1">
              {language === 'ar'
                ? 'أقراص الجهاز الحقيقية (C / D / E / F) ومجلدات التدريب'
                : 'Real Device Drives (C / D / E / F) & Training Folders'}
            </div>
          )}
        </div>

        {/* Search Input & View Switcher */}
        <div className="flex items-center gap-1.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === 'ar'
                  ? `بحث في ${
                      isRealView
                        ? `${activeHostDrive}:`
                        : isThisPc
                        ? 'الكمبيوتر'
                        : currentFolder.name
                    }...`
                  : `Search ${
                      isRealView
                        ? `${activeHostDrive}:`
                        : isThisPc
                        ? 'This PC'
                        : currentFolder.name
                    }...`
              }
              className="w-32 sm:w-44 ps-8 pe-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] focus:outline-none focus:border-sky-500"
            />
          </div>
          <button
            type="button"
            onClick={() => setViewMode('details')}
            className={`p-1.5 rounded-lg border ${
              viewMode === 'details'
                ? 'bg-sky-50 border-sky-300 text-sky-700'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
            title={language === 'ar' ? 'عرض التفاصيل' : 'Details view'}
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-lg border ${
              viewMode === 'grid'
                ? 'bg-sky-50 border-sky-300 text-sky-700'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
            title={language === 'ar' ? 'عرض الأيقونات' : 'Grid view'}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Action Strip for Selected Real Host Entry (1-tap Open on Phone/Touch) */}
      {isRealView && selectedRealEntries.length === 1 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="px-3 py-1.5 border-b border-sky-200 bg-sky-50/90 flex flex-wrap items-center gap-1.5 text-[11px]"
        >
          <span className="font-semibold text-sky-900 truncate max-w-[160px]">
            {selectedRealEntries[0].name}
          </span>
          <span className="text-slate-300">|</span>
          <button
            type="button"
            onClick={() => void openRealEntry(selectedRealEntries[0])}
            className="min-h-[28px] px-2.5 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold"
          >
            {language === 'ar' ? 'فتح / تشغيل' : 'Open / Play'}
          </button>
          <button
            type="button"
            onClick={() =>
              setRealClipboard({
                mode: 'copy',
                items: selectedRealEntries.map((e) => ({
                  drive: e.drive,
                  pathSegments: e.pathSegments,
                  name: e.name,
                })),
              })
            }
            className="min-h-[28px] px-2 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 font-medium"
          >
            {language === 'ar' ? 'نسخ' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() =>
              setRealClipboard({
                mode: 'cut',
                items: selectedRealEntries.map((e) => ({
                  drive: e.drive,
                  pathSegments: e.pathSegments,
                  name: e.name,
                })),
              })
            }
            className="min-h-[28px] px-2 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 font-medium"
          >
            {language === 'ar' ? 'قص' : 'Cut'}
          </button>
          <button
            type="button"
            onClick={() => void handleRealDelete(selectedRealEntries)}
            className="min-h-[28px] px-2 py-0.5 rounded bg-white border border-red-200 hover:bg-red-50 text-red-700 font-medium"
          >
            {language === 'ar' ? 'حذف' : 'Delete'}
          </button>
        </div>
      )}

      {/* Quick Action Strip for Selected VFS Item */}
      {!isRealView && !isThisPc && !isRecycle && selectedIds.length === 1 && vfs[selectedIds[0]] && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="px-3 py-1.5 border-b border-sky-200 bg-sky-50/90 flex flex-wrap items-center gap-1.5 text-[11px]"
        >
          <span className="font-semibold text-sky-900 truncate max-w-[140px]">
            {vfs[selectedIds[0]].name}
          </span>
          <span className="text-slate-300">|</span>
          <button
            type="button"
            onClick={() => handleOpenItem(vfs[selectedIds[0]])}
            className="px-2 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 font-medium"
          >
            {language === 'ar' ? 'فتح' : 'Open'}
          </button>
          <button
            type="button"
            onClick={() => setClipboard('copy', selectedIds)}
            className="px-2 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 font-medium"
          >
            {language === 'ar' ? 'نسخ' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() => setClipboard('cut', selectedIds)}
            className="px-2 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 font-medium"
          >
            {language === 'ar' ? 'قص' : 'Cut'}
          </button>
          {clipboard && (
            <button
              type="button"
              onClick={() => pasteClipboard(currentFolder.id)}
              className="px-2 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 font-medium"
            >
              {language === 'ar' ? 'لصق' : 'Paste'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              deleteVfsNodes(selectedIds);
              setSelectedIds([]);
            }}
            className="px-2 py-0.5 rounded bg-white border border-red-200 hover:bg-red-50 text-red-700 font-medium"
          >
            {language === 'ar' ? 'حذف' : 'Delete'}
          </button>
          <button
            type="button"
            onClick={() => openPropertiesModal(selectedIds[0])}
            className="px-2 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 font-medium"
          >
            {language === 'ar' ? 'خصائص' : 'Properties'}
          </button>
        </div>
      )}

      {/* Main Split */}
      <div className="flex-1 flex min-h-0">
        {/* Sidebar */}
        <div className="w-44 border-e border-slate-200 bg-slate-50/70 p-2 space-y-2 overflow-y-auto os-scroll shrink-0">
          <div className="space-y-0.5">
            {sidebarLocations.map((loc) => {
              const Icon = loc.icon;
              const active = !isRealView && activeFolderId === loc.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() =>
                    navigateTo({
                      hostDrive: null,
                      hostPath: [],
                      folderId: loc.id,
                    })
                  }
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const draggedId = e.dataTransfer.getData('text/plain');
                    if (draggedId) {
                      if (loc.id === ROOT_IDS.RECYCLE) {
                        deleteVfsNodes([draggedId]);
                      } else if (loc.id !== ROOT_IDS.THIS_PC) {
                        moveVfsNodes([draggedId], loc.id);
                      }
                    }
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-start transition-colors ${
                    active
                      ? 'bg-sky-600 text-white font-medium'
                      : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{language === 'ar' ? loc.ar : loc.en}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-0.5">
            <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              {language === 'ar' ? 'أقراص الهاتف الحقيقية' : 'Real Device Drives'}
            </div>
            {HOST_DRIVES.map((drive) => {
              const info = mounts[drive];
              const active = activeHostDrive === drive;
              return (
                <button
                  key={drive}
                  type="button"
                  onClick={() => {
                    if (info.mode === 'none') {
                      setActiveHostDrive(null);
                      setExplorerFolder(ROOT_IDS.THIS_PC);
                      void handleMountDrive(drive);
                    } else {
                      navigateTo({
                        hostDrive: drive,
                        hostPath: [],
                        folderId: activeFolderId,
                      });
                    }
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-1.5 text-start transition-colors ${
                    active
                      ? 'bg-sky-600 text-white font-medium'
                      : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <HardDrive
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active
                          ? 'text-white'
                          : info.mode !== 'none'
                          ? 'text-emerald-600'
                          : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">
                      {drive}: {info.folderName ? info.folderName : language === 'ar' ? 'ربط' : 'Mount'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* File Area / This PC Drives View */}
        <div
          className="flex-1 p-3 overflow-y-auto os-scroll"
          onContextMenu={(e) => {
            if (isThisPc) return;
            openExplorerContext(e);
          }}
        >
          {isRealView && activeHostDrive ? (
            <div className="space-y-2.5">
              {/* Breadcrumb + Mount Info */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-1 flex-wrap text-slate-700">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveHostDrive(null);
                      setExplorerFolder(ROOT_IDS.THIS_PC);
                    }}
                    className="hover:text-sky-700 font-medium"
                  >
                    {language === 'ar' ? 'الكمبيوتر' : 'This PC'}
                  </button>
                  <span>/</span>
                  <button
                    type="button"
                    onClick={() => setHostPath([])}
                    className="font-semibold text-sky-700 hover:underline"
                  >
                    {activeHostDrive}:\ ({mounts[activeHostDrive].folderName || activeHostDrive})
                  </button>
                  {hostPath.map((seg, i) => (
                    <React.Fragment key={`${seg}_${i}`}>
                      <span>/</span>
                      <button
                        type="button"
                        onClick={() => setHostPath(hostPath.slice(0, i + 1))}
                        className="hover:text-sky-700 font-medium"
                      >
                        {seg}
                      </button>
                    </React.Fragment>
                  ))}
                </div>

                <div className="text-[11px] text-slate-500 tabular-nums">
                  {realBusyMsg ||
                    `${filteredRealEntries.length} ${language === 'ar' ? 'عنصر' : 'items'} · ${
                      mounts[activeHostDrive].writable
                        ? language === 'ar'
                          ? 'قرص حقيقي (قراءة/كتابة)'
                          : 'Real Disk (R/W)'
                        : language === 'ar'
                        ? 'بث مباشر من الجهاز'
                        : 'Streaming Mount'
                    }`}
                </div>
              </div>

              {isNativeAndroid && realNeedsAllFilesAccess && (
                <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 flex flex-wrap items-center justify-between gap-2 text-amber-950">
                  <div className="flex items-center gap-2 min-w-0">
                    <Smartphone className="w-4 h-4 text-amber-700 shrink-0" />
                    <span className="font-medium">
                      {language === 'ar'
                        ? 'اسمح بالوصول الكامل لذاكرة الهاتف لعرض وإدارة جميع المجلدات والملفات بحرية.'
                        : 'Grant All Files Access to browse and manage all phone folders freely.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleGrantAndroidAllFiles()}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold shrink-0"
                  >
                    {language === 'ar' ? 'تفعيل الوصول الكامل' : 'Grant Full Access'}
                  </button>
                </div>
              )}

              {realNeedsReauth ? (
                <div className="p-5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center text-center gap-2.5">
                  <Shield className="w-8 h-8 text-sky-600" />
                  <div className="font-semibold text-slate-900">
                    {language === 'ar'
                      ? `يتطلب القرص ${activeHostDrive}: تأكيد إذن الوصول بعد إعادة التحميل`
                      : `Drive ${activeHostDrive}: requires permission confirmation`}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await reauthorizeDrive(activeHostDrive);
                      if (ok) void refreshRealDir(activeHostDrive, hostPath);
                    }}
                    className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium"
                  >
                    {language === 'ar' ? 'تأكيد إذن المجلد' : 'Confirm Folder Access'}
                  </button>
                </div>
              ) : realLoading ? (
                <div className="h-40 flex items-center justify-center text-slate-400">
                  {language === 'ar' ? 'جارٍ قراءة محتويات المجلد...' : 'Loading folder...'}
                </div>
              ) : filteredRealEntries.length === 0 ? (
                <div className="h-40 flex flex-col items-center justify-center text-slate-400 gap-2">
                  <FolderOpen className="w-9 h-9 text-slate-300" />
                  <span>
                    {language === 'ar' ? 'هذا المجلد فارغ.' : 'This folder is empty.'}
                  </span>
                </div>
              ) : viewMode === 'details' ? (
                <table className="w-full text-start border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                      <th className="py-1.5 px-2 text-start font-medium">
                        {language === 'ar' ? 'الاسم' : 'Name'}
                      </th>
                      <th className="py-1.5 px-2 text-start font-medium">
                        {language === 'ar' ? 'التاريخ' : 'Modified'}
                      </th>
                      <th className="py-1.5 px-2 text-start font-medium">
                        {language === 'ar' ? 'التصنيف' : 'Type'}
                      </th>
                      <th className="py-1.5 px-2 text-end font-medium">
                        {language === 'ar' ? 'الحجم' : 'Size'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRealEntries.map((entry) => {
                      const isSelected = realSelectedIds.includes(entry.id);
                      return (
                        <tr
                          key={entry.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setRealSelectedIds([entry.id]);
                          }}
                          onDoubleClick={() => void openRealEntry(entry)}
                          onContextMenu={(e) => {
                            setRealSelectedIds([entry.id]);
                            openExplorerContext(e, { realEntry: entry });
                          }}
                          className={`border-b border-slate-100 cursor-pointer transition-colors ${
                            isSelected ? 'bg-sky-100 text-sky-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-1.5 px-2 flex items-center gap-2 font-medium">
                            {renderRealEntryIcon(entry, 'w-4 h-4 shrink-0')}
                            {realRenamingName === entry.name ? (
                              <input
                                autoFocus
                                value={realRenameText}
                                onChange={(e) => setRealRenameText(e.target.value)}
                                onBlur={() => void submitRealRename()}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') void submitRealRename();
                                  if (e.key === 'Escape') setRealRenamingName(null);
                                }}
                                className="px-1.5 py-0.5 border border-sky-500 rounded text-xs bg-white"
                              />
                            ) : (
                              <span className="truncate">{entry.name}</span>
                            )}
                          </td>
                          <td className="py-1.5 px-2 text-slate-500 tabular-nums text-[11px]">
                            {new Date(entry.lastModified).toLocaleDateString()}
                          </td>
                          <td className="py-1.5 px-2 text-slate-500 text-[11px]">
                            {entry.kind === 'directory'
                              ? language === 'ar'
                                ? 'مجلد'
                                : 'Folder'
                              : entry.mediaCategory.toUpperCase()}
                          </td>
                          <td className="py-1.5 px-2 text-end text-slate-500 tabular-nums text-[11px]">
                            {entry.sizeLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {filteredRealEntries.map((entry) => {
                    const isSelected = realSelectedIds.includes(entry.id);
                    return (
                      <div
                        key={entry.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setRealSelectedIds([entry.id]);
                        }}
                        onDoubleClick={() => void openRealEntry(entry)}
                        onContextMenu={(e) => {
                          setRealSelectedIds([entry.id]);
                          openExplorerContext(e, { realEntry: entry });
                        }}
                        className={`p-2.5 rounded-xl border flex flex-col items-center text-center gap-1.5 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-sky-50 border-sky-400 text-sky-950'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {renderRealEntryIcon(entry, 'w-7 h-7')}
                        <div className="w-full truncate font-medium text-slate-800">
                          {entry.name}
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          {entry.sizeLabel}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : isThisPc ? (
            <div className="space-y-4">
              {isNativeAndroid && !androidHasAllFiles && (
                <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50 flex flex-wrap items-center justify-between gap-2 text-amber-950">
                  <div className="flex items-center gap-2 min-w-0">
                    <Smartphone className="w-5 h-5 text-amber-700 shrink-0" />
                    <div>
                      <div className="font-bold">
                        {language === 'ar'
                          ? 'منح المحاكي الوصول الكامل لذاكرة الهاتف'
                          : 'Grant Full Phone Storage Access'}
                      </div>
                      <div className="text-[11px] text-amber-800">
                        {language === 'ar'
                          ? 'اسمح لتطبيق المحاكي بقراءة وتعديل جميع مجلدات الهاتف وملفاته تلقائياً.'
                          : 'Allow the simulator to access and manage all folders on your Android phone.'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleGrantAndroidAllFiles()}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold shrink-0"
                  >
                    {language === 'ar' ? 'سماح كامل للملفات' : 'Allow All Files'}
                  </button>
                </div>
              )}

              <div>
                <div className="font-semibold text-slate-800 mb-1">
                  {language === 'ar'
                    ? 'الأقراص الحقيقية المرتبطة بذاكرة جهازك (C / D / E / F)'
                    : 'Real Device Storage Drives (C / D / E / F)'}
                </div>
                <p className="text-[11px] text-slate-500 mb-2.5">
                  {language === 'ar'
                    ? 'اربط كل قرص بمجلد حقيقي من هاتفك أو حاسوبك للنسخ واللصق والنقل وتشغيل فيديوهات جيجابايت+'
                    : 'Map each Windows drive letter to a real folder on your phone/PC for copy/move & 1GB+ media streaming.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {HOST_DRIVES.map((drive) => {
                    const info = mounts[drive];
                    const mounted = info.mode !== 'none';
                    return (
                      <div
                        key={drive}
                        className="p-3 rounded-xl border border-slate-200 bg-white space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <HardDrive
                              className={`w-7 h-7 shrink-0 ${
                                mounted ? 'text-sky-600' : 'text-slate-400'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">
                                {language === 'ar' ? info.titleAr : info.titleEn}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate tabular-nums">
                                {mounted
                                  ? `${info.folderName} · ${info.itemCount} ${
                                      language === 'ar' ? 'عنصر' : 'items'
                                    } · ${formatBytes(info.totalBytes)}`
                                  : language === 'ar'
                                  ? info.descAr
                                  : info.descEn}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {mounted ? (
                            <>
                              {info.permissionState === 'prompt' ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const ok = await reauthorizeDrive(drive);
                                    if (ok) {
                                      setActiveHostDrive(drive);
                                      setHostPath([]);
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium"
                                >
                                  {language === 'ar' ? 'تأكيد الإذن' : 'Grant Access'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveHostDrive(drive);
                                    setHostPath([]);
                                    setRealSelectedIds([]);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium"
                                >
                                  {language === 'ar' ? 'فتح القرص' : 'Open'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleMountDrive(drive)}
                                className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                              >
                                {language === 'ar' ? 'تغيير المجلد' : 'Remount'}
                              </button>
                              <button
                                type="button"
                                onClick={() => void unmountDrive(drive)}
                                className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-red-50 text-red-600"
                              >
                                {language === 'ar' ? 'فصل' : 'Unmount'}
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleMountDrive(drive)}
                                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium"
                              >
                                {language === 'ar'
                                  ? 'ربط بمجلد حقيقي من الجهاز'
                                  : 'Mount Real Folder'}
                              </button>
                              <button
                                type="button"
                                onClick={() => triggerFallbackFilesInput(drive)}
                                className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                              >
                                {language === 'ar'
                                  ? 'ملفات وسائط كبيرة'
                                  : 'Pick Media Files'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200">
                <div className="font-semibold text-slate-700 mb-2">
                  {language === 'ar'
                    ? 'بيئة التدريب المدمجة (Windows 10 Pro)'
                    : 'Built-in Windows 10 Pro Training Storage'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setExplorerFolder(ROOT_IDS.DOCUMENTS)}
                    className="p-3 rounded-xl border border-slate-200 hover:border-sky-400 hover:bg-sky-50/40 text-start flex items-center gap-3 transition-colors"
                  >
                    <Folder className="w-7 h-7 text-amber-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-slate-900">
                        {language === 'ar'
                          ? 'مجلدات التدريب (Documents / Pictures)'
                          : 'Training Folders (Documents / Pictures)'}
                      </div>
                      <div className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                        {Object.keys(vfs).length} {language === 'ar' ? 'عنصر' : 'items'}
                      </div>
                    </div>
                  </button>

                  {usbConnected && (
                    <button
                      type="button"
                      onClick={() => setExplorerFolder(ROOT_IDS.USB)}
                      className="p-3 rounded-xl border border-slate-200 hover:border-sky-400 hover:bg-sky-50/40 text-start flex items-center gap-3 transition-colors"
                    >
                      <Usb className="w-7 h-7 text-emerald-600 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-slate-900">
                          {language === 'ar' ? 'وحدة USB التدريبية' : 'Training USB Drive'}
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                          16.0 GB FAT32
                        </div>
                      </div>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGoBack}
                    className="min-h-[30px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold flex items-center gap-1"
                  >
                    {language === 'ar' ? (
                      <ArrowRight className="w-3.5 h-3.5" />
                    ) : (
                      <ArrowLeft className="w-3.5 h-3.5" />
                    )}
                    <span>{language === 'ar' ? 'رجوع' : 'Back'}</span>
                  </button>
                  <div className="font-semibold text-slate-800">{currentFolder.name}</div>
                </div>
                <div className="text-slate-500 tabular-nums">
                  {items.length} {language === 'ar' ? 'عنصر' : 'items'}
                </div>
              </div>

              {items.length === 0 ? (
                <div className="h-40 flex flex-col items-center justify-center text-slate-400 gap-2">
                  <Folder className="w-9 h-9 text-slate-300" />
                  <span>
                    {language === 'ar' ? 'هذا المجلد فارغ.' : 'This folder is empty.'}
                  </span>
                </div>
              ) : viewMode === 'details' ? (
                <table className="w-full text-start border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                      <th className="py-1.5 px-2 text-start font-medium">
                        {language === 'ar' ? 'الاسم' : 'Name'}
                      </th>
                      <th className="py-1.5 px-2 text-start font-medium">
                        {language === 'ar' ? 'تاريخ التعديل' : 'Date modified'}
                      </th>
                      <th className="py-1.5 px-2 text-start font-medium">
                        {language === 'ar' ? 'النوع' : 'Type'}
                      </th>
                      <th className="py-1.5 px-2 text-end font-medium">
                        {language === 'ar' ? 'الحجم' : 'Size'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((node) => {
                      const isSelected = selectedIds.includes(node.id);
                      return (
                        <tr
                          key={node.id}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData('text/plain', node.id)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedIds([node.id]);
                          }}
                          onDoubleClick={() => handleOpenItem(node)}
                          onContextMenu={(e) => {
                            setSelectedIds([node.id]);
                            openExplorerContext(e, { nodeId: node.id });
                          }}
                          className={`border-b border-slate-100 cursor-pointer transition-colors ${
                            isSelected ? 'bg-sky-100 text-sky-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-1.5 px-2 flex items-center gap-2 font-medium">
                            {renderNodeIcon(node, 'w-4 h-4 shrink-0')}
                            {renamingId === node.id ? (
                              <input
                                autoFocus
                                value={renameText}
                                onChange={(e) => setRenameText(e.target.value)}
                                onBlur={submitRename}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') submitRename();
                                  if (e.key === 'Escape') setRenamingId(null);
                                }}
                                className="px-1.5 py-0.5 border border-sky-500 rounded text-xs bg-white"
                              />
                            ) : (
                              <span className="truncate">{node.name}</span>
                            )}
                          </td>
                          <td className="py-1.5 px-2 text-slate-500 tabular-nums text-[11px]">
                            {new Date(node.updatedAt).toLocaleDateString()}
                          </td>
                          <td className="py-1.5 px-2 text-slate-500 text-[11px]">
                            {getTypeLabel(node)}
                          </td>
                          <td className="py-1.5 px-2 text-end text-slate-500 tabular-nums text-[11px]">
                            {node.sizeLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {items.map((node) => {
                    const isSelected = selectedIds.includes(node.id);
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
                          setSelectedIds([node.id]);
                        }}
                        onDoubleClick={() => handleOpenItem(node)}
                        onContextMenu={(e) => {
                          setSelectedIds([node.id]);
                          openExplorerContext(e, { nodeId: node.id });
                        }}
                        className={`p-2.5 rounded-xl border flex flex-col items-center text-center gap-1.5 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-sky-50 border-sky-400 text-sky-950'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {node.type === 'image' && node.imageSrc ? (
                          <img
                            src={node.imageSrc}
                            alt={node.name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-9 object-cover rounded border border-slate-200"
                          />
                        ) : (
                          renderNodeIcon(node, 'w-7 h-7')
                        )}

                        {renamingId === node.id ? (
                          <input
                            autoFocus
                            value={renameText}
                            onChange={(e) => setRenameText(e.target.value)}
                            onBlur={submitRename}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') submitRename();
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            className="w-full px-1.5 py-0.5 border border-sky-500 rounded text-center text-xs bg-white"
                          />
                        ) : (
                          <div className="w-full truncate font-medium text-slate-800">
                            {node.name}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          {node.sizeLabel}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* New Folder Modal */}
      {newFolderModal && (
        <div className="absolute inset-0 bg-slate-900/35 flex items-center justify-center p-4 z-20">
          <form
            onSubmit={handleCreateFolder}
            className="w-full max-w-xs bg-white rounded-xl border border-slate-200 p-4 shadow-xl space-y-3"
          >
            <div className="font-semibold text-slate-900">
              {language === 'ar' ? 'إنشاء مجلد جديد' : 'Create New Folder'}
            </div>
            <input
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder={language === 'ar' ? 'اسم المجلد...' : 'Folder name...'}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderModal(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600"
              >
                {language === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-medium"
              >
                {language === 'ar' ? 'إنشاء' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute z-30 w-56 max-h-[300px] overflow-y-auto os-scroll bg-[#F3F3F3] border border-slate-300 rounded-xl shadow-2xl py-1.5 text-xs text-slate-900"
          style={{
            top: contextMenu.y,
            left: contextMenu.x,
          }}
        >
          {contextMenu.realEntry ? (
            <>
              <button
                type="button"
                onClick={() => {
                  void openRealEntry(contextMenu.realEntry!);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-start font-semibold hover:bg-sky-500/15"
              >
                {language === 'ar' ? 'فتح / تشغيل' : 'Open / Play'}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleCreateRealDesktopShortcut(contextMenu.realEntry!);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
              >
                <Link2 className="w-3.5 h-3.5 text-sky-600" />
                <span>
                  {language === 'ar'
                    ? 'إنشاء اختصار على سطح المكتب'
                    : 'Send to Desktop (Shortcut)'}
                </span>
              </button>
              <div className="my-1 border-t border-slate-200" />
              <button
                type="button"
                onClick={() => {
                  const re = contextMenu.realEntry!;
                  setRealClipboard({
                    mode: 'copy',
                    items: [{ drive: re.drive, pathSegments: re.pathSegments, name: re.name }],
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
              >
                {language === 'ar' ? 'نسخ' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const re = contextMenu.realEntry!;
                  setRealClipboard({
                    mode: 'cut',
                    items: [{ drive: re.drive, pathSegments: re.pathSegments, name: re.name }],
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
              >
                {language === 'ar' ? 'قص / نقل' : 'Cut / Move'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRealRenamingName(contextMenu.realEntry!.name);
                  setRealRenameText(contextMenu.realEntry!.name);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
              >
                {language === 'ar' ? 'إعادة التسمية' : 'Rename'}
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleRealDelete([contextMenu.realEntry!]);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-start hover:bg-red-50 text-red-600"
              >
                {language === 'ar' ? 'حذف حقيقي' : 'Delete'}
              </button>
            </>
          ) : isRealView && activeHostDrive ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setNewFolderModal(true);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
              >
                {language === 'ar' ? 'مجلد جديد' : 'New Folder'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const name = `Note_${Date.now().toString().slice(-4)}.txt`;
                  const res = await writeRealBlobFile(
                    activeHostDrive,
                    hostPath,
                    name,
                    new Blob(['Created from PC MASTER Windows 10 Pro'], {
                      type: 'text/plain',
                    }),
                  );
                  if (res.ok) await refreshRealDir(activeHostDrive, hostPath);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
              >
                {language === 'ar' ? 'مستند نصي جديد' : 'New Text Document'}
              </button>
              {realClipboard && (
                <button
                  type="button"
                  onClick={() => {
                    void handleRealPaste();
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
                >
                  {language === 'ar'
                    ? `لصق (${realClipboard.items.length})`
                    : `Paste (${realClipboard.items.length})`}
                </button>
              )}
            </>
          ) : contextMenu.nodeId && vfs[contextMenu.nodeId] ? (
            (() => {
              const targetNode = vfs[contextMenu.nodeId!];
              return (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      handleOpenItem(targetNode);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-start font-semibold hover:bg-sky-500/15"
                  >
                    {language === 'ar' ? 'فتح' : 'Open'}
                  </button>
                  {targetNode.type !== 'folder' && (
                    <button
                      type="button"
                      onClick={() => {
                        markDocumentPrinted();
                        showToast(
                          language === 'ar'
                            ? `تم إرسال ${targetNode.name} إلى طابعة Windows الافتراضية.`
                            : `Sent ${targetNode.name} to virtual printer.`,
                          'success',
                        );
                        setContextMenu(null);
                      }}
                      className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
                    >
                      <Printer className="w-3.5 h-3.5 text-slate-600" />
                      <span>{language === 'ar' ? 'طباعة' : 'Print'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      handleOpenItem(targetNode);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-sky-500/15"
                  >
                    <Shield className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      {language === 'ar' ? 'تشغيل كمسؤول' : 'Run as administrator'}
                    </span>
                  </button>
                  {targetNode.type === 'zip' && (
                    <button
                      type="button"
                      onClick={() => {
                        extractVfsZip(targetNode.id);
                        setContextMenu(null);
                      }}
                      className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15 text-sky-700"
                    >
                      {language === 'ar' ? 'فك الضغط هنا' : 'Extract Here'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      compressVfsNodes([targetNode.id], currentFolder.id);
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
                      runDefenderScanOnNode(targetNode.id);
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
                  <button
                    type="button"
                    onClick={() => {
                      if (!usbConnected) {
                        showToast(
                          language === 'ar'
                            ? 'قم بتوصيل وحدة USB أولاً لإرسال الملف.'
                            : 'Plug USB Drive first.',
                          'warn',
                        );
                      } else {
                        setClipboard('copy', [targetNode.id]);
                        pasteClipboard(ROOT_IDS.USB);
                      }
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
                  >
                    {language === 'ar'
                      ? 'إرسال إلى ← وحدة USB التدريبية'
                      : 'Send to -> Training USB'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClipboard('cut', [targetNode.id]);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
                  >
                    {language === 'ar' ? 'قص' : 'Cut'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClipboard('copy', [targetNode.id]);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
                  >
                    {language === 'ar' ? 'نسخ' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      createVfsShortcut(targetNode.id, ROOT_IDS.DESKTOP);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
                  >
                    {language === 'ar' ? 'إنشاء اختصار' : 'Create shortcut'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteVfsNodes([targetNode.id]);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-start hover:bg-red-50 text-red-600"
                  >
                    {language === 'ar' ? 'حذف' : 'Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(targetNode.id);
                      setRenameText(nodeNameFallback(targetNode));
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
                  >
                    {language === 'ar' ? 'إعادة التسمية' : 'Rename'}
                  </button>
                  <div className="my-1 border-t border-slate-200" />
                  <button
                    type="button"
                    onClick={() => {
                      openPropertiesModal(targetNode.id);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
                  >
                    {language === 'ar' ? 'خصائص' : 'Properties'}
                  </button>
                </>
              );
            })()
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setViewMode((v) => (v === 'details' ? 'grid' : 'details'));
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
              >
                {language === 'ar'
                  ? viewMode === 'details'
                    ? 'عرض الأيقونات الكبيرة (Grid)'
                    : 'عرض التفاصيل (Details)'
                  : viewMode === 'details'
                  ? 'View: Large Icons'
                  : 'View: Details'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isThisPc) setSelectedIds(items.map((n) => n.id));
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-sky-500/15"
              >
                <span>{language === 'ar' ? 'تحديد الكل' : 'Select All'}</span>
                <span className="text-[10px] text-slate-400 font-mono">Ctrl+A</span>
              </button>
              <div className="my-1 border-t border-slate-200" />
              {!isThisPc && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setNewFolderModal(true);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
                  >
                    {language === 'ar' ? 'مجلد جديد' : 'New Folder'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const created = createVfsFile(
                        currentFolder.id,
                        language === 'ar' ? 'ملاحظة.txt' : 'Note.txt',
                        'text',
                        '',
                      );
                      openApp('writer', { fileId: created.id });
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
                  >
                    {language === 'ar' ? 'مستند نصي جديد' : 'New Text Document'}
                  </button>
                </>
              )}
              {clipboard && !isThisPc && (
                <button
                  type="button"
                  onClick={() => {
                    pasteClipboard(currentFolder.id);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-sky-500/15"
                >
                  <span>{language === 'ar' ? 'لصق' : 'Paste'}</span>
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
                className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
              >
                {language === 'ar' ? 'فتح موجه الأوامر هنا' : 'Open Terminal Here'}
              </button>
              {!isThisPc && (
                <button
                  type="button"
                  onClick={() => {
                    openPropertiesModal(currentFolder.id);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-start hover:bg-sky-500/15"
                >
                  {language === 'ar' ? 'خصائص المجلد' : 'Folder Properties'}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

function nodeNameFallback(node: VFSNode): string {
  return node.name;
}
