import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { DriveLetter } from '../types/simulation';
import {
  classifyMediaExtension,
  formatBytes,
  RealMediaQueueEntry,
} from './RealStorageBridge';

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

export const NativeScreenRecorder = registerPlugin<NativeScreenRecorderPlugin>(
  'NativeScreenRecorder',
);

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

const ANDROID_MEDIA_FOLDERS: Array<{ folder: string; drive: DriveLetter }> = [
  { folder: 'Movies', drive: 'E' },
  { folder: 'Music', drive: 'E' },
  { folder: 'Recordings', drive: 'E' },
  { folder: 'Audiobooks', drive: 'E' },
  { folder: 'DCIM', drive: 'D' },
  { folder: 'Pictures', drive: 'D' },
  { folder: 'Documents', drive: 'D' },
  { folder: 'Download', drive: 'F' },
];

export async function scanAndroidNativeDeviceMedia(
  maxTotal = 500,
): Promise<RealMediaQueueEntry[]> {
  if (!isNativeCapacitorAndroid()) return [];

  try {
    const perm = await Filesystem.requestPermissions();
    if (perm.publicStorage !== 'granted') {
      return [];
    }
  } catch {
    return [];
  }

  const results: RealMediaQueueEntry[] = [];

  const walkNativeDir = async (
    relPath: string,
    drive: DriveLetter,
    depth: number,
  ) => {
    if (depth > 4 || results.length >= maxTotal) return;
    try {
      const listing = await Filesystem.readdir({
        path: relPath,
        directory: Directory.ExternalStorage,
      });

      for (const entry of listing.files) {
        if (results.length >= maxTotal) break;
        const entryPath = relPath ? `${relPath}/${entry.name}` : entry.name;
        if (entry.type === 'directory') {
          await walkNativeDir(entryPath, drive, depth + 1);
          continue;
        }
        const cat = classifyMediaExtension(entry.name);
        if (cat !== 'video' && cat !== 'audio' && cat !== 'image') continue;

        const sizeBytes = entry.size || 0;
        const uri = entry.uri;
        results.push({
          key: `android:${drive}:${entryPath}`,
          drive,
          pathSegments: entryPath.split('/'),
          name: entry.name,
          sizeBytes,
          sizeLabel: sizeBytes > 0 ? formatBytes(sizeBytes) : '--',
          mimeType: '',
          kind: cat,
          source: 'android',
          getFile: async () => {
            if (uri) {
              const converted = Capacitor.convertFileSrc(uri);
              const resp = await fetch(converted);
              const blob = await resp.blob();
              return new File([blob], entry.name, { type: blob.type });
            }
            const readRes = await Filesystem.readFile({
              path: entryPath,
              directory: Directory.ExternalStorage,
            });
            const b64 = String(readRes.data || '');
            const bin = atob(b64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) {
              bytes[i] = bin.charCodeAt(i);
            }
            return new File([bytes], entry.name);
          },
        });
      }
    } catch {
      // Folder may not exist on this device; continue gracefully
    }
  };

  for (const target of ANDROID_MEDIA_FOLDERS) {
    if (results.length >= maxTotal) break;
    await walkNativeDir(target.folder, target.drive, 0);
  }

  return results;
}
