import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Box,
  Cast,
  HelpCircle,
  Home,
  Laptop,
  Maximize2,
  Monitor,
  Square,
  User,
  Video,
  X,
} from 'lucide-react';
import { useSimulatorStore } from './store/useSimulatorStore';
import { hapticTap } from './core/HapticsEngine';
import { HomeDashboard } from './components/Learning/HomeDashboard';
import { CurriculumView } from './components/Learning/CurriculumView';
import { LaptopStudio3D } from './components/Laptop3D/LaptopStudio3D';
import { LaptopWorkstation } from './components/Workstation/LaptopWorkstation';
import { LearningDock } from './components/Learning/LearningDock';
import {
  RealPCHostBroadcaster,
  RealPCMirrorView,
} from './components/RealPC/RealPCMirrorView';
import {
  ExternalModalKind,
  ExternalToolbarModals,
  formatDurationClock,
  useScreenRecorderController,
} from './components/ExternalTools/ExternalToolbarModals';

export default function App() {
  const language = useSimulatorStore((s) => s.language);
  const mainSection = useSimulatorStore((s) => s.mainSection);
  const workspaceView = useSimulatorStore((s) => s.workspaceView);
  const explainMode = useSimulatorStore((s) => s.explainMode);
  const toastMessage = useSimulatorStore((s) => s.toastMessage);
  const hydrateFromStorage = useSimulatorStore((s) => s.hydrateFromStorage);
  const setLanguage = useSimulatorStore((s) => s.setLanguage);
  const setMainSection = useSimulatorStore((s) => s.setMainSection);
  const setWorkspaceView = useSimulatorStore((s) => s.setWorkspaceView);
  const toggleExplainMode = useSimulatorStore((s) => s.toggleExplainMode);
  const clearToast = useSimulatorStore((s) => s.clearToast);
  const showToast = useSimulatorStore((s) => s.showToast);

  const [immersiveChromeOpen, setImmersiveChromeOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ExternalModalKind>(null);
  const [pcHostSession, setPcHostSession] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const val = params.get('pcHost');
    return val ? val.trim() : null;
  });

  const lastBackPressAtRef = useRef<number>(0);
  const recorder = useScreenRecorderController();

  useEffect(() => {
    hydrateFromStorage();
  }, [hydrateFromStorage]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => clearToast(), 5000);
    return () => window.clearTimeout(t);
  }, [clearToast, toastMessage]);

  // Native Android Hardware/Gesture Back Button Stack
  useEffect(() => {
    const onAndroidBack = () => {
      hapticTap('light');
      if (activeModal !== null) {
        setActiveModal(null);
        return;
      }

      const st = useSimulatorStore.getState();
      if (st.mainSection === 'simulator') {
        const backEvent = new CustomEvent('pcmaster:contained-back', {
          cancelable: true,
        });
        window.dispatchEvent(backEvent);
        if (backEvent.defaultPrevented) {
          return;
        }

        if (st.desktop.startMenuOpen) {
          st.toggleStartMenu(false);
          return;
        }
        if (st.desktop.taskViewOpen) {
          st.toggleTaskView(false);
          return;
        }
        if (st.desktop.runDialogOpen) {
          st.toggleRunDialog(false);
          return;
        }
        if (st.propertiesNodeId) {
          st.openPropertiesModal(null);
          return;
        }

        const activeWin = st.desktop.windows.find(
          (w) => w.id === st.desktop.activeWindowId && !w.isMinimized,
        );
        if (activeWin) {
          st.closeWindow(activeWin.id);
          return;
        }

        if (st.workspaceView === 'hardware3d' && immersiveChromeOpen) {
          setImmersiveChromeOpen(false);
          return;
        }

        setMainSection('home');
        return;
      }

      if (st.mainSection !== 'home') {
        setMainSection('home');
        return;
      }

      const now = Date.now();
      if (now - lastBackPressAtRef.current < 2100) {
        const host = (
          window as unknown as {
            PCMasterAndroidHost?: { exitApp?: () => void };
          }
        ).PCMasterAndroidHost;
        host?.exitApp?.();
        return;
      }

      lastBackPressAtRef.current = now;
      showToast(
        st.language === 'ar'
          ? 'اضغط زر الرجوع مرة أخرى للخروج من التطبيق'
          : 'Press Back again to exit',
        'info',
      );
    };

    window.addEventListener('pcmaster:android-back', onAndroidBack);
    return () => {
      window.removeEventListener('pcmaster:android-back', onAndroidBack);
    };
  }, [activeModal, immersiveChromeOpen, setMainSection, showToast]);

  if (pcHostSession) {
    return (
      <RealPCHostBroadcaster
        sessionId={pcHostSession}
        onExit={() => {
          setPcHostSession(null);
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('pcHost');
            window.history.replaceState({}, '', url.toString());
          }
        }}
      />
    );
  }

  const isImmersive3D =
    mainSection === 'simulator' &&
    workspaceView === 'hardware3d' &&
    !immersiveChromeOpen;

  const isPcMirrorMobileActive =
    mainSection === 'simulator' && workspaceView === 'pc_mirror';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-slate-900">
      {/* Top Navigation Bar (Compact on Mobile, 3-Zone on Desktop) */}
      {!isImmersive3D && (
        <header className="bg-white border-b border-slate-200 px-3 sm:px-8 h-14 md:h-16 flex items-center justify-between gap-3 md:gap-8 sticky top-0 z-40 pt-safe no-print">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => {
              hapticTap('light');
              setMainSection('home');
            }}
            className="flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <img
              src="/icons/icon-192x192.png?v=20261204"
              alt="PC MASTER"
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-lg object-cover bg-[#0369A1] border border-slate-200 shrink-0"
            />
            <span>PC MASTER</span>
          </button>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setMainSection('home')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                mainSection === 'home'
                  ? 'text-sky-700 font-semibold'
                  : 'hover:text-slate-900'
              }`}
            >
              {language === 'ar' ? 'الرئيسية' : 'Home'}
            </button>
            <button
              type="button"
              onClick={() => setMainSection('simulator')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                mainSection === 'simulator'
                  ? 'text-sky-700 font-semibold'
                  : 'hover:text-slate-900'
              }`}
            >
              {language === 'ar' ? 'اللابتوب الافتراضي' : 'Virtual Laptop'}
            </button>
            <button
              type="button"
              onClick={() => setMainSection('curriculum')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                mainSection === 'curriculum'
                  ? 'text-sky-700 font-semibold'
                  : 'hover:text-slate-900'
              }`}
            >
              {language === 'ar' ? 'مركز التعلم' : 'Learning Center'}
            </button>
            <button
              type="button"
              onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
              className="whitespace-nowrap shrink-0 hover:text-slate-900 transition-colors"
            >
              {language === 'ar' ? 'English' : 'العربية'}
            </button>
          </nav>

          {/* Zone 3: Mobile Language Quick Switch + Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                hapticTap('light');
                setLanguage(language === 'ar' ? 'en' : 'ar');
              }}
              className="md:hidden px-2.5 min-h-[40px] rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 active:scale-[0.98] whitespace-nowrap"
            >
              {language === 'ar' ? 'EN' : 'عربي'}
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap('medium');
                setMainSection('simulator');
              }}
              className="px-3.5 sm:px-4 min-h-[40px] py-2 rounded-xl bg-sky-600 hover:bg-sky-500 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all"
            >
              {language === 'ar' ? 'افتح المحاكي' : 'Open Simulator'}
            </button>
          </div>
        </header>
      )}

      {/* Main Content (includes bottom-nav clearance on mobile when bottom bar is shown) */}
      <main className={`flex-1 ${!isImmersive3D ? 'pb-20 md:pb-0' : ''}`}>
        {mainSection === 'home' && <HomeDashboard />}
        {mainSection === 'curriculum' && <CurriculumView />}
        {mainSection === 'simulator' &&
          (isImmersive3D ? (
            <div className="relative w-full p-2 sm:p-3 bg-[#D9D4CA] min-h-screen">
              <LaptopStudio3D
                onOpenMenu={() => setImmersiveChromeOpen(true)}
                onOpenCurriculum={() => setMainSection('curriculum')}
                onOpenRecorder={() => setActiveModal('recorder')}
                onOpenProfile={() => setActiveModal('profile')}
                onOpenPcMirror={() => {
                  const st = useSimulatorStore.getState();
                  if (st.boot.powerPhase === 'desktop') {
                    st.openApp('pcmirror');
                  } else {
                    setWorkspaceView('pc_mirror');
                    setImmersiveChromeOpen(true);
                  }
                }}
                recordingActive={recorder.status !== 'idle'}
              />
            </div>
          ) : (
            <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-3 sm:py-5 space-y-3 sm:space-y-4">
              {/* Workspace Toolbar */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 bg-white border border-slate-200 rounded-2xl p-2.5 sm:px-4 sm:py-2.5">
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl overflow-x-auto os-scroll">
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap('light');
                      setWorkspaceView('hardware3d');
                      setImmersiveChromeOpen(false);
                    }}
                    className={`px-3 min-h-[38px] py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      workspaceView === 'hardware3d'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5 text-sky-600" />
                    <span>
                      {language === 'ar'
                        ? 'عتاد 3D والمنافذ'
                        : '3D Hardware & Ports'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap('light');
                      setWorkspaceView('workstation');
                    }}
                    className={`px-3 min-h-[38px] py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      workspaceView === 'workstation'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5 text-sky-600" />
                    <span>
                      {language === 'ar'
                        ? 'محطة العمل الكاملة'
                        : 'Full Workstation'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap('light');
                      setWorkspaceView('screen_focus');
                    }}
                    className={`px-3 min-h-[38px] py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      workspaceView === 'screen_focus'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-sky-600" />
                    <span>
                      {language === 'ar' ? 'تركيز الشاشة' : 'Screen Focus'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap('light');
                      setWorkspaceView('pc_mirror');
                    }}
                    className={`px-3 min-h-[38px] py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      workspaceView === 'pc_mirror'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Cast className="w-3.5 h-3.5 text-sky-600" />
                    <span>
                      {language === 'ar'
                        ? 'عرض الكمبيوتر الحقيقي'
                        : 'Real PC Mirror'}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto os-scroll">
                  {/* External App Tools (outside simulated laptop screen) */}
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap('light');
                      setActiveModal('recorder');
                    }}
                    className={`px-3 min-h-[38px] py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      recorder.status !== 'idle'
                        ? 'bg-red-600 border-red-600 text-white'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>
                      {recorder.status !== 'idle'
                        ? formatDurationClock(recorder.elapsedSeconds)
                        : language === 'ar'
                        ? 'تسجيل الشاشة'
                        : 'Record'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap('light');
                      setActiveModal('profile');
                    }}
                    className="px-3 min-h-[38px] py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <User className="w-3.5 h-3.5 text-sky-600" />
                    <span>
                      {language === 'ar' ? 'بيانات المتعلم' : 'Trainee'}
                    </span>
                  </button>

                  {workspaceView === 'hardware3d' && (
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap('light');
                        setImmersiveChromeOpen(false);
                      }}
                      className="px-3 min-h-[38px] py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      {language === 'ar' ? 'وضع الغرفة الكامل' : 'Full Room View'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap('light');
                      toggleExplainMode();
                    }}
                    className={`px-3.5 min-h-[38px] py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      explainMode
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>
                      {language === 'ar'
                        ? explainMode
                          ? 'وضع الشرح: مفعل'
                          : 'وضع الشرح التفاعلي'
                        : explainMode
                        ? 'Explain Mode: ON'
                        : 'Interactive Explain Mode'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Simulator + Learning AI Dock Split */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                <div className="xl:col-span-9">
                  {workspaceView === 'hardware3d' ? (
                    <LaptopStudio3D
                      onOpenRecorder={() => setActiveModal('recorder')}
                      onOpenProfile={() => setActiveModal('profile')}
                      onOpenPcMirror={() => {
                        const st = useSimulatorStore.getState();
                        if (st.boot.powerPhase === 'desktop') {
                          st.openApp('pcmirror');
                        } else {
                          setWorkspaceView('pc_mirror');
                        }
                      }}
                      recordingActive={recorder.status !== 'idle'}
                    />
                  ) : workspaceView === 'pc_mirror' ? (
                    <RealPCMirrorView />
                  ) : (
                    <LaptopWorkstation
                      screenFocusOnly={workspaceView === 'screen_focus'}
                    />
                  )}
                </div>
                <div className="xl:col-span-3">
                  <LearningDock />
                </div>
              </div>
            </div>
          ))}
      </main>

      {/* Mobile Thumb-Zone Bottom Navigation Bar */}
      {!isImmersive3D && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 pb-safe no-print shadow-[0_-2px_10px_rgba(15,23,42,0.06)]"
        >
          <div className="grid grid-cols-4 h-15">
            <button
              type="button"
              onClick={() => {
                hapticTap('light');
                setMainSection('home');
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                mainSection === 'home' ? 'text-sky-600' : 'text-slate-500'
              }`}
            >
              <Home className="w-5 h-5" />
              <span>{language === 'ar' ? 'الرئيسية' : 'Home'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap('light');
                setMainSection('simulator');
                if (workspaceView === 'pc_mirror') {
                  setWorkspaceView('workstation');
                }
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                mainSection === 'simulator' && !isPcMirrorMobileActive
                  ? 'text-sky-600'
                  : 'text-slate-500'
              }`}
            >
              <Laptop className="w-5 h-5" />
              <span>{language === 'ar' ? 'اللابتوب' : 'Laptop'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap('light');
                setMainSection('simulator');
                const st = useSimulatorStore.getState();
                if (st.boot.powerPhase === 'desktop') {
                  st.openApp('pcmirror');
                  if (workspaceView === 'hardware3d') {
                    setImmersiveChromeOpen(false);
                  }
                } else {
                  setWorkspaceView('pc_mirror');
                }
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                isPcMirrorMobileActive ? 'text-sky-600' : 'text-slate-500'
              }`}
            >
              <Cast className="w-5 h-5" />
              <span>{language === 'ar' ? 'كمبيوترك' : 'Real PC'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap('light');
                setMainSection('curriculum');
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                mainSection === 'curriculum' ? 'text-sky-600' : 'text-slate-500'
              }`}
            >
              <BookOpen className="w-5 h-5" />
              <span>{language === 'ar' ? 'التعلّم' : 'Learn'}</span>
            </button>
          </div>
        </nav>
      )}

      {/* Active Recording Floating Control Pill (when modal closed during active recording) */}
      {recorder.status !== 'idle' && activeModal !== 'recorder' && (
        <div
          className={`fixed start-3 sm:start-4 z-50 bg-slate-900 text-white border border-slate-700 rounded-xl px-3.5 py-2 shadow-xl flex items-center gap-3 text-xs no-print ${
            isImmersive3D ? 'bottom-4' : 'bottom-20 md:bottom-4'
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveModal('recorder')}
            className="font-semibold flex items-center gap-2 tabular-nums hover:text-sky-300"
          >
            <Video className="w-4 h-4 text-red-400" />
            <span>
              {language === 'ar' ? 'جاري التسجيل' : 'REC'}{' '}
              {formatDurationClock(recorder.elapsedSeconds)}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              recorder.stopRecording();
              setActiveModal('recorder');
            }}
            className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold flex items-center gap-1"
          >
            <Square className="w-3 h-3" />
            <span>{language === 'ar' ? 'إيقاف' : 'Stop'}</span>
          </button>
        </div>
      )}

      {/* External Tools Modal */}
      <ExternalToolbarModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        recorder={recorder}
      />

      {/* Non-intrusive Feedback Toast */}
      {toastMessage && (
        <div
          className={`fixed end-3 sm:end-4 z-50 max-w-[calc(100vw-1.5rem)] sm:max-w-sm rounded-xl px-4 py-3 shadow-lg border text-xs font-medium flex items-start gap-3 no-print ${
            isImmersive3D ? 'bottom-4' : 'bottom-20 md:bottom-4'
          } ${
            toastMessage.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : toastMessage.tone === 'warn'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : toastMessage.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <span className="flex-1 leading-relaxed">{toastMessage.text}</span>
          <button
            type="button"
            onClick={clearToast}
            className="text-slate-400 hover:text-slate-700 shrink-0 min-w-[28px] min-h-[28px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
