import React, { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Lightbulb,
  Send,
  Sparkles,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { CURRICULUM_LEVELS } from '../../core/LearningEngine';

export const LearningDock: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const activeLevelId = useSimulatorStore((s) => s.activeLevelId);
  const completedLevels = useSimulatorStore((s) => s.progress.completedLevels);
  const unlockedLevel = useSimulatorStore((s) => s.progress.unlockedLevel);
  const sandboxUnlockedAll = useSimulatorStore(
    (s) => s.progress.sandboxUnlockedAll,
  );
  const explainMode = useSimulatorStore((s) => s.explainMode);
  const contextualBanner = useSimulatorStore((s) => s.contextualBanner);
  const aiMessages = useSimulatorStore((s) => s.aiMessages);
  const aiLoading = useSimulatorStore((s) => s.aiLoading);
  const setActiveLevelId = useSimulatorStore((s) => s.setActiveLevelId);
  const toggleExplainMode = useSimulatorStore((s) => s.toggleExplainMode);
  const askAiTutor = useSimulatorStore((s) => s.askAiTutor);
  const setMainSection = useSimulatorStore((s) => s.setMainSection);

  const [input, setInput] = useState('');
  const [showHint, setShowHint] = useState(false);

  const level =
    CURRICULUM_LEVELS.find((l) => l.id === activeLevelId) || CURRICULUM_LEVELS[0];
  const isCompleted = completedLevels.includes(level.id);
  const canGoNext =
    level.id < 10 &&
    (sandboxUnlockedAll ||
      unlockedLevel > level.id ||
      completedLevels.includes(level.id));

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || aiLoading) return;
    const q = input;
    setInput('');
    await askAiTutor(q);
  };

  return (
    <aside className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-4 h-full">
      {/* Mission Header */}
      <div className="space-y-2 border-b border-slate-100 pb-3">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="font-semibold text-sky-700 tabular-nums">
            {language === 'ar'
              ? `المستوى ${level.id} من 10`
              : `Level ${level.id} of 10`}
          </span>
          {isCompleted ? (
            <span className="text-emerald-700 font-medium flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'مكتمل' : 'Completed'}</span>
            </span>
          ) : (
            <span>{language === 'ar' ? 'قيد التدريب' : 'In Progress'}</span>
          )}
        </div>

        <h3 className="text-base font-bold text-slate-900">
          {language === 'ar' ? level.titleAr : level.titleEn}
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          {language === 'ar' ? level.explanationAr : level.explanationEn}
        </p>

        {/* Active Hands-On Mission */}
        <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-700">
            {language === 'ar' ? 'المهمة العملية:' : 'Practical Mission:'}
          </div>
          <div className="text-xs font-medium text-slate-900">
            {language === 'ar' ? level.missionTitleAr : level.missionTitleEn}
          </div>
          {showHint && (
            <div className="text-xs text-sky-800 bg-sky-50 border border-sky-200 rounded-lg p-2 mt-1">
              {language === 'ar' ? level.missionHintAr : level.missionHintEn}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1"
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
            <span>{language === 'ar' ? 'تلميح' : 'Hint'}</span>
          </button>

          <button
            type="button"
            onClick={toggleExplainMode}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1 transition-colors ${
              explainMode
                ? 'bg-sky-600 border-sky-600 text-white'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'اشرح لي' : 'Explain'}</span>
          </button>

          {canGoNext && (
            <button
              type="button"
              onClick={() => {
                setShowHint(false);
                setActiveLevelId(level.id + 1);
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1 ms-auto"
            >
              <span>{language === 'ar' ? 'المستوى التالي' : 'Next Level'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isCompleted && (
          <button
            type="button"
            onClick={() => setMainSection('curriculum')}
            className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
          >
            {language === 'ar'
              ? 'خض الاختبار القصير للمستوى'
              : 'Take Level Quiz'}
          </button>
        )}
      </div>

      {/* Live Mistake / Context Alert */}
      {contextualBanner && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
          <div className="font-semibold mb-0.5">
            {language === 'ar' ? 'توجيه فوري:' : 'Live Guidance:'}
          </div>
          <div>{contextualBanner}</div>
        </div>
      )}

      {/* PC MASTER AI Tutor Chat */}
      <div className="flex-1 flex flex-col min-h-[240px]">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Bot className="w-4 h-4 text-sky-600" />
            <span>PC MASTER AI</span>
          </div>
          <span className="text-[11px] text-slate-500">
            {language === 'ar' ? 'مساعد هجين' : 'Hybrid Tutor'}
          </span>
        </div>

        <div className="flex-1 max-h-64 overflow-y-auto os-scroll space-y-2 pe-1 mb-2">
          {aiMessages.map((msg) => (
            <div
              key={msg.id}
              className={`p-2.5 rounded-xl text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-sky-600 text-white ms-6'
                  : 'bg-slate-100 text-slate-800 me-4'
              }`}
            >
              <div>{msg.text}</div>
              {msg.role === 'assistant' && msg.source === 'gemini' && (
                <div className="mt-1 text-[10px] text-sky-700 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  <span>Gemini AI</span>
                </div>
              )}
            </div>
          ))}
          {aiLoading && (
            <div className="p-2.5 rounded-xl bg-slate-100 text-slate-500 text-xs">
              {language === 'ar' ? 'جارٍ التفكير...' : 'Thinking...'}
            </div>
          )}
        </div>

        <form onSubmit={handleAsk} className="flex items-center gap-1.5">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              language === 'ar'
                ? 'اسأل: كيف أنشئ مجلداً؟'
                : 'Ask: How do I create a folder?'
            }
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            disabled={aiLoading || !input.trim()}
            className="p-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </aside>
  );
};
