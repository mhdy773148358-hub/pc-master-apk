export type Language = 'ar' | 'en';

export type PowerPhase =
  | 'off'
  | 'bios'
  | 'booting'
  | 'lock'
  | 'desktop'
  | 'shutting_down';

export type WorkspaceView =
  | 'hardware3d'
  | 'workstation'
  | 'screen_focus'
  | 'pc_mirror';

export type MainSection = 'home' | 'simulator' | 'curriculum';

export type HardwarePartId =
  | 'screen'
  | 'power_button'
  | 'charging_port'
  | 'charger'
  | 'keyboard'
  | 'touchpad'
  | 'external_mouse'
  | 'usb_port'
  | 'usb_drive'
  | 'speakers'
  | 'battery';

export type DriveLetter = 'C' | 'D' | 'E' | 'F';

export type AppId =
  | 'explorer'
  | 'browser'
  | 'chrome'
  | 'writer'
  | 'store'
  | 'media'
  | 'camera'
  | 'launcher'
  | 'games'
  | 'settings'
  | 'recycle'
  | 'calculator'
  | 'photostudio'
  | 'codepad'
  | 'securityshield'
  | 'terminal'
  | 'taskmgr'
  | 'sysinfo'
  | 'pcmirror';

export type VFSNodeType =
  | 'folder'
  | 'text'
  | 'document'
  | 'image'
  | 'audio'
  | 'video'
  | 'zip'
  | 'installer'
  | 'shortcut';

export interface VFSNode {
  id: string;
  name: string;
  parentId: string | null;
  type: VFSNodeType;
  content?: string;
  richHtml?: string;
  tableData?: string[][];
  embeddedImages?: string[];
  imageSrc?: string;
  mediaTrackId?: string;
  zipEntries?: Array<{ name: string; content: string; type: VFSNodeType }>;
  appInstallId?: AppId;
  shortcutTargetId?: string;
  externalUrl?: string;
  hostDrive?: DriveLetter;
  hostPath?: string[];
  mimeType?: string;
  fileSizeBytes?: number;
  sizeLabel: string;
  createdAt: number;
  updatedAt: number;
  isSystem?: boolean;
  deletedFromParentId?: string | null;
  desktopPos?: { x: number; y: number };
}

export type AppPermissionKey =
  | 'storage'
  | 'photos'
  | 'audio'
  | 'video'
  | 'location'
  | 'wifi'
  | 'contacts'
  | 'camera'
  | 'bluetooth'
  | 'microphone';

export interface WindowInstance {
  id: string;
  appId: AppId;
  titleAr: string;
  titleEn: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
  payload?: {
    folderId?: string;
    fileId?: string;
    url?: string;
    mediaId?: string;
    realMediaKey?: string;
    hostDrive?: DriveLetter;
    hostPath?: string[];
    settingsSection?:
      | 'display'
      | 'network'
      | 'power'
      | 'security'
      | 'devices'
      | 'permissions';
    adminMode?: boolean;
  };
}

export interface BrowserTab {
  id: string;
  url: string;
  title: string;
  history: string[];
  historyIndex: number;
}

export interface BrowserHistoryEntry {
  id: string;
  url: string;
  title: string;
  visitedAt: number;
}

export interface StoreAppCatalogItem {
  id: AppId;
  nameAr: string;
  nameEn: string;
  categoryAr: string;
  categoryEn: string;
  descAr: string;
  descEn: string;
  version: string;
  latestVersion: string;
  sizeMb: number;
  isDefaultInstalled?: boolean;
}

export interface InstalledAppRecord {
  id: AppId;
  version: string;
  installedAt: number;
}

export interface QuizQuestion {
  id: string;
  questionAr: string;
  questionEn: string;
  optionsAr: string[];
  optionsEn: string[];
  correctIndex: number;
}

export interface CurriculumLevel {
  id: number;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  explanationAr: string;
  explanationEn: string;
  demoStepsAr: string[];
  demoStepsEn: string[];
  missionTitleAr: string;
  missionTitleEn: string;
  missionHintAr: string;
  missionHintEn: string;
  badgeNameAr: string;
  badgeNameEn: string;
  quiz: QuizQuestion[];
}

export interface ErrorLogItem {
  id: string;
  messageAr: string;
  messageEn: string;
  timestamp: number;
  levelId: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source: 'offline' | 'gemini';
  timestamp: number;
}

export interface SimulationFlags {
  inspectedParts: HardwarePartId[];
  enteredBios: boolean;
  usedShortcutCopy: boolean;
  usedShortcutPaste: boolean;
  usedShortcutUndo: boolean;
  openedRightClickMenu: boolean;
  minimizedWindow: boolean;
  maximizedWindow: boolean;
  createdFolder: boolean;
  renamedItem: boolean;
  compressedZip: boolean;
  restoredFromBin: boolean;
  openedNewTab: boolean;
  downloadedFile: boolean;
  installedStoreApp: boolean;
  launchedStoreApp: boolean;
  savedDocument: boolean;
  printedDocument: boolean;
  playedMedia: boolean;
  completedGameRound: boolean;
  ranMaintenanceScan: boolean;
  transferredToUsb: boolean;
  toggledWifi: boolean;
  shutDownCleanly: boolean;
}

export interface HardwareState {
  batteryLevel: number;
  chargerConnected: boolean;
  usbConnected: boolean;
  externalMouseConnected: boolean;
  volume: number;
  isMuted: boolean;
  keyboardLang: Language;
  lidOpen: boolean;
  screenBrightness?: number;
}

export interface BootState {
  powerPhase: PowerPhase;
  bootProgress: number;
  biosSetupOpen: boolean;
  pinAttempt: string;
  pinError: string | null;
}

export interface WifiNetworkItem {
  ssid: string;
  signal: number;
  secured: boolean;
  savedPassword?: string;
  providerAr?: string;
  providerEn?: string;
}

export interface DesktopState {
  wallpaperId: string;
  wifiConnected: boolean;
  wifiNetworkName?: string;
  wifiNetworks?: WifiNetworkItem[];
  startMenuOpen: boolean;
  activeWindowId: string | null;
  windows: WindowInstance[];
  nextZIndex: number;
  explorerCurrentFolderId: string;
  clipboard: { mode: 'copy' | 'cut'; nodeIds: string[] } | null;
  browserTabs: BrowserTab[];
  activeBrowserTabId: string;
  chromeTabs?: BrowserTab[];
  activeChromeTabId?: string;
  browserHistory: BrowserHistoryEntry[];
  bookmarks: Array<{ title: string; url: string }>;
  lastMaintenanceScanAt: number | null;
  lastCleanTempAt: number | null;
  pinnedTaskbarApps?: AppId[];
  pinnedStartApps?: AppId[];
  desktopIconSize?: 'small' | 'medium' | 'large';
  desktopRefreshTick?: number;
  nightLightEnabled?: boolean;
  taskViewOpen?: boolean;
  runDialogOpen?: boolean;
  desktopSortOrder?: 'default' | 'name' | 'type';
  screenResolution?: '1920x1080' | '1600x900' | '1366x768';
  displayScale?: 90 | 100 | 115;
  appPermissions?: Record<AppPermissionKey, boolean>;
}

export interface LearnerProgress {
  learnerName: string;
  learnerAge?: string;
  learnerNotes?: string;
  unlockedLevel: number;
  completedLevels: number[];
  levelScores: Record<number, number>;
  earnedBadges: string[];
  finalExamScore: number | null;
  certificateEarnedAt: number | null;
  sandboxUnlockedAll: boolean;
  errorLog: ErrorLogItem[];
}
