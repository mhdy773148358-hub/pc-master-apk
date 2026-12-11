import React from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Laptop,
  Play,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { CURRICULUM_LEVELS } from '../../core/LearningEngine';
import { hapticTap } from '../../core/HapticsEngine';

export const HomeDashboard: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const progress = useSimulatorStore((s) => s.progress);
  const activeLevelId = useSimulatorStore((s) => s.activeLevelId);
  const setLearnerName = useSimulatorStore((s) => s.setLearnerName);
  const setMainSection = useSimulatorStore((s) => s.setMainSection);
  const setActiveLevelId = useSimulatorStore((s) => s.setActiveLevelId);

  const completionPct = Math.round(
    (progress.completedLevels.length / CURRICULUM_LEVELS.length) * 100,
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <div className="text-xs font-semibold text-sky-700">
              {language === 'ar'
                ? 'محاكاة كاملة للعتاد ونظام التشغيل · عربي / إنجليزي'
                : 'Full Hardware & OS Simulation · Bilingual AR / EN'}
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 leading-tight text-balance">
              {language === 'ar'
                ? 'تعلّم استخدام الكمبيوتر بالممارسة الفعلية من الصفر'
                : 'Learn to use a computer from scratch by doing'}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              {language === 'ar'
                ? 'وصّل الشاحن، شغّل اللابتوب ثلاثي الأبعاد، أدخل رمز PIN، وأتقن الملفات والمتصفح والكتابة وتثبيت البرامج مع مساعد ذكي يوجهك خطوة بخطوة.'
                : 'Plug in the charger, power on the 3D laptop, sign in, and master files, browsing, writing, and software installation with live AI guidance.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                hapticTap('medium');
                setMainSection('simulator');
              }}
              className="px-6 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 active:scale-[0.98] text-white text-sm font-semibold flex items-center gap-2 transition-all"
            >
              <Play className="w-4 h-4" />
              <span>
                {progress.completedLevels.length > 0
                  ? language === 'ar'
                    ? 'متابعة التدريب العملي'
                    : 'Resume Practical Training'
                  : language === 'ar'
                  ? 'ابدأ المحاكاة الآن'
                  : 'Start Simulation Now'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                hapticTap('light');
                setMainSection('curriculum');
              }}
              className="px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-800 text-sm font-semibold flex items-center gap-2 transition-all"
            >
              <span>{language === 'ar' ? 'تصفح المنهج' : 'Browse Curriculum'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Learner Account Card */}
        <div className="lg:col-span-5 bg-slate-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#0369A1] border border-sky-500/40 overflow-hidden flex items-center justify-center shrink-0">
              <img
                src="/icons/icon-192x192.png?v=20261204"
                alt="PC MASTER"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] text-slate-400">
                {language === 'ar' ? 'اسم المتعلم (يظهر في الشهادة)' : 'Learner Name (for Certificate)'}
              </label>
              <input
                value={progress.learnerName}
                onChange={(e) => setLearnerName(e.target.value)}
                className="w-full mt-1 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-sm font-semibold text-white focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>{language === 'ar' ? 'التقدم الإجمالي' : 'Overall Progress'}</span>
              <span className="font-semibold tabular-nums">{completionPct}%</span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-500 transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-300 border-t border-slate-800 pt-4">
            <span className="flex items-center gap-1.5">
              <Laptop className="w-4 h-4 text-sky-400" />
              <span className="tabular-nums">
                {language === 'ar'
                  ? `المستوى النشط: ${activeLevelId}`
                  : `Active Level: ${activeLevelId}`}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <Award className="w-4 h-4 text-emerald-400" />
              <span className="tabular-nums">
                {language === 'ar'
                  ? `${progress.earnedBadges.length} شارات`
                  : `${progress.earnedBadges.length} Badges`}
              </span>
            </span>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            labelAr: 'الدروس المكتملة',
            labelEn: 'Completed Levels',
            value: `${progress.completedLevels.length} / 10`,
          },
          {
            labelAr: 'المستوى المفتوح',
            labelEn: 'Unlocked Level',
            value: progress.sandboxUnlockedAll
              ? '10 / 10'
              : `${progress.unlockedLevel} / 10`,
          },
          {
            labelAr: 'البرامج المدمجة',
            labelEn: 'Built-in Apps',
            value: '6 Apps',
          },
          {
            labelAr: 'رمز الدخول التدريبي',
            labelEn: 'Training Lock PIN',
            value: '000000',
          },
        ].map((kpi, idx) => (
          <div
            key={idx}
            className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1"
          >
            <div className="text-xs text-slate-500">
              {language === 'ar' ? kpi.labelAr : kpi.labelEn}
            </div>
            <div className="text-xl font-bold text-slate-900 font-mono-tabular">
              {kpi.value}
            </div>
          </div>
        ))}
      </section>

      {/* 10-Level Roadmap */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">
            {language === 'ar' ? 'المستويات التعليمية العشرة' : '10-Level Learning Path'}
          </h2>
          <span className="text-xs text-slate-500">
            {language === 'ar'
              ? 'اختر مستوى مفتوحاً للبدء مباشرة'
              : 'Select an unlocked level to jump straight in'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {CURRICULUM_LEVELS.map((lvl) => {
            const done = progress.completedLevels.includes(lvl.id);
            const unlocked =
              progress.sandboxUnlockedAll || lvl.id <= progress.unlockedLevel;
            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  hapticTap('light');
                  setActiveLevelId(lvl.id);
                  setMainSection('simulator');
                }}
                className={`p-4 rounded-2xl border text-start flex flex-col justify-between gap-3 transition-colors ${
                  done
                    ? 'bg-emerald-50/50 border-emerald-200 hover:border-emerald-400'
                    : unlocked
                    ? 'bg-white border-slate-200 hover:border-sky-400'
                    : 'bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                  <span className="font-semibold">
                    {String(lvl.id).padStart(2, '0')}
                  </span>
                  {done && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                </div>
                <div>
                  <div className="font-semibold text-sm text-slate-900">
                    {language === 'ar' ? lvl.titleAr : lvl.titleEn}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {language === 'ar' ? lvl.subtitleAr : lvl.subtitleEn}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
