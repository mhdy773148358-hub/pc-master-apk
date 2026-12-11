import {
  db,
  deleteMediaVaultRecord,
  loadMediaVaultRecords,
  saveMediaVaultRecords,
  StoredMediaVaultRecord,
} from '../database/db';
import { DriveLetter } from '../types/simulation';
import {
  convertAndroidFileUriToSrc,
  copyOrMoveAndroidEntry,
  createAndroidFolder,
  deleteAndroidEntry,
  fetchFileFromAndroidUri,
  isNativeCapacitorAndroid,
  isNativeDeviceStorageAvailable,
  listAndroidDirectory,
  renameAndroidEntry,
  scanAndroidNativeDeviceMedia,
  writeAndroidBlobFile,
} from './CapacitorNativeBridge';

export type MountMode = 'none' | 'fsa' | 'fallback_files' | 'android_native';

export interface DriveMountInfo {
  drive: DriveLetter;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  mode: MountMode;
  folderName: string | null;
  permissionState: 'granted' | 'prompt' | 'denied' | 'readonly_stream' | 'unmounted';
  itemCount: number;
  totalBytes: number;
  writable: boolean;
}

export interface RealFileEntry {
  id: string;
  drive: DriveLetter;
  name: string;
  kind: 'directory' | 'file';
  pathSegments: string[];
  sizeBytes: number;
  sizeLabel: string;
  lastModified: number;
  mimeType: string;
  mediaCategory: 'video' | 'audio' | 'image' | 'document' | 'archive' | 'installer' | 'other';
  fileHandle?: FileSystemFileHandle;
  dirHandle?: FileSystemDirectoryHandle;
  fallbackFile?: File;
  androidFileUri?: string;
}

export interface RealMediaQueueEntry {
  key: string;
  drive?: DriveLetter;
  pathSegments?: string[];
  name: string;
  sizeBytes: number;
  sizeLabel: string;
  mimeType: string;
  kind: 'video' | 'audio' | 'image';
  source?: 'vault' | 'drive' | 'direct' | 'android';
  getMediaUrl?: () => Promise<string>;
  getFile: () => Promise<File>;
}

interface FallbackTreeNode {
  name: string;
  kind: 'directory' | 'file';
  file?: File;
  lastModified: number;
  children?: Map<string, FallbackTreeNode>;
}

interface MountedDriveRuntime {
  drive: DriveLetter;
  mode: MountMode;
  folderName: string | null;
  rootHandle?: FileSystemDirectoryHandle;
  fallbackRoot?: FallbackTreeNode;
  androidRootPath?: string[];
  permissionState: DriveMountInfo['permissionState'];
  itemCount: number;
  totalBytes: number;
}

export const DRIVE_CATALOG: Record<
  DriveLetter,
  { titleAr: string; titleEn: string; descAr: string; descEn: string }
> = {
  C: {
    titleAr: 'القرص المحلي (C:)',
    titleEn: 'Local Disk (C:)',
    descAr: 'ملفات النظام والتطبيقات الأساسية من مجلد تختاره على جهازك',
    descEn: 'System & primary storage mapped to a real folder on your device',
  },
  D: {
    titleAr: 'قرص البيانات (D:)',
    titleEn: 'Data Drive (D:)',
    descAr: 'المستندات والمشاريع والملفات الكبيرة من تخزين هاتفك/حاسوبك',
    descEn: 'Documents, projects & large files mapped to a real folder',
  },
  E: {
    titleAr: 'قرص الوسائط (E:)',
    titleEn: 'Media Drive (E:)',
    descAr: 'الأفلام والفيديوهات والموسيقى بحجم جيجابايت وأكثر',
    descEn: 'Multi-gigabyte videos, movies & music folders on your device',
  },
  F: {
    titleAr: 'التخزين الخارجي / SD (F:)',
    titleEn: 'External / SD Storage (F:)',
    descAr: 'بطاقة الذاكرة الخارجية أو فلاشة USB OTG أو مجلد التنزيلات',
    descEn: 'External SD card, USB OTG flash drive or Downloads folder',
  },
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, exp);
  return `${val >= 100 || exp === 0 ? val.toFixed(0) : val.toFixed(val >= 10 ? 1 : 2)} ${units[exp]}`;
}

export function classifyMediaExtension(
  fileName: string,
  mimeType = '',
): RealFileEntry['mediaCategory'] {
  const lower = fileName.toLowerCase();
  const ext = lower.includes('.') ? lower.split('.').pop() || '' : '';
  if (
    mimeType.startsWith('video/') ||
    ['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v', '3gp', 'ts', 'flv', 'mpeg', 'mpg', 'wmv', 'ogv', 'f4v'].includes(ext)
  ) {
    return 'video';
  }
  if (
    mimeType.startsWith('audio/') ||
    ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'opus', 'wma', 'amr', 'mid', 'midi', 'aiff', 'alac'].includes(ext)
  ) {
    return 'audio';
  }
  if (
    mimeType.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'heic', 'heif', 'jfif', 'avif', 'tiff', 'ico'].includes(ext)
  ) {
    return 'image';
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'archive';
  if (['exe', 'msi', 'apk', 'aab', 'dmg', 'deb'].includes(ext)) return 'installer';
  if (
    mimeType.startsWith('text/') ||
    ['txt', 'md', 'pdf', 'doc', 'docx', 'csv', 'json', 'log', 'xml', 'html'].includes(ext)
  ) {
    return 'document';
  }
  return 'other';
}

export function isDirectoryPickerSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker ===
      'function'
  );
}

export function buildFallbackTreeFromFiles(
  files: File[],
  fallbackLabel = 'Device Folder',
): { root: FallbackTreeNode; label: string; itemCount: number; totalBytes: number } {
  const root: FallbackTreeNode = {
    name: fallbackLabel,
    kind: 'directory',
    lastModified: Date.now(),
    children: new Map(),
  };

  let derivedLabel = fallbackLabel;
  let totalBytes = 0;
  let itemCount = 0;

  files.forEach((file, index) => {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
    const rawParts = rel
      ? rel.split('/').filter(Boolean)
      : [file.name];

    let segments = rawParts;
    if (rel && rawParts.length > 1) {
      if (index === 0) derivedLabel = rawParts[0];
      segments = rawParts.slice(1);
    }

    let cursor = root;
    for (let i = 0; i < segments.length; i++) {
      const part = segments[i];
      const isLeaf = i === segments.length - 1;
      if (!cursor.children) cursor.children = new Map();

      if (isLeaf) {
        cursor.children.set(part, {
          name: part,
          kind: 'file',
          file,
          lastModified: file.lastModified || Date.now(),
        });
        totalBytes += file.size || 0;
        itemCount += 1;
      } else {
        let nextDir = cursor.children.get(part);
        if (!nextDir || nextDir.kind !== 'directory') {
          nextDir = {
            name: part,
            kind: 'directory',
            lastModified: Date.now(),
            children: new Map(),
          };
          cursor.children.set(part, nextDir);
          itemCount += 1;
        }
        cursor = nextDir;
      }
    }
  });

  root.name = derivedLabel;
  return { root, label: derivedLabel, itemCount, totalBytes };
}

const runtimeMounts: Record<DriveLetter, MountedDriveRuntime> = {
  C: { drive: 'C', mode: 'none', folderName: null, permissionState: 'unmounted', itemCount: 0, totalBytes: 0 },
  D: { drive: 'D', mode: 'none', folderName: null, permissionState: 'unmounted', itemCount: 0, totalBytes: 0 },
  E: { drive: 'E', mode: 'none', folderName: null, permissionState: 'unmounted', itemCount: 0, totalBytes: 0 },
  F: { drive: 'F', mode: 'none', folderName: null, permissionState: 'unmounted', itemCount: 0, totalBytes: 0 },
};

const listeners = new Set<() => void>();
function emitMountChange() {
  listeners.forEach((fn) => fn());
}

export function subscribeRealDrives(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

let mediaSessionQueue: RealMediaQueueEntry[] = [];
let mediaSessionActiveKey: string | null = null;
const mediaListeners = new Set<() => void>();

export const realMediaRegistry = {
  setSession(queue: RealMediaQueueEntry[], activeKey: string) {
    mediaSessionQueue = queue;
    mediaSessionActiveKey = activeKey;
    mediaListeners.forEach((fn) => fn());
  },
  appendItems(items: RealMediaQueueEntry[], activateFirst = true) {
    const existingKeys = new Set(mediaSessionQueue.map((i) => i.key));
    const merged = [...mediaSessionQueue];
    items.forEach((it) => {
      if (!existingKeys.has(it.key)) {
        merged.push(it);
        existingKeys.add(it.key);
      }
    });
    mediaSessionQueue = merged;
    if (activateFirst && items[0]) {
      mediaSessionActiveKey = items[0].key;
    }
    mediaListeners.forEach((fn) => fn());
  },
  syncVaultItems(vaultItems: RealMediaQueueEntry[]) {
    const nonVaultItems = mediaSessionQueue.filter((item) => item.source !== 'vault');
    const seen = new Set(vaultItems.map((i) => i.key));
    const merged = [...vaultItems];
    nonVaultItems.forEach((it) => {
      if (!seen.has(it.key)) {
        merged.push(it);
        seen.add(it.key);
      }
    });
    mediaSessionQueue = merged;
    if (mediaSessionActiveKey && !merged.some((m) => m.key === mediaSessionActiveKey)) {
      mediaSessionActiveKey = merged[0]?.key || null;
    }
    mediaListeners.forEach((fn) => fn());
  },
  syncDriveItems(driveItems: RealMediaQueueEntry[]) {
    const preservedItems = mediaSessionQueue.filter(
      (item) =>
        item.source === 'vault' ||
        item.source === 'direct' ||
        (!item.source && !item.drive),
    );
    const seen = new Set(preservedItems.map((i) => i.key));
    const merged = [...preservedItems];
    driveItems.forEach((it) => {
      if (!seen.has(it.key)) {
        merged.push(it);
        seen.add(it.key);
      }
    });
    mediaSessionQueue = merged;
    if (mediaSessionActiveKey && !merged.some((m) => m.key === mediaSessionActiveKey)) {
      mediaSessionActiveKey = merged[0]?.key || null;
    }
    mediaListeners.forEach((fn) => fn());
  },
  removeByKey(key: string) {
    mediaSessionQueue = mediaSessionQueue.filter((item) => item.key !== key);
    if (mediaSessionActiveKey === key) {
      mediaSessionActiveKey = mediaSessionQueue[0]?.key || null;
    }
    mediaListeners.forEach((fn) => fn());
  },
  getQueue(): RealMediaQueueEntry[] {
    return mediaSessionQueue;
  },
  getActiveKey(): string | null {
    return mediaSessionActiveKey;
  },
  setActiveKey(key: string) {
    mediaSessionActiveKey = key;
    mediaListeners.forEach((fn) => fn());
  },
  subscribe(listener: () => void): () => void {
    mediaListeners.add(listener);
    return () => {
      mediaListeners.delete(listener);
    };
  },
};

const MAX_VAULT_FILE_BYTES = 150 * 1024 * 1024;

function vaultRecordToQueueEntry(rec: StoredMediaVaultRecord): RealMediaQueueEntry {
  return {
    key: rec.id,
    drive: rec.drive,
    pathSegments: rec.pathSegments,
    name: rec.name,
    sizeBytes: rec.sizeBytes,
    sizeLabel: formatBytes(rec.sizeBytes),
    mimeType: rec.mimeType,
    kind: rec.kind,
    source: 'vault',
    getFile: async () =>
      rec.blob instanceof File
        ? rec.blob
        : new File([rec.blob], rec.name, {
            type: rec.mimeType || 'application/octet-stream',
            lastModified: rec.createdAt,
          }),
  };
}

export async function loadPersistentVaultIntoRegistry(): Promise<RealMediaQueueEntry[]> {
  const records = await loadMediaVaultRecords();
  const entries = records.map(vaultRecordToQueueEntry);
  realMediaRegistry.syncVaultItems(entries);
  return entries;
}

export async function saveFilesToPersistentVault(
  drive: DriveLetter,
  files: File[],
): Promise<{ savedCount: number; skippedLargeCount: number; entries: RealMediaQueueEntry[] }> {
  const records: StoredMediaVaultRecord[] = [];
  let skippedLargeCount = 0;

  files.forEach((file, idx) => {
    const cat = classifyMediaExtension(file.name, file.type);
    if (cat !== 'video' && cat !== 'audio' && cat !== 'image') return;
    if (file.size > MAX_VAULT_FILE_BYTES) {
      skippedLargeCount += 1;
      return;
    }
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
    const pathSegments = rel ? rel.split('/').filter(Boolean) : [file.name];
    records.push({
      id: `vault_${drive}_${file.name}_${file.size}_${file.lastModified || idx}`,
      drive,
      name: file.name,
      kind: cat,
      mimeType: file.type || '',
      sizeBytes: file.size,
      blob: file,
      pathSegments,
      createdAt: Date.now() + idx,
    });
  });

  if (records.length > 0) {
    await saveMediaVaultRecords(records);
    await loadPersistentVaultIntoRegistry();
  }

  return {
    savedCount: records.length,
    skippedLargeCount,
    entries: records.map(vaultRecordToQueueEntry),
  };
}

export async function removeVaultMediaItem(id: string): Promise<void> {
  await deleteMediaVaultRecord(id);
  realMediaRegistry.removeByKey(id);
}

export function getDriveMountInfos(): Record<DriveLetter, DriveMountInfo> {
  const result = {} as Record<DriveLetter, DriveMountInfo>;
  (['C', 'D', 'E', 'F'] as DriveLetter[]).forEach((drive) => {
    const rt = runtimeMounts[drive];
    const meta = DRIVE_CATALOG[drive];
    result[drive] = {
      drive,
      titleAr: meta.titleAr,
      titleEn: meta.titleEn,
      descAr: meta.descAr,
      descEn: meta.descEn,
      mode: rt.mode,
      folderName: rt.folderName,
      permissionState: rt.permissionState,
      itemCount: rt.itemCount,
      totalBytes: rt.totalBytes,
      writable:
        (rt.mode === 'fsa' && rt.permissionState === 'granted') ||
        rt.mode === 'android_native',
    };
  });
  return result;
}

async function countFsaRootStats(
  root: FileSystemDirectoryHandle,
  maxScan = 400,
): Promise<{ itemCount: number; totalBytes: number }> {
  let itemCount = 0;
  let totalBytes = 0;
  try {
    const iterable = root as unknown as {
      values: () => AsyncIterable<FileSystemHandle>;
    };
    for await (const handle of iterable.values()) {
      itemCount += 1;
      if (handle.kind === 'file') {
        try {
          const f = await (handle as FileSystemFileHandle).getFile();
          totalBytes += f.size;
        } catch {
          // ignore
        }
      }
      if (itemCount >= maxScan) break;
    }
  } catch {
    // ignore permission errors on pre-scan
  }
  return { itemCount, totalBytes };
}

export async function loadSavedDriveHandles(): Promise<void> {
  try {
    const records = await db.mountedDrives.toArray();
    for (const rec of records) {
      if (!rec.handle) continue;
      let perm: 'granted' | 'prompt' | 'denied' = 'prompt';
      try {
        const handleWithPerm = rec.handle as unknown as {
          queryPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'prompt' | 'denied'>;
        };
        if (handleWithPerm.queryPermission) {
          perm = await handleWithPerm.queryPermission({ mode: 'readwrite' });
        }
      } catch {
        perm = 'prompt';
      }
      const stats =
        perm === 'granted'
          ? await countFsaRootStats(rec.handle)
          : { itemCount: 0, totalBytes: 0 };
      runtimeMounts[rec.drive] = {
        drive: rec.drive,
        mode: 'fsa',
        folderName: rec.label || rec.handle.name,
        rootHandle: rec.handle,
        permissionState: perm,
        itemCount: stats.itemCount,
        totalBytes: stats.totalBytes,
      };
    }
    if (isNativeCapacitorAndroid() && isNativeDeviceStorageAvailable()) {
      const androidDriveDefaults: Array<{
        drive: DriveLetter;
        label: string;
        rootPath: string[];
      }> = [
        { drive: 'C', label: 'ذاكرة الهاتف الكاملة (Internal)', rootPath: [] },
        { drive: 'D', label: 'DCIM والصور', rootPath: ['DCIM'] },
        { drive: 'E', label: 'الفيديوهات والوسائط', rootPath: ['Movies'] },
        { drive: 'F', label: 'التنزيلات (Download)', rootPath: ['Download'] },
      ];
      for (const def of androidDriveDefaults) {
        if (runtimeMounts[def.drive].mode === 'none') {
          const listing = await listAndroidDirectory(def.drive, def.rootPath);
          runtimeMounts[def.drive] = {
            drive: def.drive,
            mode: 'android_native',
            folderName: def.label,
            androidRootPath: def.rootPath,
            permissionState: listing.needsAllFilesAccess ? 'prompt' : 'granted',
            itemCount: listing.entries.length,
            totalBytes: listing.entries.reduce((acc, e) => acc + e.sizeBytes, 0),
          };
        }
      }
    }

    emitMountChange();
  } catch {
    // IndexedDB unavailable
  }
}

export async function mountDriveWithDirectoryPicker(
  drive: DriveLetter,
): Promise<{ ok: boolean; error?: string; needsFallback?: boolean }> {
  if (!isDirectoryPickerSupported()) {
    return {
      ok: false,
      needsFallback: true,
      error: 'showDirectoryPicker is not supported in this browser.',
    };
  }
  try {
    const picker = (
      window as unknown as {
        showDirectoryPicker: (opts?: {
          id?: string;
          mode?: 'read' | 'readwrite';
        }) => Promise<FileSystemDirectoryHandle>;
      }
    ).showDirectoryPicker;

    const handle = await picker({ id: `pcmaster_drive_${drive}`, mode: 'readwrite' });
    const stats = await countFsaRootStats(handle);

    runtimeMounts[drive] = {
      drive,
      mode: 'fsa',
      folderName: handle.name,
      rootHandle: handle,
      permissionState: 'granted',
      itemCount: stats.itemCount,
      totalBytes: stats.totalBytes,
    };

    try {
      await db.mountedDrives.put({
        drive,
        label: handle.name,
        handle,
        updatedAt: Date.now(),
      });
    } catch {
      // ignore if handle structured clone blocked
    }

    emitMountChange();
    return { ok: true };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    const msg = err instanceof Error ? err.message : String(err);
    if (name === 'AbortError') {
      return { ok: false, error: 'cancelled' };
    }
    if (name === 'SecurityError' || msg.toLowerCase().includes('cross origin')) {
      return { ok: false, needsFallback: true, error: msg };
    }
    return { ok: false, error: msg };
  }
}

export function mountDriveWithFileList(
  drive: DriveLetter,
  files: FileList | File[],
  customLabel?: string,
): { ok: boolean; count: number; totalBytes: number } {
  const arr = Array.from(files);
  if (arr.length === 0) return { ok: false, count: 0, totalBytes: 0 };

  const fallbackLabel = customLabel || `${drive}: Device Folder`;
  const built = buildFallbackTreeFromFiles(arr, fallbackLabel);

  runtimeMounts[drive] = {
    drive,
    mode: 'fallback_files',
    folderName: built.label,
    fallbackRoot: built.root,
    permissionState: 'readonly_stream',
    itemCount: built.itemCount,
    totalBytes: built.totalBytes,
  };

  emitMountChange();
  return { ok: true, count: built.itemCount, totalBytes: built.totalBytes };
}

export async function reauthorizeDrive(drive: DriveLetter): Promise<boolean> {
  const rt = runtimeMounts[drive];
  if (rt.mode !== 'fsa' || !rt.rootHandle) return false;
  try {
    const handleWithPerm = rt.rootHandle as unknown as {
      requestPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'prompt' | 'denied'>;
    };
    const res = handleWithPerm.requestPermission
      ? await handleWithPerm.requestPermission({ mode: 'readwrite' })
      : 'granted';
    rt.permissionState = res;
    if (res === 'granted') {
      const stats = await countFsaRootStats(rt.rootHandle);
      rt.itemCount = stats.itemCount;
      rt.totalBytes = stats.totalBytes;
    }
    emitMountChange();
    return res === 'granted';
  } catch {
    return false;
  }
}

export async function unmountDrive(drive: DriveLetter): Promise<void> {
  runtimeMounts[drive] = {
    drive,
    mode: 'none',
    folderName: null,
    permissionState: 'unmounted',
    itemCount: 0,
    totalBytes: 0,
  };
  try {
    await db.mountedDrives.delete(drive);
  } catch {
    // ignore
  }
  emitMountChange();
}

export async function reauthorizeAllPromptDrives(): Promise<DriveLetter[]> {
  const granted: DriveLetter[] = [];
  for (const drive of ['C', 'D', 'E', 'F'] as DriveLetter[]) {
    const rt = runtimeMounts[drive];
    if (rt.mode === 'fsa' && rt.permissionState !== 'granted') {
      const ok = await reauthorizeDrive(drive);
      if (ok) granted.push(drive);
    }
  }
  return granted;
}

export async function scanAllMountedDrivesMedia(options?: {
  maxPerDrive?: number;
  maxDepth?: number;
}): Promise<{
  items: RealMediaQueueEntry[];
  promptDrives: DriveLetter[];
  mountedDrives: DriveLetter[];
}> {
  const maxPerDrive = options?.maxPerDrive ?? 250;
  const maxDepth = options?.maxDepth ?? 4;
  const collected: RealMediaQueueEntry[] = [];
  const promptDrives: DriveLetter[] = [];
  const mountedDrives: DriveLetter[] = [];

  for (const drive of ['C', 'D', 'E', 'F'] as DriveLetter[]) {
    const rt = runtimeMounts[drive];
    if (rt.mode === 'none') continue;
    mountedDrives.push(drive);

    if (rt.mode === 'fsa' && rt.permissionState !== 'granted') {
      promptDrives.push(drive);
      continue;
    }

    let countForDrive = 0;

    if (rt.mode === 'fsa' && rt.rootHandle) {
      const walkFsa = async (
        dir: FileSystemDirectoryHandle,
        pathSegs: string[],
        depth: number,
      ) => {
        if (depth > maxDepth || countForDrive >= maxPerDrive) return;
        try {
          const iterable = dir as unknown as {
            values: () => AsyncIterable<FileSystemHandle>;
          };
          for await (const handle of iterable.values()) {
            if (countForDrive >= maxPerDrive) break;
            const nextSegs = [...pathSegs, handle.name];
            if (handle.kind === 'directory') {
              await walkFsa(handle as FileSystemDirectoryHandle, nextSegs, depth + 1);
            } else {
              const fh = handle as FileSystemFileHandle;
              const quickCat = classifyMediaExtension(handle.name);
              let fileSize = 0;
              let mimeType = '';
              let cat = quickCat;
              if (quickCat === 'video' || quickCat === 'audio' || quickCat === 'image' || quickCat === 'other') {
                try {
                  const fileMeta = await fh.getFile();
                  fileSize = fileMeta.size;
                  mimeType = fileMeta.type;
                  cat = classifyMediaExtension(handle.name, mimeType);
                } catch {
                  // keep extension category
                }
              }
              if (cat === 'video' || cat === 'audio' || cat === 'image') {
                countForDrive += 1;
                collected.push({
                  key: `${drive}:${nextSegs.join('/')}`,
                  drive,
                  pathSegments: nextSegs,
                  name: handle.name,
                  sizeBytes: fileSize,
                  sizeLabel: fileSize > 0 ? formatBytes(fileSize) : '--',
                  mimeType,
                  kind: cat,
                  source: 'drive',
                  getFile: () => fh.getFile(),
                });
              }
            }
          }
        } catch {
          // ignore inaccessible subfolder
        }
      };
      await walkFsa(rt.rootHandle, [], 0);
    } else if (rt.mode === 'fallback_files' && rt.fallbackRoot) {
      const walkFallback = (
        node: FallbackTreeNode,
        pathSegs: string[],
        depth: number,
      ) => {
        if (depth > maxDepth || countForDrive >= maxPerDrive) return;
        if (!node.children) return;
        for (const child of node.children.values()) {
          if (countForDrive >= maxPerDrive) break;
          const nextSegs = [...pathSegs, child.name];
          if (child.kind === 'directory') {
            walkFallback(child, nextSegs, depth + 1);
          } else if (child.file) {
            const cat = classifyMediaExtension(child.name, child.file.type);
            if (cat === 'video' || cat === 'audio' || cat === 'image') {
              countForDrive += 1;
              const f = child.file;
              collected.push({
                key: `${drive}:${nextSegs.join('/')}`,
                drive,
                pathSegments: nextSegs,
                name: child.name,
                sizeBytes: f.size,
                sizeLabel: formatBytes(f.size),
                mimeType: f.type,
                kind: cat,
                source: 'drive',
                getFile: async () => f,
              });
            }
          }
        }
      };
      walkFallback(rt.fallbackRoot, [], 0);
    }
  }

  // In native Capacitor Android APK builds, auto-scan MediaStore (all phone videos/audio/images)
  if (isNativeCapacitorAndroid()) {
    if (!mountedDrives.includes('C')) mountedDrives.push('C');
    const androidItems = await scanAndroidNativeDeviceMedia(maxPerDrive);
    androidItems.forEach((item) => collected.push(item));
  }

  const vaultItems = await loadPersistentVaultIntoRegistry();
  realMediaRegistry.syncDriveItems(collected);
  const allItems = [...vaultItems, ...collected];
  return { items: allItems, promptDrives, mountedDrives };
}

async function resolveFsaDirectory(
  drive: DriveLetter,
  pathSegments: string[],
): Promise<FileSystemDirectoryHandle | null> {
  const rt = runtimeMounts[drive];
  if (rt.mode !== 'fsa' || !rt.rootHandle) return null;
  let dir = rt.rootHandle;
  for (const seg of pathSegments) {
    dir = await dir.getDirectoryHandle(seg, { create: false });
  }
  return dir;
}

function resolveFallbackDirectory(
  drive: DriveLetter,
  pathSegments: string[],
): FallbackTreeNode | null {
  const rt = runtimeMounts[drive];
  if (rt.mode !== 'fallback_files' || !rt.fallbackRoot) return null;
  let cur: FallbackTreeNode | undefined = rt.fallbackRoot;
  for (const seg of pathSegments) {
    cur = cur?.children?.get(seg);
    if (!cur || cur.kind !== 'directory') return null;
  }
  return cur;
}

export async function listRealDirectory(
  drive: DriveLetter,
  pathSegments: string[] = [],
): Promise<{
  entries: RealFileEntry[];
  needsReauth?: boolean;
  needsAllFilesAccess?: boolean;
  error?: string;
}> {
  const rt = runtimeMounts[drive];
  if (rt.mode === 'none') {
    return { entries: [], error: 'unmounted' };
  }

  if (rt.mode === 'android_native') {
    const rootPrefix = rt.androidRootPath || [];
    const fullPath = [...rootPrefix, ...pathSegments];
    const res = await listAndroidDirectory(drive, fullPath);
    rt.permissionState = res.needsAllFilesAccess ? 'prompt' : 'granted';
    const entries = res.entries.map((entry) => {
      const relSegments =
        rootPrefix.length > 0 &&
        entry.pathSegments.length >= rootPrefix.length &&
        rootPrefix.every((seg, i) => entry.pathSegments[i] === seg)
          ? entry.pathSegments.slice(rootPrefix.length)
          : entry.pathSegments;
      return {
        ...entry,
        pathSegments: relSegments,
      };
    });
    return {
      entries,
      needsAllFilesAccess: res.needsAllFilesAccess,
      error: res.error,
    };
  }

  if (rt.mode === 'fsa' && rt.rootHandle) {
    if (rt.permissionState !== 'granted') {
      return { entries: [], needsReauth: true };
    }
    try {
      const dir = await resolveFsaDirectory(drive, pathSegments);
      if (!dir) return { entries: [], error: 'Directory not found' };
      const iterable = dir as unknown as {
        values: () => AsyncIterable<FileSystemHandle>;
      };
      const entries: RealFileEntry[] = [];
      for await (const handle of iterable.values()) {
        const entryPath = [...pathSegments, handle.name];
        if (handle.kind === 'directory') {
          entries.push({
            id: `${drive}:${entryPath.join('/')}`,
            drive,
            name: handle.name,
            kind: 'directory',
            pathSegments: entryPath,
            sizeBytes: 0,
            sizeLabel: '--',
            lastModified: Date.now(),
            mimeType: 'inode/directory',
            mediaCategory: 'other',
            dirHandle: handle as FileSystemDirectoryHandle,
          });
        } else {
          const fh = handle as FileSystemFileHandle;
          let sizeBytes = 0;
          let lastModified = Date.now();
          let mimeType = '';
          try {
            const f = await fh.getFile();
            sizeBytes = f.size;
            lastModified = f.lastModified;
            mimeType = f.type;
          } catch {
            // ignore inaccessible file metadata
          }
          entries.push({
            id: `${drive}:${entryPath.join('/')}`,
            drive,
            name: handle.name,
            kind: 'file',
            pathSegments: entryPath,
            sizeBytes,
            sizeLabel: formatBytes(sizeBytes),
            lastModified,
            mimeType,
            mediaCategory: classifyMediaExtension(handle.name, mimeType),
            fileHandle: fh,
          });
        }
      }
      entries.sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      return { entries };
    } catch (err) {
      return {
        entries: [],
        error: err instanceof Error ? err.message : 'Failed to list directory',
      };
    }
  }

  if (rt.mode === 'fallback_files') {
    const dir = resolveFallbackDirectory(drive, pathSegments);
    if (!dir || !dir.children) return { entries: [] };
    const entries: RealFileEntry[] = Array.from(dir.children.values()).map((node) => {
      const entryPath = [...pathSegments, node.name];
      if (node.kind === 'directory') {
        return {
          id: `${drive}:${entryPath.join('/')}`,
          drive,
          name: node.name,
          kind: 'directory',
          pathSegments: entryPath,
          sizeBytes: 0,
          sizeLabel: '--',
          lastModified: node.lastModified,
          mimeType: 'inode/directory',
          mediaCategory: 'other',
        };
      }
      const f = node.file;
      const sizeBytes = f?.size || 0;
      const mimeType = f?.type || '';
      return {
        id: `${drive}:${entryPath.join('/')}`,
        drive,
        name: node.name,
        kind: 'file',
        pathSegments: entryPath,
        sizeBytes,
        sizeLabel: formatBytes(sizeBytes),
        lastModified: f?.lastModified || node.lastModified,
        mimeType,
        mediaCategory: classifyMediaExtension(node.name, mimeType),
        fallbackFile: f,
      };
    });
    entries.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return { entries };
  }

  return { entries: [] };
}

export async function getRealFileFromEntry(entry: RealFileEntry): Promise<File> {
  if (entry.androidFileUri) {
    return fetchFileFromAndroidUri(entry.androidFileUri, entry.name, entry.mimeType);
  }
  if (entry.fileHandle) {
    return entry.fileHandle.getFile();
  }
  if (entry.fallbackFile) {
    return entry.fallbackFile;
  }
  throw new Error(`No file handle available for ${entry.name}`);
}

export function getRealPlayableUrlFromEntry(entry: RealFileEntry): string | null {
  if (entry.androidFileUri) {
    return convertAndroidFileUriToSrc(entry.androidFileUri);
  }
  return null;
}

export async function resolveRealFileByPath(
  drive: DriveLetter,
  pathSegments: string[],
): Promise<RealFileEntry | null> {
  if (pathSegments.length === 0) return null;
  const parent = pathSegments.slice(0, -1);
  const name = pathSegments[pathSegments.length - 1];
  const { entries } = await listRealDirectory(drive, parent);
  return entries.find((e) => e.name === name) || null;
}

export async function createRealFolder(
  drive: DriveLetter,
  parentPath: string[],
  folderName: string,
): Promise<{ ok: boolean; error?: string }> {
  const cleanName = folderName.trim();
  if (!cleanName) return { ok: false, error: 'Empty name' };

  const rt = runtimeMounts[drive];
  if (rt.mode === 'android_native') {
    const fullParent = [...(rt.androidRootPath || []), ...parentPath];
    const res = await createAndroidFolder(fullParent, cleanName);
    if (res.ok) emitMountChange();
    return res;
  }
  if (rt.mode === 'fsa') {
    try {
      const parentDir = await resolveFsaDirectory(drive, parentPath);
      if (!parentDir) return { ok: false, error: 'Parent folder not found' };
      await parentDir.getDirectoryHandle(cleanName, { create: true });
      emitMountChange();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Create failed' };
    }
  }

  if (rt.mode === 'fallback_files') {
    const parentDir = resolveFallbackDirectory(drive, parentPath);
    if (!parentDir) return { ok: false, error: 'Parent folder not found' };
    if (!parentDir.children) parentDir.children = new Map();
    if (!parentDir.children.has(cleanName)) {
      parentDir.children.set(cleanName, {
        name: cleanName,
        kind: 'directory',
        lastModified: Date.now(),
        children: new Map(),
      });
      rt.itemCount += 1;
      emitMountChange();
    }
    return { ok: true };
  }

  return { ok: false, error: 'Drive not mounted' };
}

export async function writeRealBlobFile(
  drive: DriveLetter,
  parentPath: string[],
  fileName: string,
  blob: Blob,
): Promise<{ ok: boolean; error?: string; savedLocation: 'fsa' | 'fallback' | 'none' }> {
  const rt = runtimeMounts[drive];
  if (rt.mode === 'android_native') {
    const fullParent = [...(rt.androidRootPath || []), ...parentPath];
    const res = await writeAndroidBlobFile(fullParent, fileName, blob);
    if (res.ok) emitMountChange();
    return { ok: res.ok, error: res.error, savedLocation: res.ok ? 'fsa' : 'none' };
  }
  if (rt.mode === 'fsa') {
    try {
      const parentDir = await resolveFsaDirectory(drive, parentPath);
      if (!parentDir) return { ok: false, error: 'Parent folder not found', savedLocation: 'none' };
      const fh = await parentDir.getFileHandle(fileName, { create: true });
      const writable = await fh.createWritable();
      await blob.stream().pipeTo(writable);
      rt.itemCount += 1;
      rt.totalBytes += blob.size;
      emitMountChange();
      return { ok: true, savedLocation: 'fsa' };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Write failed',
        savedLocation: 'none',
      };
    }
  }

  if (rt.mode === 'fallback_files') {
    const parentDir = resolveFallbackDirectory(drive, parentPath);
    if (!parentDir) return { ok: false, error: 'Parent folder not found', savedLocation: 'none' };
    if (!parentDir.children) parentDir.children = new Map();
    const fileObj = new File([blob], fileName, {
      type: blob.type || 'application/octet-stream',
      lastModified: Date.now(),
    });
    parentDir.children.set(fileName, {
      name: fileName,
      kind: 'file',
      file: fileObj,
      lastModified: Date.now(),
    });
    rt.itemCount += 1;
    rt.totalBytes += fileObj.size;
    emitMountChange();
    return { ok: true, savedLocation: 'fallback' };
  }

  return { ok: false, error: 'Drive not mounted', savedLocation: 'none' };
}

export async function deleteRealEntry(
  drive: DriveLetter,
  entryPath: string[],
): Promise<{ ok: boolean; error?: string }> {
  if (entryPath.length === 0) return { ok: false, error: 'Cannot delete drive root' };
  const parentPath = entryPath.slice(0, -1);
  const name = entryPath[entryPath.length - 1];
  const rt = runtimeMounts[drive];

  if (rt.mode === 'android_native') {
    const fullPath = [...(rt.androidRootPath || []), ...entryPath];
    const res = await deleteAndroidEntry(fullPath);
    if (res.ok) emitMountChange();
    return res;
  }

  if (rt.mode === 'fsa') {
    try {
      const parentDir = await resolveFsaDirectory(drive, parentPath);
      if (!parentDir) return { ok: false, error: 'Parent folder not found' };
      await parentDir.removeEntry(name, { recursive: true });
      emitMountChange();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Delete failed' };
    }
  }

  if (rt.mode === 'fallback_files') {
    const parentDir = resolveFallbackDirectory(drive, parentPath);
    if (!parentDir?.children) return { ok: false, error: 'Parent not found' };
    const removed = parentDir.children.delete(name);
    if (removed) {
      rt.itemCount = Math.max(0, rt.itemCount - 1);
      emitMountChange();
    }
    return { ok: removed };
  }

  return { ok: false, error: 'Drive not mounted' };
}

async function copyFsaSubtree(
  srcParent: FileSystemDirectoryHandle,
  entryName: string,
  destParent: FileSystemDirectoryHandle,
  targetName: string,
): Promise<void> {
  let isDir = false;
  let srcDir: FileSystemDirectoryHandle | null = null;
  try {
    srcDir = await srcParent.getDirectoryHandle(entryName);
    isDir = true;
  } catch {
    isDir = false;
  }

  if (isDir && srcDir) {
    const newDestDir = await destParent.getDirectoryHandle(targetName, { create: true });
    const iterable = srcDir as unknown as {
      values: () => AsyncIterable<FileSystemHandle>;
    };
    for await (const child of iterable.values()) {
      await copyFsaSubtree(srcDir, child.name, newDestDir, child.name);
    }
    return;
  }

  const srcFileHandle = await srcParent.getFileHandle(entryName);
  const file = await srcFileHandle.getFile();
  const destFileHandle = await destParent.getFileHandle(targetName, { create: true });
  const writable = await destFileHandle.createWritable();
  await file.stream().pipeTo(writable);
}

function cloneFallbackNode(node: FallbackTreeNode, newName?: string): FallbackTreeNode {
  if (node.kind === 'file') {
    return {
      name: newName || node.name,
      kind: 'file',
      file: node.file,
      lastModified: Date.now(),
    };
  }
  const clonedChildren = new Map<string, FallbackTreeNode>();
  node.children?.forEach((child, k) => {
    clonedChildren.set(k, cloneFallbackNode(child));
  });
  return {
    name: newName || node.name,
    kind: 'directory',
    lastModified: Date.now(),
    children: clonedChildren,
  };
}

export async function renameRealEntry(
  drive: DriveLetter,
  entryPath: string[],
  newName: string,
): Promise<{ ok: boolean; error?: string }> {
  const clean = newName.trim();
  if (!clean || entryPath.length === 0) return { ok: false, error: 'Invalid name' };
  const parentPath = entryPath.slice(0, -1);
  const oldName = entryPath[entryPath.length - 1];
  if (clean === oldName) return { ok: true };

  const rt = runtimeMounts[drive];
  if (rt.mode === 'android_native') {
    const fullPath = [...(rt.androidRootPath || []), ...entryPath];
    const res = await renameAndroidEntry(fullPath, clean);
    if (res.ok) emitMountChange();
    return res;
  }
  if (rt.mode === 'fsa') {
    try {
      const parentDir = await resolveFsaDirectory(drive, parentPath);
      if (!parentDir) return { ok: false, error: 'Parent folder not found' };
      // Check if native experimental FileSystemHandle.move is available on file
      try {
        const fh = (await parentDir.getFileHandle(oldName)) as FileSystemFileHandle & {
          move?: (name: string) => Promise<void>;
        };
        if (typeof fh.move === 'function') {
          await fh.move(clean);
          emitMountChange();
          return { ok: true };
        }
      } catch {
        // Not a file or move unsupported — copy + delete cleanly
      }
      await copyFsaSubtree(parentDir, oldName, parentDir, clean);
      await parentDir.removeEntry(oldName, { recursive: true });
      emitMountChange();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Rename failed' };
    }
  }

  if (rt.mode === 'fallback_files') {
    const parentDir = resolveFallbackDirectory(drive, parentPath);
    const node = parentDir?.children?.get(oldName);
    if (!parentDir?.children || !node) return { ok: false, error: 'Entry not found' };
    parentDir.children.delete(oldName);
    parentDir.children.set(clean, cloneFallbackNode(node, clean));
    emitMountChange();
    return { ok: true };
  }

  return { ok: false, error: 'Drive not mounted' };
}

export async function copyOrMoveRealEntries(options: {
  mode: 'copy' | 'cut';
  items: Array<{ drive: DriveLetter; pathSegments: string[] }>;
  destDrive: DriveLetter;
  destPath: string[];
}): Promise<{ ok: boolean; transferred: number; error?: string }> {
  const destRt = runtimeMounts[options.destDrive];
  if (destRt.mode === 'none') {
    return { ok: false, transferred: 0, error: 'Destination drive is not mounted' };
  }

  let transferred = 0;

  for (const srcItem of options.items) {
    if (srcItem.pathSegments.length === 0) continue;
    const srcRt = runtimeMounts[srcItem.drive];
    if (srcRt.mode === 'none') continue;

    const srcParentPath = srcItem.pathSegments.slice(0, -1);
    const entryName = srcItem.pathSegments[srcItem.pathSegments.length - 1];

    // Prevent pasting a folder inside itself
    if (
      srcItem.drive === options.destDrive &&
      options.destPath.length >= srcItem.pathSegments.length &&
      srcItem.pathSegments.every((seg, idx) => options.destPath[idx] === seg)
    ) {
      continue;
    }

    try {
      if (destRt.mode === 'android_native' && srcRt.mode === 'android_native') {
        const srcFull = [...(srcRt.androidRootPath || []), ...srcItem.pathSegments];
        const destFull = [...(destRt.androidRootPath || []), ...options.destPath];
        const res = await copyOrMoveAndroidEntry(options.mode, srcFull, destFull);
        if (res.ok) transferred += 1;
      } else if (destRt.mode === 'fsa' && srcRt.mode === 'fsa') {
        const srcParentDir = await resolveFsaDirectory(srcItem.drive, srcParentPath);
        const destParentDir = await resolveFsaDirectory(options.destDrive, options.destPath);
        if (!srcParentDir || !destParentDir) continue;
        await copyFsaSubtree(srcParentDir, entryName, destParentDir, entryName);
        if (options.mode === 'cut') {
          await srcParentDir.removeEntry(entryName, { recursive: true });
        }
        transferred += 1;
      } else if (destRt.mode === 'fsa' && srcRt.mode === 'fallback_files') {
        const destParentDir = await resolveFsaDirectory(options.destDrive, options.destPath);
        const srcParentNode = resolveFallbackDirectory(srcItem.drive, srcParentPath);
        const srcNode = srcParentNode?.children?.get(entryName);
        if (!destParentDir || !srcNode) continue;

        const copyFallbackToFsa = async (node: FallbackTreeNode, targetDir: FileSystemDirectoryHandle) => {
          if (node.kind === 'file' && node.file) {
            const fh = await targetDir.getFileHandle(node.name, { create: true });
            const writable = await fh.createWritable();
            await node.file.stream().pipeTo(writable);
          } else if (node.kind === 'directory') {
            const sub = await targetDir.getDirectoryHandle(node.name, { create: true });
            if (node.children) {
              for (const child of node.children.values()) {
                await copyFallbackToFsa(child, sub);
              }
            }
          }
        };
        await copyFallbackToFsa(srcNode, destParentDir);
        if (options.mode === 'cut') {
          srcParentNode?.children?.delete(entryName);
        }
        transferred += 1;
      } else if (destRt.mode === 'fallback_files') {
        const destParentNode = resolveFallbackDirectory(options.destDrive, options.destPath);
        if (!destParentNode) continue;
        if (!destParentNode.children) destParentNode.children = new Map();

        if (srcRt.mode === 'fallback_files') {
          const srcParentNode = resolveFallbackDirectory(srcItem.drive, srcParentPath);
          const srcNode = srcParentNode?.children?.get(entryName);
          if (!srcNode) continue;
          destParentNode.children.set(entryName, cloneFallbackNode(srcNode));
          if (options.mode === 'cut') {
            srcParentNode?.children?.delete(entryName);
          }
          transferred += 1;
        } else if (srcRt.mode === 'fsa') {
          const srcParentDir = await resolveFsaDirectory(srcItem.drive, srcParentPath);
          if (!srcParentDir) continue;
          try {
            const fh = await srcParentDir.getFileHandle(entryName);
            const f = await fh.getFile();
            destParentNode.children.set(entryName, {
              name: entryName,
              kind: 'file',
              file: f,
              lastModified: f.lastModified,
            });
            if (options.mode === 'cut') {
              await srcParentDir.removeEntry(entryName);
            }
            transferred += 1;
          } catch {
            // Directory from FSA to fallback
            const srcSub = await srcParentDir.getDirectoryHandle(entryName);
            const buildFromFsa = async (dir: FileSystemDirectoryHandle, name: string): Promise<FallbackTreeNode> => {
              const map = new Map<string, FallbackTreeNode>();
              const it = dir as unknown as { values: () => AsyncIterable<FileSystemHandle> };
              for await (const ch of it.values()) {
                if (ch.kind === 'directory') {
                  map.set(ch.name, await buildFromFsa(ch as FileSystemDirectoryHandle, ch.name));
                } else {
                  const fileObj = await (ch as FileSystemFileHandle).getFile();
                  map.set(ch.name, {
                    name: ch.name,
                    kind: 'file',
                    file: fileObj,
                    lastModified: fileObj.lastModified,
                  });
                }
              }
              return { name, kind: 'directory', lastModified: Date.now(), children: map };
            };
            destParentNode.children.set(entryName, await buildFromFsa(srcSub, entryName));
            if (options.mode === 'cut') {
              await srcParentDir.removeEntry(entryName, { recursive: true });
            }
            transferred += 1;
          }
        }
      }
    } catch (err) {
      return {
        ok: false,
        transferred,
        error: err instanceof Error ? err.message : 'Transfer failed',
      };
    }
  }

  emitMountChange();
  return { ok: transferred > 0, transferred };
}
