import { create } from 'zustand';
import {
  AppId,
  AppPermissionKey,
  BootState,
  BrowserTab,
  ChatMessage,
  DesktopState,
  HardwarePartId,
  HardwareState,
  InstalledAppRecord,
  Language,
  LearnerProgress,
  MainSection,
  SimulationFlags,
  VFSNode,
  VFSNodeType,
  WifiNetworkItem,
  WindowInstance,
  WorkspaceView,
} from '../types/simulation';
import {
  canPowerOn,
  INITIAL_BOOT_STATE,
  INITIAL_HARDWARE_STATE,
  stepBatteryLevel,
  validateTrainingPin,
} from '../core/DeviceEngine';
import { AudioEngine } from '../core/AudioEngine';
import {
  getLastVirtualFocusedInput,
  prepareScreenInputFocus,
  setLastVirtualFocusedInput,
} from '../core/VirtualPointerEngine';
import {
  compressNodesToZip,
  copyNodesToFolder,
  createInitialVFS,
  createNode,
  deleteNodesToRecycleBin,
  emptyRecycleBin,
  extractZipNode,
  moveNodesToFolder,
  renameNode,
  restoreNodesFromRecycleBin,
  ROOT_IDS,
} from '../core/FileSystemEngine';
import {
  analyzeContextForOfflineTip,
  answerOfflineQuestion,
  CURRICULUM_LEVELS,
  evaluateMissionCompletion,
  HARDWARE_PART_EXPLANATIONS,
} from '../core/LearningEngine';
import { STORE_APP_CATALOG } from '../core/AppCatalog';
import {
  clearWorkspaceSnapshot,
  loadWorkspaceSnapshot,
  saveWorkspaceSnapshot,
} from '../database/db';
import {
  loadPersistentVaultIntoRegistry,
  scanAllMountedDrivesMedia,
} from '../core/RealStorageBridge';

const INITIAL_FLAGS: SimulationFlags = {
  inspectedParts: [],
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
};

const INITIAL_PROGRESS: LearnerProgress = {
  learnerName: 'متعلم PC MASTER',
  learnerAge: '',
  learnerNotes: '',
  unlockedLevel: 1,
  completedLevels: [],
  levelScores: {},
  earnedBadges: [],
  finalExamScore: null,
  certificateEarnedAt: null,
  sandboxUnlockedAll: false,
  errorLog: [],
};

const createInitialTab = (brand: 'edge' | 'chrome' = 'edge'): BrowserTab => ({
  id: brand === 'chrome' ? 'chrome_tab_home' : 'tab_home',
  url: brand === 'chrome' ? 'https://www.google.com' : 'https://search.pcmaster',
  title: brand === 'chrome' ? 'Google Chrome' : 'PC MASTER Search',
  history: [brand === 'chrome' ? 'https://www.google.com' : 'https://search.pcmaster'],
  historyIndex: 0,
});

const INITIAL_WIFI_NETWORKS: WifiNetworkItem[] = [
  {
    ssid: 'PC-MASTER-Lab',
    signal: 96,
    secured: true,
    savedPassword: 'pcmaster',
    providerAr: 'معمل التدريب الافتراضي',
    providerEn: 'Training Lab Wi-Fi',
  },
  {
    ssid: 'السعيدة',
    signal: 88,
    secured: true,
    providerAr: 'شبكة السعيدة المحلية',
    providerEn: 'Al-Saeeda Wi-Fi',
  },
  {
    ssid: 'يمن فورجي',
    signal: 82,
    secured: true,
    providerAr: 'شبكة يمن فورجي 4G',
    providerEn: 'Yemen 4G Wireless',
  },
  {
    ssid: 'Free-Hotspot-Open',
    signal: 66,
    secured: false,
    providerAr: 'شبكة عامة مفتوحة',
    providerEn: 'Open Public Hotspot',
  },
];

const INITIAL_APP_PERMISSIONS: Record<AppPermissionKey, boolean> = {
  storage: true,
  photos: true,
  audio: true,
  video: true,
  location: true,
  wifi: true,
  contacts: true,
  camera: true,
  bluetooth: true,
  microphone: true,
};

const INITIAL_DESKTOP_STATE: DesktopState = {
  wallpaperId: 'ancient_ruins',
  wifiConnected: true,
  wifiNetworkName: 'PC-MASTER-Lab',
  wifiNetworks: INITIAL_WIFI_NETWORKS,
  startMenuOpen: false,
  activeWindowId: null,
  windows: [],
  nextZIndex: 10,
  explorerCurrentFolderId: ROOT_IDS.DOCUMENTS,
  clipboard: null,
  browserTabs: [createInitialTab('edge')],
  activeBrowserTabId: 'tab_home',
  chromeTabs: [createInitialTab('chrome')],
  activeChromeTabId: 'chrome_tab_home',
  browserHistory: [],
  bookmarks: [
    { title: 'Search', url: 'https://search.pcmaster' },
    { title: 'Hardware Guide', url: 'https://learn.pcmaster/hardware' },
    { title: 'Downloads', url: 'https://downloads.pcmaster' },
    { title: 'Safety', url: 'https://safety.pcmaster' },
  ],
  lastMaintenanceScanAt: null,
  lastCleanTempAt: null,
  pinnedTaskbarApps: ['explorer', 'browser', 'chrome', 'writer', 'store', 'settings'],
  pinnedStartApps: [
    'explorer',
    'pcmirror',
    'browser',
    'chrome',
    'writer',
    'store',
    'media',
    'games',
    'settings',
    'terminal',
    'taskmgr',
  ],
  desktopIconSize: 'medium',
  desktopRefreshTick: 0,
  nightLightEnabled: false,
  taskViewOpen: false,
  runDialogOpen: false,
  desktopSortOrder: 'default',
  screenResolution: '1920x1080',
  displayScale: 100,
  appPermissions: { ...INITIAL_APP_PERMISSIONS },
};

export interface SimulatorStoreState {
  hydrated: boolean;
  language: Language;
  mainSection: MainSection;
  workspaceView: WorkspaceView;
  activeLevelId: number;
  explainMode: boolean;
  hardware: HardwareState;
  boot: BootState;
  desktop: DesktopState;
  vfs: Record<string, VFSNode>;
  installedApps: Record<string, InstalledAppRecord>;
  progress: LearnerProgress;
  flags: SimulationFlags;
  aiMessages: ChatMessage[];
  aiLoading: boolean;
  contextualBanner: string | null;
  toastMessage: { text: string; tone: 'info' | 'success' | 'warn' | 'error' } | null;
  virtualCursor: { x: number; y: number; active: boolean };
  activeVirtualModifiers: { ctrl: boolean; shift: boolean; alt: boolean };
  propertiesNodeId: string | null;

  // Lifecycle & Navigation
  hydrateFromStorage: () => Promise<void>;
  persistNow: () => void;
  setLanguage: (lang: Language) => void;
  setMainSection: (section: MainSection) => void;
  setWorkspaceView: (view: WorkspaceView) => void;
  setActiveLevelId: (levelId: number) => void;
  setLearnerName: (name: string) => void;
  setLearnerProfile: (profile: {
    learnerName?: string;
    learnerAge?: string;
    learnerNotes?: string;
  }) => void;
  toggleExplainMode: () => void;
  clearToast: () => void;
  showToast: (text: string, tone?: 'info' | 'success' | 'warn' | 'error') => void;
  resetAllSimulation: () => Promise<void>;

  // Hardware & Boot
  toggleCharger: (force?: boolean) => void;
  toggleUsb: (force?: boolean) => void;
  toggleExternalMouse: (force?: boolean) => void;
  inspectHardwarePart: (part: HardwarePartId) => void;
  pressPowerButton: () => void;
  tickBootAndBattery: () => void;
  enterBiosSetup: () => void;
  exitBiosSetup: () => void;
  setPinAttempt: (pin: string) => void;
  appendPinDigit: (digit: string) => void;
  backspacePin: () => void;
  submitPin: () => void;
  restartDevice: () => void;
  shutDownDevice: () => void;
  lockDevice: () => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleKeyboardLang: () => void;
  toggleWifi: () => void;
  connectWifiNetwork: (
    ssid: string,
    password?: string,
  ) => { ok: boolean; error?: string };
  setWallpaper: (id: string) => void;
  setScreenBrightness: (val: number) => void;

  // Desktop & Windows
  toggleStartMenu: (force?: boolean) => void;
  openApp: (appId: AppId, payload?: WindowInstance['payload']) => void;
  focusWindow: (winId: string) => void;
  closeWindow: (winId: string) => void;
  minimizeWindow: (winId: string) => void;
  minimizeAllWindows: () => void;
  toggleMaximizeWindow: (winId: string) => void;
  setWindowMaximized: (winId: string, maximized: boolean) => void;
  moveWindow: (winId: string, x: number, y: number) => void;
  markRightClickOpened: () => void;
  refreshDesktop: () => void;
  setDesktopIconSize: (size: 'small' | 'medium' | 'large') => void;
  togglePinTaskbarApp: (appId: AppId) => void;
  togglePinStartApp: (appId: AppId) => void;
  openPropertiesModal: (nodeId: string | null) => void;
  toggleNightLight: () => void;
  toggleTaskView: (force?: boolean) => void;
  toggleRunDialog: (force?: boolean) => void;
  setDesktopSortOrder: (order: 'default' | 'name' | 'type') => void;
  setScreenResolution: (res: '1920x1080' | '1600x900' | '1366x768') => void;
  setDisplayScale: (scale: 90 | 100 | 115) => void;
  setAppPermission: (key: AppPermissionKey, enabled: boolean) => void;
  grantAllAppPermissions: () => void;

  // Input / Virtual Keyboard / Touchpad
  moveVirtualCursor: (dx: number, dy: number) => void;
  setVirtualCursorPos: (x: number, y: number, active?: boolean) => void;
  toggleModifier: (mod: 'ctrl' | 'shift' | 'alt') => void;
  triggerVirtualKey: (key: string) => void;
  triggerShortcutAction: (
    action:
      | 'copy'
      | 'cut'
      | 'paste'
      | 'selectAll'
      | 'save'
      | 'undo'
      | 'refresh'
      | 'run'
      | 'delete'
      | 'permDelete',
  ) => void;
  recordShortcut: (shortcut: 'copy' | 'paste' | 'undo') => void;

  // File System Operations
  setExplorerFolder: (folderId: string) => void;
  createVfsFolder: (parentId: string, name: string) => VFSNode;
  createVfsFile: (
    parentId: string,
    name: string,
    type: VFSNodeType,
    content?: string,
    extra?: Partial<VFSNode>,
  ) => VFSNode;
  createVfsShortcut: (nodeId: string, targetFolderId?: string) => void;
  runDefenderScanOnNode: (nodeId: string) => void;
  updateVfsFile: (nodeId: string, updates: Partial<VFSNode>) => void;
  renameVfsNode: (nodeId: string, newName: string) => void;
  setClipboard: (mode: 'copy' | 'cut', nodeIds: string[]) => void;
  pasteClipboard: (targetFolderId: string) => void;
  moveVfsNodes: (nodeIds: string[], targetFolderId: string) => void;
  deleteVfsNodes: (nodeIds: string[]) => void;
  restoreVfsNodes: (nodeIds: string[]) => void;
  emptyBin: () => void;
  compressVfsNodes: (nodeIds: string[], targetFolderId: string) => void;
  extractVfsZip: (zipNodeId: string) => void;

  // Browser (Edge & Chrome)
  browserNavigate: (
    tabId: string,
    urlOrQuery: string,
    engine?: 'edge' | 'chrome',
  ) => void;
  browserNewTab: (url?: string, engine?: 'edge' | 'chrome') => void;
  browserCloseTab: (tabId: string, engine?: 'edge' | 'chrome') => void;
  browserSelectTab: (tabId: string, engine?: 'edge' | 'chrome') => void;
  browserBack: (tabId: string, engine?: 'edge' | 'chrome') => void;
  browserForward: (tabId: string, engine?: 'edge' | 'chrome') => void;
  browserClearHistory: () => void;
  browserDownloadFile: (
    fileName: string,
    type: VFSNodeType,
    content: string,
  ) => void;

  // App Store
  installStoreApp: (appId: AppId) => void;
  updateStoreApp: (appId: AppId) => void;
  uninstallStoreApp: (appId: AppId) => void;

  // Maintenance & Activities
  runMaintenanceScan: () => void;
  cleanTempFiles: () => void;
  markMediaPlayed: () => void;
  markGameCompleted: () => void;
  markDocumentPrinted: () => void;

  // Learning & AI
  checkAndAdvanceLevel: () => void;
  completeLevelWithScore: (levelId: number, quizScorePercent: number) => void;
  completeFinalExam: (scorePercent: number) => void;
  toggleSandboxUnlockAll: () => void;
  askAiTutor: (question: string) => Promise<void>;
  pushExplainMessage: (title: string, desc: string) => void;
}

const APP_META: Record<AppId, { ar: string; en: string; w: number; h: number }> = {
  explorer: { ar: 'مستكشف الملفات', en: 'File Explorer', w: 720, h: 440 },
  browser: { ar: 'Microsoft Edge', en: 'Microsoft Edge', w: 740, h: 450 },
  chrome: { ar: 'Google Chrome', en: 'Google Chrome', w: 740, h: 450 },
  writer: { ar: 'برنامج الكتابة', en: 'Document Writer', w: 700, h: 450 },
  store: { ar: 'Microsoft Store', en: 'Microsoft Store', w: 700, h: 440 },
  media: { ar: 'مشغل الوسائط', en: 'Media Player', w: 640, h: 420 },
  camera: { ar: 'كاميرا الجهاز', en: 'Device Camera', w: 660, h: 440 },
  launcher: { ar: 'مركز الاختصارات والتطبيقات', en: 'Shortcuts & Web Apps', w: 680, h: 440 },
  games: { ar: 'الألعاب التعليمية', en: 'Educational Games', w: 660, h: 440 },
  settings: { ar: 'الإعدادات', en: 'Settings', w: 680, h: 440 },
  recycle: { ar: 'سلة المحذوفات', en: 'Recycle Bin', w: 640, h: 410 },
  calculator: { ar: 'الحاسبة الذكية', en: 'Calculator Pro', w: 360, h: 430 },
  photostudio: { ar: 'الصور', en: 'Photos', w: 640, h: 430 },
  codepad: { ar: 'مفكرة الأكواد', en: 'Code Pad', w: 560, h: 400 },
  securityshield: { ar: 'Windows Defender', en: 'Windows Security', w: 580, h: 410 },
  terminal: { ar: 'موجه الأوامر', en: 'Command Prompt', w: 620, h: 390 },
  taskmgr: { ar: 'مدير المهام', en: 'Task Manager', w: 620, h: 410 },
  sysinfo: { ar: 'النظام وإدارة الأجهزة', en: 'System & Device Manager', w: 640, h: 420 },
  pcmirror: { ar: 'الكمبيوتر الحقيقي', en: 'Real PC Control', w: 760, h: 470 },
};

function getDefaultWorkspaceView(): WorkspaceView {
  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
    return 'workstation';
  }
  return 'hardware3d';
}

let bootTimerRef: number | null = null;
let batteryTimerRef: number | null = null;
let persistTimeoutRef: number | null = null;
let winChordArmedUntil = 0;

function schedulePersist(get: () => SimulatorStoreState) {
  if (typeof window === 'undefined') return;
  if (persistTimeoutRef !== null) window.clearTimeout(persistTimeoutRef);
  persistTimeoutRef = window.setTimeout(() => {
    const s = get();
    saveWorkspaceSnapshot({
      language: s.language,
      hardware: s.hardware,
      vfs: s.vfs,
      installedApps: s.installedApps,
      progress: s.progress,
      flags: s.flags,
      wallpaperId: s.desktop.wallpaperId,
      bookmarks: s.desktop.bookmarks,
      browserHistory: s.desktop.browserHistory,
      screenResolution: s.desktop.screenResolution,
      displayScale: s.desktop.displayScale,
      appPermissions: s.desktop.appPermissions,
    });
  }, 300);
}

export const useSimulatorStore = create<SimulatorStoreState>((set, get) => {
  const evaluateAndRefreshBanner = () => {
    const s = get();
    const levelId = s.activeLevelId;
    const isCompleted = evaluateMissionCompletion(
      {
        hw: s.hardware,
        boot: s.boot,
        desktop: s.desktop,
        vfs: s.vfs,
        installedApps: s.installedApps,
        flags: s.flags,
      },
      levelId,
    );

    if (isCompleted && !s.progress.completedLevels.includes(levelId)) {
      const level = CURRICULUM_LEVELS.find((l) => l.id === levelId);
      AudioEngine.playSuccess();
      set((state) => {
        const nextCompleted = Array.from(
          new Set([...state.progress.completedLevels, levelId]),
        );
        const nextUnlocked = Math.min(
          10,
          Math.max(state.progress.unlockedLevel, levelId + 1),
        );
        const badgeName = level
          ? state.language === 'ar'
            ? level.badgeNameAr
            : level.badgeNameEn
          : `Level ${levelId}`;
        const nextBadges = Array.from(
          new Set([...state.progress.earnedBadges, badgeName]),
        );
        const prevScore = state.progress.levelScores[levelId] ?? 100;
        return {
          progress: {
            ...state.progress,
            completedLevels: nextCompleted,
            unlockedLevel: nextUnlocked,
            earnedBadges: nextBadges,
            levelScores: { ...state.progress.levelScores, [levelId]: prevScore },
          },
          toastMessage: {
            text:
              state.language === 'ar'
                ? `أحسنت! أتممت مهمة المستوى ${levelId}: ${level?.titleAr}`
                : `Great job! Completed Level ${levelId}: ${level?.titleEn}`,
            tone: 'success',
          },
        };
      });
    }

    const tip = analyzeContextForOfflineTip(
      {
        hw: s.hardware,
        boot: s.boot,
        desktop: s.desktop,
        vfs: s.vfs,
        installedApps: s.installedApps,
        flags: s.flags,
      },
      levelId,
      s.language,
    );
    if (tip !== s.contextualBanner) {
      set({ contextualBanner: tip });
    }
    schedulePersist(get);
  };

  const startDeviceTimers = () => {
    if (typeof window === 'undefined') return;
    if (bootTimerRef === null) {
      bootTimerRef = window.setInterval(() => {
        get().tickBootAndBattery();
      }, 250);
    }
    if (batteryTimerRef === null) {
      batteryTimerRef = window.setInterval(() => {
        const s = get();
        const nextBattery = stepBatteryLevel(s.hardware, s.boot.powerPhase);
        if (nextBattery !== s.hardware.batteryLevel) {
          set((st) => ({
            hardware: { ...st.hardware, batteryLevel: nextBattery },
          }));
          if (nextBattery <= 0 && !s.hardware.chargerConnected && s.boot.powerPhase !== 'off') {
            AudioEngine.playPowerOff();
            set({
              boot: { ...INITIAL_BOOT_STATE, powerPhase: 'off' },
              toastMessage: {
                text:
                  s.language === 'ar'
                    ? 'نفدت البطارية! وصّل الشاحن لإعادة تشغيل الجهاز.'
                    : 'Battery depleted! Connect the charger to power on again.',
                tone: 'warn',
              },
            });
          }
        }
      }, 3000);
    }
  };

  startDeviceTimers();

  return {
    hydrated: false,
    language: 'ar',
    mainSection: 'home',
    workspaceView: getDefaultWorkspaceView(),
    activeLevelId: 1,
    explainMode: false,
    hardware: { ...INITIAL_HARDWARE_STATE },
    boot: { ...INITIAL_BOOT_STATE },
    desktop: { ...INITIAL_DESKTOP_STATE },
    vfs: createInitialVFS(),
    installedApps: {},
    progress: { ...INITIAL_PROGRESS },
    flags: { ...INITIAL_FLAGS },
    aiMessages: [
      {
        id: 'welcome_ai',
        role: 'assistant',
        text: 'مرحباً بك في PC MASTER! أنا مساعدك التعليمي الذكي. اضغط على أي جزء في اللابتوب أو اسألني في أي وقت.',
        source: 'offline',
        timestamp: Date.now(),
      },
    ],
    aiLoading: false,
    contextualBanner: null,
    toastMessage: null,
    virtualCursor: { x: 50, y: 45, active: true },
    activeVirtualModifiers: { ctrl: false, shift: false, alt: false },
    propertiesNodeId: null,

    hydrateFromStorage: async () => {
      const saved = await loadWorkspaceSnapshot();
      if (saved) {
        AudioEngine.setAudioSettings(
          saved.hardware.volume / 100,
          saved.hardware.isMuted,
        );
        document.documentElement.dir = saved.language === 'ar' ? 'rtl' : 'ltr';
        document.documentElement.lang = saved.language;
        set((state) => ({
          hydrated: true,
          language: saved.language,
          hardware: { ...INITIAL_HARDWARE_STATE, ...saved.hardware },
          vfs: saved.vfs && Object.keys(saved.vfs).length > 0 ? saved.vfs : state.vfs,
          installedApps: saved.installedApps || {},
          progress: { ...INITIAL_PROGRESS, ...(saved.progress || {}) },
          flags: saved.flags || state.flags,
          activeLevelId: Math.min(10, saved.progress?.unlockedLevel || 1),
          desktop: {
            ...state.desktop,
            wallpaperId: saved.wallpaperId || 'ancient_ruins',
            bookmarks: saved.bookmarks || state.desktop.bookmarks,
            browserHistory: saved.browserHistory || [],
            screenResolution: saved.screenResolution || '1920x1080',
            displayScale: saved.displayScale || 100,
            appPermissions: {
              ...INITIAL_APP_PERMISSIONS,
              ...(saved.appPermissions || {}),
            },
          },
        }));
      } else {
        set({ hydrated: true });
      }
      void loadPersistentVaultIntoRegistry().then(() =>
        scanAllMountedDrivesMedia(),
      );
    },

    persistNow: () => schedulePersist(get),

    setLanguage: (lang) => {
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      document.documentElement.lang = lang;
      set((state) => ({
        language: lang,
        aiMessages:
          state.aiMessages.length === 1 && state.aiMessages[0].id === 'welcome_ai'
            ? [
                {
                  ...state.aiMessages[0],
                  text:
                    lang === 'ar'
                      ? 'مرحباً بك في PC MASTER! أنا مساعدك التعليمي الذكي. اضغط على أي جزء في اللابتوب أو اسألني في أي وقت.'
                      : 'Welcome to PC MASTER! I am your interactive AI tutor. Click any hardware part or ask me a question anytime.',
                },
              ]
            : state.aiMessages,
      }));
      schedulePersist(get);
    },

    setMainSection: (section) => set({ mainSection: section }),

    setWorkspaceView: (view) => set({ workspaceView: view }),

    setActiveLevelId: (levelId) => {
      set({ activeLevelId: levelId, contextualBanner: null });
      evaluateAndRefreshBanner();
    },

    setLearnerName: (name) => {
      set((s) => ({
        progress: { ...s.progress, learnerName: name.trim() || s.progress.learnerName },
      }));
      schedulePersist(get);
    },

    setLearnerProfile: (profile) => {
      set((s) => ({
        progress: {
          ...s.progress,
          learnerName:
            profile.learnerName !== undefined
              ? profile.learnerName.trim() || s.progress.learnerName
              : s.progress.learnerName,
          learnerAge:
            profile.learnerAge !== undefined
              ? profile.learnerAge.trim()
              : s.progress.learnerAge,
          learnerNotes:
            profile.learnerNotes !== undefined
              ? profile.learnerNotes.trim()
              : s.progress.learnerNotes,
        },
      }));
      schedulePersist(get);
    },

    toggleExplainMode: () => {
      const next = !get().explainMode;
      set({
        explainMode: next,
        toastMessage: {
          text:
            get().language === 'ar'
              ? next
                ? 'وضع الشرح مفعل: انقر على أي جزء أو زر ليشرحه لك PC MASTER AI.'
                : 'تم إيقاف وضع الشرح.'
              : next
              ? 'Explain Mode active: click any hardware part or button for an explanation.'
              : 'Explain Mode turned off.',
          tone: 'info',
        },
      });
    },

    clearToast: () => set({ toastMessage: null }),

    showToast: (text, tone = 'info') => set({ toastMessage: { text, tone } }),

    resetAllSimulation: async () => {
      AudioEngine.stopAmbientTrack();
      await clearWorkspaceSnapshot();
      set({
        hardware: { ...INITIAL_HARDWARE_STATE },
        boot: { ...INITIAL_BOOT_STATE },
        desktop: {
          ...INITIAL_DESKTOP_STATE,
          browserTabs: [createInitialTab()],
          chromeTabs: [createInitialTab('chrome')],
        },
        vfs: createInitialVFS(),
        installedApps: {},
        progress: { ...INITIAL_PROGRESS },
        flags: { ...INITIAL_FLAGS },
        activeLevelId: 1,
        workspaceView: getDefaultWorkspaceView(),
        contextualBanner: null,
        toastMessage: {
          text:
            get().language === 'ar'
              ? 'تمت إعادة ضبط المحاكي والتقدم بالكامل.'
              : 'Simulator and learner progress reset.',
          tone: 'info',
        },
      });
    },

    toggleCharger: (force) => {
      const s = get();
      const next = typeof force === 'boolean' ? force : !s.hardware.chargerConnected;
      if (next) AudioEngine.playChargerPlug();
      else AudioEngine.playMouseClick();
      set((state) => ({
        hardware: { ...state.hardware, chargerConnected: next },
        flags: {
          ...state.flags,
          inspectedParts: next
            ? Array.from(new Set([...state.flags.inspectedParts, 'charger', 'charging_port']))
            : state.flags.inspectedParts,
        },
        toastMessage: {
          text:
            state.language === 'ar'
              ? next
                ? 'تم توصيل الشاحن بمنفذ الشحن — جارٍ شحن البطارية.'
                : 'تم فصل الشاحن عن الجهاز.'
              : next
              ? 'Charger connected — battery is now charging.'
              : 'Charger disconnected.',
          tone: next ? 'success' : 'info',
        },
      }));
      evaluateAndRefreshBanner();
    },

    toggleUsb: (force) => {
      const s = get();
      const next = typeof force === 'boolean' ? force : !s.hardware.usbConnected;
      if (next) AudioEngine.playUsbPlug();
      else AudioEngine.playUsbUnplug();
      set((state) => ({
        hardware: { ...state.hardware, usbConnected: next },
        flags: {
          ...state.flags,
          inspectedParts: next
            ? Array.from(new Set([...state.flags.inspectedParts, 'usb_drive', 'usb_port']))
            : state.flags.inspectedParts,
        },
        toastMessage: {
          text:
            state.language === 'ar'
              ? next
                ? 'تم توصيل ذاكرة USB (E:) بنجاح.'
                : 'تمت إزالة ذاكرة USB بأمان.'
              : next
              ? 'USB Drive (E:) mounted safely.'
              : 'USB Drive safely removed.',
          tone: next ? 'success' : 'info',
        },
      }));
      evaluateAndRefreshBanner();
    },

    toggleExternalMouse: (force) => {
      const s = get();
      const next =
        typeof force === 'boolean' ? force : !s.hardware.externalMouseConnected;
      if (next) AudioEngine.playUsbPlug();
      else AudioEngine.playUsbUnplug();
      set((state) => ({
        hardware: { ...state.hardware, externalMouseConnected: next },
        flags: {
          ...state.flags,
          inspectedParts: next
            ? Array.from(new Set([...state.flags.inspectedParts, 'external_mouse']))
            : state.flags.inspectedParts,
        },
        toastMessage: {
          text:
            state.language === 'ar'
              ? next
                ? 'تم توصيل الفأرة الخارجية اللاسلكية.'
                : 'تم فصل الفأرة الخارجية (تعمل لوحة اللمس الآن).'
              : next
              ? 'External mouse connected.'
              : 'External mouse disconnected (using Touchpad).',
          tone: 'info',
        },
      }));
      evaluateAndRefreshBanner();
    },

    inspectHardwarePart: (part) => {
      const s = get();
      const info = HARDWARE_PART_EXPLANATIONS[part];
      AudioEngine.playMouseClick();
      set((state) => ({
        flags: {
          ...state.flags,
          inspectedParts: Array.from(new Set([...state.flags.inspectedParts, part])),
        },
        toastMessage: {
          text:
            state.language === 'ar'
              ? `${info.nameAr}: ${info.descAr}`
              : `${info.nameEn}: ${info.descEn}`,
          tone: 'info',
        },
      }));
      if (s.explainMode) {
        get().pushExplainMessage(
          s.language === 'ar' ? info.nameAr : info.nameEn,
          s.language === 'ar' ? info.descAr : info.descEn,
        );
      }
      evaluateAndRefreshBanner();
    },

    pressPowerButton: () => {
      const s = get();
      if (s.boot.powerPhase === 'off') {
        if (!canPowerOn(s.hardware)) {
          AudioEngine.playError();
          set((state) => ({
            progress: {
              ...state.progress,
              errorLog: [
                ...state.progress.errorLog.slice(-19),
                {
                  id: `err_${Date.now()}`,
                  messageAr: 'محاولة تشغيل الجهاز والبطارية 0% دون شاحن.',
                  messageEn: 'Attempted power on with 0% battery and no charger.',
                  timestamp: Date.now(),
                  levelId: state.activeLevelId,
                },
              ],
            },
            toastMessage: {
              text:
                s.language === 'ar'
                  ? 'البطارية فارغة (0%)! وصّل الشاحن بمنفذ الشحن أولاً ثم اضغط زر التشغيل.'
                  : 'Battery is empty (0%)! Connect the charger first, then press Power.',
              tone: 'error',
            },
          }));
          evaluateAndRefreshBanner();
          return;
        }
        AudioEngine.playPowerOn();
        set((state) => ({
          boot: {
            powerPhase: 'bios',
            bootProgress: 0,
            biosSetupOpen: false,
            pinAttempt: '',
            pinError: null,
          },
          flags: {
            ...state.flags,
            inspectedParts: Array.from(
              new Set([...state.flags.inspectedParts, 'power_button']),
            ),
          },
        }));
      } else if (s.boot.powerPhase === 'desktop' || s.boot.powerPhase === 'lock') {
        get().shutDownDevice();
      } else if (s.boot.powerPhase === 'bios' || s.boot.powerPhase === 'booting') {
        set({
          toastMessage: {
            text:
              s.language === 'ar'
                ? 'جارٍ تشغيل وإقلاع نظام Windows 10 Pro...'
                : 'Windows 10 Pro is booting up...',
            tone: 'info',
          },
        });
      }
    },

    tickBootAndBattery: () => {
      const s = get();
      if (s.boot.powerPhase === 'bios') {
        if (s.boot.biosSetupOpen) return;
        const nextProg = s.boot.bootProgress + 16;
        if (nextProg >= 100) {
          set((state) => ({
            boot: { ...state.boot, powerPhase: 'booting', bootProgress: 0 },
          }));
        } else {
          set((state) => ({
            boot: { ...state.boot, bootProgress: nextProg },
          }));
        }
      } else if (s.boot.powerPhase === 'booting') {
        const nextProg = s.boot.bootProgress + 14;
        if (nextProg >= 100) {
          AudioEngine.playStartupMusic();
          set((state) => ({
            boot: { ...state.boot, powerPhase: 'lock', bootProgress: 100 },
          }));
        } else {
          set((state) => ({
            boot: { ...state.boot, bootProgress: nextProg },
          }));
        }
      } else if (s.boot.powerPhase === 'shutting_down') {
        const nextProg = s.boot.bootProgress + 25;
        if (nextProg >= 100) {
          AudioEngine.stopAmbientTrack();
          set((state) => ({
            boot: { ...INITIAL_BOOT_STATE, powerPhase: 'off' },
            desktop: { ...state.desktop, startMenuOpen: false },
          }));
        } else {
          set((state) => ({
            boot: { ...state.boot, bootProgress: nextProg },
          }));
        }
      }
    },

    enterBiosSetup: () => {
      AudioEngine.playMouseClick();
      set((state) => ({
        boot: { ...state.boot, biosSetupOpen: true },
        flags: { ...state.flags, enteredBios: true },
      }));
    },

    exitBiosSetup: () => {
      AudioEngine.playMouseClick();
      set((state) => ({
        boot: { ...state.boot, biosSetupOpen: false, powerPhase: 'booting', bootProgress: 0 },
      }));
    },

    setPinAttempt: (pin) => {
      const clean = pin.replace(/\D/g, '').slice(0, 6);
      set((state) => ({
        boot: { ...state.boot, pinAttempt: clean, pinError: null },
      }));
    },

    appendPinDigit: (digit) => {
      const current = get().boot.pinAttempt;
      if (current.length >= 6) return;
      AudioEngine.playKeyClick();
      const next = current + digit.replace(/\D/g, '');
      set((state) => ({
        boot: { ...state.boot, pinAttempt: next, pinError: null },
      }));
      if (next.length === 6) {
        window.setTimeout(() => get().submitPin(), 120);
      }
    },

    backspacePin: () => {
      AudioEngine.playKeyClick();
      set((state) => ({
        boot: {
          ...state.boot,
          pinAttempt: state.boot.pinAttempt.slice(0, -1),
          pinError: null,
        },
      }));
    },

    submitPin: () => {
      const s = get();
      if (validateTrainingPin(s.boot.pinAttempt)) {
        AudioEngine.playDesktopWelcome();
        set((state) => ({
          boot: { ...state.boot, powerPhase: 'desktop', pinError: null },
        }));
        evaluateAndRefreshBanner();
      } else {
        AudioEngine.playError();
        set((state) => ({
          boot: {
            ...state.boot,
            pinError:
              state.language === 'ar'
                ? 'رمز PIN غير صحيح. الرمز التدريبي هو 000000'
                : 'Incorrect PIN. Use training PIN 000000',
          },
          progress: {
            ...state.progress,
            errorLog: [
              ...state.progress.errorLog.slice(-19),
              {
                id: `err_${Date.now()}`,
                messageAr: 'إدخال رمز PIN خاطئ في شاشة القفل.',
                messageEn: 'Entered incorrect PIN on lock screen.',
                timestamp: Date.now(),
                levelId: state.activeLevelId,
              },
            ],
          },
        }));
      }
    },

    restartDevice: () => {
      AudioEngine.stopAmbientTrack();
      AudioEngine.playPowerOn();
      set((state) => ({
        boot: {
          powerPhase: 'bios',
          bootProgress: 0,
          biosSetupOpen: false,
          pinAttempt: '',
          pinError: null,
        },
        desktop: { ...state.desktop, startMenuOpen: false },
      }));
    },

    shutDownDevice: () => {
      AudioEngine.playPowerOff();
      set((state) => ({
        boot: { ...state.boot, powerPhase: 'shutting_down', bootProgress: 0 },
        desktop: { ...state.desktop, startMenuOpen: false },
        flags: { ...state.flags, shutDownCleanly: true },
      }));
      evaluateAndRefreshBanner();
    },

    lockDevice: () => {
      AudioEngine.playMouseClick();
      set((state) => ({
        boot: {
          ...state.boot,
          powerPhase: 'lock',
          pinAttempt: '',
          pinError: null,
        },
        desktop: { ...state.desktop, startMenuOpen: false },
      }));
    },

    setVolume: (vol) => {
      const clamped = Math.max(0, Math.min(100, vol));
      AudioEngine.setAudioSettings(clamped / 100, get().hardware.isMuted);
      set((state) => ({ hardware: { ...state.hardware, volume: clamped } }));
      schedulePersist(get);
    },

    toggleMute: () => {
      const next = !get().hardware.isMuted;
      AudioEngine.setAudioSettings(get().hardware.volume / 100, next);
      set((state) => ({ hardware: { ...state.hardware, isMuted: next } }));
      schedulePersist(get);
    },

    toggleKeyboardLang: () => {
      AudioEngine.playKeyClick();
      set((state) => ({
        hardware: {
          ...state.hardware,
          keyboardLang: state.hardware.keyboardLang === 'ar' ? 'en' : 'ar',
        },
      }));
    },

    toggleWifi: () => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: { ...state.desktop, wifiConnected: !state.desktop.wifiConnected },
        flags: { ...state.flags, toggledWifi: true },
      }));
      evaluateAndRefreshBanner();
    },

    connectWifiNetwork: (ssid, password = '') => {
      const cleanSsid = ssid.trim();
      const s = get();
      if (!cleanSsid) {
        return {
          ok: false,
          error:
            s.language === 'ar'
              ? 'يرجى إدخال اسم الشبكة.'
              : 'Please enter a network name.',
        };
      }
      const existingList = s.desktop.wifiNetworks || INITIAL_WIFI_NETWORKS;
      const found = existingList.find((n) => n.ssid === cleanSsid);
      const needsPassword = found ? found.secured : password.trim().length > 0;
      if (needsPassword && password.trim().length < 4) {
        AudioEngine.playError();
        return {
          ok: false,
          error:
            s.language === 'ar'
              ? 'أدخل كلمة مرور من 4 أحرف على الأقل للاتصال بالشبكة.'
              : 'Enter a password of at least 4 characters.',
        };
      }

      AudioEngine.playSuccess();
      const nextNetworks: WifiNetworkItem[] = found
        ? existingList.map((n) =>
            n.ssid === cleanSsid
              ? { ...n, savedPassword: password.trim() || n.savedPassword }
              : n,
          )
        : [
            {
              ssid: cleanSsid,
              signal: 85,
              secured: password.trim().length > 0,
              savedPassword: password.trim() || undefined,
              providerAr: 'شبكة مضافة',
              providerEn: 'Custom Network',
            },
            ...existingList,
          ];

      set((state) => ({
        desktop: {
          ...state.desktop,
          wifiConnected: true,
          wifiNetworkName: cleanSsid,
          wifiNetworks: nextNetworks,
        },
        flags: { ...state.flags, toggledWifi: true },
        toastMessage: {
          text:
            state.language === 'ar'
              ? `تم الاتصال بشبكة "${cleanSsid}" بنجاح.`
              : `Connected to "${cleanSsid}".`,
          tone: 'success',
        },
      }));
      evaluateAndRefreshBanner();
      return { ok: true };
    },

    setWallpaper: (id) => {
      set((state) => ({ desktop: { ...state.desktop, wallpaperId: id } }));
      schedulePersist(get);
    },

    setScreenBrightness: (val) => {
      const clamped = Math.max(35, Math.min(100, val));
      set((state) => ({ hardware: { ...state.hardware, screenBrightness: clamped } }));
    },

    refreshDesktop: () => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: {
          ...state.desktop,
          desktopRefreshTick: (state.desktop.desktopRefreshTick || 0) + 1,
        },
      }));
    },

    setDesktopIconSize: (size) => {
      AudioEngine.playMouseClick();
      set((state) => ({ desktop: { ...state.desktop, desktopIconSize: size } }));
    },

    minimizeAllWindows: () => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: {
          ...state.desktop,
          startMenuOpen: false,
          activeWindowId: null,
          windows: state.desktop.windows.map((w) => ({ ...w, isMinimized: true })),
        },
        flags: { ...state.flags, minimizedWindow: true },
      }));
      evaluateAndRefreshBanner();
    },

    togglePinTaskbarApp: (appId) => {
      AudioEngine.playMouseClick();
      set((state) => {
        const list = state.desktop.pinnedTaskbarApps || [
          'explorer',
          'browser',
          'writer',
          'store',
          'settings',
        ];
        const exists = list.includes(appId);
        return {
          desktop: {
            ...state.desktop,
            pinnedTaskbarApps: exists
              ? list.filter((id) => id !== appId)
              : [...list, appId],
          },
        };
      });
    },

    togglePinStartApp: (appId) => {
      AudioEngine.playMouseClick();
      set((state) => {
        const list = state.desktop.pinnedStartApps || [];
        const exists = list.includes(appId);
        return {
          desktop: {
            ...state.desktop,
            pinnedStartApps: exists
              ? list.filter((id) => id !== appId)
              : [...list, appId],
          },
        };
      });
    },

    openPropertiesModal: (nodeId) => {
      AudioEngine.playMouseClick();
      set({ propertiesNodeId: nodeId });
    },

    toggleNightLight: () => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: {
          ...state.desktop,
          nightLightEnabled: !state.desktop.nightLightEnabled,
        },
      }));
    },

    toggleTaskView: (force) => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: {
          ...state.desktop,
          startMenuOpen: false,
          taskViewOpen:
            typeof force === 'boolean' ? force : !state.desktop.taskViewOpen,
        },
      }));
    },

    toggleRunDialog: (force) => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: {
          ...state.desktop,
          startMenuOpen: false,
          runDialogOpen:
            typeof force === 'boolean' ? force : !state.desktop.runDialogOpen,
        },
      }));
    },

    setDesktopSortOrder: (order) => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: { ...state.desktop, desktopSortOrder: order },
      }));
    },

    setScreenResolution: (res) => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: { ...state.desktop, screenResolution: res },
        toastMessage: {
          text:
            state.language === 'ar'
              ? `تم ضبط دقة وجودة الشاشة إلى ${res}.`
              : `Display resolution set to ${res}.`,
          tone: 'info',
        },
      }));
      schedulePersist(get);
    },

    setDisplayScale: (scale) => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: { ...state.desktop, displayScale: scale },
        toastMessage: {
          text:
            state.language === 'ar'
              ? `تم ضبط حجم التطبيقات والواجهة إلى ${scale}%.`
              : `App & display scale set to ${scale}%.`,
          tone: 'info',
        },
      }));
      schedulePersist(get);
    },

    setAppPermission: (key, enabled) => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: {
          ...state.desktop,
          appPermissions: {
            ...INITIAL_APP_PERMISSIONS,
            ...(state.desktop.appPermissions || {}),
            [key]: enabled,
          },
        },
      }));
      schedulePersist(get);
    },

    grantAllAppPermissions: () => {
      AudioEngine.playSuccess();
      set((state) => ({
        desktop: {
          ...state.desktop,
          appPermissions: { ...INITIAL_APP_PERMISSIONS },
        },
        toastMessage: {
          text:
            state.language === 'ar'
              ? 'تم تفعيل جميع أذونات النظام والتخزين والوسائط والاتصال بنجاح.'
              : 'All storage, media, location, and connectivity permissions granted.',
          tone: 'success',
        },
      }));
      schedulePersist(get);
    },

    toggleStartMenu: (force) => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: {
          ...state.desktop,
          taskViewOpen: false,
          startMenuOpen:
            typeof force === 'boolean' ? force : !state.desktop.startMenuOpen,
        },
      }));
    },

    openApp: (appId, payload) => {
      const s = get();
      if (s.explainMode) {
        const meta = APP_META[appId];
        get().pushExplainMessage(
          s.language === 'ar' ? meta.ar : meta.en,
          s.language === 'ar'
            ? `تطبيق ${meta.ar} داخل PC MASTER OS.`
            : `${meta.en} application inside PC MASTER OS.`,
        );
      }

      AudioEngine.playMouseClick();
      const meta = APP_META[appId];
      const existing = s.desktop.windows.find(
        (w) => w.appId === appId && appId !== 'explorer',
      );
      const isStoreApp = STORE_APP_CATALOG.some((item) => item.id === appId);

      if (existing) {
        const nextZ = s.desktop.nextZIndex;
        set((state) => ({
          desktop: {
            ...state.desktop,
            startMenuOpen: false,
            activeWindowId: existing.id,
            nextZIndex: nextZ + 1,
            windows: state.desktop.windows.map((w) =>
              w.id === existing.id
                ? {
                    ...w,
                    isMinimized: false,
                    zIndex: nextZ,
                    payload: payload || w.payload,
                  }
                : w,
            ),
          },
          flags: {
            ...state.flags,
            launchedStoreApp: state.flags.launchedStoreApp || isStoreApp,
          },
        }));
        evaluateAndRefreshBanner();
        return;
      }

      const isCompactViewport =
        typeof window !== 'undefined' && window.innerWidth < 768;
      const offset = (s.desktop.windows.length % 5) * 24;
      const winId = `win_${appId}_${Date.now()}`;
      const newWin: WindowInstance = {
        id: winId,
        appId,
        titleAr: meta.ar,
        titleEn: meta.en,
        x: 36 + offset,
        y: 24 + offset,
        width: meta.w,
        height: meta.h,
        isMinimized: false,
        isMaximized: isCompactViewport,
        zIndex: s.desktop.nextZIndex,
        payload,
      };

      set((state) => ({
        desktop: {
          ...state.desktop,
          startMenuOpen: false,
          activeWindowId: winId,
          nextZIndex: state.desktop.nextZIndex + 1,
          explorerCurrentFolderId:
            appId === 'explorer' && payload?.folderId
              ? payload.folderId
              : appId === 'recycle'
              ? ROOT_IDS.RECYCLE
              : state.desktop.explorerCurrentFolderId,
          windows: [...state.desktop.windows, newWin],
        },
        flags: {
          ...state.flags,
          launchedStoreApp: state.flags.launchedStoreApp || isStoreApp,
        },
      }));
      evaluateAndRefreshBanner();
    },

    focusWindow: (winId) => {
      set((state) => {
        const nextZ = state.desktop.nextZIndex;
        return {
          desktop: {
            ...state.desktop,
            startMenuOpen: false,
            activeWindowId: winId,
            nextZIndex: nextZ + 1,
            windows: state.desktop.windows.map((w) =>
              w.id === winId ? { ...w, isMinimized: false, zIndex: nextZ } : w,
            ),
          },
        };
      });
      evaluateAndRefreshBanner();
    },

    closeWindow: (winId) => {
      AudioEngine.playMouseClick();
      const target = get().desktop.windows.find((w) => w.id === winId);
      if (target?.appId === 'media') AudioEngine.stopAmbientTrack();
      set((state) => {
        const remaining = state.desktop.windows.filter((w) => w.id !== winId);
        const top = [...remaining].sort((a, b) => b.zIndex - a.zIndex)[0];
        return {
          desktop: {
            ...state.desktop,
            windows: remaining,
            activeWindowId: top ? top.id : null,
          },
        };
      });
    },

    minimizeWindow: (winId) => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: {
          ...state.desktop,
          windows: state.desktop.windows.map((w) =>
            w.id === winId ? { ...w, isMinimized: true } : w,
          ),
        },
        flags: { ...state.flags, minimizedWindow: true },
      }));
      evaluateAndRefreshBanner();
    },

    toggleMaximizeWindow: (winId) => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: {
          ...state.desktop,
          windows: state.desktop.windows.map((w) =>
            w.id === winId ? { ...w, isMaximized: !w.isMaximized } : w,
          ),
        },
        flags: { ...state.flags, maximizedWindow: true },
      }));
      evaluateAndRefreshBanner();
    },

    setWindowMaximized: (winId, maximized) => {
      AudioEngine.playMouseClick();
      set((state) => ({
        desktop: {
          ...state.desktop,
          windows: state.desktop.windows.map((w) =>
            w.id === winId ? { ...w, isMaximized: maximized } : w,
          ),
        },
        flags: {
          ...state.flags,
          maximizedWindow: state.flags.maximizedWindow || maximized,
        },
      }));
      evaluateAndRefreshBanner();
    },

    moveWindow: (winId, x, y) => {
      set((state) => ({
        desktop: {
          ...state.desktop,
          windows: state.desktop.windows.map((w) =>
            w.id === winId ? { ...w, x: Math.max(0, x), y: Math.max(0, y) } : w,
          ),
        },
      }));
    },

    markRightClickOpened: () => {
      set((state) => ({
        flags: { ...state.flags, openedRightClickMenu: true },
      }));
      evaluateAndRefreshBanner();
    },

    moveVirtualCursor: (dx, dy) => {
      set((state) => ({
        virtualCursor: {
          x: Math.max(1, Math.min(99, state.virtualCursor.x + dx)),
          y: Math.max(1, Math.min(99, state.virtualCursor.y + dy)),
          active: true,
        },
      }));
    },

    setVirtualCursorPos: (x, y, active = true) => {
      set({
        virtualCursor: {
          x: Math.max(1, Math.min(99, x)),
          y: Math.max(1, Math.min(99, y)),
          active,
        },
      });
    },

    toggleModifier: (mod) => {
      AudioEngine.playKeyClick();
      set((state) => ({
        activeVirtualModifiers: {
          ...state.activeVirtualModifiers,
          [mod]: !state.activeVirtualModifiers[mod],
        },
      }));
    },

    triggerVirtualKey: (key) => {
      const s = get();
      AudioEngine.playKeyClick();

      // Modifier key toggles on 3D keyboard
      if (key === 'Ctrl' || key === 'Control') {
        get().toggleModifier('ctrl');
        return;
      }
      if (key === 'Shift') {
        if (s.activeVirtualModifiers.alt) {
          get().toggleKeyboardLang();
          set((st) => ({
            activeVirtualModifiers: { ...st.activeVirtualModifiers, alt: false, shift: false },
          }));
          return;
        }
        get().toggleModifier('shift');
        return;
      }
      if (key === 'Alt') {
        if (s.activeVirtualModifiers.shift) {
          get().toggleKeyboardLang();
          set((st) => ({
            activeVirtualModifiers: { ...st.activeVirtualModifiers, alt: false, shift: false },
          }));
          return;
        }
        get().toggleModifier('alt');
        return;
      }

      // Handle Win+R chord (either after pressing Win key or Alt+R / Meta+R)
      if (
        (key.toLowerCase() === 'r' && winChordArmedUntil > Date.now()) ||
        (key.toLowerCase() === 'r' && s.activeVirtualModifiers.alt)
      ) {
        winChordArmedUntil = 0;
        if (s.activeVirtualModifiers.alt) {
          set((st) => ({
            activeVirtualModifiers: { ...st.activeVirtualModifiers, alt: false },
          }));
        }
        get().triggerShortcutAction('run');
        return;
      }

      // Handle Ctrl shortcuts (Copy, Cut, Paste, Select All, Save, Undo, Refresh)
      if (s.activeVirtualModifiers.ctrl) {
        const lower = key.toLowerCase();
        set((st) => ({
          activeVirtualModifiers: { ...st.activeVirtualModifiers, ctrl: false },
        }));
        if (lower === 'c') {
          get().triggerShortcutAction('copy');
          return;
        }
        if (lower === 'x') {
          get().triggerShortcutAction('cut');
          return;
        }
        if (lower === 'v') {
          get().triggerShortcutAction('paste');
          return;
        }
        if (lower === 'a') {
          get().triggerShortcutAction('selectAll');
          return;
        }
        if (lower === 's') {
          get().triggerShortcutAction('save');
          return;
        }
        if (lower === 'z') {
          get().triggerShortcutAction('undo');
          return;
        }
        if (lower === 'r') {
          get().triggerShortcutAction('refresh');
          return;
        }
      }

      // CapsLock toggles virtual shift state for uppercase typing
      if (key === 'CapsLock') {
        get().toggleModifier('shift');
        return;
      }

      // Escape closes Start Menu, Task View, or Run dialog
      if (key === 'Escape') {
        if (s.boot.powerPhase === 'desktop') {
          set((state) => ({
            desktop: {
              ...state.desktop,
              startMenuOpen: false,
              taskViewOpen: false,
              runDialogOpen: false,
            },
          }));
        }
        return;
      }

      // PrintScreen captures quick screenshot notification
      if (key === 'PrintScreen') {
        if (s.boot.powerPhase === 'desktop') {
          AudioEngine.playSuccess();
          get().showToast(
            s.language === 'ar'
              ? 'تم التقاط لقطة شاشة (Print Screen) وحفظها في مجلد الصور.'
              : 'Screenshot captured and saved to Pictures.',
            'success',
          );
        }
        return;
      }

      // Windows key toggles Start Menu on Desktop and arms Win+R chord for 2.5s
      if (key === 'Win' || key === 'Meta') {
        winChordArmedUntil = Date.now() + 2500;
        if (s.boot.powerPhase === 'desktop') {
          get().toggleStartMenu();
        }
        return;
      }

      // Route to BIOS F2 / F10
      if (s.boot.powerPhase === 'bios' && key === 'F2') {
        get().enterBiosSetup();
        return;
      }
      if (s.boot.powerPhase === 'bios' && s.boot.biosSetupOpen && key === 'F10') {
        get().exitBiosSetup();
        return;
      }

      // Hardware function keys when booted
      if (s.boot.powerPhase === 'desktop' || s.boot.powerPhase === 'lock') {
        if (key === 'F1') {
          if (s.boot.powerPhase === 'desktop') {
            get().openApp('settings');
          }
          return;
        }
        if (key === 'F2') {
          get().setScreenBrightness((s.hardware.screenBrightness ?? 100) - 12);
          return;
        }
        if (key === 'F3') {
          get().setScreenBrightness((s.hardware.screenBrightness ?? 100) + 12);
          return;
        }
        if (key === 'F4') {
          if (s.boot.powerPhase === 'desktop') {
            get().toggleTaskView();
          }
          return;
        }
        if (key === 'F5') {
          if (s.boot.powerPhase === 'desktop') {
            get().triggerShortcutAction('refresh');
          }
          return;
        }
        if (key === 'F6' || key === 'F7' || key === 'F8') {
          if (s.boot.powerPhase === 'desktop') {
            get().openApp('media');
          }
          return;
        }
        if (key === 'F9') {
          get().setVolume(s.hardware.volume - 12);
          return;
        }
        if (key === 'F10') {
          get().setVolume(s.hardware.volume + 12);
          return;
        }
        if (key === 'F11') {
          get().toggleMute();
          return;
        }
        if (key === 'F12') {
          get().toggleWifi();
          return;
        }
      }

      // Route to Lock screen PIN
      if (s.boot.powerPhase === 'lock') {
        if (/^[0-9]$/.test(key)) {
          get().appendPinDigit(key);
        } else if (key === 'Backspace') {
          get().backspacePin();
        } else if (key === 'Enter') {
          get().submitPin();
        }
        return;
      }

      // Map 3D English key label -> Arabic character when keyboardLang === 'ar', or lowercase/uppercase
      const EN_TO_AR: Record<string, string> = {
        '`': 'ذ',
        Q: 'ض',
        W: 'ص',
        E: 'ث',
        R: 'ق',
        T: 'ف',
        Y: 'غ',
        U: 'ع',
        I: 'ه',
        O: 'خ',
        P: 'ح',
        '[': 'ج',
        ']': 'د',
        A: 'ش',
        S: 'س',
        D: 'ي',
        F: 'ب',
        G: 'ل',
        H: 'ا',
        J: 'ت',
        K: 'ن',
        L: 'م',
        ';': 'ك',
        "'": 'ط',
        Z: 'ئ',
        X: 'ء',
        C: 'ؤ',
        V: 'ر',
        B: 'لا',
        N: 'ى',
        M: 'ة',
        ',': 'و',
        '.': 'ز',
        '/': 'ظ',
      };

      const upperKey = key.toUpperCase();
      let resolvedText = key === 'Space' ? ' ' : key;
      if (resolvedText !== ' ' && resolvedText.length === 1) {
        if (s.hardware.keyboardLang === 'ar' && EN_TO_AR[upperKey]) {
          resolvedText = EN_TO_AR[upperKey];
        } else if (/^[A-Z]$/.test(resolvedText) && !s.activeVirtualModifiers.shift) {
          resolvedText = resolvedText.toLowerCase();
        }
      }
      if (s.activeVirtualModifiers.shift) {
        set((st) => ({
          activeVirtualModifiers: { ...st.activeVirtualModifiers, shift: false },
        }));
      }

      // Route directly to focused <input>/<textarea> or last active input inside the active window
      const docActive = document.activeElement as
        | HTMLInputElement
        | HTMLTextAreaElement
        | null;
      let active: HTMLInputElement | HTMLTextAreaElement | null =
        docActive &&
        (docActive.tagName === 'INPUT' || docActive.tagName === 'TEXTAREA') &&
        !docActive.readOnly &&
        !docActive.disabled &&
        docActive.closest('[data-pc-screen-root="true"]')
          ? docActive
          : getLastVirtualFocusedInput();

      if (active && (active.readOnly || active.disabled)) {
        active = null;
      }

      if (!active && s.desktop.startMenuOpen) {
        active = document.querySelector(
          '[data-pc-screen-root="true"] [data-pc-start-search="true"]',
        ) as HTMLInputElement | null;
      }

      // Only auto-route keystrokes in dedicated single-canvas editors (Writer / Terminal / CodePad),
      // never stealing focus into browser search boxes without explicit user click.
      if (!active) {
        active = document.querySelector(
          '[data-pc-window-active="true"] [data-pc-preferred-input="true"]:not([readonly]):not([disabled])',
        ) as HTMLInputElement | HTMLTextAreaElement | null;
      }

      if (!active && key === 'Delete' && s.boot.powerPhase === 'desktop') {
        const isPerm = s.activeVirtualModifiers.shift;
        if (isPerm) {
          set((st) => ({
            activeVirtualModifiers: { ...st.activeVirtualModifiers, shift: false },
          }));
        }
        get().triggerShortcutAction(isPerm ? 'permDelete' : 'delete');
        return;
      }

      if (!active && key === 'Delete' && s.boot.powerPhase === 'desktop') {
        const isPerm = s.activeVirtualModifiers.shift;
        if (isPerm) {
          set((st) => ({
            activeVirtualModifiers: { ...st.activeVirtualModifiers, shift: false },
          }));
        }
        get().triggerShortcutAction(isPerm ? 'permDelete' : 'delete');
        return;
      }

      if (active) {
        prepareScreenInputFocus(active);
        setLastVirtualFocusedInput(active);
        if (document.activeElement !== active) {
          active.focus({ preventScroll: true });
        }
        const start = active.selectionStart ?? active.value.length;
        const end = active.selectionEnd ?? active.value.length;
        let nextVal = active.value;
        let nextCaret = start;

        if (key === 'ArrowLeft') {
          nextCaret = Math.max(0, start - 1);
          try {
            active.setSelectionRange(nextCaret, nextCaret);
          } catch {
            // ignore
          }
          return;
        }
        if (key === 'ArrowRight') {
          nextCaret = Math.min(active.value.length, end + 1);
          try {
            active.setSelectionRange(nextCaret, nextCaret);
          } catch {
            // ignore
          }
          return;
        }
        if (key === 'Home') {
          try {
            active.setSelectionRange(0, 0);
          } catch {
            // ignore
          }
          return;
        }
        if (key === 'End') {
          const len = active.value.length;
          try {
            active.setSelectionRange(len, len);
          } catch {
            // ignore
          }
          return;
        }

        if (key === 'Backspace') {
          if (start !== end) {
            nextVal = active.value.slice(0, start) + active.value.slice(end);
            nextCaret = start;
          } else if (start > 0) {
            nextVal = active.value.slice(0, start - 1) + active.value.slice(start);
            nextCaret = start - 1;
          }
        } else if (key === 'Delete') {
          if (start !== end) {
            nextVal = active.value.slice(0, start) + active.value.slice(end);
            nextCaret = start;
          } else if (start < active.value.length) {
            nextVal = active.value.slice(0, start) + active.value.slice(start + 1);
            nextCaret = start;
          }
        } else if (key === 'Enter') {
          if (active.tagName === 'TEXTAREA') {
            nextVal = active.value.slice(0, start) + '\n' + active.value.slice(end);
            nextCaret = start + 1;
          } else {
            active.dispatchEvent(
              new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }),
            );
            active.form?.requestSubmit();
            return;
          }
        } else if (key === 'Tab') {
          nextVal = active.value.slice(0, start) + '  ' + active.value.slice(end);
          nextCaret = start + 2;
        } else if (resolvedText.length >= 1 && resolvedText.length <= 2) {
          nextVal = active.value.slice(0, start) + resolvedText + active.value.slice(end);
          nextCaret = start + resolvedText.length;
        }

        const proto =
          active.tagName === 'TEXTAREA'
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;
        const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        if (nativeSetter) {
          const prevVal = active.value;
          const tracker = (
            active as unknown as { _valueTracker?: { setValue: (v: string) => void } }
          )._valueTracker;
          nativeSetter.call(active, nextVal);
          if (tracker && prevVal !== nextVal) {
            tracker.setValue(prevVal);
          }
          active.dispatchEvent(new Event('input', { bubbles: true }));
          active.dispatchEvent(new Event('change', { bubbles: true }));
          try {
            active.setSelectionRange(nextCaret, nextCaret);
          } catch {
            // ignore non-selectable inputs
          }
          return;
        }
      }

      // Fallback custom event for apps listening globally (e.g. Writer / Games)
      window.dispatchEvent(
        new CustomEvent('pcmaster:virtual-key', {
          detail: {
            key: resolvedText,
            ctrl: s.activeVirtualModifiers.ctrl,
            shift: s.activeVirtualModifiers.shift,
            alt: s.activeVirtualModifiers.alt,
          },
        }),
      );
    },

    triggerShortcutAction: (action) => {
      const s = get();
      if (action === 'run') {
        if (s.boot.powerPhase === 'desktop') {
          get().toggleRunDialog(true);
          get().showToast(
            s.language === 'ar'
              ? 'تم فتح نافذة التشغيل السريع (Win + R)'
              : 'Opened Run dialog (Win + R)',
            'info',
          );
        }
        return;
      }

      if (action === 'refresh') {
        if (s.boot.powerPhase === 'desktop') {
          get().refreshDesktop();
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('pcmaster:shortcut', { detail: { action: 'refresh' } }),
          );
        }
        get().showToast(
          s.language === 'ar'
            ? 'تم تنفيذ التحديث (Ctrl+R / F5).'
            : 'Refreshed active view (Ctrl+R / F5).',
          'info',
        );
        return;
      }

      if (action === 'copy' || action === 'paste' || action === 'undo') {
        get().recordShortcut(action);
      } else if (action === 'cut') {
        set((state) => ({
          toastMessage: {
            text:
              state.language === 'ar'
                ? 'تم تنفيذ الاختصار Ctrl+X (قص / نقل)'
                : 'Executed shortcut Ctrl+X (Cut)',
            tone: 'info',
          },
        }));
      } else if (action === 'selectAll') {
        set((state) => ({
          toastMessage: {
            text:
              state.language === 'ar'
                ? 'تم تنفيذ الاختصار Ctrl+A (تحديد الكل)'
                : 'Executed shortcut Ctrl+A (Select All)',
            tone: 'info',
          },
        }));
      } else if (action === 'save') {
        set((state) => ({
          flags: { ...state.flags, savedDocument: true },
          toastMessage: {
            text:
              state.language === 'ar'
                ? 'تم تنفيذ الاختصار Ctrl+S (حفظ)'
                : 'Executed shortcut Ctrl+S (Save)',
            tone: 'success',
          },
        }));
      } else if (action === 'permDelete' || action === 'delete') {
        AudioEngine.playRecycle();
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('pcmaster:shortcut', { detail: { action } }),
        );
      }
      evaluateAndRefreshBanner();
    },

    recordShortcut: (shortcut) => {
      set((state) => ({
        flags: {
          ...state.flags,
          usedShortcutCopy:
            shortcut === 'copy' ? true : state.flags.usedShortcutCopy,
          usedShortcutPaste:
            shortcut === 'paste' ? true : state.flags.usedShortcutPaste,
          usedShortcutUndo:
            shortcut === 'undo' ? true : state.flags.usedShortcutUndo,
        },
        toastMessage: {
          text:
            state.language === 'ar'
              ? `تم تنفيذ الاختصار Ctrl+${shortcut === 'copy' ? 'C (نسخ)' : shortcut === 'paste' ? 'V (لصق)' : 'Z (تراجع)'}`
              : `Executed shortcut Ctrl+${shortcut === 'copy' ? 'C (Copy)' : shortcut === 'paste' ? 'V (Paste)' : 'Z (Undo)'}`,
          tone: 'info',
        },
      }));
      evaluateAndRefreshBanner();
    },

    setExplorerFolder: (folderId) => {
      set((state) => ({
        desktop: { ...state.desktop, explorerCurrentFolderId: folderId },
      }));
      evaluateAndRefreshBanner();
    },

    createVfsFolder: (parentId, name) => {
      const res = createNode(get().vfs, { name, parentId, type: 'folder' });
      AudioEngine.playMouseClick();
      set((state) => ({
        vfs: res.vfs,
        flags: { ...state.flags, createdFolder: true },
      }));
      evaluateAndRefreshBanner();
      return res.node;
    },

    createVfsShortcut: (nodeId, targetFolderId) => {
      const s = get();
      const target = s.vfs[nodeId];
      if (!target) return;
      const destId = targetFolderId || target.parentId || ROOT_IDS.DESKTOP;
      const shortcutName =
        s.language === 'ar' ? `${target.name} - اختصار` : `${target.name} - Shortcut`;
      const res = createNode(s.vfs, {
        name: shortcutName,
        parentId: destId,
        type: 'shortcut',
        shortcutTargetId: target.id,
        content: target.content,
      });
      AudioEngine.playSuccess();
      set({ vfs: res.vfs });
      schedulePersist(get);
    },

    runDefenderScanOnNode: (nodeId) => {
      const s = get();
      const target = s.vfs[nodeId];
      AudioEngine.playSuccess();
      set((state) => ({
        desktop: { ...state.desktop, lastMaintenanceScanAt: Date.now() },
        flags: { ...state.flags, ranMaintenanceScan: true },
        toastMessage: {
          text:
            state.language === 'ar'
              ? `فحص Windows Defender لـ "${target?.name || 'الملف'}": لا توجد أي تهديدات (آمن تماماً).`
              : `Windows Defender scan of "${target?.name || 'item'}": 0 threats found (Safe).`,
          tone: 'success',
        },
      }));
      evaluateAndRefreshBanner();
    },

    createVfsFile: (parentId, name, type, content, extra) => {
      const res = createNode(get().vfs, {
        ...extra,
        name,
        parentId,
        type,
        content,
      });
      AudioEngine.playSuccess();
      set((state) => ({
        vfs: res.vfs,
        flags: {
          ...state.flags,
          savedDocument:
            parentId === ROOT_IDS.DOCUMENTS && (type === 'document' || type === 'text')
              ? true
              : state.flags.savedDocument,
        },
      }));
      evaluateAndRefreshBanner();
      return res.node;
    },

    updateVfsFile: (nodeId, updates) => {
      set((state) => {
        const existing = state.vfs[nodeId];
        if (!existing) return state;
        return {
          vfs: {
            ...state.vfs,
            [nodeId]: { ...existing, ...updates, updatedAt: Date.now() },
          },
          flags: {
            ...state.flags,
            savedDocument:
              existing.parentId === ROOT_IDS.DOCUMENTS
                ? true
                : state.flags.savedDocument,
          },
        };
      });
      evaluateAndRefreshBanner();
    },

    renameVfsNode: (nodeId, newName) => {
      set((state) => ({
        vfs: renameNode(state.vfs, nodeId, newName),
        flags: { ...state.flags, renamedItem: true },
      }));
      evaluateAndRefreshBanner();
    },

    setClipboard: (mode, nodeIds) => {
      set((state) => ({
        desktop: { ...state.desktop, clipboard: { mode, nodeIds } },
        flags: {
          ...state.flags,
          usedShortcutCopy: mode === 'copy' ? true : state.flags.usedShortcutCopy,
        },
      }));
      evaluateAndRefreshBanner();
    },

    pasteClipboard: (targetFolderId) => {
      const s = get();
      const clip = s.desktop.clipboard;
      if (!clip || clip.nodeIds.length === 0) return;
      const nextVfs =
        clip.mode === 'copy'
          ? copyNodesToFolder(s.vfs, clip.nodeIds, targetFolderId)
          : moveNodesToFolder(s.vfs, clip.nodeIds, targetFolderId);
      AudioEngine.playMouseClick();
      set((state) => ({
        vfs: nextVfs,
        desktop: {
          ...state.desktop,
          clipboard: clip.mode === 'cut' ? null : clip,
        },
        flags: {
          ...state.flags,
          usedShortcutPaste: true,
          transferredToUsb:
            targetFolderId === ROOT_IDS.USB ? true : state.flags.transferredToUsb,
        },
      }));
      evaluateAndRefreshBanner();
    },

    moveVfsNodes: (nodeIds, targetFolderId) => {
      AudioEngine.playMouseClick();
      set((state) => ({
        vfs: moveNodesToFolder(state.vfs, nodeIds, targetFolderId),
        flags: {
          ...state.flags,
          transferredToUsb:
            targetFolderId === ROOT_IDS.USB ? true : state.flags.transferredToUsb,
        },
      }));
      evaluateAndRefreshBanner();
    },

    deleteVfsNodes: (nodeIds) => {
      AudioEngine.playMouseClick();
      set((state) => ({
        vfs: deleteNodesToRecycleBin(state.vfs, nodeIds),
      }));
      evaluateAndRefreshBanner();
    },

    restoreVfsNodes: (nodeIds) => {
      AudioEngine.playSuccess();
      set((state) => ({
        vfs: restoreNodesFromRecycleBin(state.vfs, nodeIds),
        flags: { ...state.flags, restoredFromBin: true },
      }));
      evaluateAndRefreshBanner();
    },

    emptyBin: () => {
      AudioEngine.playMouseClick();
      set((state) => ({ vfs: emptyRecycleBin(state.vfs) }));
      schedulePersist(get);
    },

    compressVfsNodes: (nodeIds, targetFolderId) => {
      const res = compressNodesToZip(get().vfs, nodeIds, targetFolderId);
      if (res.zipNode) {
        AudioEngine.playSuccess();
        set((state) => ({
          vfs: res.vfs,
          flags: { ...state.flags, compressedZip: true },
        }));
        evaluateAndRefreshBanner();
      }
    },

    extractVfsZip: (zipNodeId) => {
      AudioEngine.playSuccess();
      set((state) => ({ vfs: extractZipNode(state.vfs, zipNodeId) }));
      schedulePersist(get);
    },

    browserNavigate: (tabId, urlOrQuery, engine = 'edge') => {
      const s = get();
      if (!s.desktop.wifiConnected) {
        AudioEngine.playError();
        set({
          toastMessage: {
            text:
              s.language === 'ar'
                ? 'شبكة Wi-Fi غير متصلة. فعّل Wi-Fi من شريط المهام أو الإعدادات.'
                : 'Wi-Fi is disconnected. Enable Wi-Fi in the Taskbar or Settings.',
            tone: 'warn',
          },
        });
        return;
      }
      let targetUrl = urlOrQuery.trim();
      if (!targetUrl.startsWith('http')) {
        if (
          targetUrl.includes('.pcmaster') ||
          /^([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/.*)?$/.test(targetUrl)
        ) {
          targetUrl = `https://${targetUrl}`;
        } else {
          targetUrl =
            engine === 'chrome'
              ? `https://www.google.com/search?q=${encodeURIComponent(targetUrl)}`
              : `https://search.pcmaster?q=${encodeURIComponent(targetUrl)}`;
        }
      }
      const title = targetUrl.replace(/^https?:\/\//, '');
      set((state) => {
        const tabsKey = engine === 'chrome' ? 'chromeTabs' : 'browserTabs';
        const currentTabs =
          (engine === 'chrome'
            ? state.desktop.chromeTabs || [createInitialTab('chrome')]
            : state.desktop.browserTabs);
        return {
          desktop: {
            ...state.desktop,
            [tabsKey]: currentTabs.map((t) => {
              if (t.id !== tabId) return t;
              const sliced = t.history.slice(0, t.historyIndex + 1);
              return {
                ...t,
                url: targetUrl,
                title,
                history: [...sliced, targetUrl],
                historyIndex: sliced.length,
              };
            }),
            browserHistory: [
              {
                id: `hist_${Date.now()}`,
                url: targetUrl,
                title,
                visitedAt: Date.now(),
              },
              ...state.desktop.browserHistory.slice(0, 29),
            ],
          },
        };
      });
      schedulePersist(get);
    },

    browserNewTab: (url, engine = 'edge') => {
      AudioEngine.playMouseClick();
      const defaultUrl =
        url || (engine === 'chrome' ? 'https://www.google.com' : 'https://search.pcmaster');
      const id = `${engine}_tab_${Date.now()}`;
      set((state) => {
        const tabsKey = engine === 'chrome' ? 'chromeTabs' : 'browserTabs';
        const activeKey =
          engine === 'chrome' ? 'activeChromeTabId' : 'activeBrowserTabId';
        const currentTabs =
          engine === 'chrome'
            ? state.desktop.chromeTabs || [createInitialTab('chrome')]
            : state.desktop.browserTabs;
        return {
          desktop: {
            ...state.desktop,
            [activeKey]: id,
            [tabsKey]: [
              ...currentTabs,
              {
                id,
                url: defaultUrl,
                title: defaultUrl.replace(/^https?:\/\//, ''),
                history: [defaultUrl],
                historyIndex: 0,
              },
            ],
          },
          flags: { ...state.flags, openedNewTab: true },
        };
      });
      evaluateAndRefreshBanner();
    },

    browserCloseTab: (tabId, engine = 'edge') => {
      set((state) => {
        const tabsKey = engine === 'chrome' ? 'chromeTabs' : 'browserTabs';
        const activeKey =
          engine === 'chrome' ? 'activeChromeTabId' : 'activeBrowserTabId';
        const currentTabs =
          engine === 'chrome'
            ? state.desktop.chromeTabs || [createInitialTab('chrome')]
            : state.desktop.browserTabs;
        const remaining = currentTabs.filter((t) => t.id !== tabId);
        const safeTabs =
          remaining.length > 0 ? remaining : [createInitialTab(engine)];
        const currentActive =
          engine === 'chrome'
            ? state.desktop.activeChromeTabId
            : state.desktop.activeBrowserTabId;
        const nextActive =
          currentActive === tabId ? safeTabs[safeTabs.length - 1].id : currentActive;
        return {
          desktop: {
            ...state.desktop,
            [tabsKey]: safeTabs,
            [activeKey]: nextActive,
          },
        };
      });
    },

    browserSelectTab: (tabId, engine = 'edge') => {
      set((state) => ({
        desktop: {
          ...state.desktop,
          [engine === 'chrome' ? 'activeChromeTabId' : 'activeBrowserTabId']: tabId,
        },
      }));
    },

    browserBack: (tabId, engine = 'edge') => {
      set((state) => {
        const tabsKey = engine === 'chrome' ? 'chromeTabs' : 'browserTabs';
        const currentTabs =
          engine === 'chrome'
            ? state.desktop.chromeTabs || [createInitialTab('chrome')]
            : state.desktop.browserTabs;
        return {
          desktop: {
            ...state.desktop,
            [tabsKey]: currentTabs.map((t) => {
              if (t.id !== tabId || t.historyIndex <= 0) return t;
              const idx = t.historyIndex - 1;
              return {
                ...t,
                historyIndex: idx,
                url: t.history[idx],
                title: t.history[idx].replace(/^https?:\/\//, ''),
              };
            }),
          },
        };
      });
    },

    browserForward: (tabId, engine = 'edge') => {
      set((state) => {
        const tabsKey = engine === 'chrome' ? 'chromeTabs' : 'browserTabs';
        const currentTabs =
          engine === 'chrome'
            ? state.desktop.chromeTabs || [createInitialTab('chrome')]
            : state.desktop.browserTabs;
        return {
          desktop: {
            ...state.desktop,
            [tabsKey]: currentTabs.map((t) => {
              if (t.id !== tabId || t.historyIndex >= t.history.length - 1) return t;
              const idx = t.historyIndex + 1;
              return {
                ...t,
                historyIndex: idx,
                url: t.history[idx],
                title: t.history[idx].replace(/^https?:\/\//, ''),
              };
            }),
          },
        };
      });
    },

    browserClearHistory: () => {
      set((state) => ({ desktop: { ...state.desktop, browserHistory: [] } }));
      schedulePersist(get);
    },

    browserDownloadFile: (fileName, type, content) => {
      const res = createNode(get().vfs, {
        name: fileName,
        parentId: ROOT_IDS.DOWNLOADS,
        type,
        content,
        zipEntries:
          type === 'zip'
            ? [
                {
                  name: 'README.txt',
                  content: 'Extracted from downloaded archive.',
                  type: 'text',
                },
              ]
            : undefined,
      });
      AudioEngine.playSuccess();
      set((state) => ({
        vfs: res.vfs,
        flags: { ...state.flags, downloadedFile: true },
        toastMessage: {
          text:
            state.language === 'ar'
              ? `تم تنزيل "${res.node.name}" إلى مجلد التنزيلات (Downloads).`
              : `Downloaded "${res.node.name}" to Downloads folder.`,
          tone: 'success',
        },
      }));
      evaluateAndRefreshBanner();
    },

    installStoreApp: (appId) => {
      const item = STORE_APP_CATALOG.find((a) => a.id === appId);
      if (!item) return;
      AudioEngine.playSuccess();
      set((state) => ({
        installedApps: {
          ...state.installedApps,
          [appId]: {
            id: appId,
            version: item.version,
            installedAt: Date.now(),
          },
        },
        flags: { ...state.flags, installedStoreApp: true },
        toastMessage: {
          text:
            state.language === 'ar'
              ? `تم تثبيت "${item.nameAr}" بنجاح.`
              : `Installed "${item.nameEn}" successfully.`,
          tone: 'success',
        },
      }));
      evaluateAndRefreshBanner();
    },

    updateStoreApp: (appId) => {
      const item = STORE_APP_CATALOG.find((a) => a.id === appId);
      if (!item) return;
      AudioEngine.playSuccess();
      set((state) => ({
        installedApps: {
          ...state.installedApps,
          [appId]: {
            id: appId,
            version: item.latestVersion,
            installedAt: state.installedApps[appId]?.installedAt || Date.now(),
          },
        },
      }));
      schedulePersist(get);
    },

    uninstallStoreApp: (appId) => {
      AudioEngine.playMouseClick();
      set((state) => {
        const next = { ...state.installedApps };
        delete next[appId];
        return {
          installedApps: next,
          desktop: {
            ...state.desktop,
            windows: state.desktop.windows.filter((w) => w.appId !== appId),
          },
        };
      });
      schedulePersist(get);
    },

    runMaintenanceScan: () => {
      AudioEngine.playSuccess();
      set((state) => ({
        desktop: { ...state.desktop, lastMaintenanceScanAt: Date.now() },
        flags: { ...state.flags, ranMaintenanceScan: true },
        toastMessage: {
          text:
            state.language === 'ar'
              ? 'اكتمل فحص الأمان والصيانة: النظام سليم ولا توجد تهديدات.'
              : 'Security & maintenance scan complete: System is healthy.',
          tone: 'success',
        },
      }));
      evaluateAndRefreshBanner();
    },

    cleanTempFiles: () => {
      AudioEngine.playSuccess();
      set((state) => ({
        desktop: { ...state.desktop, lastCleanTempAt: Date.now() },
        toastMessage: {
          text:
            state.language === 'ar'
              ? 'تم تنظيف الملفات المؤقتة وتحرير المساحة.'
              : 'Temporary files cleaned successfully.',
          tone: 'success',
        },
      }));
      schedulePersist(get);
    },

    markMediaPlayed: () => {
      set((state) => ({ flags: { ...state.flags, playedMedia: true } }));
      evaluateAndRefreshBanner();
    },

    markGameCompleted: () => {
      AudioEngine.playSuccess();
      set((state) => ({ flags: { ...state.flags, completedGameRound: true } }));
      evaluateAndRefreshBanner();
    },

    markDocumentPrinted: () => {
      set((state) => ({ flags: { ...state.flags, printedDocument: true } }));
      schedulePersist(get);
    },

    checkAndAdvanceLevel: () => evaluateAndRefreshBanner(),

    completeLevelWithScore: (levelId, quizScorePercent) => {
      const level = CURRICULUM_LEVELS.find((l) => l.id === levelId);
      AudioEngine.playSuccess();
      set((state) => {
        const nextCompleted = Array.from(
          new Set([...state.progress.completedLevels, levelId]),
        );
        const nextUnlocked = Math.min(
          10,
          Math.max(state.progress.unlockedLevel, levelId + 1),
        );
        const badgeName = level
          ? state.language === 'ar'
            ? level.badgeNameAr
            : level.badgeNameEn
          : `Level ${levelId}`;
        const nextBadges = Array.from(
          new Set([...state.progress.earnedBadges, badgeName]),
        );
        return {
          progress: {
            ...state.progress,
            completedLevels: nextCompleted,
            unlockedLevel: nextUnlocked,
            earnedBadges: nextBadges,
            levelScores: {
              ...state.progress.levelScores,
              [levelId]: Math.max(
                state.progress.levelScores[levelId] || 0,
                quizScorePercent,
              ),
            },
          },
        };
      });
      schedulePersist(get);
    },

    completeFinalExam: (scorePercent) => {
      AudioEngine.playSuccess();
      set((state) => ({
        progress: {
          ...state.progress,
          finalExamScore: scorePercent,
          certificateEarnedAt:
            scorePercent >= 60 ? Date.now() : state.progress.certificateEarnedAt,
        },
      }));
      schedulePersist(get);
    },

    toggleSandboxUnlockAll: () => {
      set((state) => ({
        progress: {
          ...state.progress,
          sandboxUnlockedAll: !state.progress.sandboxUnlockedAll,
        },
      }));
      schedulePersist(get);
    },

    pushExplainMessage: (title, desc) => {
      const msg: ChatMessage = {
        id: `exp_${Date.now()}`,
        role: 'assistant',
        text: `${title}: ${desc}`,
        source: 'offline',
        timestamp: Date.now(),
      };
      set((state) => ({
        aiMessages: [...state.aiMessages.slice(-18), msg],
      }));
    },

    askAiTutor: async (question) => {
      const trimmed = question.trim();
      if (!trimmed) return;
      const s = get();
      const userMsg: ChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        text: trimmed,
        source: 'offline',
        timestamp: Date.now(),
      };
      set((state) => ({
        aiMessages: [...state.aiMessages.slice(-18), userMsg],
        aiLoading: true,
      }));

      const level = CURRICULUM_LEVELS.find((l) => l.id === s.activeLevelId);
      const activeWin = s.desktop.windows.find(
        (w) => w.id === s.desktop.activeWindowId && !w.isMinimized,
      );

      // Try server-side Gemini AI first; fall back cleanly to offline tutor if offline or unconfigured
      try {
        const res = await fetch('/api/ai/tutor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: trimmed,
            lang: s.language,
            contextSnapshot: {
              powerPhase: s.boot.powerPhase,
              batteryLevel: s.hardware.batteryLevel,
              chargerConnected: s.hardware.chargerConnected,
              usbConnected: s.hardware.usbConnected,
              externalMouseConnected: s.hardware.externalMouseConnected,
              wifiConnected: s.desktop.wifiConnected,
              activeApp: activeWin?.appId || null,
              currentFolder:
                activeWin?.appId === 'explorer'
                  ? s.vfs[s.desktop.explorerCurrentFolderId]?.name || null
                  : null,
              activeLevelId: s.activeLevelId,
              activeLevelTitle:
                s.language === 'ar' ? level?.titleAr : level?.titleEn,
              activeMissionHint:
                s.language === 'ar' ? level?.missionHintAr : level?.missionHintEn,
            },
            history: s.aiMessages.slice(-4).map((m) => ({
              role: m.role,
              text: m.text,
            })),
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as { reply?: string };
          if (data.reply) {
            set((state) => ({
              aiLoading: false,
              aiMessages: [
                ...state.aiMessages.slice(-18),
                {
                  id: `a_${Date.now()}`,
                  role: 'assistant',
                  text: data.reply!,
                  source: 'gemini',
                  timestamp: Date.now(),
                },
              ],
            }));
            return;
          }
        }
      } catch {
        // Offline or network unreachable -> seamless offline tutor fallback
      }

      const offlineReply = answerOfflineQuestion(
        trimmed,
        {
          hw: s.hardware,
          boot: s.boot,
          desktop: s.desktop,
          vfs: s.vfs,
          installedApps: s.installedApps,
          flags: s.flags,
        },
        s.activeLevelId,
        s.language,
      );

      set((state) => ({
        aiLoading: false,
        aiMessages: [
          ...state.aiMessages.slice(-18),
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            text: offlineReply,
            source: 'offline',
            timestamp: Date.now(),
          },
        ],
      }));
    },
  };
});
