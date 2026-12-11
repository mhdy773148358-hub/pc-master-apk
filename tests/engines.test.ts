import { describe, expect, it } from 'vitest';
import {
  canPowerOn,
  INITIAL_BOOT_STATE,
  INITIAL_HARDWARE_STATE,
  stepBatteryLevel,
  validateTrainingPin,
} from '../src/core/DeviceEngine';
import {
  compressNodesToZip,
  copyNodesToFolder,
  createInitialVFS,
  createNode,
  deleteNodesToRecycleBin,
  extractZipNode,
  getChildren,
  renameNode,
  restoreNodesFromRecycleBin,
  ROOT_IDS,
} from '../src/core/FileSystemEngine';
import {
  KEYBOARD_DECK_D,
  KEYBOARD_DECK_W,
  KEYBOARD_KEYS_3D,
  KEYBOARD_ROW_HEIGHT_UNITS,
  KEYBOARD_TOTAL_ROW_HEIGHT_UNITS,
  KEYBOARD_TOTAL_UNITS,
} from '../src/components/Laptop3D/keyboardLayout3D';
import {
  isNativeAndroidScreenRecorderAvailable,
  isNativeCapacitorAndroid,
  startAndroidNativeScreenRecording,
  stopAndroidNativeScreenRecording,
} from '../src/core/CapacitorNativeBridge';
import { cancelVirtualPointerDrag } from '../src/core/VirtualPointerEngine';
import { useSimulatorStore } from '../src/store/useSimulatorStore';
import {
  analyzeContextForOfflineTip,
  evaluateMissionCompletion,
} from '../src/core/LearningEngine';
import { getWallpaperStyle } from '../src/core/Wallpapers';
import {
  extractBearerToken,
  isTrustedGitHubUrl,
  parseGitHubRepoInput,
  redactSecret,
} from '../src/core/GitHubBuildHelpers';

describe('DeviceEngine', () => {
  it('blocks power on when battery is 0 and charger is disconnected', () => {
    const emptyHw = { ...INITIAL_HARDWARE_STATE, batteryLevel: 0, chargerConnected: false };
    expect(canPowerOn(emptyHw)).toBe(false);
    expect(canPowerOn({ ...emptyHw, chargerConnected: true })).toBe(true);
  });

  it('caps battery charging at 100%', () => {
    const almostFull = { ...INITIAL_HARDWARE_STATE, batteryLevel: 99, chargerConnected: true };
    expect(stepBatteryLevel(almostFull, 'off')).toBe(100);
  });

  it('validates the training PIN 000000 accurately', () => {
    expect(validateTrainingPin('000000')).toBe(true);
    expect(validateTrainingPin('123456')).toBe(false);
  });
});

describe('Keyboard3DLayout', () => {
  it('has 84 unique keys distributed across 6 rows each summing exactly to 16.0 units', () => {
    expect(KEYBOARD_KEYS_3D.length).toBe(84);
    const ids = new Set(KEYBOARD_KEYS_3D.map((k) => k.id));
    expect(ids.size).toBe(KEYBOARD_KEYS_3D.length);

    for (let row = 0; row < 6; row++) {
      const rowKeys = KEYBOARD_KEYS_3D.filter((k) => k.row === row);
      const sum = rowKeys.reduce((acc, k) => acc + k.widthUnits, 0);
      expect(sum).toBeCloseTo(KEYBOARD_TOTAL_UNITS, 4);
    }

    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    letters.forEach((ltr) => {
      const found = KEYBOARD_KEYS_3D.find((k) => k.keyCode === ltr);
      expect(found).toBeDefined();
      expect(found?.ar).toBeTruthy();
    });

    expect(KEYBOARD_DECK_W).toBeCloseTo(13.12, 2);
    expect(KEYBOARD_DECK_D).toBeCloseTo(5.44, 2);
    expect(KEYBOARD_ROW_HEIGHT_UNITS[0]).toBeCloseTo(0.86, 4);
    expect(KEYBOARD_TOTAL_ROW_HEIGHT_UNITS).toBeCloseTo(5.7, 4);
    const delKey = KEYBOARD_KEYS_3D.find((k) => k.id === 'del');
    expect(delKey?.en).toBe('DEL');
    expect(delKey?.heightUnits).toBeCloseTo(0.86, 4);
  });
});

describe('BrowserSearchNavigation', () => {
  it('turns plain search keywords into search.pcmaster?q=... URL', () => {
    const st = useSimulatorStore.getState();
    const tabId = st.desktop.activeBrowserTabId;
    st.browserNavigate(tabId, 'hardware');
    const updated = useSimulatorStore
      .getState()
      .desktop.browserTabs.find((t) => t.id === tabId);
    expect(updated?.url).toBe('https://search.pcmaster?q=hardware');
  });
});

describe('FileSystemEngine', () => {
  it('creates, renames, copies, deletes, restores, and zips files cleanly', () => {
    let vfs = createInitialVFS();
    const { vfs: withFolder, node: folder } = createNode(vfs, {
      name: 'MyWork',
      parentId: ROOT_IDS.DOCUMENTS,
      type: 'folder',
    });
    vfs = withFolder;
    expect(vfs[folder.id].name).toBe('MyWork');

    vfs = renameNode(vfs, folder.id, 'RenamedWork');
    expect(vfs[folder.id].name).toBe('RenamedWork');

    vfs = copyNodesToFolder(vfs, [folder.id], ROOT_IDS.DESKTOP);
    expect(
      getChildren(vfs, ROOT_IDS.DESKTOP).some((n) => n.name === 'RenamedWork'),
    ).toBe(true);

    const { vfs: withZip, zipNode } = compressNodesToZip(
      vfs,
      [folder.id],
      ROOT_IDS.DOCUMENTS,
    );
    vfs = withZip;
    expect(zipNode?.name).toBe('RenamedWork.zip');

    vfs = extractZipNode(vfs, zipNode!.id);
    expect(
      getChildren(vfs, ROOT_IDS.DOCUMENTS).some((n) =>
        n.name.includes('_Extracted'),
      ),
    ).toBe(true);

    vfs = deleteNodesToRecycleBin(vfs, [folder.id]);
    expect(vfs[folder.id].parentId).toBe(ROOT_IDS.RECYCLE);

    vfs = restoreNodesFromRecycleBin(vfs, [folder.id]);
    expect(vfs[folder.id].parentId).toBe(ROOT_IDS.DOCUMENTS);
  });
});

describe('LearningEngine', () => {
  it('detects context mistakes and evaluates mission completion', () => {
    const vfs = createInitialVFS();
    const snap = {
      hw: { ...INITIAL_HARDWARE_STATE, chargerConnected: true },
      boot: { ...INITIAL_BOOT_STATE, powerPhase: 'desktop' as const },
      desktop: {
        wallpaperId: 'architectural',
        wifiConnected: true,
        nightLightEnabled: false,
        startMenuOpen: false,
        taskViewOpen: false,
        runDialogOpen: false,
        desktopSortOrder: 'name' as const,
        activeWindowId: 'win1',
        windows: [
          {
            id: 'win1',
            appId: 'explorer' as const,
            titleAr: 'مستكشف الملفات',
            titleEn: 'File Explorer',
            x: 0,
            y: 0,
            width: 600,
            height: 400,
            isMinimized: false,
            isMaximized: false,
            zIndex: 10,
          },
        ],
        nextZIndex: 11,
        explorerCurrentFolderId: ROOT_IDS.PICTURES,
        clipboard: null,
        browserTabs: [],
        activeBrowserTabId: 't1',
        browserHistory: [],
        bookmarks: [],
        lastMaintenanceScanAt: null,
        lastCleanTempAt: null,
      },
      vfs,
      installedApps: {},
      flags: {
        inspectedParts: ['screen' as const, 'charger' as const, 'power_button' as const, 'usb_port' as const],
        enteredBios: false,
        usedShortcutCopy: false,
        usedShortcutPaste: false,
        usedShortcutUndo: false,
        openedRightClickMenu: false,
        minimizedWindow: false,
        maximizedWindow: false,
        createdFolder: false,
        renamedItem: false,
        compressedZip: false,
        restoredFromBin: false,
        openedNewTab: false,
        downloadedFile: false,
        installedStoreApp: false,
        launchedStoreApp: false,
        savedDocument: false,
        printedDocument: false,
        playedMedia: false,
        completedGameRound: false,
        ranMaintenanceScan: false,
        transferredToUsb: false,
        toggledWifi: false,
        shutDownCleanly: false,
      },
    };

    expect(evaluateMissionCompletion(snap, 1)).toBe(true);
    expect(evaluateMissionCompletion(snap, 2)).toBe(true);

    const tip = analyzeContextForOfflineTip(snap, 7, 'ar');
    expect(tip).toContain('مجلد الصور');
  });
});

import {
  classifyMediaExtension,
  copyOrMoveRealEntries,
  createRealFolder,
  deleteRealEntry,
  formatBytes,
  getDriveMountInfos,
  listRealDirectory,
  mountDriveWithFileList,
  realMediaRegistry,
  renameRealEntry,
  scanAllMountedDrivesMedia,
  unmountDrive,
} from '../src/core/RealStorageBridge';
import {
  getRealNetworkTelemetry,
  probeBrowserCapabilities,
} from '../src/core/RealHardwareBridge';

describe('RealStorageBridge', () => {
  it('formats multi-gigabyte sizes and classifies media extensions accurately', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024 * 1024 * 1024 * 2.5)).toBe('2.50 GB');
    expect(classifyMediaExtension('movie.mkv')).toBe('video');
    expect(classifyMediaExtension('track.flac')).toBe('audio');
    expect(classifyMediaExtension('photo.webp')).toBe('image');
    expect(classifyMediaExtension('setup.apk')).toBe('installer');
  });

  it('mounts C: and D: via file list and performs real cross-drive copy, rename, and delete', async () => {
    const fileA = new File(['hello video bytes'], 'lesson_4k.mp4', { type: 'video/mp4' });
    Object.defineProperty(fileA, 'webkitRelativePath', {
      value: 'PhoneMovies/lesson_4k.mp4',
    });
    mountDriveWithFileList('C', [fileA]);
    mountDriveWithFileList('D', [new File(['doc'], 'notes.txt', { type: 'text/plain' })], 'Data');

    const infos = getDriveMountInfos();
    expect(infos.C.folderName).toBe('PhoneMovies');
    expect(infos.D.mode).toBe('fallback_files');

    const listC = await listRealDirectory('C', []);
    expect(listC.entries.some((e) => e.name === 'lesson_4k.mp4' && e.mediaCategory === 'video')).toBe(
      true,
    );

    const created = await createRealFolder('D', [], 'CopiedVideos');
    expect(created.ok).toBe(true);

    const copied = await copyOrMoveRealEntries({
      mode: 'copy',
      items: [{ drive: 'C', pathSegments: ['lesson_4k.mp4'] }],
      destDrive: 'D',
      destPath: ['CopiedVideos'],
    });
    expect(copied.ok).toBe(true);
    expect(copied.transferred).toBe(1);

    const renamed = await renameRealEntry('D', ['CopiedVideos', 'lesson_4k.mp4'], 'intro.mp4');
    expect(renamed.ok).toBe(true);

    const listSub = await listRealDirectory('D', ['CopiedVideos']);
    expect(listSub.entries.some((e) => e.name === 'intro.mp4')).toBe(true);

    const deleted = await deleteRealEntry('D', ['CopiedVideos', 'intro.mp4']);
    expect(deleted.ok).toBe(true);

    await unmountDrive('C');
    await unmountDrive('D');
  });

  it('scans mounted C/D/E/F drives recursively and classifies videos, music, and photos into realMediaRegistry', async () => {
    const vid = new File(['v'], 'clip.mp4', { type: 'video/mp4' });
    Object.defineProperty(vid, 'webkitRelativePath', { value: 'PhoneMedia/Videos/clip.mp4' });
    const song = new File(['a'], 'nasheed.mp3', { type: 'audio/mpeg' });
    Object.defineProperty(song, 'webkitRelativePath', { value: 'PhoneMedia/Music/nasheed.mp3' });
    const photo = new File(['p'], 'pic.jfif', { type: '' });
    Object.defineProperty(photo, 'webkitRelativePath', { value: 'PhoneMedia/DCIM/pic.jfif' });

    mountDriveWithFileList('E', [vid, song]);
    mountDriveWithFileList('F', [photo], 'SDCard');

    const scan = await scanAllMountedDrivesMedia();
    expect(scan.mountedDrives).toEqual(['E', 'F']);
    expect(scan.items.some((i) => i.name === 'clip.mp4' && i.kind === 'video')).toBe(true);
    expect(scan.items.some((i) => i.name === 'nasheed.mp3' && i.kind === 'audio')).toBe(true);
    expect(scan.items.some((i) => i.name === 'pic.jfif' && i.kind === 'image')).toBe(true);
    expect(realMediaRegistry.getQueue().length).toBeGreaterThanOrEqual(3);

    await unmountDrive('E');
    await unmountDrive('F');
    await scanAllMountedDrivesMedia();
  });
});

describe('RealHardwareBridge', () => {
  it('returns honest capability probes and real network telemetry without fake OS claims', () => {
    const caps = probeBrowserCapabilities();
    const hotspot = caps.find((c) => c.id === 'hotspot');
    const apk = caps.find((c) => c.id === 'android_apps');
    const stream = caps.find((c) => c.id === 'storage_stream');
    expect(hotspot?.supported).toBe(false);
    expect(apk?.supported).toBe(false);
    expect(stream?.supported).toBe(true);

    const net = getRealNetworkTelemetry();
    expect(typeof net.online).toBe('boolean');
  });
});

describe('PartBFeatures', () => {
  it('supports nearby Wi-Fi switching with password validation', () => {
    const st = useSimulatorStore.getState();
    const resWrong = st.connectWifiNetwork('السعيدة', '123');
    expect(resWrong.ok).toBe(false);

    const resOpen = st.connectWifiNetwork('Free-Hotspot-Open');
    expect(resOpen.ok).toBe(true);
    expect(useSimulatorStore.getState().desktop.wifiNetworkName).toBe('Free-Hotspot-Open');
    expect(useSimulatorStore.getState().desktop.wifiConnected).toBe(true);

    const resPass = st.connectWifiNetwork('السعيدة', 'saeedah2025');
    expect(resPass.ok).toBe(true);
    expect(useSimulatorStore.getState().desktop.wifiNetworkName).toBe('السعيدة');
  });

  it('keeps Edge and Chrome tabs independent when navigating', () => {
    const st = useSimulatorStore.getState();
    const chromeTabId = st.desktop.activeChromeTabId;
    expect(chromeTabId).toBeTruthy();
    st.browserNavigate(chromeTabId!, 'عبدالله غارب الشمري', 'chrome');
    const updated = useSimulatorStore.getState();
    const chromeTab = (updated.desktop.chromeTabs || []).find((t) => t.id === chromeTabId);
    expect(chromeTab?.url).toContain('google.com/search?q=');
    expect(decodeURIComponent(chromeTab?.url || '')).toContain('عبدالله غارب الشمري');
  });

  it('saves trainee profile name, age, and notes', () => {
    const st = useSimulatorStore.getState();
    st.setLearnerProfile({
      learnerName: 'أحمد الشمري',
      learnerAge: '16',
      learnerNotes: 'تدريب عملي على الشبكات والمستندات',
    });
    const p = useSimulatorStore.getState().progress;
    expect(p.learnerName).toBe('أحمد الشمري');
    expect(p.learnerAge).toBe('16');
    expect(p.learnerNotes).toContain('الشبكات');
  });

  it('safely detects non-native environment and resets pointer drag without throwing', () => {
    expect(isNativeCapacitorAndroid()).toBe(false);
    expect(() => cancelVirtualPointerDrag()).not.toThrow();
  });
});

describe('WallpaperPermissionsAndShortcuts', () => {
  it('defaults to ancient_ruins wallpaper and resolves valid CSS backgroundImage', () => {
    const st = useSimulatorStore.getState();
    expect(st.desktop.wallpaperId).toBe('ancient_ruins');
    const style = getWallpaperStyle('ancient_ruins');
    expect(style.backgroundImage).toBeTruthy();
    expect(style.backgroundImage).toContain('url(');
  });

  it('toggles individual app permissions and grants all permissions cleanly', () => {
    const st = useSimulatorStore.getState();
    st.setAppPermission('location', false);
    expect(useSimulatorStore.getState().desktop.appPermissions?.location).toBe(false);

    st.grantAllAppPermissions();
    const perms = useSimulatorStore.getState().desktop.appPermissions;
    expect(perms?.location).toBe(true);
    expect(perms?.storage).toBe(true);
    expect(perms?.camera).toBe(true);
    expect(perms?.bluetooth).toBe(true);
  });

  it('updates screen resolution and display scaling preferences', () => {
    const st = useSimulatorStore.getState();
    st.setScreenResolution('1600x900');
    st.setDisplayScale(115);
    const updated = useSimulatorStore.getState().desktop;
    expect(updated.screenResolution).toBe('1600x900');
    expect(updated.displayScale).toBe(115);
  });

  it('triggers Run (Win+R) and Save (Ctrl+S) shortcut actions accurately on desktop', () => {
    useSimulatorStore.setState((prev) => ({
      boot: { ...prev.boot, powerPhase: 'desktop' },
      desktop: { ...prev.desktop, runDialogOpen: false },
    }));
    const st = useSimulatorStore.getState();
    st.triggerShortcutAction('run');
    expect(useSimulatorStore.getState().desktop.runDialogOpen).toBe(true);

    st.triggerShortcutAction('save');
    expect(useSimulatorStore.getState().flags.savedDocument).toBe(true);
  });
});

describe('CapacitorNativeScreenRecorder', () => {
  it('safely reports unavailable on web and handles start/stop gracefully', async () => {
    expect(isNativeAndroidScreenRecorderAvailable()).toBe(false);
    await expect(startAndroidNativeScreenRecording(true)).rejects.toThrow(
      'NATIVE_ANDROID_RECORDER_UNAVAILABLE',
    );
    const stopRes = await stopAndroidNativeScreenRecording();
    expect(stopRes.stopped).toBe(true);
  });
});

describe('GitHubBuildHelpers', () => {
  it('parses repo slugs, owner/repo strings, and GitHub HTTPS URLs safely', () => {
    expect(parseGitHubRepoInput('pc-master-apk')).toEqual({ repo: 'pc-master-apk' });
    expect(parseGitHubRepoInput('mhdy/pc-master-apk')).toEqual({
      owner: 'mhdy',
      repo: 'pc-master-apk',
    });
    expect(parseGitHubRepoInput('https://github.com/mhdy/pc-master-apk.git')).toEqual({
      owner: 'mhdy',
      repo: 'pc-master-apk',
    });
    expect(parseGitHubRepoInput('../evil-path')).toBeNull();
    expect(parseGitHubRepoInput('https://evil.example.com/user/repo')).toBeNull();
    expect(parseGitHubRepoInput('owner/repo/extra')).toBeNull();
  });

  it('validates trusted GitHub URLs, bearer tokens, and secret redaction', () => {
    expect(
      isTrustedGitHubUrl(
        'https://github.com/mhdy/pc-master-apk/releases/download/v1.0.1/pc-master-ready.apk',
      ),
    ).toBe(true);
    expect(isTrustedGitHubUrl('http://github.com/mhdy/pc-master-apk')).toBe(false);
    expect(isTrustedGitHubUrl('javascript:alert(1)')).toBe(false);
    expect(isTrustedGitHubUrl('https://attacker.test/pc-master-ready.apk')).toBe(false);

    expect(extractBearerToken('Bearer ghp_abc123XYZ')).toBe('ghp_abc123XYZ');
    expect(extractBearerToken('Basic abc')).toBeNull();
    expect(extractBearerToken(undefined)).toBeNull();

    expect(redactSecret('push failed for ghp_secret123', 'ghp_secret123')).toBe(
      'push failed for [REDACTED]',
    );
  });
});



