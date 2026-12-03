import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Lock,
  Play,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import {
  CURRICULUM_LEVELS,
  FINAL_EXAM_QUESTIONS,
} from '../../core/LearningEngine';

export const CurriculumView: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const progress = useSimulatorStore((s) => s.progress);
  const activeLevelId = useSimulatorStore((s) => s.activeLevelId);
  const setActiveLevelId = useSimulatorStore((s) => s.setActiveLevelId);
  const setMainSection = useSimulatorStore((s) => s.setMainSection);
  const completeLevelWithScore = useSimulatorStore(
    (s) => s.completeLevelWithScore,
  );
  const completeFinalExam = useSimulatorStore((s) => s.completeFinalExam);
  const toggleSandboxUnlockAll = useSimulatorStore(
    (s) => s.toggleSandboxUnlockAll,
  );

  const [selectedLevelId, setSelectedLevelId] = useState(activeLevelId);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<number | null>(null);
  const [showFinalExam, setShowFinalExam] = useState(false);
  const [examAnswers, setExamAnswers] = useState<Record<string, number>>({});
  const [showCertificate, setShowCertificate] = useState(false);

  const selectedLevel =
    CURRICULUM_LEVELS.find((l) => l.id === selectedLevelId) ||
    CURRICULUM_LEVELS[0];

  const isUnlocked = (id: number) =>
    progress.sandboxUnlockedAll || id <= progress.unlockedLevel;

  const submitLevelQuiz = () => {
    const qs = selectedLevel.quiz;
    const correct = qs.filter(
      (q) => quizAnswers[q.id] === q.correctIndex,
    ).length;
    const pct = Math.round((correct / qs.length) * 100);
    setQuizResult(pct);
    if (pct >= 50) {
      completeLevelWithScore(selectedLevel.id, pct);
    }
  };

  const submitExam = () => {
    const correct = FINAL_EXAM_QUESTIONS.filter(
      (q) => examAnswers[q.id] === q.correctIndex,
    ).length;
    const pct = Math.round((correct / FINAL_EXAM_QUESTIONS.length) * 100);
    completeFinalExam(pct);
    if (pct >= 60) {
      setShowCertificate(true);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {language === 'ar' ? 'مركز التعلم والشهادات' : 'Learning Center & Certification'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {language === 'ar'
              ? 'منهج متدرج من 10 مستويات مع تدريب عملي واختبارات تلقائية وشهادة إتمام.'
              : '10 progressive levels with hands-on missions, automated grading, and printable certification.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={toggleSandboxUnlockAll}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            {progress.sandboxUnlockedAll
              ? language === 'ar'
                ? 'وضع التسلسل المقفل'
                : 'Enforce Sequential Unlock'
              : language === 'ar'
              ? 'فتح جميع المستويات'
              : 'Unlock All Levels'}
          </button>
          <button
            type="button"
            onClick={() => setShowFinalExam((v) => !v)}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            {language === 'ar' ? 'الاختبار النهائي' : 'Final Exam'}
          </button>
          <button
            type="button"
            onClick={() => setShowCertificate(true)}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Award className="w-4 h-4" />
            <span>{language === 'ar' ? 'معاينة الشهادة' : 'View Certificate'}</span>
          </button>
        </div>
      </div>

      {/* Certificate Modal / View */}
      {showCertificate && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div
            id="printable-certificate"
            className="border-4 border-double border-slate-800 rounded-xl p-8 sm:p-12 text-center space-y-5 bg-white"
          >
            <div className="text-xs font-semibold tracking-widest text-sky-700">
              PC MASTER ACADEMY
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              {language === 'ar'
                ? 'شهادة إتمام مهارات الكمبيوتر العملية'
                : 'Certificate of Practical Computer Mastery'}
            </h2>
            <p className="text-sm text-slate-600">
              {language === 'ar' ? 'تُمنح هذه الشهادة إلى المتعلم:' : 'This certifies that'}
            </p>
            <div className="text-2xl font-bold text-sky-700 border-b border-slate-300 pb-2 max-w-md mx-auto">
              {progress.learnerName}
            </div>
            {(progress.learnerAge || progress.learnerNotes) && (
              <div className="text-xs text-slate-600 space-y-1 max-w-md mx-auto">
                {progress.learnerAge && (
                  <div className="tabular-nums">
                    {language === 'ar'
                      ? `العمر / المرحلة: ${progress.learnerAge}`
                      : `Age / Stage: ${progress.learnerAge}`}
                  </div>
                )}
                {progress.learnerNotes && (
                  <div className="text-slate-500">{progress.learnerNotes}</div>
                )}
              </div>
            )}
            <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
              {language === 'ar'
                ? `لإتمام التدريب العملي على نظام الكمبيوتر الافتراضي PC MASTER وإنجاز ${progress.completedLevels.length} من 10 مستويات تعليمية.`
                : `For completing hands-on training in the PC MASTER simulator across ${progress.completedLevels.length} of 10 curriculum levels.`}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-6 pt-4 text-xs text-slate-500 tabular-nums">
              <span>
                {language === 'ar'
                  ? `الدرجة النهائية: ${progress.finalExamScore ?? 100}%`
                  : `Final Score: ${progress.finalExamScore ?? 100}%`}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {new Date(
                  progress.certificateEarnedAt || Date.now(),
                ).toLocaleDateString()}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 no-print">
            <button
              type="button"
              onClick={() => setShowCertificate(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium"
            >
              {language === 'ar' ? 'إغلاق' : 'Close'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>{language === 'ar' ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Final Exam Drawer */}
      {showFinalExam && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">
              {language === 'ar'
                ? 'الاختبار العملي النهائي الشامل'
                : 'Final Comprehensive Assessment'}
            </h3>
            {progress.finalExamScore !== null && (
              <span className="text-sm font-semibold text-emerald-700 tabular-nums">
                {language === 'ar'
                  ? `أعلى درجة: ${progress.finalExamScore}%`
                  : `Best Score: ${progress.finalExamScore}%`}
              </span>
            )}
          </div>

          <div className="space-y-4">
            {FINAL_EXAM_QUESTIONS.map((q, idx) => (
              <div
                key={q.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
              >
                <div className="text-sm font-semibold text-slate-900">
                  {idx + 1}. {language === 'ar' ? q.questionAr : q.questionEn}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(language === 'ar' ? q.optionsAr : q.optionsEn).map(
                    (opt, oi) => (
                      <button
                        key={oi}
                        type="button"
                        onClick={() =>
                          setExamAnswers((prev) => ({ ...prev, [q.id]: oi }))
                        }
                        className={`p-2.5 rounded-lg border text-xs text-start transition-colors ${
                          examAnswers[q.id] === oi
                            ? 'bg-sky-600 border-sky-600 text-white font-medium'
                            : 'bg-white border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {opt}
                      </button>
                    ),
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={submitExam}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
            >
              {language === 'ar' ? 'تصحيح الاختبار النهائي' : 'Submit Final Exam'}
            </button>
          </div>
        </div>
      )}

      {/* Levels Grid + Active Level Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 10 Levels List */}
        <div className="lg:col-span-5 space-y-2.5">
          {CURRICULUM_LEVELS.map((lvl) => {
            const unlocked = isUnlocked(lvl.id);
            const completed = progress.completedLevels.includes(lvl.id);
            const active = selectedLevel.id === lvl.id;
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => {
                  if (!unlocked) return;
                  setSelectedLevelId(lvl.id);
                  setQuizResult(null);
                  setQuizAnswers({});
                }}
                className={`w-full p-3.5 rounded-xl border text-start flex items-center justify-between gap-3 transition-colors ${
                  active
                    ? 'bg-sky-50 border-sky-500'
                    : unlocked
                    ? 'bg-white border-slate-200 hover:bg-slate-50'
                    : 'bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 tabular-nums">
                    {String(lvl.id).padStart(2, '0')} ·{' '}
                    {language === 'ar' ? lvl.badgeNameAr : lvl.badgeNameEn}
                  </div>
                  <div className="font-semibold text-sm text-slate-900 truncate mt-0.5">
                    {language === 'ar' ? lvl.titleAr : lvl.titleEn}
                  </div>
                </div>
                {completed ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : !unlocked ? (
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Selected Level Workspace */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-6 h-fit">
          <div className="space-y-2 border-b border-slate-100 pb-4">
            <div className="text-xs font-semibold text-sky-700 tabular-nums">
              {language === 'ar'
                ? `المستوى ${selectedLevel.id}`
                : `Level ${selectedLevel.id}`}
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              {language === 'ar'
                ? selectedLevel.titleAr
                : selectedLevel.titleEn}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {language === 'ar'
                ? selectedLevel.explanationAr
                : selectedLevel.explanationEn}
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">
              {language === 'ar' ? 'خطوات العرض العملي' : 'Hands-On Steps'}
            </h3>
            <ol className="list-decimal list-inside space-y-1.5 text-sm text-slate-700">
              {(language === 'ar'
                ? selectedLevel.demoStepsAr
                : selectedLevel.demoStepsEn
              ).map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveLevelId(selectedLevel.id);
                setMainSection('simulator');
              }}
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold flex items-center gap-2"
            >
              <Play className="w-4 h-4" />
              <span>
                {language === 'ar'
                  ? 'تطبيق هذا الدرس داخل المحاكي'
                  : 'Practice in Simulator'}
              </span>
            </button>
          </div>

          {/* Level Mini-Quiz */}
          <div className="border-t border-slate-200 pt-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              {language === 'ar' ? 'اختبار فهم المستوى' : 'Level Check Quiz'}
            </h3>
            {selectedLevel.quiz.map((q) => (
              <div key={q.id} className="space-y-2">
                <div className="text-xs font-semibold text-slate-800">
                  {language === 'ar' ? q.questionAr : q.questionEn}
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {(language === 'ar' ? q.optionsAr : q.optionsEn).map(
                    (opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setQuizAnswers((prev) => ({ ...prev, [q.id]: idx }))
                        }
                        className={`px-3 py-2 rounded-lg border text-xs text-start ${
                          quizAnswers[q.id] === idx
                            ? 'bg-sky-600 border-sky-600 text-white'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {opt}
                      </button>
                    ),
                  )}
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={submitLevelQuiz}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                {language === 'ar' ? 'تحقق من الإجابات' : 'Check Answers'}
              </button>
              {quizResult !== null && (
                <div className="flex items-center gap-2 text-xs font-semibold tabular-nums">
                  <span
                    className={
                      quizResult >= 50 ? 'text-emerald-700' : 'text-red-600'
                    }
                  >
                    {language === 'ar'
                      ? `النتيجة: ${quizResult}%`
                      : `Score: ${quizResult}%`}
                  </span>
                  {quizResult < 50 && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuizResult(null);
                        setQuizAnswers({});
                      }}
                      className="text-sky-700 flex items-center gap-1 hover:underline"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{language === 'ar' ? 'إعادة' : 'Retry'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Badges & Error Log Summary */}
          <div className="border-t border-slate-200 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="font-semibold text-slate-900 mb-2">
                {language === 'ar' ? 'الشارات المكتسبة' : 'Earned Badges'}
              </div>
              {progress.earnedBadges.length === 0 ? (
                <div className="text-slate-400">
                  {language === 'ar' ? 'لا توجد شارات بعد' : 'No badges earned yet'}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 text-emerald-700 font-medium">
                  {progress.earnedBadges.map((b, i) => (
                    <span key={i}>{b}</span>
                  ))}
                </div>
              )}
            </div>
            <div>
              <div className="font-semibold text-slate-900 mb-2">
                {language === 'ar' ? 'سجل الملاحظات والأخطاء' : 'Recent Feedback Log'}
              </div>
              {progress.errorLog.length === 0 ? (
                <div className="text-slate-400">
                  {language === 'ar' ? 'سجل خالٍ من الأخطاء' : 'No errors logged'}
                </div>
              ) : (
                <ul className="space-y-1 text-slate-600">
                  {progress.errorLog.slice(-3).map((err) => (
                    <li key={err.id}>
                      {language === 'ar' ? err.messageAr : err.messageEn}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
