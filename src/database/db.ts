import Dexie, { Table } from 'dexie';
import {
  DesktopState,
  HardwareState,
  InstalledAppRecord,
  Language,
  LearnerProgress,
  SimulationFlags,
  VFSNode,
} from '../types/simulation';

export interface PersistedWorkspaceRecord {
  id: string;
  language: Language;
  hardware: HardwareState;
  vfs: Record<string, VFSNode>;
  installedApps: Record<string, InstalledAppRecord>;
  progress: LearnerProgress;
  flags: SimulationFlags;
  wallpaperId: string;
  bookmarks: DesktopState['bookmarks'];
  browserHistory: DesktopState['browserHistory'];
  screenResolution?: DesktopState['screenResolution'];
  displayScale?: DesktopState['displayScale'];
  appPermissions?: DesktopState['appPermissions'];
  updatedAt: number;
}

export interface MountedDriveHandleRecord {
  drive: 'C' | 'D' | 'E' | 'F';
  label: string;
  handle: FileSystemDirectoryHandle;
  updatedAt: number;
}

export interface StoredMediaVaultRecord {
  id: string;
  drive: 'C' | 'D' | 'E' | 'F';
  name: string;
  kind: 'video' | 'audio' | 'image';
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  pathSegments: string[];
  createdAt: number;
}

class PCMasterDatabase extends Dexie {
  workspaces!: Table<PersistedWorkspaceRecord, string>;
  mountedDrives!: Table<MountedDriveHandleRecord, string>;
  storedMediaVault!: Table<StoredMediaVaultRecord, string>;

  constructor() {
    super('PCMasterDB');
    this.version(1).stores({
      workspaces: 'id, updatedAt',
    });
    this.version(2).stores({
      workspaces: 'id, updatedAt',
      mountedDrives: 'drive, updatedAt',
    });
    this.version(3).stores({
      workspaces: 'id, updatedAt',
      mountedDrives: 'drive, updatedAt',
      storedMediaVault: 'id, drive, kind, createdAt',
    });
  }
}

export const db = new PCMasterDatabase();

const RECORD_ID = 'default_learner';

export async function saveWorkspaceSnapshot(
  record: Omit<PersistedWorkspaceRecord, 'id' | 'updatedAt'>,
): Promise<void> {
  try {
    await db.workspaces.put({
      ...record,
      id: RECORD_ID,
      updatedAt: Date.now(),
    });
  } catch {
    // Fallback gracefully if IndexedDB is restricted
  }
}

export async function loadWorkspaceSnapshot(): Promise<PersistedWorkspaceRecord | null> {
  try {
    const found = await db.workspaces.get(RECORD_ID);
    return found ?? null;
  } catch {
    return null;
  }
}

export async function clearWorkspaceSnapshot(): Promise<void> {
  try {
    await db.workspaces.delete(RECORD_ID);
  } catch {
    // Ignore errors
  }
}

export async function saveMediaVaultRecords(
  records: StoredMediaVaultRecord[],
): Promise<void> {
  if (records.length === 0) return;
  try {
    await db.storedMediaVault.bulkPut(records);
  } catch {
    // Ignore if quota exceeded or IndexedDB unavailable
  }
}

export async function loadMediaVaultRecords(): Promise<StoredMediaVaultRecord[]> {
  try {
    return await db.storedMediaVault.orderBy('createdAt').reverse().toArray();
  } catch {
    return [];
  }
}

export async function deleteMediaVaultRecord(id: string): Promise<void> {
  try {
    await db.storedMediaVault.delete(id);
  } catch {
    // Ignore
  }
}
