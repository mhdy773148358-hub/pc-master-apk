import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Gamepad2, Keyboard, MousePointerClick } from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';

const TYPING_PROMPTS_AR = ['حاسوب', 'ملفات', 'شاحن', 'مجلد', 'متصفح'];
const TYPING_PROMPTS_EN = ['laptop', 'folder', 'window', 'mouse', 'screen'];

export const GamesApp: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const markGameCompleted = useSimulatorStore((s) => s.markGameCompleted);

  const [tab, setTab] = useState<'typing' | 'sorting' | 'shortcuts'>('typing');

  // Typing Game State
  const words = language === 'ar' ? TYPING_PROMPTS_AR : TYPING_PROMPTS_EN;
  const [wordIndex, setWordIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [typingScore, setTypingScore] = useState(0);
  const [typingDone, setTypingDone] = useState(false);

  // File Sorting Drag-Drop Puzzle
  const [sortItems, setSortItems] = useState([
    { id: 's1', label: 'Photo_Trip.jpg', target: 'pictures', sorted: false },
    { id: 's2', label: 'Report.doc', target: 'documents', sorted: false },
    { id: 's3', label: 'Song.mp3', target: 'media', sorted: false },
  ]);

  // Shortcut Puzzle
  const [shortcutStep, setShortcutStep] = useState(0);
  const shortcutTasks = [
    {
      qAr: 'أي اختصار يُستخدم لنسخ النص المحدد؟',
      qEn: 'Which shortcut copies selected text?',
      answer: 'Ctrl+C',
    },
    {
      qAr: 'أي اختصار يُستخدم للصق ما نسخته؟',
      qEn: 'Which shortcut pastes copied content?',
      answer: 'Ctrl+V',
    },
    {
      qAr: 'أي اختصار يتراجع عن آخر خطوة؟',
      qEn: 'Which shortcut undoes the last edit?',
      answer: 'Ctrl+Z',
    },
  ];
  const [shortcutDone, setShortcutDone] = useState(false);

  // Accept Virtual Keyboard input inside Typing Game
  useEffect(() => {
    if (tab !== 'typing' || typingDone) return;
    const onVirtualKey = (e: Event) => {
      const detail = (e as CustomEvent<{ key: string }>).detail;
      if (!detail) return;
      if (detail.key === 'Backspace') {
        setTyped((prev) => prev.slice(0, -1));
      } else if (detail.key.length === 1) {
        setTyped((prev) => prev + detail.key);
      }
    };
    window.addEventListener('pcmaster:virtual-key', onVirtualKey);
    return () => window.removeEventListener('pcmaster:virtual-key', onVirtualKey);
  }, [tab, typingDone]);

  useEffect(() => {
    const targetWord = words[wordIndex];
    if (typed.trim().toLowerCase() === targetWord.toLowerCase()) {
      const nextScore = typingScore + 20;
      setTypingScore(nextScore);
      setTyped('');
      if (wordIndex + 1 >= words.length) {
        setTypingDone(true);
        markGameCompleted();
      } else {
        setWordIndex((i) => i + 1);
      }
    }
  }, [markGameCompleted, typed, typingScore, wordIndex, words]);

  const handleSortDrop = (itemId: string, bucket: string) => {
    const item = sortItems.find((i) => i.id === itemId);
    if (!item || item.target !== bucket) return;
    const updated = sortItems.map((i) =>
      i.id === itemId ? { ...i, sorted: true } : i,
    );
    setSortItems(updated);
    if (updated.every((i) => i.sorted)) {
      markGameCompleted();
    }
  };

  const handleShortcutChoice = (choice: string) => {
    if (choice === shortcutTasks[shortcutStep].answer) {
      if (shortcutStep + 1 >= shortcutTasks.length) {
        setShortcutDone(true);
        markGameCompleted();
      } else {
        setShortcutStep((s) => s + 1);
      }
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 text-slate-900 text-xs">
      {/* Header Tabs */}
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-sm">
          <Gamepad2 className="w-4 h-4 text-sky-600" />
          <span>{language === 'ar' ? 'الألعاب التعليمية' : 'Educational Games'}</span>
        </div>
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('typing')}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 ${
              tab === 'typing' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'سرعة الكتابة' : 'Speed Typing'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('sorting')}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 ${
              tab === 'sorting' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'
            }`}
          >
            <MousePointerClick className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'ترتيب الملفات' : 'File Sorting'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('shortcuts')}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 ${
              tab === 'shortcuts' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'الاختصارات' : 'Shortcuts'}</span>
          </button>
        </div>
      </div>

      {/* Game Stage */}
      <div className="flex-1 p-5 overflow-y-auto os-scroll flex items-center justify-center">
        {tab === 'typing' && (
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4">
            <div className="text-slate-500 tabular-nums">
              {language === 'ar'
                ? `الكلمة ${wordIndex + 1} من ${words.length} · النقاط: ${typingScore}`
                : `Word ${wordIndex + 1} of ${words.length} · Score: ${typingScore}`}
            </div>

            {typingDone ? (
              <div className="space-y-3 py-4">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <div className="text-base font-bold text-slate-900">
                  {language === 'ar'
                    ? 'أتممت جولة سرعة الكتابة!'
                    : 'Typing Challenge Completed!'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setWordIndex(0);
                    setTyped('');
                    setTypingScore(0);
                    setTypingDone(false);
                  }}
                  className="px-4 py-2 rounded-lg bg-sky-600 text-white font-medium"
                >
                  {language === 'ar' ? 'العب مجدداً' : 'Play Again'}
                </button>
              </div>
            ) : (
              <>
                <div className="text-2xl font-bold tracking-wide text-sky-700 py-3 bg-sky-50 rounded-xl border border-sky-100">
                  {words[wordIndex]}
                </div>
                <input
                  autoFocus
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder={
                    language === 'ar'
                      ? 'اكتب الكلمة هنا...'
                      : 'Type the word above...'
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-center text-sm focus:outline-none focus:border-sky-500"
                />
              </>
            )}
          </div>
        )}

        {tab === 'sorting' && (
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="text-center font-semibold text-slate-800">
              {language === 'ar'
                ? 'اسحب كل ملف وأفلته في المجلد المناسب (أو انقر على الملف ثم المجلد)'
                : 'Drag each file into its matching folder'}
            </div>

            <div className="flex flex-wrap justify-center gap-2 min-h-[48px]">
              {sortItems
                .filter((i) => !i.sorted)
                .map((item) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', item.id)}
                    className="px-3 py-2 rounded-lg bg-sky-50 border border-sky-300 text-sky-900 font-medium cursor-grab"
                  >
                    {item.label}
                  </div>
                ))}
              {sortItems.every((i) => i.sorted) && (
                <div className="text-emerald-700 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {language === 'ar'
                      ? 'ممتاز! تم ترتيب جميع الملفات.'
                      : 'All files sorted cleanly!'}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { id: 'pictures', ar: 'الصور', en: 'Pictures' },
                { id: 'documents', ar: 'المستندات', en: 'Documents' },
                { id: 'media', ar: 'الوسائط', en: 'Media' },
              ].map((bucket) => (
                <div
                  key={bucket.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData('text/plain');
                    handleSortDrop(id, bucket.id);
                  }}
                  className="h-24 rounded-xl border-2 border-dashed border-slate-300 hover:border-sky-500 bg-slate-50 flex items-center justify-center font-semibold text-slate-700"
                >
                  {language === 'ar' ? bucket.ar : bucket.en}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'shortcuts' && (
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4">
            {shortcutDone ? (
              <div className="space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <div className="text-base font-bold">
                  {language === 'ar'
                    ? 'أتقنت تحدي الاختصارات!'
                    : 'Shortcuts Challenge Complete!'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShortcutStep(0);
                    setShortcutDone(false);
                  }}
                  className="px-4 py-2 rounded-lg bg-sky-600 text-white font-medium"
                >
                  {language === 'ar' ? 'إعادة الجولة' : 'Retry'}
                </button>
              </div>
            ) : (
              <>
                <div className="text-sm font-semibold text-slate-800">
                  {language === 'ar'
                    ? shortcutTasks[shortcutStep].qAr
                    : shortcutTasks[shortcutStep].qEn}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {['Ctrl+C', 'Ctrl+V', 'Ctrl+Z'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleShortcutChoice(opt)}
                      className="py-2.5 rounded-xl border border-slate-300 hover:bg-sky-600 hover:text-white hover:border-sky-600 font-mono-tabular font-semibold transition-colors"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
