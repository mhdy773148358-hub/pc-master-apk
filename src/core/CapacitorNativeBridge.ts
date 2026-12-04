import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { DriveLetter } from '../types/simulation';
import type { RealFileEntry, RealMediaQueueEntry } from './RealStorageBridge';

export interface NativeScreenRecordingResult {
  stopped: boolean;
  uri?: string;
  playableUrl?: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  durationSec?: number;
  recordAudio?: boolean;
}

export interface NativeScreenRecorderPlugin {
  startRecording(options?: { recordAudio?: boolean }): Promise<{
    started: boolean;
    recording: boolean;
    recordAudio: boolean;
  }>;
  pauseRecording(): Promise<{ paused: boolean }>;
  resumeRecording(): Promise<{ paused: boolean }>;
  stopRecording(): Promise<NativeScreenRecordingResult>;
  getStatus(): Promise<{
    isRecording: boolean;
    isPaused: boolean;
    elapsedSeconds: number;
  }>;
}

export interface AndroidStorageStatus {
  hasAllFilesAccess: boolean;
  hasMediaAccess: boolean;
  rootPath: string;
  sdkInt: number;
}

export interface NativeDeviceStoragePlugin {
  getAccessStatus(): Promise<AndroidStorageStatus>;
  ensurePermissions(): Promise<{
    hasAllFilesAccess: boolean;
    hasMediaAccess: boolean;
  }>;
  requestAllFilesAccess(): Promise<{ granted: boolean }>;
  scanMediaStore(options?: { maxPerCategory?: number }): Promise<{
    items: Array<{
      key: string;
      name: string;
      kind: 'video' | 'audio' | 'image';
      sizeBytes: number;
      mimeType: string;
      lastModified: number;
      contentUri: string;
      fileUri: string;
      filePath: string;
    }>;
    hasAllFilesAccess: boolean;
    hasMediaAccess: boolean;
  }>;
  resolvePlayableFileUri(options: {
    contentUri?: string;
    filePath?: string;
    name?: string;
  }): Promise<{ fileUri: string }>;
  listDirectory(options: { pathSegments: string[] }): Promise<{
    entries: Array<{
      name: string;
      kind: 'directory' | 'file';
      pathSegments: string[];
      sizeBytes: number;
      lastModified: number;
      fileUri: string;
    }>;
    hasAllFilesAccess: boolean;
    error?: string;
  }>;
  createDirectory(options: {
    parentPath: string[];
    name: string;
  }): Promise<{ ok: boolean }>;
  writeFile(options: {
    parentPath: string[];
    name: string;
    base64Data: string;
  }): Promise<{ ok: boolean }>;
  renameEntry(options: {
    pathSegments: string[];
    newName: string;
  }): Promise<{ ok: boolean }>;
  deleteEntry(options: { pathSegments: string[] }): Promise<{ ok: boolean }>;
  copyOrMoveEntry(options: {
    mode: 'copy' | 'cut';
    srcPath: string[];
    destPath: string[];
  }): Promise<{ ok: boolean }>;
}

export const NativeScreenRecorder = registerPlugin<NativeScreenRecorderPlugin>(
  'NativeScreenRecorder',
);

export const DeviceStorage = registerPlugin<NativeDeviceStoragePlugin>(
  'DeviceStorage',
);

function localFormatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );
  const val = bytes / Math.pow(1024, exp);
  return `${val >= 100 || exp === 0 ? val.toFixed(0) : val.toFixed(val >= 10 ? 1 : 2)} ${units[exp]}`;
}

function localClassifyExt(
  fileName: string,
  mimeType = '',
): RealFileEntry['mediaCategory'] {
  const lower = fileName.toLowerCase();
  const ext = lower.includes('.') ? lower.split('.').pop() || '' : '';
  if (
    mimeType.startsWith('video/') ||
    ['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v', '3gp', 'ts', 'flv', 'mpeg', 'mpg', 'wmv', 'ogv'].includes(ext)
  ) {
    return 'video';
  }
  if (
    mimeType.startsWith('audio/') ||
    ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'opus', 'wma', 'amr', 'mid', 'midi'].includes(ext)
  ) {
    return 'audio';
  }
  if (
    mimeType.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'heic', 'heif', 'jfif', 'avif'].includes(ext)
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

export function isNativeCapacitorAndroid(): boolean {
  try {
    return (
      Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
    );
  } catch {
    return false;
  }
}

export function isNativeAndroidScreenRecorderAvailable(): boolean {
  try {
    return (
      isNativeCapacitorAndroid() &&
      Capacitor.isPluginAvailable('NativeScreenRecorder')
    );
  } catch {
    return false;
  }
}

export function isNativeDeviceStorageAvailable(): boolean {
  try {
    return (
      isNativeCapacitorAndroid() && Capacitor.isPluginAvailable('DeviceStorage')
    );
  } catch {
    return false;
  }
}

export async function startAndroidNativeScreenRecording(recordAudio = true) {
  if (!isNativeAndroidScreenRecorderAvailable()) {
    throw new Error('NATIVE_ANDROID_RECORDER_UNAVAILABLE');
  }
  return NativeScreenRecorder.startRecording({ recordAudio });
}

export async function pauseAndroidNativeScreenRecording() {
  if (!isNativeAndroidScreenRecorderAvailable()) return { paused: false };
  return NativeScreenRecorder.pauseRecording();
}

export async function resumeAndroidNativeScreenRecording() {
  if (!isNativeAndroidScreenRecorderAvailable()) return { paused: false };
  return NativeScreenRecorder.resumeRecording();
}

export async function stopAndroidNativeScreenRecording(): Promise<NativeScreenRecordingResult> {
  if (!isNativeAndroidScreenRecorderAvailable()) {
    return { stopped: true };
  }
  const res = await NativeScreenRecorder.stopRecording();
  const playableUrl = res.uri ? Capacitor.convertFileSrc(res.uri) : undefined;
  return {
    ...res,
    playableUrl,
  };
}

export async function getAndroidStorageStatus(): Promise<AndroidStorageStatus | null> {
  if (!isNativeDeviceStorageAvailable()) return null;
  try {
    return await DeviceStorage.getAccessStatus();
  } catch {
    return null;
  }
}

export async function ensureAndroidStoragePermissions(): Promise<{
  hasAllFilesAccess: boolean;
  hasMediaAccess: boolean;
}> {
  if (isNativeDeviceStorageAvailable()) {
    try {
      return await DeviceStorage.ensurePermissions();
    } catch {
      return { hasAllFilesAccess: false, hasMediaAccess: false };
    }
  }
  if (!isNativeCapacitorAndroid()) {
    return { hasAllFilesAccess: false, hasMediaAccess: false };
  }
  try {
    const perm = await Filesystem.requestPermissions();
    const ok = perm.publicStorage === 'granted';
    return { hasAllFilesAccess: ok, hasMediaAccess: ok };
  } catch {
    return { hasAllFilesAccess: false, hasMediaAccess: false };
  }
}

export async function requestAndroidAllFilesAccess(): Promise<boolean> {
  if (!isNativeDeviceStorageAvailable()) return false;
  try {
    const res = await DeviceStorage.requestAllFilesAccess();
    return Boolean(res.granted);
  } catch {
    return false;
  }
}

export async function fetchFileFromAndroidUri(
  fileUri: string,
  name: string,
  mimeType = '',
): Promise<File> {
  const url = Capacitor.convertFileSrc(fileUri);
  const resp = await fetch(url);
  const blob = await resp.blob();
  return new File([blob], name, {
    type: mimeType || blob.type || 'application/octet-stream',
  });
}

export async function scanAndroidNativeDeviceMedia(
  maxPerCategory = 250,
): Promise<RealMediaQueueEntry[]> {
  if (!isNativeCapacitorAndroid()) return [];

  if (isNativeDeviceStorageAvailable()) {
    try {
      await DeviceStorage.ensurePermissions();
      const res = await DeviceStorage.scanMediaStore({ maxPerCategory });
      return res.items.map((item) => {
        const resolveUrl = async () => {
          if (item.fileUri) {
            return Capacitor.convertFileSrc(item.fileUri);
          }
          const resolved = await DeviceStorage.resolvePlayableFileUri({
            contentUri: item.contentUri,
            filePath: item.filePath,
            name: item.name,
          });
          return Capacitor.convertFileSrc(resolved.fileUri);
        };

        return {
          key: item.key,
          drive: 'C' as DriveLetter,
          pathSegments: item.filePath
            ? item.filePath.replace(/^\/storage\/emulated\/\d+\//, '').split('/').filter(Boolean)
            : [item.name],
          name: item.name,
          sizeBytes: item.sizeBytes,
          sizeLabel: item.sizeBytes > 0 ? localFormatBytes(item.sizeBytes) : '--',
          mimeType: item.mimeType,
          kind: item.kind,
          source: 'android' as const,
          getMediaUrl: resolveUrl,
          getFile: async () => {
            const url = await resolveUrl();
            const resp = await fetch(url);
            const blob = await resp.blob();
            return new File([blob], item.name, {
              type: item.mimeType || blob.type || 'application/octet-stream',
              lastModified: item.lastModified || Date.now(),
            });
          },
        };
      });
    } catch {
      // Fallback below
    }
  }

  try {
    const perm = await Filesystem.requestPermissions();
    if (perm.publicStorage !== 'granted') return [];
  } catch {
    return [];
  }

  const folders: Array<{ folder: string; drive: DriveLetter }> = [
    { folder: 'Movies', drive: 'E' },
    { folder: 'Music', drive: 'E' },
    { folder: 'DCIM', drive: 'D' },
    { folder: 'Pictures', drive: 'D' },
    { folder: 'Download', drive: 'F' },
  ];
  const results: RealMediaQueueEntry[] = [];

  for (const target of folders) {
    try {
      const listing = await Filesystem.readdir({
        path: target.folder,
        directory: Directory.ExternalStorage,
      });
      for (const entry of listing.files) {
        if (entry.type === 'directory') continue;
        const cat = localClassifyExt(entry.name);
        if (cat !== 'video' && cat !== 'audio' && cat !== 'image') continue;
        const entryPath = `${target.folder}/${entry.name}`;
        results.push({
          key: `android:${target.drive}:${entryPath}`,
          drive: target.drive,
          pathSegments: entryPath.split('/'),
          name: entry.name,
          sizeBytes: entry.size || 0,
          sizeLabel: entry.size ? localFormatBytes(entry.size) : '--',
          mimeType: '',
          kind: cat,
          source: 'android',
          getMediaUrl: entry.uri
            ? async () => Capacitor.convertFileSrc(entry.uri!)
            : undefined,
          getFile: async () => {
            if (entry.uri) {
              return fetchFileFromAndroidUri(entry.uri, entry.name);
            }
            const readRes = await Filesystem.readFile({
              path: entryPath,
              directory: Directory.ExternalStorage,
            });
            const b64 = String(readRes.data || '');
            const bin = atob(b64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            return new File([bytes], entry.name);
          },
        });
      }
    } catch {
      // ignore missing folder
    }
  }
  return results;
}

export async function listAndroidDirectory(
  drive: DriveLetter,
  fullPathSegments: string[],
): Promise<{ entries: RealFileEntry[]; needsAllFilesAccess: boolean; error?: string }> {
  if (!isNativeDeviceStorageAvailable()) {
    return { entries: [], needsAllFilesAccess: false };
  }

  await ensureAndroidStoragePermissions();
  const res = await DeviceStorage.listDirectory({ pathSegments: fullPathSegments });
  const mapped: RealFileEntry[] = res.entries.map((e) => ({
    id: `android:${drive}:${e.pathSegments.join('/')}`,
    drive,
    name: e.name,
    kind: e.kind,
    pathSegments: e.pathSegments,
    sizeBytes: e.sizeBytes,
    sizeLabel: e.kind === 'directory' ? '--' : localFormatBytes(e.sizeBytes),
    lastModified: e.lastModified || Date.now(),
    mimeType: e.kind === 'directory' ? 'inode/directory' : '',
    mediaCategory:
      e.kind === 'directory' ? 'other' : localClassifyExt(e.name),
    androidFileUri: e.fileUri,
  }));

  return {
    entries: mapped,
    needsAllFilesAccess: !res.hasAllFilesAccess,
    error: res.error,
  };
}

export async function createAndroidFolder(
  parentPath: string[],
  name: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isNativeDeviceStorageAvailable()) {
    return { ok: false, error: 'Android native storage unavailable' };
  }
  try {
    const res = await DeviceStorage.createDirectory({ parentPath, name });
    return { ok: res.ok };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Create failed' };
  }
}

export async function writeAndroidBlobFile(
  parentPath: string[],
  name: string,
  blob: Blob,
): Promise<{ ok: boolean; error?: string }> {
  if (!isNativeDeviceStorageAvailable()) {
    return { ok: false, error: 'Android native storage unavailable' };
  }
  try {
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64Data = btoa(binary);
    const res = await DeviceStorage.writeFile({ parentPath, name, base64Data });
    return { ok: res.ok };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Write failed' };
  }
}

export async function renameAndroidEntry(
  pathSegments: string[],
  newName: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isNativeDeviceStorageAvailable()) return { ok: false };
  try {
    const res = await DeviceStorage.renameEntry({ pathSegments, newName });
    return { ok: res.ok };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Rename failed' };
  }
}

export async function deleteAndroidEntry(
  pathSegments: string[],
): Promise<{ ok: boolean; error?: string }> {
  if (!isNativeDeviceStorageAvailable()) return { ok: false };
  try {
    const res = await DeviceStorage.deleteEntry({ pathSegments });
    return { ok: res.ok };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Delete failed' };
  }
}

export async function copyOrMoveAndroidEntry(
  mode: 'copy' | 'cut',
  srcPath: string[],
  destPath: string[],
): Promise<{ ok: boolean; error?: string }> {
  if (!isNativeDeviceStorageAvailable()) return { ok: false };
  try {
    const res = await DeviceStorage.copyOrMoveEntry({ mode, srcPath, destPath });
    return { ok: res.ok };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Transfer failed' };
  }
}

export function convertAndroidFileUriToSrc(fileUri: string): string {
  return Capacitor.convertFileSrc(fileUri);
}
