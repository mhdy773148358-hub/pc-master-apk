import { Language } from '../types/simulation';

export function bi(lang: Language, ar: string, en: string): string {
  return lang === 'ar' ? ar : en;
}

export const STRINGS = {
  brand: 'PC MASTER',
  navHome: { ar: 'الرئيسية', en: 'Home' },
  navSimulator: { ar: 'المحاكي', en: 'Simulator' },
  navCurriculum: { ar: 'مركز التعلم', en: 'Learning Center' },
  navCertificate: { ar: 'الشهادة', en: 'Certificate' },
  startLearning: { ar: 'بدء المحاكاة', en: 'Launch Simulator' },
  continueLearning: { ar: 'متابعة التدريب', en: 'Continue Training' },
  hardware3dMode: { ar: 'عتاد 3D والمنافذ', en: '3D Hardware & Ports' },
  workstationMode: { ar: 'محطة العمل', en: 'Workstation' },
  screenFocusMode: { ar: 'تركيز الشاشة', en: 'Screen Focus' },
  explainMode: { ar: 'وضع الشرح التفاعلي', en: 'Explain Mode' },
  chargerLabel: { ar: 'الشاحن', en: 'Charger' },
  usbLabel: { ar: 'ذاكرة USB', en: 'USB Drive' },
  mouseLabel: { ar: 'فأرة خارجية', en: 'External Mouse' },
  powerBtnLabel: { ar: 'زر التشغيل', en: 'Power Button' },
  pinPrompt: {
    ar: 'أدخل رمز PIN التجريبي (000000)',
    en: 'Enter training PIN (000000)',
  },
  pinWrong: {
    ar: 'رمز PIN غير صحيح. الرمز التدريبي هو 000000',
    en: 'Incorrect PIN. Use the training PIN 000000',
  },
  noPowerError: {
    ar: 'البطارية فارغة (0%). وصّل الشاحن بمنفذ الشحن أولاً ثم اضغط زر التشغيل.',
    en: 'Battery depleted (0%). Connect the charger to the charging port first, then press Power.',
  },
};
